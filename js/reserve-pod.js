'use strict';

// The 16-frame reference runs at 230 ms per frame. Combat ticks at 60 Hz.
const reservePodTiming = Object.freeze({fade:14,enter:28,land:88,unlock:124,open:163,fadeEnd:194,done:221});
const reducedReservePodTiming = Object.freeze({fade:1,enter:8,land:24,unlock:40,open:54,fadeEnd:67,done:76});
const podAperture = [[151,146],[190,108],[437,108],[485,148],[489,583],[146,583]];
// Left/right nacelles and the two nozzles recessed into the landing sill.
const podNozzles = [[54,390,.65],[579,390,.65],[207,682,1],[426,682,1]];
let reservePodArt, podDustTexture;

function loadReservePodArt(priority=0) {
  const root = './assets/images/reserve-pod/';
  const version = '?v=' + gameBuild.version;
  const atlas = loadImage(root+'drop-pod-atlas.png'+version,priority);
  return Promise.all([atlas.ready,(typeof loadBattleRegistration==='function'?loadBattleRegistration(root+'sprite-map.json'+version,imageBattleScope):fetch(root+'sprite-map.json'+version).then(response=>{
    if (!response.ok) throw Error('Could not load the reserve pod sprite map');
    return response.json();
  }))]).then(([,map])=>{reservePodArt={image:atlas.image,sprites:map.sprites};});
}

function reservePodScale(half,scale){
  return Math.max(111*scale,2*half+24*scale)/330;
}

function reservePodEase(value) {
  const t = clamp(value,0,1);
  return t*t*(3-2*t);
}

function reservePodPose(state) {
  const {age,timing,footing,reduced} = state;
  const {enter,land,unlock,open,fadeEnd,done} = timing;
  const flight = clamp((age-enter)/(land-enter),0,1);
  const height = footing.atlasScale*694;
  const descent = reduced ? 0 : (footing.y+6)*(1-flight)**2.15;
  const contact = age < land ? 0 : Math.sin(clamp((age-land)/9,0,1)*Math.PI)*2.5;
  return {
    top:footing.y-height-descent+(reduced?0:contact),
    slide:reservePodEase((age-unlock)/(open-unlock)),
    split:reservePodEase((age-unlock)/8),
    shell:1-reservePodEase((age-open)/(fadeEnd-open)),
    doors:1-reservePodEase((age-open)/(fadeEnd-open-7)),
    thrust:reservePodEase((age-enter)/7)*(1-reservePodEase((age-land+4)/12)),
    dust:reservePodEase((age-land+20)/23)*(1-reservePodEase((age-land-17)/(done-land-17)))
  };
}

function reservePodOwnsMech(unit) {
  const state = reserveDeployment;
  return state?.phase === 'drop' && unit === state.next && state.age < state.timing.fadeEnd;
}

function clipPodAperture() {
  g.beginPath();
  for (const [index,[x,y]] of podAperture.entries()) {
    if (index) g.lineTo(x,y);
    else g.moveTo(x,y);
  }
  g.closePath();
  g.clip();
}

function drawPodSprite(key,x=0,y=0,w,h) {
  const [sx,sy,sw,sh] = reservePodArt.sprites[key];
  g.drawImage(reservePodArt.image,sx,sy,sw,sh,x,y,w??sw,h??sh);
}

function drawPodThrust(age,strength,vacuum) {
  if (strength <= 0) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha *= strength;
  for (const [x,y,power] of podNozzles) {
    const length = (139+21*Math.sin(age*.72+x))*power;
    const radius = (vacuum?39:24)*power;
    const light = g.createRadialGradient(x,y+length*.29,0,x,y+length*.29,length*.58);
    light.addColorStop(0,'#70bfff80');
    light.addColorStop(.64,'#357ccd36');
    light.addColorStop(1,'#2268ae00');
    g.fillStyle = light;
    g.fillRect(x-length*.6,y-length*.3,length*1.2,length*1.2);
    const core = g.createLinearGradient(0,y-2,0,y+length);
    core.addColorStop(0,'#f4fcff');
    core.addColorStop(.22,'#bbecff');
    core.addColorStop(.60,'#42aaffba');
    core.addColorStop(1,'#2276e500');
    g.fillStyle = core;
    g.beginPath();
    g.moveTo(x-radius*.48,y-4);
    g.bezierCurveTo(x-radius,y+length*.34,x-radius*.28,y+length*.8,x,y+length);
    g.bezierCurveTo(x+radius*.28,y+length*.8,x+radius,y+length*.34,x+radius*.48,y-4);
    g.fill();
  }
  g.restore();
}

function reserveDustTexture() {
  if (podDustTexture) return podDustTexture;
  const bitmap = document.createElement('canvas');
  bitmap.width = bitmap.height = 72;
  const ctx = bitmap.getContext('2d');
  const cloud = ctx.createRadialGradient(36,36,0,36,36,36);
  cloud.addColorStop(0,'#bfa88ce5');
  cloud.addColorStop(.42,'#a08f7ab2');
  cloud.addColorStop(1,'#6e5b4900');
  ctx.fillStyle = cloud;
  ctx.fillRect(0,0,72,72);
  return podDustTexture = bitmap;
}

function drawPodGroundEffects(state,pose) {
  if (state.reduced || pose.dust <= 0) return;
  const {x,atlasScale} = state.footing;
  const time = Math.max(0,state.age-state.timing.land+20);
  const vacuum = !hasAtmosphericWind(biome);
  g.save();
  for (let i=0;i<14;i++) {
    const side = i%2 ? -1 : 1;
    const dx = side*(32+hash(i+11)*30+time*(.41+hash(i+52)))*atlasScale*3;
    const cx = x+dx;
    const y = ground(cx);
    if (vacuum) {
      const loft = Math.max(0,time*(.53+hash(i+88)*1.2)-time*time*.012);
      if (!loft) continue;
      g.globalAlpha = pose.dust*.7;
      g.fillStyle = '#bccbd0';
      g.fillRect(cx,y-loft,1+hash(i+15)*2,1+hash(i+27));
    } else {
      const width = (45+hash(i+5)*45+time*.75)*atlasScale*3;
      g.globalAlpha = pose.dust*(.35+hash(i+63)*.38);
      const lift = Math.min(21,time*.35)*(0.35+hash(i+97));
      g.drawImage(reserveDustTexture(),cx-width/2,y-width*.37-lift,width,width*.56);
    }
  }
  g.restore();
}

function drawReservePod(state = reserveDeployment) {
  if (state?.phase !== 'drop' || state.age < state.timing.enter || !reservePodArt) return;
  const {x,atlasScale:scale} = state.footing;
  const pose = reservePodPose(state);
  if (pose.shell>0) {
    const left = x-317.5*scale;
    if (!state.reduced && pose.thrust>0) {
      const right = left+635*scale;
      g.save();
      g.beginPath();
      g.moveTo(left,0);
      g.lineTo(right,0);
      g.lineTo(right,ground(right));
      for (let sample=right;sample>left;sample-=4) g.lineTo(sample,ground(sample));
      g.lineTo(left,ground(left));
      g.closePath();
      g.clip();
      g.translate(left,pose.top);
      g.scale(scale,scale);
      drawPodThrust(state.age,pose.thrust,!hasAtmosphericWind(biome));
      g.restore();
    }
    g.save();
    g.translate(left,pose.top);
    g.scale(scale,scale);
    g.globalAlpha = pose.shell*pose.split;
    if (pose.split>0) {
      drawPodSprite('openChamber');
      g.save();
      clipPodAperture();
      const interior = g.createRadialGradient(317,135,0,317,155,220);
      interior.addColorStop(0,'#9aeaff4d');
      interior.addColorStop(.4,'#68bbdf29');
      interior.addColorStop(1,'#499ac900');
      g.fillStyle = interior;
      g.fillRect(145,104,350,335);
      g.restore();
    }
    const occupant=state.hostile?(state.age>=state.timing.unlock?state.next:null):reservePodOwnsMech(units[0])?units[0]:null;
    if (occupant) {
      g.save();
      // Maintain an opaque mech while the pod fades and its footing settles.
      g.globalAlpha = 1;
      if (pose.shell === 1) clipPodAperture();
      g.scale(1/scale,1/scale);
      g.translate(-left,-pose.top);
      const floor = pose.top+579*scale;
      g.translate(0,(floor-ground(x))*pose.shell);
      mech(occupant,state.hostile?units.length:0,true);
      g.restore();
    }
    if (pose.split>0 && pose.doors>0) {
      g.save();
      clipPodAperture();
      g.globalAlpha = pose.doors;
      drawPodSprite('leftDoor',144-161*pose.slide,91,178,509);
      drawPodSprite('rightDoor',313+161*pose.slide,91,178,509);
      g.restore();
    }
    if (pose.split<1) {
      g.globalAlpha = 1-pose.split;
      drawPodSprite('closed');
      if(state.hostile){
        const faction=phase3Forces.faction(state.next.factionId);
        if(faction){
          g.fillStyle=faction.palette?.primary??'#bd6551';
          g.fillRect(250,314,137,12);
          g.save();g.translate(287,248);g.scale(2.6,2.6);
          drawFactionInsignia(g,faction,'#fff3d5');g.restore();
        }
      }
    }
    g.restore();
  }
  drawPodGroundEffects(state,pose);
}
