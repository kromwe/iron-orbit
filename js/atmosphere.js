'use strict';

const windSeverities = [
  ['Calm', '#b1c8d6'], ['Light', '#91e9ca'], ['Moderate', '#f5e08b'],
  ['Strong', '#ffb275'], ['Severe', '#ff858d']
];
let windDuration = 5;
let windRounds = 0;
let windWarning = 0;
let windHighlight = 0;
let windCuePending = false;
const windAlertTicks = 30;
const windAdjustmentTicks = 66;
const windRetractionTicks = 36;
const windHighlightTicks = windAlertTicks + windAdjustmentTicks + tacticalNoticeTicks + windRetractionTicks;
let windInstrumentReadings;
let referenceTick = 0;
let aimCache;
let reducedWindMotion;
let activeTacticalInfo;
let tacticalTick = 0;
const combatNoticeDelay = 75;
const atmosphereEntrance = 14;
const initialScanTicks = tacticalNoticeTicks - 30;
const combatNoticeMotion = {warning: [8, 14], info: [14, 14], enemy: [10, 10]};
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

function resetAtmosphere(preserveRecovery = false) {
  windWarning = 0;
  windHighlight = 0;
  windCuePending = false;
  clearCombatNotices(preserveRecovery);
  referenceTick = 0;
  aimCache = undefined;
  $('windWarning').hidden = true;
  $('windInstrument').hidden = true;
}

function initializeWind() {
  resetAtmosphere();
  const atmospheric = hasAtmosphericWind(biome);
  wind = atmospheric ? selectWind() : 0;
  windDuration = atmospheric ? 5 + Math.floor(Math.random() * 4) : 0;
  windRounds = 0;
  showWindWarning();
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
  const previous = windConditions();
  wind = selectWind(wind);
  windDuration = 5 + Math.floor(Math.random() * 4);
  windRounds = 0;
  showWindInstrument(previous);
}

function showWindInstrument(previous) {
  const conditions = battleWindConditions();
  const panel = $('windInstrument');
  windInstrumentReadings = {previous, current: conditions};
  const reduced = windMotionReduced();
  windHighlight = reduced ? tacticalNoticeTicks : windHighlightTicks;
  panel.dataset.severe = String(conditions.level === windSeverities.length - 1);
  $('windInstrumentPrevious').textContent = 'PREVIOUS · ' + previous.text;
  updateWindInstrumentReading(reduced ? conditions : previous);
  panel.hidden = false;
  updateWindIndicator();
  windCuePending = playWindWarning() === false;
}

function windEase(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}

function windAlertLevel() {
  if (!windHighlight) return 0;
  if (windMotionReduced()) return 1;
  return Math.min(windEase((windHighlightTicks - windHighlight) / windAlertTicks),
    windEase(windHighlight / windRetractionTicks));
}

function windDirectionLabel(reading) {
  return reading.arrow === '←' ? 'LEFT' : reading.arrow === '→' ? 'RIGHT' : 'CALM';
}

function updateWindInstrumentReading(reading) {
  const speed = reading.speed + ' km/h';
  const direction = windDirectionLabel(reading) + ' · ' + reading.severity.toUpperCase();
  if ($('windInstrumentSpeed').textContent !== speed) $('windInstrumentSpeed').textContent = speed;
  if ($('windInstrumentDirection').textContent !== direction) $('windInstrumentDirection').textContent = direction;
  $('windInstrumentBars').dataset.level = reading.level;
}

function drawWindInstrument() {
  if (!windHighlight) return;
  const panel = $('windInstrument');
  const destination = hudCellCenter('wind', C.getBoundingClientRect());
  const reduced = windMotionReduced();
  const opacity = windAlertLevel();
  const progress = reduced ? 1 : windEase((windHighlightTicks - windHighlight - windAlertTicks) / windAdjustmentTicks);
  panel.style.left = destination.x + 'px';
  panel.style.top = (destination.y + destination.height / 2 - 1) + 'px';
  panel.style.setProperty('--wind-expansion', opacity);
  const {previous, current} = windInstrumentReadings;
  const reading = progress === 1 ? current : progress === 0 ? previous :
    {...(progress < .5 ? previous : current), speed: Math.round(previous.speed + (current.speed - previous.speed) * progress)};
  updateWindInstrumentReading(reading);
  const angle = value => value.arrow === '←' ? -90 : value.arrow === '→' ? 90 : 0;
  const needle = $('windInstrumentArrow');
  needle.style.transform = 'rotate(' + (angle(previous) + (angle(current) - angle(previous)) * progress) + 'deg)';
  needle.style.opacity = reading.level ? 1 : .3;
}

function showWindWarning() {
  const conditions = battleWindConditions();
  windHighlight = 0;
  windWarning = 1;

  const environment = environmentDefinitions[biome];
  $('planetBriefingValue').textContent = environment.sector;
  $('planetBriefingClass').textContent = environment.classification ?? biome;
  $('planetBriefingGraphic').dataset.biome = biome;
  $('windWarningTitle').textContent = 'INITIAL ATMOSPHERIC CONDITIONS';
  $('gravityBriefing').hidden = false;
  $('gravityWarningValue').textContent = gravityReadout();
  const overlay = $('windWarning');
  overlay.style.setProperty('--wind-color', conditions.color);
  $('windSensorArrow').textContent = conditions.vacuum ? '⊘' : conditions.arrow;
  $('windWarningValue').textContent = conditions.vacuum ? 'VACUUM' : conditions.speed + ' km/h';
  $('windWarningDetail').textContent = conditions.vacuum ? 'NO ATMOSPHERE' :
    (conditions.arrow === '←' ? 'LEFT' : conditions.arrow === '→' ? 'RIGHT' : 'NO DIRECTION') +
    ' · ' + conditions.severity.toUpperCase();
  $('windWarningBars').dataset.level = conditions.level;
  $('windWarningBars').hidden = !!conditions.vacuum;
  overlay.hidden = false;
  windCuePending = playWindWarning() === false;
}

function windMotionReduced() {
  return (reducedWindMotion ??= matchMedia('(prefers-reduced-motion: reduce)')).matches;
}

function tickAtmosphere() {
  if (paused) return;
  if (windHighlight && (--windHighlight === 0 || over)) {
    windHighlight = 0;
    $('windInstrument').hidden = true;
  }
  if (windCuePending) {
    windCuePending = !over && !!(windWarning || windHighlight) && playWindWarning() === false;
  }
  tickCombatNotices();
  referenceTick = (referenceTick + 1) % 120;
  if (!windWarning) return;
  const duration = 1 + initialScanTicks + (windMotionReduced() ? 12 : tacticalNoticeFadeTicks);
  if (++windWarning < duration) return;
  windWarning = 0;
  $('windWarning').hidden = true;
  sync();
  schedule();
}

function animateBriefingReading(id, destination, eased, opacity) {
  const reading = $(id);
  if (reading.parentElement.hidden) return;
  const group = reading;
  // Layout offsets are stable while the reading itself is in flight.
  const slot = group.parentElement.getBoundingClientRect();
  const origin = {left: slot.left + group.offsetLeft, top: slot.top + group.offsetTop,
    width: group.offsetWidth, height: group.offsetHeight};
  const x = destination.x - origin.left - origin.width / 2;
  const y = destination.y - origin.top - origin.height / 2;
  const scale = Math.min(destination.width / origin.width, destination.height / origin.height, 1);
  reading.style.transform = `translate3d(${x * eased}px, ${y * eased}px, 0) scale(${1 + (scale - 1) * eased})`;
  reading.style.opacity = opacity;
}

function drawAtmosphere() {
  drawWindInstrument();
  if (!windWarning) return;
  const overlay = $('windWarning');
  const reduce = windMotionReduced();
  const age = windWarning - 1;
  const entrance = reduce ? 1 : clamp(age / atmosphereEntrance, 0, 1);
  const transition = clamp((age - (reduce ? 0 : atmosphereEntrance) - initialScanTicks) / (reduce ? 12 : tacticalNoticeFadeTicks - atmosphereEntrance), 0, 1);
  const progress = reduce ? 0 : transition;
  const eased = progress * progress * (3 - 2 * progress);
  const visible = reduce ? 1 - transition : 1;
  const fadeOut = 1 - clamp((progress - .88) / .12, 0, 1);
  const canvas = C.getBoundingClientRect();
  overlay.style.setProperty('--scan-top', canvas.top + canvas.height / 2 + 'px');
  overlay.style.setProperty('--scan-activation', entrance);
  const opacity = entrance * visible * fadeOut;
  animateBriefingReading('planetInstrument', hudCellCenter('sector', canvas), eased, opacity);
  animateBriefingReading('gravityInstrument', hudCellCenter('gravity', canvas), eased, opacity);
  animateBriefingReading('windScanInstrument', hudCellCenter('wind', canvas), eased, opacity);
  overlay.style.setProperty('--frame-opacity', entrance * visible * (1 - eased));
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

function queueTacticalInfo(title, detail = '', color = '#ffb477', icon = '◇', sound = true, unit = null, kind = 'enemy', recipient = null, options = {}) {
  if (!unit?.ai) tacticalInfoQueue.push({title, detail, color, icon, sound, unit, kind, recipient,
    duration:options.duration ?? tacticalNoticeTicks, readyAt:options.immediate ? tacticalTick : undefined});
}

function clearCombatNotices(preserveRecovery = false) {
  if (preserveRecovery) {
    for (let index = tacticalInfoQueue.length - 1; index >= 0; index--) {
      if (!(tacticalInfoQueue[index].recipient?.hp > 0)) tacticalInfoQueue.splice(index, 1);
    }
    if (activeTacticalInfo?.recipient?.hp > 0) {
      tacticalInfoQueue.unshift({...activeTacticalInfo, sound:false});
    }
  } else tacticalInfoQueue.length = 0;
  activeTacticalInfo = null;
  $('combatNotice').hidden = true;
}

function flushSystemsWarning() {
  if (over) {
    clearCombatNotices(true);
    systemsFailures.clear();
    if (typeof missionEvents !== 'undefined') missionEvents.clear();
    return;
  }
  if (busy) return;
  if (typeof missionEvents !== 'undefined' && missionEvents.size) {
    if (missionEvents.delete(commandVulnerableEvent)) {
      queueTacticalInfo('TARGET VULNERABLE', 'Protection disabled. Command center can now be damaged.', '#ffb477', '◈', true);
    }
    if (missionEvents.size) queueTacticalInfo('ENEMY SYSTEM DESTROYED', [...missionEvents].join('\n'), '#ffb477', '✕', true);
    missionEvents.clear();
  }
  const displayUnit = unit => 'P' + (units.indexOf(unit) + 1);
  const enemyFailures = [];
  const consequences = {
    targeting: 'Aiming guides disabled', power: 'Firing power limited', comms: 'Orbital Strike disabled',
    port: 'Associated weapons disabled', starboard: 'Associated weapons disabled'
  };
  for (const [unit, failures] of systemsFailures) {
    const detail = displayUnit(unit) + ' · Offline: ' + failures.join(', ') + '.';
    const outcome = [...new Set(Object.keys(consequences)
      .filter(id => failures.includes(componentName(unit,id))).map(id => consequences[id]))].join(' · ');
    if (unit.ai) enemyFailures.push(detail + ' ' + outcome);
    else queueTacticalInfo(failures.length === 1 ? failures[0].toUpperCase() + ' OFFLINE' : 'CRITICAL SYSTEM FAILURE',
      detail + ' ' + outcome, playerDamageColor, '⚠', true, null, 'warning');
  }
  if (enemyFailures.length) queueTacticalInfo('ENEMY SYSTEM OFFLINE', enemyFailures.join('\n'), '#ffb477', '⦿', true);
  systemsFailures.clear();
  for (const info of tacticalInfoQueue) info.readyAt ??= tacticalTick + combatNoticeDelay;
}

function tickCombatNotices() {
  tacticalTick++;
  if (windWarning) return;
  if (over && !scavengerMayFly()) {
    if (typeof battleEnding === 'undefined' || !battleEnding) clearCombatNotices();
    return;
  }
  const readyUnit = activeTacticalInfo?.unit;
  const orbitalPilot = over ? units.find(unit => !unit.ai && unit.hp > 0) : orbitalDisplayPilot();
  const wrongRecipient = activeTacticalInfo?.recipient && activeTacticalInfo.recipient !== orbitalPilot;
  if (wrongRecipient && activeTacticalInfo.recipient.hp > 0) {
    tacticalInfoQueue.unshift({...activeTacticalInfo, sound:false});
  }
  if (activeTacticalInfo && (wrongRecipient || (readyUnit && (readyUnit !== orbitalPilot || !orbitalReady(readyUnit))) ||
      ++activeTacticalInfo.age >= activeTacticalInfo.duration + activeTacticalInfo.exit)) {
    activeTacticalInfo = null;
    $('combatNotice').hidden = true;
  }
  while (!activeTacticalInfo) {
    const ready = info => (!over || info.recipient) && info.readyAt <= tacticalTick &&
      (!info.unit || !orbitalReady(info.unit) || info.unit === orbitalPilot) &&
      (!info.recipient || info.recipient.hp <= 0 || info.recipient === orbitalPilot);
    const warning = tacticalInfoQueue.findIndex(info => ready(info) && info.kind === 'warning');
    const index = warning < 0 ? tacticalInfoQueue.findIndex(ready) : warning;
    if (index < 0) break;
    const [info] = tacticalInfoQueue.splice(index,1);
    if (info.recipient?.hp <= 0 || (info.unit && (info.unit.ai || !orbitalReady(info.unit)))) continue;
    if (info.title === 'TARGET PROTECTED' && typeof missionState !== 'undefined' && missionState?.commandUnlocked) continue;
    const [entrance, exit] = windMotionReduced() ? [0, 0] : combatNoticeMotion[info.kind];
    const startAge = entrance ? -entrance : 0;
    activeTacticalInfo = {...info, age: Math.max(info.age ?? startAge, startAge), entrance, exit};
    const panel = $('combatNotice');
    panel.dataset.kind = info.kind;
    panel.dataset.orbital = String(!!info.unit);
    panel.dataset.recovery = String(!!info.recipient);
    panel.dataset.recoveryEmpty = String(!!info.recipient && info.title === 'SCAN COMPLETE');
    panel.style.setProperty('--notice-color', info.color);
    $('combatNoticeHeading').textContent = info.kind === 'enemy' ? 'BATTLEFIELD INTELLIGENCE' :
      info.kind === 'warning' ? 'ONBOARD DIAGNOSTICS' : info.unit ? 'ORBITAL SUPPORT SYSTEM' : info.recipient ? 'FIELD RECOVERY SYSTEM' : 'LOGISTICS SUPPORT';
    $('combatNoticeIcon').textContent = info.icon;
    $('combatNoticeTitle').textContent = info.title === 'TARGET PROTECTED' ? 'COMMAND CENTER PROTECTED' :
      info.title === 'TARGET VULNERABLE' ? 'COMMAND CENTER VULNERABLE' : info.title;
    $('combatNoticeDetail').textContent = info.detail;
    $('combatNoticeFooter').hidden = info.kind !== 'warning' && !info.recipient;
    $('combatNoticeFooter').textContent = info.recipient ? 'DRONE DOCKED' : 'SYSTEM STATUS · OFFLINE';
    $('combatNoticeCharge').hidden = !info.unit;
    if (info.unit) $('combatNoticeCharge').value = info.unit.orbitalCharge;
    panel.hidden = false;
    if (info.sound) {
      if (typeof playTacticalCue === 'function') playTacticalCue(info.unit ? 'orbital' : info.kind);
      else playWindWarning();
    }
  }
}

function drawCombatNotice() {
  if (!activeTacticalInfo) return;
  const canvas = C.getBoundingClientRect();
  const scale = Math.min(canvas.width / W, canvas.height / H);
  const panel = $('combatNotice');
  let nextTop;
  if (activeTacticalInfo.kind === 'enemy') {
    let top = canvas.top + (canvas.height - H * scale) / 2 + (tacticalHUD.top + tacticalHUD.height + 5) * scale;
    if (windHighlight) top = Math.max(top, $('windInstrument').getBoundingClientRect().bottom + 3);
    nextTop = top + 'px';
  } else {
    // The Canvas image may end far above the controls when its box is letterboxed.
    const controls = $('combatConsole').getBoundingClientRect().top;
    const viewport = window.visualViewport;
    const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
    nextTop = `min(${controls - 6}px, calc(${bottom - 6}px - env(safe-area-inset-bottom, 0px)))`;
  }
  const nextLeft = (canvas.left + canvas.width / 2) + 'px';
  if (panel.style.top !== nextTop) panel.style.top = nextTop;
  if (panel.style.left !== nextLeft) panel.style.left = nextLeft;
  panel.style.visibility = windWarning ? 'hidden' : '';
  const {age, entrance, exit, duration} = activeTacticalInfo;
  const activation = age < 0 ? 1 + age / entrance :
    age >= duration ? 1 - (age - duration) / exit : 1;
  const opacity = activation * activation * (3 - 2 * activation);
  panel.style.setProperty('--notice-activation', opacity);
  panel.style.setProperty('--notice-glow', entrance && age < 8 ? (2 + 9 * opacity) + 'px' : '0px');
}
