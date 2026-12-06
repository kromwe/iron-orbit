'use strict';

const foundationStages = ['foundation', 'foundation-light', 'foundation-moderate', 'foundation-heavy', 'foundation-heavy', 'foundation-heavy'];
const foundationMarkLimit = 36;
const foundationHeight = 81;
let foundationCache;
let fortressShieldCollapse = null;
let fortressVictoryStart = null;

function resetFortressVisuals() {
  fortressShieldCollapse = null;
  fortressVictoryStart = null;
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
  if (fortressVictoryStart === null) return;
  if (windMotionReduced() || mechVisualTime() - fortressVictoryStart >= 70) {
    fortressVictoryStart = null;
    if (over) resultScreen();
  }
}

function drawFortressShield(bounds) {
  const intact = fortressShielded();
  const reduced = windMotionReduced();
  const tick = reduced ? 0 : mechVisualTime();
  const age = fortressShieldCollapse === null ? Infinity : tick - fortressShieldCollapse;
  const collapse = !intact && !reduced && age >= 0 && age < 33;
  if (!intact && !collapse) return;
  const emitter = fortressStructures().find(part => part.id === 'shield');
  const state = collapse ? 'shield-collapsing' : fortressHP('shield') < fortressMaxHealth(emitter) * .65 ? 'shield-damaged' : 'shield-overlay';
  const height = 164, width = bounds.width + 56, x = bounds.x - 28;
  g.save();
  g.beginPath();
  g.ellipse(x + width / 2, fortressDeck, width / 2, height, 0, Math.PI, Math.PI * 2);
  g.clip();
  g.globalAlpha = collapse ? .68 * (1 - age / 33) : .29 + .07 * Math.sin(tick * .137) + (!reduced && tick % 89 < 4 ? .11 : 0);
  g.drawImage(fortressArt.get(state), x, fortressDeck - height, width, height);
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
  const parts = fortressStructures();
  g.save();
  if (fortressHP('power') && stage < 4) {
    g.fillStyle = '#ffd27f';
    g.globalAlpha = stage < 3 ? .72 : .25 + .35 * Math.abs(Math.sin(tick * .3));
    for (let i = 0; i < 6; i++) g.fillRect(bounds.x + 39 + i * 115, bounds.y + 24, 5, 2);
    g.globalAlpha = 1;
  }
  for (const [i, part] of parts.entries()) {
    const hp = fortressHP(part.id);
    const failed = hp === 0;
    if (hp === fortressMaxHealth(part) && stage < 3) continue;
    const phase = tick + i * 13;
    const y = bounds.y + 22 + i % 3 * 9;
    if (part.id === 'shield' || part.id === 'radar' || part.id === 'power' || stage === 1 || stage === 3) {
      if (failed || stage >= 2 || (!reduced && phase % 30 < 10)) {
        drawFoundationArc(part.x, y, reduced ? 0 : phase, part.id === 'shield' ? '#69cfff' : '#c0ecff');
      }
    }
    if (stage < 2 && !failed) continue;
    if ((i + stage) % 2 && !failed) continue;
    const fire = !reduced && (stage >= 4 || (stage === 3 && phase % 56 < 22) ||
      (failed && ['power','artillery','command'].includes(part.id) && phase % 55 < 25));
    const size = stage >= 4 ? 31 : 19;
    const rise = reduced ? 10 : (phase % 67) / 67 * 29;
    const drift = reduced ? 0 : wind * rise * 11;
    g.globalAlpha = reduced ? .21 : .39 * Math.sin((phase % 67) / 67 * Math.PI);
    g.drawImage(wearTexture(stage >= 3 ? 'dark' : 'light', i % 4), part.x - size/2 + drift, y - rise, size, size);
    if (fire) {
      g.globalAlpha = .50 + Math.sin(phase * .23) * .17;
      g.drawImage(wearTexture('fire', i % 4), part.x - 8, y - 16, 16, 23);
    }
  }
  g.restore();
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

function drawFortress() {
  const bounds = foundationBounds();
  const stage = foundationDamageStage();
  for (const part of fortressStructures()) {
    const intact = fortressHP(part.id) > 0;
    const image = fortressArt.get((part.art || part.id) + (intact ? '-intact' : '-destroyed'));
    const [width,height] = intact ? [part.width,part.height] : part.wreck;
    g.save();
    g.translate(part.x, fortressDeck);
    if (part.attack) g.scale(-1, 1);
    g.drawImage(image, -width / 2, -height, width, height);
    g.restore();
  }
  paintFoundation(stage, bounds);
  drawFortressWear(stage, bounds);
  drawFortressShield(bounds);
  drawFortressVictory();
}
