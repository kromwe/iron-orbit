'use strict';

const windSeverities = [
  ['Calm', '#b1c8d6'], ['Light', '#91e9ca'], ['Moderate', '#f5e08b'],
  ['Strong', '#ffb275'], ['Severe', '#ff858d']
];
let windDuration = 5;
let windRounds = 0;
let windWarning = 0;
let referenceTick = 0;
let aimCache;
let reducedWindMotion;

// Coordinates of the third tactical HUD cell in the 1100 × 510 canvas.
const windHUDCell = {x: 562, y: 10, width: 240, height: 39};

function positionWindIndicator() {
  const indicator = $('windIndicator');
  const arena = indicator.parentElement;
  const canvas = C.getBoundingClientRect();
  const frame = arena.getBoundingClientRect();
  const scale = Math.min(canvas.width / W, canvas.height / H);
  const x = canvas.left - frame.left - arena.clientLeft + (canvas.width - W * scale) / 2;
  const y = canvas.top - frame.top - arena.clientTop + (canvas.height - H * scale) / 2;
  indicator.style.left = `${x + windHUDCell.x * scale}px`;
  const height = Math.max(21, windHUDCell.height * scale);
  const top = Math.max(0, (windHUDCell.y + windHUDCell.height / 2) * scale - height / 2);
  indicator.style.top = `${y + top}px`;
  indicator.style.width = `${windHUDCell.width * scale}px`;
  indicator.style.height = `${height}px`;
  indicator.style.setProperty('--wind-scale', scale);
}

function updateWindIndicator() {
  const conditions = windConditions();
  $('windIndicatorValue').textContent = `${conditions.arrow} ${conditions.speed} km/h`;
  $('windIndicatorSeverity').textContent = conditions.severity.toUpperCase();
  $('windIndicatorBars').dataset.level = conditions.level;
  $('windIndicator').style.setProperty('--wind-color', conditions.color);
}

function windConditions(acceleration = wind) {
  const steps = Math.round(Math.abs(acceleration) / projectileTuning.windStep);
  const level = steps === 0 ? 0 : steps <= 4 ? 1 : steps <= 9 ? 2 : steps <= 14 ? 3 : 4;
  const [severity, color] = windSeverities[level];
  const speed = Math.round(steps * 30 / projectileTuning.maxWindSteps);
  const arrow = steps ? acceleration < 0 ? '←' : '→' : '—';
  return {speed, level, severity, color, arrow, text: `${arrow} ${speed} km/h · ${severity.toUpperCase()}`};
}

function selectWind(previous = null) {
  const {maxWindSteps, windStep, minWindChange} = projectileTuning;
  const eligible = [];
  for (let step = -maxWindSteps; step <= maxWindSteps; step++) {
    const acceleration = step * windStep;
    if (previous === null || Math.abs(acceleration - previous) + 1e-9 >= minWindChange) {
      eligible.push(acceleration);
    }
  }
  return eligible[Math.floor(Math.random() * eligible.length)];
}

function resetAtmosphere() {
  windWarning = 0;
  referenceTick = 0;
  aimCache = undefined;
  $('windWarning').hidden = true;
  $('windIndicator').classList.remove('settled');
  $('windIndicator').style.opacity = '';
}

function initializeWind() {
  resetAtmosphere();
  wind = selectWind();
  windDuration = 5 + Math.floor(Math.random() * 4);
  windRounds = 0;
  showWindWarning('INITIAL ATMOSPHERIC CONDITIONS');
}

function restoreWindDuration(state) {
  windDuration = Number.isInteger(state.windDuration) && state.windDuration >= 5 && state.windDuration <= 8
    ? state.windDuration : 5;
  windRounds = Number.isInteger(state.windRounds) && state.windRounds >= 0 && state.windRounds < windDuration
    ? state.windRounds : 0;
}

function completeWindRound() {
  if (paused || busy || shots.length || over || windWarning) return;
  if (++windRounds < windDuration) return;
  wind = selectWind(wind);
  windDuration = 5 + Math.floor(Math.random() * 4);
  windRounds = 0;
  showWindWarning('WIND SHIFT DETECTED');
}

function showWindWarning(title) {
  windWarning = 1;
  $('windWarningTitle').textContent = title;
  const conditions = windConditions();
  const overlay = $('windWarning');
  overlay.style.setProperty('--wind-color', conditions.color);
  $('windWarningValue').textContent = conditions.text;
  $('windWarningBars').dataset.level = conditions.level;
  overlay.hidden = false;
  $('windIndicator').style.opacity = '0';
  playWindWarning();
}

function windMotionReduced() {
  return (reducedWindMotion ??= matchMedia('(prefers-reduced-motion: reduce)')).matches;
}

function tickAtmosphere() {
  referenceTick = (referenceTick + 1) % 120;
  if (!windWarning) return;
  const duration = windMotionReduced() ? 65 : 180;
  if (++windWarning < duration) return;
  windWarning = 0;
  $('windWarning').hidden = true;
  $('windIndicator').classList.remove('settled');
  $('windIndicator').style.opacity = '';
  sync();
  schedule();
}

function drawAtmosphere() {
  if (!windWarning) return;
  const overlay = $('windWarning');
  const card = $('windWarningCard');
  const reduce = windMotionReduced();
  const progress = reduce ? 0 : clamp((windWarning - 104) / 47, 0, 1);
  const eased = progress * progress * (3 - 2 * progress);
  const indicator = $('windIndicator');
  const bounds = indicator.getBoundingClientRect();
  const cellX = bounds.left + bounds.width / 2;
  const cellY = bounds.top + bounds.height / 2;
  const viewport = overlay.getBoundingClientRect();
  const scale = Math.min(bounds.height / card.offsetHeight, bounds.width / card.offsetWidth);
  card.style.transform = `translate(-50%, -50%) translate3d(${(cellX - viewport.width / 2) * eased}px, ${(cellY - viewport.height / 2) * eased}px, 0) scale(${1 - (1 - scale) * eased})`;
  card.style.opacity = (reduce && windWarning >= 47 ? 0 : Math.min(1, windWarning / 12)) * (1 - clamp((progress - .83) / .17, 0, 1));
  const settled = reduce ? windWarning >= 47 : windWarning >= 144;
  indicator.style.opacity = settled ? '1' : '0';
  indicator.classList.toggle('settled', settled);
  overlay.style.setProperty('--frame-opacity', Math.min(1, windWarning / 16) * (1 - eased) * (reduce && settled ? 0 : 1));
}

function referenceTrajectory(unit, slot) {
  const facing = aimFacing(unit, unit.angle);
  const key = aimCache?.key;
  if (key && key.terrain === terrain && key.revision === terrainRevision &&
      key.x === unit.x && key.chassis === unit.t && key.angle === unit.angle &&
      key.power === unit.power && key.facing === facing && key.slot === slot) {
    return aimCache;
  }
  const shot = launch(unit, unit.angle, unit.power, slot, facing);
  const result = {
    key: {terrain, revision: terrainRevision, x: unit.x, chassis: unit.t, angle: unit.angle,
      power: unit.power, facing, slot},
    points: [[shot.x, shot.y]], impact: null
  };
  for (let tick = 0; tick < projectileTuning.maxAge; tick++) {
    shot.vy += projectileTuning.referenceGravity;
    const side = shot.vx > 0 ? (W - shot.x) / shot.vx : shot.vx < 0 ? -shot.x / shot.vx : Infinity;
    const limit = Math.min(1, side);
    const contact = terrainContactTime(shot.x, shot.y, shot.vx, shot.vy, limit);
    const duration = Math.min(contact, limit);
    shot.x += shot.vx * duration;
    shot.y += shot.vy * duration;
    const point = [shot.x, shot.y];
    result.points.push(point);
    if (Number.isFinite(contact)) { result.impact = point; break; }
    if (side <= 1) break;
  }
  return aimCache = result;
}
