'use strict';

const fortressFloor = 414;
const fortressDeck = 399;
const fortressMechScale = .70;
const fortressEffect = {style: 'energy', color: '#84eaff', tone: 24};

// Collision bands are fractions of the intact sprite, with transparent margins and antennae excluded.
const turretShape = [[.20,.14,.66,.40],[.40,.40,.60,.57],[.12,.57,.82,.89]];
const missionDefinitions = {
  skirmish: {objective: 'Defeat the opposing mechs'},
  fortress: {
    title: 'Khepri IX · Fortress Assault',
    biome: 'Desert',
    objective: 'Destroy the command center',
    layout: {player: 175, platformStart: 404, platformEnd: 1064, floor: fortressFloor},
    healthMultipliers: {development: 1, standard: 2},
    shieldMultiplier: .72,
    powerMultiplier: .64,
    radarErrorMultiplier: 1.65,
    structures: [
      {id:'radar', name:'Radar tower', x:457, width:71, height:99, wreck:[90,65], hp:55,
        shape:[[.25,.16,.70,.29],[.40,.29,.90,.43],[.24,.44,.72,.70],[.18,.70,.75,.90]]},
      {id:'turretA', name:'Defense turret A', art:'defense-turret', x:541, width:92, height:75, wreck:[87,67], hp:65,
        shape:turretShape, attack:{damage:16, radius:43, muzzle:[.006,.09]}},
      {id:'shield', name:'Shield generator', art:'shield-generator', x:625, width:102, height:89, wreck:[102,72], hp:65,
        shape:[[.36,.25,.65,.42],[.20,.42,.79,.58],[.14,.58,.86,.90]]},
      {id:'command', name:'Command center', art:'command-center', x:734, width:133, height:113, wreck:[130,86], hp:120,
        shape:[[.37,.18,.65,.39],[.27,.39,.73,.54],[.18,.54,.81,.66],[.12,.66,.87,.91]]},
      {id:'power', name:'Power generator', art:'power-generator', x:835, width:97, height:91, wreck:[100,70], hp:65,
        shape:[[.35,.08,.58,.29],[.20,.29,.82,.52],[.16,.52,.84,.70],[.08,.70,.91,.89]]},
      {id:'turretB', name:'Defense turret B', art:'defense-turret-b', x:915, width:90, height:77, wreck:[86,65], hp:65,
        shape:turretShape, attack:{damage:16, radius:43, muzzle:[.009,.09]}},
      {id:'artillery', name:'Heavy artillery', art:'heavy-artillery', x:1002, width:122, height:91, wreck:[119,78], hp:80,
        shape:[[.25,.20,.59,.32],[.20,.32,.53,.65],[.12,.65,.75,.90]],
        attack:{damage:25, radius:56, muzzle:[.01,.039]}}
    ]
  }
};
let missionState = null;
let missionWarning = false;
const missionEvents = new Set();
const fortressArt = new Map();

function loadMissionArt() {
  const names = new Set(['foundation', 'foundation-light', 'foundation-moderate', 'foundation-heavy',
    'foundation-impact', 'shield-overlay', 'shield-damaged', 'shield-collapsing', 'khepri-assault-background']);
  for (const structure of missionDefinitions.fortress.structures) {
    const stem = structure.art || structure.id;
    names.add(stem + '-intact');
    names.add(stem + '-destroyed');
  }
  return [...names].map(name => {
    const asset = loadImage('./assets/images/fortress/' + name + (name === 'khepri-assault-background' ? '.webp' : '.png') + '?v=' + environmentAssetVersion);
    fortressArt.set(name, asset.image);
    return asset.ready;
  });
}

function missionDefinition() {
  return missionDefinitions[missionState?.type || 'skirmish'];
}

function fortressStructures() {
  return missionDefinition().structures || [];
}

function fortressHP(id) {
  return missionState.health[id];
}

function fortressMaxHealth(structure, definition = missionDefinition()) {
  return structure.hp * definition.healthMultipliers[battleProfile];
}

function fortressShielded() {
  return fortressHP('shield') > 0 && fortressHP('power') > 0;
}

function resetMission(type = 'skirmish') {
  missionEvents.clear();
  missionWarning = false;
  resetFortressVisuals();
  const definition = missionDefinitions[type];
  missionState = definition.structures ? {
    type,
    marks: [],
    health: Object.fromEntries(definition.structures.map(part => [part.id, fortressMaxHealth(part, definition)]))
  } : null;
}

// This seat participates in turn scheduling only. Structures own all enemy health and geometry.
function fortressTurnSlot() {
  return {x:fortressStructures().at(-1).x, t:0, hp:1, max:1, credits:0,
    ammo:[999,0,0,0], ai:true, angle:135, power:65};
}

function fortressTerrain() {
  const {player, platformStart, platformEnd, floor} = missionDefinition().layout;
  return Array.from({length: W}, (_, x) => {
    const blend = clamp(Math.max(platformStart - x, x - platformEnd) / 88, 0, 1);
    const contour = 430 + 8 * Math.sin(x / 49) + 12 * Math.sin(x / 108);
    return Math.abs(x - player) <= 24 ? 433 : floor + (contour - floor) * blend;
  });
}

function fortressBriefing() {
  const definition = missionDefinitions.fortress;
  inMatch = false;
  cancelAI();
  token++;
  $('menu').hidden = true;
  $('match').hidden = true;
  $('story').hidden = false;
  $('storyA').focus();
  $('chapter').textContent = 'SINGLE PLAYER / FORTRESS ASSAULT';
  $('storyTitle').textContent = definition.title;
  $('storyText').textContent = definition.objective + '. Radar guides the defenses. Take out the shield or power generator to remove damage protection. Cutting power also weakens both turrets and the heavy cannon. Destroy weapons to stop their fire. Your Rail Mortar has unlimited ammunition.';
  scene(definition.biome, 1);
  $('scene').getContext('2d').drawImage(fortressArt.get('khepri-assault-background'), 0, 0, 1100, 360);
  $('storyA').textContent = 'DEPLOY';
  $('storyA').onclick = () => { $('story').hidden = true; deploy(); };
  $('storyB').textContent = 'MAIN MENU';
  $('storyB').onclick = showMenu;
}

const fortressCollisionBodies = missionDefinitions.fortress.structures.map(part => ({
    structure: part, x: part.x, y: fortressDeck, facing: part.attack ? -1 : 1,
    width: part.width, height: part.height,
    pieces: part.shape.map(([l,t,r,b]) => {
      const left = (l - .5) * part.width, right = (r - .5) * part.width;
      const top = (t - 1) * part.height, bottom = (b - 1) * part.height;
      return [[left,top],[right,top],[right,bottom],[left,bottom]];
    })
  }));

function structureBodies() {
  return fortressCollisionBodies.filter(body => fortressHP(body.structure.id) > 0);
}

function damageFortress(attacker, x, y, amountFor) {
  if (!missionState) return 0;
  const shielded = fortressShielded();
  const defense = units[1];
  let total = 0;
  for (const part of fortressStructures()) {
    const hp = fortressHP(part.id);
    if (hp <= 0) continue;
    const {amount, direct} = amountFor(part);
    const hit = Math.min(hp, Math.round(amount * (shielded ? missionDefinition().shieldMultiplier : 1)));
    if (hit <= 0) continue;
    missionState.health[part.id] -= hit;
    total += hit;
    const destroyed = hp === hit;
    if (attacker !== defense) {
      attacker.credits += hit;
      // A salvo earns the existing hit charge once. Each actual destruction earns the usual bonus.
      chargeOrbital(attacker, {hp: hp - hit}, direct, hit);
    }
    const center = fortressDeck - part.height * .42;
    damageLabels.push({x: part.x, y: center, hit, life: 80, color: shielded ? '#86eaff' : '#ffc080'});
    if (shielded || destroyed) {
      effects.push({x: clamp(x, part.x - part.width/3, part.x + part.width/3),
        y: clamp(y, fortressDeck - part.height, fortressDeck - 9), w:destroyed ? 1 : 3,
        profile:destroyed ? weaponProfiles['Rail Mortar'] : fortressEffect,
        r:destroyed ? 36 : 25, age:0, life:destroyed ? 32 : 23});
    }
    if (destroyed) {
      missionEvents.add(part.name + ' destroyed');
      markFoundation(part.x, fortressDeck + 16, 40);
      if (part.id === 'command') startFortressVictory();
    }
  }
  if (shielded && !fortressShielded()) {
    missionEvents.add('Shield disabled');
    fortressShieldCollapse = mechVisualTime();
  }
  return total;
}

function fortressBallisticDamage(attacker, shot, directHit, damage, radius, splash) {
  markFoundation(directHit?.x ?? shot.x, directHit ? fortressDeck + 9 : shot.y, radius * .67);
  return damageFortress(attacker, shot.x, shot.y, part => {
    const direct = part === directHit;
    const distance = Math.hypot(part.x - shot.x, fortressDeck - part.height * .38 - shot.y);
    const amount = direct ? damage : damage * splash * Math.max(0, 1 - distance / splashReach(radius));
    return {amount, direct};
  });
}

function fortressOrbitalDamage(attacker, x) {
  if (!missionState) return 0;
  markFoundation(x, fortressDeck + 18, 61);
  return damageFortress(attacker, x, fortressDeck, part => ({
    amount: Math.min(battleProfile === 'standard' ? 118 : 53, fortressMaxHealth(part) * .44) *
      clamp((orbital.radius - Math.abs(part.x - x)) / (orbital.radius - orbital.core), 0, 1),
    direct: false
  }));
}

function missionOutcome() {
  if (!missionState) return null;
  if (units[0].hp <= 0) return 'defeat';
  if (fortressHP('command') === 0) return 'victory';
  return 'active';
}

function fortressLaunch(part, angle, power) {
  const radians = angle * Math.PI / 180;
  const speed = power * projectileTuning.speedPerPower;
  const [mx, my] = part.attack.muzzle;
  return {x:part.x + (mx - .5) * part.width - 4, y:fortressDeck - (1 - my) * part.height,
    vx:Math.cos(radians) * speed, vy:-Math.sin(radians) * speed, w:0, slot:0, age:0,
    defenseId:part.id};
}

function fortressAttackStats(id) {
  const {damage, radius} = fortressStructures().find(part => part.id === id).attack;
  return ['Rail Mortar', Math.round(damage * (fortressHP('power') ? 1 : missionDefinition().powerMultiplier)), radius];
}

function chooseFortressAttack(defense) {
  const target = units[0];
  const guns = fortressStructures().filter(part => part.attack && fortressHP(part.id) > 0)
    .sort((a, b) => b.attack.damage - a.attack.damage);
  if (!guns.length) return null;
  const profile = aiDifficulty();
  const bodies = collisionBodies();
  const terrainTop = Math.min(...terrain);
  let best = null;
  let bestScore = -Infinity;
  for (const part of guns) {
    const [, damage, radius] = fortressAttackStats(part.id);
    const state = {unit:defense, min:95, max:177, terrainTop, bodies, launch:(angle, power) => fortressLaunch(part, angle, power)};
    const consider = (angle, power) => {
      const hit = predictAIContact(state, angle, power);
      const distance = Math.hypot(target.x - hit.x, ground(target.x) - 25 - hit.y);
      const value = ballisticImpactDamage(target, hit.x, hit.y, damage, radius, 1, hit.unit === target);
      const friendlyPenalty = hit.structure ? damage * 2 : 0;
      const score = value - friendlyPenalty - distance / 400;
      if (score > bestScore) {
        best = {part, angle, power};
        bestScore = score;
      }
      return hit.unit === target;
    };
    for (let angle = 104; angle <= 174; angle += profile.angleStep) {
      for (let power = 40; power <= 100; power += profile.powerStep) {
        // Sources are ordered by damage. A direct hit already reaches the maximum useful damage.
        if (consider(angle, power)) return best;
      }
    }
    if (best?.part !== part || !profile.refine) continue;
    const {angle, power} = best;
    for (const da of [-profile.refine, 0, profile.refine])
      for (const dp of [-profile.refine, 0, profile.refine])
        consider(clamp(angle + da, 95, 177), clamp(power + dp, 5, 100));
  }
  return best;
}

function takeFortressTurn(defense) {
  const attack = chooseFortressAttack(defense);
  if (!attack) {
    notice = 'Fortress defenses offline';
    finish();
    return;
  }
  const radarFactor = fortressHP('radar') > 0 ? 1 : missionDefinition().radarErrorMultiplier;
  const error = aiDifficulty().error * radarFactor;
  const {part, angle, power} = attack;
  const shot = fortressLaunch(part, clamp(angle + rnd(-error, error), 95, 177),
    clamp(power + rnd(-error, error), 5, 100));
  const profile = weaponProfiles['Rail Mortar'];
  shotVisuals.set(shot, {profile, member:0});
  shots = [shot];
  busy = true;
  playWeaponSound(profile, 'fire');
  notice = part.name + ' · Incoming fire';
  sync();
}

function drawFortressStatus() {
  if (!missionState) return;
  g.save();
  g.textAlign = 'center';
  g.font = 'bold 13px monospace';
  for (const part of fortressStructures()) {
    const hp = fortressHP(part.id);
    if (hp <= 0) continue;
    const y = fortressDeck - part.height - 9;
    const label = part.id.replace(/^turret/, 'turret ').toUpperCase();
    g.lineWidth = 4;
    g.strokeStyle = '#142230';
    g.fillStyle = '#f2fbff';
    g.strokeText(label, part.x, y);
    g.fillText(label, part.x, y);
    g.fillStyle = '#172a36';
    g.fillRect(part.x - 26, y + 4, 52, 4);
    g.fillStyle = fortressShielded() ? '#82ecff' : '#ffc080';
    g.fillRect(part.x - 26, y + 4, 52 * hp / fortressMaxHealth(part), 4);
  }
  g.restore();
}

function updateMissionStatus() {
  $('missionPanel').hidden = !missionState;
  if (!missionState) return;
  $('missionObjective').textContent = missionDefinition().objective;
  $('missionShield').textContent = fortressShielded() ? 'Shield active' : 'Shield offline';
  $('missionComponents').textContent = fortressStructures().map(part => {
    const hp = fortressHP(part.id);
    const status = !hp ? 'Destroyed' : part.attack && !fortressHP('power') ? 'Reduced power' : 'Operational';
    return part.name + ' · ' + (hp ? hp + '/' + fortressMaxHealth(part) + ' HP · ' : '') + status;
  }).join('\n');
}

function validMissionCheckpoint(state) {
  if (state.mode !== 'fortress') return state.mission == null;
  const definition = missionDefinitions.fortress;
  const healthMultiplier = definition.healthMultipliers[checkpointCombatProfile(state.combatProfile)];
  return state.biome === definition.biome && state.mission?.type === 'fortress' &&
    state.units.length === 2 && state.units[0]?.ai === false && state.units[1]?.ai === true && state.units[1].hp === 1 &&
    definition.structures.every(part => {
      const hp = state.mission.health?.[part.id];
      return Number.isInteger(hp) && hp >= 0 && hp <= part.hp * healthMultiplier;
    });
}
