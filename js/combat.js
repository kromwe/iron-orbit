'use strict';

const shotVisuals = new WeakMap();
let firingVisual = null;

// The return uses the ground turret's 32-tick easing. Hold the committed
// angle through the last emitted round and its recoil and flash window.
const mechWeaponReturnTicks=32, mechWeaponAimTicks=12, mechWeaponRecoilTicks=20;
let mechWeaponPoses=new WeakMap();

function resetMechWeaponPoses() { mechWeaponPoses=new WeakMap(); }

function mechWeaponClock() {
  return typeof mechVisualTick==='number'?mechVisualTick:0;
}

function visualWeaponElevation(unit,facing) {
  const pose=mechWeaponPoses.get(unit);
  const selected=facing>0?unit.angle:180-unit.angle;
  if(!pose)return selected;
  const reduced=typeof windMotionReduced==='function'&&windMotionReduced();
  const now=mechWeaponClock();
  if(pose.kind==='salvo'&&now<=pose.start)return pose.from;
  const duration=pose.kind==='aim'?mechWeaponAimTicks:mechWeaponReturnTicks;
  const t=reduced?1:clamp((now-pose.start)/duration,0,1);
  return pose.from+(pose.to-pose.from)*t*t*(3-2*t);
}

function mechWeaponVisualAngle(unit,facing=aimFacing(unit,unit.angle)) {
  if(directPlayerWeaponAim(unit))return unit.angle;
  if(typeof enemyAim!=='undefined'&&enemyAim?.unit===unit){
    const {from,age,duration}=enemyAim;
    const t=clamp(age/duration,0,1);
    return from+(unit.angle-from)*t*t*(3-2*t);
  }
  const elevation=visualWeaponElevation(unit,facing);
  return facing>0?elevation:180-elevation;
}

function directPlayerWeaponAim(unit) {
  return !unit.ai&&(unit.t===3||unit.t===4);
}

function aimMechWeapon(unit,from) {
  if(unit.vehicleId||directPlayerWeaponAim(unit))return;
  const facing=aimFacing(unit,unit.angle);
  const target=facing>0?unit.angle:180-unit.angle;
  const current=mechWeaponPoses.get(unit);
  if(current?.kind==='aim'&&current.to===target)return;
  mechWeaponPoses.set(unit,{kind:'aim',from,to:target,start:mechWeaponClock()});
}

function beginMechWeaponSalvo(unit,delayed) {
  if(unit.vehicleId)return;
  if(!unit.ai){mechWeaponPoses.delete(unit);return;}
  const elevation=unit.facing>0?unit.angle:180-unit.angle;
  mechWeaponPoses.set(unit,{kind:'salvo',from:elevation,to:0,delayed,
    start:delayed?Infinity:mechWeaponClock()+mechWeaponRecoilTicks});
}

function noteMechWeaponLaunch(unit) {
  const pose=mechWeaponPoses.get(unit);
  if(pose?.kind==='salvo'&&pose.delayed>0&&--pose.delayed===0)
    pose.start=mechWeaponClock()+mechWeaponRecoilTicks;
}

const damageLabelTracks=new Map();
const impactLabelUntil=new Map();
const damageLabelStep=.45;
const damageLabelTop=74;
const damageLabelGap=22;
let damageLabelTick=0;

function damageLabelClear(previous,next) {
  if(!previous||previous.life<0)return true;
  // Keep clearance through the earlier label's last frame, even at the HUD clamp.
  const steps=Math.min(previous.life,next.life);
  return Math.max(damageLabelTop,next.y-steps*damageLabelStep)-
    Math.max(damageLabelTop,previous.y-steps*damageLabelStep)>=damageLabelGap;
}

function showDamageLabel(target,label,impact=false) {
  let track=damageLabelTracks.get(target);
  if(!track){track={last:null,pending:[]};damageLabelTracks.set(target,track);}
  if(impact)impactLabelUntil.set(target,damageLabelTick+label.life);
  if(track.pending.length||!damageLabelClear(track.last,label)){
    track.pending.push(label);
  }else{
    track.last=label;
    damageLabels.push(label);
  }
}

function tickDamageLabels() {
  damageLabelTick++;
  damageLabels=damageLabels.filter(label=>label.life-->0);
  for(const label of damageLabels)label.y=Math.max(damageLabelTop,label.y-damageLabelStep);
  for(const [target,track] of damageLabelTracks){
    const next=track.pending[0];
    if(next&&damageLabelClear(track.last,next)){
      track.last=track.pending.shift();
      damageLabels.push(track.last);
    }
    if(!track.pending.length&&track.last.life<0)damageLabelTracks.delete(target);
  }
  for(const [target,deadline] of impactLabelUntil)if(deadline<=damageLabelTick)impactLabelUntil.delete(target);
}

function resetDamageLabels() {
  damageLabels=[];
  damageLabelTracks.clear();
  impactLabelUntil.clear();
  damageLabelTick=0;
}

function impactLabelDelay(unit) {
  const remaining=(impactLabelUntil.get(unit)??0)-damageLabelTick;
  impactLabelUntil.delete(unit);
  return remaining>0?Math.min(38,remaining)+2:0;
}

function arsenal(unit) {
  if(typeof quadMech==='function'&&quadMech(unit))return quadArsenal(unit);
  if(typeof heavyMech==='function'&&heavyMech(unit))return heavyArsenal(unit);
  if(typeof isEnforcer==='function'&&isEnforcer(unit))return [railMortar,loadouts[3][0]];
  const vehicle = typeof groundVehicle === 'function' && groundVehicle(unit);
  return vehicle ? [groundVehicleWeapon(vehicle)] : [railMortar,...loadouts[unit.t]];
}
function gun(unit, slot) { return arsenal(unit)[slot]; }

function biomeGravity(name) {
  return projectileTuning.referenceGravity * environmentDefinitions[name].gravity;
}

function ground(x) {
  const position = clamp(x, 0, W - 1);
  const left = Math.floor(position);
  const fraction = position - left;
  return fraction ? terrain[left] + (terrain[left + 1] - terrain[left]) * fraction : terrain[left];
}

// Neutral sole positions from the chassis registrations, in battlefield pixels.
const mechSoleOffsets={
  stalker:[-24,28],jackal:[-25,27],enforcer:[-23,24],juggernaut:[-28,29],
  hellfire:[-25,24],executor:[-25,26],leviathan:[-31,31]
};
const playerSoleOffsets=[[-19,23],[-21,23],[-22,26],[-19,27],[-18,20],[-24,26]];

function groundedMechSoles(unit,facing=aimFacing(unit,unit.angle)){
  const offsets=typeof quadMech==='function'&&quadMech(unit)?quadLegRigs[unit.enemyUnitId].soles:
    mechSoleOffsets[unit.enemyUnitId];
  if(!offsets)return playerSoleOffsets[unit.t]?.map(x=>x*facing*mechScale(unit))??[0];
  return offsets.filter((_,index)=>!(unit.quadLost&(1<<index))).map(x=>x*facing);
}

function groundedMechSupport(unit,x=unit.x,facing=aimFacing(unit,unit.angle)){
  if(unit.vehicleId)return ground(x);
  if(typeof quadMech==='function'&&quadMech(unit))return quadMechBase(unit,x,facing);
  const soles=groundedMechSoles(unit,facing);
  if(!soles.length)return ground(x);
  // On a ledge the highest contacted sole supports the hull. The center of
  // the sprite can be over empty space and must not be used as its stand.
  return Math.min(...soles.map(offset=>Math.min(ground(x+offset-2),ground(x+offset),ground(x+offset+2))));
}

function stanceTerrainRisk(x,reach){
  const left=Math.floor(x-reach),right=Math.ceil(x+reach);
  const first=ground(left),slope=(ground(right)-first)/(right-left);
  let previous=first,risk=0;
  for(let column=left+1;column<=right;column++){
    const sample=ground(column);
    const proximity=Math.max(1,reach+1-Math.abs(column-x));
    if(Math.abs(sample-previous)>2.6)risk+=proximity*W;
    else if(Math.abs(sample-(first+slope*(column-left)))>18)risk+=proximity;
    previous=sample;
  }
  return risk;
}

function supportedMechStep(unit,from,to,width){
  const facing=aimFacing(unit,unit.angle);
  const soles=groundedMechSoles(unit,facing);
  if(!soles.length)return from;
  const steps=Math.ceil(Math.abs(to-from)),sign=Math.sign(to-from);
  const reach=Math.max(width*.37,...soles.map(Math.abs))+3;
  const startingSupport=groundedMechSupport(unit,from,facing);
  const startingRisk=stanceTerrainRisk(from,reach);
  let last=from;
  for(let i=1;i<=steps;i++){
    const x=from+sign*Math.min(i,Math.abs(to-from));
    const support=groundedMechSupport(unit,x,facing);
    if(Math.abs(support-startingSupport)>13)break;
    const risk=stanceTerrainRisk(x,reach);
    if(risk>startingRisk)break;
    // A recent impact can leave the mech straddling a damaged edge. Allow a
    // retreat onto better footing without allowing a fresh unsafe crossing.
    if(!startingRisk||risk<startingRisk)last=x;
  }
  return Math.abs(last-from)>=Math.min(3,Math.abs(to-from))?last:from;
}

function aimRange(u) {
  if(u.vehicleId&&!u.factionId)return units[0].x<u.x?[90,180]:[0,90];
  if(u.vehicleId&&u.factionId){
    const hostile=units.filter(target=>target.hp>0&&typeof combatHostile==='function'&&combatHostile(u,target));
    if(hostile.length&&hostile.every(target=>target.x<u.x))return [90,180];
    if(hostile.length&&hostile.every(target=>target.x>u.x))return [0,90];
    return [0,180];
  }
  let left = false, right = false;
  for (const opponent of units) {
    if (opponent.hp <= 0) continue;
    left ||= opponent.x < u.x;
    right ||= opponent.x > u.x;
  }
  const air=typeof aircraftSupport!=='undefined'&&aircraftSupport.active;
  if (air && !u.ai && air.x>=0 && air.x<W) {
    left ||= air.x<u.x;
    right ||= air.x>u.x;
  }
  return [left && !right ? 90 : 0, right && !left ? 90 : 180];
}

function aimFacing(u, angle) {
  if (angle < 90) return 1;
  if (angle > 90) return -1;
  const [min, max] = aimRange(u);
  if (min === 90) return -1;
  if (max === 90) return 1;
  return u.facing === -1 ? -1 : 1;
}

function setAimAngle(u, angle, [min, max] = aimRange(u)) {
  u.angle = clamp(angle, min, max);
  u.facing = aimFacing(u, u.angle);
}

function initializeEnemyWeaponOrientation(unit, player) {
  if(!unit.ai)return;
  unit.facing=unit.facing??(unit.x<player.x?1:-1);
  unit.angle=unit.facing===1?0:180;
}

const minimumFiringPower = 5;

// Show and fire the selected solution exactly. Directional input still
// respects the current side limits, including when opponents are behind us.
function selectedAimRange(unit) {
  const [min,max] = aimRange(unit);
  return unit.ai ? [min,max] : [Math.min(min,unit.angle),Math.max(max,unit.angle)];
}

function parkedAim(unit) {
  return !unit.ai && unit.angle === 0 && unit.power === 0;
}

function normalizeAimAngles() {
  for (const unit of units) if (unit.hp > 0 && !unit.ai && !parkedAim(unit)) setAimAngle(unit, unit.angle);
}

function muzzleVector(u, angle, facing, member = 0) {
  if(typeof quadMech==='function'&&quadMech(u))return quadMuzzle(u,angle,facing);
  if(typeof heavyMech==='function'&&heavyMech(u))return heavyMuzzle(u,angle,facing,
    heavyMounts(u,0)[member]??heavyMounts(u,1)[member]??0);
  if(typeof isEnforcer==='function'&&isEnforcer(u))return enforcerMuzzle(u,angle,facing);
  if(typeof groundVehicle==='function'&&groundVehicle(u))return groundVehicleMuzzle(u,angle,facing,member);
  if(typeof isJackal==='function'&&isJackal(u))return jackalMuzzle(u,angle,facing,member);
  if(typeof isStalker==='function'&&isStalker(u))return stalkerMuzzle(u,angle,facing);
  return mountedMuzzleVector(mount(u,angle,facing));
}

function mountedMuzzleVector(m) {
  const dx = m.r === Math.PI/2 ? 0 : Math.cos(m.r);
  const dy = -Math.sin(m.r);
  return {x: m.x + dx * (m.len + 2), y: m.y + dy * (m.len + 2), dx, dy};
}

function launch(u, angle, power, slot, facing, member=0, barrelAngle=angle) {
  const {x, y, dx, dy} = typeof siegeMech==='function'&&siegeMech(u)?
    siegeMuzzle(u,angle,facing,slot,barrelAngle,member):u.vehicleId === 'barrage' ?
    groundVehicleMuzzle(u,angle,facing,member,barrelAngle) :
    typeof isEnforcer==='function'&&isEnforcer(u)?enforcerMuzzle(u,angle,facing,barrelAngle):
    typeof isJackal==='function'&&isJackal(u)?jackalMuzzle(u,angle,facing,member,barrelAngle):
    typeof isStalker==='function'&&isStalker(u)?stalkerMuzzle(u,angle,facing,barrelAngle):muzzleVector(u,angle,facing,member);
  const speed = power * projectileTuning.speedPerPower;
  return {x, y, vx: dx * speed, vy: dy * speed, w: gun(u, slot)[4], slot, age: 0};
}

const spreadOffsets = [-7, 0, 7];
const singleOffset = [0];
const salvoOffsets = category => category === missileSwarm.category ? missileSwarm.angleOffsets :
  category === 2 ? spreadOffsets : singleOffset;

function shotBlockedForMissionSeat() {
  return typeof missionState !== 'undefined' && missionState && turn === 1;
}

function fireBlockReason(unit, slot) {
  if(typeof reinforcementArrivalPending==='function'&&reinforcementArrivalPending())return 'reinforcements inbound';
  if (paused) return 'paused';
  if(typeof battleAssetsPending!=='undefined'&&battleAssetsPending)return 'battlefield artwork loading';
  if (busy || typeof activeRotatingAirTurn==='function'&&activeRotatingAirTurn()&&!unit.ai) return 'attack in progress';
  if (windWarning || (typeof groundDeploymentPending === 'function' && groundDeploymentPending())) return 'atmospheric briefing';
  if (over) return 'battle over';
  if (orbitalAim) return 'orbital targeting';
  if (jumpTargeting) return 'jump targeting';
  if (typeof equipmentInventoryOpen==='function' && (equipmentInventoryOpen() || equipmentSelected))return 'equipment inventory';
  if (!(unit?.hp > 0)) return 'no surviving pilot';
  if (!(unit.power >= minimumFiringPower)) return 'power below minimum';
  if (shotBlockedForMissionSeat()) return 'fortress turn';
  if (!weaponAvailable(unit, slot)) return 'weapon unavailable';
  if(typeof campaignGuidedFire==='function'&&!campaignGuidedFire(unit,slot))return 'complete the current training instruction';
  return '';
}

function canFireWeapon(unit, slot) {
  return !fireBlockReason(unit, slot);
}

function fire(w = +$('weapon').value) {
  const u = units[turn];
  const reason = fireBlockReason(u,w);
  if (typeof recordFireDiagnostic === 'function') recordFireDiagnostic(
    'fire slot ' + (w + 1) + (reason ? ' rejected: ' + reason : ' accepted'));
  if (reason) return;

  orbitalAim = null;
  orbitalAttack = {attacker: u, hit: 0};
  busy = true;
  u.hasFired = true;
  if (weaponConsumesAmmo(u,w)) u.ammo[w]--;
  const range = selectedAimRange(u);
  setAimAngle(u, u.angle, range);
  if(typeof markArcadeWeaponFired==='function')markArcadeWeaponFired(u,w);
  if (u.vehicleId) groundGunFired(u);
  const [min, max] = range;
  const category = gun(u,w)[4];
  const swarm = category === missileSwarm.category;
  const vehicleSalvo=swarm&&u.vehicleId==='barrage';
  const heavyRounds=typeof heavyMech==='function'&&heavyMech(u)?heavySalvo(u,w):null;
  const offsets = heavyRounds ? heavyRounds.map(round=>round.offset) : vehicleSalvo ? Array.from({length:barrageRocketCount},(_,i)=>missileSwarm.angleOffsets[i%6]) : salvoOffsets(category);
  const profile = weaponProfiles[gun(u, w)[0]];
  const power = Math.min(u.power, maxFiringPower(u));
  if (!u.ai) u.previousAim = {angle: u.angle, power};
  u.previousSalvo = [];
  shots = offsets.map((offset, member) => {
    const missilePower = swarm ? clamp(power + missileSwarm.powerOffsets[member%missileSwarm.powerOffsets.length], minimumFiringPower, maxFiringPower(u)) : power;
    const shot = launch(u, clamp(u.angle + offset, min, max), missilePower, w, u.facing, member, u.angle);
    const heavyRound=heavyRounds?.[member];
    if(heavyRound){
      const aim=heavyMuzzle(u,clamp(u.angle+offset,min,max),u.facing,heavyRound.mount,u.angle,heavyRound.port);
      const speed=missilePower*projectileTuning.speedPerPower;
      Object.assign(shot,{x:aim.x,y:aim.y,vx:aim.dx*speed,vy:aim.dy*speed,
        heavyMount:heavyRound.mount,heavyDamage:heavyRound.damage,launchDelay:heavyRound.delay});
    }
    // Queued missiles stay in shots so finish() waits for every launch and impact.
    if (swarm && member && !heavyRounds) shot.launchDelay = Math.round(member * (vehicleSalvo ? 11.4 : missileSwarm.interval));
    shot.mechanic = u.vehicleId ? undefined : arsenalMechanics[gun(u, w)[0]];
    if (u.vehicleId) shot.visualScale = groundVehicleScale;
    shotVisuals.set(shot, {profile, member});
    const path = {points: [[Math.round(shot.x), Math.round(shot.y)]], impact: false};
    projectileHistory.set(shot, path);
    u.previousSalvo.push(path);
    return shot;
  });
  beginMechWeaponSalvo(u,shots.filter(shot=>shot.launchDelay>0).length);
  if(typeof planAircraftEvasion==='function')planAircraftEvasion(u,shots);
  const muzzle = (vehicleSalvo||heavyRounds) ? {...muzzleVector(u, u.angle, u.facing),x:shots[0].x,y:shots[0].y} : muzzleVector(u, u.angle, u.facing);
  firingVisual = {unit: u, age: 0, muzzle, profile, mechanic: shots[0].mechanic, member: 0, heavyMount:shots[0].heavyMount};
  playWeaponSound(profile, 'fire', muzzle.x);
  notice = 'Projectile away';
  if(typeof campaignGuideAction==='function')campaignGuideAction(u,'fire',w);
  sync();
  if (!u.ai && typeof animateFireControl === 'function') animateFireControl();
}

let vanguardJumpMotion=null;
let jumpTargeting=null;

const tacticalJumpProfile=unit=>playerJumpProfiles[playerUnitIds[unit?.t]];

function vanguardJumpChassis(unit) {
  return unit===units[0]&&!unit.ai&&Boolean(tacticalJumpProfile(unit))&&(mode==='campaign'||mode==='arcade');
}

function vanguardAltitude(unit) {
  if(vanguardJumpMotion?.unit===unit)return vanguardJumpMotion.altitude;
  return unit?.vanguardJump?.airborne ? unit.vanguardJump.height : 0;
}

function tacticalJumpBaseY(unit,facing=aimFacing(unit,unit.angle)){
  if(vanguardJumpMotion?.unit===unit&&Number.isFinite(vanguardJumpMotion.worldY))return vanguardJumpMotion.worldY;
  return groundedMechSupport(unit,unit.x,facing)-vanguardAltitude(unit);
}

function vanguardJumpRemaining(unit){
  const saved=unit?.vanguardJump;
  const round=saved?.clock!=='round'&&typeof actorTurnClock==='function'?actorTurnClock(unit):combatRound;
  return Math.max(0,(saved?.readyRound??0)-round);
}

function vanguardJumpReady(unit) {
  return vanguardJumpChassis(unit)&&unit.hp>0&&unit.jetDamage!==2&&!vanguardAltitude(unit)&&!vanguardJumpRemaining(unit);
}

function vanguardJumpAvailable(unit) {
  return vanguardJumpReady(unit)&&turn===0&&inMatch&&!busy&&!paused&&!over&&!windWarning&&!orbitalAim&&
    !reserveDeployment&&!(typeof groundDeploymentPending==='function'&&groundDeploymentPending())&&
    !(typeof battleAssetsPending!=='undefined'&&battleAssetsPending)&&
    !(typeof activeRotatingAirTurn==='function'&&activeRotatingAirTurn())&&
    groundedMechSupport(unit)-mechSpriteHeight*mechScale(unit)>playerJumpRules.overhead+24;
}

function announceVanguardJumpReady(unit) {
  const jump=unit.vanguardJump;
  if(!jump?.announceReady||!vanguardJumpAvailable(unit))return false;
  jump.announceReady=false;
  if(typeof combatComputer!=='undefined')
    combatComputer.tactical('vanguard-jump-ready-'+jump.readyRound,'Jump jets ready.',3);
  return true;
}

function tacticalJumpObstacles(unit){
  const obstacles=typeof collisionBodies==='function'?collisionBodies().filter(body=>body.unit!==unit).map(body=>{
    const points=(body.pieces??mechHitPieces[body.type]).flat();
    const scale=body.scale??1;
    const xx=points.map(([x])=>body.x+x*body.facing*scale),yy=points.map(([,y])=>body.y+y*scale);
    return {left:Math.min(...xx),right:Math.max(...xx),top:Math.min(...yy),bottom:Math.max(...yy)};
  }):[];
  if(typeof missionState!=='undefined'&&missionState&&typeof foundationBounds==='function'){
    const deck=foundationBounds();
    obstacles.push({left:deck.x,right:deck.x+deck.width,top:deck.y,bottom:deck.y+deck.height});
  }
  const wrecks=[...units.filter(candidate=>candidate.hp<=0&&!candidate.objectiveEscaped&&!candidate.objectiveWithdrawn),
    ...(typeof reserveWrecks!=='undefined'?reserveWrecks:[])];
  for(const wreck of wrecks){
    if(!Number.isFinite(wreck.x))continue;
    const reach=(mechSpriteWidths[wreck.t]??60)*.34;
    obstacles.push({left:wreck.x-reach,right:wreck.x+reach,top:ground(wreck.x)-20,bottom:ground(wreck.x)});
  }
  return obstacles;
}

function tacticalJumpPose(path,t){
  const lead=playerJumpRules.travelLead;
  const travel=clamp((t-lead)/(1-2*lead),0,1);
  const ease=travel*travel*(3-2*travel);
  return {x:path.from+(path.to-path.from)*ease,y:path.start+(path.end-path.start)*ease-4*path.lift*t*(1-t)};
}

function tacticalJumpLanding(unit,x,obstacles=tacticalJumpObstacles(unit)){
  const profile=tacticalJumpProfile(unit);
  if(!profile||!Number.isFinite(x)||Math.abs(x-unit.x)>W*profile.range+1e-6)return null;
  const facing=aimFacing(unit,unit.angle),scale=mechScale(unit);
  const radius=mechSpriteWidths[unit.t]*scale/2+playerJumpRules.clearance;
  if(x-radius<1||x+radius>W-2)return null;
  const deck=typeof missionState!=='undefined'&&missionState&&typeof foundationBounds==='function'&&foundationBounds();
  if(deck&&x+radius>deck.x&&x-radius<deck.x+deck.width)return null;
  const soles=groundedMechSoles(unit,facing).flatMap(offset=>[-3,0,3].map(delta=>ground(x+offset+delta)));
  const floor=Math.min(...soles);
  if(Math.max(...soles)-floor>playerJumpRules.landingTolerance)return null;
  for(let point=x-radius;point<=x+radius;point+=2){
    if(ground(point)<floor-playerJumpRules.clearance||
       Math.abs(ground(point)-ground(point+2))>playerJumpRules.ledgeTolerance)return null;
  }
  const height=mechSpriteHeight*scale;
  const blocked=(xx,yy)=>obstacles.some(box=>xx+radius>box.left&&xx-radius<box.right&&
    yy>box.top-playerJumpRules.clearance&&yy-height<box.bottom);
  if(blocked(x,floor)||floor-height<playerJumpRules.overhead)return null;
  const start=groundedMechSupport(unit), steps=Math.ceil(Math.abs(x-unit.x)/playerJumpRules.sampleStep)*2;
  if(!steps)return null;
  const thrust=typeof jetMultiplier==='function'?jetMultiplier(unit):1;
  for(let lift=42;lift<=profile.lift*thrust;lift+=12){
    const path={from:unit.x,to:x,start,end:floor,lift};
    let clear=true;
    for(let i=1;i<steps;i++){
      const point=tacticalJumpPose(path,i/steps);
      if(point.y-height<playerJumpRules.overhead||blocked(point.x,point.y)){
        clear=false;break;
      }
      const terrainY=Math.min(ground(point.x-radius+3),ground(point.x),ground(point.x+radius-3));
      if(point.y>terrainY+playerJumpRules.clearance){clear=false;break;}
    }
    if(clear)return {x,y:floor,path};
  }
  return null;
}

function tacticalJumpChoices(unit){
  const profile=tacticalJumpProfile(unit), entries=[],obstacles=tacticalJumpObstacles(unit);
  const floor=groundedMechSupport(unit),height=mechSpriteHeight*mechScale(unit);
  const hover=Math.min(profile.hover,floor-height-playerJumpRules.overhead)*
    (typeof jetMultiplier==='function'?jetMultiplier(unit):1);
  if(hover>=18){
    const top=floor-height-hover;
    const reach=mechSpriteWidths[unit.t]*mechScale(unit)/2;
    if(!obstacles.some(box=>unit.x+reach>box.left&&unit.x-reach<box.right&&
      floor>box.top&&top<box.bottom))entries.push({x:unit.x,y:floor,hover});
  }
  const distance=W*profile.range;
  const spacing=typeof C!=='undefined'&&C.clientWidth?Math.max(playerJumpRules.spacing,48*W/C.clientWidth):playerJumpRules.spacing;
  for(const sign of [-1,1]){
    for(const fraction of playerJumpRules.distanceFractions){
      const target=Math.round(unit.x+sign*distance*fraction);
      for(const adjust of [0,-8,8,-16,16,-24,24,-32,32,-42,42]){
        const x=target+adjust;
        if(Math.sign(x-unit.x)!==sign||Math.abs(x-unit.x)<spacing||
           entries.some(entry=>Math.abs(entry.x-x)<spacing))continue;
        const result=tacticalJumpLanding(unit,x,obstacles);
        if(result){entries.push(result);break;}
      }
    }
  }
  return entries.sort((a,b)=>a.x-b.x);
}

function startVanguardJump(unit,destination){
  if(!vanguardJumpAvailable(unit))return false;
  const lesson=typeof activeCampaignGuide==='function'?activeCampaignGuide():null;
  if(lesson&&lesson.action!=='jump')return false;
  const profile=tacticalJumpProfile(unit);
  const path=destination?.path;
  const height=path?0:destination?.hover??Math.min(profile.hover,
    groundedMechSupport(unit)-mechSpriteHeight*mechScale(unit)-playerJumpRules.overhead)*
    (typeof jetMultiplier==='function'?jetMultiplier(unit):1);
  unit.vanguardJump={height,airborne:!path,readyRound:combatRound+profile.recharge+1,clock:'round',announceReady:true};
  vanguardJumpMotion=path?{unit,path,from:path.from,to:path.to,worldY:path.start,altitude:0,ticks:0,
    duration:profile.ticks,phase:'relocate'}:
    {unit,height,altitude:0,ticks:0,duration:playerJumpRules.hoverTicks,phase:'jump'};
  busy=true;
  if(!lesson&&typeof jumpCue==='function')jumpCue(path?'mobilityJump':'mobilityHover');
  if(typeof resetCombatWeaponSelection==='function')resetCombatWeaponSelection();
  else sync(0);
  focusCombatSurface();
  return true;
}

function startVanguardLanding(unit) {
  if(!unit?.vanguardJump?.airborne||vanguardJumpMotion)return false;
  const height=unit.vanguardJump.height;
  const from=unit.x,floor=groundedMechSupport(unit);
  const obstacles=tacticalJumpObstacles(unit);
  const reach=mechSpriteWidths[unit.t]*mechScale(unit)/2;
  const clear=at=>at-reach>0&&at+reach<W&&stanceTerrainRisk(at,Math.max(8,Math.round(reach)))===0&&
    !obstacles.some(box=>at+reach>box.left&&at-reach<box.right&&
      groundedMechSupport(unit,at)>box.top&&groundedMechSupport(unit,at)-mechSpriteHeight*mechScale(unit)<box.bottom);
  let to=from;
  if(!clear(from))for(const offset of [6,-6,12,-12,18,-18,24,-24,36,-36,48,-48]){
    const at=from+offset;
    if(clear(at)&&Math.abs(groundedMechSupport(unit,at)-floor)<height){to=at;break;}
  }
  vanguardJumpMotion={unit,height,from,to,altitude:height,ticks:0,duration:playerJumpRules.landingTicks,phase:'land',
    worldY:tacticalJumpBaseY(unit)};
  busy=true;
  sync(+$('weapon').value);
  return true;
}

function tickVanguardJump() {
  const motion=vanguardJumpMotion;
  const {unit,height,phase}=motion;
  const reduced=windMotionReduced();
  const t=reduced?1:Math.min(1,++motion.ticks/motion.duration);
  const ease=t*t*(3-2*t);
  if(motion.path){
    const point=tacticalJumpPose(motion.path,t);
    unit.x=point.x;
    motion.worldY=point.y;
    motion.altitude=Math.max(0,groundedMechSupport(unit)-point.y);
    if(t>=1&&!reduced){
      motion.settle=(motion.settle??0)+1;
      if(motion.settle<=playerJumpRules.settleTicks)return;
    }
  }else if(phase==='land'){
    motion.startY??=motion.worldY;
    unit.x=motion.from+(motion.to-motion.from)*ease;
    motion.worldY=motion.startY+(groundedMechSupport(unit,motion.to)-motion.startY)*ease;
    motion.altitude=height*(1-ease);
  }else motion.altitude=height*ease;
  if(t<1)return;
  if(phase!=='jump'){
    unit.vanguardJump.airborne=false;
    if(!reduced){
      kickCombatShake(phase==='relocate'?2:1.4);
      if(typeof particles!=='undefined')for(let i=0;i<8;i++)particles.push({x:unit.x,y:groundedMechSupport(unit)-3,
        vx:(i-3.5)*.62,vy:-.6-i%3*.28,life:13+i,size:1.8,color:hasAtmosphericWind(biome)?'#bdac87':'#989895'});
    }
  }
  vanguardJumpMotion=null;
  busy=false;
  if(phase!=='jump'&&!over&&!(typeof activeCampaignGuide==='function'&&activeCampaignGuide())&&typeof jumpCue==='function')jumpCue('mobilityLand');
  if(phase!=='land'&&typeof campaignGuideAction==='function')campaignGuideAction(unit,'jump',
    phase==='relocate'?motion.to-motion.from:0);
  if(typeof resetCombatWeaponSelection==='function')resetCombatWeaponSelection();
  else sync(0);
}

function validVanguardJump(unit,index,mode,round,battleRound=round) {
  const jump=unit.vanguardJump,profile=tacticalJumpProfile(unit);
  const limit=jump?.clock==='round'?battleRound:round;
  return jump===undefined||Boolean(jump&&index===0&&!unit.ai&&profile&&
    (mode==='campaign'||mode==='arcade')&&Number.isSafeInteger(jump.readyRound)&&
    jump.readyRound>=4&&jump.readyRound<=limit+profile.recharge+1&&typeof jump.airborne==='boolean'&&
    (jump.clock===undefined||jump.clock==='round')&&
    (jump.announceReady===undefined||typeof jump.announceReady==='boolean')&&
    Number.isFinite(jump.height)&&jump.height>=0&&jump.height<=profile.hover);
}

function mechBaseY(unit) {
  if(unit.vehicleId&&groundVehicle(unit))return groundVehicleRenderPose(unit,groundVehicle(unit),windMotionReduced()).y;
  if(unit.objectiveObject&&typeof missionObjectPose==='function')return missionObjectPose(unit).y;
  if(typeof isJackal==='function'&&isJackal(unit))return jackalBase(unit);
  return typeof isStalker==='function'&&isStalker(unit)?stalkerBase(unit):tacticalJumpBaseY(unit);
}

function ballisticImpactDamage(unit, x, y, damage, radius, splash, direct, fractional = false) {
  if (direct) return damage;
  const vehicle=unit.vehicleId&&groundVehicle(unit);
  const vehiclePose=vehicle&&groundVehicleRenderPose(unit,vehicle,windMotionReduced());
  const contactX=vehiclePose?.x??unit.x;
  const contactY=(vehiclePose?.y??mechBaseY(unit))-
    (vehicle?vehicle.height*vehicle.scale*.44:unit.objectiveObject&&typeof missionObjectPose==='function'?
      missionObjectPose(unit).height*.46:25*mechScale(unit));
  const distance=Math.hypot(contactX-x,contactY-y);
  const reach = fractional ? splashReach(radius / groundVehicleBlastScale) * groundVehicleBlastScale : splashReach(radius);
  const falloff = distance >= reach ? 0 : damage * splash * (1 - distance / reach);
  return fractional ? roundVehicleDamage(falloff) : Math.round(falloff);
}

const defeatedThisAttack = new Set();

const shieldVisuals = new WeakMap();

function energyShieldStrength(unit) {
  return equipmentConfig.shield.absorption[unit?.energyShield?.step] ?? 0;
}

function shieldAbsorption(unit) {
  if(unit?.enemyUnitId==='leviathan'&&typeof siegeLost==='function')return siegeLost(unit,'shield')?0:.20;
  const strength=energyShieldStrength(unit);
  return interferenceActive(unit,'shield')?strength*.5:strength;
}

function playerShieldBlocks(unit, attacker) {
  return unit===units[0] && !unit.ai && energyShieldStrength(unit)>0 && attacker &&
    attacker!==unit && (typeof combatHostile!=='function' || combatHostile(attacker,unit));
}

function equipmentQuantity(unit, id) {
  return unit?.equipment?.[id] ?? 0;
}

function equipmentUsable(unit, id) {
  return unit === units[0] && !unit.ai && unit.hp > 0 && equipmentQuantity(unit,id) > 0 &&
    ({shield:!unit.energyShield, armour:unit.hp<unit.max,
      systems:!!nextElectronicRepair(unit),
      orbital:!trainingOrbitalLocked() && !unit.orbitalUsed && (unit.orbitalCharge||0)<100})[id];
}

function equipmentInventory(previous) {
  return Object.fromEntries(Object.entries(equipmentConfig).map(([id,item])=>[id,previous?.[id]??item.start]));
}

function electronicRepairAvailable(unit,id) {
  return permanentSystemOffline(unit,id)&&!(id==='power'&&playerPowerCompromised(unit));
}

function nextElectronicRepair(unit) {
  return electronicSystems.find(id=>electronicRepairAvailable(unit,id));
}

function validEquipmentInventory(inventory) {
  return inventory && typeof inventory==='object' && !Array.isArray(inventory) &&
    Object.entries(inventory).every(([id,count])=>Number.isInteger(count) && count>=0 &&
      count<=(id==='targeting' ? 2 : equipmentConfig[id]?.capacity));
}

function equipmentRecovery(unit, random) {
  const roll=random();
  let threshold=0;
  const probabilities=typeof combatBalanceRules==='function'?combatBalanceRules().shared.equipment:
    {shield:.05,armour:.025,systems:.025,orbital:.025};
  for(const [id,chance] of Object.entries(probabilities)){
    threshold+=chance;
    if(roll<threshold)return equipmentQuantity(unit,id)<equipmentConfig[id].capacity?id:null;
  }
  return null;
}

function activateEquipment(unit, id) {
  if (!equipmentUsable(unit,id)||typeof campaignGuideAllows==='function'&&!campaignGuideAllows('equipment',id)) return false;
  const repaired=id==='systems'?nextElectronicRepair(unit):null;
  if(repaired && !repairElectronicSystems(unit,[repaired]).length)return false;
  unit.equipment[id]--;
  if(id!=='shield'){
    let line;
    if(id==='armour'){
      const before=unit.hp;
      unit.hp=Math.min(unit.max,unit.hp+Math.round(unit.max*.20));
      if(typeof combatVoiceNumber==='function')line=combatVoiceNumber(Math.round((unit.hp-before)/unit.max*100))+' percent armor restored.';
    }
    if(id==='systems')line=({targeting:'Targeting system repaired.',power:'Weapon power restored.',comms:'Communications system repaired.'})[repaired];
    if(id==='orbital'){
      unit.orbitalCharge=Math.min(100,(unit.orbitalCharge||0)+25);
      line='Orbital power restored.';
    }
    if(typeof emitSound==='function')emitSound(id==='armour'?'equipment.armour_repair':
      id==='systems'?'equipment.electronic_systems_repair':'tactical.orbital_notification',unit.x);
    if(line && typeof combatComputer!=='undefined')combatComputer.equipment?.(id,line);
    if(typeof campaignGuideAction==='function')campaignGuideAction(unit,'equipment',id);
    return true;
  }
  unit.energyShield = {step:0,version:2};
  shieldVisuals.set(unit,{ripples:[]});
  if(typeof playEnergyShieldCue==='function')playEnergyShieldCue('activate',unit.x);
  if(typeof combatComputer!=='undefined')combatComputer.shield('Energy shield active.',false,0);
  if(typeof campaignGuideAction==='function')campaignGuideAction(unit,'equipment',id);
  return true;
}

const shieldHits = new WeakSet();

function settleEquipmentAttack() {
  const unit=units[0];
  if(shieldHits.delete(unit))advanceEnergyShield(unit);
}

function advanceEnergyShield(unit) {
  if (!unit?.energyShield) return;
  const lines = [null,'Shield strength at eighty-three percent.',
    'Shield strength at sixty-seven percent.','Shield strength at fifty percent.',
    'Shield strength at thirty-three percent.','Shield strength at seventeen percent.'];
  const step=++unit.energyShield.step;
  if (step < equipmentConfig.shield.absorption.length) {
    if(typeof combatComputer!=='undefined')combatComputer.shield(lines[step],false,step);
    return;
  }
  delete unit.energyShield;
  shieldVisuals.set(unit,{offline:hazardVisualTick,ripples:shieldVisuals.get(unit)?.ripples ?? []});
  if(typeof playEnergyShieldCue==='function')playEnergyShieldCue('offline',unit.x);
  if(typeof combatComputer!=='undefined')combatComputer.shield('Shield offline.',true,step);
}

function shieldAdjustedDamage(unit, damage, x, y, attacker) {
  if(typeof isEnforcer==='function'&&isEnforcer(unit))return enforcerShieldDamage(unit,damage,x,y);
  const absorption = damage > 0 ? shieldAbsorption(unit) : 0;
  if (!absorption) return damage;
  const blocked=playerShieldBlocks(unit,attacker);
  if(blocked && !attacker.vehicleId && attacker.aircraftId!=='viper')shieldHits.add(unit);
  const state=shieldVisuals.get(unit) ?? {ripples:[]};
  if(!state.ripples.some(ripple=>ripple.tick===hazardVisualTick&&ripple.x===x&&ripple.y===y)){
    const newTick=state.ripples.at(-1)?.tick!==hazardVisualTick;
    state.ripples=state.ripples.filter(ripple=>hazardVisualTick-ripple.tick<30).slice(-3);
    // The impact direction belongs to the shield, even if the chassis moves
    // or loses its footing while the ripple is still visible.
    state.ripples.push({x,y,offsetX:x-unit.x,offsetY:y-mechBaseY(unit),tick:hazardVisualTick});
    if(newTick&&typeof playEnergyShieldCue==='function')playEnergyShieldCue('impact',x);
  }
  shieldVisuals.set(unit,state);
  return blocked?0:damageAfterShield(damage,absorption,attacker);
}

function damageAfterShield(damage,absorption,attacker) {
  if(!absorption)return damage;
  const remaining=damage*(1-absorption);
  return Math.max(0,attacker?.vehicleId?roundVehicleDamage(remaining):Math.round(remaining));
}

function applyMechHitPoints(unit, damage) {
  const wasAlive = unit.hp > 0;
  if(wasAlive&&typeof campaignGuideProtects==='function'&&campaignGuideProtects(unit))damage=Math.min(damage,unit.hp-1);
  unit.hp -= damage;
  if (!Number.isInteger(unit.hp) && typeof roundVehicleDamage==='function') unit.hp=roundVehicleDamage(unit.hp);
  if(typeof combatComputer!=='undefined')combatComputer.hit(unit,wasAlive?unit.hp+damage:0);
  if (wasAlive && unit.hp <= 0){
    if(typeof emitSound==='function'){
      if(unit.objectiveObject)emitSound('fortress.building_collapse',unit.x,{cooldown:180});
      else emitSound(unit.vehicleId?'destruction.reactor_explosion':'destruction.mech_collapse',unit.x,{cooldown:120});
    }
    if(!unit.objectiveObject&&typeof rememberMechDestruction==='function')rememberMechDestruction(unit);
    if(typeof invalidateTacticalTarget==='function')invalidateTacticalTarget(unit);
    if(typeof destroyJackal==='function')destroyJackal(unit);
    if(typeof destroyStalker==='function')destroyStalker(unit);
    if(typeof startQuadCollapse==='function'&&quadMech(unit))startQuadCollapse(unit);
    defeatedThisAttack.add(unit);
    if(typeof activeCampaignGuide==='function'&&activeCampaignGuide()&&combatHostile(units[0],unit))
      campaignGuideAction(units[0],'enemy-destroyed');
    if(unit.objectiveAsset&&typeof campaignObjectiveDirty!=='undefined')campaignObjectiveDirty=true;
    if(typeof recordGroundVehicleLoss==='function')recordGroundVehicleLoss(unit);
  }
}

function impact(shot, directHit = null, structure = null) {
  const attacker = units[turn];
  const [name, shotDamage, radius] = shot.defenseId ? fortressAttackStats(shot.defenseId) : gun(attacker, shot.slot);
  const vehicle = attacker.vehicleId && groundVehicle(attacker);
  const baseline = shot.heavyDamage ?? (attacker.vehicleId==='barrage' ? barrageRocketDamage(shotDamage, shotVisuals.get(shot)?.member ?? 0) : shotDamage);
  const damage=!shot.defenseId&&typeof balancedEnemyDamage==='function'?
    balancedEnemyDamage(attacker,shot.slot,baseline,shotVisuals.get(shot)?.member??0):baseline;
  const {x, y, w} = shot;
  const hazardX = directHit ? directHit.x : x;
  const profile = weaponProfiles[name];
  const mechanic = vehicle || shot.installationShot ? undefined : arsenalMechanics[name];
  const arcTargets = [];
  const fortress = typeof missionState !== 'undefined' && missionState;
  let total = fortress && !vehicle ? fortressBallisticDamage(attacker, shot, structure, damage, radius, profile.splash) : 0;
  if(typeof damageCombatAircraft==='function')
    total+=damageCombatAircraft(attacker,x,y,damage,Boolean(directHit?.aircraftId),radius,profile.splash);
  for (const unit of fortress ? units.filter((_,index)=>index!==1) : units) {
    if (unit.hp <= 0) continue;
    const splash = ballisticImpactDamage(unit, x, y, damage, radius, profile.splash, unit === directHit, Boolean(vehicle));
    const fragment = shot.fragmentHits?.some(hit => hit.unit === unit) ? Math.round(damage * .55) : 0;
    const actual = Math.min(unit.hp, shieldAdjustedDamage(unit, campaignEnemyDamage(attacker, Math.max(splash, fragment)), x, y, attacker));
    if (actual <= 0) continue;
    const priorHP = unit.hp;
    applyMechHitPoints(unit, actual);
    if(typeof recordHostileThreat==='function')recordHostileThreat(unit,attacker,actual,priorHP);
    applyComponentDamage(unit, priorHP, x, y, unit === directHit);
    if(attacker.enemyUnitId==='spectre'&&unit===directHit&&unit!==attacker&&unit.hp>0){
      const chance=typeof factionCombatBehavior==='function'?(factionCombatBehavior(attacker)?.ew??1):1;
      if(chance===1||chance>0&&Math.random()<chance)applyElectronicInterference(unit);
    }
    chargeOrbital(attacker, unit, unit === directHit, actual);
    total += actual;
    if (actual > 0) {
      showDamageLabel(unit,{unit,x: unit.x, y: Math.max(100, ground(unit.x) - 120 * mechScale(unit)), hit: actual, life: 100, color: unit.ai ? fxColors[w] : playerDamageColor},true);
      recordMechHit(unit, x, actual);
    }
    if (mechanic === 'arc') arcTargets.push([unit.x, ground(unit.x) - 25 * mechScale(unit)]);
    if (mechanic === 'gravity' && !fortress && unit.hp > 0) pullTowardImpact(unit, x);
    if (unit !== attacker) attacker.credits += actual;
  }
  if(fortress&&missionOutcome()==='victory'&&typeof beginFortressAircraftWithdrawal==='function')
    beginFortressAircraftWithdrawal();
  normalizeAimAngles();
  notice = (vehicle?.label || name) + ' · ' + Math.round(total) + ' damage';
  if(!attacker.ai&&typeof recordInputDiagnostic==='function')
    recordInputDiagnostic('impact '+(directHit?.enemyUnitId??directHit?.vehicleId??(directHit?'unit':structure?.id??'terrain'))+
      ' at '+Math.round(x)+','+Math.round(y)+' · '+Math.round(total)+' total damage');
  kickCombatShake([1,3,2,2,4,.7][w] * (vehicle ? groundVehicleScale : 1));
  if (!vehicle && !shot.nonExcavating) placeGroundHazard(name, hazardX, directHit ? ground(hazardX) : y);
  const terrainType = weaponTerrainType[name];
  const groundImpact = !shot.fragmentHits && !shot.nonExcavating && excavateTerrain(x, y, radius, w, profile.terrain, terrainType, name);
  const life = terrainDamageProfiles[terrainType]?.life ?? [38, 65, 28, 65, 75, 28][w];
  const effectRadius = vehicle ? radius * groundVehicleScale / groundVehicleBlastScale : radius;
  addImpactEffect({x, y, w, r: effectRadius, profile, weaponName:name, age: 0, life, groundImpact, terrainType, mechanic, arcTargets, fragmentHits: shot.fragmentHits});
  // Preserve the baseline RNG calls and particle timing.
  for (let i = 0; i < [42, 110, 25, 80, 100, 12][w]; i++) {
    const angle = rnd(0, Math.PI * 2);
    const speed = rnd(1, [5, 9, 5, 8, 7, 4][w]) * (vehicle ? groundVehicleScale : 1);
    const life = rnd(18, 60);
    const size = rnd(1, w === 1 ? 7 : 4) * (vehicle ? groundVehicleScale : 1);
    if (terrainType || mechanic) continue;
    particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - (vehicle ? 2 * groundVehicleScale : 2),
      life, size, w,
      smoke: (w === 0 || w === 1 || w === 4) && i % 4 === 0
    });
  }
  playWeaponSound(profile, 'impact', x);
  if (typeof flushSystemsWarning === 'function') flushSystemsWarning();
}

function advanceProjectile(s, accelerationX = wind, accelerationY = gravity) {
  s.vx += accelerationX;
  s.vy += accelerationY;
  s.x += s.vx;
  s.y += s.vy;
  s.age++;
}

function projectileExpired(s) {
  return s.x < 0 || s.x >= W || s.y > H || s.age > projectileTuning.maxAge;
}

function pullTowardImpact(unit, x) {
  if(unit.objectiveAsset)return;
  const start = unit.x;
  const direction = Math.sign(x - start);
  const distance = Math.min(12, Math.floor(Math.abs(x - start)));
  const halfWidth = mechSpriteWidths[unit.t] / 2;
  for (let i = 1; i <= distance; i++) {
    const next = start + direction * i;
    if (next < halfWidth || next >= W - halfWidth ||
        Math.abs(ground(next) - ground(unit.x)) > 2 ||
        units.some(other => other !== unit && other.hp > 0 &&
          Math.abs(other.x - next) < halfWidth + mechSpriteWidths[other.t] / 2)) break;
    unit.x = next;
  }
}

function flakFragmentContacts(shot, shooter, bodies) {
  return [-42, -21, 0, 21, 42].map(dx => {
    const end = {x: shot.x + dx, y: shot.y + 62, age: shot.age};
    return traceProjectile(end, shot.x, shot.y, shooter, bodies) ??
      {x: clamp(end.x, 0, W - 1), y: Math.min(H, end.y)};
  });
}

function flakFuseContact(shot, fromX, fromY, hit) {
  if(shot.mechanic !== 'flak' || shot.vy <= 0 || shot.age <= 6 || fromY >= ground(fromX) - 26) return;
  const fuse = terrainContactTime(fromX, fromY + 26, shot.x - fromX, shot.y - fromY, 1);
  if(fuse > 1) return;
  const x = fromX + (shot.x - fromX) * fuse;
  const y = fromY + (shot.y - fromY) * fuse;
  if(x >= 0 && x < W && (!hit || Math.hypot(x-fromX,y-fromY) < Math.hypot(hit.x-fromX,hit.y-fromY)))
    return {kind:'flak',x,y};
}

function beginProjectileBurrow(shot) {
  shot.burrowTicks = 8;
  shot.vx = clamp(shot.vx * .22, -3, 3);
}

function advanceProjectileBurrow(shot) {
  shot.x = clamp(shot.x + shot.vx, 0, W - 1);
  shot.y = Math.min(H - 9, ground(shot.x) + 22 - shot.burrowTicks * 1.5);
  shot.age++;
  return --shot.burrowTicks;
}

function burstFlak(shot, bodies) {
  shot.fragmentHits = flakFragmentContacts(shot, units[turn], bodies);
  recordProjectilePoint(shot, true, true);
  impact(shot);
  return false;
}

function step(s) {
  if (s.launchDelay > 0) {
    s.launchDelay--;
    return true;
  }
  if(s.age===0&&s.heavyMount!==undefined&&
      !(typeof heavyMountOperational==='function'?heavyMountOperational(units[turn],s.heavyMount):
        !((units[turn].heavyLost||0)&(1<<s.heavyMount)))){
    if(shotVisuals.get(s)?.member)noteMechWeaponLaunch(units[turn]);
    return false;
  }
  if (s.installationShot && s.age===0) {
    const visual=shotVisuals.get(s);
    if (visual?.profile && visual.member) playWeaponSound(visual.profile,visual.launchEvent??'member',s.x);
  }
  if (!s.installationShot && (s.w === missileSwarm.category || s.heavyMount!==undefined) && s.age === 0) {
    const visual = shotVisuals.get(s);
    if (visual?.member) {
      playWeaponSound(visual.profile, 'member', s.x);
      const unit=units[turn];
      noteMechWeaponLaunch(unit);
      if(unit.vehicleId==='barrage'||s.heavyMount!==undefined){
        const speed=Math.hypot(s.vx,s.vy);
        firingVisual={unit,age:0,muzzle:{x:s.x,y:s.y,dx:s.vx/speed,dy:s.vy/speed},profile:visual.profile,mechanic:s.mechanic,member:visual.member,heavyMount:s.heavyMount};
      }
    }
  }
  if (s.burrowTicks) {
    if (advanceProjectileBurrow(s)) {
      recordProjectilePoint(s);
      return true;
    }
    recordProjectilePoint(s, true, true);
    impact(s);
    return false;
  }
  const fromX = s.x, fromY = s.y;
  advanceProjectile(s,wind,s.airGravity??gravity);
  if(s.aircraft){
    const hit=traceProjectile(s,fromX,fromY,s.aircraft,collisionBodies());
    if(!hit)return !projectileExpired(s);
    s.x=hit.x;
    s.y=hit.y;
    applyAircraftImpact(s,hit);
    return false;
  }
  if (s.w === missileSwarm.category && s.age % 2 === 0) {
    s.trail ??= [];
    s.trail.push([fromX,fromY]);
    if (s.trail.length > (s.defenseId==='command-missile'?19:10)) s.trail.shift();
  }
  if (s.w === 2 && s.age === 7) {
    const visual = shotVisuals.get(s);
    if (visual?.member === 1) playWeaponSound(visual.profile, 'separate', s.x);
  }
  const bodies = collisionBodies();
  const hit = traceProjectile(s, fromX, fromY, units[turn], bodies, -Infinity, interceptableSupply());
  const fuse = flakFuseContact(s, fromX, fromY, hit);
  if (fuse) {
    s.x = fuse.x;
    s.y = fuse.y;
    return burstFlak(s, bodies);
  }
  if (typeof missionState !== 'undefined' && missionState?.layoutOrder && !s.defenseId && !s.shieldContact && fortressShielded()) {
    const contact=fortressShieldContact(fortressDome(foundationBounds()),fromX,fromY,hit?.x??s.x,hit?.y??s.y);
    if (contact) {
      s.shieldContact=true;
      recordShieldRipple(contact.x,contact.y,true);
    }
  }
  if (!hit) {
    const expired = projectileExpired(s);
    recordProjectilePoint(s, false, expired);
    return !expired;
  }
  s.x = hit.x;
  s.y = hit.y;
  if (s.mechanic === 'burrow' && hit.kind === 'terrain') {
    beginProjectileBurrow(s);
    recordProjectilePoint(s);
    return true;
  }
  recordProjectilePoint(s, true, true);
  if (hit.kind === 'supply') collectSupply();
  else impact(s, hit.unit, hit.structure);
  return false;
}

function mechScale(unit) {
  return typeof missionState !== 'undefined' && missionState && unit === units[0] ? fortressMechScale : 1;
}

function mount(u, a = u.angle, dir = aimFacing(u, a)) {
  const r = a * Math.PI / 180;
  if(typeof isJackal==='function'&&isJackal(u))return {...jackalMuzzle(u,a,dir),r,dir,turret:false,len:-2};
  if(typeof isStalker==='function'&&isStalker(u))return {...stalkerMuzzle(u,a,dir),r,dir,turret:false,len:-2};
  const {dx,dy,turret,length}=chassisMountGeometry(u.t);
  const scale=mechScale(u);
  const y=tacticalJumpBaseY(u,dir);
  const bore=u.t===4?shiverveilBoreOffset(r,dir,scale):{x:0,y:0};
  return {x:u.x+dir*dx*scale+bore.x,y:y-dy*scale+bore.y,r,dir,turret,len:length*scale-2};
}

function shiverveilBoreOffset(r,facing,scale=1){
  const rise=(shiverveilAttachment.bore[1]-shiverveilAttachment.grip[1])*69*shiverveilAttachment.weaponScale*scale;
  return {x:Math.sin(r)*facing*rise,y:Math.cos(r)*facing*rise};
}

function chassisMountGeometry(t) {
  const turret=[2,3,5].includes(t);
  if(t===3&&typeof longbowFit!=='undefined')return {
    dx:(longbowFit.socket[0]/longbowFit.width-.5)*mechSpriteWidths[3],
    dy:(1-longbowFit.socket[1]/longbowFit.height)*mechSpriteHeight,
    turret,length:longbowFit.muzzleLength
  };
  if(t===4){
    const {hand,bore,muzzle,weaponScale}=shiverveilAttachment;
    return {dx:(hand[0]-.5)*mechSpriteWidths[t],dy:(1-hand[1])*mechSpriteHeight,
      turret,length:(muzzle[0]-bore[0])*240*weaponScale};
  }
  const [dx,dy]=[[25,58],[25,57],[10,83],[5,91],[25,57],[9,91]][t];
  return {dx,dy,turret,length:turret?26:27};
}

const orbital = {radius: 95, core: 17.5, authorization: 42, impactVisual: 108, finish: 240};
const orbitalEffect = {style: 'energy', color: '#86eaff', tone: 24};
let orbitalAttack, orbitalAim = null, orbitalBeam = null;

let combatShake = null;

function kickCombatShake(strength) {
  const now = typeof mechVisualTick === 'number' ? mechVisualTick : 0;
  // Keep the strongest remaining impulse rather than summing split pellets.
  if (!combatShake || strength >= combatShake.strength * Math.max(0,1 - (now - combatShake.start) / 24)) {
    combatShake = {strength, start:now};
  }
}

const orbitalReadinessPending=new Set();

function resetOrbital() {
  if(typeof setOrbitalAudioDuck==='function')setOrbitalAudioDuck(false);
  orbitalReadinessPending.clear();
  combatShake = null;
  defeatedThisAttack.clear();
  scavengerQueue.length = 0;
  orbitalAttack = undefined;
  orbitalAim = null;
  orbitalBeam = null;
  systemsFailures.clear();
}

function trainingOrbitalLocked() {
  return typeof tutorialBattle!=='undefined' && tutorialBattle && !!campaignTrainingStage(campaign).orbitalLocked;
}

function chargeOrbital(attacker, defender, direct, damage) {
  if (trainingOrbitalLocked()) return;
  if (attacker.ai || orbitalAttack?.attacker !== attacker || attacker.orbitalUsed || defender === attacker || !damage) return;
  // Splash can upgrade to a direct hit, but additional pellets never award a second hit.
  const hit = direct ? 20 : 10;
  const improvement = Math.max(0, hit - orbitalAttack.hit);
  orbitalAttack.hit = Math.max(orbitalAttack.hit, hit);
  const previousCharge = attacker.orbitalCharge || 0;
  attacker.orbitalCharge = Math.min(100, (attacker.orbitalCharge || 0) + improvement + (defender.hp === 0 ? 25 : 0));
  if(previousCharge<100&&orbitalReady(attacker))orbitalReadinessPending.add(attacker);
}

function settleOrbitalReadiness(ended) {
  if(ended&&typeof combatComputer!=='undefined')combatComputer.discardQueued?.('orbital-ready-');
  for(const unit of orbitalReadinessPending){
    if(ended||!units.includes(unit)||!orbitalReady(unit))continue;
    if(typeof combatComputer!=='undefined')
      combatComputer.announce('orbital-ready-'+units.indexOf(unit),'Orbital strike ready.',3);
    if(typeof queueTacticalInfo==='function')queueTacticalInfo('ORBITAL STRIKE READY',
      'Satellite uplink established.', '#91e9a1', '◎', true, unit, 'info');
  }
  orbitalReadinessPending.clear();
}

function orbitalReady(unit) {
  return !trainingOrbitalLocked() && unit?.hp > 0 && !unit.vehicleId && !unit.orbitalUsed && !systemOffline(unit, 'comms') && unit.orbitalCharge >= 100;
}

function orbitalDisplayPilot() {
  const current = units[turn];
  if (current && !current.ai) return current;
  // For local play, retain the preceding surviving human while the CPU acts.
  for (let offset = 1; offset < units.length; offset++) {
    const pilot = units[(turn - offset + units.length) % units.length];
    if (!pilot.ai && pilot.hp > 0) return pilot;
  }
  return units.find(unit => !unit.ai);
}

function orbitalAvailable(unit) {
  return !paused && !windWarning && !busy && !over &&
    !(typeof reinforcementArrivalPending==='function'&&reinforcementArrivalPending()) && !shotBlockedForMissionSeat() && !unit?.ai && orbitalReady(unit);
}

function toggleOrbitalAim() {
  const unit = units[turn];
  if (jumpTargeting||!orbitalAvailable(unit)||typeof campaignGuideAllows==='function'&&!campaignGuideAllows('orbital')) return false;
  if (orbitalAim) {
    orbitalAim = null;
  } else {
    const facing = aimFacing(unit, unit.angle);
    const front = Math.max(...mechHitPieces[unit.t].flat().map(([x]) => x)) * mechScale(unit);
    const distance = Math.ceil(front + orbital.radius) + 1;
    orbitalAim = {x:clamp(Math.round(unit.x) + facing * distance, 0, W - 1)};
  }
  return true;
}

function launchOrbital(x) {
  const attacker = units[turn];
  if (!orbitalAvailable(attacker) || !Number.isFinite(x)||
    typeof campaignGuideAllows==='function'&&!campaignGuideAllows('orbital')) return false;
  x = clamp(x, 0, W - 1);
  orbitalAim = null;
  orbitalAttack = undefined;
  attacker.orbitalUsed = true;
  if(!attacker.ai&&typeof combatComputer!=='undefined')combatComputer.orbitalSpent(attacker);
  attacker.orbitalCharge = 0;
  attacker.hasFired = true;
  orbitalBeam = {x, y: ground(x), age: 0};
  busy = true;
  notice = 'ORBITAL STRIKE · AUTHORIZATION CONFIRMED';
  playOrbitalSound(false,x);
  sync();
  return true;
}

function orbitalBodyIntersects(body,x) {
  return collisionBodyIntersectsBand(body,x-orbital.radius,x+orbital.radius);
}

function orbitalFalloff(distance) {
  return clamp((orbital.radius-distance)/(orbital.radius-orbital.core),0,1);
}

function orbitalDamageAt(unit,x,attacker) {
  const cap=battleProfile==='standard'?170:90;
  const baseHealth=unit.ai&&!unit.aircraftId&&campaignOpeningRelief() ?
    chassisMaxHealth(unit.t,battleProfile) : unit.max;
  // Preserve centre-based falloff and allow one point for a grazing hull.
  const fraction=typeof balancedOrbitalFraction==='function'?balancedOrbitalFraction(unit):null;
  const central=fraction==null?Math.min(cap,baseHealth*.48):unit.max*fraction;
  const raw=Math.max(1,Math.round(central*orbitalFalloff(Math.abs(unit.x-x))));
  return Math.min(unit.hp,campaignEnemyDamage(attacker,raw));
}

function orbitalNeutral(attacker,unit) {
  return attacker!==unit&&typeof battleFactionRelation==='function'&&battleFactionRelation(attacker,unit)==='neutral';
}

function orbitalFriendly(attacker,unit) {
  return unit===attacker||(typeof combatHostile==='function'&&!combatHostile(attacker,unit));
}

function orbitalUnitContacts(x,attacker) {
  return collisionBodies().flatMap(body=>{
    const {unit}=body;
    if(!unit||!orbitalBodyIntersects(body,x))return [];
    const raw=orbitalDamageAt(unit,x,attacker);
    const damage=playerShieldBlocks(unit,attacker)?0:damageAfterShield(raw,shieldAbsorption(unit),attacker);
    return [{unit,raw,damage}];
  });
}

function analyzeOrbitalTarget(x, attacker = units[turn]) {
  const friendly=[],neutral=[],hostile=[];
  for(const contact of orbitalUnitContacts(x,attacker)){
    (orbitalNeutral(attacker,contact.unit)?neutral:orbitalFriendly(attacker,contact.unit)?friendly:hostile).push(contact);
  }
  const fortress=typeof missionState!=='undefined'&&missionState;
  return {friendly,neutral,hostile,structures:fortress ? fortressOrbitalContacts(x) : []};
}

function orbitalCrosshairColor({friendly,neutral=[],hostile,structures}) {
  if (friendly.length||neutral.length) return '#ffe275';
  return hostile.length || structures.length ? '#ff777e' : '#a5f3ff';
}

function tickOrbital() {
  const beam = orbitalBeam;
  if (!beam || paused) return;
  beam.age++;
  if (beam.age === orbital.authorization) playOrbitalSound(true,beam.x);
  if (beam.age === orbital.impactVisual) {
    const attacker = units[turn];
    const fortress = typeof missionState !== 'undefined' && missionState;
    const contacts=orbitalUnitContacts(beam.x,attacker);
    let total=fortress && !beam.installation ? fortressOrbitalDamage(attacker,beam.x) : 0;
    for(const {unit,raw} of contacts){
      const damage=shieldAdjustedDamage(unit,beam.installation ? Math.min(raw,28) : raw,beam.x,beam.y,attacker);
      if(damage<=0)continue;
      if(unit.aircraftId){
        total+=applyAircraftDamage(attacker,unit,damage,true);
        continue;
      }
      const priorHP = unit.hp;
      applyMechHitPoints(unit, damage);
      if(typeof activeCampaignGuide==='function'&&activeCampaignGuide()?.id==='orbital'&&
        unit.hp<priorHP&&combatHostile(attacker,unit))beam.trainingHit=true;
      if(typeof recordHostileThreat==='function')recordHostileThreat(unit,attacker,damage,priorHP);
      applyComponentDamage(unit, priorHP, beam.x, beam.y, false);
      total += damage;
      if (unit !== attacker) attacker.credits += damage;
      recordMechHit(unit, beam.x, damage);
      showDamageLabel(unit,{x: unit.x, y: Math.max(100, ground(unit.x) - 120 * mechScale(unit)), hit: damage, life: 100, color: unit.ai ? orbitalEffect.color : playerDamageColor});
    }
    if(fortress&&missionOutcome()==='victory'&&typeof beginFortressAircraftWithdrawal==='function')
      beginFortressAircraftWithdrawal();
    normalizeAimAngles();
    beam.groundImpact = excavateTerrain(beam.x, beam.y, 62, 4);
    notice = 'Orbital Strike · ' + Math.round(total) + ' damage';
    sync();
    effects.push({x:beam.x,y:beam.y,w:3,r:66,profile:orbitalEffect,age:0,life:64,groundImpact:beam.groundImpact});
    kickCombatShake(8);
    playOrbitalSound('impact',beam.x);
    if (typeof flushSystemsWarning === 'function') flushSystemsWarning();
  }
  if (beam.age >= orbital.finish) {
    if(typeof setOrbitalAudioDuck==='function')setOrbitalAudioDuck(false);
    orbitalBeam = null;
    const attacker=units[turn];
    if(typeof activeCampaignGuide==='function'&&activeCampaignGuide()?.id==='orbital'&&attacker===units[0]){
      if(beam.trainingHit)campaignGuideAction(attacker,'orbital');
      if(!beam.trainingHit){
        attacker.orbitalUsed=false;
        attacker.orbitalCharge=100;
      }
    }
    if(!attacker.ai&&typeof resetCombatWeaponSelection==='function')resetCombatWeaponSelection();
    if(!attacker.ai&&typeof combatComputer!=='undefined')
      combatComputer.announce('orbital-complete-'+units.indexOf(attacker),'Orbital strike complete.',3,true);
  }
}

const systemThresholds = [.50, .25, .10];
const electronicSystems = ['targeting', 'power', 'comms'];
const mountSystems = ['port', 'starboard'];
const chassisMounts = [
  [['Rifle arm', [1, 3]], ['Grenade mount', [2, 4]]],
  [['Rocket rack', [1, 4]], ['Ordnance arm', [2, 3]]],
  [['Twin turret', [1, 3]], ['Missile mount', [2, 4]]],
  [['Precision turret', [1, 3]], ['Cluster rack', [2, 4]]],
  [['Phase arm', [1, 2, 4]], ['Missile rack', [3]]],
  [['Heavy cannon mount', [1, 3]], ['Seismic rack', [2, 4]]]
];
const componentNames = {targeting: 'Targeting computer', power: 'Weapon power', comms: 'Communications'};
let systemsFailures = new Map();

function componentName(unit, id) {
  return componentNames[id] ?? chassisMounts[unit.t][mountSystems.indexOf(id)][0];
}

const electronicInterference={
  targeting:['Targeting system jammed.','Targeting system online.'],
  comms:['Communications jammed.','Communications online.'],
  power:['Weapon power disrupted.','Weapon power restored.'],
  shield:['Shield interference detected.','Shield strength restored.']
};

function announceInterference(unit,key,line,heading,audible=true){
  if(typeof queueTacticalInfo==='function')
    queueTacticalInfo(heading??(unit.ai?'ENEMY SYSTEMS INTELLIGENCE':'SYSTEMS INTELLIGENCE'),line,'#65dfff','◇',false,
      null,unit.ai?'enemy':'info',unit.ai?null:unit);
  if(!audible||typeof combatComputer==='undefined')return;
  combatComputer.tactical(key+'-'+units.indexOf(unit),line,4);
}

function interferenceActive(unit,id){
  return unit?.electronicJam?.system===id&&!unit.electronicJam.recovered;
}

function applyElectronicInterference(unit,random=Math.random){
  const now=(typeof actorTurnClock==='function'?actorTurnClock(unit):combatRound);
  if(unit.electronicJam&&(!unit.electronicJam.recovered||now<=unit.electronicJam.until))return false;
  const choices=Object.keys(electronicInterference).filter(id=>id==='shield'?
    shieldAbsorption(unit)>0:!permanentSystemOffline(unit,id));
  if(typeof arcadeEncounterBalance==='function'&&arcadeEncounterBalance()&&unit.electronicJam?.recovered){
    const previous=choices.indexOf(unit.electronicJam.system);
    if(previous>=0)choices.splice(previous,1);
  }
  if(!choices.length)return false;
  const system=choices[Math.floor(random()*choices.length)];
  const until=now+(typeof rotatingTurns!=='undefined'&&rotatingTurns?2:units.indexOf(unit)<=turn?2:1);
  unit.electronicJam={system,until,recovered:false};
  announceInterference(unit,'jam-'+until,electronicInterference[system][0],
    system==='power'?'WEAPON POWER DISRUPTED':undefined);
  return true;
}

function updateElectronicInterference(unit){
  const jam=unit.electronicJam;
  if(!jam||jam.recovered||(typeof actorTurnClock==='function'?actorTurnClock(unit):combatRound)<jam.until)return;
  jam.recovered=true;
  if(jam.system==='shield'?shieldAbsorption(unit)>0:!permanentSystemOffline(unit,jam.system))
    announceInterference(unit,'unjam-'+jam.until,electronicInterference[jam.system][1],
      jam.system==='power'?'WEAPON POWER RESTORED':undefined);
}

function validElectronicInterference(jam,round){
  return jam===undefined||Boolean(jam&&Object.hasOwn(electronicInterference,jam.system)&&
    Number.isSafeInteger(jam.until)&&jam.until>=2&&jam.until<=round+2&&typeof jam.recovered==='boolean'&&
    (!jam.recovered||jam.until<=round));
}

function permanentSystemOffline(unit,id){
  if(id==='targeting'&&unit.enemyUnitId==='leviathan'&&typeof siegeLost==='function'&&siegeLost(unit,'radar'))return true;
  return Boolean(unit.failedSystems?.includes(id));
}

function systemOffline(unit,id){
  return permanentSystemOffline(unit,id)||interferenceActive(unit,id)||
    (id==='targeting'&&unit.spectreUntil!==undefined&&typeof combatRound==='number'&&(typeof actorTurnClock==='function'?actorTurnClock(unit):combatRound)<unit.spectreUntil);
}

function weaponMountOffline(unit, slot) {
  if(unit.enemyUnitId==='jackal'&&typeof jackalArmIndex==='function')return slot>0&&jackalArmIndex(unit)<0;
  return slot > 0 && chassisMounts[unit.t].some(([, slots], i) =>
    slots.includes(slot) && systemOffline(unit, mountSystems[i]));
}

function weaponConsumesAmmo(unit,slot){
  return slot>0&&!(unit.enemyUnitId==='executor'&&arsenal(unit)[slot]===railMortar);
}

function weaponAvailable(unit, slot, ignoreCooldown = false) {
  if(!ignoreCooldown&&unit.ai&&typeof arcadeWeaponReady==='function'&&!arcadeWeaponReady(unit,slot))return false;
  if(typeof quadMech==='function'&&quadMech(unit))
    return slot===0&&(unit.enemyUnitId==='spectre'||!((unit.quadLost||0)&16));
  if (unit.vehicleId) return slot === 0;
  if(slot>0&&unit.enemyUnitId==='stalker'&&unit.stalkerArmDetached)return false;
  if(slot>0&&unit.enemyUnitId==='jackal'&&typeof jackalArmIndex==='function'&&jackalArmIndex(unit)<0)return false;
  if(typeof heavyMech==='function'&&heavyMech(unit)&&!heavyMounts(unit,slot).length)return false;
  return !weaponConsumesAmmo(unit,slot) || (!!unit.ammo[slot] && !weaponMountOffline(unit, slot));
}

function maxFiringPower(unit) {
  return systemOffline(unit, 'power') ? 75 : 100;
}

let playerTurnOpenedRound=0;

function usesPlayerPowerRecovery(unit) {
  return typeof units!=='undefined' && unit===units[0] && !unit.ai && typeof mode!=='undefined' && mode!=='local';
}

function playerPowerCompromised(unit) {
  return unit?.powerRecoveryRound!==undefined;
}

function updatePlayerPowerRecovery(unit) {
  playerTurnOpenedRound=(typeof actorTurnClock==='function'?actorTurnClock(unit):combatRound);
  if(!playerPowerCompromised(unit)||unit.hp<=0||playerTurnOpenedRound<unit.powerRecoveryRound)return false;
  delete unit.powerRecoveryRound;
  unit.failedSystems=unit.failedSystems.filter(id=>id!=='power');
  const line='Weapon power restored.';
  if(typeof queueTacticalInfo==='function')
    queueTacticalInfo('WEAPON POWER RESTORED','Maximum output is 100%.','#91e9a1','◇',false,null,'info',unit);
  if(typeof combatComputer!=='undefined'){
    combatComputer.rearmPowerFailure?.(unit);
    combatComputer.tactical('player-power-restored-'+playerTurnOpenedRound,line,4);
  }
  return true;
}

function validPlayerPowerRecovery(unit,index,mode,round) {
  const expires=unit.powerRecoveryRound;
  return expires===undefined||index===0&&mode!=='local'&&!unit.ai&&unit.hp>0&&
    Array.isArray(unit.failedSystems)&&unit.failedSystems.includes('power')&&
    Number.isSafeInteger(expires)&&expires>round&&expires<=round+3;
}

function applyComponentDamage(unit, previousHP, x, y, direct) {
  if (unit.vehicleId || unit.objectiveObject || unit.hp <= 0 || unit.hp >= previousHP) return;
  const parts=[unit.quadLost,unit.heavyLost,Object.keys(unit.jackalArms??{}).length,unit.stalkerArmDetached].join('/');
  if(typeof quadMech==='function'&&quadMech(unit))damageQuadComponent(unit,previousHP,x,y,direct);
  if(typeof heavyMech==='function'&&heavyMech(unit))damageHeavyMounts(unit,previousHP,x,y,direct);
  if(unit.hp<=0)return;
  if(direct&&typeof damageMobility==='function')damageMobility(unit,previousHP,y);
  for (const [index, threshold] of systemThresholds.entries()) {
    const bit = 1 << index;
    if (unit.hp / unit.max > threshold || previousHP / unit.max <= threshold ||
        ((unit.systemBands || 0) & bit)) continue;
    unit.systemBands = (unit.systemBands || 0) | bit;
    const dx = (x - unit.x) * (unit.facing === -1 ? -1 : 1);
    const height = mechBaseY(unit) - y;
    const preferred = Math.abs(dx) >= 16 ? (dx < 0 ? 'port' : 'starboard') :
      height >= 67 ? 'targeting' : height <= 29 ? 'power' : 'comms';
    const available = [...electronicSystems, ...mountSystems].filter(id => !permanentSystemOffline(unit,id)||
      id==='power'&&direct&&preferred==='power'&&playerPowerCompromised(unit));
    if(!available.length)continue;
    // A deterministic spatial sample varies splash failures without perturbing battle RNG.
    const seed = Math.imul(Math.round(x * 31 + y * 17), 73856093) ^
      Math.imul(Math.round(unit.x) + index * 11, 19349663);
    const id = direct && available.includes(preferred) ? preferred : available[(seed >>> 0) % available.length];
    unit.failedSystems ??= [];
    if(!unit.failedSystems.includes(id))unit.failedSystems.push(id);
    if(id==='power'&&usesPlayerPowerRecovery(unit))unit.powerRecoveryRound=(playerTurnOpenedRound||combatRound)+3;
    if(!playerPowerCompromised(unit))unit.power=Math.min(unit.power,maxFiringPower(unit));
    if (!systemsFailures.has(unit)) systemsFailures.set(unit, []);
    systemsFailures.get(unit).push(componentName(unit, id));
  }
  if(typeof updateJackalDamage==='function')updateJackalDamage(unit);
  if(typeof updateStalkerDamage==='function')updateStalkerDamage(unit);
  if(typeof emitSound==='function'){
    const detached=parts!==[unit.quadLost,unit.heavyLost,Object.keys(unit.jackalArms??{}).length,unit.stalkerArmDetached].join('/');
    const electronic=systemsFailures.get(unit)?.length>0;
    if(detached&&typeof scheduleSoundEffect==='function')scheduleSoundEffect('damage.falling_debris',x,450);
    if(detached||electronic||direct)emitSound(detached?'damage.limb_separation':electronic?'damage.electrical_arcing':
      previousHP-unit.hp>unit.max*.18?'damage.armour_penetration':'damage.metal_impact',x,{cooldown:140});
  }
}

function systemRepairDetail(unit,id,pending=false) {
  const restored={targeting:'Aiming guides restored.',power:'Maximum output restored to 100%.',
    comms:'Orbital Strike communications restored.'};
  const delivery={targeting:'Restores aiming guides on delivery.',power:'Restores maximum weapon output on delivery.',
    comms:'Restores Orbital Strike communications on delivery.'};
  return componentName(unit,id)+'. '+(pending?delivery:restored)[id];
}

function repairElectronicSystems(unit, requested = electronicSystems) {
  if (!unit.failedSystems) return [];
  const repaired = unit.failedSystems.filter(id => electronicSystems.includes(id) && requested.includes(id) &&
    !(id==='power'&&playerPowerCompromised(unit)));
  unit.failedSystems = unit.failedSystems.filter(id => !repaired.includes(id));
  return repaired.map(id => componentName(unit, id));
}

const salvageSeed = new Uint32Array(1);
if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(salvageSeed);
else salvageSeed[0] = Date.now();
const scavengerQueue = [];
const scavengerQueueLimit = 11; // Ground roster plus the bounded aircraft wreck pool.
const scavengerTiming = {launch:24, outbound:84, scan:60, inbound:84, dock:18};
const scavengerDuration = Object.values(scavengerTiming).reduce((sum, ticks) => sum + ticks, 0);
const scavengerLegTicks = scavengerTiming.outbound + scavengerTiming.scan;
const recoveryReportTicks = 270;

function scavengerExpeditionDuration(route) {
  return scavengerDuration + (route.length - 1) * scavengerLegTicks;
}

function salvageRandom() {
  salvageSeed[0] = Math.imul(salvageSeed[0], 1664525) + 1013904223;
  return salvageSeed[0] / 2 ** 32;
}

function scavengerChance(unit) {
  const [baseChance,healthBonus,maxChance]=typeof combatBalanceRules==='function'?combatBalanceRules().shared.salvageChance:
    [scavengerTuning.baseChance,scavengerTuning.healthBonus,scavengerTuning.maxChance];
  return clamp(baseChance + healthBonus * (1 - unit.hp / unit.max), baseChance, maxChance);
}

function scavengerWreck(stop) {
  return stop.airWreck??units[stop.wreck];
}

function planScavengerRecovery(pilot, wreck, random) {
  const operation = wreck.aircraftId ?
    {airWreck:{id:wreck.id,aircraftId:wreck.aircraftId,x:wreck.x},outcome:'none'} :
    {wreck:units.indexOf(wreck),outcome:'none'};
  if (random() >= scavengerChance(pilot)) return operation;
  const rules=typeof arcadeEncounterBalance==='function'?arcadeEncounterBalance()?.salvage:null;
  const range=rules&&arcadeSalvageArmourRange(wreck);
  if(range){
    const options=['ammunition','repair','combined','armour'];
    const weights=(pilot.hp/pilot.max<rules.lowArmour?rules.emergencyWeights:rules.weights).slice();
    if(pilot.hp>=pilot.max)weights[3]=0;
    if(!nextElectronicRepair(pilot))weights[1]=0;
    operation.outcome=weightedBalanceChoice(options,option=>weights[options.indexOf(option)],random);
    operation.armourFraction=range[0]+random()*(range[1]-range[0]);
  }else{
    const {ammunition,repair,combined}=scavengerTuning.rewards;
    const choice=random()*(ammunition+repair+combined);
    operation.outcome=choice<ammunition?'ammunition':choice<ammunition+repair?'repair':'combined';
  }
  operation.weaponRoll = random();
  operation.rounds = Math.min(random()<.5?1:2,wreck.aircraftId||wreck.vehicleId||wreck.objectiveAsset==='convoy'?1:2);
  operation.systemRoll = random();
  return operation;
}

function selectSalvageAmmo(unit, {weaponRoll, rounds}) {
  const slots=unit.ammo.map((count,slot)=>slot>0 && count<effectiveAmmoCapacity(unit,slot) &&
    !weaponMountOffline(unit,slot)?slot:0).filter(Boolean);
  if (!slots.length) return null;
  const slot=slots[Math.floor(weaponRoll*slots.length)];
  return {slot,rounds:Math.min(rounds,effectiveAmmoCapacity(unit,slot)-unit.ammo[slot])};
}

function selectSalvageSystem(unit, {systemRoll}) {
  const failed=electronicSystems.filter(id=>electronicRepairAvailable(unit,id));
  return failed[Math.floor(systemRoll*failed.length)] ?? null;
}

const beaconSalvageChance = .05;
const scavengerFlightSeed = new Uint32Array(1);
scavengerFlightSeed[0]=salvageSeed[0]^0x91b0af35;
function scavengerFlightRandom() {
  scavengerFlightSeed[0]=Math.imul(scavengerFlightSeed[0],1664525)+1013904223;
  return scavengerFlightSeed[0]/2**32;
}
function scavengerBeaconRandom() { return scavengerFlightRandom(); }
const ammoUpgradeSeed=new Uint32Array([salvageSeed[0]^0xa72639ef]);
function scavengerUpgradeRandom(){
  ammoUpgradeSeed[0]=Math.imul(ammoUpgradeSeed[0],1664525)+1013904223;
  return ammoUpgradeSeed[0]/2**32;
}

const shieldSalvageSeed = new Uint32Array([salvageSeed[0]^0xb40c7431]);
function scavengerShieldRandom() {
  shieldSalvageSeed[0]=Math.imul(shieldSalvageSeed[0],1664525)+1013904223;
  return shieldSalvageSeed[0]/2**32;
}

function canRecoverRefitBeacon(pilot) {
  return !over && pilot===units[0] && !isEmergencyResupplyBattle() &&
    !emergencyResupply?.beaconAcquired && !emergencyResupply?.authorized && !emergencyResupply?.consumed;
}

function applyScavengerCargo(unit,cargo,ammoOnly) {
  if(!cargo) return;
  if(cargo.ammo){
    const {slot,rounds}=cargo.ammo;
    const capacity=effectiveAmmoCapacity(unit,slot);
    if(!weaponMountOffline(unit,slot))unit.ammo[slot]+=Math.max(0,Math.min(rounds,capacity-unit.ammo[slot]));
  }
  if(ammoOnly)return;
  if(cargo.system)repairElectronicSystems(unit,[cargo.system]);
  unit.hp+=Math.max(0,Math.min(cargo.armour,unit.max-unit.hp));
}

function discoverScavengerCargo(expedition,index,announce=true) {
  const operation=expedition.route[index];
  if (Object.hasOwn(operation,'cargo')) return;
  const unit=units[expedition.pilot];
  const projected={...unit,ammo:unit.ammo.slice(),failedSystems:[...(unit.failedSystems??[])]};
  const ammoOnly=over||expedition.final;
  const wreck=scavengerWreck(operation);
  const lightWreck=Boolean(wreck?.aircraftId||wreck?.vehicleId);
  for(const stop of expedition.route.slice(0,index))applyScavengerCargo(projected,stop.cargo,ammoOnly);

  const cargo={ammo:null,system:null,armour:0,beacon:false};
  if(operation.outcome!=='none'){
    if(ammoOnly||['ammunition','combined'].includes(operation.outcome))cargo.ammo=selectSalvageAmmo(projected,operation);
    if(!ammoOnly){
      const armour=operation.armourFraction??scavengerTuning.fallbackArmour*(lightWreck?.5:1);
      if(operation.outcome==='armour')cargo.armour=Math.max(0,Math.min(projected.max-projected.hp,Math.round(projected.max*armour)));
      if(operation.outcome==='repair'||operation.outcome==='combined'||(!cargo.ammo&&!cargo.armour)){
        cargo.system=selectSalvageSystem(projected,operation);
      }
      if(!cargo.system&&!cargo.ammo&&!cargo.armour){
        cargo.ammo=selectSalvageAmmo(projected,operation);
        if(!cargo.ammo)cargo.armour=Math.max(0,Math.min(projected.max-projected.hp,
          Math.round(projected.max*armour)));
      }
      cargo.beacon=operation.beaconCandidate===true&&canRecoverRefitBeacon(unit)&&
        !expedition.route.some(stop=>stop.cargo?.beacon);
    }
  }
  const item=operation.equipmentCandidate ?? (operation.shieldCandidate ? 'shield' : null);
  cargo.equipment=item && equipmentQuantity(unit,item) +
    expedition.route.slice(0,index).filter(stop=>(stop.cargo?.equipment ?? (stop.cargo?.shield ? 'shield' : null))===item).length <
    equipmentConfig[item].capacity ? item : null;
  cargo.upgradeSlot=operation.upgradeSlot??null;
  operation.cargo=cargo;
  if(!announce)return;
  const details=[];
  if(cargo.ammo)details.push('+'+cargo.ammo.rounds+' '+arsenal(unit)[cargo.ammo.slot][0]);
  if(cargo.system)details.push(systemRepairDetail(unit,cargo.system,true));
  if(cargo.armour)details.push('+'+Math.round(cargo.armour)+' ARMOUR');
  if(cargo.upgradeSlot)details.push('CAPACITY UPGRADE · '+arsenal(unit)[cargo.upgradeSlot][0]+' +1');
  if(cargo.beacon)details.push('EMERGENCY REFIT BEACON');
  if(cargo.equipment)details.push('+1 '+equipmentConfig[cargo.equipment].name.toUpperCase());
  queueTacticalInfo(cargo.beacon?'RARE SALVAGE RECOVERED':details.length?'SALVAGE RECOVERED':'SCAN COMPLETE',
    details.join('\n')||'No usable parts or supplies.',
    cargo.beacon?'#ffcf80':details.length?'#91e9a1':'#a8dcff','▣',true,null,'info',unit,
    {duration:recoveryReportTicks});
}

function deliverScavengerRecovery(expedition) {
  const unit=units[expedition.pilot];
  if(!unit||unit.ai||unit.hp<=0)return;
  const ammoOnly=over||expedition.final;
  // Legacy saves may already be past the scan without a recorded payload.
  expedition.route.forEach((_,i)=>discoverScavengerCargo(expedition,i,false));
  const recovered={ammo:0,armour:0,systems:0,beacon:false,upgrade:false};
  for(const stop of expedition.route){
    const beforeHP=unit.hp;
    const beforeAmmo=stop.cargo.ammo?unit.ammo[stop.cargo.ammo.slot]:0;
    const failed=unit.failedSystems?.length??0;
    applyScavengerCargo(unit,stop.cargo,ammoOnly);
    if(stop.cargo.ammo)recovered.ammo+=unit.ammo[stop.cargo.ammo.slot]-beforeAmmo;
    recovered.armour+=unit.hp-beforeHP;
    recovered.systems+=failed-(unit.failedSystems?.length??0);
    if(stop.cargo.upgradeSlot&&grantAmmoUpgrade(unit,stop.cargo.upgradeSlot))recovered.upgrade=true;
    const item=stop.cargo.equipment ?? (stop.cargo.shield ? 'shield' : null);
    if(item && equipmentQuantity(unit,item)<equipmentConfig[item].capacity){
      unit.equipment ??= {};
      unit.equipment[item]=equipmentQuantity(unit,item)+1;
      if(item==='shield')recovered.shield=true;
      else (recovered.equipment??=[]).push(item);
    }
    if(!ammoOnly&&stop.cargo.beacon&&canRecoverRefitBeacon(unit)){
      emergencyResupply.beaconAcquired=true;
      recovered.beacon=true;
      updateEmergencyResupplyAvailability();
    }
  }
  const remaining=systemsFailures.get(unit)?.filter(name=>
    unit.failedSystems?.some(id=>componentName(unit,id)===name));
  if(remaining?.length)systemsFailures.set(unit,remaining);
  else systemsFailures.delete(unit);
  if(recovered.ammo>0&&typeof emitSound==='function')emitSound('equipment.ammunition_loading',unit.x);
  if(typeof combatComputer!=='undefined')combatComputer.cargo(unit,recovered);
  if(typeof campaignGuideAction==='function')campaignGuideAction(unit,'salvage',recovered);
  if(!over&&(unit===units[turn]||unit===orbitalDisplayPilot()))sync();
}

function queueScavengerExpedition(pilot, wrecks, random=salvageRandom) {
  if(!wrecks.length)return;
  const trainingRecovery=typeof campaignGuideRecovery==='function'&&campaignGuideRecovery(pilot);
  if(trainingRecovery)random=()=>0;
  const route=[];
  let x=pilot.x;
  while(wrecks.length){
    wrecks.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x));
    const wreck=wrecks.shift();
    route.push(planScavengerRecovery(pilot,wreck,random));
    x=wreck.x;
  }
  if(!route.length)return;
  const eligible=ammoUpgradeSlots(pilot);
  const successful=route.find(stop=>stop.outcome!=='none');
  if(!trainingRecovery&&over&&!isEmergencyResupplyBattle()&&eligible.length&&successful&&scavengerUpgradeRandom()<.2)
    successful.upgradeSlot=eligible[Math.floor(scavengerUpgradeRandom()*eligible.length)];
  const beaconChance=typeof arcadeEncounterBalance==='function'?(arcadeEncounterBalance()?.refitBeacon??
    combatBalanceRules().shared.refitBeacon):beaconSalvageChance;
  if(canRecoverRefitBeacon(pilot))for(const stop of route){
    if(stop.outcome!=='none')stop.beaconCandidate=scavengerBeaconRandom()<beaconChance;
  }
  if(pilot===units[0]&&successful)successful.equipmentCandidate=equipmentRecovery(pilot,scavengerShieldRandom);
  scavengerQueue.push({pilot:units.indexOf(pilot),age:0,route,final:over,
    flight:{altitude:scavengerFlightRandom(),curve:scavengerFlightRandom()}});
}

function resolveBattleSalvage(attacker, random = salvageRandom) {
  for(let index=scavengerQueue.length-1;index>=0;index--){
    if(units[scavengerQueue[index].pilot]?.hp<=0)scavengerQueue.splice(index,1);
  }
  const friendly=attacker?.ai&&typeof battleFactionStatus==='function'&&battleFactionStatus(attacker)==='friendly';
  const pilot=friendly?units[0]:attacker;
  if(pilot&&!pilot.ai&&pilot.hp>0&&defeatedThisAttack.size){
    const ready=[];
    for(const wreck of defeatedThisAttack){
      if(wreck===pilot||(wreck.objectiveAsset&&wreck.objectiveAsset!=='convoy')||typeof battleFactionRelation==='function'&&
        ['friendly','neutral'].includes(battleFactionRelation(pilot,wreck)))continue;
      if(wreck.jackalCrash)wreck.jackalCrash.pilot=units.indexOf(pilot);
      else ready.push(wreck);
    }
    queueScavengerExpedition(pilot,ready,random);
  }
  defeatedThisAttack.clear();
}

function scavengerMayFly() {
  return !over || (typeof battleEnding !== 'undefined' && !!battleEnding?.recovering);
}

function tickScavenger() {
  if (paused || !scavengerMayFly() || !scavengerQueue.length) return;
  const expedition = scavengerQueue[0];
  if (units[expedition.pilot].hp <= 0) {
    scavengerQueue.shift();
    return;
  }
  expedition.age++;
  if(typeof emitSound==='function'){
    if(expedition.age===1)emitSound('salvage.drone_launch',units[expedition.pilot].x);
    const scan=expedition.age-scavengerTiming.launch;
    if(scan>=0&&scan%scavengerLegTicks===0&&scan/scavengerLegTicks<expedition.route.length)
      emitSound('salvage.scanning',scavengerWreck(expedition.route[scan/scavengerLegTicks])?.x);
  }
  const elapsed=expedition.age-scavengerTiming.launch;
  if(elapsed>0 && elapsed%scavengerLegTicks===0){
    const index=elapsed/scavengerLegTicks-1;
    if(index<expedition.route.length){
      discoverScavengerCargo(expedition,index);
      if(typeof emitSound==='function'&&expedition.route[index].outcome!=='none')
        emitSound('salvage.collection',scavengerWreck(expedition.route[index])?.x);
    }
  }
  if (expedition.age >= scavengerExpeditionDuration(expedition.route)) {
    scavengerQueue.shift();
    deliverScavengerRecovery(expedition);
    if(typeof emitSound==='function')emitSound('salvage.docking',units[expedition.pilot].x);
  }
}

function restoreScavengerQueue(state) {
  scavengerQueue.length = 0;
  if ((state.over && state.upgradeRecoveryAge===undefined) || !Array.isArray(state.scavengers)) return;
  const usedWrecks = new Set();
  const odds = value => Number.isFinite(value) && value >= 0 && value < 1;
  for (const record of state.scavengers.slice(0, scavengerQueueLimit)) {
    if (!record || !Number.isInteger(record.pilot)) continue;
    const {pilot, age} = record;
    const route = Array.isArray(record.route) ? record.route : [record];
    if (!units[pilot] || units[pilot].ai || units[pilot].hp <= 0 ||
        !route.length || route.length + usedWrecks.size > scavengerQueueLimit ||
        !Number.isInteger(age) || age < 0 || age >= scavengerExpeditionDuration(route)) continue;
    const localWrecks = new Set();
    const cleanRoute = [];
    for (const stop of route) {
      if (!stop) break;
      const {wreck,airWreck,outcome,weaponRoll,rounds,systemRoll}=stop;
      const airId=airWreck?.id;
      const validAir=airWreck&&Number.isInteger(airId)&&airId>0&&typeof combatAircraft!=='undefined'&&
        Object.hasOwn(combatAircraft,airWreck.aircraftId)&&Number.isFinite(airWreck.x)&&airWreck.x>=0&&airWreck.x<W;
      const validGround=Number.isInteger(wreck)&&units[wreck]?.hp<=0&&
        (state.mission?state.mode==='campaign'&&wreck>=2&&!!units[wreck].vehicleId:state.mode!=='fortress');
      const key=validAir?'air:'+airId:wreck;
      if (!(airWreck ? validAir : validGround) ||
          usedWrecks.has(key) || localWrecks.has(key) || typeof outcome !== 'string' ||
          (outcome !== 'none' && (!Object.hasOwn(scavengerTuning.rewards, outcome)&&outcome!=='armour' ||
            (outcome==='armour'&&(!odds(stop.armourFraction)||stop.armourFraction>.30)) ||
            (stop.armourFraction!==undefined&&(state.mode!=='arcade'||!odds(stop.armourFraction)||stop.armourFraction>.30)) ||
            !odds(weaponRoll) || !odds(systemRoll) || (rounds !== 1 && rounds !== 2)))) break;
      localWrecks.add(key);
      const cargo=stop.cargo;
      const upgrade=slot=>slot==null || (Number.isInteger(slot)&&slot>0&&slot<arsenal(units[pilot]).length);
      if(!upgrade(stop.upgradeSlot)||!upgrade(cargo?.upgradeSlot)||
        (cargo?.shield!==undefined&&typeof cargo.shield!=='boolean')||
        ([cargo?.equipment,stop.equipmentCandidate].some(id=>id!=null&&id!=='targeting'&&!Object.hasOwn(equipmentConfig,id)))||
        ((cargo?.equipment||stop.equipmentCandidate||cargo?.shield||stop.shieldCandidate)&& (pilot!==0||outcome==='none')))break;
      if(cargo!==undefined && (!cargo || typeof cargo.beacon!=='boolean' ||
        !Number.isFinite(cargo.armour) || cargo.armour<0 || cargo.armour>Math.round(units[pilot].max*(stop.armourFraction??scavengerTuning.fallbackArmour)) ||
        (cargo.system!==null&&!electronicSystems.includes(cargo.system)) ||
        (cargo.ammo!==null&&(!cargo.ammo||!Number.isInteger(cargo.ammo.slot)||cargo.ammo.slot<1||
          cargo.ammo.slot>=arsenal(units[pilot]).length||![1,2].includes(cargo.ammo.rounds))))) break;
      cleanRoute.push({...(validAir?{airWreck:{id:airId,aircraftId:airWreck.aircraftId,x:airWreck.x}}:{wreck}),outcome,...(outcome==='none'?{}:{weaponRoll,rounds,systemRoll,armourFraction:stop.armourFraction}),
        upgradeSlot:stop.upgradeSlot,equipmentCandidate:stop.equipmentCandidate==='targeting'?null:stop.equipmentCandidate,shieldCandidate:stop.shieldCandidate===true,beaconCandidate:stop.beaconCandidate===true,...(cargo?{cargo:{...cargo,equipment:cargo.equipment==='targeting'?null:cargo.equipment,ammo:cargo.ammo&&{...cargo.ammo}}}:{})});
    }
    if (cleanRoute.length !== route.length) continue;
    for (const wreck of localWrecks) usedWrecks.add(wreck);
    const flight=record.flight;
    scavengerQueue.push({pilot,age:scavengerQueue.length?0:age,route:cleanRoute,
      final:record.final===true,
      flight:odds(flight?.altitude)&&odds(flight?.curve)?{...flight}:{altitude:.5,curve:.5}});
    const expedition=scavengerQueue.at(-1);
    cleanRoute.forEach((_,i)=>{
      if(expedition.age>=scavengerTiming.launch+(i+1)*scavengerLegTicks)discoverScavengerCargo(expedition,i,false);
    });
  }
}

const historyStride = 6;
const maxHistoryPoints = 120;
const projectileHistory = new WeakMap();

function recordProjectilePoint(shot, hit, ended) {
  const path = projectileHistory.get(shot);
  if (!path) return;
  if (hit || ended || shot.age % historyStride === 0) {
    const point = [Math.round(shot.x), Math.round(shot.y)];
    if (path.points.length < maxHistoryPoints) path.points.push(point);
    else path.points[maxHistoryPoints - 1] = point;
    if (hit) path.impact = true;
  }
}

function restoreComponentState(unit) {
  const allowed = [...electronicSystems, ...mountSystems];
  unit.failedSystems = Array.isArray(unit.failedSystems) ?
    [...new Set(unit.failedSystems.filter(id => allowed.includes(id)))].slice(0, 3) : [];
  // Older pilots below a threshold start intact; earlier bands are not replayed on load.
  unit.systemBands = Number.isInteger(unit.systemBands) ? unit.systemBands & 7 :
    systemThresholds.reduce((mask, threshold, i) => unit.hp / unit.max <= threshold ? mask | (1 << i) : mask, 0);
  const jump=unit.vanguardJump;
  if(jump&&jump.announceReady===undefined)jump.announceReady=vanguardJumpRemaining(unit)>0;
  if(usesPlayerPowerRecovery(unit)&&unit.hp>0&&unit.failedSystems.includes('power'))
    unit.powerRecoveryRound??=(typeof actorTurnClock==='function'?actorTurnClock(unit):combatRound)+3;
  if(!playerPowerCompromised(unit))unit.power=Math.min(unit.power,maxFiringPower(unit));
  const {angle, power} = unit.previousAim ?? {};
  if (unit.ai || !Number.isFinite(angle) || angle < 0 || angle > 180 ||
      !Number.isFinite(power) || power < 5 || power > 100) delete unit.previousAim;
  else unit.previousAim = {angle, power};
  unit.previousSalvo = Array.isArray(unit.previousSalvo) ? unit.previousSalvo.slice(0, missileSwarm.angleOffsets.length).flatMap(path => {
    if (!Array.isArray(path?.points)) return [];
    const points = path.points.slice(0, maxHistoryPoints).filter(point =>
      Array.isArray(point) && point.length === 2 && point.every(n => Number.isFinite(n) && Math.abs(n) <= 100000));
    return points.length >= 2 ? [{points, impact: path.impact === true && points.length === path.points.length}] : [];
  }) : [];
}

