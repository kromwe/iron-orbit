'use strict';

const autoSaveKey = 'ironOrbit2';
const manualSaveKey = 'ironOrbit2Manual';

function checkpoint() {
  return {
    terrain, units, turn, wind, gravity, round, mode, biome, over,
    combatRound, campaign, supply, difficulty: $('diff').value,
  };
}

function save(key = autoSaveKey) {
  try {
    const state = checkpoint();
    const {state: previous} = latestCheckpoint();
    state.savedAt = Math.max(Date.now(), checkpointTime(previous) + 1);
    if (key === manualSaveKey) state.weapon = +$('weapon').value;
    localStorage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function readCheckpoint(key) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return {error: 'No saved battle available.'};

    const state = JSON.parse(raw);
    if (!validCheckpoint(state)) return {error: 'Saved battle is invalid.'};
    return {state};
  } catch (error) {
    return {error: error instanceof SyntaxError ? 'Saved battle is invalid.' : 'Save storage is unavailable.'};
  }
}

function validCheckpoint(state) {
  if (!state || !Object.prototype.hasOwnProperty.call(worlds, state.biome) ||
      !['local', 'campaign'].includes(state.mode) ||
      !Number.isInteger(state.round) || state.round < 1 ||
      !Array.isArray(state.terrain) || state.terrain.length !== W ||
      !state.terrain.every(Number.isFinite) ||
      !Array.isArray(state.units) || state.units.length < 2 || state.units.length > 8 ||
      !Number.isInteger(state.turn) || !state.units[state.turn] ||
      typeof state.over !== 'boolean' ||
      (state.campaign != null && (!Array.isArray(state.campaign.route) || !Array.isArray(state.campaign.choices))) ||
      (state.supply != null && !['waiting', 'active', 'departed', 'hit'].includes(state.supply.state))) return false;

  return state.units.every(unit => unit &&
    Number.isInteger(unit.t) && unit.t >= 0 && unit.t < types.length &&
    [unit.x, unit.hp, unit.max, unit.angle, unit.power, unit.credits].every(Number.isFinite) &&
    Array.isArray(unit.ammo) && unit.ammo.length === 4 && unit.ammo.every(Number.isFinite));
}

function checkpointTime(state) {
  return Number.isSafeInteger(state?.savedAt) && state.savedAt > 0 ? state.savedAt : 0;
}

function latestCheckpoint() {
  const manual = readCheckpoint(manualSaveKey);
  const automatic = readCheckpoint(autoSaveKey);
  if (!manual.state && !automatic.state) {
    const noSave = 'No saved battle available.';
    return {error: [manual.error, automatic.error].find(error => error !== noSave) || noSave};
  }
  if (!manual.state) return automatic;
  if (!automatic.state) return manual;
  return checkpointTime(automatic.state) > checkpointTime(manual.state) ? automatic : manual;
}

function restore() {
  const {state, error} = latestCheckpoint();
  return applyCheckpoint(state, error);
}

function applyCheckpoint(state, error) {
  if (!state) {
    $(paused ? 'pauseStatus' : 'menuStatus').textContent = error;
    return false;
  }

  cancelAI();
  if (paused) closePause(false);
  token++;
  ({terrain, units, turn, round, mode, biome, over, campaign, supply} = state);
  gravity = biomeGravity(biome);
  wind = restoreWind(state.wind, state.gravity, biome);
  supply ||= makeSupply();
  if (supply.state === 'active' && !units.some(u => !u.ai && u.hp > 0 && u.hp / u.max <= .35)) supply = makeSupply();
  if (state.difficulty) $('diff').value = state.difficulty;
  combatRound = state.combatRound || 1;
  $('mode').value = mode;
  $('count').value = units.length;
  $('map').value = biome;
  $('chassis').value = units[0].t;
  shots = [];
  particles = [];
  effects = [];
  damageLabels = [];
  resetMechVisuals();
  busy = false;
  acc = 0;
  last = performance.now();
  notice = 'Saved battle restored';
  showMatch();
  sync(state.weapon);
  schedule();
  return true;
}

// The saved gravity identifies the v2.8 scale without changing the save keys.
function restoreWind(savedWind, savedGravity, name) {
  if (!Number.isFinite(savedWind)) return 0;
  const legacyGravity = 0.19 * worlds[name][1];
  const {maxWindSteps, windStep} = projectileTuning;
  const maxWind = maxWindSteps * windStep;
  const windOnCurrentScale = savedGravity === legacyGravity ? savedWind * (maxWind / 0.055) : savedWind;
  const boundedWind = clamp(windOnCurrentScale, -maxWind, maxWind);
  return Math.round(boundedWind / windStep) * windStep;
}
