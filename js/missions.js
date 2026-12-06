'use strict';

const fortressFloor = 414;
const fortressEffect = {style: 'energy', color: '#84eaff', tone: 24};

// Collision bands are fractions of the intact sprite, with transparent margins and antennae excluded.
const turretShape = [[.22,.28,.85,.52],[.31,.52,.72,.72],[.12,.72,.91,1]];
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
      {id:'radar', name:'Radar tower', x:462, width:68, height:69, hp:55,
        shape:[[.32,.09,.69,.32],[.44,.32,.83,.64],[.15,.64,.89,1]]},
      {id:'turretA', name:'Defense turret A', art:'defense-turret', x:550, width:76, height:62, hp:65,
        shape:turretShape, attack:{damage:16, radius:43, muzzle:[.16,.32]}},
      {id:'shield', name:'Shield generator', art:'shield-generator', x:639, width:82, height:60, hp:65,
        shape:[[.18,.47,.86,.69],[.08,.69,.92,1]]},
      {id:'command', name:'Command center', art:'command-center', x:732, width:87, height:60, hp:120,
        shape:[[.34,.39,.67,.58],[.18,.58,.81,.75],[.08,.75,.93,1]]},
      {id:'power', name:'Power generator', art:'power-generator', x:823, width:80, height:55, hp:65,
        shape:[[.21,.28,.52,.51],[.19,.51,.80,.74],[.11,.74,.89,1]]},
      {id:'turretB', name:'Defense turret B', art:'defense-turret', x:907, width:76, height:62, hp:65,
        shape:turretShape, attack:{damage:16, radius:43, muzzle:[.16,.32]}},
      {id:'artillery', name:'Heavy artillery', art:'heavy-artillery', x:1006, width:97, height:52, hp:80,
        shape:[[.37,.25,.77,.59],[.43,.59,.89,.83],[.26,.83,.94,1]],
        attack:{damage:25, radius:56, muzzle:[.12,.19]}}
    ]
  }
};
let missionState = null;
let missionWarning = false;
const missionEvents = new Set();
const fortressArt = new Map();

function loadMissionArt() {
  const names = new Set(['foundation', 'shield-overlay']);
  for (const structure of missionDefinitions.fortress.structures) {
    const stem = structure.art || structure.id;
    names.add(stem + '-intact');
    names.add(stem + '-destroyed');
  }
  return [...names].map(name => {
    const asset = loadImage('./assets/images/fortress/' + name + '.webp?v=' + environmentAssetVersion);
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
  const definition = missionDefinitions[type];
  missionState = definition.structures ? {
    type,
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
  $('storyA').textContent = 'DEPLOY';
  $('storyA').onclick = () => { $('story').hidden = true; deploy(); };
  $('storyB').textContent = 'MAIN MENU';
  $('storyB').onclick = showMenu;
}

const fortressCollisionBodies = missionDefinitions.fortress.structures.map(part => ({
    structure: part, x: part.x, y: fortressFloor, facing: part.attack ? -1 : 1,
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
    const center = fortressFloor - part.height * .42;
    damageLabels.push({x: part.x, y: center, hit, life: 80, color: shielded ? '#86eaff' : '#ffc080'});
    if (shielded || destroyed) {
      effects.push({x: clamp(x, part.x - part.width/3, part.x + part.width/3),
        y: clamp(y, fortressFloor - part.height, fortressFloor - 9), w:destroyed ? 1 : 3,
        profile:destroyed ? weaponProfiles['Rail Mortar'] : fortressEffect,
        r:destroyed ? 36 : 25, age:0, life:destroyed ? 32 : 23});
    }
    if (destroyed) missionEvents.add(part.name + ' destroyed');
  }
  if (shielded && !fortressShielded()) missionEvents.add('Shield disabled');
  return total;
}

function fortressBallisticDamage(attacker, shot, directHit, damage, radius, splash) {
  return damageFortress(attacker, shot.x, shot.y, part => {
    const direct = part === directHit;
    const distance = Math.hypot(part.x - shot.x, fortressFloor - part.height * .38 - shot.y);
    const amount = direct ? damage : damage * splash * Math.max(0, 1 - distance / splashReach(radius));
    return {amount, direct};
  });
}

function fortressOrbitalDamage(attacker, x) {
  if (!missionState) return 0;
  return damageFortress(attacker, x, fortressFloor, part => ({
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
  return {x:part.x + (mx - .5) * part.width - 4, y:fortressFloor - (1 - my) * part.height,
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

function drawFortress() {
  if (!missionState) return;
  const {platformStart, platformEnd} = missionDefinition().layout;
  g.drawImage(fortressArt.get('foundation'), platformStart, fortressFloor - 2, platformEnd - platformStart, 56);
  for (const part of fortressStructures()) {
    const intact = fortressHP(part.id) > 0;
    const image = fortressArt.get((part.art || part.id) + (intact ? '-intact' : '-destroyed'));
    g.save();
    g.translate(part.x, fortressFloor);
    if (part.attack) g.scale(-1, 1);
    g.drawImage(image, -part.width / 2, -part.height, part.width, part.height);
    g.restore();
  }
  if (fortressShielded()) {
    g.save();
    g.globalAlpha = .38;
    g.drawImage(fortressArt.get('shield-overlay'), platformStart, fortressFloor - 106, platformEnd - platformStart, 113);
    g.restore();
  }
}

function drawFortressStatus() {
  if (!missionState) return;
  g.save();
  g.textAlign = 'center';
  g.font = 'bold 13px monospace';
  for (const part of fortressStructures()) {
    const hp = fortressHP(part.id);
    if (hp <= 0) continue;
    const y = fortressFloor - part.height - 12;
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
