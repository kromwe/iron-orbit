'use strict';

const damagedSprites = new Map();
let mechVisualTick = 0;
let mechHitEffects = [];
let mechReactions = new WeakMap();
let tacticalReadouts = new WeakMap();

function resetMechVisuals() {
  resetMechWeaponPoses();
  if(typeof resetJackalVisuals==='function')resetJackalVisuals();
  if(typeof resetStalkerVisuals==='function')resetStalkerVisuals();
  if(typeof quadSupportMotion!=='undefined')quadSupportMotion=new WeakMap();
  mechVisualTick = 0;
  mechHitEffects = [];
  mechReactions = new WeakMap();
  tacticalReadouts = new WeakMap();
  if(typeof tacticalLabelSettling!=='undefined')tacticalLabelSettling=new WeakMap();
}

function tickMechVisuals() {
  mechVisualTick++;
  if(typeof tickQuadrupedSupport==='function')tickQuadrupedSupport();
  if (mechHitEffects.length) {
    mechHitEffects = mechHitEffects.filter(effect => mechVisualTick - effect.start < effect.duration);
  }
}

function damageLevel(unit) {
  if (unit.hp <= 0) return 5;
  const ratio = unit.hp / unit.max;
  if (ratio <= damageHealthThresholds[0]) return 4;
  if (ratio <= damageHealthThresholds[1]) return 3;
  if (ratio <= damageHealthThresholds[2]) return 2;
  return ratio < 1 ? 1 : 0;
}

function battleSprite(type, level, image) {
  if (!level) return image;
  const key = type * 6 + level;
  if (damagedSprites.has(key)) return damagedSprites.get(key);

  const canvas = document.createElement('canvas');
  canvas.height = 208;
  canvas.width = Math.round(canvas.height * image.naturalWidth / image.naturalHeight);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / 100, canvas.height / 100);
  ctx.drawImage(image, 0, 0, 100, 100);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = `rgba(24, 19, 20, ${[0, .04, .13, .28, .44, .65][level]})`;
  ctx.fillRect(0, 0, 100, 100);

  for (let i = 0; i < level + 1; i++) {
    const seed = type * 31 + i * 7;
    const origins = chassisArt[type].wear;
    const [originX, originY] = origins[i % origins.length];
    const x = originX * 100 + (hash(seed + 1) - .5) * 23;
    const y = originY * 100 + (hash(seed + 2) - .5) * 28;
    const radius = 11 + level * 2 + hash(seed + 3) * 7;
    const scorch = ctx.createRadialGradient(x, y, 1, x, y, radius);
    scorch.addColorStop(0, '#151219df');
    scorch.addColorStop(.55, '#30201c9c');
    scorch.addColorStop(1, '#22121700');
    ctx.fillStyle = scorch;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

    ctx.lineWidth = 1.3;
    ctx.strokeStyle = '#101018d9';
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 4);
    ctx.lineTo(x + 2, y + 1);
    ctx.lineTo(x + 9, y + 8);
    ctx.stroke();
    ctx.lineWidth = .65;
    ctx.strokeStyle = '#f6ad7280';
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 3);
    ctx.lineTo(x + 8, y + 8);
    ctx.stroke();
  }

  damagedSprites.set(key, canvas);
  return canvas;
}

// Cached, soft-edged procedural textures; no gameplay RNG or wall-clock time.
const wearTextures = new Map();
function wearTexture(kind, variant) {
  const key = kind + variant;
  if (wearTextures.has(key)) return wearTextures.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 9; i++) {
    const seed = variant * 101 + i * 13;
    const fire = kind === 'fire';
    const y = fire ? 54 - i * 5 : 18 + hash(seed + 2) * 28;
    const x = fire ? 32 + Math.sin(i * .7 + variant) * i : 22 + hash(seed + 1) * 20;
    const r = fire ? 9 - i * .68 : 9 + hash(seed + 3) * 12;
    const p = ctx.createRadialGradient(x,y,0,x,y,r);
    if (kind === 'fire') {
      p.addColorStop(0,'rgba(255,250,174,.85)');
      p.addColorStop(.28,'rgba(255,185,48,.7)');
      p.addColorStop(.65,'rgba(239,72,12,.35)');
      p.addColorStop(1,'rgba(180,35,0,0)');
    } else {
      const shade = kind === 'light' ? 145 : 46;
      p.addColorStop(0,'rgba('+shade+','+shade+','+(shade+5)+',.42)');
      p.addColorStop(.55,'rgba('+shade+','+shade+','+(shade+5)+',.22)');
      p.addColorStop(1,'rgba('+shade+','+shade+','+(shade+5)+',0)');
    }
    ctx.fillStyle=p;
    ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  wearTextures.set(key,c);
  return c;
}

// Analytic particle ages are bounded by fixed counts, reconstructed from HP
// after loading, and frozen by the existing paused simulation clock.
function drawMechWear(unit, level, x, y, facing, width, height, left, top) {
  const art = chassisArt[unit.t];
  const [originX, originY] = level === 5 ? art.wreckOrigin : art.wear[0];
  drawWearPlume(unit, level, x + facing * (left + width * originX), y + top + height * originY, art.intensity);
  if (level === 4) {
    const [secondX, secondY] = art.wear[1];
    drawWearPlume(unit, 3, x + facing * (left + width * secondX), y + top + height * secondY, art.intensity * .65);
  }
}

function drawWearPlume(unit, level, sx, sy, intensity) {
  const wreck = level === 5;
  if (!hasAtmosphericWind(biome)) {
    drawVacuumWear(unit,level,sx,sy,intensity);
    return;
  }
  const phase = mechVisualTick + unit.t * 37 + sx * 1.73;
  const windLimit = projectileTuning.maxWindSteps * projectileTuning.windStep;
  const drift = clamp(wind / windLimit, -1, 1);
  g.save();
  const smokeCount = [0,0,3,4,5,6][level];
  for (let i=0;i<smokeCount;i++) {
    const life=110+i%3*19;
    const age=((phase+i*life/smokeCount)%life+life)%life/life;
    const seed=unit.t*97+i*11+sx;
    const size=(17+age*(level>=4?54:33))*intensity;
    const px=sx+drift*age*age*56+Math.sin(age*5+seed)*age*9;
    const py=sy-age*(wreck?83:68);
    g.globalAlpha=Math.sin(Math.PI*age)*(level===2?.34:.65);
    g.save();
    g.translate(px,py);
    g.rotate(age*(hash(seed)-.5)*2);
    g.drawImage(cinematicSmokeTexture(i%4),-size*.56,-size/2,size*1.12,size);
    g.restore();
  }
  const burning=level>=4 || (level===3 && Math.sin(phase*.045)>.1);
  if(burning) {
    const count=level===3?2:level===4?3:4;
    for(let i=0;i<count;i++){
      const life=24+i%3*7;
      const age=((phase+i*life/count)%life+life)%life/life;
      const w=(13+hash(i+unit.t)*8)*(1-age*.45)*intensity;
      const flicker = 1 + .14*Math.sin(phase*.36+i*2.4) + .08*Math.sin(phase*.19+i);
      const h=w*(1.7+age*.62)*flicker;
      const px=sx+(hash(i*17+unit.t)-.5)*19*intensity+drift*age*12+Math.sin(phase*.23+i)*2;
      const py=sy-age*(wreck?35:26);
      g.globalAlpha=Math.sin(Math.PI*age)*.9;
      g.drawImage(wearTexture('fire',i%4),px-w/2,py-h*.89,w,h);
    }
    for(let i=0;i<count;i++){
      const age=((phase+i*13)%78+78)%78/78;
      g.globalAlpha=(1-age)*.85;
      g.fillStyle=i%2?'#ffbc55':'#fff0a3';
      g.fillRect(sx+(hash(i+17)-.5)*22+drift*age*34,sy-age*65,1.5,2);
    }
  }
  if(!wreck && phase%(level>=4?29:68)<6){
    g.globalAlpha=.85;
    g.strokeStyle='#c7f3ff';
    g.lineWidth=1.2;
    for(let i=0;i<3;i++){
      const a=hash(Math.floor(phase/6)+i*13)*Math.PI*2;
      g.beginPath();g.moveTo(sx,sy);
      g.lineTo(sx+Math.cos(a)*6,sy+Math.sin(a)*6);
      g.lineTo(sx+Math.cos(a+.3)*13,sy+Math.sin(a+.3)*13);g.stroke();
    }
  }
  g.restore();
}

function drawVacuumWear(unit,level,x,y,intensity) {
  const phase = (mechVisualTick + unit.t*27 + Math.floor(x)) % (level>=4 ? 55 : 84);
  if (phase >= 16) return;
  const t = phase/16;
  g.save();
  g.globalAlpha = (1-t)*.78;
  if (level>=3 && phase<8) {
    const width = 12*intensity*(1+t);
    g.drawImage(wearTexture('fire',unit.t%4),x-width/2,y-width,width,width);
  }
  for (let i=0;i<(level>=4 ? 6 : 3);i++) {
    const speed = 1+hash(i+unit.t*3)*2;
    const angle = i*2.4+unit.t;
    g.fillStyle = i%2 ? '#bceaff' : '#ffc97e';
    g.fillRect(x+Math.cos(angle)*phase*speed,y+Math.sin(angle)*phase*speed,2,1.5);
  }
  g.restore();
}

function recordMechHit(unit, impactX, damage) {
  const destroyed = unit.hp <= 0;
  const strength = clamp(damage / 70, .2, 1);
  const direction = Math.sign(unit.x - impactX) || (unit.facing === -1 ? 1 : -1);
  mechReactions.set(unit, {start:mechVisualTick, strength, direction});
  if (strength >= .8) kickCombatShake(5);
  if (mechHitEffects.length >= 24) mechHitEffects.shift();
  mechHitEffects.push({
    x: unit.x + (destroyed ? 0 : clamp(impactX - unit.x, -19 * mechScale(unit), 19 * mechScale(unit))),
    y: (destroyed && typeof isStalker==='function'&&isStalker(unit) ?
      ground(unit.x)-(stalkerVisual(unit).death?.altitude||0):
      unit.jackalCrash?ground(unit.x)-jackalFallHeight(unit.jackalCrash):mechBaseY(unit)) - (destroyed ? 49 : 55) * mechScale(unit),
    start: mechVisualTick,
    duration: destroyed ? 38 : 12,
    destroyed, strength, direction,
  });
}

function drawMechHitEffects() {
  g.save();
  for (const effect of mechHitEffects) {
    const {x, y, destroyed, strength, direction} = effect;
    const t = (mechVisualTick - effect.start) / effect.duration;
    g.globalAlpha = (1 - t) * .85;
    g.strokeStyle = destroyed ? '#ff9e4b' : '#ffedaa';
    g.lineWidth = destroyed ? 3.5 : 2;
    g.beginPath();
    g.arc(x, y, (destroyed ? 12 + t * 65 : 5 + t * 18), 0, Math.PI * 2);
    g.stroke();

    if (windMotionReduced()) continue;
    if (destroyed && t < .55) {
      const reach = 24 + t * 56;
      g.drawImage(wearTexture('fire',1),x-reach,y-reach,reach*2,reach*2);
    }
    const rays = destroyed ? 12 : 4 + Math.floor(strength * 5);
    for (let i = 0; i < rays; i++) {
      const angle = i / rays * Math.PI * 2 + hash(i + x) * .42;
      const distance = destroyed ? 11 + 75 * t : 4 + 18 * t;
      g.fillStyle = i % 2 ? '#ffcb79' : '#fff5d4';
      g.beginPath();
      g.arc(x + Math.cos(angle) * distance + direction * t * 13, y + Math.sin(angle) * distance + t*t*26,
        destroyed ? 2 + (1 - t) * 5 : 1.7, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}
