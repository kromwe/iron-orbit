'use strict';

const damagedSprites = new Map();
let mechVisualTick = 0;
let mechHitEffects = [];

function resetMechVisuals() {
  mechVisualTick = 0;
  mechHitEffects = [];
}

function tickMechVisuals() {
  mechVisualTick++;
  if (mechHitEffects.length) {
    mechHitEffects = mechHitEffects.filter(effect => mechVisualTick - effect.start < effect.duration);
  }
}

function damageLevel(unit) {
  if (unit.hp <= 0) return 5;
  const ratio = unit.hp / unit.max;
  if (ratio <= .25) return 4;
  if (ratio <= .50) return 3;
  if (ratio <= .75) return 2;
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
    const x = 28 + hash(seed + 1) * 45;
    const y = 24 + hash(seed + 2) * 52;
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
    const x = 22 + hash(seed + 1) * 20;
    const y = 18 + hash(seed + 2) * 28;
    const r = 9 + hash(seed + 3) * 12;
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
function drawMechWear(unit, level, x, y, facing, width) {
  if (!level) return;
  const wreck = level === 5;
  const phase = mechVisualTick + unit.t * 37 + x * 1.73;
  const sx = x - facing * width * .16;
  const sy = y - (wreck ? 33 : 65);
  const drift = typeof wind === 'number' && Number.isFinite(wind)
    ? Math.max(-1,Math.min(1,wind/.018)) : 0;
  g.save();
  const smokeCount = [0,0,5,8,12,16][level];
  for (let i=0;i<smokeCount;i++) {
    const life=110+i%3*19;
    const age=((phase+i*life/smokeCount)%life+life)%life/life;
    const seed=unit.t*97+i*11+x;
    const size=13+age*(level>=4?48:32);
    const px=sx+drift*age*age*56+Math.sin(age*5+seed)*age*9;
    const py=sy-age*(wreck?83:68);
    g.globalAlpha=Math.sin(Math.PI*age)*(level===2?.32:.65);
    g.save();
    g.translate(px,py);
    g.rotate(age*(hash(seed)-.5)*2);
    g.drawImage(wearTexture(level===2?'light':'dark',i%4),-size/2,-size/2,size,size);
    g.restore();
  }
  const burning=level>=4 || (level===3 && Math.sin(phase*.045)>.1);
  if(burning) {
    const count=level===3?3:level===4?6:9;
    const glow=g.createRadialGradient(sx,sy,0,sx,sy,25);
    glow.addColorStop(0,'rgba(255,133,36,.32)');
    glow.addColorStop(1,'rgba(255,90,0,0)');
    g.globalAlpha=.65+.2*Math.sin(phase*.31);
    g.fillStyle=glow;
    g.fillRect(sx-25,sy-25,50,50);
    for(let i=0;i<count;i++){
      const life=24+i%3*7;
      const age=((phase+i*life/count)%life+life)%life/life;
      const w=(13+hash(i+unit.t)*9)*(1-age*.45);
      const h=w*(1.5+age*.5);
      const px=sx+(hash(i*17+unit.t)-.5)*width*.36+drift*age*7;
      const py=sy-age*(wreck?35:26);
      g.globalAlpha=Math.sin(Math.PI*age)*.9;
      g.drawImage(wearTexture('fire',i%4),px-w/2,py-h,w,h);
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

function drawWreck(unit, image, width, y) {
  const facing = unit.facing ?? (unit.angle > 90 ? -1 : 1);
  g.save();
  g.translate(unit.x, y);
  g.scale(facing, 1);
  g.fillStyle = '#21232b';
  g.fillRect(-width * .44, -7, width * .82, 7);
  g.rotate(.32);
  g.drawImage(battleSprite(unit.t, 5, image), -width * .48, -45, width, 51);
  g.restore();
  drawMechWear(unit, 5, unit.x, y, facing, width);
}

function recordMechHit(unit, impactX) {
  const destroyed = unit.hp <= 0;
  mechHitEffects.push({
    x: unit.x + (destroyed ? 0 : Math.max(-19, Math.min(19, impactX - unit.x))),
    y: ground(unit.x) - (destroyed ? 49 : 55),
    start: mechVisualTick,
    duration: destroyed ? 38 : 12,
    destroyed,
  });
}

function drawMechHitEffects() {
  g.save();
  for (const effect of mechHitEffects) {
    const {x, y, destroyed} = effect;
    const t = (mechVisualTick - effect.start) / effect.duration;
    g.globalAlpha = (1 - t) * .85;
    g.strokeStyle = destroyed ? '#ff9e4b' : '#ffedaa';
    g.lineWidth = destroyed ? 3.5 : 2;
    g.beginPath();
    g.arc(x, y, (destroyed ? 12 + t * 65 : 5 + t * 18), 0, Math.PI * 2);
    g.stroke();

    const rays = destroyed ? 12 : 5;
    for (let i = 0; i < rays; i++) {
      const angle = i / rays * Math.PI * 2 + hash(i + x) * .42;
      const distance = destroyed ? 11 + 75 * t : 4 + 18 * t;
      g.fillStyle = i % 2 ? '#ffcb79' : '#fff5d4';
      g.beginPath();
      g.arc(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance,
        destroyed ? 2 + (1 - t) * 5 : 1.7, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}
