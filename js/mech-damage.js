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

function drawMechWear(unit, level, x, y, facing, width) {
  if (level < 2) return;
  g.save();
  const phase = mechVisualTick + unit.t * 17 + unit.x;
  const wreck = level === 5;
  const sourceY = y - (wreck ? 33 : 65);
  const sourceX = x - facing * width * .16;

  if (level >= 3) {
    const count = level === 3 ? 3 : 5;
    for (let i = 0; i < count; i++) {
      const age = ((phase + i * (92 / count)) % 92) / 92;
      g.globalAlpha = (1 - age) * (level === 3 ? .32 : .55);
      g.fillStyle = level === 3 ? '#abb1b3' : '#696775';
      g.beginPath();
      g.arc(sourceX - facing * (age * 12 + i), sourceY - age * (wreck ? 61 : 48),
        3 + age * (level === 3 ? 7 : 13), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  if (wreck) {
    const flicker = Math.sin(phase * .3);
    g.fillStyle = '#ed7034';
    g.beginPath();
    g.moveTo(sourceX - 8, sourceY + 10);
    g.lineTo(sourceX - 11, sourceY - 3);
    g.lineTo(sourceX - 2, sourceY + 1);
    g.lineTo(sourceX + 3, sourceY - 12 - flicker * 4);
    g.lineTo(sourceX + 9, sourceY + 10);
    g.fill();
    g.fillStyle = '#ffda87';
    g.fillRect(sourceX - 3, sourceY + 3, 7, 7);
  } else if (phase % (level === 4 ? 29 : 58) < (level === 4 ? 9 : 6)) {
    g.strokeStyle = level === 4 ? '#a9efff' : '#ffce83';
    g.lineWidth = 1.8;
    for (let i = 0; i < level; i++) {
      const angle = hash(Math.floor(phase / 7) + i * 13) * Math.PI * 2;
      const length = 7 + i * 2;
      g.beginPath();
      g.moveTo(sourceX, sourceY);
      g.lineTo(sourceX + Math.cos(angle) * length, sourceY + Math.sin(angle) * length);
      g.stroke();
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
