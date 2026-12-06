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
let vulnerabilityBriefing = false;
let compactBriefing = false;
const tacticalInfoQueue = [];

// Draw and target the same four cells in the original 1100 × 510 coordinate space.
const tacticalHUD = {
  sector: {x: 16, width: 340}, gravity: {x: 364, width: 190},
  wind: {x: 562, width: 240}, round: {x: 810, width: 250},
  top: 10, height: 39
};

function hudCellCenter(name, canvas) {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  const cell = tacticalHUD[name];
  return {
    x: canvas.left + (canvas.width - W * scale) / 2 + (cell.x + cell.width / 2) * scale,
    y: canvas.top + (canvas.height - H * scale) / 2 + (tacticalHUD.top + tacticalHUD.height / 2) * scale,
    width: cell.width * scale, height: tacticalHUD.height * scale
  };
}

function gravityReadout() {
  return worlds[biome][1].toFixed(2) + ' g';
}

function updateWindIndicator() {
  $('windIndicator').textContent = 'Wind ' + battleWindConditions().text;
}

function windConditions(acceleration = wind) {
  const steps = Math.round(Math.abs(acceleration) / projectileTuning.windStep);
  const level = steps === 0 ? 0 : steps <= 4 ? 1 : steps <= 9 ? 2 : steps <= 14 ? 3 : 4;
  const [severity, color] = windSeverities[level];
  const speed = Math.round(steps * 30 / projectileTuning.maxWindSteps);
  const arrow = steps ? acceleration < 0 ? '←' : '→' : '—';
  return {speed, level, severity, color, arrow, text: `${arrow} ${speed} km/h · ${severity.toUpperCase()}`};
}

function battleWindConditions() {
  if (hasAtmosphericWind(biome)) return windConditions();
  return {speed: 0, level: 0, severity: '', color: windSeverities[0][1], arrow: '—', text: 'VACUUM', vacuum: true};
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
  tacticalInfoQueue.length = 0;
  setVulnerabilityPresentation(false);
  systemsBriefing = false;
  referenceTick = 0;
  aimCache = undefined;
  $('windWarning').hidden = true;
}

function initializeWind() {
  resetAtmosphere();
  const atmospheric = hasAtmosphericWind(biome);
  wind = atmospheric ? selectWind() : 0;
  windDuration = atmospheric ? 5 + Math.floor(Math.random() * 4) : 0;
  windRounds = 0;
  showWindWarning(true);
}

function restoreWindDuration(state) {
  if (state.biome && !hasAtmosphericWind(state.biome)) {
    windDuration = 0;
    windRounds = 0;
    return;
  }
  windDuration = Number.isInteger(state.windDuration) && state.windDuration >= 5 && state.windDuration <= 8
    ? state.windDuration : 5;
  windRounds = Number.isInteger(state.windRounds) && state.windRounds >= 0 && state.windRounds < windDuration
    ? state.windRounds : 0;
}

function completeWindRound() {
  if (paused || busy || shots.length || over || windWarning || !hasAtmosphericWind(biome)) return;
  if (++windRounds < windDuration) return;
  wind = selectWind(wind);
  windDuration = 5 + Math.floor(Math.random() * 4);
  windRounds = 0;
  showWindWarning(false);
}

function showWindWarning(initial) {
  windWarning = 1;
  setVulnerabilityPresentation(false);
  systemsBriefing = false;
  $('systemsBriefing').hidden = true;
  $('windBriefingSlot').hidden = false;
  $('atmosphereFooter').textContent = 'BALLISTIC CONDITIONS UPDATED';
  $('windWarningTitle').textContent = initial ? 'INITIAL ATMOSPHERIC CONDITIONS' : 'WIND SHIFT DETECTED';
  $('gravityBriefing').hidden = !initial;
  $('gravityWarningValue').textContent = gravityReadout();
  const conditions = battleWindConditions();
  const overlay = $('windWarning');
  overlay.style.setProperty('--wind-color', conditions.color);
  $('windWarningValue').textContent = conditions.text;
  $('windWarningBars').dataset.level = conditions.level;
  $('windWarningBars').hidden = !!conditions.vacuum;
  overlay.hidden = false;
  playWindWarning();
}

function windMotionReduced() {
  return (reducedWindMotion ??= matchMedia('(prefers-reduced-motion: reduce)')).matches;
}

function setVulnerabilityPresentation(active) {
  vulnerabilityBriefing = active;
  compactBriefing = false;
  $('windWarning').dataset.presentation = active ? 'vulnerability' : '';
  $('vulnerabilityBriefing').hidden = !active;
}

function tickAtmosphere() {
  if (paused) return;
  referenceTick = (referenceTick + 1) % 120;
  if (!windWarning) return;
  const duration = 1 + tacticalNoticeTicks + (windMotionReduced() ? 12 : tacticalNoticeFadeTicks);
  if (++windWarning < duration) return;
  windWarning = 0;
  $('windWarning').hidden = true;
  setVulnerabilityPresentation(false);
  if (typeof missionWarning !== 'undefined') missionWarning = false;
  flushSystemsWarning();
  sync();
  schedule();
}

function animateBriefingReading(id, destination, eased, opacity) {
  const reading = $(id);
  const group = reading.parentElement;
  if (group.hidden) return;
  const origin = group.getBoundingClientRect();
  const x = destination.x - origin.left - origin.width / 2;
  const y = destination.y - origin.top - origin.height / 2;
  const scale = Math.min(destination.width / origin.width, destination.height / origin.height, 1);
  reading.style.transform = `translate3d(${x * eased}px, ${y * eased}px, 0) scale(${1 + (scale - 1) * eased})`;
  reading.style.opacity = opacity;
}

function drawAtmosphere() {
  if (!windWarning) return;
  const overlay = $('windWarning');
  const reduce = windMotionReduced();
  const transition = clamp((windWarning - 1 - tacticalNoticeTicks) / (reduce ? 12 : tacticalNoticeFadeTicks), 0, 1);
  const progress = reduce || compactBriefing ? 0 : transition;
  const eased = progress * progress * (3 - 2 * progress);
  const visible = reduce || compactBriefing ? 1 - transition : 1;
  const fadeOut = 1 - clamp((progress - .88) / .12, 0, 1);
  if (compactBriefing) {
    $('systemsBriefingReading').style.opacity = visible;
    $('systemsBriefingReading').style.transform = '';
  } else if (systemsBriefing) {
    const destination = typeof missionWarning !== 'undefined' && missionWarning ? 'missionObjective' : 'systemsStatus';
    const bounds = $(destination).getBoundingClientRect();
    if (vulnerabilityBriefing) {
      const arena = C.getBoundingClientRect();
      overlay.style.setProperty('--vulnerability-center-y', (arena.top + arena.height / 2) + 'px');
    }
    animateBriefingReading(vulnerabilityBriefing ? 'vulnerabilityReading' : 'systemsBriefingReading', {
      x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2,
      width: bounds.width, height: bounds.height
    }, eased, visible * fadeOut);
  } else {
    const canvas = C.getBoundingClientRect();
    animateBriefingReading('gravityBriefingReading', hudCellCenter('gravity', canvas), eased, visible * fadeOut);
    animateBriefingReading('windBriefingReading', hudCellCenter('wind', canvas), eased, visible * fadeOut);
  }
  overlay.style.setProperty('--frame-opacity', visible * (1 - eased));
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
    shot.vy += projectileTuning.guideGravity;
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

function queueTacticalInfo(title, detail = '', color = '#a8f5e7') {
  tacticalInfoQueue.push({title,detail,color});
}

function flushSystemsWarning() {
  if (windWarning || busy || (typeof fortressVictoryAnimating === 'function' && fortressVictoryAnimating())) return;
  const info = tacticalInfoQueue.shift();
  if (info) {
    setVulnerabilityPresentation(false);
    compactBriefing = true;
    systemsBriefing = true;
    windWarning = 1;
    const overlay = $('windWarning');
    overlay.dataset.presentation = 'compact';
    overlay.style.setProperty('--wind-color', info.color);
    $('windWarningTitle').textContent = info.title;
    $('systemsWarningValue').textContent = info.detail;
    $('systemsBriefing').hidden = !info.detail;
    $('gravityBriefing').hidden = true;
    $('windBriefingSlot').hidden = true;
    overlay.hidden = false;
    return;
  }
  const fortressEvents = typeof missionEvents !== 'undefined' && missionEvents.size > 0;
  if (!systemsFailures.size && !fortressEvents) return;
  const vulnerable = fortressEvents && typeof commandVulnerableEvent !== 'undefined' && missionEvents.delete(commandVulnerableEvent);
  if (vulnerable) {
    missionWarning = true;
    systemsBriefing = true;
    windWarning = 1;
    $('systemsBriefing').hidden = true;
    setVulnerabilityPresentation(true);
    $('windWarning').style.setProperty('--wind-color', '#79f5e2');
    $('windWarning').hidden = false;
    playWindWarning();
    return;
  }
  const summary = fortressEvents ? [...missionEvents].join('\n') : [...systemsFailures].map(([unit, failures]) =>
    'P' + (units.indexOf(unit) + 1) + ' · ' + failures.join(', ')).join(' / ');
  if (fortressEvents) missionEvents.clear();
  else systemsFailures.clear();
  if (typeof missionWarning !== 'undefined') missionWarning = fortressEvents;
  systemsBriefing = true;
  windWarning = 1;
  $('windWarning').style.setProperty('--wind-color', fortressEvents ? '#ffb477' : playerDamageColor);
  setVulnerabilityPresentation(false);
  if (fortressEvents) $('windWarning').dataset.presentation = 'fortress';
  $('windWarningTitle').textContent = fortressEvents ? 'FORTRESS STATUS' : 'COMPONENT FAILURE';
  $('systemsWarningValue').textContent = summary;
  $('systemsBriefing').hidden = false;
  $('gravityBriefing').hidden = true;
  $('windBriefingSlot').hidden = true;
  $('atmosphereFooter').textContent = fortressEvents ? 'MISSION OBJECTIVE' : 'SYSTEMS STATUS UPDATED';
  $('windWarning').hidden = false;
  playWindWarning();
}
