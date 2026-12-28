'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
const run=source=>vm.runInContext(source,context);
for(const script of ['config','force-registry','story','collision','combat','storage','ground-vehicles','stalker'])
  run(readFileSync(join(__dirname,'../js',script+'.js'),'utf8'));
for(const layer of ['chassis','torso','near-leg','far-leg','upper-arm','cannon','wreck']){
  const bytes=readFileSync(join(__dirname,'../assets/images/stalker',layer+'.png'));
  assert.equal(bytes.subarray(1,4).toString(),'PNG');
  assert.ok(bytes[25]===6||bytes.includes('tRNS'),layer+' keeps transparency');
  assert.ok(bytes.readUInt32BE(16)<=408&&bytes.readUInt32BE(20)<=408);
}
run(`
const W=1100,H=510,terrain=Array(W).fill(410);
let paused=false,busy=false,over=false,combatRound=1,turn=1,mode='stalker-test',round=1;
let biome='Highlands',wind=0,gravity=biomeGravity(biome),mechVisualTick=0,nextShots=0;
const sync=()=>{};
const windMotionReduced=()=>false;
function takeAITurn(unit,animate,afterMovement){
  assert.equal(unit,units[1]);
  assert.ok(animate&&afterMovement);
  nextShots++;
}
const max=chassisMaxHealth(4,'development');
const player={t:4,x:65,hp:max,max,angle:35,power:45,ai:false,credits:100,ammo:[999,2,2,2,1]};
const opponent={...player,x:830,angle:145,ai:true,enemyUnitId:'stalker'};
const units=[player,opponent];
battleProfile='development';
assert.equal(isStalker(player),false);
assert.deepEqual(arsenal(player),arsenal(opponent));
const mobility=phase3Forces.enemyUnit('stalker').capabilities.movement;
assert.ok(mobility.jumpJets&&mobility.hovering);
assert.equal(phase3Forces.enemyUnit('stalker').weightClass,'light');

assert.ok(beginStalkerTurn(opponent));
assert.equal(stalkerMotion.phase,'walk');
const walk=stalkerMotion.to;
assert.ok(walk<830&&830-walk<=19);
paused=true;tickStalkerMotion();assert.equal(opponent.x,830);
paused=false;
while(stalkerMotion)tickStalkerMotion();
assert.equal(opponent.x,walk);
assert.equal(nextShots,1);

combatRound=2;
assert.ok(beginStalkerTurn(opponent,()=>.2));
assert.equal(stalkerMotion.phase,'jump');
while(stalkerMotion)tickStalkerMotion();
assert.equal(nextShots,2);
assert.equal(opponent.stalkerAltitude,stalkerHoverHeight);
assert.equal(opponent.stalkerNextJump,combatRound+mobility.jumpCooldownTurns);
const hovering=collisionBodies().find(body=>body.unit===opponent);
assert.equal(hovering.y,410-stalkerHoverHeight);
for(const facing of [-1,1]){
  const angle=facing>0?32:148;
  const muzzle=stalkerMuzzle(opponent,angle,facing);
  const shot=launch(opponent,angle,60,0,facing);
  assert.deepEqual([shot.x,shot.y],[muzzle.x,muzzle.y]);
  assert.equal(Math.sign(shot.vx),facing);
}
const sweepY=hovering.y-60;
assert.equal(traceProjectile({x:opponent.x+85,y:sweepY,age:20},opponent.x-85,sweepY,player,collisionBodies()).unit,opponent);
const anchor=opponent.x;
tickStalkerMotion();
assert.equal(opponent.x,anchor,'hover remains a stable targeting position');
// The drawn legs move independently of the planted silhouette.
stalkerImages.set('torso',{naturalWidth:100});
for(const angle of [23,157]){
  opponent.angle=angle;
  const body=stalkerCollisionBody(opponent), geometry=body.projectileGeometry;
  assert.notDeepEqual(geometry.pieces,stalkerHitPieces);
  const above=geometry.bounds.minY-2;
  assert.equal(traceProjectile({x:opponent.x+85,y:above,age:20},opponent.x-85,above,player,[body]),null);
  assert.equal(traceProjectile({x:opponent.x+85,y:body.y-60,age:20},opponent.x-85,body.y-60,player,[body]).unit,opponent);
  const standing={...body};
  const changed=[];
  for(let x=Math.floor(geometry.bounds.minX);x<geometry.bounds.maxX;x+=.5){
    for(let y=body.y-45;y<geometry.bounds.maxY;y+=.75){
      const trace=target=>traceProjectile({x:x+.25,y,age:20},x,y,player,[target]);
      if(trace(body)?.unit===opponent&&!trace(standing))changed.push([x,y]);
    }
  }
  assert.ok(changed.length>0,'An articulated leg can occupy pixels outside the old standing polygons');
}
stalkerImages.clear();
opponent.angle=145;
// The reported volcanic settings specify a trajectory, but omit coordinates.
const live=launch(player,23,79,0,1), guide={...live};
for(let tick=0;tick<24;tick++){
  advanceProjectile(live,-17*projectileTuning.windStep,1.15*projectileTuning.referenceGravity);
  advanceProjectile(guide,0,projectileTuning.referenceGravity);
}
assert.ok(live.x<guide.x&&live.y>guide.y,'A left wind and 1.15 g displace the live Rail Mortar from the reference guide');
const fixtureSave={mode,round,terrain,units,turn,biome,over,combatProfile:'development'};
assert.ok(validCheckpoint(JSON.parse(JSON.stringify(fixtureSave))));
assert.ok(validCheckpoint({...fixtureSave,units:[player,{...opponent,factionId:'crimson-dominion'}]}));
assert.equal(validCheckpoint({...fixtureSave,units:[player,{...opponent,factionId:'unknown-faction'}]}),false);
assert.equal(validCheckpoint({...fixtureSave,units:[{...player,factionId:'crimson-dominion'},opponent]}),false);
assert.equal(validCheckpoint({...fixtureSave,units:[{...player,enemyUnitId:'stalker'},opponent]}),false);
const legacy={...fixtureSave,mode:'campaign',units:[player,{...player,ai:true}]};
assert.ok(validCheckpoint(legacy));

combatRound=3;
assert.ok(beginStalkerTurn(opponent));
assert.equal(stalkerMotion.phase,'land');
while(stalkerMotion)tickStalkerMotion();
assert.equal(stalkerBase(opponent),410);
assert.equal(nextShots,3);

assert.deepEqual([.399,.4,.799,.8].map(chooseStalkerManeuver),
  ['vertical-hover','lateral-land','lateral-land','lateral-hover']);
const outcomes={};
for(const scenario of [['vertical-hover',.2],['lateral-land',.6],['lateral-hover',.9]]){
  const [maneuver,roll]=scenario;
  opponent.x=800;combatRound=5;
  delete opponent.stalkerAltitude;delete opponent.stalkerNextJump;
  turn=0;
  assert.equal(beginStalkerTurn(opponent,()=>roll),false);
  turn=1;busy=true;
  assert.equal(beginStalkerTurn(opponent,()=>roll),false);
  busy=false;
  assert.ok(beginStalkerTurn(opponent,()=>roll));
  assert.equal(stalkerMotion.jump.maneuver,maneuver);
  const shotsBefore=nextShots;
  let peak=0;
  while(stalkerMotion){
    tickStalkerMotion();
    peak=Math.max(peak,opponent.stalkerAltitude??0);
  }
  assert.equal(nextShots,shotsBefore+1);
  assert.equal(peak,155);
  assert.equal(opponent.stalkerNextJump,8);
  outcomes[maneuver]=[Math.abs(opponent.x-800),opponent.stalkerAltitude??0];
}
assert.deepEqual(outcomes,{'vertical-hover':[0,155],'lateral-land':[418,0],'lateral-hover':[517,155]});
const legacyHover={...fixtureSave,units:[player,{...opponent,stalkerAltitude:31}]};
assert.ok(validCheckpoint(legacyHover));
assert.ok(!validCheckpoint({...legacyHover,units:[player,{...opponent,stalkerAltitude:156}]}));
const scenery={x:685,y:315,width:42,height:96};
opponent.x=800;delete opponent.stalkerAltitude;
assert.equal(planStalkerJump(opponent,692,[scenery]),null);
terrain.fill(410);
terrain[746]=465;
assert.equal(planStalkerJump(opponent,692,[]).peak,310,'the full cruise path respects the altitude cap');
terrain.fill(210);
const bounded=planStalkerJump(opponent,800,[]);
assert.ok(bounded.peak>=158&&210-bounded.peak<stalkerHoverHeight);
terrain.fill(165);
assert.equal(planStalkerJump(opponent,800,[]),null,'HUD headroom can prohibit a jump');
terrain.fill(410);
const mobilityNotices=[];
const originalInterferenceNotice=announceInterference;
announceInterference=(_unit,_key,line,_heading,audible)=>mobilityNotices.push([line,audible]);
opponent.hp=Math.floor(max*.55);
damageMobility(opponent,max,stalkerBase(opponent)-16);
assert.equal(opponent.legDamage,1);
damageMobility(opponent,max,stalkerBase(opponent)-55);
assert.equal(jetMultiplier(opponent),.65);
opponent.hp=Math.floor(max*.25);
opponent.stalkerAltitude=64;
damageMobility(opponent,Math.floor(max*.55),stalkerBase(opponent)-55);
assert.equal(jetMultiplier(opponent),0);
damageMobility(opponent,Math.floor(max*.55),stalkerBase(opponent)-16);
assert.equal(opponent.legDamage,2);
assert.deepEqual(mobilityNotices,[['Jump jets offline.',false]]);
announceInterference=originalInterferenceNotice;
delete opponent.legDamage;
assert.ok(validCheckpoint(JSON.parse(JSON.stringify({...fixtureSave,units:[player,opponent]}))));
for(let tick=0;tick<20;tick++)tickGroundedJumpJets();
assert.equal(opponent.stalkerAltitude,undefined);
delete opponent.jetDamage;
opponent.facing=1;opponent.hp=Math.floor(max*.24);
applyComponentDamage(opponent,max,opponent.x+24,ground(opponent.x)-63,true);
assert.ok(systemOffline(opponent,'starboard')&&stalkerArmLost(opponent));
assert.ok(weaponAvailable(opponent,0));
opponent.hp=max;
assert.ok(stalkerArmLost(opponent),'armour restoration does not replace a detached arm');
assert.ok(validCheckpoint(JSON.parse(JSON.stringify(fixtureSave))));
opponent.stalkerAltitude=stalkerHoverHeight;
applyMechHitPoints(opponent,opponent.hp);
assert.equal(stalkerVisual(opponent).death.altitude,stalkerHoverHeight);
assert.equal(stalkerVisual(opponent).death.detached,true);
assert.ok(defeatedThisAttack.has(opponent));
assert.ok(!collisionBodies().some(body=>body.unit===opponent));
assert.equal(scavengerWreck(planScavengerRecovery(player,opponent,()=>.30)),opponent);
console.log('Stalker: seven alpha sprites, compatible Phantom stats, grounded and airborne hitboxes, mirrored muzzle, pause, hover, landing, checkpoints, actual damage and salvage passed.');
`);

run(`{
  mode='campaign';
  player.t=0;player.x=125;
  const raider={...opponent,hp:max,x:680,stalkerAltitude:0,legDamage:0,jetDamage:0};
  units[1]=raider;
  const normal=artilleryMovementPolicy(raider,()=>.9);
  const close=artilleryMovementPolicy(raider,()=>0);
  assert.equal(normal.minimum,W*.30);
  assert.ok(close.minimum<normal.minimum);
  assert.equal(artilleryMoveAllowed(raider,player.x+W*.24,normal),false);
  assert.equal(artilleryMoveAllowed(raider,player.x+W*.24,close),true);
  assert.ok(stalkerDestination(raider,19,stalkerWidth,()=>.9)>=raider.x);
  let lateral=0;
  for(let seed=1;seed<=30;seed++){
    let state=seed*193;
    const seeded=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/2**32);
    const move=planTacticalJump(raider,seeded,{width:stalkerWidth,height:stalkerHeight,altitude:stalkerHoverHeight},'lateral-land');
    assert.ok(move&&Math.abs(move.to-player.x)>=W*.19);
    if(move.to!==raider.x)lateral++;
  }
  assert.ok(lateral>15,'standoff maneuvers still allow lateral relocations');
  mode='stalker-test';
  assert.equal(artilleryMovementPolicy(raider,()=>.9),null);
}`);
console.log('Normal Stalker movement keeps artillery range with rare aggressive approaches and preserved DEV motion.');
