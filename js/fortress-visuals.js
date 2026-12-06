'use strict';

const foundationStages = ['foundation', 'foundation-light', 'foundation-moderate', 'foundation-heavy', 'foundation-heavy', 'foundation-heavy'];
const foundationMarkLimit = 36;
const foundationHeight = 81;
let foundationCache;
let fortressShieldCollapse = null;
let fortressVictoryStart = null;
let shieldGeometry;
const shieldRipples = [];
const fortressBursts = [];

function resetFortressVisuals() {
  fortressShieldCollapse = null;
  fortressVictoryStart = null;
  shieldRipples.length = 0;
  fortressBursts.length = 0;
  if (foundationCache) foundationCache.dirty = true;
}

function mechVisualTime() {
  return typeof mechVisualTick === 'number' ? mechVisualTick : 0;
}

function foundationBounds() {
  const {platformStart, platformEnd} = missionDefinition().layout;
  return {x:platformStart, y:fortressDeck - 7, width:platformEnd - platformStart, height:foundationHeight};
}

function foundationDamageStage() {
  if (!fortressHP('command')) return 5;
  let current = 0, maximum = 0;
  for (const part of fortressStructures()) {
    current += fortressHP(part.id);
    maximum += fortressMaxHealth(part);
  }
  const ratio = current / maximum;
  return ratio === 1 ? 0 : ratio > .75 ? 1 : ratio > .50 ? 2 : ratio > .25 ? 3 : 4;
}

function markFoundation(x, y, size) {
  const {x:left, y:top, width, height} = foundationBounds();
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < left || x > left + width || y < top - 3 || y > top + height) return;
  const marks = missionState.marks;
  const mark = [Math.round(x), Math.round(clamp(y, top + 6, top + height - 6)), Math.round(clamp(size, 14, 66))];
  if (marks.length >= foundationMarkLimit) marks.shift();
  marks.push(mark);
  if (foundationCache) foundationCache.dirty = true;
}

function restoreFoundationMarks(marks) {
  if (!Array.isArray(marks)) return;
  for (const entry of marks.slice(-foundationMarkLimit)) {
    if (Array.isArray(entry) && entry.length === 3 && entry.every(Number.isFinite)) markFoundation(...entry);
  }
}

function paintFoundation(stage, bounds) {
  if (!foundationCache) {
    const layer = document.createElement('canvas');
    layer.width = bounds.width;
    layer.height = bounds.height;
    foundationCache = {layer, ctx:layer.getContext('2d'), stage:-1, dirty:true};
  }
  const {layer, ctx} = foundationCache;
  if (foundationCache.dirty || foundationCache.stage !== stage) {
    ctx.clearRect(0, 0, layer.width, layer.height);
    ctx.drawImage(fortressArt.get(foundationStages[stage]), 0, 0, layer.width, layer.height);
    ctx.globalCompositeOperation = 'source-atop';
    const decal = fortressArt.get('foundation-impact');
    for (const [x,y,size] of missionState.marks) {
      ctx.drawImage(decal, x - bounds.x - size/2, y - bounds.y - size/2, size, size);
    }
    if (stage === 5) {
      ctx.drawImage(decal, 248, 14, 97, 70);
      ctx.drawImage(decal, 317, 6, 113, 78);
    }
    ctx.globalCompositeOperation = 'source-over';
    foundationCache.dirty = false;
    foundationCache.stage = stage;
  }
  g.drawImage(layer, bounds.x, bounds.y);
}

function startFortressVictory() {
  fortressVictoryStart = mechVisualTime();
}

function fortressVictoryAnimating() {
  return fortressVictoryStart !== null && !windMotionReduced();
}

function tickFortressVisuals() {
  const tick = mechVisualTime();
  while (shieldRipples.length && tick - shieldRipples[0].tick >= 30) shieldRipples.shift();
  while (fortressBursts.length && tick - fortressBursts[0].tick >= 38) fortressBursts.shift();
  if (fortressVictoryStart === null) return;
  if (windMotionReduced() || mechVisualTime() - fortressVictoryStart >= 70) {
    fortressVictoryStart = null;
    if (over) resultScreen();
  }
}

function recordShieldRipple(x, y) {
  if (shieldRipples.length === 8) shieldRipples.shift();
  shieldRipples.push({x,y,tick:mechVisualTime()});
}

function recordFortressBurst(part) {
  if (fortressBursts.length === 7) fortressBursts.shift();
  fortressBursts.push({part,tick:mechVisualTime()});
}

function fortressShieldGeometry(bounds, frames) {
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height;
  const rx = Math.max(bounds.width / 2,
    ...frames.flatMap(frame => [Math.abs(frame.x - x), Math.abs(frame.x + frame.width - x)])) + 32;
  let ry = 0;
  for (const frame of [bounds, ...frames]) {
    const edge = Math.max(Math.abs(frame.x - x), Math.abs(frame.x + frame.width - x)) + 10;
    ry = Math.max(ry, (y - frame.y + 12) / Math.sqrt(1 - (edge / rx) ** 4));
  }
  return {x,y,rx,ry};
}

function shieldDomePoint(x, y, rx, height, angle) {
  const ratio = Math.cos(angle);
  return [x + rx * ratio, y - height * Math.sqrt(1 - ratio ** 4)];
}

function drawFortressShield(bounds) {
  const intact = fortressShielded();
  const reduced = windMotionReduced();
  const tick = mechVisualTime();
  const age = fortressShieldCollapse === null ? Infinity : tick - fortressShieldCollapse;
  const collapse = !intact && !reduced && age >= 0 && age < 32;
  if (!intact && !collapse) return;

  shieldGeometry ||= fortressShieldGeometry(bounds, fortressStructures().flatMap(part => [
    fortressFrame(part), fortressFrame(part, fortressComponentArt(part, false))
  ]));
  const {x,y,rx,ry} = shieldGeometry;
  const phase = reduced ? 0 : tick;
  const fade = collapse ? 1 - age / 32 : 1;
  const height = collapse ? ry * (.22 + .78 * fade) : ry;
  const shimmer = reduced ? .11 : .11 + .025 * Math.sin(phase * .12);

  g.save();
  g.globalAlpha = fade;
  g.beginPath();
  for (let i = 0; i <= 48; i++) {
    g.lineTo(...shieldDomePoint(x, y, rx, height, Math.PI + Math.PI * i / 48));
  }
  const fill = g.createLinearGradient(0, y - height, 0, y);
  fill.addColorStop(0, 'rgba(93,202,255,' + (shimmer + .08) + ')');
  fill.addColorStop(.5, 'rgba(27,132,236,' + shimmer * .46 + ')');
  fill.addColorStop(1, 'rgba(60,174,249,' + shimmer + ')');
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = collapse ? 2.8 : 1.8;
  g.strokeStyle = 'rgba(119,215,255,.70)';
  g.stroke();
  g.clip();
  g.strokeStyle = 'rgba(105,198,255,.15)';
  g.lineWidth = .8;
  for (let band = 1; band <= 4; band++) {
    const fraction = .2 * band + (reduced ? 0 : (phase % 118) / 590);
    const width = 2 * rx * (1 - fraction ** 2) ** .25;
    g.beginPath();
    g.ellipse(x, y - height * fraction, width / 2, 7 + band, 0, 0, Math.PI);
    g.stroke();
  }

  if (!reduced) {
    const pulse = phase % 113;
    if (pulse < 19 || collapse) {
      const angle = Math.PI + (phase % 301) / 301 * Math.PI;
      for (let i = 0; i < 2; i++) {
        g.beginPath();
        g.strokeStyle = 'rgba(153,224,255,.55)';
        for (let k = 0; k < 7; k++) {
          const a = angle + .058 * k + i * .14;
          g.lineTo(...shieldDomePoint(x, y, rx - 6 * (k % 2), height - 8 * (k % 2), a));
        }
        g.stroke();
      }
    }
    for (const ripple of shieldRipples) {
      const progress = (tick - ripple.tick) / 30;
      const angle = Math.atan2(Math.min(-1, ripple.y - y) / ry, (ripple.x - x) / rx);
      const [px,py] = shieldDomePoint(x, y, rx * .92, height * .92, angle);
      g.strokeStyle = 'rgba(157,230,255,' + ((1 - progress) * .85) + ')';
      g.beginPath();
      g.ellipse(px, py, 5 + progress * 35, 3 + progress * 19, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.restore();
}

function drawFoundationArc(x, y, tick, color) {
  if (tick % 48 > 8) return;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(x - 12, y + 1);
  g.lineTo(x - 5, y - 5);
  g.lineTo(x + 1, y + 2);
  g.lineTo(x + 8, y - 7);
  g.lineTo(x + 13, y - 2);
  g.stroke();
  g.restore();
}

function drawFortressWear(stage, bounds) {
  const reduced = windMotionReduced();
  const tick = reduced ? 0 : mechVisualTime();
  const online = fortressHP('power') > 0;
  g.save();
  g.fillStyle = online ? '#ffd27f' : '#823c28';
  for (let i = 0; i < 6; i++) {
    g.globalAlpha = online ? (stage < 2 ? .67 : .22 + .43 * Math.abs(Math.sin(tick * .21 + i * 17))) :
      (i % 2 ? .06 : .18 + .08 * Math.sin(tick * .2 + i));
    g.fillRect(bounds.x + 39 + i * 115, bounds.y + 23, 5, 2);
  }
  g.restore();
  if (reduced) return;

  for (const [i, part] of fortressStructures().entries()) {
    const ratio = fortressHP(part.id) / fortressMaxHealth(part);
    if (ratio === 1 && (stage < 3 || i % 2)) continue;
    const center = fortressDamageCenter(part);
    const local = part.id === 'shield' || part.id === 'radar' || part.id === 'power';
    const phase = tick + i * 19;
    if (local || ratio < .4 || stage >= 2) {
      drawFoundationArc(center.x + 9, center.y + 4, phase, part.id === 'shield' ? '#72cfff' : '#f5d5a8');
    }
    const level = ratio === 0 ? (part.id === 'radar' || part.id === 'shield' ? 3 : 4) :
      ratio < .28 ? 3 : ratio < .65 || stage >= 3 ? 2 : 1;
    if (level >= 2) drawWearPlume({t:i}, level, center.x - 6, center.y + 8, level >= 4 ? .74 : .61);
    if (stage >= 3 && i % 2 === 0) {
      drawWearPlume({t:i + 7}, stage >= 4 ? 3 : 2, center.x + 12, bounds.y + 18, .54);
    }
  }
  for (const {part,tick:started} of fortressBursts) {
    const age = tick - started - 8;
    if (age < 0 || age >= 30) continue;
    const {x,y} = fortressDamageCenter(part);
    impactFX({x:x + 8,y:y + 13,age,life:30,w:1,r:24,profile:weaponProfiles['Rail Mortar']});
  }
}

function drawFortressVictory() {
  if (!fortressVictoryAnimating()) return;
  const age = mechVisualTime() - fortressVictoryStart;
  const command = fortressStructures().find(part => part.id === 'command');
  for (let i = 0; i < 4; i++) {
    const phase = age - i * 11;
    if (phase < 0 || phase >= 32) continue;
    impactFX({x:command.x + [-8,34,-35,8][i], y:fortressDeck + [6,22,32,-17][i],
      w:1, r:34 + i * 3, profile:weaponProfiles['Rail Mortar'], age:phase, life:32});
  }
}

function fortressComponentArt(part, intact) {
  return fortressArt.get((part.art || part.id) + (intact ? '-intact' : '-destroyed'));
}

function drawFortressMounts(bounds) {
  g.save();
  const collar = g.createLinearGradient(0, bounds.y - 18, 0, bounds.y + 8);
  collar.addColorStop(0, '#9d8f76');
  collar.addColorStop(.24, '#4f5555');
  collar.addColorStop(.64, '#272d32');
  collar.addColorStop(1, '#776857');
  g.fillStyle = collar;
  g.strokeStyle = '#594b42';
  g.lineWidth = 1;
  g.fillRect(bounds.x + 17, bounds.y - 1, bounds.width - 34, 11);
  const {layer} = foundationCache;
  g.drawImage(layer, 20, 0, layer.width - 40, 10,
    bounds.x + 17, bounds.y - 1, bounds.width - 34, 13);
  for (const part of fortressStructures()) {
    const width = part.width * (part.attack ? .59 : .67);
    const top = fortressDeck - (part.mount || 0) - 5;
    const left = part.x - width / 2;
    g.fillStyle = collar;
    g.beginPath();
    g.moveTo(left - 6, bounds.y + 14);
    g.lineTo(left, top);
    g.lineTo(left + width, top);
    g.lineTo(left + width + 6, bounds.y + 14);
    g.closePath();
    g.fill();
    g.stroke();
    g.save();
    g.clip();
    g.globalAlpha = .72;
    g.drawImage(layer, Math.max(0, left - bounds.x), 2, width, 12,
      left - 4, top, width + 8, bounds.y + 14 - top);
    g.restore();
    g.fillStyle = fortressHP(part.id) ? '#af956a' : '#524743';
    for (const side of [.13,.87]) g.fillRect(left + width * side, bounds.y + 3, 3, 2);
  }
  g.restore();
}

function drawFortress() {
  const bounds = foundationBounds();
  const stage = foundationDamageStage();
  for (const part of fortressStructures()) {
    const intact = fortressHP(part.id) > 0;
    const image = fortressComponentArt(part, intact);
    const frame = fortressFrame(part, intact ? null : image);
    g.save();
    if (part.attack) {
      g.translate(2 * frame.x + frame.width, 0);
      g.scale(-1, 1);
    }
    g.drawImage(image, frame.x, frame.y, frame.width, frame.height);
    g.restore();
  }
  paintFoundation(stage, bounds);
  drawFortressMounts(bounds);
  drawFortressWear(stage, bounds);
  drawFortressShield(bounds);
  drawFortressVictory();
}
