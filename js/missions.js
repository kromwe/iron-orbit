'use strict';

const fortressFloor = 414;
const fortressDeck = 399;
const fortressMechScale = .70;
const fortressEffect = {style: 'energy', color: '#84eaff', tone: 24};
const commandVulnerableEvent = 'COMMAND CENTER VULNERABLE';
const armorBlockedMessage = 'Command center. Neutralize the supporting defenses to deal damage.';

// Collision bands are fractions of the intact sprite, with transparent margins and antennae excluded.
const turretShape = [[.20,.14,.66,.40],[.40,.40,.60,.57],[.12,.57,.82,.89]];
const missionDefinitions = {
  skirmish: {objective: 'Defeat the opposing units'},
  fortress: {
    title: 'Khepri IX · Fortress Assault',
    biome: 'Desert',
    objective: 'Destroy the command center',
    layout: {player: 175, platformStart: 404, platformEnd: 1064, floor: fortressFloor},
    healthMultipliers: {development: 1, standard: 2},
    shieldMultiplier: .72,
    commandUnlockPercent: 60,
    powerMultiplier: .64,
    radarErrorMultiplier: 1.65,
    structures: [
      {id:'radar', name:'Radar tower', x:457, width:68, source:[114,124], seat:[.49,.96], wreckWidth:76, wreckSource:[280,187], hp:55,
        shape:[[.25,.16,.70,.29],[.40,.29,.90,.43],[.24,.44,.72,.70],[.18,.70,.75,.90]]},
      {id:'turretA', name:'Defense turret A', art:'defense-turret', x:541, width:97, source:[145,83], seat:[.54,.92], wreckWidth:91, wreckSource:[280,108], mount:9, hp:65,
        shape:turretShape, attack:{damage:16, radius:43, standby:171, joint:[77,34], seam:33, pivot:[77,17], tip:[144,5.5], cut:[[76,10],[96,6],[145,0],[145,12],[89,23],[76,24]]}},
      {id:'shield', name:'Shield generator', art:'shield-generator', x:625, width:113, source:[220,103], seat:[.51,.94], wreckWidth:108, wreckSource:[280,100], hp:65,
        shape:[[.36,.25,.65,.42],[.20,.42,.79,.58],[.14,.58,.86,.90]]},
      {id:'command', name:'Command center', art:'command-center', x:734, width:166, source:[285,147], seat:[.50,.88], wreckWidth:159, wreckSource:[280,101], mount:12, hp:120,
        shape:[[.37,.18,.65,.39],[.27,.39,.73,.54],[.18,.54,.81,.66],[.12,.66,.87,.91]]},
      {id:'power', name:'Power generator', art:'power-generator', x:835, width:109, source:[280,173], seat:[.50,.95], wreckWidth:107, wreckSource:[280,119], hp:65,
        shape:[[.35,.08,.58,.29],[.20,.29,.82,.52],[.16,.52,.84,.70],[.08,.70,.91,.89]]},
      {id:'turretB', name:'Defense turret B', art:'defense-turret-b', x:915, width:95, source:[148,82], seat:[.55,.92], wreckWidth:89, wreckSource:[280,106], mount:9, hp:65,
        shape:turretShape, attack:{damage:16, radius:43, standby:164, joint:[79,34], seam:33, pivot:[79,17], tip:[147,5], cut:[[78,9],[100,6],[148,0],[148,12],[90,24],[78,24]]}},
      {id:'artillery', name:'Heavy artillery', art:'heavy-artillery', x:1002, width:131, source:[212,129], seat:[.55,.95], wreckWidth:126, wreckSource:[280,136], mount:9, hp:80,
        shape:[[.25,.20,.59,.32],[.20,.32,.53,.65],[.12,.65,.75,.90]],
        attack:{damage:25, radius:56, standby:169, joint:[105,49], seam:47, pivot:[105,32], tip:[211,8], cut:[[104,24],[123,19],[212,0],[212,17],[143,35],[104,44]]}}
    ]
  }
};
let missionState = null;
let missionWarning = false;
const missionEvents = new Set();
const fortressArt = new Map();

function loadMissionArt() {
  const names = new Set(['foundation', 'foundation-light', 'foundation-moderate', 'foundation-heavy',
    'foundation-impact', 'khepri-assault-background']);
  for (const structure of missionDefinitions.fortress.structures) {
    const stem = structure.art || structure.id;
    names.add(stem + '-intact');
    names.add(stem + '-destroyed');
  }
  const artillery = missionDefinitions.fortress.structures.filter(part => part.attack);
  return [...names].map(name => {
    const asset = loadImage('./assets/images/fortress/' + name + (name === 'khepri-assault-background' ? '.webp' : '.png') + '?v=' + environmentAssetVersion);
    fortressArt.set(name, asset.image);
    const part = artillery.find(entry => entry.art + '-intact' === name);
    return part ? asset.ready.then(() => prepareFortressWeaponArt(part, asset.image)) : asset.ready;
  });
}

function missionDefinition() {
  return missionDefinitions[missionState?.type || 'skirmish'];
}

let placedFortressParts = [];

function fortressStructures() {
  return missionState ? placedFortressParts : [];
}

// Each construction slot is packed by the footprint of its assigned component.
function placeFortressParts(definition, order) {
  if (!order) return definition.structures;
  const parts = order.map(id => definition.structures.find(part => part.id === id));
  const gap = 5;
  const {platformStart, platformEnd} = definition.layout;
  const footprint = part => Math.max(part.width * part.seat[0], part.wreckWidth / 2) +
    Math.max(part.width * (1 - part.seat[0]), part.wreckWidth / 2);
  const scale = (platformEnd - platformStart - gap * (parts.length + 1)) /
    parts.reduce((total, part) => total + footprint(part), 0);
  let left = platformStart + gap;
  return parts.map(part => {
    const x = left + scale * Math.max(part.width * part.seat[0], part.wreckWidth / 2);
    left += scale * footprint(part) + gap;
    return {...part, x, width:part.width * scale, wreckWidth:part.wreckWidth * scale};
  });
}

function generateFortressOrder(parts) {
  const guns = parts.filter(part => part.attack);
  const first = guns[Math.floor(Math.random() * guns.length)];
  const rest = parts.filter(part => part !== first).map(part => part.id);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i],rest[j]] = [rest[j],rest[i]];
  }
  return [first.id,...rest];
}

function fortressHP(id) {
  return missionState.health[id];
}

function fortressMaxHealth(structure, definition = missionDefinition()) {
  return Math.round(structure.hp*definition.healthMultipliers[battleProfile]*(missionState?.fortification??1));
}

function fortressShielded() {
  return fortressHP('shield') > 0;
}

function supportingFortressDamage() {
  let maximum = 0;
  let remaining = 0;
  for (const part of fortressStructures()) {
    if (part.id === 'command') continue;
    maximum += fortressMaxHealth(part);
    remaining += fortressHP(part.id);
  }
  return 100 * (maximum - remaining) / maximum;
}

function commandThresholdReached() {
  return supportingFortressDamage() >= missionDefinition().commandUnlockPercent;
}

let protectedHitPending = false;

function settleFortressAttack() {
  if (!missionState.commandUnlocked && commandThresholdReached()) {
    missionState.commandUnlocked = true;
    missionEvents.add(commandVulnerableEvent);
    if(typeof combatComputer!=='undefined'){
      combatComputer.discard('tactical:fortress-protected');
      combatComputer.tactical('fortress-vulnerable','Enemy command center vulnerable.',4);
    }
  } else if (!missionState.commandUnlocked && protectedHitPending && !missionState.armorNoticeSeen) {
    missionState.armorNoticeSeen = true;
    if(typeof combatComputer!=='undefined')combatComputer.tactical('fortress-protected',
      'Command center protected. Neutralize enemy defenses first.',3);
    queueTacticalInfo('TARGET PROTECTED', armorBlockedMessage, '#ffb477', '◇');
  }
  protectedHitPending = false;
}

function showArmorBlock(part, x, y) {
  if (!missionState.armorNoticeSeen) protectedHitPending = true;
  const frame = fortressFrame(part);
  effects.push({x:clamp(x, frame.x + 6, frame.x + frame.width - 6),
    y:clamp(y, frame.y + 6, frame.y + frame.height - 6),
    w:3, profile:fortressEffect, r:31, age:0, life:24});
  playWeaponSound(fortressEffect, 'impact');
}

function resetMission(type = 'skirmish', saved = null, randomize = false, fortification = saved?.fortification??1) {
  protectedHitPending = false;
  missionEvents.clear();
  missionWarning = false;
  resetFortressVisuals();
  fortressAiming = null;
  fortressWeaponPoses.clear();
  fortressAimLimits.clear();
  const definition = missionDefinitions[type];
  const layoutOrder = saved?.layoutOrder ?? (randomize && definition.structures ? generateFortressOrder(definition.structures) : null);
  placedFortressParts = definition.structures ? placeFortressParts(definition,layoutOrder) : [];
  missionState = definition.structures ? {
    layoutOrder, nextGunId: saved?.nextGunId ?? placedFortressParts.filter(part=>part.attack)[saved?.nextGun ?? 0]?.id,
    type,...(fortification!==1?{fortification}:{}),
    restingGunAngles:Object.fromEntries(placedFortressParts.filter(part=>part.attack).map(part=>
      [part.id,saved?.restingGunAngles?.[part.id]??(saved?part.attack.standby:180)])),
    commandUnlocked: false,
    armorNoticeSeen: false,
    marks: [],
    health: Object.fromEntries(definition.structures.map(part => [part.id,
      Math.round(part.hp*definition.healthMultipliers[battleProfile]*fortification)]))
  } : null;
  fortressCollisionBodies = placedFortressParts.map(makeFortressCollisionBody);
  if (layoutOrder) fortressDome(foundationBounds());
}

// This seat participates in turn scheduling only. Structures own all enemy health and geometry.
function fortressTurnSlot() {
  return {x:fortressStructures().at(-1).x, t:0, hp:1, max:1, credits:0,
    ammo:[999,0,0,0], ai:true, angle:180, facing:-1, power:65};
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
  $('storyText').textContent = definition.objective + '. Radar guides the defenses. Take out the shield generator to remove damage protection. Separately, cutting power weakens both turrets and the heavy cannon. Destroy weapons to stop their fire. The command center stays protected until you remove ' + definition.commandUnlockPercent + '% of the six supporting structures’ combined health. The salvo that reaches the threshold exposes it for the next attack. Your Rail Mortar has unlimited ammunition.';
  scene(definition.biome, 1);
  $('scene').getContext('2d').drawImage(fortressArt.get('khepri-assault-background'), 0, 0, 1100, 360);
  $('storyA').textContent = 'DEPLOY';
  $('storyA').onclick = () => {
    if ($('story').hidden) return;
    $('story').hidden = true;
    deploy(false,'fortress');
  };
  $('storyB').hidden = true;
  $('storyB').onclick = null;
}

function fortressFrame(part, wreck = null) {
  const [sourceWidth,sourceHeight] = wreck ? [wreck.naturalWidth,wreck.naturalHeight] : part.source;
  const width = wreck ? part.wreckWidth : part.width;
  const height = width * sourceHeight / sourceWidth;
  const [anchor,base] = wreck ? (part.wreckSeat || [.5,.98]) : part.seat;
  return {x:part.x - width * anchor, y:fortressDeck - (part.mount || 0) - height * base, width, height};
}

function fortressDamageCenter(part) {
  const frame = fortressFrame(part);
  return {x:part.x, y:frame.y + frame.height * .62};
}

let fortressCollisionBodies = [];

function makeFortressCollisionBody(part) {
  const frame = fortressFrame(part);
  // The broad phase uses the full registered sprite. Collision polygons use solid armor bands.
  const x = frame.x + frame.width / 2;
  const bottom = frame.y + frame.height;
  return {
    structure:part, x, y:bottom, facing:part.attack ? -1 : 1, width:frame.width, height:frame.height,
    pieces:part.shape.map(([l,t,r,b]) => {
      const left = (l - .5) * frame.width, right = (r - .5) * frame.width;
      const top = (t - 1) * frame.height, end = (b - 1) * frame.height;
      return [[left,top],[right,top],[right,end],[left,end]];
    })
  };
}

function structureBodies() {
  return fortressCollisionBodies.filter(body => fortressHP(body.structure.id) > 0);
}

function recordFortressDestruction(ids, shieldLost) {
  if (!ids.length) return;
  const lines = {
    radar:'Radar tower. Enemy targeting accuracy reduced.',
    power:'Power generator. Enemy weapon damage reduced by 36%.',
    shield:'Shield generator. '+(shieldLost?'Fortress damage protection disabled.':'Protection was already disabled.'),
    turretA:'Defense turret A. Can no longer fire.',
    turretB:'Defense turret B. Can no longer fire.',
    artillery:'Heavy artillery. Can no longer fire.',
    command:'Command center. Fortress objective complete.'
  };
  for (const id of ids) missionEvents.add(lines[id]);
  if(typeof combatComputer==='undefined')return;
  const calls={shield:'Enemy shields offline.',power:'Enemy firepower reduced.',radar:'Enemy targeting accuracy reduced.'};
  for(const id of ['shield','power','radar']){
    if(ids.includes(id))combatComputer.tactical('fortress-'+id,calls[id],id==='shield'?4:3);
  }
  const guns=fortressStructures().filter(part=>part.attack);
  const destroyed=guns.filter(part=>ids.includes(part.id));
  if(!destroyed.length)return;
  if(guns.some(part=>fortressHP(part.id)>0)){
    for(const part of destroyed)combatComputer.tactical('fortress-gun-'+part.id,'Enemy firepower weakened.');
  }else{
    combatComputer.discard('tactical:fortress-gun-');
    combatComputer.tactical('fortress-weapons-offline','Enemy weapons offline.',4);
  }
}

function fortressAdjustedDamage(part, amount, shielded) {
  return Math.min(fortressHP(part.id), Math.round(amount * (shielded ? missionDefinition().shieldMultiplier : 1)));
}

function fortressPartProtected(part) {
  return part.id === 'command' && !missionState.commandUnlocked;
}

function damageFortress(attacker, x, y, amountFor) {
  if (!missionState) return 0;
  const shielded = fortressShielded();
  const defense = units[1];
  let total = 0;
  const destroyedIds = [];
  for (const part of fortressStructures()) {
    const hp = fortressHP(part.id);
    if (hp <= 0) continue;
    const {amount, direct} = amountFor(part);
    const hit = fortressAdjustedDamage(part, amount, shielded);
    if (hit <= 0) continue;
    if (fortressPartProtected(part)) {
      showArmorBlock(part, x, y);
      continue;
    }
    missionState.health[part.id] -= hit;
    total += hit;
    const destroyed = hp === hit;
    if (attacker !== defense) {
      attacker.credits += hit;
      // A salvo earns the existing hit charge once. Each actual destruction earns the usual bonus.
      chargeOrbital(attacker, {hp: hp - hit}, direct, hit);
    }
    const frame = fortressFrame(part);
    const center = frame.y + frame.height * .50;
    showDamageLabel(part.id,{x: part.x, y: center, hit, life: 80, color: shielded ? '#86eaff' : '#ffc080'});
    if (shielded || destroyed) {
      effects.push({x: clamp(x, frame.x + frame.width * .18, frame.x + frame.width * .82),
        y: clamp(y, frame.y + 5, frame.y + frame.height * .78), w:destroyed ? 1 : 3,
        profile:destroyed ? weaponProfiles['Rail Mortar'] : fortressEffect,
        r:destroyed ? 36 : 25, age:0, life:destroyed ? 32 : 23});
    }
    if (destroyed) {
      destroyedIds.push(part.id);
      recordFortressBurst(part);
      markFoundation(part.x, fortressDeck + 16, 40);
    }
  }
  if (shielded && total > 0) recordShieldRipple(x, y);
  const shieldLost = shielded && !fortressShielded();
  if (shieldLost) fortressShieldCollapse = mechVisualTime();
  recordFortressDestruction(destroyedIds,shieldLost);
  if(destroyedIds.includes('command')&&typeof cancelFortressAircraftAttacks==='function')
    cancelFortressAircraftAttacks();
  if (total > 0) updateMissionStatus();
  return total;
}

function fortressBallisticDamage(attacker, shot, directHit, damage, radius, splash) {
  markFoundation(directHit?.x ?? shot.x, directHit ? fortressDeck + 9 : shot.y, radius * .67);
  return damageFortress(attacker, shot.x, shot.y, part => {
    const direct = part.id === directHit?.id;
    const {x,y} = fortressDamageCenter(part);
    const distance = Math.hypot(x - shot.x, y - shot.y);
    const amount = direct ? damage : damage * splash * Math.max(0, 1 - distance / splashReach(radius));
    return {amount, direct};
  });
}

function fortressOrbitalAmounts(x) {
  return structureBodies().flatMap(body=>{
    if(!orbitalBodyIntersects(body,x))return [];
    const part=body.structure;
    const base=Math.min(battleProfile==='standard'?118:53,fortressMaxHealth(part)*.44);
    return [{part,amount:Math.max(1,base*orbitalFalloff(Math.abs(part.x-x)))}];
  });
}

function fortressOrbitalDamage(attacker,x) {
  if(!missionState)return 0;
  markFoundation(x,fortressDeck+18,61);
  const amounts=new Map(fortressOrbitalAmounts(x).map(({part,amount})=>[part.id,amount]));
  return damageFortress(attacker,x,fortressDeck,part=>({amount:amounts.get(part.id)??0,direct:false}));
}

function fortressOrbitalContacts(x) {
  const shielded=fortressShielded();
  return fortressOrbitalAmounts(x).map(({part,amount})=>{
    const hit=fortressAdjustedDamage(part,amount,shielded);
    const blocked=fortressPartProtected(part);
    return {part,blocked,damage:blocked?0:hit};
  });
}

function missionOutcome() {
  if (!missionState) return null;
  if (units[0].hp <= 0) return 'defeat';
  if (fortressHP('command') === 0) return 'victory';
  return 'active';
}

const fortressWeaponPoses = new Map();
const fortressAimLimits = new Map();
let fortressAiming = null;
const fortressAimTicks = 26;
const fortressReturnTicks = 42;

function fortressWeaponMount(part) {
  const frame = fortressFrame(part);
  const scale = frame.width / part.source[0];
  const {joint,pivot,tip} = part.attack;
  return {x:frame.x + frame.width - joint[0] * scale,y:frame.y + joint[1] * scale,scale,
    barrelAngle:Math.atan2(tip[1] - pivot[1], tip[0] - pivot[0])};
}

// Bitmap and projectile origin share this mirrored sprite-space transform.
function fortressWeaponTransform(part, angle) {
  const {x,y,scale,barrelAngle}=fortressWeaponMount(part);
  const rotation=Math.PI-angle*Math.PI/180+barrelAngle;
  const cos=Math.cos(rotation)*scale, sin=Math.sin(rotation)*scale;
  return {x,y,a:-cos,b:-sin,c:-sin,d:cos};
}

function fortressWeaponPoint(part, transform, [px,py]) {
  const dx=px-part.attack.joint[0], dy=py-part.attack.joint[1];
  return {x:transform.x+dx*transform.a+dy*transform.c,
    y:transform.y+dx*transform.b+dy*transform.d};
}

function fortressMuzzle(part, angle) {
  const point=fortressWeaponPoint(part,fortressWeaponTransform(part,angle),part.attack.tip);
  const radians=angle*Math.PI/180;
  return {...point,dx:Math.cos(radians),dy:-Math.sin(radians)};
}

function fortressRestingAngle(part) {
  return missionState?.restingGunAngles?.[part.id]??part.attack.standby;
}

function fortressWeaponPose(part) {
  const standby=fortressRestingAngle(part);
  const pose=fortressWeaponPoses.get(part.id);
  if (!pose) return {angle:standby};
  if (pose.fired === undefined) return pose;
  const age=mechVisualTime()-pose.fired;
  const t=age<=14?0:windMotionReduced()?1:clamp((age-14)/fortressReturnTicks,0,1);
  return {...pose,angle:pose.angle+(standby-pose.angle)*t*t*(3-2*t)};
}

function fortressLaunch(part, angle, power) {
  const muzzle = fortressMuzzle(part, angle);
  const speed = power * projectileTuning.speedPerPower;
  return {x:muzzle.x, y:muzzle.y, vx:muzzle.dx * speed, vy:muzzle.dy * speed,
    w:0, slot:0, age:0, defenseId:part.id};
}

function fortressBarrelFits(part, angle, dome) {
  const transform=fortressWeaponTransform(part,angle);
  return part.attack.cut.every(point => {
    const {x,y}=fortressWeaponPoint(part,transform,point);
    const ratio = (x - dome.x) / dome.rx;
    return Math.abs(ratio) < 1 && y >= shieldDomePoint(dome,Math.acos(ratio))[1] + 1 && y <= dome.y;
  });
}

function fortressFiringRange(part) {
  if (!fortressAimLimits.has(part)) {
    const dome = fortressDome(foundationBounds());
    let min = missionState.layoutOrder ? 95 : 177;
    while (min > 95 && fortressBarrelFits(part,min - 1,dome)) min--;
    fortressAimLimits.set(part,[min,177]);
  }
  return fortressAimLimits.get(part);
}

function fortressRadarErrorFactor() {
  return fortressHP('radar') > 0 ? 1 : missionDefinition().radarErrorMultiplier;
}

function fortressAttackStats(id) {
  const {damage, radius} = fortressStructures().find(part => part.id === id).attack;
  return ['Rail Mortar', Math.round(damage * (fortressHP('power') ? 1 : missionDefinition().powerMultiplier)), radius];
}

function chooseFortressAttack(defense) {
  const target = units[0];
  const guns = fortressStructures().filter(part => part.attack);
  const start = Math.max(0,guns.findIndex(part=>part.id===missionState.nextGunId));
  const ordered = guns.slice(start).concat(guns.slice(0,start));
  const next = ordered.find(part => fortressHP(part.id) > 0);
  if (!next) return null;
  const profile = aiDifficulty();
  const bodies = collisionBodies();
  const terrainTop = Math.min(...terrain);
  let best = null;
  let bestScore = -Infinity;
  for (const part of [next]) {
    const [, damage, radius] = fortressAttackStats(part.id);
    const [min,max] = fortressFiringRange(part);
    const state = {unit:defense, min, max, terrainTop, bodies, launch:(angle, power) => fortressLaunch(part, angle, power)};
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
    for (let angle = Math.max(104,min); angle <= max; angle += profile.angleStep) {
      for (let power = 40; power <= 100; power += profile.powerStep) {
        // A direct hit reaches the selected gun’s maximum useful damage.
        if (consider(angle, power)) return best;
      }
    }
    if (best?.part !== part || !profile.refine) continue;
    const {angle, power} = best;
    for (const da of [-profile.refine, 0, profile.refine])
      for (const dp of [-profile.refine, 0, profile.refine])
        consider(clamp(angle + da, min, max), clamp(power + dp, 5, 100));
  }
  return best;
}

function takeFortressTurn(defense) {
  if (paused || busy || over || windWarning) return;
  const attack = chooseFortressAttack(defense);
  if (!attack) {
    notice = 'Fortress defenses offline';
    finish();
    return;
  }
  const radarFactor = fortressRadarErrorFactor();
  const error = aiDifficulty().error * radarFactor;
  const {part, angle, power} = attack;
  const [min,max] = fortressFiringRange(part);
  let target = clamp(angle + rnd(-error, error), min, max);
  let shotPower = clamp(power + rnd(-error, error), 5, 100);
  if (missionState.layoutOrder) {
    const state = {unit:defense, min, max, terrainTop:Math.min(...terrain),
      bodies:collisionBodies(), launch:(bearing, output) => fortressLaunch(part,bearing,output)};
    if (predictAIContact(state,target,shotPower).structure) {
      target = angle;
      shotPower = power;
    }
  }
  const initial = fortressWeaponPose(part).angle;
  fortressAiming = {part,initial,target,power:shotPower,age:0};
  busy = true;
  notice = part.name + ' · Aiming';
  if (windMotionReduced()) launchFortressAttack();
  sync();
}

function tickFortressAim() {
  if (paused || !fortressAiming) return;
  const {part,initial,target} = fortressAiming;
  if (!fortressHP(part.id)) {
    fortressAiming = null;
    return;
  }
  const progress = ++fortressAiming.age / fortressAimTicks;
  if (progress >= 1 || windMotionReduced()) {
    launchFortressAttack();
    return;
  }
  const ease = progress ** 2 * (3 - 2 * progress);
  fortressWeaponPoses.set(part.id,{angle:initial + (target - initial) * ease});
}

function launchFortressAttack() {
  const {part,target,power} = fortressAiming;
  fortressAiming = null;
  const shot = fortressLaunch(part,target,power);
  const guns = fortressStructures().filter(component => component.attack);
  const index = guns.findIndex(gun=>gun.id===part.id);
  missionState.nextGunId = guns[(index + 1) % guns.length].id;
  const profile = weaponProfiles['Rail Mortar'];
  if(missionState.restingGunAngles)missionState.restingGunAngles[part.id]=part.attack.standby;
  fortressWeaponPoses.set(part.id,{angle:target, fired:mechVisualTime()});
  shotVisuals.set(shot, {profile, member:0});
  shots = [shot];
  playWeaponSound(profile, 'fire');
  notice = part.name + ' · Incoming fire';
  updateCombatStatus();
  $('log').textContent = notice;
}

function fortressFactionId(){
  return units[1]?.factionId??'crimson-dominion';
}

function drawFortressStatus() {
  if (!missionState || fortressSceneryWrecked()) return;
  for (const part of fortressStructures()) {
    const hp = fortressHP(part.id);
    if (hp <= 0) continue;
    const command = part.id === 'command';
    const locked = command && !missionState.commandUnlocked;
    const label = command ? 'COMMAND · ' + (locked ? 'PROTECTED' : 'VULNERABLE') : part.name.toUpperCase();
    drawTacticalLabel(part, part.x, fortressFrame(part).y - 5, label, hp, fortressMaxHealth(part), false, locked, false, '', command && !locked, fortressFactionId());
  }
}

function updateMissionStatus() {
  $('missionPanel').hidden = !missionState;
  if (!missionState) return;
  const threshold = missionDefinition().commandUnlockPercent;
  const progress = supportingFortressDamage();
  const destroyed = fortressHP('command') === 0;
  const exposed = missionState.commandUnlocked;
  const holdout=destroyed&&!over&&(units.slice(2).some(unit=>unit.hp>0)||
    (typeof activeAircraftThreat==='function'&&activeAircraftThreat()));
  $('missionObjective').textContent = holdout ? 'COMMAND CENTER DESTROYED — ELIMINATE REMAINING HOSTILES' :
    destroyed ? 'COMMAND CENTER DESTROYED' :
    exposed ? 'COMMAND CENTER VULNERABLE — DESTROY COMMAND CENTER' :
      'COMMAND CENTER PROTECTED — FORTRESS DAMAGE ' + Math.floor(progress) + '% / ' + threshold + '%';
  const meter = $('missionArmorProgress');
  meter.hidden = exposed || destroyed;
  meter.max = threshold;
  meter.value = Math.min(threshold, progress);
  $('missionShield').textContent = fortressShielded() ? 'Shield active' : 'Shield offline';
  $('missionComponents').textContent = fortressStructures().map(part => {
    const hp = fortressHP(part.id);
    const status = !hp ? 'Destroyed' : part.id === 'command' && !exposed ? 'Protected' : part.attack && !fortressHP('power') ? 'Reduced power' : 'Operational';
    return part.name + ' · ' + (hp ? hp + '/' + fortressMaxHealth(part) + ' ARMOUR · ' : '') + status;
  }).join('\n');
}

function validMissionCheckpoint(state) {
  const campaignFortress=state.mode==='campaign'&&state.mission?.type==='fortress'&&
    state.campaign&&(state.campaign.sector?campaignUsesFortress(state.campaign,state.round):
      state.round===campaignFortressChapter(state.campaign.length));
  if (state.mode !== 'fortress' && !(state.mode === 'arcade' && arcadeCycle(state.round) === 5) && !campaignFortress)
    return state.mission == null;
  const definition = missionDefinitions.fortress;
  const order = state.mission?.layoutOrder;
  if (order != null && (!Array.isArray(order) || order.length !== definition.structures.length ||
      !definition.structures.some(part => part.id === order[0] && part.attack) ||
      !definition.structures.every(part => order.includes(part.id)))) return false;
  const restingAngles=state.mission?.restingGunAngles;
  if(restingAngles!==undefined&&(!restingAngles||typeof restingAngles!=='object'||Array.isArray(restingAngles)||
      Object.entries(restingAngles).some(([id,angle])=>!definition.structures.some(part=>
        part.id===id&&part.attack&&(angle===180||angle===part.attack.standby)))))return false;
  const nextGunId = state.mission?.nextGunId;
  if (nextGunId !== undefined && !definition.structures.some(part=>part.attack && part.id===nextGunId)) return false;
  const nextGun = state.mission?.nextGun;
  if (nextGun !== undefined && (!Number.isInteger(nextGun) || nextGun < 0 || nextGun >= 3)) return false;
  const healthMultiplier = definition.healthMultipliers[checkpointCombatProfile(state.combatProfile)];
  const regional=state.mode==='campaign'?state.campaign?.sector?.missions?.[state.round-1]?.regional:null;
  const fortification=regional?.fortification??1;
  return (state.mission?.fortification??1)===fortification&&state.biome === definition.biome && state.mission?.type === 'fortress' &&
    state.units.length<=6&&state.units.slice(2).every(unit=>typeof groundVehicle==='function'&&groundVehicle(unit)) &&
    state.units[0]?.ai === false && state.units[1]?.ai === true &&
    (state.units[1].hp===1||(state.units[1].hp===0&&state.mission.health?.command===0)) &&
    (state.mission.commandUnlocked === undefined || typeof state.mission.commandUnlocked === 'boolean') &&
    (state.mission.armorNoticeSeen === undefined || typeof state.mission.armorNoticeSeen === 'boolean') &&
    definition.structures.every(part => {
      const hp = state.mission.health?.[part.id];
      return Number.isInteger(hp) && hp >= 0 && hp <= Math.round(part.hp*healthMultiplier*fortification);
    });
}
