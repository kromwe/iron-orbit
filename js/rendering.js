'use strict';

let briefingSceneRequest;

async function scene(world, chapter, environmentId) {
  paintBriefingScene(world,chapter);
  const art = environmentArtwork(world,environmentId);
  const background = environmentDefinitions[art.biome ?? world].background;
  const candidates = art.thumbnail ? [art.thumbnail,background] : [background];
  for (const url of candidates) {
    const request = loadImage(url);
    briefingSceneRequest = request;
    await request.ready.catch(() => {}); // Try the original panorama if the thumbnail fails.
    if (briefingSceneRequest !== request || $('story').hidden) return;
    if (!request.image.naturalWidth) continue;
    paintBriefingScene(world,chapter,request.image);
    return;
  }
}

function drawEnvironmentCover(context, image, width, height) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  context.drawImage(image,(image.naturalWidth-sourceWidth)/2,
    (image.naturalHeight-sourceHeight)*.42,sourceWidth,sourceHeight,0,0,width,height);
}

function paintBriefingScene(world,idx,background){let q=$('scene').getContext('2d'),w=worlds[world],gr=q.createLinearGradient(0,0,0,360);gr.addColorStop(0,w[2]);gr.addColorStop(1,w[3]);q.fillStyle=gr;q.fillRect(0,0,1100,360);q.fillStyle='#dbe6eb';q.beginPath();q.arc(830,95,64,0,7);q.fill();for(let j=0;j<4;j++){q.fillStyle=['#506477','#354959','#263846','#14232e'][j];q.beginPath();q.moveTo(0,360);for(let x=0;x<=1100;x+=20)q.lineTo(x,180+j*45+35*Math.sin(x/95+j*3+idx)+20*Math.sin(x/32+j));q.lineTo(1100,360);q.fill()}if(background?.naturalWidth)drawEnvironmentCover(q,background,1100,360);let og=g,ot=terrain;g=q;terrain=Array(W).fill(310);try{for(let i=0;i<3;i++){q.save();q.translate(180+i*330,310);q.scale(2.6,2.6);q.translate(-100,-310);mech({x:100,t:(idx+i)%6,hp:100,angle:i===2?145:20},-1);q.restore()}}finally{g=og;terrain=ot}q.fillStyle='#e2f1ff';q.font='20px monospace';q.fillText(worlds[world][0]+' // FIELD TRANSMISSION',25,35)}

const fxColors=['#ffbc72','#ff6434','#ffe37c','#56eaff','#d6a0ff','#f8a86c'];

const effectLights = new Map();

function effectLight(color) {
  if (effectLights.has(color)) return effectLights.get(color);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(48,48,0,48,48,48);
  glow.addColorStop(0,'#fffdf5');
  glow.addColorStop(.16,color);
  glow.addColorStop(.44,color+'70');
  glow.addColorStop(1,color+'00');
  ctx.fillStyle = glow;
  ctx.fillRect(0,0,96,96);
  effectLights.set(color, canvas);
  return canvas;
}

function prepareCombatTextures() {
  for (const color of [...fxColors, '#ff9e45','#65dfff',
    ...Object.values(weaponProfiles).map(profile => profile.color)]) effectLight(color);
  for (const palette of Object.values(groundPal)) {
    terrainDustTexture(palette[4]);
    effectLight(palette[0]);
  }
  orbitalSpectrum();
  for (let i=0;i<4;i++) {
    victoryFireTexture(i);
    cinematicSmokeTexture(i);
    for (const kind of ['fire','light','dark']) wearTexture(kind,i);
  }
}

function drawEffectLight(color,x,y,rx,ry) {
  g.drawImage(effectLight(color),x-rx,y-ry,rx*2,ry*2);
}

function impactFX(effect) {
  if (effect.mechanic) return drawArsenalImpact(effect);
  if (effect.terrainType) return drawWeaponImpact(effect);
  if (['Pulse Rifle','Nova Grenade','Ion Lance'].includes(effect.weaponName)) {
    drawVanguardImpact(effect);
    return;
  }
  if (drawCinematicWeaponImpact(effect)) return;
  const {age, life, r, profile, w, cinematic} = effect;
  const t = age / life;
  const style = profile?.style ?? 'energy';
  const color = profile?.color ?? fxColors[w];
  const energy = !cinematic && style === 'energy';
  const electrical = profile?.slug === 'emp-charge';
  const incendiary = profile?.slug === 'inferno-shell';
  const heavy = cinematic || style === 'siege' || r >= 56;
  const reduced = windMotionReduced();
  const air = hasAtmosphericWind(biome);
  const seed = Math.floor(Math.abs(effect.x + effect.y + (profile?.tone ?? 0)));
  const size = r * (heavy ? 1.25 : .91);
  const fireEnd = air ? incendiary ? .85 : .62 : .32;
  g.save();
  g.translate(effect.x,effect.y);

  if (!energy && air && !reduced && t > .20) {
    g.globalAlpha = Math.min(1,(t-.20)*4) * (1-t) * .88;
    for (let i=0;i<(heavy ? 3 : 2);i++) {
      const spread = size*(.76+t*.85);
      g.drawImage(cinematicSmokeTexture((seed+i)%4),wind*age*9+(i-1)*spread*.47-spread/2,
        -spread*.57-t*(size*.72+i*7),spread,spread);
    }
  }
  if (!energy && t < fireEnd) {
    const progress = t/fireEnd;
    const bloom = size * (.56 + Math.min(1,progress*3)*.67);
    g.globalAlpha = (1-progress)**.65 * (reduced ? .68 : 1);
    g.drawImage(victoryFireTexture(seed%4),-bloom,-bloom*1.11,bloom*2,bloom*1.92);
    if (!reduced && t >= .055 && (heavy || incendiary || style === 'blast')) {
      const lobe = bloom * .72;
      g.globalAlpha *= .68;
      g.drawImage(victoryFireTexture((seed+1)%4),bloom*.22-lobe,-bloom*.70-lobe,lobe*2,lobe*2);
    }
  }
  const flash = Math.max(0,1-t/(energy ? .65 : .33));
  if (flash) {
    g.globalCompositeOperation = 'screen';
    g.globalAlpha = flash * (reduced ? .45 : .90);
    const width = size*(.65+t*.95);
    drawEffectLight(color,0,0,width,energy ? width*.72 : width*.88);
    g.globalCompositeOperation = 'source-over';
  }
  if (!reduced) {
    g.globalAlpha = (1-t)*.76;
    g.strokeStyle = energy ? color : '#ffdaa6';
    g.lineWidth = heavy ? 2.4 : 1.25;
    g.beginPath();
    g.ellipse(0,0,Math.max(1,r*t*1.68),Math.max(1,r*t*(energy ? .88 : .46)),0,0,Math.PI*2);
    g.stroke();
    for (let i=0;i<(heavy ? 12 : 7);i++) {
      const angle = i*2.4+seed;
      const reach = size * (.55+hash(seed+i)*.76) * (.14 + t);
      const x = Math.cos(angle)*reach, y = Math.sin(angle)*reach - (energy ? 0 : size*t*(1-t));
      g.beginPath();
      if (energy) {
        const kink = electrical ? Math.sin(age*.7+i)*13 : Math.sin(i+age*.2)*3;
        g.moveTo(x*.18,y*.18);g.lineTo(x*.48+kink,y*.48);g.lineTo(x*.73-kink*.5,y*.73);g.lineTo(x,y);
      } else {
        g.moveTo(x*.75,y*.69);g.lineTo(x,y);
        g.fillStyle = i%3 ? '#fff0b4' : color;
        g.fillRect(x,y,heavy && i%3===0 ? 4 : 2,2);
      }
      g.stroke();
    }
  }
  g.restore();
}

function poly(points,fill,stroke='#17232b'){g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.stroke()}function legacyMech(u,i){if(u.hp<=0)return;let m=mount(u),t=u.t,col=types[t][2],y=ground(u.x);g.save();g.translate(u.x,y);g.fillStyle='#0008';g.beginPath();g.ellipse(0,0,t===5?43:31,5,0,0,7);g.fill();g.scale(m.dir,1);g.lineWidth=.8;
function P(p,c=col){let xs=p.map(v=>v[0]),ys=p.map(v=>v[1]),gr=g.createLinearGradient(Math.min(...xs),Math.min(...ys),Math.max(...xs)+1,Math.max(...ys)+1);gr.addColorStop(0,'#dce6e9');gr.addColorStop(.19,c);gr.addColorStop(.65,c);gr.addColorStop(1,'#27313c');poly(p,gr,'#101722')}
function D(p,c='#243440'){poly(p,c,'#101722')}function L(p,c='#b8cbd1'){g.beginPath();p.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=c;g.lineWidth=.65;g.stroke()}function J(x,y,r){g.fillStyle='#111b25';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='#82909c';g.stroke();g.beginPath();g.arc(x,y,r*.48,0,7);g.fillStyle='#53616b';g.fill()}function V(x,y,w,n){for(let k=0;k<n;k++){g.fillStyle='#101923';g.fillRect(x,y+k*2.6,w,1.5);g.fillStyle='#a2afb4';g.fillRect(x,y+k*2.6+1.5,w,.45)}}function E(x,y,w,h,c='#8ffaff'){g.shadowColor=c;g.shadowBlur=5;g.fillStyle=c;g.fillRect(x,y,w,h);g.shadowBlur=0}function mark(x,y){g.fillStyle='#e4e5db';g.font='bold 5px monospace';g.textAlign='left';g.fillText(['01','06','09','77','13','88'][t],x,y)}
// Original layered cel-shaded mechanical bodies, distinct silhouettes.
let palette=[['#e7edf0','#365c83','#c77a38'],['#91a47a','#344b3b','#d55d49'],['#a8a2c4','#49445e','#f4b96b'],['#d6ad73','#65523d','#e8d79a'],['#82c8d5','#284e64','#e6f7ff'],['#a87561','#463d42','#ffb46d']][t], [armor,trim,accent]=palette;
function plate(points,c=armor){P(points,c);let a=points[0],b=points[1];L([a,b],'#e5edf1');}
function bolt(x,y){g.fillStyle='#17222d';g.beginPath();g.arc(x,y,1.25,0,7);g.fill();g.fillStyle='#c4cbd0';g.fillRect(x-.5,y-.6,1,.7)}
function piston(x,y,x2,y2){g.lineWidth=4;L([[x,y],[x2,y2]],'#202b36');g.lineWidth=2;L([[x,y],[x2,y2]],'#aebdc7');g.lineWidth=.65;}
if(t===5){for(let x of [-25,23]){plate([[x-17,-22],[x+14,-22],[x+21,-12],[x+15,0],[x-18,0],[x-23,-9]],trim);for(let k=-12;k<=12;k+=6){J(x+k,-9,4);L([[x+k-2,-19],[x+k+2,-19]],armor)}plate([[x-16,-24],[x+15,-24],[x+18,-17],[x-18,-17]]);}
plate([[-37,-27],[-26,-43],[25,-43],[38,-27],[29,-20],[-30,-20]]);plate([[-27,-44],[-23,-65],[-10,-76],[13,-74],[29,-58],[24,-40]]);for(let x of [-29,26]){plate([[x-9,-62],[x+7,-65],[x+12,-42],[x-8,-34]],trim);V(x-5,-55,10,5)}D([[-12,-68],[15,-68],[19,-60],[-12,-59]]);E(-8,-65,21,2,accent);mark(-18,-48);
}else{
let wide=[13,14,19,13,10][t], hip=-36, shoulder=[23,25,34,24,19][t];
// Backpack, radiators and silhouette-specific equipment.
plate([[-20,-72],[-32,-67],[-33,-42],[-23,-34],[-17,-48]],trim);V(-29,-64,8,6);E(-28,-43,5,2,accent);
if(t===4){plate([[-22,-70],[-39,-88],[-33,-54],[-23,-40]],armor);plate([[13,-66],[30,-85],[24,-49],[17,-42]],armor)}
if(t===3){plate([[-30,-81],[-18,-83],[-15,-51],[-29,-45]],trim);V(-27,-77,9,8)}
for(let side of [-1,1]){let x=side*wide, far=side<0,c=far?trim:armor;J(x*.7,hip,5);piston(x*.7,hip,x,-21);plate([[x-7,-36],[x+5,-36],[x+9,-24],[x+4,-19],[x-8,-23]],c);J(x,-20,5);plate([[x-7,-23],[x+5,-24],[x+9,-18],[x+3,-13],[x-7,-17]],armor);piston(x-4,-17,x-5,-5);plate([[x-6,-17],[x+6,-17],[x+9,-6],[x+14,-3],[x+13,0],[x-11,0],[x-10,-7]],c);plate([[x-5,-15],[x+4,-15],[x+6,-7],[x-4,-5]],armor);L([[x-8,-3],[x+12,-3]],'#111923');bolt(x+4,-10);}
D([[-10,-48],[10,-48],[9,-34],[-9,-34]],trim);V(-7,-46,14,4);plate([[-17,-39],[-5,-38],[-6,-28],[-19,-30]]);plate([[5,-38],[17,-39],[20,-30],[7,-28]]);plate([[-4,-38],[4,-38],[6,-30],[-5,-30]],trim);
// Tapered torso with separate breastplates and recessed cooling ducts.
plate([[-shoulder+5,-65],[-10,-70],[10,-70],[shoulder-5,-64],[15,-46],[0,-42],[-15,-46]],trim);plate([[-shoulder+7,-64],[-3,-66],[-4,-51],[-14,-47]],armor);plate([[3,-66],[shoulder-7,-64],[14,-47],[4,-51]],armor);plate([[-4,-64],[4,-64],[7,-50],[0,-46],[-7,-50]],trim);E(-2,-59,4,5,accent);V(-13,-60,6,4);V(7,-60,6,4);bolt(-14,-49);bolt(14,-49);
for(let side of [-1,1]){let x=side*shoulder;J(x*.85,-57,6);let c=side<0?trim:armor;plate([[x-9,-66],[x+6,-70],[x+11,-60],[x+7,-51],[x-8,-52]],c);if(t===2)plate([[x-12,-70],[x+9,-73],[x+15,-61],[x+11,-49],[x-10,-50]],armor);J(x,-48,5);piston(x,-49,x+side*2,-37);plate([[x-6,-48],[x+5,-48],[x+8,-37],[x+3,-32],[x-7,-36]],c);V(x-3,-45,5,3);J(x+side*2,-35,3);}
// Helmet: unique crest, faceplate, optics and side mechanisms.
J(0,-70,5);plate([[-10,-72],[-12,-80],[-7,-88],[5,-89],[12,-83],[13,-75],[6,-69],[-5,-69]]);D([[-8,-81],[11,-81],[12,-76],[-7,-76]],trim);E(t===1?3:-5,-79,t===1?5:14,2,accent);plate([[-6,-75],[7,-75],[5,-70],[-3,-69]],armor);J(-10,-77,3);if(t===0){plate([[-9,-84],[-19,-91],[-12,-78]],armor);plate([[1,-88],[5,-96],[8,-87]],accent)}if(t===1)L([[-9,-85],[-12,-98]],armor);if(t===2)plate([[-14,-83],[-8,-91],[9,-91],[15,-83]],trim);if(t===3)plate([[8,-86],[18,-84],[18,-78],[10,-77]],trim);if(t===4)plate([[-9,-85],[-18,-95],[-5,-89]],armor);mark(-12,-48);
if(t===0||t===1){plate([[-shoulder-10,-58],[-shoulder-1,-62],[-shoulder+3,-37],[-shoulder-7,-27],[-shoulder-15,-34]],armor);L([[-shoulder-9,-55],[-shoulder-8,-34]],trim);}
}
g.restore();
// Distinct weapon assemblies, preserving the exact ballistic muzzle.
g.save();g.translate(m.x,m.y);g.rotate(-m.r);let flip=m.dir<0?-1:1;g.scale(1,flip);if(m.turret){J(0,0,t===5?11:8);P([[-12,-8],[12,-9],[21,-5],[m.len,-4],[m.len,4],[20,5],[10,9],[-12,8]],t===5?'#8e665e':col);P([[15,-5],[m.len-4,-5],[m.len-4,-2],[15,-2]],'#aab8bf');V(-7,-5,12,4);if(t===3){P([[4,-11],[26,-11],[30,-7],[4,-7]],'#596b73')}if(t===5){P([[8,5],[m.len-2,5],[m.len-2,9],[8,9]],'#39434c')}}else{P([[-10,-6],[3,-8],[15,-7],[23,-4],[m.len,-3],[m.len,3],[19,5],[8,7],[-8,5]],t===4?'#4c7888':'#647682');P([[1,5],[8,5],[6,13],[0,12]],'#26343e');P([[8,6],[14,6],[12,13],[7,13]],'#39454d');P([[3,-9],[13,-9],[16,-6],[3,-6]],'#899ba3');V(12,-3,7,3);E(-4,-2,7,2,t===1?'#ffb56e':'#8ffaff');}P([[10,-6],[m.len-7,-6],[m.len-7,-3],[13,-3]],'#b7c4cb');L([[12,2],[m.len-7,2]],'#d0dce0');D([[m.len-5,-5],[m.len,-5],[m.len,5],[m.len-5,5]],'#17232c');L([[m.len-4,-4],[m.len-4,4]]);g.restore();g.fillStyle=i===turn?'#ffcf86':'#d4e3e9';g.font='12px monospace';g.textAlign='center';}

function loadImage(src,priority=0) {
  if(typeof requestImageAsset==='function')return requestImageAsset(src,priority);
  const image = new Image();
  const ready = new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error('Could not load ' + src));
  });
  image.src = src;
  return {image, ready};
}

const chassisAssets=[];

// Mount position and projectile distance still come from combat's existing mount().
const chassisArt = [
  {
    body: './assets/images/vanguard-body.png?v=2.23.1.6',
    weapon: './assets/images/vanguard-weapon.png?v=2.23.1.6',
    wreck: './assets/images/vanguard-wreck-clean.png?v=2.23.1.6',
    pivot: [68 / 327, 60.5 / 116], muzzle: [326.5 / 327, 60.5 / 116],
    bodyAnchor: [.5, 1], wear: [[.64,.34],[.38,.27]], wreckOrigin: [.51,.47], intensity: 1,
  },
  {
    body: './assets/images/chassis/marauder-body.png?v=2.23.1.6',
    weapon: './assets/images/chassis/marauder-weapon.png?v=2.23.1.6',
    wreck: './assets/images/chassis/marauder-wreck.png?v=2.23.1.6',
    pivot: [.29,.53], muzzle: [.99,.53],
    bodyAnchor: [.50,1], wear: [[.51,.37],[.30,.25]], wreckOrigin: [.49,.46], intensity: 1.05,
  },
  {
    body: './assets/images/chassis/titan-body.png?v=2.23.1.6',
    weapon: './assets/images/chassis/titan-weapon.png?v=2.23.1.6',
    wreck: './assets/images/chassis/titan-wreck.png?v=2.23.1.6',
    pivot: [.33,.49], muzzle: [.99,.49],
    bodyAnchor: [.50,1], wear: [[.52,.39],[.28,.24]], wreckOrigin: [.56,.48], intensity: 1.24,
  },
  {
    body: './assets/images/chassis/longbow-body.png?v=2.23.1.6',
    weapon: './assets/images/chassis/longbow-weapon.png?v=2.23.1.6',
    wreck: './assets/images/chassis/longbow-wreck.png?v=2.23.1.6',
    pivot: [69/2132,111/235], muzzle: [2099/2132,114/235],
    bodyAnchor: [.50,1], wear: [[.45,.35],[.57,.52]], wreckOrigin: [.48,.56], intensity: 1,
  },
  {
    body: './assets/images/chassis/phantom-body.png?v=2.23.1.6',
    weapon: './assets/images/chassis/phantom-weapon.png?v=2.23.1.6',
    wreck: './assets/images/chassis/phantom-wreck.png?v=2.23.1.6',
    pivot: shiverveilAttachment.bore, muzzle: shiverveilAttachment.muzzle,
    bodyAnchor: [.50,1], wear: [[.58,.32],[.42,.52]], wreckOrigin: [.49,.51], intensity: .84,
  },
  {
    body: './assets/images/chassis/behemoth-body.png?v=2.23.1.6',
    weapon: './assets/images/chassis/behemoth-weapon.png?v=2.23.1.6',
    wreck: './assets/images/chassis/behemoth-wreck.png?v=2.23.1.6',
    pivot: [.33,.50], muzzle: [.99,.50],
    bodyAnchor: [.50,1], wear: [[.54,.36],[.32,.53]], wreckOrigin: [.55,.50], intensity: 1.35,
  },
];

function chassisWeaponFrame(image, art, m) {
  const [pivotX, pivotY] = art.pivot;
  const [muzzleX, muzzleY] = art.muzzle;
  const dx = (muzzleX - pivotX) * image.naturalWidth;
  const dy = (muzzleY - pivotY) * image.naturalHeight;
  const scale = (m.len + 2) / Math.hypot(dx, dy);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;

  return {left:-pivotX*width,top:-pivotY*height,width,height,rotation:Math.atan2(dy,dx)};
}

const previewImageBounds=new WeakMap();

function chassisArtworkBounds(image) {
  const cached=previewImageBounds.get(image);
  if(cached)return cached;
  const layer=document.createElement('canvas');
  const width=image.naturalWidth??image.width,height=image.naturalHeight??image.height;
  const sample=Math.min(1,240/Math.max(width,height));
  layer.width=Math.max(1,Math.round(width*sample));
  layer.height=Math.max(1,Math.round(height*sample));
  const context=layer.getContext('2d',{willReadFrequently:true});
  context.drawImage(image,0,0,layer.width,layer.height);
  const {data}=context.getImageData(0,0,layer.width,layer.height);
  let left=layer.width,top=layer.height,right=-1,bottom=-1;
  for(let y=0;y<layer.height;y++)for(let x=0;x<layer.width;x++){
    if(data[(y*layer.width+x)*4+3]<64)continue;
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  const sx=width/layer.width,sy=height/layer.height;
  const result=right<0?{x:0,y:0,width,height}:
    {x:left*sx,y:top*sy,width:(right-left+1)*sx,height:(bottom-top+1)*sy};
  previewImageBounds.set(image,result);
  return result;
}

const rosterArtworkScales=Object.freeze([1,1,.95,.90,.85,.80]);

function chassisPreviewScale(canvas,width,height,rosterScale) {
  if(rosterScale===undefined)return Math.min((canvas.width-10)/164,(canvas.height-12)/120);
  // Share a reference frame across poses. Wrecks use the same scale as their
  // standing chassis and wide cannons still fit in narrow roster slots.
  return Math.min((canvas.width-8)/Math.max(123,width),
    canvas.height*.94*rosterScale/Math.max(mechSpriteHeight,height));
}

function drawShiverveilGrip(context,body,left,top,width,height) {
  context.save();
  context.beginPath();
  shiverveilAttachment.handLayer.forEach(([x,y],index)=>{
    if(index)context.lineTo(left+x*width,top+y*height);
    else context.moveTo(left+x*width,top+y*height);
  });
  context.closePath();
  context.clip();
  context.drawImage(body,left,top,width,height);
  context.restore();
}

function drawBriefingChassis(canvas,t,body,weapon,angle=0,rosterScale) {
  const context=canvas.getContext('2d');
  const bounds=chassisArtworkBounds(body);
  const bodyScale=mechSpriteHeight/bounds.height;
  const width=(body.naturalWidth??body.width)*bodyScale,height=(body.naturalHeight??body.height)*bodyScale;
  const left=-(bounds.x+bounds.width/2)*bodyScale,top=-(bounds.y+bounds.height)*bodyScale;
  const art=chassisArt[t],{dx,dy,length}=chassisMountGeometry(t);
  const frame=chassisWeaponFrame(weapon,art,{len:length-2});
  const radians=angle*Math.PI/180;
  const bore=t===4?shiverveilBoreOffset(radians,1):{x:0,y:0};
  const x=t===4?left+width*shiverveilAttachment.hand[0]+bore.x:dx;
  const y=t===4?top+height*shiverveilAttachment.hand[1]+bore.y:-dy;
  let artworkLeft=left+bounds.x*bodyScale;
  let artworkRight=Math.max(artworkLeft+bounds.width*bodyScale,x+frame.left+frame.width);
  let artworkTop=-mechSpriteHeight, artworkBottom=0;
  if(rosterScale!==undefined){
    const rotation=-radians-frame.rotation,cos=Math.cos(rotation),sin=Math.sin(rotation);
    const barrel=chassisArtworkBounds(weapon);
    artworkRight=artworkLeft+bounds.width*bodyScale;
    for(const u of [barrel.x,barrel.x+barrel.width]){
      for(const v of [barrel.y,barrel.y+barrel.height]){
        const px=frame.left+u*frame.width/weapon.naturalWidth;
        const py=frame.top+v*frame.height/weapon.naturalHeight;
        const pointX=x+px*cos-py*sin,pointY=y+px*sin+py*cos;
        artworkLeft=Math.min(artworkLeft,pointX);
        artworkRight=Math.max(artworkRight,pointX);
        artworkTop=Math.min(artworkTop,pointY);
        artworkBottom=Math.max(artworkBottom,pointY);
      }
    }
  }
  const scale=chassisPreviewScale(canvas,artworkRight-artworkLeft,artworkBottom-artworkTop,rosterScale);
  context.save();
  context.translate(canvas.width/2-(artworkLeft+artworkRight)*scale/2,
    canvas.height-(rosterScale===undefined?6:2)-artworkBottom*scale);
  context.scale(scale,scale);
  context.drawImage(body,left,top,width,height);
  context.save();
  context.translate(x,y);
  context.rotate(-radians-frame.rotation);
  context.drawImage(weapon,frame.left,frame.top,frame.width,frame.height);
  context.restore();
  if(t===4)drawShiverveilGrip(context,body,left,top,width,height);
  context.restore();
}

function drawBriefingStaticChassis(canvas,t,image,status,rosterScale) {
  const context=canvas.getContext('2d'),bounds=chassisArtworkBounds(image);
  const collapsedHeight=wreckSpriteSize({t},image).height;
  const completion=status==='stage-25'?.25:status==='stage-50'?.5:0;
  const height=collapsedHeight+(mechSpriteHeight-collapsedHeight)*completion;
  const width=height*bounds.width/bounds.height;
  const scale=chassisPreviewScale(canvas,width,height,rosterScale);
  context.drawImage(image,bounds.x,bounds.y,bounds.width,bounds.height,
    (canvas.width-width*scale)/2,canvas.height-2-height*scale,width*scale,height*scale);
}

function drawChassisWeapon(image, m, frame) {
  g.save();
  g.translate(m.x, m.y);
  g.rotate(-m.r);
  if (m.dir < 0) g.scale(1, -1);
  g.rotate(-frame.rotation);
  g.drawImage(image, frame.left, frame.top, frame.width, frame.height);
  g.restore();
}

const scavengerArt = {
  flight: {src:'./assets/images/scavenger/r7-flight.webp?v=2.23.1.6', anchor:[234,154]},
  scan: {src:'./assets/images/scavenger/r7-scan.webp?v=2.23.1.6', anchor:[211,135]},
  loaded: {src:'./assets/images/scavenger/r7-loaded.webp?v=2.23.1.6', anchor:[216,140]},
  empty: {src:'./assets/images/scavenger/r7-empty.webp?v=2.23.1.6', anchor:[222,155]}
};

function loadScavengerArt(priority=0) {
  return Object.values(scavengerArt).map(art => {
    art.asset = loadImage(art.src,priority);
    return art.asset.ready;
  });
}

function chassisPreviewAssets(t,priority=0) {
  const {body,weapon}=chassisArt[t];
  return chassisAssets[t]??=[loadImage(body,priority),loadImage(weapon,priority)];
}

function battleChassisAssets(t,priority=0) {
  const assets=chassisPreviewAssets(t,priority);
  assets[2]??=loadImage(chassisArt[t].wreck,Math.max(priority,2));
  return assets;
}

function wreckSpriteSize(unit, image) {
  const height = (50 + chassisArt[unit.t].intensity * 8) * mechScale(unit);
  return {width:height * image.naturalWidth / image.naturalHeight,height};
}

function mech(unit,index,battle=false,shieldPoints){
  if(battle&&unit.objectiveWithdrawn||unit.objectiveEscaped)return;
  if(battle&&unit.objectiveObject&&typeof drawCampaignMissionObject==='function')return drawCampaignMissionObject(unit);
  const faction=battle&&unit.ai&&unit.factionId;
  const drawn=faction&&typeof withFactionLivery==='function'?
    withFactionLivery(faction,()=>drawMechArt(unit,index,battle,shieldPoints),unit.enemyUnitId??unit.vehicleId):
    drawMechArt(unit,index,battle,shieldPoints);
  if(battle&&unit.objectiveAsset==='rescue'&&unit.hp>0)
    drawWreckCombustion(g,unit.x+9,mechBaseY(unit)-27,16,true);
  return drawn;
}

function drawMechArt(unit, index, battle, shieldPoints) {
  if(battle&&typeof groundVehicle==='function'&&groundVehicle(unit)){drawGroundVehicle(g,unit);return;}
  if(battle&&typeof quadMech==='function'&&quadMech(unit)&&drawQuadMech(unit))return;
  if(battle&&typeof heavyMech==='function'&&heavyMech(unit)&&drawHeavyMech(unit,shieldPoints))return;
  if(battle&&typeof isEnforcer==='function'&&isEnforcer(unit)&&drawEnforcer(unit))return;
  if(battle&&typeof isJackal==='function'&&isJackal(unit)&&drawJackal(unit))return;
  if(battle&&typeof isStalker==='function'&&isStalker(unit)&&drawStalker(unit))return;
  if(battle&&unit.enemyUnitId&&typeof loadEnemyArt==='function')loadEnemyArt(unit.enemyUnitId);
  if (!battle && unit.hp <= 0) return;
  const [body, weapon, wreck] = battleChassisAssets(unit.t);
  const art = chassisArt[unit.t];
  const level = battle ? damageLevel(unit) : 0;
  const moving = battle && !windMotionReduced();
  const reaction = moving ? mechReactions.get(unit) : undefined;
  const hitAge = reaction ? mechVisualTick - reaction.start : Infinity;
  if(level===5&&drawPlayerChassisWreck(unit))return;
  const exactMount=battle&&directPlayerWeaponAim(unit);
  const pose = moving && typeof enemyAim !== 'undefined' && enemyAim?.unit === unit ? enemyAim : null;
  const visualFacing=aimFacing(unit,unit.angle);
  const angle=battle?mechWeaponVisualAngle(unit,visualFacing):unit.angle;
  const mountPoint=mount(unit,angle,visualFacing);
  const scale = battle ? mechScale(unit) : 1;
  const {width,height} = level === 5 ? wreckSpriteSize(unit,wreck.image) :
    {width:mechSpriteWidths[unit.t] * scale,height:mechSpriteHeight * scale};
  const facing = level === 5 ? (unit.facing ?? (unit.angle > 90 ? -1 : 1)) : mountPoint.dir;
  const anchor = level === 5 ? [.5, 1] : art.bodyAnchor;
  const left = -width * anchor[0], top = -height * anchor[1];
  const altitude=battle&&level!==5?vanguardAltitude(unit):0;
  const y=battle&&level!==5?tacticalJumpBaseY(unit,facing):ground(unit.x);
  if(altitude>0)drawJumpExhaust(unit,y,facing,scale,[[-22,-12],[22,-12]],vanguardJumpMotion);

  const visual = level !== 5 && battle && firingVisual?.unit === unit ? firingVisual : null;
  const heavy = visual && ['siege', 'blast'].includes(visual.profile.style);
  const activeRecoil = moving && visual;
  const recoil = activeRecoil ? (heavy ? 9 : 4.5) *
    Math.min(1, visual.age / 2) * Math.max(0, 1 - visual.age / 19) ** 2 : 0;
  const response = !exactMount&&hitAge < 13 ? reaction.direction * (2 + 5 * reaction.strength) *
    Math.sin(Math.PI * (hitAge+1) / 14) : 0;
  const idle = !exactMount&&moving && level < 5 && !visual && !pose && hitAge > 14 ?
    Math.sin(mechVisualTick * .055 + unit.t * 1.7 + index) : 0;
  g.save();
  g.translate(unit.x, y+altitude);
  g.fillStyle = '#0007';
  g.beginPath();
  g.ellipse(0, 1, width * .48, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.translate(response - facing * recoil * .18, -altitude);
  g.scale(facing, 1);
  if (idle) g.rotate(idle * .006);
  const image = level === 5 ? wreck.image : battleSprite(unit.t, level, body.image);
  if(battle&&unit.ai&&unit.factionId&&typeof paintFactionLayer==='function')
    paintFactionLayer(g,image,level===5?'wreck':'hull',left,top,width,height);
  else g.drawImage(image,left,top,width,height);
  g.restore();

  if (level !== 5) {
    mountPoint.x += response - facing * recoil * .18 - Math.cos(mountPoint.r) * recoil;
    mountPoint.y += Math.sin(mountPoint.r) * recoil;
    if(!mechWeaponPoses.has(unit))mountPoint.r += idle * .012;
    const frame=chassisWeaponFrame(weapon.image,art,mountPoint);
    drawChassisWeapon(weapon.image,mountPoint,frame);
    if(unit.t===4){
      g.save();
      g.translate(unit.x+response-facing*recoil*.18,y);
      g.scale(facing,1);
      if(idle)g.rotate(idle*.006);
      drawShiverveilGrip(g,image,left,top,width,height);
      g.restore();
    }
    if(shieldPoints){
      const bodyAngle=idle*.006, bodyX=unit.x+response-facing*recoil*.18;
      const pitch=-mountPoint.r, roll=-frame.rotation;
      for(const sx of [0,1])for(const sy of [0,1]){
        const bx=left+sx*width, by=top+sy*height;
        shieldPoints.push([bodyX+facing*(bx*Math.cos(bodyAngle)-by*Math.sin(bodyAngle)),
          y+bx*Math.sin(bodyAngle)+by*Math.cos(bodyAngle)]);
        const wx=frame.left+sx*frame.width, wy=frame.top+sy*frame.height;
        const fx=wx*Math.cos(roll)-wy*Math.sin(roll);
        const fy=mountPoint.dir*(wx*Math.sin(roll)+wy*Math.cos(roll));
        shieldPoints.push([mountPoint.x+fx*Math.cos(pitch)-fy*Math.sin(pitch),
          mountPoint.y+fx*Math.sin(pitch)+fy*Math.cos(pitch)]);
      }
    }
    if (visual && visual.age < 16)
      drawWeaponDischarge(exactMount?{...visual,muzzle:mountedMuzzleVector(mountPoint)}:visual);
  }
  if (level) drawMechWear(unit, level, unit.x + response, y, facing, width, height, left, top);
  if(battle&&level!==5){
    const failures={port:[-.30,-.62],starboard:[.30,-.62],targeting:[.17,-.82],
      power:[-.13,-.37],comms:[-.23,-.77]};
    for(const id of unit.failedSystems??[]){
      const socket=failures[id];
      if(socket)drawComponentCombustion(g,unit.x+response-facing*recoil*.18+facing*width*socket[0],
        y+height*socket[1],5,id.length*19);
    }
  }
}

function hash(n){let v=Math.sin(n*127.1+311.8)*43758.5453;return v-Math.floor(v)}
const groundPal={Highlands:['#a3b96a','#53683a','#75634b','#49463d','#a19b83'],Desert:['#f1c58b','#b47b48','#a15c36','#633c30','#e0a16a'],'Ruined city':['#b3b9bd','#686e73','#51555b','#343941','#90999f'],'Lunar frontier':['#d0d5e2','#858c9e','#656b7e','#383e50','#a5adbf'],Frozen:['#d4efff','#88a9bd','#607e94','#38475a','#c5dee9'],Volcanic:['#ba7c52','#5e4237','#70504a','#351f29','#ba8974'],Alien:['#baabd8','#6b537f','#54465f','#352942','#b3a0d0']};
// A terrain variant shares all procedural palette consumers, including impact and hazard effects.
for(const [name,environment] of Object.entries(environmentDefinitions)){
  if(environment.groundPalette)groundPal[name]=groundPal[environment.groundPalette];
}
let groundTextures={};
function groundTexture(key){if(groundTextures[key]?.width===W)return groundTextures[key];let c=document.createElement('canvas');c.width=W;c.height=H;let t=c.getContext('2d'),p=groundPal[key];let grad=t.createLinearGradient(0,0,0,H);grad.addColorStop(0,p[2]);grad.addColorStop(1,p[3]);t.fillStyle=grad;t.fillRect(0,0,W,H);for(let i=0;i<1800;i++){let x=hash(i+123)*W,y=hash(i+8921)*H,r=3+hash(i+31)*22;t.beginPath();t.moveTo(x-r,y);t.lineTo(x-r*.4,y-r*.38);t.lineTo(x+r*.55,y-r*.28);t.lineTo(x+r,y+r*.18);t.lineTo(x+r*.2,y+r*.45);t.closePath();t.fillStyle=i%3===0?p[4]:p[3];t.globalAlpha=.12+hash(i+83)*.32;t.fill();t.strokeStyle=p[4];t.lineWidth=.6;t.stroke();}t.globalAlpha=1;return groundTextures[key]=c;}
function drawLegacyGround(){let p=groundPal[biome];g.save();g.beginPath();g.moveTo(0,H);terrain.forEach((y,x)=>g.lineTo(x,y));g.lineTo(W,terrain[W-1]);g.lineTo(W,H);g.closePath();g.clip();g.drawImage(groundTexture(biome),0,0);for(let k=5;k>=0;k--){g.beginPath();g.moveTo(0,H);for(let x=0;x<W;x+=2)g.lineTo(x,ground(x)+k*12+Math.sin(x*.035+k)*Math.min(k*2,7));g.lineTo(W,H);g.closePath();if(k===0){g.fillStyle=p[1];g.globalAlpha=.23;g.fill();}else{g.strokeStyle=k%2?p[4]:p[3];g.globalAlpha=.38;g.lineWidth=2+k*.4;g.stroke();}}g.globalAlpha=1;g.beginPath();for(let x=0;x<W;x+=2){let y=ground(x);x?g.lineTo(x,y):g.moveTo(x,y);}for(let x=W-1;x>=0;x-=2)g.lineTo(x,ground(x)+7+hash(x+42)*4);g.closePath();g.fillStyle=p[1];g.fill();g.restore();g.beginPath();terrain.forEach((y,x)=>x?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=p[0];g.lineWidth=2;g.stroke();for(let i=0;i<260;i++){let x=hash(i+774)*W,y=ground(x),r=2+hash(i+909)*5;g.save();g.translate(x,y);if(biome==='Highlands'&&i%3!==0){g.strokeStyle=i%2?p[0]:p[1];g.lineWidth=1.2;g.beginPath();g.moveTo(-2,1);g.lineTo(-r,-r);g.moveTo(0,1);g.lineTo(1,-r*1.5);g.moveTo(2,1);g.lineTo(r,-r*.8);g.stroke();}else{poly([[-r,1],[-r*.5,-r*.6],[r*.3,-r],[r,1]],p[3],p[4]);}g.restore();}g.lineWidth=1;}

let environmentArt = {};
let cachedTerrain;
let weatherDrift = 0;

function releaseEnvironmentArt() {
  environmentArt = {};
  briefingSceneRequest = null;
  cachedTerrain = null;
  cachedBackdrop = null;
  groundTextures={};
}

function requestEnvironmentMaterials(name,id,priority=0,refresh=false) {
  if (typeof Image === 'undefined') return;
  briefingSceneRequest = null;
  const definition = environmentArtwork(name,id);
  const prior=environmentArt[name];
  if (!refresh&&prior?.definition===definition&&(!prior.scope||prior.scope===imageBattleScope)){
    if(priority<prior.priority){
      prior.priority=priority;
      for(const url of prior.requested)loadImage(url,priority);
    }
    return;
  }

  const base = environmentDefinitions[definition.biome ?? name];
  const assets = {definition,scope:typeof imageBattleScope==='number'?imageBattleScope:0,background:null, materials:null, weather:[], ready:false, priority, requested:new Set()};
  environmentArt = {[name]:assets};
  const active = () => environmentArt[name] === assets;
  async function imageAsset(url, fallback) {
    if (!url) return null;
    assets.requested.add(url);
    const asset = loadImage(url,assets.priority);
    try {
      await asset.ready;
      return asset.image.naturalWidth ? asset : null;
    } catch {
      return active() && fallback && fallback !== url ? imageAsset(fallback) : null;
    }
  }

  const backgroundReady=imageAsset(definition.background,base.background).then(background => {
    if (active()) assets.background = background;
  });
  const materialsReady=Promise.all(Object.entries(definition.materials).map(async ([key,url]) =>
    [key,await imageAsset(url,base.materials[key])])).then(entries => {
    if (!active()) return;
    const materials = Object.fromEntries(entries.filter(([,asset]) => asset));
    if (materials.surface && materials.geology && materials.scorch) assets.materials = materials;
    assets.ready = true;
  });
  assets.readyForBattle=Promise.all([backgroundReady,materialsReady]);
  Promise.all(definition.weatherArt.map(url => imageAsset(url))).then(weather => {
    if (active()) assets.weather = weather.filter(Boolean);
  });
}

function terrainBand(depth) {
  g.beginPath();
  g.moveTo(0, terrain[0]);
  for (let x = 1; x < W; x++) g.lineTo(x, terrain[x]);
  g.lineTo(W, terrain[W - 1]);
  if (depth === undefined) {
    g.lineTo(W, H);
    g.lineTo(0, H);
  } else {
    for (let x = W - 1; x >= 0; x--) g.lineTo(x, Math.min(H, terrain[x] + depth));
  }
  g.closePath();
}

// Reflect alternating tiles so adjacent edges match without stretching the source.
function drawEnvironmentTiles(image, width) {
  const height = width * image.naturalHeight / image.naturalWidth;
  for (let y = 0, row = 0; y < H; y += height, row++) {
    for (let x = 0, column = 0; x < W; x += width, column++) {
      g.save();
      g.translate(x + (column % 2) * width, y + (row % 2) * height);
      g.scale(column % 2 ? -1 : 1,row % 2 ? -1 : 1);
      g.drawImage(image,0,0,width,height);
      g.restore();
    }
  }
}

function drawMaterialGround(materials, authored) {
  const {surface, geology, scorch} = materials;
  g.save();
  terrainBand();
  g.clip();
  g.fillStyle = biome === 'Desert' ? '#563d32' : groundPal[biome][3];
  g.fillRect(0, 0, W, H);
  if (authored) drawEnvironmentTiles(geology.image,720);
  else for (let y = 200; y < H; y += 103) {
    const offset = y % 3 * 47;
    for (let x = -offset; x < W; x += 720) g.drawImage(geology.image, x, y, 720, 103);
  }
  g.save();
  terrainBand(24);
  g.clip();
  if (authored) drawEnvironmentTiles(surface.image,256);
  else for (let x = 0; x < W; x += 256) {
    for (let y = 0; y < H; y += 256) g.drawImage(surface.image, x, y, 256, 256);
  }
  for (const [x, radius, type] of terrainScarsFor(terrain)) {
    if (type) continue;
    const y = ground(x);
    g.save();
    g.beginPath();
    g.ellipse(x, y + 2, radius * .82, Math.min(26, radius * .32), 0, 0, Math.PI * 2);
    g.clip();
    g.globalAlpha = .72;
    g.drawImage(scorch.image, x - radius, y - 24, radius * 2, 56);
    g.globalAlpha = .58;
    g.strokeStyle = groundPal[biome][3];
    g.lineWidth = 3;
    g.beginPath();
    const first = Math.max(0,Math.ceil(x-radius*.75));
    const last = Math.min(W-1,Math.floor(x+radius*.75));
    for (let column=first;column<=last;column++) {
      g.lineTo(column,ground(column)+1.5+hash(column+x)*2.5);
    }
    g.stroke();
    g.restore();
  }
  g.restore();
  g.restore();
  g.beginPath();
  g.moveTo(0, terrain[0]);
  for (let x = 1; x < W; x++) g.lineTo(x, terrain[x]);
  g.strokeStyle = biome === 'Desert' ? '#e2ac72b3' : groundPal[biome][0] + 'b3';
  g.lineWidth = 1.4;
  g.stroke();
  g.lineWidth = 1;
}

function drawTerrainGrass(image,height) {
  if(!image?.naturalWidth||!height)return;
  const loss=clearedVegetation.get(terrain);
  const scars=new Uint8Array(W);
  for(const [x,radius] of terrainScarsFor(terrain))
    scars.fill(1,Math.max(0,Math.floor(x-radius)),Math.min(W,Math.ceil(x+radius)+1));
  const period=Math.min(W,image.naturalWidth);
  // Draw one continuous texture across the terrain, with its baseline warped
  // to the surface. Adjacent columns share sampling phase and never tile in view.
  for(let x=0;x<W;x++){
    const y=ground(x);
    if(loss?.[x]||scars[x]||Math.abs(ground(x+2)-ground(x-2))>3.6)continue;
    g.drawImage(image,x/period*image.naturalWidth,0,image.naturalWidth/period,image.naturalHeight,
      x,Math.round(y)-height+1,1,height);
  }
}

function drawGround() {
  const art = environmentArt[biome];
  const materials = art?.ready ? art.materials : null;
  if (!cachedTerrain || cachedTerrain.field !== terrain || cachedTerrain.revision !== terrainRevision ||
      cachedTerrain.biome !== biome || cachedTerrain.materials !== materials) {
    const canvas = cachedTerrain?.canvas || document.createElement('canvas');
    if (!cachedTerrain) { canvas.width = W; canvas.height = H; }
    const target = g;
    g = canvas.getContext('2d');
    g.clearRect(0, 0, W, H);
    try {
      if (materials) drawMaterialGround(materials,Boolean(art.definition.directory));
      else drawLegacyGround();
      drawWeaponTerrainScars(materials?.scorch.image);
      if(materials?.grass)drawTerrainGrass(materials.grass.image,art.definition.grassHeight);
    } finally {
      g = target;
    }
    cachedTerrain = {canvas, field: terrain, revision: terrainRevision, biome, materials};
  }
  g.drawImage(cachedTerrain.canvas, 0, 0);
}

const weatherStyles = {
  dust: {count: 7, alpha: .12, width: 152, height: 66, baseSpeed: 0, lift: 0},
  mist: {count: 5, alpha: .13, width: 185, height: 75, baseSpeed: .11, lift: 0},
  ash: {count: 6, alpha: .16, width: 116, height: 64, baseSpeed: .12, lift: -.6},
  snow: {count: 7, alpha: .22, width: 142, height: 84, baseSpeed: .16, lift: -.9},
  embers: {count: 5, alpha: .23, width: 112, height: 68, baseSpeed: .07, lift: .72},
  spores: {count: 5, alpha: .22, width: 110, height: 69, baseSpeed: .09, lift: .42}
};
let weatherAge = 0;

function resetEnvironmentWeather() {
  weatherDrift = 0;
  weatherAge = 0;
}

function tickEnvironmentWeather() {
  const style = weatherStyles[environmentDefinitions[biome].weather];
  if (!style || windMotionReduced()) return;
  weatherDrift = (weatherDrift + (wind ? wind * 22 : style.baseSpeed)) % (W + 260);
  weatherAge = (weatherAge + 1) % 1920;
}

function drawEnvironmentWeather() {
  const type = environmentDefinitions[biome].weather;
  const style = weatherStyles[type];
  const art = environmentArt[biome];
  if (!style || !art?.weather.length || windMotionReduced() || (!wind && type === 'dust')) return;
  const wrap = W + 260;
  g.save();
  g.globalAlpha = style.alpha + Math.min(.10, Math.abs(wind) * 5);
  for (let i = 0; i < style.count; i++) {
    const x = ((i * 193 + weatherDrift) % wrap + wrap) % wrap - 130;
    const phase = (weatherAge / 120 + i * .24) % 1;
    const lift = type === 'dust' ? 0 : Math.sin(phase * Math.PI * 2) * style.lift * 24;
    const y = ground(x + 80) - 18 - i % 3 * 14 - lift;
    g.drawImage(art.weather[i % art.weather.length].image, x, y, style.width, style.height);
  }
  g.restore();
}

function scavengerCargoLoaded(stop) {
  const cargo=stop.cargo;
  return cargo ? !!(cargo.ammo||cargo.system||cargo.armour||cargo.beacon) : stop.outcome!=='none';
}

function scavengerPose(expedition, reduced) {
  const {pilot,route,flight={altitude:.5,curve:.5}}=expedition;
  const home=units[pilot].x;
  const dockY=ground(home)-75*mechScale(units[pilot]);
  const {launch,outbound,inbound,dock}=scavengerTiming;
  const hover=x=>ground(x)-77;
  const launchY=dockY-45;
  const approachY=dockY-22;
  const smooth=t=>t*t*(3-2*t);
  const lerp=(a,b,t)=>a+(b-a)*t;
  const travel=(stage,art,from,to,startY,endY,t,returning=false)=>{
    const dir=Math.sign(to-from)||1;
    const ease=smooth(t);
    const x=lerp(from,to,ease);
    const spread=Math.min(160,Math.abs(to-from)*.55);
    const arc=(spread+26*flight.altitude)*(returning ? .76 : 1);
    const curve=1+(flight.curve-.5)*.6*(2*t-1);
    const lift=Math.sin(Math.PI*t)**2*arc*curve;
    const ceiling=Math.min(ground(x-18),ground(x),ground(x+18))-45;
    const y=Math.max(36,Math.min(lerp(startY,endY,ease)-lift,ceiling));
    const bank=dir*Math.sin(2*Math.PI*t)*(.07+flight.curve*.09)*(returning ? .75 : 1);
    return {stage,art,x,y,dir,bank,thrust:.34+.66*Math.sin(Math.PI*t)};
  };
  let age=expedition.age;
  const first=scavengerWreck(route[0]).x;
  if(age<launch){
    if(reduced)return null;
    return {stage:'launch',art:'flight',x:home,y:lerp(dockY,launchY,smooth(age/launch)),
      dir:Math.sign(first-home)||1,thrust:smooth(age/launch)};
  }
  age-=launch;
  const index=Math.floor(age/scavengerLegTicks);
  const loaded=route.slice(0,index).some(scavengerCargoLoaded);
  const source=index===0?home:scavengerWreck(route[Math.min(index,route.length)-1]).x;
  if(index<route.length){
    const target=scavengerWreck(route[index]).x;
    const legAge=age%scavengerLegTicks;
    if(legAge>=outbound){
      const progress=(legAge-outbound)/scavengerTiming.scan;
      const envelope=reduced?0:Math.sin(Math.PI*progress)**2;
      return {stage:'scan',art:loaded?'loaded':'flight',x:target,
        y:hover(target)+Math.sin(progress*Math.PI*4)*2.2*envelope,dir:Math.sign(target-source)||1,
        wreck:route[index].wreck,...(route[index].airWreck?{airWreck:route[index].airWreck}:{}),progress,thrust:.34};
    }
    if(reduced)return null;
    return travel('outbound',loaded?'loaded':'flight',source,target,index===0?launchY:hover(source),
      hover(target),legAge/outbound);
  }
  if(reduced)return null;
  age-=route.length*scavengerLegTicks;
  const dir=Math.sign(home-source)||1;
  const art=loaded?'loaded':'empty';
  if(age<inbound)return travel('inbound',art,source,home,hover(source),approachY,age/inbound,true);
  return {stage:'dock',art,x:home,y:lerp(approachY,dockY,smooth((age-inbound)/dock)),dir,
    thrust:.34*(1-smooth((age-inbound)/dock))};
}

function scavengerScanBounds(unit) {
  if(unit.aircraftId){
    const spec=combatAircraft[unit.aircraftId], image=combatAircraftImage(unit.aircraftId+'-wreck');
    const height=image.naturalWidth?spec.width*image.naturalHeight/image.naturalWidth:spec.width*.29;
    return {half:spec.width/2+6,top:ground(unit.x)-height,bottom:ground(unit.x)};
  }
  if(unit.vehicleId){
    const spec=groundVehicle(unit), width=spec.wreckWidth*spec.scale;
    const image=loadGroundImage(unit.vehicleId,unit.vehicleId==='barrage'?'wreck-hull':'wreck');
    const height=image.naturalWidth?width*image.naturalHeight/image.naturalWidth:spec.height*spec.scale;
    return {half:width/2+6,top:ground(unit.x)-height,bottom:ground(unit.x)};
  }
  const {width,height} = wreckSpriteSize(unit,battleChassisAssets(unit.t)[2].image);
  return {half:width/2+6,top:ground(unit.x)-height,bottom:ground(unit.x)};
}

function drawScavengerScan(pose,bob,reduced) {
  const {x,y,progress,wreck} = pose;
  const {half,top,bottom} = scavengerScanBounds(scavengerWreck(pose));
  const aperture = reduced ? 1 : windEase(Math.min(1,progress/.22,(1-progress)/.19));
  if (aperture <= 0) return;
  const apex = y+bob+10;
  const base = apex+(bottom+2-apex)*aperture;
  const neck = half*aperture;
  const radius = neck*1.12;
  const shoulder = Math.min(apex+(base-apex)*.41,apex+(top-apex)*aperture);
  g.save();
  g.beginPath();
  g.moveTo(x-3,apex);
  g.quadraticCurveTo(x-neck*.30,apex,x-neck,shoulder);
  g.quadraticCurveTo(x-radius,shoulder+(base-shoulder)*.46,x-radius,base);
  g.ellipse(x,base,radius,Math.max(1,8*aperture),0,Math.PI,0,true);
  g.quadraticCurveTo(x+radius,shoulder+(base-shoulder)*.46,x+neck,shoulder);
  g.quadraticCurveTo(x+neck*.30,apex,x+3,apex);
  g.closePath();
  g.clip();
  const light = g.createLinearGradient(x,apex,x,base);
  light.addColorStop(0,'#9ffaff5c');
  light.addColorStop(.4,'#46d5f523');
  light.addColorStop(1,'#4eeeff42');
  g.fillStyle = light;
  g.fillRect(x-radius,apex,radius*2,base-apex+8);
  g.globalAlpha = .26;
  drawEffectLight('#65dfff',x,base-5,radius,Math.max(5,(base-apex)*.48));
  const sweep = reduced ? .60 : .5-.5*Math.cos(progress*Math.PI*5);
  const line = apex+(base-apex)*sweep;
  g.globalAlpha = .60;
  g.strokeStyle = '#b9faff';
  g.lineWidth = 1;
  g.beginPath();
  g.ellipse(x,line,radius,3,0,Math.PI,0,true);
  g.stroke();
  if (!reduced) {
    g.fillStyle = '#d5fbff';
    for (let i=0;i<6;i++) {
      const drift = (progress*1.8+hash(i+31)) % 1;
      g.globalAlpha = Math.sin(drift*Math.PI)*.52;
      g.fillRect(x+(hash(i+83)*2-1)*radius,apex+(base-apex)*drift,1.5,1.5);
    }
  }
  g.restore();
  g.save();
  g.strokeStyle = '#83efef';
  g.globalAlpha = .38*aperture;
  g.beginPath();
  g.ellipse(x,base,radius,Math.max(1,8*aperture),0,0,Math.PI*2);
  g.stroke();
  if (!reduced && progress >= .70 && progress < .91) {
    const pulse = (progress-.70)/.21;
    g.globalAlpha = (1-pulse)*.42;
    g.beginPath();g.ellipse(x,bottom,radius*(.7+pulse*.38),4+pulse*9,0,0,Math.PI*2);g.stroke();
  }
  g.restore();
}

function drawScavenger() {
  const expedition = scavengerQueue[0];
  if (!expedition || units[expedition.pilot].hp <= 0 || !scavengerMayFly()) return;
  const reduced = windMotionReduced();
  const pose = scavengerPose(expedition, reduced);
  if (!pose) return;
  const {asset, anchor} = scavengerArt[pose.art];
  if (!asset?.image.complete || !asset.image.naturalWidth) return;
  const scale = 64 / asset.image.naturalWidth;
  const bob = 0;
  if (pose.stage === 'scan') drawScavengerScan(pose,bob,reduced);
  g.save();
  g.translate(pose.x, pose.y + bob);
  g.rotate(pose.bank??0);
  if(!reduced&&pose.thrust>.12){
    g.save();
    g.globalAlpha=pose.thrust*(hasAtmosphericWind(biome) ? .47 : .32);
    drawSupplyThruster(-pose.dir*21,4,hasAtmosphericWind(biome)?9:6,0);
    g.restore();
  }
  g.scale(pose.dir * scale, scale);
  g.drawImage(asset.image, -anchor[0], -anchor[1]);
  g.restore();
}

function jumpExhaustState(motion){
  if(!motion||motion.phase==='walk')return {power:.65,drift:0};
  const q=(motion.ticks??motion.age)/motion.duration;
  if(motion.phase==='land'||(motion.jump?.maneuver==='lateral-land'&&q>=.73))
    return {power:.50+.24*Math.sin(Math.PI*clamp(q,0,1)),drift:0};
  if(q<.45)return {power:1.13,drift:0};
  if(motion.to!==motion.from)return {power:.93,drift:Math.sign(motion.from-motion.to)};
  return {power:.65,drift:0};
}

function drawJumpExhaust(unit,feet,facing,scale,nozzles,motion){
  if(unit.hp<=0||unit.jetDamage===2||ground(unit.x)-feet<=.1)return;
  const reduced=windMotionReduced(), air=hasAtmosphericWind(biome);
  const tick=reduced?0:mechVisualTick;
  const {power,drift}=jumpExhaustState(motion);
  const damaged=unit.jetDamage===1;
  for(const [index,[offset,height]] of nozzles.entries()){
    const x=unit.x+offset*facing*scale,y=feet+height*scale;
    const jitter=reduced?0:Math.sin(tick*.8+index*2);
    const sputter=damaged&&!reduced&&((tick+index*9)%29)<6;
    const strength=power*(sputter?.25:damaged?.72:1);
    const width=(5.4+jitter*.55)*(.8+strength*.24);
    const lateral=drift*(air?24:17)*strength;
    let length=(air?68:51)*strength+jitter*2;
    const direction=Math.sign(lateral)||1;
    for(let i=0;i<=5;i++){
      const pathX=x+lateral*i/5;
      length=Math.min(length,ground(pathX+direction*width)-y-2,ground(pathX-direction*width)-y-2);
    }
    if(length<=0)continue;
    g.save();
    if(!reduced){
      g.globalAlpha*=.55*strength;
      drawEffectLight('#65dfff',x,y+6,width*2.2,12);
      const gap=ground(x+lateral)-y;
      if(gap<length+34)drawEffectLight('#65dfff',x+lateral,ground(x+lateral)-2,width*3,4);
      g.globalAlpha/=.55*strength;
    }
    const halo=g.createLinearGradient(x,y,x+lateral,y+length);
    halo.addColorStop(0,'#c8f9ffe0');halo.addColorStop(.37,'#4dbbffc9');
    halo.addColorStop(.77,'#226eff68');halo.addColorStop(1,'#1c59f000');
    g.fillStyle=halo;g.beginPath();g.moveTo(x-width,y);
    g.bezierCurveTo(x-width*2+lateral*.3,y+length*.35,x+lateral-width*1.5-jitter,y+length*.7,x+lateral,y+length);
    g.bezierCurveTo(x+lateral+width*1.4+jitter,y+length*.71,x+width*2+lateral*.3,y+length*.38,x+width,y);
    g.fill();
    const core=g.createLinearGradient(x,y,x+lateral*.52,y+length*.64);
    core.addColorStop(0,'#ffffff');core.addColorStop(.36,'#e6fcff');core.addColorStop(1,'#79e4ff00');
    g.fillStyle=core;g.beginPath();g.moveTo(x-width*.47,y);
    g.quadraticCurveTo(x+lateral*.18-width*.76,y+length*.38,x+lateral*.53,y+length*.70);
    g.quadraticCurveTo(x+lateral*.19+width*.66,y+length*.31,x+width*.47,y);g.fill();
    if(sputter){
      g.fillStyle='#ffdf9b';
      for(let i=0;i<3;i++)g.fillRect(x+(i-1)*5+lateral*.23,y+length*(.45+i*.13),1.8,1.2);
    }
    g.restore();
  }
}

// Reuse the existing smoke, fire and light textures. No particles persist in the simulation.
let componentEffectsRemaining=40;
function drawComponentCombustion(ctx,x,y,size,seed){
  if(componentEffectsRemaining<=0)return;
  componentEffectsRemaining--;
  const reduced=windMotionReduced(),air=hasAtmosphericWind(biome);
  const t=reduced?0:mechVisualTick;
  const style=Math.abs(seed)%4, phase=reduced?.42:((t+Math.abs(seed))%73)/73;
  ctx.save();
  const opacity=ctx.globalAlpha;
  if(air){
    const radius=size*(1.2+phase*.9), drift=clamp(wind*820,-20,20)*phase;
    ctx.globalAlpha=opacity*.55*Math.sin(Math.PI*phase);
    ctx.drawImage(cinematicSmokeTexture(style),x+drift-radius*.5,y-radius*.6-size*phase*2,radius,radius);
  }
  const flame=size*(reduced?.55:.55+.13*Math.sin(t*.27+seed));
  ctx.globalAlpha=opacity*.72;
  if(air)ctx.drawImage(victoryFireTexture(style),x-flame*.55,y-flame*.9,flame*1.1,flame);
  else ctx.drawImage(effectLight('#ff9e45'),x-flame,y-flame,flame*2,flame*2);
  if(!reduced&&(t+Math.abs(seed))%67<5){
    ctx.globalAlpha=opacity*.82;
    ctx.drawImage(effectLight('#65dfff'),x-5,y-5,10,10);
    ctx.beginPath();ctx.moveTo(x-1,y+1);ctx.lineTo(x+2,y-2);ctx.lineTo(x+1,y-3);
    ctx.lineTo(x+4,y-5);ctx.strokeStyle='#c7f6ff';ctx.lineWidth=1;ctx.stroke();
  }
  ctx.restore();
}

const spriteSupportCache=new WeakMap();
function spriteSupportOutline(image,rect){
  let cache=spriteSupportCache.get(image);
  if(!cache)spriteSupportCache.set(image,cache=new Map());
  const key=rect.join(',');
  if(cache.has(key))return cache.get(key);
  const [sx,sy,width,height]=rect;
  let points=[];
  try{
    const canvas=document.createElement('canvas');
    canvas.width=Math.min(96,width);canvas.height=Math.min(96,height);
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,sx,sy,width,height,0,0,canvas.width,canvas.height);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    for(let x=0;x<canvas.width;x++){
      let top=-1,bottom=-1;
      for(let y=0;y<canvas.height;y++)if(data[(y*canvas.width+x)*4+3]>=40){
        if(top<0)top=y;
        bottom=y;
      }
      if(top>=0)points.push([(x+.5)/canvas.width,top/canvas.height],
        [(x+.5)/canvas.width,(bottom+1)/canvas.height]);
    }
  }catch { /* If pixel access fails, use the authored sprite bounds. */ }
  if(!points.length)points=[[0,0],[1,0],[0,1],[1,1]];
  cache.set(key,points);
  return points;
}

function terrainSpriteSupport(groundAt,points,x,w,h,angle,px,py,flip=1,facing=1){
  const cos=Math.cos(angle),sin=Math.sin(angle);
  let support=Infinity;
  for(const [u,v] of points){
    const dx=(u-px)*w*flip,dy=(v-py)*h;
    support=Math.min(support,groundAt(x+facing*(dx*cos-dy*sin))-dx*sin-dy*cos);
  }
  return support;
}

const wreckOrigins=new WeakMap(), wreckSettling=new WeakMap(), wreckFootings=new WeakMap();

function rememberMechDestruction(unit) {
  if(!unit.vehicleId&&typeof mechVisualTick==='number')
    wreckOrigins.set(unit,{y:mechBaseY(unit),tick:mechVisualTick,airborne:!!(unit.stalkerAltitude||unit.jackalAltitude||vanguardAltitude(unit))});
}

function wreckSettleY(key,support,start=support,mass=1){
  const tick=mechVisualTick, prior=wreckSettling.get(key);
  if(windMotionReduced()){
    wreckSettling.set(key,{tick,y:support,speed:0});
    return support;
  }
  const elapsed=Math.max(0,tick-(prior?.tick??wreckOrigins.get(key)?.tick??tick));
  const acceleration=gravity*.52/Math.sqrt(mass);
  const speed=(prior?.speed??0)+acceleration*elapsed;
  const y=Math.min(support,(prior?.y??start)+((prior?.speed??0)+speed)*elapsed*.5);
  wreckSettling.set(key,{tick,y,speed:y===support?0:speed});
  return y;
}

function wreckFooting(key,x,points,w,h,px,py,facing){
  const cached=wreckFootings.get(key);
  if(cached?.revision===terrainRevision&&cached.x===x&&cached.facing===facing)return cached;
  // Rest on the opaque geometry, allowing a heavy hull to roll into a crater
  // instead of keeping a horizontal pose supported by one projecting corner.
  const span=Math.max(6,w*.36);
  const slope=clamp(Math.atan2(ground(x+span)-ground(x-span),span*2),-.5,.5);
  let result;
  for(const pitch of [slope,0,slope-.17,slope+.17,-.34,.34]){
    const angle=facing*pitch;
    const y=terrainSpriteSupport(ground,points,x,w,h,angle,px,py,1,facing);
    const score=y-Math.abs(pitch-slope)*12;
    if(!result||score>result.score)result={revision:terrainRevision,x,facing,angle,y,score};
  }
  wreckFootings.set(key,result);
  return result;
}

// Wreck contact uses the bearing surface of each rigid component. A long
// cannon or a foot on a crater rim cannot prop up the rest of the chassis.
function wreckBearing(terrainAt, footprint, x) {
  const heights=footprint.map(([dx,dy])=>terrainAt(x+dx)-dy);
  const y=Math.min(...heights);
  const contacts=new Set();
  let left=Infinity,right=-Infinity,min=Infinity,max=-Infinity;
  for(let i=0;i<heights.length;i++){
    const dx=footprint[i][0];
    min=Math.min(min,dx);max=Math.max(max,dx);
    if(heights[i]-y>3.5)continue;
    contacts.add(Math.round(dx*.5));
    left=Math.min(left,dx);right=Math.max(right,dx);
  }
  const center=(min+max)*.5,span=Math.max(1,max-min);
  const balanced=left<=center+2&&right>=center-2;
  const coverage=Math.min(1,(right-left)/span);
  return {y,balanced,coverage,contacts:contacts.size};
}

function chooseWreckBearing(terrainAt,x,preferred,footprint,travel=0,lowHull=false,range=[-Infinity,Infinity],maxHeight=Infinity){
  const pose=delta=>{
    const angle=preferred+delta,points=footprint(angle);
    const ys=points.map(([,y])=>y);
    const low=Math.min(...ys),high=Math.max(...ys);
    return {angle,delta,points,height:high-low,centerY:(low+high)*.5};
  };
  const originGround=terrainAt(x);
  const scorePose=({angle,delta,points,height,centerY},target)=>{
    const support=wreckBearing(terrainAt,points,target);
    // Prefer distributed contacts and a lowered centre of mass.
    const score=(support.balanced?7:0)+support.coverage*9+Math.min(7,support.contacts)*.8-
      Math.abs(target-x)*.10-Math.abs(delta)*2.5-height*(lowHull?.46:.27)+
      (lowHull?clamp(support.y+centerY-originGround,-95,30)*.32:0);
    return {...support,x:target,angle,score,height};
  };
  const poses=[0,-.24,.24,-.48,.48,-.74,.74,-1.02,1.02,-1.30,1.30,-1.55,1.55].map(pose);
  const positions=new Set([0,-travel,travel,-travel*.5,travel*.5,-travel*.25,travel*.25]
    .map(offset=>clamp(x+offset,...range)));
  let best;
  for(const target of positions)for(const candidate of poses){
    const fit=scorePose(candidate,target);
    if(!best||fit.score>best.score)best=fit;
  }
  if(!lowHull||best.height<=maxHeight&&(best.balanced||best.coverage>=.16))return best;
  // A thin edge contact on a crater wall needs a finer search before
  // the hull can come to rest. Detached limbs keep their own positions.
  const refined=Array.from({length:41},(_,index)=>pose((index-20)*.078));
  const edges=range.filter(Number.isFinite);
  let stable;
  for(const target of new Set([...positions,best.x-4,best.x+4,...edges].map(point=>clamp(point,...range)))){
    for(const candidate of refined){
      const fit=scorePose(candidate,target);
      if(fit.contacts>=2&&(fit.balanced||fit.coverage>=.16)&&fit.height<=Math.min(maxHeight,best.height+13)&&
          (!stable||fit.score>stable.score))stable=fit;
    }
  }
  return stable??best;
}

function spriteWreckFootprint(points,w,h,px,py,facing,flip=1){
  return angle=>{
    const cos=Math.cos(angle),sin=Math.sin(angle);
    return points.map(([u,v])=>{
      const dx=(u-px)*w*flip,dy=(v-py)*h;
      return [facing*(dx*cos-dy*sin),dx*sin+dy*cos];
    });
  };
}

const mechanicalWrecks=new WeakMap();
let wreckTerrainClip,wreckTerrainProfile,wreckTerrainRevision=-1;

function clipWreckToTerrain(){
  if(typeof Path2D!=='function')return;
  if(wreckTerrainProfile!==terrain||wreckTerrainRevision!==terrainRevision){
    const path=new Path2D();
    path.moveTo(0,0);path.lineTo(W,0);path.lineTo(W,ground(W-1));
    for(let x=W-1;x>=0;x--)path.lineTo(x,ground(x));
    path.closePath();
    wreckTerrainClip=path;wreckTerrainProfile=terrain;wreckTerrainRevision=terrainRevision;
  }
  g.clip(wreckTerrainClip);
}

function wreckLayer(image,x,y,w,h,px,py,drift,angle,role='limb',options={}){
  if(!image?.naturalWidth&&!image?.width)return null;
  const rect=options.rect??[0,0,image.naturalWidth||image.width,image.naturalHeight||image.height];
  return {image,rect,x,y,w,h,px,py,drift,angle,role,from:options.from??0,
    flip:options.flip??1,delay:options.delay??0,paint:options.paint??role,knee:options.knee,maxHeight:options.maxHeight,footprint:null};
}

function wreckSection(part,left,top,width,height,drift,angle,delay,pivot){
  const [sx,sy,sw,sh]=part.rect;
  const [px,py]=pivot??[(part.px-left)/width,(part.py-top)/height];
  const dx=(left+width*px-part.px)*part.w*part.flip,dy=(top+height*py-part.py)*part.h;
  const cos=Math.cos(part.from),sin=Math.sin(part.from);
  return {...part,rect:[sx+sw*left,sy+sh*top,sw*width,sh*height],
    w:part.w*width,h:part.h*height,x:part.x+dx*cos-dy*sin,y:part.y+dx*sin+dy*cos,px,py,
    drift,angle,delay,knee:false};
}

function breakWreckLeg(part){
  const outline=spriteSupportOutline(part.image,part.rect);
  const ys=outline.map(([,v])=>v);
  const cut=clamp(Math.min(...ys)+(Math.max(...ys)-Math.min(...ys))*part.knee,.19,.86);
  return [
    {...wreckSection(part,0,0,1,cut,part.drift*.61,part.angle*.76,part.delay),bend:Math.sign(part.angle)*.54},
    {...wreckSection(part,0,cut,1,1-cut,part.drift*1.28,-part.angle*.71,part.delay+3,[clamp(part.px,.25,.75),.08]),bend:-Math.sign(part.angle)*.81}
  ];
}

const armourFracture=[[.09,.16],[.62,.05],[.94,.27],[.84,.64],[.59,.69],[.38,.96],[.10,.80],[.19,.53]];

function breakWreckArmour(part,mass){
  const points=spriteSupportOutline(part.image,part.rect);
  const xs=points.map(([u])=>u),ys=points.map(([,v])=>v);
  const left=Math.min(...xs),top=Math.min(...ys),width=Math.max(...xs)-left,height=Math.max(...ys)-top;
  if(width*part.w<22||height*part.h<22)return [part];
  const panel=[left+width*.64,top+height*.20,width*.22,height*.29];
  const plate=wreckSection(part,...panel,part.drift+(part.drift<0?-1:1)*(15+mass*5),part.angle*.52,part.delay+6,[.5,.5]);
  return [{...part,fracture:panel},{...plate,role:'plate',paint:'plate',panel:true}];
}

const wreckDamageTextures=new Map(),wreckSpriteIds=new WeakMap();
let nextWreckSpriteId=0;

function darkenedWreckLayer(part){
  let id=wreckSpriteIds.get(part.image);
  if(id===undefined){id=++nextWreckSpriteId;wreckSpriteIds.set(part.image,id);}
  const key=[id,...part.rect,part.panel??false,...(part.fracture??[])].join('/');
  if(wreckDamageTextures.has(key))return wreckDamageTextures.get(key);
  const [sx,sy,w,h]=part.rect;
  const ratio=Math.min(1,240/Math.max(w,h));
  try{
    const image=document.createElement('canvas');
    image.width=Math.max(1,Math.round(w*ratio));image.height=Math.max(1,Math.round(h*ratio));
    const ctx=image.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(part.image,sx,sy,w,h,0,0,image.width,image.height);
    const frame=ctx.getImageData(0,0,image.width,image.height),pixels=frame.data;
    for(let p=0;p<pixels.length;p+=4){
      const r=pixels[p],g=pixels[p+1],b=pixels[p+2];
      const blue=b>158&&b>1.34*r&&g>1.18*r;
      const amber=r>202&&g>97&&g<222&&b<.58*r;
      const green=g>175&&g>1.26*r&&g>1.2*b;
      const red=r>228&&g<90&&b<110;
      if(!blue&&!amber&&!green&&!red)continue;
      const l=.21*r+.72*g+.07*b;
      pixels[p]=r*.22+l*.28;pixels[p+1]=g*.22+l*.28;pixels[p+2]=b*.22+l*.28;
    }
    ctx.putImageData(frame,0,0);
    if(part.panel||part.fracture){
      const [x,y,width,height]=part.fracture??[0,0,1,1];
      ctx.globalCompositeOperation=part.panel?'destination-in':'destination-out';
      ctx.beginPath();
      for(const [i,[u,v]] of armourFracture.entries()){
        const px=(x+u*width)*image.width,py=(y+v*height)*image.height;
        if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
      }
      ctx.closePath();ctx.fill();
    }
    const texture={image,rect:[0,0,image.width,image.height]};
    if(wreckDamageTextures.size>=96)wreckDamageTextures.delete(wreckDamageTextures.keys().next().value);
    wreckDamageTextures.set(key,texture);
    return texture;
  }catch{
    return {image:part.image,rect:part.rect};
  }
}

function wreckTerrainPatch(part,x){
  if(typeof terrain==='undefined')return null;
  const width=part.w*Math.max(Math.abs(part.px),Math.abs(1-part.px));
  const height=part.h*Math.max(Math.abs(part.py),Math.abs(1-part.py));
  const reach=Math.ceil(Math.hypot(width,height))+56;
  const left=Math.max(0,Math.floor(x)-reach),right=Math.min(W,Math.ceil(x)+reach+1);
  return {left,samples:terrain.slice(left,right)};
}

function drawMechanicalCollapse(unit,facing,mass,build){
  let wreck=mechanicalWrecks.get(unit);
  const now=mechVisualTick,reduced=windMotionReduced();
  if(!wreck){
    const origin=wreckOrigins.get(unit);
    const parts=build().filter(Boolean).flatMap(part=>part.knee?breakWreckLeg(part):
      part.role==='hull'?breakWreckArmour(part,mass):[part]);
    for(const part of parts)part.texture=darkenedWreckLayer(part);
    if(parts.length===0)return false;
    const floor=ground(unit.x),y=origin?.y??floor;
    const airDrop=origin?.airborne?Math.max(0,floor-y):0;
    const airTicks=Math.sqrt(2*airDrop/Math.max(.001,gravity*.71));
    wreck={parts,x:unit.x,y,tick:origin?.tick??now-200,facing,airDrop,airTicks};
    mechanicalWrecks.set(unit,wreck);
  }
  const age=reduced?Infinity:Math.max(0,now-wreck.tick), face=wreck.facing;
  const descent=wreck.airTicks?clamp(age/wreck.airTicks,0,1):1;
  const groundedAge=Math.max(0,age-wreck.airTicks);
  g.save();clipWreckToTerrain();
  for(const part of wreck.parts){
    part.footprint??=spriteWreckFootprint(spriteSupportOutline(part.texture.image,part.texture.rect),
      part.w,part.h,part.px,part.py,face,part.flip);
    if(part.rest?.revision!==terrainRevision){
      const x=part.rest?.x??clamp(wreck.x+face*(part.x+part.drift),6,W-7);
      const patch=wreckTerrainPatch(part,x);
      const prior=part.rest?.patch;
      const unchanged=patch&&prior?.left===patch.left&&prior.samples.length===patch.samples.length&&
        patch.samples.every((height,index)=>height===prior.samples[index]);
      if(unchanged)part.rest.revision=terrainRevision;
      else{
        const slope=Math.atan2(ground(x+12)-ground(x-12),24);
        const preferred=part.angle+face*clamp(slope,-.5,.5);
        const hull=part.role==='hull';
        const travel=hull?Math.min(40,part.w*.49):part.rest?0:Math.min(13,part.w*.14);
        const limits=hull?[Math.max(6,wreck.x-52),Math.min(W-7,wreck.x+52)]:[6,W-7];
        const bearing=chooseWreckBearing(ground,x,preferred,part.footprint,travel,hull,limits,part.maxHeight);
        part.rest={...bearing,revision:terrainRevision,patch:wreckTerrainPatch(part,bearing.x)};
        if(part.landed){
          part.rollFrom=part.renderAngle;part.slideFrom=part.renderX;part.rollStart=now;
        }
      }
    }
    const rest=part.rest,startX=wreck.x+face*part.x,startY=wreck.y+part.y+wreck.airDrop*descent*descent;
    const elapsed=Math.max(0,groundedAge-part.delay);
    const drop=Math.max(0,rest.y-startY);
    const acceleration=gravity*(part.role==='hull'?.37:.53)/Math.sqrt(mass);
    const fallTicks=Math.max(18+mass*5,Math.sqrt(2*drop/Math.max(.001,acceleration)));
    const progress=clamp(elapsed/fallTicks,0,1);
    const movement=progress*progress*(3-2*progress);
    const bend=(part.bend??0)*Math.sin(Math.PI*clamp(progress/.77,0,1));
    let x=startX+(rest.x-startX)*movement,angle=part.from+(rest.angle-part.from)*movement+bend,y;
    if(progress===1||part.landed){
      const roll=reduced?1:clamp((now-(part.rollStart??-100))/18,0,1);
      x=roll===1?rest.x:part.slideFrom+(rest.x-part.slideFrom)*roll;
      angle=roll===1?rest.angle:part.rollFrom+(rest.angle-part.rollFrom)*roll;
      const floor=roll===1?rest.y:wreckBearing(ground,part.footprint(angle),x).y;
      part.landed=true;
      const previous=wreckSettling.get(part);
      if(!previous)wreckSettling.set(part,{tick:now,y:floor,speed:0});
      y=wreckSettleY(part,floor,floor,mass);
    }else{
      const floor=wreckBearing(ground,part.footprint(angle),x).y;
      y=Math.min(floor,startY+drop*progress*progress);
    }
    part.renderAngle=angle;part.renderX=x;
    part.peakTurn=Math.max(part.peakTurn??0,Math.abs(Math.sin(angle-part.from)));
    g.save();g.translate(x,y);g.scale(face,1);g.rotate(angle);g.scale(part.flip,1);
    if(typeof paintFactionLayer==='function')paintFactionLayer(g,part.texture.image,part.paint,...part.texture.rect,
      -part.w*part.px,-part.h*part.py,part.w,part.h);
    else g.drawImage(part.texture.image,...part.texture.rect,-part.w*part.px,-part.h*part.py,part.w,part.h);
    g.restore();
    if(part.role==='hull'){
      drawWreckCombustion(g,x,y-4,14+mass*4.5,true);
      const [left,top,width,height]=part.fracture??[.59,.43,.12,.12];
      const dx=(left+width*.5-part.px)*part.w,dy=(top+height*.5-part.py)*part.h;
      drawComponentCombustion(g,x+face*(dx*Math.cos(angle)-dy*Math.sin(angle)),
        y+dx*Math.sin(angle)+dy*Math.cos(angle),7,Math.floor(x));
      if(!reduced&&elapsed>fallTicks&&elapsed<fallTicks+165){
        const secondary=(elapsed-fallTicks+Math.floor(x)%41)%89;
        if(secondary<9)drawWreckFlash(x+face*part.w*.11,y-5,secondary/9,mass*.38);
      }
      if(!reduced&&progress<.34)drawWreckFlash(x,y,progress/.34,mass);
      if(!reduced&&wreck.airTicks&&age>=wreck.airTicks&&groundedAge<24)
        drawWreckLanding(wreck.x,ground(wreck.x),groundedAge/24,mass);
      if(!reduced&&progress===1&&elapsed<fallTicks+24)
        drawWreckLanding(x,rest.y,(elapsed-fallTicks)/24,mass);
    }else drawComponentCombustion(g,x,y,5,Math.floor(part.x+200));
  }
  g.restore();
  return true;
}

function drawWreckFlash(x,y,phase,mass){
  g.save();g.globalAlpha=(1-phase)*.77;
  const size=(9+mass*5)*(.7+phase);
  g.drawImage(victoryFireTexture(Math.round(mass)%4),x-size,y-size,size*2,size*2);
  g.restore();
}

function drawWreckLanding(x,y,phase,mass){
  const size=(9+mass*7)*(1+phase);
  if(hasAtmosphericWind(biome)){
    g.save();g.globalAlpha=(1-phase)*.6;
    g.drawImage(terrainDustTexture(groundPal[biome][4]),x-size,y-size*.42,size*2,size*.65);
    g.restore();
  }
  for(let i=0;i<Math.min(8,Math.ceil(3+mass*2));i++){
    const dx=(i%2?1:-1)*phase*(6+i*4), rise=Math.sin(Math.PI*phase)*(3+i);
    g.save();g.globalAlpha=(1-phase)*.8;g.fillStyle=groundPal[biome][2];
    g.fillRect(x+dx,y-rise-1,2+mass*.5,2);g.restore();
  }
}

const playerCollapseProfiles=[
  {cut:.57,hips:[.35,.65],drift:16,roll:-.88,mass:1.0},
  {cut:.53,hips:[.37,.68],drift:20,roll:.97,mass:.94},
  {cut:.56,hips:[.36,.68],drift:14,roll:-1.13,mass:1.5},
  {cut:.55,hips:[.37,.68],drift:22,roll:1.16,mass:.91},
  {cut:.54,hips:[.40,.69],drift:24,roll:-1.22,mass:.82},
  {cut:.57,hips:[.34,.67],drift:13,roll:.83,mass:1.72},
];

function drawPlayerChassisWreck(unit,scale=mechScale(unit)){
  const [body,weapon,wreck]=battleChassisAssets(unit.t);
  if(!body.image.naturalWidth)return false;
  const {cut,hips,drift,roll,mass}=playerCollapseProfiles[unit.t],art=chassisArt[unit.t];
  const w=mechSpriteWidths[unit.t]*scale,h=mechSpriteHeight*scale;
  const facing=unit.facing??aimFacing(unit,unit.angle);
  const settled=unit.t===3&&wreck.image.naturalWidth;
  const origin=wreckOrigins.get(unit);
  const age=origin?mechVisualTick-origin.tick:Infinity;
  const final=settled?(windMotionReduced()?1:clamp((age-65)/22,0,1)):0;
  let collapsed=false;
  if(final<1){
    g.save();
    g.globalAlpha*=1-final;
    collapsed=drawMechanicalCollapse(unit,facing,mass,()=>{
      const image=battleSprite(unit.t,4,body.image);
      const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
      const waist=Math.round(ih*cut),split=Math.round(iw*.53);
      const lower=ih-waist;
      const pieces=hips.map((hip,index)=>{
        const left=index?split:0, width=index?iw-split:split;
        const side=index?1:-1;
        return wreckLayer(image,w*(hip-art.bodyAnchor[0]),h*(cut-1),
          w*width/iw,h*(1-cut),(hip*iw-left)/width,0,side*drift,side*(1.14+mass*.18),
          'limb',{rect:[left,waist,width,lower],delay:index*3,knee:.46+index*.07});
      });
      pieces.push(wreckLayer(image,0,h*(cut*.55-1),w,h*cut,.5,.55,roll*15,roll,
        'hull',{rect:[0,0,iw,waist],delay:6,maxHeight:h*.75}));
      if(weapon.image.naturalWidth){
        const angle=unit.angle??(facing>0?20:160),muzzle=mount(unit,angle,facing);
        const frame=chassisWeaponFrame(weapon.image,art,muzzle);
        pieces.splice(1,0,wreckLayer(weapon.image,(muzzle.x-unit.x)*facing,
          muzzle.y-mechBaseY(unit),frame.width,frame.height,...art.pivot,drift+21,-roll*.23,
          'limb',{from:-(facing>0?angle:180-angle)*Math.PI/180,delay:9}));
      }
      return pieces;
    });
    g.restore();
  }
  if(final>0){
    const image=wreck.image, size=wreckSpriteSize(unit,image);
    g.save();
    clipWreckToTerrain();
    g.globalAlpha*=final;
    drawSettlingWreck(unit,image,[0,0,image.naturalWidth,image.naturalHeight],
      size.width,size.height,.5,1,facing,mass);
    g.restore();
  }
  return collapsed||final>0;
}

function drawSettlingWreck(unit,image,rect,w,h,px,py,facing,mass=1){
  const footing=wreckFooting(unit,unit.x,spriteSupportOutline(image,rect),w,h,px,py,facing);
  const y=wreckSettleY(unit,footing.y,wreckOrigins.get(unit)?.y,mass);
  g.save();g.translate(unit.x,y);g.scale(facing,1);g.rotate(footing.angle);
  if(typeof paintFactionLayer==='function')paintFactionLayer(g,image,'wreck',...rect,-w*px,-h*py,w,h);
  else g.drawImage(image,...rect,-w*px,-h*py,w,h);
  g.restore();
  drawWreckCombustion(g,unit.x,y-h*.42,Math.min(18,w*.19));
  drawComponentCombustion(g,unit.x+facing*w*.13,y-h*.32,6,Math.floor(unit.x));
  return y;
}

function drawWreckCombustion(ctx,x,y,size,mechanical=false){
  const reduced=windMotionReduced(),air=hasAtmosphericWind(biome);
  const tick=reduced?0:mechVisualTick;
  const seed=Math.floor(x);
  ctx.save();const opacity=ctx.globalAlpha;
  if(air)for(let index=0;index<(mechanical?3:2);index++){
    const cycle=mechanical?117:98;
    const phase=reduced?(mechanical?.24+index*.21:.43):((tick+seed+index*(mechanical?39:49))%cycle)/cycle;
    const radius=size*(mechanical?.75+phase*.93:.52+phase*.60);
    const drift=clamp(wind*(mechanical?1180:900),mechanical?-33:-23,mechanical?33:23)*phase;
    ctx.globalAlpha=opacity*(mechanical?.77:.55)*Math.sin(Math.PI*phase);
    ctx.drawImage(cinematicSmokeTexture((seed+index)%4),x+drift-radius*.5,
      y-radius*.65-size*phase*(mechanical?2.8:1.9),radius,radius);
  }
  const flicker=reduced?1:1+.18*Math.sin(tick*.24+seed)+.09*Math.sin(tick*.59);
  const flame=size*(air?(mechanical?.57:.47):.32)*flicker;
  ctx.globalAlpha=opacity*.83;
  if(air)ctx.drawImage(victoryFireTexture(seed%4),x-flame*.55,y-flame*.96,flame*1.1,flame);
  else ctx.drawImage(effectLight('#ff9e45'),x-flame,y-flame,flame*2,flame*2);
  if(air&&!reduced){
    const phase=((tick+seed)%43)/43;
    ctx.globalAlpha=opacity*(1-phase)*.72;ctx.fillStyle='#ffc271';
    ctx.fillRect(x+clamp(wind*620,-16,16)*phase+Math.sin(seed+phase*5)*size*.16,y-phase*size,1.5,1.5);
  }
  ctx.restore();
}

function drawImpactSparks() {
  if (windMotionReduced()) return;
  g.save();
  for (let i=Math.max(0,particles.length-144);i<particles.length;i++) {
    const p = particles[i];
    if (p.smoke) continue; // The cached plume supplies smoke only in atmosphere.
    g.globalAlpha = Math.max(0,Math.min(.85,p.life/17));
    g.fillStyle = p.color || fxColors[p.w] || '#ffb45e';
    g.fillRect(p.x,p.y,p.size*.74,p.size*.54);
  }
  g.restore();
}

function playerShieldRadii(points,x,floor){
  const clearance=5;
  let width=1,height=1;
  for(const [px,py] of points){
    width=Math.max(width,Math.abs(px-x)+clearance);
    height=Math.max(height,floor-py+clearance);
  }
  // An ellipse is convex. Enclosing the padded sprite corners encloses both sprites.
  let fit=1;
  for(const [px,py] of points)
    fit=Math.max(fit,Math.hypot((Math.abs(px-x)+clearance)/width,
      Math.max(0,floor-py+clearance)/height));
  return [width*fit,height*fit];
}

function mechEnergyShieldVisible(unit){
  return unit.hp>0&&(shieldAbsorption(unit)||
    !windMotionReduced()&&hazardVisualTick-(shieldVisuals.get(unit)?.offline??-Infinity)<30);
}

function drawPlayerEnergyShield(unit,points) {
  if(!unit||unit.hp<=0)return;
  const strength=shieldAbsorption(unit), state=shieldVisuals.get(unit);
  const age=hazardVisualTick-(state?.offline??-Infinity), reduced=windMotionReduced();
  if(!strength&&(age>=30||reduced))return;
  const time=reduced?0:hazardVisualTick;
  const spec=typeof siegeMech==='function'&&siegeMech(unit);
  const floor=mechBaseY(unit);
  const [radiusX,radiusY]=points?.length?playerShieldRadii(points,unit.x,floor):
    spec?[spec.width*.53,spec.height+8]:[57*mechScale(unit),105*mechScale(unit)];
  const rate=strength || .35*(1-age/30);
  const flicker=1-(1-strength)*(.18+.17*Math.sin(time*.19)+.08*Math.cos(time*.63));
  g.save();
  g.translate(unit.x,floor);
  g.beginPath();
  g.ellipse(0,0,radiusX,radiusY,0,Math.PI,2*Math.PI);
  g.closePath();
  g.globalAlpha=flicker*(.22+rate*.78);
  const light=g.createRadialGradient(0,-radiusY*.36,8,0,-radiusY*.35,radiusY);
  light.addColorStop(0,'#2b95980a');
  light.addColorStop(.56,'#4acbd51a');
  light.addColorStop(1,'#76f3ed39');
  g.fillStyle=light;
  g.fill();
  g.clip();
  // Trace only the curved arc. The closed path above is for clipping and fill.
  g.beginPath();
  g.ellipse(0,0,radiusX,radiusY,0,Math.PI,2*Math.PI);
  g.strokeStyle='#91f9ef48';
  g.lineWidth=3;
  g.shadowColor='#72f6eb55';
  g.shadowBlur=8;
  g.stroke();
  g.shadowBlur=0;
  // Project a honeycomb onto the convex surface, foreshortening cells at the rim.
  g.beginPath();
  const project=(longitude,height)=>[
    Math.sin(longitude)*radiusX*Math.sqrt(Math.max(0,1-height*height)),
    -height*radiusY-.15*radiusY*Math.cos(longitude)*(1-height)
  ];
  for(let row=0;row<5;row++)for(let col=-4;col<=4;col++){
    const longitude=(col+(row%2)*.5)*.36,height=.09+row*.19;
    for(let i=0;i<=6;i++){
      const a=(i%6)*Math.PI/3;
      const [x,y]=project(longitude+.208*Math.sin(a),height+.126*Math.cos(a));
      if(i===0)g.moveTo(x,y);else g.lineTo(x,y);
    }
  }
  g.lineWidth=.75;
  g.strokeStyle='#9bece754';
  g.stroke();
  for(const ripple of state?.ripples??[]){
    const elapsed=hazardVisualTick-ripple.tick;
    if(elapsed>=30)continue;
    const bearing=Math.atan2(ripple.offsetY/radiusY,ripple.offsetX/radiusX);
    const x=Math.cos(bearing)*radiusX*.93,y=Math.min(-2,Math.sin(bearing)*radiusY*.93);
    const width=reduced?17:5+elapsed*1.45;
    if(elapsed<10){
      g.save();
      g.globalAlpha=(1-elapsed/10)*.8;
      g.drawImage(effectLight('#8cecff'),x-21,y-21,42,42);
      g.restore();
    }
    g.beginPath();
    g.ellipse(x,y,width,width*.55,.5*Math.cos(bearing),0,Math.PI*2);
    g.strokeStyle='rgba(195,244,255,'+(1-elapsed/30)+')';
    g.lineWidth=2.5;
    g.stroke();
  }
  if(!strength){
    g.fillStyle='#65cfff';
    for(let i=0;i<14;i++){
      const a=Math.PI+(i+.5)*Math.PI/14;
      g.fillRect(Math.cos(a)*(radiusX-2),Math.sin(a)*(radiusY-age*.7),2,2);
    }
  }
  g.restore();
}

function drawPlayerShieldStatus(unit) {
  const strength=energyShieldStrength(unit);
  const recentlyDepleted=hazardVisualTick-(shieldVisuals.get(unit)?.offline??-Infinity)<90;
  if(!unit||unit.hp<=0||(!strength&&!recentlyDepleted))return;
  const factor=1/battlefieldProjection();
  const box=tacticalLabelPosition(unit.x,mechBaseY(unit)-116*mechScale(unit),122*factor,18*factor,true);
  const {x,y,opacity}={x:box.x/factor,y:box.y/factor,opacity:box.opacity};
  const cyan=strength>.5?'#8cecff':strength>.25?'#6dcaff':'#8baaf5';
  g.save();
  g.scale(factor,factor);
  g.globalAlpha*=opacity;
  poly([[x,y+5],[x+5,y],[x+122,y],[x+122,y+13],[x+117,y+18],[x,y+18]],'#091928e8',cyan);
  g.fillStyle=cyan;
  g.font='bold 10px monospace';
  g.textAlign='center';
  g.fillText(strength?'SHIELD '+Math.round(strength*100)+'%':'SHIELD DEPLETED',x+61,y+12);
  g.restore();
}

let cachedBackdrop;
function drawBattleBackdrop(image,cover) {
  if(!cachedBackdrop||cachedBackdrop.image!==image||cachedBackdrop.cover!==cover||cachedBackdrop.layer.width!==W){
    const layer=cachedBackdrop?.layer??document.createElement('canvas');
    layer.width=W;layer.height=H;
    const target=layer.getContext('2d');
    if(cover)drawEnvironmentCover(target,image,W,H);
    else target.drawImage(image,0,0,W,H);
    cachedBackdrop={image,cover,layer};
  }
  g.drawImage(cachedBackdrop.layer,0,0);
}

function drawTacticalJumpPreview(){
  const active=jumpTargeting;
  if(!active)return;
  const choice=active.choices[active.selected];
  if(!choice)return;
  const unit=active.unit,scale=mechScale(unit),art=chassisArt[unit.t];
  const facing=aimFacing(unit,unit.angle);
  const [body,weapon]=battleChassisAssets(unit.t);
  const y=choice.y-(choice.hover??0),width=mechSpriteWidths[unit.t]*scale,height=mechSpriteHeight*scale;
  g.save();
  g.strokeStyle='#ffde78';
  g.lineWidth=2;
  g.setLineDash([1.5,8]);
  g.lineCap='round';
  g.beginPath();
  if(choice.path){
    for(let i=0;i<=36;i++){
      const point=tacticalJumpPose(choice.path,i/36);
      if(i)g.lineTo(point.x,point.y-16);else g.moveTo(point.x,point.y-16);
    }
  }else{
    g.moveTo(unit.x,choice.y-14);
    g.quadraticCurveTo(unit.x+15,choice.y-choice.hover/2,unit.x,y-14);
  }
  g.stroke();
  g.setLineDash([]);
  g.globalAlpha=.54;
  if(body.image.naturalWidth){
    const image=battleSprite(unit.t,damageLevel(unit),body.image);
    g.save();
    g.translate(choice.x,y);
    g.scale(facing,1);
    g.drawImage(image,-width*art.bodyAnchor[0],-height*art.bodyAnchor[1],width,height);
    g.restore();
    if(weapon.image.naturalWidth){
      const muzzle=mount(unit,unit.angle,facing);
      muzzle.x+=choice.x-unit.x;
      muzzle.y+=y-mechBaseY(unit);
      drawChassisWeapon(weapon.image,muzzle,chassisWeaponFrame(weapon.image,art,muzzle));
    }
    if(playerUnitIds[unit.t]==='phantom'){
      g.save();
      g.translate(choice.x,y);
      g.scale(facing,1);
      drawShiverveilGrip(g,image,-width*art.bodyAnchor[0],-height*art.bodyAnchor[1],width,height);
      g.restore();
    }
  }
  g.restore();
}

function draw(){componentEffectsRemaining=40;let world=worlds[biome],fortress=typeof missionState!=='undefined'&&missionState,art=environmentArt[biome],bg=fortress&&!fortress.plan?fortressArt.get('khepri-assault-background'):art?.background?.image??(fortress?fortressArt.get('khepri-assault-background'):null);g.fillStyle=world[2];g.fillRect(0,0,W,H);g.save();applyCombatShake();if(bg?.complete&&bg.naturalWidth)drawBattleBackdrop(bg,Boolean((!fortress||fortress.plan)&&art?.definition.directory));
if(fortress)g.globalAlpha=.74;
drawGround();
g.globalAlpha=1;
drawGroundHazards();
drawEnvironmentWeather();
if(fortress)drawFortress();
effects.forEach(drawTerrainImpact);
drawAimReference();
drawTacticalJumpPreview();
if(typeof drawCombatAircraft==='function')drawCombatAircraft();
if (typeof drawReserveWrecks === 'function') drawReserveWrecks();
const visibleUnits=units.filter((unit,index)=>(!fortress||index!==1)&&
  !(typeof reservePodOwnsMech==='function'&&reservePodOwnsMech(unit)));
const shields=[];
// Wrecks are scenery. Draw them behind operational units even if their roster entry is later.
visibleUnits.forEach((u,i)=>{if(u.hp<=0)mech(u,i,true);});
visibleUnits.forEach((u,i)=>{
  if(u.hp<=0)return;
  const points=(u===units[0]||u.enemyUnitId==='leviathan')&&mechEnergyShieldVisible(u)?[]:undefined;
  mech(u,i,true,points);
  if(points)shields.push({unit:u,points});
});
for(const {unit,points} of shields)drawPlayerEnergyShield(unit,points);
drawMechHitEffects();drawImpactSparks();effects.forEach(impactFX);if (typeof drawReservePod === 'function') drawReservePod();if(typeof drawCampaignReinforcements==='function')drawCampaignReinforcements();g.restore();
let vignette=g.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,W*.65);vignette.addColorStop(0,'#0000');vignette.addColorStop(1,'#02081188');g.fillStyle=vignette;g.fillRect(0,0,W,H);drawOrbital();if(fortress)drawFortressVictory();
if (scavengerQueue.length) {
  g.save();
  applyCombatShake();
  drawScavenger();
  g.restore();
}
battleHUD();prepareTacticalLabels(visibleUnits);visibleUnits.forEach(unit=>healthHUD(unit,units.indexOf(unit)));drawPlayerShieldStatus(units[0]);if(fortress)drawFortressStatus();if(typeof drawCombatAircraftStatus==='function')drawCombatAircraftStatus();damageLabels.forEach(d=>{g.save();g.globalAlpha=Math.min(1,d.life/25);g.font="bold 19px monospace";g.textAlign="center";g.lineJoin='round';g.lineWidth=6;g.strokeStyle="#080d14";g.fillStyle=d.color||"#ffad82";let label="-"+Math.round(d.hit);g.strokeText(label,d.x,d.y);g.fillText(label,d.x,d.y);g.restore()});drawSupply();drawTacticalShotPaths();shots.forEach(drawAmmo);drawCollisionGeometry();drawFriendlyAimWarning();}
const friendlyTacticalColor = '#70ed9c';
const neutralTacticalColor = '#b6cbdc';
const hostileTacticalColor = '#ff5565';
let tacticalAimCache;
const tacticalShotPaths = new WeakMap();
const tacticalAIPaths = new WeakMap();

function tacticalFriendly(unit) {
  return typeof battleFactionStatus === 'function' && battleFactionStatus(unit) === 'friendly';
}

function aimPrediction(shot, unit, bodies, collectPoints = false, supply = null, secondary = false, accelerationX = wind, accelerationY = gravity) {
  const points = [[shot.x, shot.y]];
  let contact;
  do {
    const {x, y} = shot;
    advanceProjectile(shot, accelerationX, accelerationY);
    contact = traceProjectile(shot, x, y, unit, bodies, -Infinity, supply);
    if (secondary) contact = flakFuseContact(shot, x, y, contact) ?? contact;
    if (collectPoints && (contact || shot.age % 4 === 0)) {
      points.push(contact ? [contact.x, contact.y] : [shot.x, shot.y]);
    }
  } while (!contact && !projectileExpired(shot));
  let fragments=[];
  if(secondary&&contact?.kind==='flak')
    fragments=flakFragmentContacts({x:contact.x,y:contact.y,age:shot.age},unit,bodies);
  if(secondary&&contact?.kind==='terrain'&&shot.mechanic==='burrow'){
    shot.x=contact.x;
    shot.y=contact.y;
    beginProjectileBurrow(shot);
    while(shot.burrowTicks){
      advanceProjectileBurrow(shot);
      if(collectPoints)points.push([shot.x,shot.y]);
    }
    contact={kind:'underground',x:shot.x,y:shot.y};
  }
  return {points, contact, fragments};
}

function friendlyTrajectoryRisk(unit, slot) {
  if (typeof battleFactionStatus !== 'function' || typeof collisionBodies !== 'function') return false;
  const protectedRelation=target=>{
    const relation=battleFactionStatus(target);
    return relation==='friendly'||relation==='neutral'?relation:null;
  };
  const allies = units.filter(target => target !== unit && target.hp > 0 && protectedRelation(target));
  const aircraft = typeof aircraftCollisionBody === 'function' ? aircraftCollisionBody() : null;
  if (aircraft?.unit && protectedRelation(aircraft.unit)) allies.push(aircraft.unit);
  const friendlyFortress = typeof fortressFactionId === 'function' && typeof missionState !== 'undefined' &&
    missionState && protectedRelation({factionId:fortressFactionId()});
  if (!allies.length && !friendlyFortress) { tacticalAimCache=undefined; return false; }
  const bodies = collisionBodies();
  const supply = interceptableSupply();
  const [name, damage, radius, , category] = gun(unit, slot);
  const power = Math.min(unit.power, maxFiringPower(unit));
  const range = selectedAimRange(unit);
  const key = JSON.stringify([slot, unit.angle, unit.facing, power, range, wind, gravity, terrainRevision,
    supply && [supply.x, supply.y], friendlyFortress,
    friendlyFortress&&[fortressShielded(),missionState.commandUnlocked],
    bodies.map(body => [body.x, body.y, body.facing, body.type, body.structure?.id,
      body.unit&&protectedRelation(body.unit), body.projectileGeometry?.revision??body.pieces])]);
  if (tacticalAimCache?.terrain === terrain && tacticalAimCache.unit === unit && tacticalAimCache.key === key)
    return tacticalAimCache.risk;
  const splash = weaponProfiles[name].splash;
  const endangered=({contact,fragments},risks)=>{
    if (!contact || contact.kind === 'supply') return false;
    let found=false;
    for(const target of allies){
      const hit=target.aircraftId?
        target===contact.unit||Math.round(damage*splash*Math.max(0,1-Math.hypot(target.x-contact.x,target.y-contact.y)/splashReach(radius)))>0:
        fragments.some(hit=>hit.unit===target)||
        ballisticImpactDamage(target,contact.x,contact.y,damage,radius,splash,target===contact.unit)>0;
      if(hit){risks.add(protectedRelation(target));found=true;}
    }
    if(friendlyFortress&&bodies.some(({structure})=>{
      if(!structure||fortressPartProtected(structure))return false;
      const {x,y}=fortressDamageCenter(structure);
      const amount=contact.structure===structure?damage:
        damage*splash*Math.max(0,1-Math.hypot(x-contact.x,y-contact.y)/splashReach(radius));
      return fortressAdjustedDamage(structure,amount,fortressPartShielded(structure))>0;
    })){
      risks.add(friendlyFortress);
      found=true;
    }
    return found;
  };
  let predicted;
  const risks=new Set(),possible=new Set(allies.map(protectedRelation));
  if(friendlyFortress)possible.add(friendlyFortress);
  salvoOffsets(category).some((offset, member) => {
    const strength = category === missileSwarm.category ?
      clamp(power + missileSwarm.powerOffsets[member], minimumFiringPower, maxFiringPower(unit)) : power;
    const shot = launch(unit, clamp(unit.angle + offset, ...range), strength, slot, unit.facing, member, unit.angle);
    shot.mechanic=arsenalMechanics[name];
    const forecast = aimPrediction(shot, unit, bodies, true, supply, true);
    if(endangered(forecast,risks))predicted??=forecast;
    return risks.size===possible.size;
  });
  const risk=risks.size>0;
  const idealOnly=!risk&&(wind!==0||gravity!==projectileTuning.referenceGravity)&&endangered(
    aimPrediction(launch(unit,unit.angle,power,slot,aimFacing(unit,unit.angle)),
      unit,bodies,false,null,false,0,projectileTuning.referenceGravity),new Set());
  tacticalAimCache = {terrain, unit, key, risk, risks, predicted, idealOnly};
  return risk;
}

function drawTacticalPath(points, friendly) {
  if (points.length < 2) return;
  g.save();
  g.lineWidth = 3.8;
  g.strokeStyle = '#142D38';
  g.setLineDash(friendly ? [9,4] : [3,5]);
  g.beginPath();
  g.moveTo(...points[0]);
  for (let i=1; i<points.length; i++) g.lineTo(...points[i]);
  g.stroke();
  g.lineWidth = 1.6;
  g.strokeStyle = friendly ? friendlyTacticalColor : hostileTacticalColor;
  g.stroke();
  g.restore();
}

function drawTacticalShotPaths() {
  const attacker = units[turn];
  for (const shot of shots) {
    if (shot.launchDelay > 0 || !(shot.aircraft || attacker?.ai || shot.defenseId)) continue;
    const owner = shot.aircraft || attacker;
    const points = tacticalShotPaths.get(shot) ?? [];
    const last = points.at(-1);
    if (!last || last[0] !== shot.x || last[1] !== shot.y) {
      if (points.length === 9) points.shift();
      points.push([shot.x,shot.y]);
      tacticalShotPaths.set(shot,points);
    }
    drawTacticalPath(points, tacticalFriendly(shot.defenseId && typeof fortressFactionId === 'function' ?
      {factionId:fortressFactionId()} : owner));
  }
}

function drawAIAimReference() {
  if (typeof enemyAim === 'undefined' || !enemyAim || windWarning) return;
  const {unit,slot} = enemyAim;
  if (!tacticalAIPaths.has(enemyAim)) {
    const shot=launch(unit,unit.angle,Math.min(unit.power,maxFiringPower(unit)),slot,unit.facing);
    tacticalAIPaths.set(enemyAim,aimPrediction(shot,unit,collisionBodies(),true,interceptableSupply()).points);
  }
  drawTacticalPath(tacticalAIPaths.get(enemyAim),tacticalFriendly(unit));
}

let friendlyAimReadout;

function drawAimReference() {
  friendlyAimReadout=undefined;
  const active = units[turn];
  if (!inMatch || paused || windWarning || over || !active || active.hp <= 0) return;
  if (active.ai) { drawAIAimReference(); return; }
  if (busy || jumpTargeting || systemOffline(active, 'targeting')) return;

  drawPreviousSalvo(active);
  if (active.power < minimumFiringPower) return;
  const slot = +$('weapon').value;
  const {points, impact} = referenceTrajectory(active, slot);
  const friendlyRisk = friendlyTrajectoryRisk(active, slot);
  const aimColor = friendlyRisk ? '#ffde5d' : '#54EDFF';
  g.save();
  g.strokeStyle = '#142D38';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.setLineDash([1, 8]);
  g.beginPath();
  g.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
  g.stroke();
  g.strokeStyle = aimColor;
  g.lineWidth = 3.2;
  g.stroke();
  g.setLineDash([]);
  if (impact) {
    g.translate(...impact);
    const radius = windMotionReduced() ? 11 : 11 + Math.sin(referenceTick * Math.PI / 60) * 1.25;
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    for (let i = 0; i < 4; i++) {
      const x = Math.cos(i * Math.PI / 2), y = Math.sin(i * Math.PI / 2);
      g.moveTo(x * 6, y * 6);
      g.lineTo(x * 16, y * 16);
    }
    g.strokeStyle = '#142D38';
    g.lineWidth = 3.8;
    g.stroke();
    g.strokeStyle = aimColor;
    g.lineWidth = 1.8;
    g.stroke();
    g.fillStyle = aimColor;
    g.fillRect(-1, -1, 2, 2);
  }
  g.restore();
  if (friendlyRisk) {
    const risks=tacticalAimCache.risks;
    const subject=risks.has('neutral')?risks.has('friendly')?'FRIENDLY / NEUTRAL':'NEUTRAL':'FRIENDLY';
    friendlyAimReadout={text:subject+' FIRE RISK · DASHED: PREDICTED SHOT',color:aimColor};
    const {points:actual,contact,fragments}=tacticalAimCache.predicted;
    g.save();
    g.setLineDash([7,4]);
    g.lineJoin='round';
    g.beginPath();
    g.moveTo(...actual[0]);
    for(const point of actual.slice(1))g.lineTo(...point);
    for(const fragment of fragments){g.moveTo(contact.x,contact.y);g.lineTo(fragment.x,fragment.y);}
    g.lineWidth=3.7;
    g.strokeStyle='#142D38';
    g.stroke();
    g.lineWidth=1.5;
    g.strokeStyle=aimColor;
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(contact.x,contact.y,4,0,Math.PI*2);
    g.fillStyle=aimColor;
    g.fill();
    g.restore();
  }else if(tacticalAimCache?.idealOnly){
    friendlyAimReadout={text:'CYAN: IDEAL GUIDE · PREDICTED SHOT CLEAR',color:aimColor};
  }
}

function drawFriendlyAimWarning(){
  if(!friendlyAimReadout)return;
  g.save();
  const labelScale=1/battlefieldProjection();
  g.translate(W/2,0);
  g.scale(labelScale,labelScale);
  g.font='bold 13px monospace';
  g.textAlign='center';
  g.fillStyle='#071522ee';
  const top=tacticalHUD.top+tacticalHUD.height+6;
  g.fillRect(-201,top,402,26);
  g.fillStyle=friendlyAimReadout.color;
  g.fillText(friendlyAimReadout.text,0,top+18);
  g.restore();
}

function drawPreviousSalvo(unit) {
  if (!unit.previousSalvo?.length) return;
  g.save();
  g.lineCap = 'round';
  const stroke = () => {
    g.strokeStyle = '#290711';
    g.lineWidth = 6.8;
    g.stroke();
    g.strokeStyle = '#ff3c55';
    g.lineWidth = 3.6;
    g.stroke();
  };
  for (const {points, impact} of unit.previousSalvo) {
    if (points.length < 2) continue;
    g.setLineDash([1, 9]);
    g.beginPath();
    g.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) g.lineTo(...points[i]);
    stroke();
    if (impact) {
      g.setLineDash([]);
      g.beginPath();
      g.arc(...points.at(-1), 6, 0, Math.PI * 2);
      stroke();
    }
  }
  g.restore();
}

const tacticalLabelBounds = [];
const tacticalMechBounds = [];
let tacticalAircraftClearance;

function prepareTacticalLabels(visibleUnits) {
  tacticalLabelBounds.length = 0;
  tacticalMechBounds.length = 0;
  tacticalAircraftClearance=typeof aircraftPanelClearance==='function'?aircraftPanelClearance():null;
  for (const unit of visibleUnits) {
    if (unit.hp <= 0||unit.objectiveEscaped||unit.objectiveWithdrawn) continue;
    if(unit.objectiveObject&&typeof missionObjectPose==='function'){
      const body=missionObjectPose(unit);
      tacticalMechBounds.push({x:body.x-body.width/2,y:body.y-body.height,width:body.width,height:body.height});
      continue;
    }
    const vehicle=typeof groundVehicle==='function'?groundVehicle(unit):null;
    const scale=vehicle?.scale??mechScale(unit);
    const siege=typeof siegeMech==='function'&&siegeMech(unit);
    const jackal=typeof isJackal==='function'&&isJackal(unit);
    const stalker=typeof isStalker==='function'&&isStalker(unit);
    const width=siege?siege.width:(vehicle?.width??(stalker?stalkerWidth:jackal?jackalWidth:mechSpriteWidths[unit.t]))*scale;
    const height=siege?siege.height:(vehicle?.height??(stalker?stalkerHeight:jackal?jackalHeight:mechSpriteHeight))*scale;
    tacticalMechBounds.push({x:unit.x-width/2,y:mechBaseY(unit)-height,width,height});
  }
}
const tacticalLabelFont = 'bold 11px monospace';
const tacticalLabelHeight = 34;
const mechLabelHeight = 47;
const chassisLabelFont = 'bold 13px monospace';

function tacticalHealthColor(ratio) {
  return ratio > .75 ? '#75e5a8' : ratio > .50 ? '#ffd16b' : ratio > .25 ? '#ffad65' : '#ff716c';
}

function tacticalMeterRatio(state, ratio, reduced) {
  const progress = clamp((mechVisualTick - state.since) / 20, 0, 1);
  const current = state.from + (state.target - state.from) * (1 - (1 - progress) ** 3);
  if (reduced) {
    state.from = state.target = ratio;
    return ratio;
  }
  if (ratio !== state.target) {
    state.from = current;
    state.target = ratio;
    state.since = mechVisualTick;
  }
  return current;
}

// Aircraft affect visibility only. Ground labels use local offsets relative to
// their owners, so a crossing aircraft cannot displace a window.
let tacticalLabelSettling = new WeakMap();
const tacticalShieldLabel = {};

function tacticalLabelOverlap(a,b,pad=0) {
  return Math.max(0,Math.min(a.x+a.width+pad,b.x+b.width)-Math.max(a.x-pad,b.x))*
    Math.max(0,Math.min(a.y+a.height+pad,b.y+b.height)-Math.max(a.y-pad,b.y));
}

function tacticalLabelPosition(anchor, preferredBottom, width, height, avoidMechs, owner) {
  const floor=(tacticalHUD.top+tacticalHUD.height+6)/battlefieldProjection(),ceiling=H-height-8;
  const centered=clamp(anchor-width/2,4,W-width-4);
  const ideal=clamp(preferredBottom-height,floor,ceiling);
  const groundWindows=tacticalLabelBounds.filter(box=>!box.owner?.aircraftId);
  const key=owner??tacticalShieldLabel;
  const now=mechVisualTick, reduced=windMotionReduced();
  const last=tacticalLabelSettling.get(key);
  const gap=7/battlefieldProjection();
  const near=groundWindows.filter(box=>box.x+box.width>centered-width&&box.x<centered+2*width);
  const columns=[centered,centered-18,centered+18,...near.flatMap(box=>[box.x-width-gap,box.x+box.width+gap])];
  const rows=[ideal,...near.flatMap(box=>[box.y-height-gap,box.y+box.height+gap])];
  let preferred,best=Infinity;
  const consider=(left,top)=>{
    const x=clamp(left,5,W-width-5),y=clamp(top,floor,ceiling);
    const box={x,y,width,height,owner};
    const overlap=groundWindows.reduce((sum,other)=>sum+tacticalLabelOverlap(box,other,gap*.8),0);
    const bodies=avoidMechs?tacticalMechBounds.reduce((sum,body)=>sum+tacticalLabelOverlap(box,body),0):0;
    const cost=overlap*1e4+bodies*.08+Math.abs(x-centered)*1.4+Math.abs(y-ideal);
    if(cost<best){preferred=box;best=cost;}
  };
  if(last)consider(centered+last.dx,ideal+last.dy);
  consider(centered,ideal);
  if(best>0)for(const row of rows)for(const column of columns)consider(column,row);
  const mix=(from,to,rate)=>from+(to-from)*rate;
  const rate=last?1-Math.pow(.68,Math.max(0,now-last.tick)):1;
  const smooth=last&&!reduced?{...preferred,
    x:clamp(centered+mix(last.dx,preferred.x-centered,rate),5,W-width-5),
    y:clamp(ideal+mix(last.dy,preferred.y-ideal,rate),floor,ceiling)}:preferred;
  const box=groundWindows.some(other=>tacticalLabelOverlap(smooth,other,gap*.65))?preferred:smooth;
  const {x,y}=box;
  const obscurers=[...(tacticalAircraftClearance?.moving??[]),
    ...tacticalLabelBounds.filter(label=>label.owner?.aircraftId)];
  if(tacticalAircraftClearance?.parked)obscurers.push(tacticalAircraftClearance.parked);
  let opacity=groundWindows.some(other=>tacticalLabelOverlap(box,other)>width*height*.22)?.66:1;
  for(const other of obscurers){
    const proximity=Math.min(x+width-other.x,other.x+other.width-x,y+height+4-other.y,other.y+other.height-y);
    opacity=Math.min(opacity,1-.82*clamp((proximity+8)/8,0,1));
  }
  box.opacity=last&&!reduced&&opacity>last.opacity?mix(last.opacity,opacity,rate):opacity;
  tacticalLabelSettling.set(key,{dx:x-centered,dy:y-ideal,opacity:box.opacity,tick:now});
  tacticalLabelBounds.push(box);
  return box;
}

function tacticalLabelContour(box,anchor,targetY){
  const {x,y,width,height,edge='bottom'}=box;
  const right=x+width,bottom=y+height;
  const px=clamp(anchor,x+9,right-9),py=clamp(targetY,y+9,bottom-9);
  return [[x+5,y],...(edge==='top'?[[px-4,y],[px,y-4],[px+4,y]]:[]),
    [right-5,y],[right,y+5],...(edge==='right'?[[right,py-4],[right+4,py],[right,py+4]]:[]),
    [right,bottom-5],[right-5,bottom],...(edge==='bottom'?[[px+4,bottom],[px,bottom+4],[px-4,bottom]]:[]),
    [x+5,bottom],[x,bottom-5],...(edge==='left'?[[x,py+4],[x-4,py],[x,py-4]]:[]),[x,y+5]];
}

function drawTacticalLabel(key, anchor, preferredBottom, heading, hp, max, active = false, locked = false, fault = false, identity = '', vulnerable = false, factionId = key.factionId) {
  if (hp <= 0) return;
  const ratio = clamp(hp / max, 0, 1);
  const health = Math.round(hp) + ' / ' + Math.round(max) + ' ARMOUR';
  const faction=typeof factionHudStyle==='function'?factionHudStyle(factionId):null;
  const player=identity==='IRON ORBIT'||identity==='PLAYER'||identity.startsWith('PLAYER ');
  if(!player&&typeof battleFactionStatus==='function'){
    const relationship=battleFactionStatus(key.factionId===factionId?key:{...key,factionId});
    if(relationship==='friendly'||relationship==='neutral')identity=relationship.toUpperCase();
  }
  const friendly=identity==='FRIENDLY', neutral=identity==='NEUTRAL';
  const chassis=Boolean(identity), hostile=identity==='HOSTILE';
  const playerRole=identity&&!hostile?identity+(ratio<=.25?' · CRITICAL':''):'';
  const critical=hostile&&ratio<=.25?' · CRITICAL':'';
  const roleFont='bold 9px monospace';
  const insigniaWidth=faction?13:0;
  let state = tacticalReadouts.get(key);
  if (!state) {
    state = {from:ratio, target:ratio, since:mechVisualTick};
    tacticalReadouts.set(key, state);
  }
  const shown = tacticalMeterRatio(state, ratio, windMotionReduced());
  g.save();
  if (state.heading!==heading||state.health!==health||state.role!==playerRole||
      state.critical!==critical||state.faction!==faction) {
    g.font=tacticalLabelFont;
    state.healthWidth=g.measureText(health).width;
    state.detailsWidth=g.measureText(health+critical).width;
    g.font=roleFont;
    if('letterSpacing' in g)g.letterSpacing='0.7px';
    const roleWidth=g.measureText(playerRole).width;
    if('letterSpacing' in g)g.letterSpacing='0px';
    g.font=chassis?chassisLabelFont:tacticalLabelFont;
    state.headingWidth=g.measureText(heading).width;
    state.heading=heading;state.health=health;state.role=playerRole;state.critical=critical;state.faction=faction;
    state.width=Math.ceil(Math.max(state.detailsWidth,state.headingWidth+insigniaWidth,roleWidth))+20;
  }
  const height=playerRole?mechLabelHeight:chassis?36:tacticalLabelHeight;
  const aircraftLabel=key.aircraftId&&typeof aircraftLabelPlacement==='function';
  const projection=battlefieldProjection();
  const worldBox=aircraftLabel?aircraftLabelPlacement(key,state.width/projection,height/projection):
    tacticalLabelPosition(anchor,preferredBottom,state.width/projection,height/projection,!!identity,key);
  if(!worldBox){g.restore();return;}
  if(aircraftLabel)tacticalLabelBounds.push(worldBox);
  const box={...worldBox,x:worldBox.x*projection,y:worldBox.y*projection,width:state.width,height};
  g.scale(1/projection,1/projection);
  const {x,y,width,opacity}=box;
  g.globalAlpha*=opacity;
  const bottom=y+height,center=x+width/2;
  g.lineWidth=2;
  if (vulnerable) {
    const pulse=windMotionReduced()? .65 : .65+.35*Math.sin(mechVisualTick*.11);
    g.shadowColor='#ff3648';
    g.shadowBlur=7+12*pulse;
    g.lineWidth=3+2*pulse;
  }
  const outline = player ? (active ? '#ffd19a' : '#c09b60') : friendly ? friendlyTacticalColor : neutral ? neutralTacticalColor :
    faction?.color ?? (vulnerable ? '#ff5366' : identity ? hostile ? active ? '#ff958c' : '#c86869' : active ? '#ffd19a' : '#c09b60' :
    active || locked ? '#ffd19a' : '#84a8b9');
  const ownerX=anchor*projection, ownerY=preferredBottom*projection;
  const attachX=clamp(ownerX,x+9,x+width-9);
  const attachY=ownerY<y?y:bottom;
  if(!aircraftLabel&&Math.hypot(ownerX-attachX,ownerY-attachY)>9){
    if(ownerY<y)box.edge='top';
    g.beginPath();
    g.moveTo(attachX,attachY);
    g.lineTo(ownerX,ownerY);
    g.lineWidth=1.25;
    g.strokeStyle=outline;
    g.stroke();
    g.lineWidth=vulnerable?3:2;
  }
  poly(tacticalLabelContour(box,ownerX,key.y*projection),
    vulnerable || ratio <= .25 ? '#311620eb' : '#081721e9', outline);
  if (vulnerable) g.shadowBlur=0;
  if(playerRole) {
    g.textAlign='center';g.font=roleFont;g.fillStyle=friendly ? friendlyTacticalColor : neutral ? neutralTacticalColor : '#f7c978';
    if('letterSpacing' in g)g.letterSpacing='0.7px';
    g.fillText(playerRole,center,y+10);
    if('letterSpacing' in g)g.letterSpacing='0px';
  }
  const headingY=y+(playerRole?23:chassis?13:11);
  const headingLeft=center-(state.headingWidth+insigniaWidth)/2;
  if(faction){
    g.save();
    g.translate(headingLeft,headingY-9);
    g.scale(9/24,9/24);
    drawFactionInsignia(g,faction.faction,faction.color);
    g.restore();
  }
  g.font=chassis?chassisLabelFont:tacticalLabelFont;
  g.fillStyle=chassis&&!faction?'#e8f9ff':'#fff';
  g.textAlign='left';
  const nameX=headingLeft+insigniaWidth;
  if(locked||vulnerable){
    const delimiter=heading.indexOf(' · ');
    const name=heading.slice(0,delimiter);
    g.fillText(name,nameX,headingY);
    g.fillStyle=vulnerable?'#ffb2b9':'#ffe1ab';
    g.fillText(heading.slice(delimiter),nameX+g.measureText(name).width,headingY);
  }else g.fillText(heading,nameX,headingY);
  g.font=tacticalLabelFont;
  g.fillStyle=fault?'#ffcb91':'#d9e9f1';
  const detailX=center-state.detailsWidth/2, detailY=y+(playerRole?35:chassis?24:22);
  g.fillText(health,detailX,detailY);
  if(critical){
    g.fillStyle='#ffcb91';
    g.fillText(critical,detailX+state.healthWidth,detailY);
  }
  const segment = (width-16-14)/8;
  const color = tacticalHealthColor(ratio);
  for (let i=0;i<8;i++) {
    const left = x+8+i*(segment+2);
    g.fillStyle = '#344553';
    g.fillRect(left,bottom-8,segment,4);
    const fill = clamp(shown*8-i,0,1);
    if (fill > 0) {
      g.fillStyle = color;
      g.fillRect(left,bottom-8,segment*fill,4);
    }
  }
  g.restore();
}

function healthHUD(unit, index) {
  if (unit.hp <= 0||unit.objectiveEscaped||unit.objectiveWithdrawn) return;
  if(unit.objectiveAsset&&typeof drawCampaignObjectiveLabel==='function')return drawCampaignObjectiveLabel(unit);
  const name=typeof combatUnitName==='function'?combatUnitName(unit):types[unit.t][0];
  const chassis=name.replace(/^[A-Z]+-\d+\s+/,'').toUpperCase();
  const command=!unit.ai&&typeof commandedFaction==='function'?commandedFaction(mode):null;
  const identity = unit.ai ? 'HOSTILE' :
    mode === 'local' ? 'PLAYER '+(index+1) : command?.name.toUpperCase()??'PLAYER';
  const siege=typeof siegeMech==='function'&&siegeMech(unit);
  const vehicle=typeof groundVehicle==='function'&&groundVehicle(unit);
  const offset=siege?siege.height+10:vehicle?vehicle.height*vehicle.scale+10:(mechSpriteHeight+10)*mechScale(unit);
  const vehiclePose=vehicle&&groundVehicleRenderPose(unit,vehicle,windMotionReduced());
  drawTacticalLabel(unit,vehiclePose?.x??unit.x,(vehiclePose?.y??mechBaseY(unit))-offset,
    unit.objectiveCommander?'COMMANDER · '+chassis:chassis,unit.hp,unit.max,index===turn,false,!!unit.failedSystems?.length,identity,false,command?.id??unit.factionId);
}
function drawTacticalHUDCell(cell, label, value, fontSize = 18, color = '#e1f8ff', level = null, severity = '') {
  const {x, width} = cell;
  const y = tacticalHUD.top;
  const height = tacticalHUD.height;
  poly([[x,y],[x+width-9,y],[x+width,y+9],[x+width,y+height],[x+9,y+height],[x,y+30]],
    '#07172462', '#8bd3e777');
  g.fillStyle = '#83d5e6';
  g.fillRect(x+7,y+7,2,25);
  g.textAlign = 'left';
  g.shadowColor = '#071724';
  g.shadowBlur = 5;
  g.font = '10px monospace';
  g.fillStyle = '#d0e7ee';
  g.fillText(label,x+15,y+13);
  if (severity) {
    g.fillStyle = color;
    g.fillText(severity.toUpperCase(),x+53,y+13);
  }
  g.font = 'bold ' + fontSize + 'px monospace';
  g.fillStyle = color;
  g.fillText(value,x+15,y+30,width-(level===null?30:66));
  if (level !== null) {
    for (let bar = 0; bar < 5; bar++) {
      g.globalAlpha = level > 0 && bar <= level ? 1 : .28;
      const height = (bar + 1) * 4;
      g.fillRect(x + width - 39 + bar * 6, y + 30 - height, 4, height);
    }
    g.globalAlpha = 1;
  }
}

function battleHUD() {
  g.save();
  const factor=1/battlefieldProjection();
  g.scale(factor,factor);
  const conditions = battleWindConditions();
  drawTacticalHUDCell(tacticalHUD.sector, 'PLANET / SECTOR', battlefieldPlanetName(biome).toUpperCase() + ' / ' + biome.toUpperCase(), 14);
  drawTacticalHUDCell(tacticalHUD.gravity, 'LOCAL GRAVITY', gravityReadout());
  drawTacticalHUDCell(tacticalHUD.wind, 'WIND', conditions.vacuum ? conditions.text : `${conditions.arrow} ${conditions.speed} km/h`, 18, conditions.color, conditions.vacuum ? null : conditions.level, conditions.severity);
  if (windHighlight) {
    const {x, width} = tacticalHUD.wind;
    g.save();
    g.globalAlpha = windAlertLevel();
    g.fillStyle = '#e23f5534';
    g.fillRect(x+2, tacticalHUD.top+2, width-4, tacticalHUD.height-4);
    g.strokeStyle = '#ff5d6b';
    g.lineWidth = 2;
    g.strokeRect(x+2, tacticalHUD.top+2, width-4, tacticalHUD.height-4);
    g.restore();
  }
  drawTacticalHUDCell(tacticalHUD.round, 'ROUND / BATTLE',
    String(combatRound).padStart(2, '0') + ' / ' + String(round).padStart(2, '0'));
  g.restore();
}

const weaponImages = new Map();
function weaponImage(slug) {
  if (!weaponImages.has(slug)) {
    weaponImages.set(slug,loadImage(weaponArtURL(slug),1).image);
  }
  return weaponImages.get(slug);
}

function preloadWeaponArt() {
  for (const {slug} of Object.values(weaponProfiles)) weaponImage(slug);
  weaponImage('hydra-submunition');
  weaponImage('cluster-submunition');
}

function paintOrdnance(slug, width, alpha) {
  const image = weaponImage(slug);
  if (!image.complete || !image.naturalWidth || alpha <= 0) return;
  const height = width * image.naturalHeight / image.naturalWidth;
  g.globalAlpha = alpha;
  g.drawImage(image, -width / 2, -height / 2, width, height);
}

function drawSwarmMissile(shot) {
  if (!shot.age) return;
  const command=shot.defenseId==='command-missile';
  g.save();
  if (!windMotionReduced()) {
    const trail = shot.trail ?? [];
    for (const [index,[x,y]] of trail.entries()) {
      g.globalAlpha = (command ? .52 : .22) * (index + 1) / trail.length;
      g.fillStyle = command ? (index>=trail.length-3?'#ffb361':'#e0d7c9') : '#aab4be';
      g.beginPath();
      g.arc(x,y,(command ? 4+(trail.length-index)*.46 : 1.5 + (trail.length - index) * .38) * (shot.visualScale ?? 1),0,Math.PI * 2);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  g.translate(shot.x,shot.y);
  g.rotate(Math.atan2(shot.vy,shot.vx));
  if (shot.visualScale) g.scale(shot.visualScale,shot.visualScale);
  if(command)g.scale(1.35,1.35);
  g.fillStyle = '#ff9641';
  g.beginPath();
  g.moveTo(-8,-2);
  g.lineTo((command?-25:-16) - shot.age % 4,0);
  g.lineTo(-8,2);
  g.fill();
  g.fillStyle = '#fff2bb';
  g.fillRect(-12,-1,5,2);
  paintOrdnance('hydra-submunition',19,1);
  g.restore();
}

const arsenalOutlines = {
  burrow: [[-17,-4], [2,-5], [12,0], [2,5], [-17,4], [-11,0]],
  penetrator: [[-18,-3], [4,-3], [13,0], [4,3], [-18,3]],
  flak: [[-10,-5], [6,-5], [10,0], [6,5], [-10,5], [-5,0]],
  arc: [[-18,4], [-8,-5], [-2,1], [5,-5], [13,0], [4,4], [-2,0], [-8,5]],
  gravity: [[-8,-5], [0,-8], [8,-5], [8,5], [0,8], [-8,5]]
};

function drawArsenalOutline(mechanic) {
  g.beginPath();
  arsenalOutlines[mechanic].forEach(([x,y]) => g.lineTo(x,y));
  g.closePath();
  g.fill();
  g.stroke();
}

function drawArsenalImpact(effect) {
  const {mechanic, x, y, r, age, life, profile} = effect;
  const t = age / life;
  const reduced = windMotionReduced();
  const surface = Math.min(y, ground(x));
  g.save();
  g.strokeStyle = profile.color;
  g.lineWidth = 2;
  g.globalAlpha = (1 - t) ** 2;
  if (mechanic === 'arc' || mechanic === 'flak') {
    const endpoints = mechanic === 'arc' ? effect.arcTargets :
      effect.fragmentHits?.map(hit => [hit.x, hit.y]) ?? [];
    if (mechanic === 'arc' && !reduced) {
      // Independent forked branches keep the electrical discharge visible
      // even when no mech happened to be close enough to become an endpoint.
      for(let branch=0;branch<7;branch++) {
        const angle=branch*Math.PI*2/7+hash(x+y)*.2;
        const reach=r*(.52+hash(x+branch*13)*.46);
        const ex=x+Math.cos(angle)*reach,ey=surface+Math.sin(angle)*reach*.32;
        g.strokeStyle=branch%2?'#83e9ff':'#e9fdff';g.lineWidth=branch%2?1.7:2.7;
        g.beginPath();g.moveTo(x,y);
        g.lineTo(x+(ex-x)*.34+Math.sin(angle*3+age)*8,y+(ey-y)*.34);
        g.lineTo(x+(ex-x)*.68-Math.sin(angle*4-age)*6,y+(ey-y)*.68);
        g.lineTo(ex,ey);g.stroke();
      }
    }
    for (const [ex,ey] of endpoints) {
      const dx = ex - x, dy = ey - y;
      g.strokeStyle=mechanic==='arc'?'#d6fbff':'#ffe5bc';
      g.lineWidth=mechanic==='arc'?3:1.5;
      g.beginPath();
      g.moveTo(x,y);
      if (mechanic === 'arc') {
        g.lineTo(x + dx * .35 + dy * .15, y + dy * .35 - dx * .15);
        g.lineTo(x + dx * .65 - dy * .11, y + dy * .65 + dx * .11);
      }
      g.lineTo(ex,ey);
      g.stroke();
    }
    if(mechanic==='flak'&&!reduced) {
      // Fragmented shell opens above the ground; its bright fragments then rake
      // downward toward five independently swept collision endpoints.
      g.globalAlpha=(1-t)*.8;g.strokeStyle='#ffe3ad';g.lineWidth=1.8;
      for(let i=0;i<10;i++) {
        const a=i*Math.PI/5,reach=r*(.28+hash(x+i)*.52);
        g.beginPath();g.moveTo(x+Math.cos(a)*r*.12,y+Math.sin(a)*r*.10);
        g.lineTo(x+Math.cos(a)*reach,y+Math.sin(a)*reach*.5+age*.22);g.stroke();
      }
    }
    drawEffectLight(profile.color,x,y,r * .52,r * .38);
  } else if (mechanic === 'gravity') {
    // Gravity well draws inward-moving elliptical bands and suspended fragments.
    for (let i=0;i<4;i++) {
      const scale=[1,.76,.52,.29][i];
      const size = r * (.13 + (1 - t) * scale);
      g.globalAlpha=(1-t)**2*(.9-i*.13);
      g.strokeStyle=i%2?'#c8adff':'#eee4ff';g.lineWidth=i===0?2.5:1.5;
      g.beginPath();
      g.ellipse(x,y,size,size * (.43+i*.045),age*.025*(i%2?1:-1),0,Math.PI * 2);
      g.stroke();
    }
    if(!reduced) for(let i=0;i<8;i++) {
      const angle=age*.11+i*Math.PI/4,orbit=r*(.25+hash(x+i)*.56)*(1-t*.45);
      const px=x+Math.cos(angle)*orbit,py=y+Math.sin(angle)*orbit*.46;
      g.globalAlpha=(1-t)*.9;g.fillStyle=i%3?'#c3b5e7':'#fff0d1';
      g.save();g.translate(px,py);g.rotate(angle);g.fillRect(-3,-2,6,4);g.restore();
    }
    drawEffectLight(profile.color,x,y,r * (.3+t*.16),r * .28);
  } else {
    const burrow = mechanic === 'burrow';
    const height = r * (.15 + Math.sin(Math.PI * t) * (burrow ? .52 : 1.24));
    const span = r * (burrow ? .8 : .22);
    if(burrow) {
      const mouth=r*(.18+Math.sin(Math.PI*t)*.23);
      g.globalAlpha=(1-t)*.84;g.strokeStyle='#ffd27c';g.lineWidth=2;
      g.beginPath();g.ellipse(x,surface-1,mouth,mouth*.18,0,Math.PI,Math.PI*2);g.stroke();
      g.strokeStyle='#45352c';g.lineWidth=3;
      g.beginPath();g.ellipse(x,surface+2,mouth*1.35,mouth*.30,0,0,Math.PI);g.stroke();
    } else {
      // Penetrator impact throws a narrow vertical plug of rock before collapse.
      g.globalAlpha=(1-t)*.78;g.strokeStyle='#ffe0ab';g.lineWidth=2.4*(1-t)+.8;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sin(age*.2)*3,surface-height);g.stroke();
    }
    drawEffectLight(profile.color,x,surface - height * .4,span,height);
    if (!windMotionReduced()) {
      g.fillStyle = groundPal[biome][2];
      for (let i = -4; i <= 4; i++) {
        g.fillRect(x + i * span * (.1 + t), surface - height * (.45 + hash(i + x)), 3, 2);
      }
    }
  }
  g.restore();
}

function drawVanguardImpact(effect) {
  const {weaponName:name,x,y,r,age,life} = effect;
  const t = age/life;
  const reduced = windMotionReduced();
  const pulse = Math.max(0,1-t);
  g.save();
  g.globalCompositeOperation = 'screen';
  if (name === 'Pulse Rifle') {
    const width = r*(.10+t*.34);
    g.globalAlpha = pulse*.9;
    drawEffectLight('#74e6ff',x,y,r*.58,width);
    g.strokeStyle = '#d5fbff';g.lineWidth = 2.3*(1-t)+.5;
    g.beginPath();g.ellipse(x,y,r*(.18+t*.46),Math.max(2,width*.43),0,0,Math.PI*2);g.stroke();
  } else if (name === 'Nova Grenade') {
    const radius = r*(.18+t*1.12);
    g.globalAlpha = pulse*.84;
    for(let i=0;i<3;i++) {
      g.strokeStyle = i===0?'#fff2b7':i===1?'#ffbc58':'#ff7b34';
      g.lineWidth = 3-i*.55;
      g.beginPath();g.ellipse(x,y,radius*(1-i*.15),radius*(.56-i*.09),0,0,Math.PI*2);g.stroke();
    }
    drawEffectLight('#ff9d45',x,y,radius*.78,radius*.64);
    if (!reduced && t<.46) {
      g.globalAlpha = (1-t/.46)*.86;
      for(let i=0;i<14;i++) {
        const a=i*Math.PI*2/14 + t*.22;
        const reach=radius*(.72+hash(x+i)*.48);
        g.fillStyle=i%3?'#ffce72':'#fff3c2';
        g.fillRect(x+Math.cos(a)*reach-2,y+Math.sin(a)*reach*.6-2,4,4);
      }
    }
  } else if (name === 'Ion Lance') {
    g.globalAlpha = pulse*.94;
    drawEffectLight('#d1a0ff',x,y,r*.32,r*.58);
    g.strokeStyle = '#fff0ce';g.lineWidth = 3*(1-t)+.7;
    g.beginPath();g.moveTo(x,y-r*.72);g.lineTo(x,y+r*.22);g.stroke();
    g.strokeStyle = '#ff813b';g.lineWidth = 2;
    g.beginPath();g.ellipse(x,y+2,r*(.22+t*.35),r*(.08+t*.11),0,Math.PI,Math.PI*2);g.stroke();
    if (!reduced && t<.6) {
      g.globalAlpha = pulse*.78;
      for(let i=0;i<7;i++) {
        const a=i*.897+hash(x+i)*.2;
        const reach=r*(.25+hash(x+i*3)*.48);
        g.fillStyle=i%2?'#ffd276':'#fff0cd';
        g.fillRect(x+Math.cos(a)*reach,y+Math.sin(a)*reach*.45,3,2);
      }
    }
  }
  g.restore();
}

// Hand-authored signatures for the remaining conventional and energy weapons.
// The silhouettes and motion differ by weapon purpose; color is only a material
// cue. Every loop is fixed-size and uses no per-tick particle allocation.
function drawCinematicWeaponImpact(effect) {
  const {weaponName:name,x,y,r,age,life,profile} = effect;
  const t = age/life, fade = Math.max(0,1-t), reduced = windMotionReduced();
  const color = profile?.color || '#ffb56f';
  if (!name) return false;
  g.save();
  g.globalCompositeOperation = 'screen';
  const ring = (scale,alpha,stroke=color,width=2,ellipse=.42) => {
    g.globalAlpha=alpha;g.strokeStyle=stroke;g.lineWidth=width;
    g.beginPath();g.ellipse(x,y,r*scale,r*scale*ellipse,0,0,Math.PI*2);g.stroke();
  };
  switch(name) {
    case 'Inferno Shell': {
      // A low, wide fire-front with three persistent pockets, not a spherical blast.
      const spread=r*(.34+t*.74);
      g.globalAlpha=fade*.78;
      for(let i=0;i<3;i++) {
        const px=x+(i-1)*spread*.58, size=r*(.35+Math.sin(age*.4+i)*.035)*(1-t*.25);
        g.drawImage(victoryFireTexture((i+Math.floor(x))%4),px-size*.42,y-size*.86,size*.84,size);
      }
      ring(.55+t*.73,fade*.48,'#ffb25e',2,.20);
      if(!reduced&&t<.75) for(let i=0;i<8;i++) {
        const a=i*2.399+age*.035, reach=spread*(.55+hash(x+i)*.65);
        g.globalAlpha=fade*.8;g.fillStyle=i%3?'#ff8b36':'#ffe194';
        g.fillRect(x+Math.cos(a)*reach,y-Math.abs(Math.sin(a))*r*.33-8-hash(i+x)*20,3,4);
      }
      break;
    }
    case 'Hydra Rockets': {
      // Three distinct impact columns retain the rocket battery's spread identity.
      for(let i=-1;i<=1;i++) {
        const phase=Math.max(0,t-Math.abs(i)*.035), rr=r*(.20+phase*.46);
        g.globalAlpha=fade*.8;drawEffectLight(i?'#ff9c4d':'#fff0b2',x+i*r*.27,y,rr,rr*.72);
        g.globalAlpha=fade*.64;g.strokeStyle=i?'#ff9848':'#fff0b2';g.lineWidth=1.5;
        g.beginPath();g.ellipse(x+i*r*.27,y,rr,rr*.48,0,0,Math.PI*2);g.stroke();
      }
      break;
    }
    case 'Fragmentation Bomb': {
      // Fragment cone radiates from a dark central casing in straight ballistic spokes.
      const reach=r*(.2+t*.95);
      g.globalAlpha=fade*.9;g.strokeStyle='#ffe1a5';g.lineWidth=1.6;
      for(let i=0;i<18;i++) {
        const a=i*Math.PI/9, end=reach*(.64+hash(x+i)*.36);
        g.beginPath();g.moveTo(x+Math.cos(a)*r*.08,y+Math.sin(a)*r*.08);
        g.lineTo(x+Math.cos(a)*end,y+Math.sin(a)*end*.62);g.stroke();
      }
      drawEffectLight('#ffb35a',x,y,r*.26,r*.22);
      break;
    }
    case 'Thunder Missile': {
      // Heavy missile wavefront and rising debris column.
      ring(.24+t*1.2,fade*.86,'#fff1c9',3,.34);
      ring(.08+t*.83,fade*.6,'#ff8a46',2,.65);
      if(t<.42) {g.globalAlpha=fade*.68;drawEffectLight('#ff8b45',x,y-r*.14,r*(.75+t*.4),r*(.62+t*.35));}
      break;
    }
    case 'Twin Siege Cannons': {
      // Paired shell impact signatures offset across the crater rim.
      for(let side of [-1,1]) {
        const px=x+side*r*.28, rr=r*(.22+t*.53);
        g.globalAlpha=fade*.74;drawEffectLight('#ffd18b',px,y,rr,rr*.55);
        g.globalAlpha=fade*.62;g.strokeStyle=side<0?'#fff0c9':'#ff9f59';g.lineWidth=2;
        g.beginPath();g.ellipse(px,y,rr,rr*.31,0,0,Math.PI*2);g.stroke();
      }
      break;
    }
    case 'Graviton Bomb': {
      // Inward-moving orbital rails converge on a dense, contracting core.
      const size=r*(1.05-t*.78);
      for(let i=0;i<3;i++) {
        const phase=(t*1.6+i*.27)%1, rr=size*(.52+phase*.46);
        ring(rr/r,fade*.7,['#c9a3ff','#7969d5','#f0dbff'][i],1.7,.56);
      }
      g.globalAlpha=fade*.86;drawEffectLight('#bda5ff',x,y,r*(.35*(1-t)+.1),r*(.5*(1-t)+.08));
      break;
    }
    case 'Precision Shell': {
      // Tight high-velocity penetration aperture and a short, straight shock line.
      g.globalAlpha=fade*.9;drawEffectLight('#fff0c5',x,y,r*.22,r*.62);
      g.strokeStyle='#fff8dc';g.lineWidth=2.4*(1-t)+.6;
      g.beginPath();g.moveTo(x-r*.16,y-r*(.32+t*.3));g.lineTo(x+r*.16,y+r*.28);g.stroke();
      ring(.12+t*.27,fade*.47,'#d7e9ff',1.2,.32);
      break;
    }
    case 'Cluster Barrage': {
      // Three payloads blossom at distinct sub-centres, carpet-bomb pattern.
      for(let i=0;i<3;i++) {
        const a=i*Math.PI*2/3-.5, px=x+Math.cos(a)*r*.35, py=y+Math.sin(a)*r*.20;
        const rr=r*(.20+t*.38);
        g.globalAlpha=fade*.76;drawEffectLight(i===1?'#fff0bd':'#ffb04f',px,py,rr,rr*.74);
        g.globalAlpha=fade*.65;g.strokeStyle=i===1?'#ffe4ad':'#ff883f';g.lineWidth=1.3;
        g.beginPath();g.ellipse(px,py,rr,rr*.48,0,0,Math.PI*2);g.stroke();
      }
      break;
    }
    case 'Titan Breaker': {
      // Armor-piercing lance flashes through the centre before a delayed radial split.
      const lance=age<10;
      g.globalAlpha=fade*.94;drawEffectLight('#fff2d0',x,y,r*(lance?.18:.60),r*(lance?.75:.32));
      g.strokeStyle=lance?'#fff':'#ffad59';g.lineWidth=lance?4:2;
      g.beginPath();g.moveTo(x,y-r*.8);g.lineTo(x,y+r*(lance?.17:.36));g.stroke();
      if(age>7) ring(.22+t*.71,fade*.74,'#ffd082',2,.46);
      break;
    }
    case 'Phase Bolt': {
      // Two displaced afterimages shear apart and collapse back through phase space.
      for(let i=-1;i<=1;i+=2) {
        const offset=i*Math.sin(t*Math.PI*4)*r*.17;
        g.globalAlpha=fade*(.66-Math.abs(offset)/(r*5));g.strokeStyle=i<0?'#b8faff':'#7a8bff';g.lineWidth=2;
        g.beginPath();g.ellipse(x+offset,y,r*(.26+t*.57),r*(.16+t*.38),i*.28,0,Math.PI*2);g.stroke();
      }
      drawEffectLight('#84efff',x,y,r*.35,r*.25);
      break;
    }
    case 'EMP Charge': {
      // Electromagnetic pulse expands as stacked orthogonal rings and radial ticks.
      for(let i=0;i<3;i++) ring(.18+t*(1.1-i*.18),fade*(.78-i*.16),i?'#54d8ff':'#dcfcff',i?1.4:2.2,.74-i*.13);
      g.globalAlpha=fade*.8;g.strokeStyle='#bceeff';g.lineWidth=1;
      for(let i=0;i<12;i++) {const a=i*Math.PI/6;g.beginPath();g.moveTo(x+Math.cos(a)*r*.58,y+Math.sin(a)*r*.31);g.lineTo(x+Math.cos(a)*r*.8,y+Math.sin(a)*r*.44);g.stroke();}
      break;
    }
    case 'Phantom Missile': {
      // Ghostly duplicated impact blooms collapse into a compact missile fireball.
      for(let i=0;i<3;i++) {
        const dx=Math.sin(age*.18+i*2.1)*r*.12, scale=.28+i*.19;
        g.globalAlpha=fade*(.46-i*.08);drawEffectLight('#9daeff',x+dx,y-i*2,r*scale,r*scale*.72);
        g.globalAlpha=fade*.44;g.strokeStyle='#c7d8ff';g.lineWidth=1;
        g.beginPath();g.ellipse(x+dx,y-i*2,r*scale,r*scale*.44,0,0,Math.PI*2);g.stroke();
      }
      break;
    }
    case 'Earthshaker': {
      // Twin ground-hugging seismic fronts, with vertical ejecta at the centre.
      ring(.22+t*1.15,fade*.72,'#ffd097',2.4,.18);
      ring(.04+t*.78,fade*.5,'#b98a67',1.4,.12);
      if(!reduced&&t<.7) for(let i=0;i<10;i++) {
        const a=i*Math.PI/5, reach=r*(.18+t*.55);
        g.globalAlpha=fade*.78;g.fillStyle=i%2?'#7b5a43':'#d8b388';
        g.fillRect(x+Math.cos(a)*reach-2,y-Math.abs(Math.sin(a))*r*.25-6,4,7);
      }
      break;
    }
    case 'Seismic Bomb': {
      // Angular fault lines split outward from a compact detonation point.
      g.globalAlpha=fade*.8;g.strokeStyle='#e5b99b';g.lineWidth=2;
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4, reach=r*(.2+t*.9), bend=(i%2?1:-1)*r*.11;
        g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*reach*.5+bend,y+Math.sin(a)*reach*.18);
        g.lineTo(x+Math.cos(a)*reach,y+Math.sin(a)*reach*.34);g.stroke();
      }
      ring(.16+t*.88,fade*.5,'#b9a18b',1.3,.22);
      break;
    }
    case 'Apocalypse Cannon': {
      // Superheavy layered detonation: hot center, triple pressure rings, debris pillars.
      if(t<.55) {g.globalAlpha=fade*.96;drawEffectLight('#ff754c',x,y,r*(.82+t*.42),r*(.68+t*.36));}
      ring(.17+t*1.26,fade*.8,'#fff1c7',3,.48);
      ring(.12+t*.96,fade*.64,'#ffbd74',2.4,.28);
      ring(.08+t*.65,fade*.5,'#ff744d',1.7,.66);
      if(!reduced&&t<.48) for(let i=0;i<16;i++) {
        const a=i*2.399+age*.014, reach=r*(.4+t*.92);
        g.globalAlpha=fade*.85;g.fillStyle=i%4?'#d88e61':'#fff0ba';
        g.fillRect(x+Math.cos(a)*reach-2,y+Math.sin(a)*reach*.45-4,4,8);
      }
      break;
    }
    default: g.restore();return false;
  }
  g.restore();
  return true;
}

function drawAmmo(s) {
  if (s.w === missileSwarm.category) return drawSwarmMissile(s);
  const {profile, member} = shotVisuals.get(s);
  const weaponName = profile.name;
  if (s.mechanic) {
    g.save();
    g.translate(s.x, s.burrowTicks ? ground(s.x) - 2 : s.y);
    g.rotate(s.burrowTicks ? 0 : Math.atan2(s.vy, s.vx));
    g.fillStyle = '#15212b';
    g.strokeStyle = profile.color;
    drawArsenalOutline(s.mechanic);
    if(s.mechanic==='burrow'&&s.burrowTicks) {
      g.rotate(0);g.globalAlpha=.68;g.strokeStyle='#d4ad79';g.lineWidth=2;
      g.beginPath();g.moveTo(-24,5);g.quadraticCurveTo(-13,-2,-3,4);g.stroke();
      g.fillStyle='#b3926e';
      for(let i=0;i<4;i++) g.fillRect(-18+i*5,-5-(i%2)*3,2,2);
    } else if(s.mechanic==='penetrator') {
      g.globalAlpha=.48;g.strokeStyle='#ffe2b3';g.lineWidth=1.4;
      g.beginPath();g.moveTo(-32,-4);g.lineTo(-12,-4);g.moveTo(-28,4);g.lineTo(-10,4);g.stroke();
    } else if(s.mechanic==='flak') {
      g.globalAlpha=.65;g.strokeStyle='#ffe2b3';g.lineWidth=1;
      for(let i=-1;i<=1;i++) {g.beginPath();g.moveTo(i*3,4);g.lineTo(i*7+3,17);g.stroke();}
    } else if(s.mechanic==='arc') {
      g.globalAlpha=.8;g.strokeStyle='#bdffff';g.lineWidth=1.2;
      g.beginPath();g.moveTo(-15,0);g.lineTo(-8,-5);g.lineTo(-2,1);g.lineTo(5,-6);g.lineTo(12,0);g.stroke();
    } else if(s.mechanic==='gravity') {
      g.globalAlpha=.75;g.strokeStyle='#e7dcff';g.lineWidth=1;
      g.beginPath();g.ellipse(0,0,17,7,s.age*.03,0,Math.PI*2);g.stroke();
      g.beginPath();g.ellipse(0,0,8,15,-s.age*.03,0,Math.PI*2);g.stroke();
    }
    g.restore();
    return;
  }
  const {age} = s;
  const {color, style, slug} = profile;
  const cluster = s.w === 2;
  const split = cluster ? Math.max(0, Math.min(1, (age - 3) / 7)) : 1;
  if (cluster && member !== 1 && !split) return;
  const length = style === 'energy' ? 36 : style === 'rocket' ? 32 : style === 'siege' ? 25 : 18;
  g.save();
  g.translate(s.x, s.y);
  g.rotate(Math.atan2(s.vy, s.vx));
  if (s.visualScale) g.scale(s.visualScale,s.visualScale);
  g.strokeStyle = color;
  g.shadowColor = style === 'energy' ? color : '#06121e';
  g.shadowBlur = style === 'energy' ? 9 : 5;
  const alpha = cluster && member !== 1 ? split : 1;
  if (style === 'energy') {
    g.globalAlpha = .65 * alpha;
    g.beginPath();
    g.moveTo(0, 0);
    for (let i = 1; i <= 6; i++) g.lineTo(-length * i / 6, Math.sin(i * 2 + age) * 3);
    g.stroke();
  } else {
    for (let i = 1; i <= (style === 'rocket' ? 6 : 4); i++) {
      const offset = length * i / 6;
      g.fillStyle = style === 'rocket' && i < 4 ? color : '#aab4be';
      g.globalAlpha = alpha * (.42 / i);
      g.beginPath();
      g.arc(-offset, Math.sin(age * .6 + i) * i * .5, 2 + i * .45, 0, Math.PI * 2);
      g.fill();
    }
  }
  if (cluster) {
    if (member === 1) paintOrdnance(slug, 28, 1 - split);
    paintOrdnance(slug === 'hydra-rockets' ? 'hydra-submunition' : 'cluster-submunition', 16, split);
    if (member === 1 && split > 0 && split < 1) {
      g.globalAlpha = .8 * (1 - split);
      g.beginPath();
      g.arc(0, 0, 3 + 13 * split, 0, Math.PI * 2);
      g.stroke();
    }
  } else {
    paintOrdnance(slug, style === 'siege' ? 29 : style === 'shell' ? 20 : 25, 1);
  }
  drawWeaponProjectileSignature(weaponName,s,profile,length);
  g.restore();
}

function drawWeaponProjectileSignature(name, shot, profile, length) {
  const age = shot.age;
  if (name === 'Pulse Rifle') {
    g.save();
    g.globalCompositeOperation = 'screen';
    g.strokeStyle = '#8ceeff';
    g.lineWidth = 2.2;
    g.beginPath();g.moveTo(-length*1.25,0);g.lineTo(-length*.25,0);g.stroke();
    g.globalAlpha = .68;
    for (let i=0;i<3;i++) { g.beginPath();g.ellipse(-length*.38,0,4+i*2,2+i*1.5,0,0,Math.PI*2);g.stroke(); }
    g.restore();
  } else if (name === 'Nova Grenade') {
    const pulse = 1 + Math.sin(age*.72)*.12;
    g.save();g.globalCompositeOperation = 'screen';g.strokeStyle = '#ffd58a';g.fillStyle = '#ff9b42';g.lineWidth = 1.4;
    g.beginPath();g.arc(0,0,7*pulse,0,Math.PI*2);g.fill();
    g.beginPath();g.arc(0,0,11*pulse,0,Math.PI*2);g.stroke();g.restore();
  } else if (name === 'Ion Lance') {
    g.save();g.globalCompositeOperation = 'screen';g.strokeStyle = '#f1d4ff';g.lineWidth = 4;
    g.beginPath();g.moveTo(-length*1.3,0);g.lineTo(7,0);g.stroke();
    g.strokeStyle = profile.color;g.lineWidth = 1.4;g.beginPath();g.moveTo(-length,0);g.lineTo(9,0);g.stroke();g.restore();
  } else if (name === 'Inferno Shell' || name === 'Hydra Rockets' || name === 'Thunder Missile' || name === 'Phantom Missile') {
    // Hot exhaust is a turbulent, tapering combustion trail; Phantom adds a
    // delayed afterimage, while the other rockets carry a brighter ignition core.
    g.save();g.globalCompositeOperation='screen';
    const phantom=name==='Phantom Missile';
    for(let i=0;i<(phantom?3:4);i++) {
      const pulse=phantom?((age+i*3)%9)/9:.4+.6*Math.sin(age*.6+i*.8);
      g.globalAlpha=(phantom?.23:.55)*(1-i*.19)*pulse;
      g.fillStyle=phantom?'#96b9ff':i%2?'#ff6a32':'#ffd17b';
      g.beginPath();g.ellipse(-length*(.45+i*.28),0,2+i*.6,1.4+i*.4,0,0,Math.PI*2);g.fill();
    }
    g.restore();
  } else if (name === 'Fragmentation Bomb' || name === 'Seismic Bomb' || name === 'Earthshaker') {
    // Rotating artillery casings show their separate fin geometry in flight.
    g.save();g.rotate(age*.18);g.strokeStyle=name==='Fragmentation Bomb'?'#ffe0a2':'#d9c4a5';g.lineWidth=1;
    for(let i=0;i<4;i++) {g.rotate(Math.PI/2);g.beginPath();g.moveTo(-3,-7);g.lineTo(0,-11);g.lineTo(3,-7);g.stroke();}
    if(name==='Seismic Bomb') {g.strokeStyle='#ffb196';g.beginPath();g.arc(0,0,13+Math.sin(age*.35)*2,0,Math.PI*2);g.stroke();}
    g.restore();
  } else if (name === 'Graviton Bomb' || name === 'Gravity Implosion') {
    g.save();g.strokeStyle='#d8c7ff';g.lineWidth=1.2;g.globalAlpha=.72;
    g.beginPath();g.ellipse(0,0,14,5,age*.06,0,Math.PI*2);g.stroke();
    g.beginPath();g.ellipse(0,0,9,13,-age*.04,0,Math.PI*2);g.stroke();g.restore();
  } else if (name === 'Precision Shell' || name === 'Titan Breaker' || name === 'Bunker Buster') {
    g.save();g.globalCompositeOperation='screen';
    g.strokeStyle=name==='Precision Shell'?'#fff5cd':'#ffca83';
    g.lineWidth=name==='Precision Shell'?1.2:2;
    g.beginPath();g.moveTo(-length*1.5,0);g.lineTo(-5,0);g.stroke();
    g.beginPath();g.moveTo(-5,-2);g.lineTo(2,0);g.lineTo(-5,2);g.stroke();g.restore();
  } else if (name === 'Twin Siege Cannons' || name === 'Cluster Barrage') {
    g.save();g.globalCompositeOperation='screen';g.strokeStyle=name==='Cluster Barrage'?'#ffd87f':'#d7c1ff';
    g.lineWidth=1.3;g.globalAlpha=.72;
    for(let side of [-1,1]) {g.beginPath();g.moveTo(-length,side*2.3);g.lineTo(1,side*1.2);g.stroke();}
    if(name==='Cluster Barrage') {g.beginPath();g.arc(1,0,5+Math.sin(age*.3)*1.4,0,Math.PI*2);g.stroke();}
    g.restore();
  } else if (name === 'Phase Bolt') {
    g.save();g.globalCompositeOperation='screen';g.strokeStyle='#b4f5ff';g.lineWidth=1.4;
    for(let i=0;i<3;i++){g.globalAlpha=.25+i*.2;g.beginPath();g.moveTo(-length*(1-i*.17),Math.sin(age*.5+i)*3);g.lineTo(1,0);g.stroke();}
    g.restore();
  } else if (name === 'EMP Charge') {
    g.save();g.globalCompositeOperation='screen';g.strokeStyle='#c5ffff';g.lineWidth=1.1;g.globalAlpha=.72;
    g.beginPath();g.arc(0,0,8+Math.sin(age*.35)*1.5,0,Math.PI*2);g.stroke();
    g.beginPath();g.moveTo(-12,0);g.lineTo(10,0);g.stroke();g.restore();
  } else if (name === 'Apocalypse Cannon') {
    g.save();g.globalCompositeOperation='screen';g.strokeStyle='#fff0c2';g.lineWidth=2.2;g.globalAlpha=.8;
    g.beginPath();g.ellipse(0,0,18,7,0,0,Math.PI*2);g.stroke();
    g.strokeStyle='#ff794f';g.lineWidth=1;g.beginPath();g.moveTo(-length*1.2,0);g.lineTo(5,0);g.stroke();g.restore();
  }
}

function drawWeaponDischarge(visual) {
  const {muzzle, profile, age} = visual;
  const heavy = profile.style === 'siege' || profile.style === 'blast';
  const energy = profile.style === 'energy';
  const fade = 1 - age / 16;
  g.save();
  g.translate(muzzle.x, muzzle.y);
  g.rotate(Math.atan2(muzzle.dy, muzzle.dx));
  if (visual.unit?.vehicleId) g.scale(groundVehicleScale, groundVehicleScale);
  g.globalAlpha = fade;
  g.strokeStyle = profile.color;
  g.fillStyle = profile.color;
  if (profile.name === 'Pulse Rifle') {
    const length = 28*(1-fade)+4;
    g.globalCompositeOperation = 'screen';g.lineWidth = 5*fade;
    g.beginPath();g.moveTo(-5,0);g.lineTo(length,0);g.stroke();
    g.lineWidth = 1.3;g.strokeStyle = '#e7fcff';
    g.beginPath();g.moveTo(-2,0);g.lineTo(length*.82,0);g.stroke();g.restore();return;
  }
  if (profile.name === 'Nova Grenade') {
    const radius = (7+age*2.3)*fade;
    g.globalCompositeOperation = 'screen';g.lineWidth = 2*fade;
    for(let i=0;i<3;i++){g.beginPath();g.ellipse(radius*.25,0,radius*(.45+i*.22),radius*(.20+i*.1),0,0,Math.PI*2);g.stroke();}
    g.restore();return;
  }
  if (profile.name === 'Ion Lance') {
    g.globalCompositeOperation = 'screen';g.lineWidth = 11*fade;
    g.beginPath();g.moveTo(0,0);g.lineTo(36*fade,0);g.stroke();
    g.strokeStyle = '#fff';g.lineWidth = 2*fade;
    g.beginPath();g.moveTo(0,0);g.lineTo(30*fade,0);g.stroke();g.restore();return;
  }
  if (visual.mechanic) {
    g.scale(1 + fade, .65 + fade);
    drawArsenalOutline(visual.mechanic);
    g.restore();
    return;
  }
  if (drawWeaponLaunchSignature(visual)) { g.restore(); return; }
  if (age < 7) {
    const reach = (heavy ? 27 : 15) * (1 + profile.tone / 48) * (1 - age / 8);
    const flash = g.createRadialGradient(0,0,0,0,0,reach);
    flash.addColorStop(0,'#fffdeb');
    flash.addColorStop(.28,profile.color);
    flash.addColorStop(1,'#ffffff00');
    g.fillStyle = flash;
    g.beginPath();
    g.ellipse(reach*.20,0,reach*.82,reach*(heavy?.45:.26),0,0,Math.PI*2);
    g.fill();
    if (energy) {
      g.beginPath();
      g.ellipse(0, 0, 3 + age, 5 + age, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  if (!energy) {
    g.fillStyle = '#b2b9bd';
    for (let i = 1; i <= 3; i++) {
      g.globalAlpha = fade * .20 / i;
      g.beginPath();
      g.arc(age * i * .7, Math.sin(age + i) * (2 + i), 2 + age * .4, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function drawWeaponLaunchSignature(visual) {
  const {profile,age}=visual, name=profile.name, fade=1-age/16;
  const line=(x1,y1,x2,y2,color=profile.color,width=2)=>{
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
  };
  g.globalCompositeOperation='screen';
  switch(name) {
    case 'Inferno Shell':
      g.globalAlpha=fade*.8;g.fillStyle='#ff7834';
      g.beginPath();g.moveTo(0,-3);g.lineTo(14+age*1.2,-7-age*.5);g.lineTo(9+age*.7,0);g.lineTo(14+age*1.2,7+age*.5);g.lineTo(0,3);g.closePath();g.fill();
      line(0,0,12+age,0,'#fff0b6',1.4);return true;
    case 'Hydra Rockets':
      g.globalAlpha=fade*.8;for(let i=-1;i<=1;i++)line(-3,i*3,17+age*1.2,i*5,'#ffd39b',2.5-i*.3);return true;
    case 'Fragmentation Bomb':
      g.globalAlpha=fade*.72;for(let i=0;i<6;i++){const a=i*Math.PI/3;line(0,0,9*Math.cos(a),9*Math.sin(a),'#ffe1aa',1.4);}return true;
    case 'Thunder Missile':
      g.globalAlpha=fade*.75;g.strokeStyle='#fff0ca';g.lineWidth=2;g.beginPath();g.ellipse(3,0,7+age*.6,4+age*.25,0,0,Math.PI*2);g.stroke();return true;
    case 'Twin Siege Cannons':
      g.globalAlpha=fade*.78;for(let side of [-1,1]){line(0,side*3,18+age,side*4,'#ffe0ac',3);line(2,side*2,14+age*.7,side*3,'#fff5d5',1);}return true;
    case 'Graviton Bomb':
      g.globalAlpha=fade*.72;g.strokeStyle='#d8c5ff';g.lineWidth=1.6;g.beginPath();g.ellipse(2,0,9+age*.35,4+age*.16,age*.08,0,Math.PI*2);g.stroke();return true;
    case 'Precision Shell':
      g.globalAlpha=fade*.88;line(0,0,23+age,0,'#fff4d6',2.2);line(0,-1,16+age*.6,-1,'#ffce7b',1);return true;
    case 'Cluster Barrage':
      g.globalAlpha=fade*.66;for(let i=0;i<3;i++){const a=i*Math.PI*2/3+age*.06;g.beginPath();g.arc(4,0,6+i*2,a,a+1.4);g.strokeStyle='#ffe191';g.lineWidth=1.6;g.stroke();}return true;
    case 'Titan Breaker':
      g.globalAlpha=fade*.9;line(-1,0,27+age*1.3,0,'#fff4ce',3);line(6,-2,22+age,0,'#ff9e59',1.3);return true;
    case 'Phase Bolt':
      g.globalAlpha=fade*.78;for(let i=0;i<3;i++)line(-5-i*3,Math.sin(age*.7+i)*4,13,0,i===1?'#efffff':'#9acbff',1.5);return true;
    case 'EMP Charge':
      g.globalAlpha=fade*.75;for(let i=0;i<2;i++){g.beginPath();g.arc(1,0,5+i*4+age*.5,0,Math.PI*2);g.strokeStyle=i?'#53d9ee':'#edffff';g.lineWidth=1.3;g.stroke();}return true;
    case 'Phantom Missile':
      g.globalAlpha=fade*.44;for(let i=0;i<3;i++){g.beginPath();g.ellipse(-i*4,0,12,4,-.08*i,0,Math.PI*2);g.strokeStyle='#b7d1ff';g.lineWidth=1.2;g.stroke();}return true;
    case 'Earthshaker':
      g.globalAlpha=fade*.78;g.strokeStyle='#ffe0bb';g.lineWidth=2;g.beginPath();g.ellipse(1,3,7+age*.7,2+age*.25,0,Math.PI,Math.PI*2);g.stroke();return true;
    case 'Seismic Bomb':
      g.globalAlpha=fade*.72;line(0,-2,9+age*.3,0,'#ffe0c5',1.5);line(0,2,8+age*.3,0,'#ff9d86',1.4);return true;
    case 'Apocalypse Cannon':
      g.globalAlpha=fade*.82;for(let i=0;i<8;i++){const a=i*Math.PI/4;line(0,0,Math.cos(a)*(14+age),Math.sin(a)*(7+age*.45),i%2?'#ff9a70':'#fff1bd',1.6);}return true;
    default:return false;
  }
}

const previewLoads=new WeakSet();

function preview() {
  const canvas = $('preview');
  const originalContext = g, originalTerrain = terrain;
  g = canvas.getContext('2d');
  terrain = Array(W).fill(100);
  try {
    g.clearRect(0,0,canvas.width,canvas.height);
    g.save();
    g.translate(canvas.width/2,canvas.height*.66);
    g.scale(1.23,1.23);
    g.translate(-100,-100);
    const t = +$('chassis').value;
    const body=battleChassisAssets(t)[0];
    if(!body.image.complete&&!previewLoads.has(body)){
      previewLoads.add(body);
      body.ready.then(()=>{if(+$('chassis').value===t&&!$('commandChassis').hidden)preview();}).catch(()=>{});
    }
    if(t===4){
      const [body,weapon]=chassisPreviewAssets(t);
      g.restore();
      if(body.image.naturalWidth&&weapon.image.naturalWidth)
        drawBriefingChassis(canvas,t,body.image,weapon.image,25);
      else if(!previewLoads.has(weapon)){
        previewLoads.add(weapon);
        Promise.all([body.ready,weapon.ready]).then(()=>{
          if(+$('chassis').value===t&&!$('commandChassis').hidden)preview();
        }).catch(()=>{});
      }
    }else{
      mech({x:100,t,hp:types[t][1],angle:25},0);
      g.restore();
    }
    $('previewInfo').textContent = arsenal({t}).map(w=>w[0]+' · '+w[1]+' DMG').join(' / ')+' | '+types[t][0]+' / '+chassisMaxHealth(t,menuCombatProfile())+' ARMOUR · '+([2,3,5].includes(t)?'Turret':'Handheld rifle');
  } finally {
    g = originalContext;
    terrain = originalTerrain;
  }
}

function applyCombatShake() {
  if (!combatShake || windMotionReduced()) return;
  const age = mechVisualTick - combatShake.start;
  if (age < 0 || age >= 24) return;
  const amplitude = combatShake.strength * (1 - age / 24);
  g.translate(Math.sin(age * 1.8) * amplitude,Math.cos(age * 2.1) * amplitude * .55);
}

function drawOrbital() {
  const beam = orbitalBeam;
  if (!beam && !orbitalAim) return;
  const x = beam?.x ?? orbitalAim.x;
  const y = beam?.y ?? ground(x);
  const age = beam?.age ?? 0;
  const reduced = windMotionReduced();
  const phase = reduced ? 0 : mechVisualTick;
  g.save();
  if (!beam || age < orbital.authorization) {
    const color = orbitalAim?.color ?? '#a5f3ff';
    const locked = !!beam || !!orbitalAim?.acquired;
    const inner = 16;
    const outer = 29;
    g.beginPath();
    g.ellipse(x,y,orbital.radius,15,0,0,Math.PI * 2);
    for (const side of [-1,1]) {
      g.moveTo(x + side * inner,y);g.lineTo(x + side * outer,y);
      g.moveTo(x,y + side * inner);g.lineTo(x,y + side * outer);
      const edge = clamp(x + side * orbital.radius,0,W - 1);
      const groundY = ground(edge);
      g.moveTo(edge,groundY - 16);g.lineTo(edge,groundY);
      g.lineTo(edge - side * 9,groundY);
    }
    for (const side of [-1,1]) for (const vertical of [-1,1]) {
      g.moveTo(x + side * 8,y + vertical * 14);
      g.lineTo(x + side * 14,y + vertical * 14);
      g.lineTo(x + side * 14,y + vertical * 8);
    }
    g.lineWidth = 5;
    g.strokeStyle = '#06101a';
    g.stroke();
    g.lineWidth = locked ? 2.5 : 1.7;
    g.strokeStyle = color;
    g.stroke();
    g.fillStyle = color;
    g.fillRect(x-2,y-2,4,4);
  }
  if (beam && age >= orbital.authorization && age < 189) drawOrbitalColumn(x,y,age,phase,reduced);
  if (beam && age >= orbital.impactVisual) drawOrbitalImpact(x,y,age-orbital.impactVisual,reduced);
  g.restore();
}

let cachedOrbitalSpectrum;
function orbitalSpectrum() {
  if (cachedOrbitalSpectrum) return cachedOrbitalSpectrum;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 2;
  const ctx = canvas.getContext('2d');
  const spectrum = ctx.createLinearGradient(0,0,128,0);
  spectrum.addColorStop(0,'#256cff00');
  spectrum.addColorStop(.18,'#347dff57');
  spectrum.addColorStop(.37,'#48adfbbb');
  spectrum.addColorStop(.46,'#a0f3fffa');
  spectrum.addColorStop(.483,'#ffffff');
  spectrum.addColorStop(.517,'#ffffff');
  spectrum.addColorStop(.54,'#a0f3fffa');
  spectrum.addColorStop(.63,'#48adfbbb');
  spectrum.addColorStop(.82,'#347dff57');
  spectrum.addColorStop(1,'#256cff00');
  ctx.fillStyle = spectrum;
  ctx.fillRect(0,0,128,2);
  return cachedOrbitalSpectrum = canvas;
}

function drawOrbitalColumn(x,y,age,phase,reduced) {
  const impact = age - orbital.impactVisual;
  const fade = impact < 0 ? Math.min(.74,(age-orbital.authorization+3)/16) : (189-age)/81;
  const peak = impact < 0 ? .62 : 1;
  const width = (24 + Math.sin(phase*.21)*4) * peak * orbital.radius/76;
  const left=Math.max(0,x-orbital.radius),right=Math.min(W-1,x+orbital.radius);
  g.save();
  g.beginPath();
  g.moveTo(left,0);
  g.lineTo(right,0);
  g.lineTo(right,ground(right)+4);
  for(let column=Math.floor(right);column>left;column-=3)g.lineTo(column,ground(column)+4);
  g.lineTo(left,ground(left)+4);
  g.closePath();
  g.clip();
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = fade * (reduced ? .68 : .94);
  g.drawImage(orbitalSpectrum(),x-orbital.radius,0,orbital.radius*2,H);
  g.translate(x,0);
  g.scale(width,1);
  g.save();
  g.beginPath();
  g.moveTo(-.72,0);g.bezierCurveTo(-.91,y*.35,-.61,y*.73,-1,y);
  g.lineTo(1,y);g.bezierCurveTo(.55,y*.68,.96,y*.28,.71,0);
  g.closePath();
  g.clip();
  g.drawImage(orbitalSpectrum(),-1.16,0,2.32,y+2);
  g.restore();
  if (!reduced) {
    g.lineWidth = .045;
    for (let line=0;line<6;line++) {
      const offset = (line-2.5)*.36;
      g.globalAlpha = fade * (.26 + .16*Math.sin(phase*.15+line));
      g.strokeStyle = line%2 ? '#adf4ff' : '#629dff';
      g.beginPath();
      g.moveTo(offset,0);
      for(let i=1;i<=16;i++){
        const curl = Math.sin(i*2.4+line+phase*.22)*(.10+i*.023);
        g.lineTo(offset+curl,y*i/16);
      }
      g.stroke();
    }
  }
  g.restore();
}

function drawOrbitalImpact(x,y,age,reduced) {
  const cooling = Math.max(0,1-age/132);
  const burst = Math.max(0,1-age/58);
  const groundY = ground(x);
  const air = hasAtmosphericWind(biome);
  g.save();
  g.globalCompositeOperation = 'screen';
  if (burst > 0) {
    const radius = 144 + Math.min(30,age)*2;
    g.globalAlpha = burst * (reduced ? .50 : .88);
    drawEffectLight('#65dfff',x,y-10,radius,radius*.64);
  }
  // Cached hot fissures follow the existing collision heightfield while cooling.
  for(let i=0;i<8;i++){
    const px = x+(hash(i+444)-.5)*98;
    if (px < 0 || px >= W) continue;
    const spread = 3+hash(i+518)*10;
    g.globalAlpha = cooling * (.45+hash(i+211)*.4);
    drawEffectLight(age<31 ? '#65dfff' : '#ff9e45',px,ground(px)-1,spread,spread*.62);
  }
  g.globalCompositeOperation = 'source-over';
  if (burst > 0) {
    for(let i=0;i<(air && !reduced ? 3 : 1);i++){
      const life = Math.max(0,age-i*5);
      const radius = 39+i*13+Math.min(34,life)*1.6;
      g.globalAlpha = burst * (reduced ? .65 : .93) * (1-i*.16);
      const offset = (i===0 ? 0 : i===1 ? -1 : 1) * radius*.43;
      drawEffectLight(i===0?'#65dfff':'#ff9e45',x+offset,y-life*.51,radius,radius*.73);
    }
    if (!reduced) for(let i=0;i<2;i++){
      g.globalAlpha = burst * (.65-i*.25);
      g.strokeStyle = i===0 ? '#c0f2ff' : '#ffc785';
      g.lineWidth = 1.4+i;
      g.beginPath();g.ellipse(x,y,21+age*(3.5-i*.65),7+age*(.62-i*.11),0,0,Math.PI*2);g.stroke();
    }
  }
  if (!reduced) {
    if (air) {
      for(let i=0;i<3;i++){
        const r = 60 + age*.52;
        g.globalAlpha = Math.min(.78,age/27)*cooling;
        g.drawImage(cinematicSmokeTexture(i),x+r*(i-1)*.45+wind*age*10,y-r-age*(.42+i*.18),r,r);
      }
    }
    for(let i=0;i<20;i++){
      const drift=(hash(i+63)-.5)*3.7;
      const rise=.8+hash(i+87)*3.5;
      const px = x+drift*age, py = y-rise*age+age**2*.023;
      if (py >= ground(clamp(px,0,W-1))) continue;
      g.strokeStyle=i%3 ? '#ffba64' : '#defaff';
      g.globalAlpha=cooling*(.47+hash(i+173)*.48);
      g.lineWidth=1+hash(i+221)*1.3;
      g.beginPath();g.moveTo(px,py);g.lineTo(px-drift*2,py+(rise-age*.046)*2);g.stroke();
    }
    g.globalAlpha = Math.max(0,1-age/72) * .75;
    if (age<72) drawFoundationArc(x,groundY-8,age,'#90dfff');
  }
  g.restore();
}

