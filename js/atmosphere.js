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
let activeDiagnostics = null;
const enemyNotices = [];
const logisticsQueue = [];
const activeLogistics = [];
const enemySlideTicks = 18;
const enemyNoticeLimit = 3;
const recoveryPanelLimit = 2;
let combatNoticePanels;
let tacticalTick = 0;
const atmosphereEntrance = 14;
const initialScanTicks = tacticalNoticeTicks - 30;
const combatNoticeMotion = {warning: [8, 14], info: [14, 14], enemy: [10, 10]};

// Draw and target the same four cells in the original 1100 × 510 coordinate space.
const tacticalHUD = {
  sector: {x: 16, width: 340}, gravity: {x: 364, width: 190},
  wind: {x: 562, width: 240}, round: {x: 810, width: 250},
  top: 10, height: 39
};

function hudCellCenter(name, canvas) {
  const scaleX = canvas.width / W, scaleY = canvas.height / H;
  const cell = tacticalHUD[name];
  return {
    x: canvas.left + (cell.x + cell.width / 2) * scaleX,
    y: canvas.top + (tacticalHUD.top + tacticalHUD.height / 2) * scaleY,
    width: cell.width * scaleX, height: tacticalHUD.height * scaleY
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
  if(typeof combatComputer!=='undefined')combatComputer.wind(battleWindConditions());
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
  $('planetBriefingValue').textContent = battlefieldPlanetName(biome).toUpperCase();
  const factions=typeof battleFactionIds==='function'?battleFactionIds(units):[];
  $('planetBriefingClass').textContent = factions.length ? factions.map(id=>
    factionMark(id)+' '+phase3Forces.faction(id).name).join(' · ') : environment.classification ?? biome;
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
  const loading=typeof battleAssetsPending!=='undefined'&&battleAssetsPending;
  // Let the briefing run while images load, but keep its final readouts and
  // leave combat locked until the artwork and vehicle arrival are ready.
  if(loading&&windWarning>=initialScanTicks)return;
  if (++windWarning < duration ||
      (typeof groundDeploymentPending==='function' && groundDeploymentPending())) return;
  windWarning = 0;
  $('windWarning').hidden = true;
  sync();
  schedule();
}

function briefingReadingPosition(id, destination) {
  const group = $(id);
  if (group.parentElement.hidden) return null;
  const slot = group.parentElement.getBoundingClientRect();
  const width = group.offsetWidth, height = group.offsetHeight;
  return {group,x:destination.x-slot.left-group.offsetLeft-width/2,
    y:destination.y-slot.top-group.offsetTop-height/2,
    scale:Math.min(destination.width/width,destination.height/height,1)};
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
  // Measure all three readouts before changing any styles. Interleaving
  // these reads and writes forces WebKit to redo layout during the scan.
  const positions=[
    briefingReadingPosition('planetInstrument',hudCellCenter('sector',canvas)),
    briefingReadingPosition('gravityInstrument',hudCellCenter('gravity',canvas)),
    briefingReadingPosition('windScanInstrument',hudCellCenter('wind',canvas))
  ];
  overlay.style.setProperty('--scan-top', canvas.top + canvas.height / 2 + 'px');
  overlay.style.setProperty('--scan-activation', entrance);
  const opacity = entrance * visible * fadeOut;
  for(const position of positions){
    if(!position)continue;
    const {group,x,y,scale}=position;
    group.style.transform=`translate3d(${x*eased}px, ${y*eased}px, 0) scale(${1+(scale-1)*eased})`;
    group.style.opacity=opacity;
  }
  overlay.style.setProperty('--frame-opacity', entrance * visible * (1 - eased));
}

const noReferenceTargets = [];

function referenceTrajectory(unit, slot) {
  const scale = mechScale(unit);
  const facing = aimFacing(unit, unit.angle);
  const power = typeof maxFiringPower==='function'?Math.min(unit.power,maxFiringPower(unit)):unit.power;
  const altitude = typeof vanguardAltitude==='function'?vanguardAltitude(unit):0;
  const key = aimCache?.key;
  if (key && key.terrain === terrain && key.revision === terrainRevision &&
      key.x === unit.x && key.chassis === unit.t && key.scale === scale && key.angle === unit.angle &&
      key.power === power && key.altitude === altitude && key.facing === facing && key.slot === slot) {
    return aimCache;
  }
  const shot = launch(unit, unit.angle, power, slot, facing);
  const result = {
    key: {terrain, revision: terrainRevision, x: unit.x, chassis: unit.t, angle: unit.angle,
      power, altitude, facing, slot, scale},
    points: [[shot.x, shot.y]], impact: null
  };
  for (let tick = 0; tick < projectileTuning.maxAge; tick++) {
    const x = shot.x, y = shot.y;
    advanceProjectile(shot, 0, projectileTuning.referenceGravity);
    const hit = traceProjectile(shot, x, y, unit, noReferenceTargets);
    if (hit) {
      result.impact = [hit.x, hit.y];
      result.points.push(result.impact);
      break;
    }
    const side = projectileBoundaryTime(x, shot.x - x);
    if (side <= 1) {
      result.points.push([shot.x < x ? 0 : W, y + (shot.y - y) * side]);
      break;
    }
    result.points.push([shot.x, shot.y]);
    if (projectileExpired(shot)) break;
  }
  return aimCache = result;
}

function noticeWithTiming(info) {
  const [entrance, exit] = windMotionReduced() ? [0, 0] : combatNoticeMotion[info.kind];
  const startAge = entrance ? -entrance : 0;
  return {...info, age:Math.max(info.age ?? startAge, startAge), entrance, exit};
}

function playCombatNoticeCue(info) {
  if (!info.sound) return;
  if (typeof playTacticalCue === 'function') playTacticalCue(info.unit ? 'orbital' : info.kind);
  else playWindWarning();
}

function queueTacticalInfo(title, detail = '', color = '#ffb477', icon = '◇', sound = true, unit = null, kind = 'enemy', recipient = null, options = {}) {
  if (unit?.ai || (over && !recipient)) return;
  const info = {title, detail, color, icon, sound, unit, kind, recipient,
    duration:options.duration ?? tacticalNoticeTicks};
  if (kind === 'enemy') {
    if (title === 'TARGET VULNERABLE') {
      for (let i = enemyNotices.length - 1; i >= 0; i--) {
        if (enemyNotices[i].title === 'TARGET PROTECTED') enemyNotices.splice(i, 1);
      }
    }
    enemyNotices.unshift(noticeWithTiming(info));
    if (enemyNotices.length > enemyNoticeLimit) enemyNotices.pop();
    playCombatNoticeCue(info);
  } else if (kind === 'warning') {
    if (activeDiagnostics && activeDiagnostics.age < activeDiagnostics.duration) {
      info.title = 'CRITICAL SYSTEM FAILURE';
      info.detail = [...new Set([...activeDiagnostics.detail.split('\n'), detail])].slice(-4).join('\n');
    }
    activeDiagnostics = noticeWithTiming(info);
    playCombatNoticeCue(info);
  } else {
    if (logisticsQueue.length >= 16) {
      const discard = recipient ? logisticsQueue.findIndex(queued => !queued.recipient) : -1;
      if (discard < 0) return;
      logisticsQueue.splice(discard, 1);
    }
    logisticsQueue.push(info);
    dispatchLogisticsNotices();
  }
}

function clearCombatNotices(preserveRecovery = false) {
  const keep = preserveRecovery ? [...activeLogistics, ...logisticsQueue].filter(info => info.recipient?.hp > 0) : [];
  for (const info of activeLogistics) info.sound = false;
  logisticsQueue.splice(0, logisticsQueue.length, ...keep);
  activeLogistics.length = 0;
  enemyNotices.length = 0;
  activeDiagnostics = null;
  if (combatNoticePanels) {
    for (const slot of combatNoticePanels.all) slot.node.hidden = true;
  }
}

function recoveryReportsPending() {
  return activeLogistics.some(info => info.recipient?.hp > 0) ||
    logisticsQueue.some(info => info.recipient?.hp > 0);
}

function flushSystemsWarning() {
  if (over) {
    clearCombatNotices(true);
    systemsFailures.clear();
    if (typeof missionEvents !== 'undefined') missionEvents.clear();
    return;
  }
  if (typeof missionEvents !== 'undefined' && missionEvents.size) {
    if (missionEvents.delete(commandVulnerableEvent)) {
      queueTacticalInfo('TARGET VULNERABLE', 'Command center. Attacks can now deal damage.', '#ffb477', '◈', true);
    }
    if (missionEvents.size) queueTacticalInfo('ENEMY SYSTEM DESTROYED', [...missionEvents].join('\n'), '#ffb477', '✕', true);
    missionEvents.clear();
  }
  const enemyFailures = [];
  const consequences = {
    targeting: 'Aiming guides disabled', comms: 'Orbital Strike disabled',
    port: 'Associated weapons disabled', starboard: 'Associated weapons disabled'
  };
  for (const [unit, failures] of systemsFailures) {
    const nonPowerFailures=failures.filter(name=>name!==componentName(unit,'power'));
    const powerReduced=nonPowerFailures.length!==failures.length;
    const names=nonPowerFailures.join(', ');
    const outcomes=[...new Set(Object.keys(consequences)
      .filter(id=>failures.includes(componentName(unit,id)))
      .map(id=>unit.ai&&id==='targeting'?'Targeting accuracy reduced.':
        unit.ai&&id==='comms'?'Satellite uplink unavailable.':consequences[id]+'.'))];
    const detail=[names&&names+'.',...outcomes,powerReduced&&'Weapon power reduced.'].filter(Boolean).join(' ');
    if(typeof combatComputer!=='undefined')combatComputer.failures(unit,failures);
    if (unit.ai) enemyFailures.push(detail);
    else queueTacticalInfo(!nonPowerFailures.length&&powerReduced?'WEAPON POWER REDUCED':
      failures.length===1?failures[0].toUpperCase()+' OFFLINE':'CRITICAL SYSTEM FAILURE',
      detail,playerDamageColor,'⚠',true,null,'warning');
  }
  if (enemyFailures.length) queueTacticalInfo('ENEMY SYSTEM OFFLINE', enemyFailures.join('\n'), '#ffb477', '⦿', true);
  systemsFailures.clear();
}

function noticePilot() {
  return over ? units.find(unit => !unit.ai && unit.hp > 0) : orbitalDisplayPilot();
}

function dispatchLogisticsNotices() {
  if (paused || (over && !scavengerMayFly())) return;
  const pilot = noticePilot();
  const eligible = info => (info.recipient ? info.recipient === pilot && pilot?.hp > 0 :
    !over && (!info.unit || (info.unit === pilot && orbitalReady(info.unit))));
  for (let i = logisticsQueue.length - 1; i >= 0; i--) {
    const info = logisticsQueue[i];
    if (info.recipient?.hp <= 0 || (info.unit && !orbitalReady(info.unit))) logisticsQueue.splice(i, 1);
  }
  if (activeLogistics[0] && !activeLogistics[0].recipient &&
      logisticsQueue.some(info => info.recipient && eligible(info))) {
    logisticsQueue.unshift({...activeLogistics.shift(), sound:false});
  }
  while (activeLogistics.length < recoveryPanelLimit) {
    let index = logisticsQueue.findIndex(info => info.recipient && eligible(info));
    if (index < 0 && !activeLogistics.length) index = logisticsQueue.findIndex(eligible);
    if (index < 0) break;
    const [info] = logisticsQueue.splice(index, 1);
    activeLogistics.push(noticeWithTiming(info));
    playCombatNoticeCue(info);
  }
}

function tickCombatNotices() {
  if (paused) return;
  tacticalTick++;
  if (!over) {
    for (let i = enemyNotices.length - 1; i >= 0; i--) {
      const info = enemyNotices[i];
      const unlocked = typeof missionState !== 'undefined' && missionState?.commandUnlocked;
      if (++info.age >= info.duration + info.exit || (unlocked && info.title === 'TARGET PROTECTED')) enemyNotices.splice(i, 1);
    }
    if (activeDiagnostics && ++activeDiagnostics.age >= activeDiagnostics.duration + activeDiagnostics.exit) activeDiagnostics = null;
  }
  if (over && !scavengerMayFly()) {
    if (typeof battleEnding === 'undefined' || !battleEnding) clearCombatNotices();
    return;
  }
  const pilot = noticePilot();
  for (let i = activeLogistics.length - 1; i >= 0; i--) {
    const info = activeLogistics[i];
    if (info.recipient && info.recipient !== pilot) {
      if (info.recipient.hp > 0) logisticsQueue.unshift({...info, sound:false});
      activeLogistics.splice(i, 1);
    } else if ((info.unit && (info.unit !== pilot || !orbitalReady(info.unit))) ||
        ++info.age >= info.duration + info.exit) activeLogistics.splice(i, 1);
  }
  dispatchLogisticsNotices();
}

function bindCombatNoticePanels() {
  if (combatNoticePanels) return combatNoticePanels;
  const original = $('combatNotice');
  const layer = $('enemyNoticeLayer');
  const slot = node => {
    const fields = Object.fromEntries(Array.from(node.querySelectorAll('[data-notice-field]'),
      child => [child.dataset.noticeField, child]));
    return {node, fields, info:null, width:0, height:0};
  };
  function clone(parent) {
    const node = original.cloneNode(true);
    node.removeAttribute('id');
    for (const child of node.querySelectorAll('[id]')) child.removeAttribute('id');
    parent.append(node);
    return slot(node);
  }
  const diagnostics = clone(original.parentElement);
  const lower = [slot(original), clone(original.parentElement)];
  const enemy = Array.from({length:enemyNoticeLimit}, () => clone(layer));
  return combatNoticePanels = {layer, diagnostics, lower, enemy, all:[diagnostics, ...lower, ...enemy]};
}

function paintCombatNotice(slot, info, resized) {
  const {node, fields} = slot;
  if (!info) {
    node.hidden = true;
    slot.info = null;
    return;
  }
  if (slot.info !== info) {
    node.dataset.kind = info.kind;
    node.dataset.orbital = String(!!info.unit);
    node.dataset.recovery = String(!!info.recipient);
    node.dataset.recoveryEmpty = String(!!info.recipient && info.title === 'SCAN COMPLETE');
    node.style.setProperty('--notice-color', info.color);
    fields.heading.textContent = info.kind === 'enemy' ? 'BATTLEFIELD INTELLIGENCE' :
      info.kind === 'warning' ? 'ONBOARD DIAGNOSTICS' : info.unit ? 'ORBITAL SUPPORT SYSTEM' :
      info.recipient ? 'FIELD RECOVERY SYSTEM' : 'LOGISTICS SUPPORT';
    fields.icon.textContent = info.icon;
    fields.title.textContent = info.title === 'TARGET PROTECTED' ? 'COMMAND CENTER PROTECTED' :
      info.title === 'TARGET VULNERABLE' ? 'COMMAND CENTER VULNERABLE' : info.title;
    fields.detail.textContent = info.detail;
    fields.footer.hidden = info.kind !== 'warning' && !info.recipient;
    fields.footer.textContent = info.recipient ? 'DRONE DOCKED' : 'SYSTEM STATUS · OFFLINE';
    fields.charge.hidden = !info.unit;
    if (info.unit) fields.charge.value = info.unit.orbitalCharge;
    node.hidden = false;
  }
  if (slot.info !== info || resized) {
    slot.width = node.offsetWidth;
    slot.height = node.offsetHeight;
  }
  slot.info = info;
  const {age, entrance, exit, duration} = info;
  const activation = age < 0 ? 1 + age / entrance : age >= duration ? 1 - (age - duration) / exit : 1;
  node.style.setProperty('--notice-activation', windEase(activation));
  node.style.setProperty('--notice-glow', entrance && age < 8 ? (2 + 9 * activation) + 'px' : '0px');
}

function drawEnemyNotices(panels, canvas, resized) {
  const {layer, enemy} = panels;
  if (!enemyNotices.length) {
    for (const slot of enemy) if (slot.info) paintCombatNotice(slot, null, false);
    return;
  }
  layer.style.left = canvas.left + 'px';
  layer.style.top = canvas.top + 'px';
  layer.style.width = canvas.width + 'px';
  layer.style.height = canvas.height + 'px';
  let top = (tacticalHUD.top + tacticalHUD.height + 5) * canvas.height / H;
  if (windHighlight) top = Math.max(top, $('windInstrument').getBoundingClientRect().bottom - canvas.top + 3);
  const reduced = windMotionReduced();
  let previousLeft = canvas.width / 2;
  for (const slot of enemy) if (slot.info && !enemyNotices.includes(slot.info)) paintCombatNotice(slot, null, false);
  for (let i = 0; i < enemyNotices.length; i++) {
    const info = enemyNotices[i];
    const slot = enemy.find(panel => panel.info === info) ?? enemy.find(panel => !panel.info);
    paintCombatNotice(slot, info, resized);
    slot.node.style.zIndex = enemyNoticeLimit - i;
    const half = slot.width / 2;
    const adjacent = previousLeft - 8 - half;
    info.displaced ||= i > 1;
    const target = info.displaced ? Math.min(adjacent, -half - 8) : i === 0 ? canvas.width / 2 : adjacent;
    if (info.goal !== target) {
      info.from = resized ? target : info.x ?? target;
      info.goal = target;
      info.slideTick = tacticalTick;
    }
    const slide = reduced ? 1 : windEase((tacticalTick - info.slideTick) / enemySlideTicks);
    info.x = info.from + (target - info.from) * slide;
    previousLeft = target - half;
    slot.node.style.setProperty('--notice-x', info.x + 'px');
    slot.node.style.top = top + 'px';
    if ((i > 0 || info.displaced) && info.x + half <= 0) {
      paintCombatNotice(slot, null, false);
      enemyNotices.splice(i, 1);
      i--;
    }
  }
}

function drawCombatNotice() {
  if (!enemyNotices.length && !activeDiagnostics && !activeLogistics.length) {
    if (combatNoticePanels) for (const slot of combatNoticePanels.all) {
      if (slot.info) paintCombatNotice(slot, null, false);
    }
    return;
  }
  const panels = bindCombatNoticePanels();
  const canvas = C.getBoundingClientRect();
  const resized = panels.width !== canvas.width || panels.height !== canvas.height;
  panels.width = canvas.width;
  panels.height = canvas.height;
  drawEnemyNotices(panels, canvas, resized);
  const controls = $('combatConsole').getBoundingClientRect().top;
  const viewport = window.visualViewport;
  const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
  const left = (canvas.left + canvas.width / 2) + 'px';
  let gap = 6;
  function place(slot, info) {
    paintCombatNotice(slot, info, resized);
    if (!info) return;
    slot.node.style.left = left;
    slot.node.style.top = `min(${controls - gap}px, calc(${bottom - gap}px - env(safe-area-inset-bottom, 0px)))`;
    gap += slot.height + 6;
  }
  const pilot = noticePilot();
  for (let i = 0; i < panels.lower.length; i++) {
    const info = activeLogistics[i];
    const owner = info?.recipient ?? info?.unit;
    place(panels.lower[i], owner && owner !== pilot ? null : info);
  }
  place(panels.diagnostics, activeDiagnostics);
}
