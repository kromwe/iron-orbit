'use strict';

let pendingAI = null;
let enemyAim = null;
const enemyAimTicks = 10;

function cancelAI() {
  if (pendingAI?.timer != null) clearTimeout(pendingAI.timer);
  pendingAI = null;
  enemyAim = null;
}

function pauseAI() {
  if (pendingAI?.timer == null) return;
  clearTimeout(pendingAI.timer);
  pendingAI.timer = null;
  pendingAI.remaining = Math.max(0, pendingAI.due - performance.now());
}

function resumeAI() {
  if (paused || windWarning || typeof reinforcementArrivalPending==='function'&&reinforcementArrivalPending() || !pendingAI || pendingAI.timer != null) return;

  const job = pendingAI;
  job.due = performance.now() + job.remaining;
  const timer = setTimeout(() => {
    if (pendingAI !== job || job.timer !== timer || paused) return;
    pendingAI = null;
    const rotation=typeof rotatingTurns!=='undefined'&&rotatingTurns;
    const air=rotation&&activeRotatingAirTurn();
    if(job.token!==token||job.turn!==turn||over||busy&&!air||!units[turn]||reserveTransitionActive())return;
    if(air){
      if(!beginAircraftTurn(Math.random,true)){
        busy=false;
        finish(false,{airAction:false});
      }
      return;
    }
    if(!units[turn].ai)return;
    if (!rotation&&typeof beginAircraftTurn==='function'&&beginAircraftTurn()) return;
    if (mode==='aircraft-test'||typeof campaignGuideHoldAI==='function'&&campaignGuideHoldAI(units[turn])) finish();
    else takeAITurn(units[turn], true);
  }, job.remaining);
  job.timer = timer;
}

function reserveTransitionActive(){
  return typeof reserveDeployment!=='undefined'&&Boolean(reserveDeployment);
}

function schedule() {
  cancelAI();
  const air=typeof activeRotatingAirTurn==='function'&&activeRotatingAirTurn();
  if (windWarning || over || typeof reinforcementArrivalPending==='function'&&reinforcementArrivalPending() || reserveTransitionActive() || !units[turn] || (!air&&!units[turn].ai) ||
      (typeof battleAssetsPending!=='undefined'&&battleAssetsPending)) return;
  pendingAI = {token, turn, remaining: 800, due: 0, timer: null};
  resumeAI();
}

const aiProfiles = {
  Easy: {angleStep: 12, powerStep: 10, error: 13, shortlist: 4, refine: 0, thrift: 32, tactical: .25},
  Medium: {angleStep: 8, powerStep: 7, error: 5, shortlist: 6, refine: 2, thrift: 17, tactical: .75},
  Hard: {angleStep: 6, powerStep: 5, error: 2, shortlist: 7, refine: 3, thrift: 11, tactical: 1}
};
const aiLastAim = new WeakMap();

function aiDifficulty() {
  if(typeof arcadeEncounterBalance==='function'&&arcadeEncounterBalance()){
    const selected=(typeof arcade==='undefined'?null:arcade?.encounter?.ai)??arcadeAILevel(round,()=>.5);
    return {...aiProfiles[selected],error:arcadeEncounterBalance().ai.error[selected]};
  }
  const level = (mode === 'campaign' || mode === 'arcade') ? (round <= 2 ? 'Easy' : round <= 6 ? 'Medium' : 'Hard') : $('diff').value;
  const order = ['Easy','Medium','Hard'];
  const run = mode === 'campaign' && typeof campaign !== 'undefined' ? campaign :
    mode === 'arcade' && typeof arcade !== 'undefined' ? arcade : null;
  return aiProfiles[order[Math.max(order.indexOf(level),order.indexOf(run?.startingDifficulty))]] || aiProfiles.Medium;
}

function attackUtility(attacker, target, damage, profile) {
  const actual = Math.min(damage, target.hp);
  if (!actual) return 0;
  if (target === attacker || (typeof combatHostile==='function'&&!combatHostile(attacker,target))) return -actual * 1.7 - (actual === target.hp ? 110 : 0);
  const opportunity = (1 - target.hp / target.max) * .25 +
    Math.min(.16, (target.failedSystems?.length || 0) * .055) +
    .12 * (1 - Math.min(W,Math.abs(attacker.x - target.x)) / W);
  return actual * (1 + opportunity * profile.tactical) +
    (actual === target.hp ? 24 + 24 * profile.tactical : 0);
}

function predictAIContact(state, angle, power, offset = 0, slot = state.ballisticSlot??0) {
  const facing = aimFacing(state.unit, angle);
  const actual = clamp(angle + offset, state.min, state.max);
  const shot = state.launch ? state.launch(actual, power) : launch(state.unit, actual, power, slot, facing, 0, angle);
  do {
    const x = shot.x, y = shot.y;
    advanceProjectile(shot);
    const hit = traceProjectile(shot, x, y, state.unit, state.bodies, state.terrainTop);
    if (hit) return hit;
  } while (!projectileExpired(shot));
  return {kind: 'exit', x: shot.x, y: shot.y};
}

function preferredAttackUtility(state,target,amount){
  const score=attackUtility(state.unit,target,amount,state.profile);
  return target===state.preferred&&score>0?score*1.45:score;
}

function scoreAIContact(state, contact, slot) {
  if (contact.kind === 'exit') return 0;
  const [name, base, radius] = state.weapons[slot];
  const damage=typeof balancedEnemyDamage==='function'?balancedEnemyDamage(state.unit,slot,base):base;
  const splash = weaponProfiles[name].splash;
  let score = 0;
  if (contact.unit?.aircraftId) score += preferredAttackUtility(state,contact.unit,damage);
  for (const unit of state.living) {
    const amount = campaignEnemyDamage(state.unit, ballisticImpactDamage(unit, contact.x, contact.y, damage, radius, splash, contact.unit === unit, Boolean(state.unit.vehicleId)));
    score += preferredAttackUtility(state,unit,amount);
  }
  return score;
}

function shortlistAIAims(state) {
  const {profile, min, max, powerLimit, unit, enemies} = state;
  const ranked = [];
  const tried = new Set();
  function consider(angle, power) {
    angle = clamp(angle, min, max);
    power = clamp(power, 5, powerLimit);
    const key = angle + ':' + power;
    if (tried.has(key)) return;
    tried.add(key);
    const hit = predictAIContact(state, angle, power);
    const proximity = Math.min(...enemies.map(target => Math.hypot(hit.x - target.x, hit.y - (ground(target.x) - 32))));
    const score = scoreAIContact(state, hit, 0) * 3 - proximity * .14 - (hit.kind === 'exit' ? 20 : 0);
    if (ranked.length === profile.shortlist && score <= ranked.at(-1).score) return;
    ranked.push({angle, power, hit, score});
    ranked.sort((a,b) => b.score - a.score);
    ranked.length = Math.min(ranked.length, profile.shortlist);
  }

  for (let angle = min; angle <= max; angle += profile.angleStep) {
    for (let power = 15; power <= powerLimit; power += profile.powerStep) consider(angle, power);
    consider(angle, powerLimit);
  }
  // Explicit vertical and boundary probes cover one-sided and reduced-power turns.
  for (const angle of [90, max]) for (const power of [15, 45, 65, powerLimit]) consider(angle, power);

  const history = aiLastAim.get(unit);
  const memory=typeof arcadeEncounterBalance==='function'?arcadeEncounterBalance()?.ai:null;
  const stale=history&&memory&&(history.gravity!==gravity||
    Math.abs(wind-history.wind)>memory.windMemory||history.terrainRevision!==(typeof terrainRevision==='undefined'?0:terrainRevision)||
    (history.target&&Math.hypot(history.target.x-history.x,mechBaseY(history.target)-history.y)>memory.targetMemory));
  const previousPath = unit.previousSalvo?.[Math.floor((unit.previousSalvo?.length || 0) / 2)];
  if (history && !stale && previousPath?.points.length && enemies.includes(history.target)) {
    const [x] = previousPath.points.at(-1);
    const sign = Math.sign(history.target.x - unit.x);
    const response = clamp((history.target.x - x) * sign * .06, -9, 9);
    const weather = clamp((wind - history.wind) * sign * 260, -5, 5);
    consider(history.angle, history.power + (response - weather) * profile.tactical * (profile.correction ?? 1));
  }
  for (const seed of ranked.slice(0, profile.refine)) {
    for (const da of [-3, 0, 3]) for (const dp of [-4, 0, 4]) consider(seed.angle + da, seed.power + dp);
  }
  return ranked;
}

function chooseBallisticAttack(state) {
  const {unit, profile, min, max, powerLimit, enemies} = state;
  if (systemOffline(unit, 'targeting')) {
    // Retain the damaged computer’s old fixed estimate and inherent aiming error.
    const fallbackGravityEstimate = .25;
    const target = state.preferred??enemies.reduce((closest, enemy) => Math.abs(enemy.x - unit.x) < Math.abs(closest.x - unit.x) ? enemy : closest);
    return {angle: clamp(target.x > unit.x ? 45 : 135, min, max),
      power: Math.min(powerLimit, Math.sqrt(Math.abs(target.x - unit.x) * fallbackGravityEstimate) / projectileTuning.speedPerPower),
      slot:state.weapons.findIndex((_,slot)=>weaponAvailable(unit,slot)), target};
  }
  const available = state.weapons.map((_, slot) => slot).filter(slot => weaponAvailable(unit, slot));
  const independent=unit.enemyUnitId==='executor';
  if(independent)state={...state,ballisticSlot:available[0]};
  let best;
  for (const aim of shortlistAIAims(state)) {
    const drift = profile.error * .55;
    const nearby = [
      predictAIContact(state, clamp(aim.angle - drift, min, max), clamp(aim.power + drift, 5, powerLimit)),
      predictAIContact(state, clamp(aim.angle + drift, min, max), clamp(aim.power - drift, 5, powerLimit))
    ];
    let split;
    for (const slot of available) {
      const category = state.weapons[slot][4];
      const alternate=independent&&slot!==state.ballisticSlot;
      const hit=alternate?predictAIContact(state,aim.angle,aim.power,0,slot):aim.hit;
      const spread=alternate?[
        predictAIContact(state,clamp(aim.angle-drift,min,max),clamp(aim.power+drift,5,powerLimit),0,slot),
        predictAIContact(state,clamp(aim.angle+drift,min,max),clamp(aim.power-drift,5,powerLimit),0,slot)
      ]:nearby;
      let value = scoreAIContact(state, hit, slot) * .70;
      value += spread.reduce((score, hit) => score + scoreAIContact(state, hit, slot) * .15, 0);
      if (category === 2) {
        split ??= [-7, 7].map(offset => predictAIContact(state, aim.angle, aim.power, offset));
        value += split.reduce((score, hit) => score + scoreAIContact(state, hit, slot) * .64, 0);
      }
      if (category === missileSwarm.category) {
        value = missileSwarm.angleOffsets.reduce((sum, offset, index) => {
          const power = clamp(aim.power + missileSwarm.powerOffsets[index], minimumFiringPower, powerLimit);
          return sum + scoreAIContact(state, predictAIContact(state, aim.angle, power, offset), slot) * .72;
        },0);
      }
      if (weaponConsumesAmmo(unit,slot)) value -= profile.thrift * (unit.ammo[slot] === 1 ? 1.25 : 1);
      value += aim.score * .035;
      if(independent&&slot===0&&hit.unit&&combatHostile(unit,hit.unit))value+=4;
      if (!best || value > best.value) best = {...aim,hit,slot,value,target:hit.unit!==unit?hit.unit:null};
    }
  }
  if (!best.target) best.target = enemies.reduce((closest, enemy) =>
    Math.abs(best.hit.x - enemy.x) < Math.abs(best.hit.x - closest.x) ? enemy : closest);
  return best;
}

function tickEnemyAim() {
  if (paused || !enemyAim) return;
  if (++enemyAim.age < enemyAim.duration && !windMotionReduced()) return;
  const {unit, slot} = enemyAim;
  enemyAim = null;
  busy = false;
  if (unit !== units[turn])return;
  if(weaponAvailable(unit,slot))fire(slot);
  else takeAITurn(unit,true,true);
}

function takeAITurn(u, animate = false, afterMovement = false) {
  if (enemyAim) return;
  if(u.hp<=0){finish();return;}
  if(u.objectiveAsset){
    if(typeof beginCampaignConvoyTurn==='function'&&beginCampaignConvoyTurn(u)){sync();return;}
    finish();return;
  }
  const liveAircraft=typeof aircraftSupport!=='undefined'&&aircraftSupport.active;
  const contactUnits=liveAircraft?[...units,liveAircraft]:units;
  const threatTargets=contactUnits.filter(target=>target.hp>0&&target!==u&&
    (typeof combatHostile!=='function'||combatHostile(u,target)));
  const fortress=typeof missionState!=='undefined'&&missionState;
  if(!threatTargets.length&&!(fortress&&u===units[1])){finish();return;}
  if(!afterMovement&&u.factionId&&typeof chooseFactionTarget==='function'){
    const preferred=chooseFactionTarget(u,threatTargets);
    if(preferred)u.tacticalTarget=tacticalUnitKey(preferred);
  }
  if(!afterMovement&&typeof beginQuadTurn==='function'&&beginQuadTurn(u))return;
  if(!afterMovement&&typeof beginHeavyTurn==='function'&&beginHeavyTurn(u))return;
  if(!afterMovement&&typeof beginEnforcerTurn==='function'&&beginEnforcerTurn(u))return;
  if(!afterMovement&&typeof beginJackalTurn==='function'&&beginJackalTurn(u))return;
  if(!afterMovement&&typeof beginStalkerTurn==='function'&&beginStalkerTurn(u))return;
  if(fortress&&u===units[1])return takeFortressTurn(u);
  const living=units.filter((unit,index)=>unit.hp>0&&(!fortress||index!==1));
  const enemies = (liveAircraft?[...living,liveAircraft]:living).filter(unit =>
    typeof combatHostile==='function'?combatHostile(u,unit):unit!==u);
  const preferred=u.factionId&&typeof tacticalUnitKey==='function'?
    enemies.find(target=>tacticalUnitKey(target)===u.tacticalTarget):null;
  if (!enemies.length || !arsenal(u).some((_,slot)=>weaponAvailable(u,slot))) {
    finish();
    return;
  }

  const baseProfile = aiDifficulty();
  const relief = campaignOpeningRelief();
  const correction = 1 - .30 * relief;
  const behavior=typeof factionCombatBehavior==='function'?factionCombatBehavior(u):null;
  const profile = relief||behavior ? {...baseProfile,
    error:baseProfile.error*(behavior?.error??1)/correction,thrift:baseProfile.thrift*(behavior?.weaponEconomy??1),correction} : baseProfile;
  const [min, max] = aimRange(u);
  const powerLimit = maxFiringPower(u);
  const attack = chooseBallisticAttack({unit:u, living, enemies, preferred, profile, min, max, powerLimit,
    weapons:arsenal(u), bodies:collisionBodies(), terrainTop:Math.min(...terrain)});
  const accuracy=typeof regionalCombatAccuracy==='function'?regionalCombatAccuracy(u):1;
  const error = profile.error / accuracy * (systemOffline(u, 'targeting') ? 1.35 : 1);
  const enforcerFacing=aimFacing(u,u.angle);
  const previous = u.vehicleId ? groundVehicleGunAngle(u,windMotionReduced()) :
    visualWeaponElevation(u,aimFacing(u,u.angle));
  let angle=clamp(attack.angle+rnd(-error,error),min,max);
  let power=clamp(attack.power+rnd(-error,error),5,powerLimit);
  if(u.factionId&&typeof combatHostile==='function'){
    const bodies=collisionBodies();
    const check=(a,p)=>predictAIContact({unit:u,min,max,bodies,terrainTop:Math.min(...terrain),
      launch:(heading,speed)=>launch(u,heading,speed,attack.slot,aimFacing(u,heading))},a,p).unit;
    const intercept=check(angle,power);
    if(intercept&&intercept!==u&&!combatHostile(u,intercept)){
      angle=attack.angle;power=attack.power;
      const planned=check(angle,power);
      if(planned&&planned!==u&&!combatHostile(u,planned)){finish();return;}
    }
  }
  setAimAngle(u,angle,[min,max]);
  u.power=power;
  if(u.factionId&&attack.target&&enemies.includes(attack.target)&&typeof tacticalUnitKey==='function')u.tacticalTarget=tacticalUnitKey(attack.target);
  aiLastAim.set(u, {target:attack.target,angle:u.angle,power:u.power,wind,gravity,
    terrainRevision:typeof terrainRevision==='undefined'?0:terrainRevision,x:attack.target?.x,
    y:attack.target?mechBaseY(attack.target):0});
  if (animate && !windMotionReduced()) {
    // The shot uses the committed solution. Only the drawn barrel interpolates.
    const [lower, upper] = u.facing > 0 ? [0, 90] : [90, 180];
    const from=u.vehicleId||u.facing>0?previous:180-previous;
    enemyAim = {unit:u,enforcerFacing, slot:attack.slot, from:clamp(from, lower, upper), age:0, duration:u.enemyUnitId==='scorpion' ? 42 : u.vehicleId ? groundVehicleAimTicks : Math.round(enemyAimTicks / correction)};
    busy = true;
    sync();
  } else fire(attack.slot);
}
