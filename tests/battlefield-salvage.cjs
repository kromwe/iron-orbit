'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({assert, performance, URLSearchParams, location:{search:''}, matchMedia:()=>({matches:false})});
const run = code => vm.runInContext(code, context);
for (const file of ['config','collision','terrain','combat','atmosphere','rendering','ai','supply','fortress-visuals','missions','storage','ui']) {
  run(readFileSync(join(__dirname,'../js',file+'.js'),'utf8'));
}
run(`
const W=1100,H=510;
let mode, biome='Highlands', terrain, units, turn, round=1, combatRound=1, gravity=.23, wind=0,
    shots, effects, damageLabels, particles, paused=false, busy=false, over=false, notice='', token=1, campaign=null,
    last, acc;
const elements=new Map(), storage=new Map();
const $=id=>elements.get(id)??elements.set(id,{value:'0',dataset:{},style:{setProperty(){}}}).get(id);
const localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
sync=()=>{};schedule=()=>{};showMatch=()=>{};localConfig=()=>{};focusCombatSurface=()=>{};
function recordMechHit(){}
function playOrbitalSound(){}
function playWindWarning(){}
function playWeaponSound(){}
function resetMechVisuals(){}
resetEnvironmentWeather=()=>{};
requestEnvironmentMaterials=()=>{};

const make=(x,t=0)=>({t,x,hp:300,max:300,credits:0,facing:1,angle:45,power:65,ammo:[999,0,0,0]});
function reset(){
  scavengerBeaconRandom=()=>.99;
  scavengerShieldRandom=()=>.99;
  scavengerUpgradeRandom=()=>.99;
  resetOrbital();resetAtmosphere();resetMission();battleEnding=null;
  mode='local';terrain=Array(W).fill(400);units=[make(100),make(650),make(666),make(990)];
  turn=0;shots=[];effects=[];damageLabels=[];particles=[];paused=false;busy=false;over=false;resetDamageLabels();resetSupply();
}
function randomValues(...values){
  let calls=0;
  const fn=()=>{assert.ok(calls<values.length,'unexpected random draw');return values[calls++]};
  fn.calls=()=>calls;
  return fn;
}
for(const max of [110,330])for(const [remaining,chance] of [[1,.80],[.75,.85],[.5,.90],
    [.35,.93],[.25,.95],[.1,.98],[.01,.998],[0,1],[1.1,.80],[-.1,1]]){
  assert.ok(Math.abs(scavengerChance({hp:max*remaining,max})-chance)<1e-12);
}
for(const max of [110,330])for(const [remaining,expected] of [[1,.80],[.5,.90],[.01,.998]]){
  reset();
  const [pilot,wreck]=units;
  pilot.max=max;pilot.hp=max*remaining;
  assert.equal(planScavengerRecovery(pilot,wreck,randomValues(expected-1e-8,0,0,0,0)).outcome,'ammunition');
  assert.equal(planScavengerRecovery(pilot,wreck,randomValues(scavengerChance(pilot))).outcome,'none');
  assert.equal(planScavengerRecovery(pilot,wreck,randomValues(expected+1e-8)).outcome,'none');
}
function dock(){for(let t=0;t<scavengerDuration;t++)tickScavenger();}
function success(roll, weapon=0, rounds=0, system=0){return randomValues(.01,roll,weapon,rounds,system);}
for(const [roll,reward] of [[.80,'none'],[0,'ammunition'],[.599,'ammunition'],[.60,'repair'],[.899,'repair'],[.9,'combined']]){
  reset();const [pilot,enemy]=units;
  pilot.failedSystems=['targeting','power','comms'];pilot.systemBands=7;pilot.orbitalUsed=true;
  applyMechHitPoints(enemy,enemy.hp);
  const rng=reward==='none'?randomValues(roll):success(roll);
  resolveBattleSalvage(pilot,rng);resolveBattleSalvage(pilot,rng);
  assert.equal(scavengerQueue[0].route[0].outcome,reward);
  assert.equal(pilot.ammo[1],0);
  assert.equal(systemOffline(pilot,'targeting'),true);
  dock();
  assert.equal(pilot.ammo[1],reward==='ammunition'||reward==='combined'?1:0);
  assert.equal(systemOffline(pilot,'targeting'),reward==='none'||reward==='ammunition');
  assert.equal(pilot.systemBands,7);assert.equal(pilot.orbitalUsed,true);
  assert.equal(activeLogistics[0].duration,recoveryReportTicks);
  assert.equal(activeLogistics[0].title,reward==='none'?'SCAN COMPLETE':'SALVAGE RECOVERED');
  assert.equal(rng.calls(),reward==='none'?1:5);
}
for(const [index,id] of ['targeting','power','comms'].entries()){
  reset();const [pilot,enemy]=units;
  pilot.failedSystems=['targeting','power','comms'];pilot.orbitalCharge=100;
  pilot.ammo=arsenal(pilot).map(w=>w[3]);
  applyMechHitPoints(enemy,enemy.hp);
  resolveBattleSalvage(pilot,success(0,0,0,(index+.1)/3));dock();
  assert.equal(systemOffline(pilot,id),false);
  if(id==='power')assert.equal(maxFiringPower(pilot),100);
  if(id==='comms')assert.ok(orbitalReady(pilot));
  assert.equal(pilot.failedSystems.length,2);
}
reset();
units[0].failedSystems=['port'];units[0].ammo[2]=1;
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],success(.65,0,.8));dock();
assert.deepEqual(units[0].ammo,[999,0,2,0]);
assert.equal(activeLogistics[0].detail,'+1 Nova Grenade');
reset();
units[0].ammo=arsenal(units[0]).map(w=>w[3]);
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],success(.95));dock();
assert.equal(activeLogistics[0].title,'SCAN COMPLETE');
for(const [profile,max] of [['development',110],['standard',330]]){
  for(const [missing,roll,expected] of [[30,0,Math.round(max*.05)],[1,.95,1],[30,null,0]]){
    reset();battleProfile=profile;
    const [pilot,enemy]=units;
    pilot.max=max;pilot.hp=max;pilot.failedSystems=['port'];pilot.orbitalUsed=true;pilot.orbitalCharge=38;
    pilot.ammo=arsenal(pilot).map(w=>w[3]);
    applyMechHitPoints(enemy,enemy.hp);
    resolveBattleSalvage(pilot,roll===null?randomValues(.99):success(roll));
    pilot.hp=max-missing;
    dock();tickScavenger();
    assert.equal(pilot.hp,max-missing+expected);
    assert.equal(pilot.orbitalCharge,38);
    assert.equal(pilot.orbitalUsed,true);
    assert.deepEqual(pilot.failedSystems,['port']);
    assert.deepEqual(pilot.ammo,arsenal(pilot).map(w=>w[3]));
    assert.equal(activeLogistics[0].title,expected?'SALVAGE RECOVERED':'SCAN COMPLETE');
    if(expected)assert.equal(activeLogistics[0].detail,'+'+expected+' ARMOUR');
  }
}
reset();
units[0].hp=50;units[0].ammo=arsenal(units[0]).map(w=>w[3]);
for(const enemy of units.slice(1))applyMechHitPoints(enemy,enemy.hp);
resolveBattleSalvage(units[0],randomValues(.01,.1,0,0,0,.99,.01,.95,0,0,0));
while(scavengerQueue.length)tickScavenger();
assert.equal(units[0].hp,80);
assert.deepEqual([...activeLogistics,...logisticsQueue].filter(info=>info.detail==='+15 ARMOUR').length,2);
reset();
units[0].hp=60;units[0].ammo[1]=0;
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],success(.95));dock();
assert.equal(units[0].hp,60);
assert.equal(activeLogistics[0].detail,'+1 '+arsenal(units[0])[1][0]);
for(const scenario of ['ai','self','mutual','prior','fortress']){
  reset();const [pilot,enemy]=units;
  if(scenario==='ai')pilot.ai=true;
  if(scenario==='self'||scenario==='mutual')applyMechHitPoints(pilot,pilot.hp);
  if(scenario==='prior'){enemy.hp=0;applyMechHitPoints(enemy,1);}
  if(scenario==='ai'||scenario==='mutual')applyMechHitPoints(enemy,enemy.hp);
  if(scenario==='fortress'){mode='fortress';resetMission(mode);fortressOrbitalDamage(pilot,620);}
  resolveBattleSalvage(pilot,randomValues());
  assert.equal(scavengerQueue.length,0);
}
for(const profile of ['development','standard'])for(const attack of ['ballistic','split','swarm','orbital']){
  reset();battleProfile=profile;
  if(attack==='split')units[0]=make(100,3);
  if(attack==='swarm')units[0]=make(100,1);
  const [pilot,direct,splash]=units;
  pilot.failedSystems=['power'];direct.hp=1;splash.hp=1;
  const rng=randomValues(.01,.7,0,0,0,.01,.1,0,.8,0);salvageRandom=rng;
  if(attack==='orbital'){
    pilot.orbitalCharge=100;assert.ok(launchOrbital(direct.x));
    while(orbitalBeam&&orbitalBeam.age<orbital.impactVisual)tickOrbital();
    finish();assert.equal(rng.calls(),0);
    while(orbitalBeam)tickOrbital();
  }else{
    const slot=attack==='split'?2:attack==='swarm'?4:0;
    if(slot)pilot.ammo[slot]=1;
    fire(slot);
    for(const shell of shots)impact({...shell,x:direct.x,y:375},direct);
    finish();assert.equal(rng.calls(),0);
    shots=[];
  }
  finish();assert.equal(rng.calls(),10);
  assert.equal(scavengerQueue.length,1);
  assert.equal(scavengerQueue[0].route.length,2);
  assert.equal(busy,false);
  for(let i=0;i<scavengerDuration;i++)tickScavenger();
  assert.equal(scavengerQueue.length,1);
  assert.equal(pilot.failedSystems.length,1);
  for(let i=0;i<scavengerLegTicks;i++)tickScavenger();
  assert.equal(scavengerQueue.length,0);
  assert.equal(pilot.failedSystems.length,0);
  assert.equal(pilot.ammo[1],2);
  assert.equal([...activeLogistics,...logisticsQueue].filter(info=>info.recipient===pilot).length,2);
}
reset();
const pilot=units[0];
applyMechHitPoints(units[1],300);
resolveBattleSalvage(pilot,success(.95,0,.9,0));
assert.equal(scavengerPose(scavengerQueue[0],false).stage,'launch');
for(let t=0;t<24;t++)tickScavenger();
assert.equal(scavengerPose(scavengerQueue[0],false).stage,'outbound');
assert.equal(scavengerPose(scavengerQueue[0],true),null);
paused=true;tickScavenger();assert.equal(scavengerQueue[0].age,24);paused=false;
for(let t=0;t<84;t++)tickScavenger();
assert.equal(scavengerPose(scavengerQueue[0],true).stage,'scan');
const firstScanAge=scavengerTiming.launch+scavengerTiming.outbound;
const oneStop={pilot:0,route:[{wreck:1,outcome:'none'}],age:firstScanAge};
const twoStops={pilot:0,route:[{wreck:1,outcome:'none'},{wreck:2,outcome:'none'}],age:firstScanAge+scavengerLegTicks+scavengerTiming.scan-1};
assert.equal(scavengerPose(oneStop,false).wreck,1);
assert.equal(scavengerPose(oneStop,false).art,'flight');
twoStops.route[0].outcome='ammunition';
assert.equal(scavengerPose(twoStops,false).art,'loaded');
assert.equal(scavengerPose(oneStop,false).progress,0);
assert.equal(scavengerPose(twoStops,true).wreck,2);
assert.ok(scavengerPose(twoStops,true).progress>.85);

assert.ok(saveCheckpoint());assert.ok(restore());
assert.equal(scavengerQueue[0].age,108);
assert.equal(scavengerQueue[0].route[0].outcome,'combined');
assert.equal(scavengerQueue[0].route[0].rounds,2);
units[0].failedSystems=['port','targeting'];
for(let t=0;t<60;t++)tickScavenger();
assert.equal(scavengerPose(scavengerQueue[0],false).stage,'inbound');
assert.equal(units[0].ammo[2],0,'scan discovers cargo without applying it');
assert.equal(activeLogistics[0].title,'SALVAGE RECOVERED');
assert.ok(saveCheckpoint());assert.ok(restore());
assert.equal(activeLogistics.length,0,'discovery does not replay after load');
for(let t=0;t<84;t++)tickScavenger();
assert.equal(scavengerPose(scavengerQueue[0],false).stage,'dock');
for(let t=0;t<18;t++)tickScavenger();
assert.equal(units[0].ammo[1],0);
assert.equal(units[0].ammo[2],2);
assert.deepEqual(units[0].failedSystems,['port']);
assert.equal(scavengerQueue.length,0);
const saved=checkpoint();assert.ok(!('scavengers' in saved));assert.ok(saveCheckpoint());assert.ok(restore());
dock();assert.equal(units[0].ammo[2],2);
reset();
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],success(.1));
turn=2;fire(0);
assert.ok(shots.length&&scavengerQueue.length===1);
dock();
assert.equal(units[0].ammo[1],1);
tickCombatNotices();
assert.equal(activeLogistics[0],undefined);
turn=0;tickCombatNotices();assert.equal(activeLogistics[0].recipient,units[0]);
turn=2;tickCombatNotices();assert.equal(activeLogistics[0],undefined);
turn=0;tickCombatNotices();assert.equal(activeLogistics[0].recipient,units[0]);
reset();
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],success(.1));
applyMechHitPoints(units[0],300);turn=2;units[2].ai=true;finish();
assert.equal(scavengerQueue.length,0);
assert.equal(units[0].ammo[1],0);
reset();
for(const finalOutcome of ['ammunition','none']){
  reset();
  // A previously scheduled expedition and a two-stop final expedition must both dock.
  applyMechHitPoints(units[1],300);
  resolveBattleSalvage(units[0],randomValues(.99));
  for(let t=0;t<25;t++)tickScavenger();
  for(const enemy of units.slice(2))applyMechHitPoints(enemy,300);
  salvageRandom=finalOutcome==='ammunition'?randomValues(.01,.1,0,.8,0,.95):randomValues(.95,.95);
  queueTacticalInfo('UNRELATED INTELLIGENCE');
  queueTacticalInfo('ORDINARY DIAGNOSTICS','',undefined,undefined,false,null,'warning');
  finish();
  assert.ok(over&&battleEnding.recovering);
  assert.equal(enemyNotices.length,0);
  assert.equal(activeDiagnostics,null);
  assert.equal(scavengerQueue.length,2);
  const cinematicWrecks=battleEnding.defeated.length;
  const actualResultScreen=resultScreen;
  let shown=0;resultScreen=()=>shown++;
  function endingFrame(){tickCombatNotices();tickScavenger();tickBattleEnding();}
  endingFrame();
  assert.equal(scavengerQueue[0].age,26);
  assert.equal(battleEnding.age,1);
  assert.equal(effects.filter(effect=>effect.cinematic).length,cinematicWrecks);
  const clock=scavengerQueue[0].age;
  paused=true;endingFrame();paused=false;
  assert.equal(battleEnding.age,1);
  assert.equal(scavengerQueue[0].age,clock);
  assert.equal(shown,0);
  assert.equal(units[0].ammo[1],0);
  for(let t=0;t<scavengerDuration-26;t++)endingFrame();
  assert.equal(scavengerQueue.length,1);
  assert.equal(activeLogistics[0].title,'SCAN COMPLETE');
  assert.equal(units[0].ammo[1],0);
  for(let t=0;t<scavengerDuration+scavengerLegTicks;t++)endingFrame();
  assert.equal(scavengerQueue.length,0);
  assert.equal(units[0].ammo[1],finalOutcome==='ammunition'?2:0);
  assert.equal(shown,0);
  assert.ok([...activeLogistics,...logisticsQueue].some(info=>info.title===(finalOutcome==='ammunition'?'SALVAGE RECOVERED':'SCAN COMPLETE')));
  assert.equal(recoveryReportTicks,270);
  let remaining=0;
  while(battleEnding && remaining++<900)endingFrame();
  assert.equal(effects.filter(effect=>effect.cinematic).length,cinematicWrecks*battleExplosionTicks.length);
  assert.equal(battleEnding,null);
  assert.equal(shown,1);
  endingFrame();
  assert.equal(shown,1);
  resultScreen=actualResultScreen;
}
reset();
const motionPreference=reducedWindMotion;
reducedWindMotion={matches:true};
for(const enemy of units.slice(1)){enemy.ai=true;enemy.hp=0;}
finish();
assert.ok(over&&!battleEnding.recovering);
const resultWithNoRecovery=resultScreen;
let noRecoveryResults=0;resultScreen=()=>noRecoveryResults++;
for(let t=0;t<battleEndingTicks-1;t++)tickBattleEnding();
assert.equal(noRecoveryResults,0);
assert.equal(effects.filter(effect=>effect.cinematic).length,3);
tickBattleEnding();
assert.equal(noRecoveryResults,1);
resultScreen=resultWithNoRecovery;
reducedWindMotion=motionPreference;
reset();
applyMechHitPoints(units[3],300);applyMechHitPoints(units[1],300);applyMechHitPoints(units[2],300);
units[0].failedSystems=['targeting','comms'];
const fullRoute=randomValues(.01,.95,0,.8,0,.99,.01,.7,0,0,0);
resolveBattleSalvage(units[0],fullRoute);
assert.deepEqual(scavengerQueue[0].route.map(stop=>stop.wreck),[1,2,3]);
for(let t=0;t<scavengerTiming.launch+scavengerLegTicks+10;t++)tickScavenger();
const partial=scavengerQueue[0].age;
assert.equal(scavengerPose(scavengerQueue[0],false).art,'loaded');
assert.ok(saveCheckpoint());assert.ok(restore());
assert.equal(scavengerQueue[0].age,partial);
assert.deepEqual(scavengerQueue[0].route.map(stop=>stop.wreck),[1,2,3]);
assert.equal(scavengerPose(scavengerQueue[0],false).art,'loaded');
while(scavengerQueue.length)tickScavenger();
assert.equal(units[0].ammo[1],2);
assert.deepEqual(units[0].failedSystems,[]);
const discoveries=[...activeLogistics,...logisticsQueue].filter(info=>info.recipient===units[0]);
assert.equal(discoveries.length,2,'only the two unscanned wrecks report after restoring');
assert.ok(!discoveries.some(info=>info.detail.includes('Restores aiming guides on delivery.')));
assert.ok(discoveries.some(info=>info.detail.includes('Restores Orbital Strike communications on delivery.')));
reset();
for(const chassis of types.keys())for(const reversed of [false,true]){
  reset();
  units[0].t=chassis;
  units[0].x=reversed?950:100;units[1].x=reversed?100:950;
  terrain[500]=175;
  const planned={pilot:0,route:[{wreck:1,outcome:'none'}],age:0};
  const origin=scavengerPose(planned,false);
  assert.equal(origin.x,units[0].x);
  assert.ok(origin.y<ground(origin.x));
  assert.equal(origin.dir,reversed?-1:1);
  assert.equal(origin.art,'flight');
  planned.age=scavengerTiming.launch+40;
  const transit=scavengerPose(planned,false);
  assert.ok(transit.y<=ground(transit.x)-45);
  planned.age=scavengerDuration-1;
  const docked=scavengerPose(planned,false);
  assert.equal(docked.x,units[0].x);
  assert.equal(docked.art,'empty');
  assert.ok(Math.abs(docked.y-origin.y)<3);
}
reset();
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],randomValues(.99));dock();
assert.equal(activeLogistics[0].title,'SCAN COMPLETE');
for(let t=0;t<activeLogistics[0].entrance+recoveryReportTicks+activeLogistics[0].exit-1;t++)tickCombatNotices();
assert.equal(activeLogistics[0].title,'SCAN COMPLETE');
tickCombatNotices();assert.equal(activeLogistics[0],undefined);
reset();
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],success(.10,0,.8));
mode='campaign';applyMechHitPoints(units[0],300);turn=2;units[2].ai=true;
finish();
assert.ok(over&&battleEnding);
assert.equal(scavengerQueue.length,0);
assert.equal(units[0].ammo[1],0);
assert.equal(logisticsQueue.length,0);
reset();
queueTacticalInfo('REAL-TIME ENEMY INTEL');
queueTacticalInfo('ONBOARD WARNING','Targeting offline',undefined,undefined,false,null,'warning');
queueTacticalInfo('ORDINARY LOGISTICS','Deferred safely',undefined,undefined,false,null,'info');
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],success(.1));
dock();
assert.equal(activeLogistics[0].title,'SALVAGE RECOVERED');
assert.equal(activeLogistics[0].age,-combatNoticeMotion.info[0]);
assert.equal(activeDiagnostics.title,'ONBOARD WARNING');
assert.equal(enemyNotices[0].title,'REAL-TIME ENEMY INTEL');
assert.equal(logisticsQueue[0].title,'ORDINARY LOGISTICS');
const enemyAge=enemyNotices[0].age;
paused=true;tickCombatNotices();assert.equal(enemyNotices[0].age,enemyAge);paused=false;
for(let i=0;i<40;i++)queueTacticalInfo('BURST '+i);
assert.deepEqual(enemyNotices.map(info=>info.title),['BURST 39','BURST 38','BURST 37']);
reset();
const savedWreck=units[1];
applyMechHitPoints(savedWreck,savedWreck.hp);
restoreScavengerQueue({scavengers:[{pilot:0,wreck:1,age:24,outcome:'none'}]});
assert.ok(saveCheckpoint());assert.ok(restore());
salvageRandom=randomValues();
dock();
assert.equal(units[0].ammo[1],0);
assert.equal(activeLogistics[0].title,'SCAN COMPLETE');
reset();
const uncorrupted={pilot:0,wreck:1,age:32,outcome:'none'};
units[1].hp=0;
restoreScavengerQueue({scavengers:[{...uncorrupted,outcome:{}},uncorrupted,uncorrupted,{...uncorrupted,wreck:2}]});
assert.equal(scavengerQueue.length,1);
restoreScavengerQueue({});
assert.equal(scavengerQueue.length,0);
`);
console.log('Verified armour odds, queued drone phases, eligible dock rewards, private reports, active checkpoints, and nonblocking aftermath.');

run(`
for (const direction of [-1,1]){
  reset();
  const t=1, slot=4, firingAngle=direction===1?45:135;
  const pilot=make(direction===1?120:985,t);
  Object.assign(pilot,{ammo:arsenal(pilot).map(weapon=>weapon[3]),angle:firingAngle,power:49,facing:direction});
  units=[pilot,make(direction===1?1075:20)];
  const start=pilot.ammo[slot];
  wind=.009;gravity=.23;
  fire(slot);
  assert.equal(pilot.ammo[slot],start-1);
  assert.equal(shots.length,6);
  assert.deepEqual(shots.map(shot=>shot.launchDelay||0),[0,3,6,9,12,15]);
  assert.equal(busy,true);
  for(let tick=0;shots.length && tick<701;tick++){
    finish();
    assert.equal(turn,0,'pending missiles keep the same attacker');
    assert.equal(scavengerQueue.length,0);
    shots=shots.filter(step);
  }
  assert.equal(shots.length,0);
  assert.equal(pilot.previousSalvo.length,6);
  assert.ok(effects.length>=4,'spread hits several terrain locations');
  assert.ok(new Set(effects.map(effect=>Math.round(effect.x))).size>=4);
  assert.ok(effects.every(effect=>effect.r===24&&effect.groundImpact));
  restoreComponentState(pilot);
  assert.equal(pilot.previousSalvo.length,6);
  finish();
  assert.equal(turn,1);
}
reset();
units[0]=make(100,1);
const legacy=checkpoint();
assert.equal(validCheckpoint(legacy),true);
assert.equal(applyCheckpoint({state:legacy,raw:JSON.stringify(legacy)}),true);
assert.deepEqual(units[0].ammo,[999,0,0,0,1]);
units[0].ammo[4]=0;
const newer=checkpoint();
assert.equal(validCheckpoint(newer),true);
assert.equal(applyCheckpoint({state:newer,raw:JSON.stringify(newer)}),true);
assert.equal(units[0].ammo[4],0,'spent swarm ammunition must stay spent');
for(let t=0;t<types.length;t++){
  reset();
  const pilot=units[0]=make(100,t);
  const signature=chassisWeaponSlots[t].at(-1);
  pilot.ammo=arsenal(pilot).map(w=>w[3]);
  assert.equal(pilot.ammo[signature],1);
  pilot.ammo[signature]=2;
  excavateTerrain(340,400,24,5,1,'swarm');
  const prior=JSON.parse(JSON.stringify(checkpoint()));
  assert.equal(applyCheckpoint({state:prior,raw:JSON.stringify(prior)}),true);
  assert.equal(units[0].ammo[signature],1,'old over-capacity stock is clamped');
  assert.equal(terrainScarsFor(terrain)[0][2],'swarm');
  assert.equal(selectSalvageAmmo(units[0],{weaponRoll:0,rounds:2}),null);
  units[0].ammo[signature]=0;
  assert.equal(selectSalvageAmmo(units[0],{weaponRoll:0,rounds:2}).rounds,1);
  applyScavengerCargo(units[0],{ammo:{slot:signature,rounds:2}},true);
  assert.equal(units[0].ammo[signature],1);
}

`);
console.log('Missile Swarm stagger, wind and gravity flight, multiple craters, one attack, recovery ordering and checkpoint migration passed.');
console.log('All six Signature capacities, legacy clamping, scar checkpoint serialization, and bounded salvage refills passed.');


run(`
for (const [name,kind,damage,rounds] of [
  ['Inferno Shell','incendiary',8,2], ['Ion Lance','thermal',6,2],
  ['Arc Disruptor','electrical',5,2], ['Gravity Implosion','gravitational',5,2],
  ['Seismic Bomb','seismic',6,1]
]) {
  reset(); combatRound=1; restoreGroundHazards();
  units[0].x=650;
  placeGroundHazard(name,650,400);
  placeGroundHazard(name,651,400);
  assert.equal(groundHazards[0].kind,kind);
  applyGroundHazards();
  assert.equal(units[0].hp,300);
  for(let r=1;r<=rounds;r++){
    turn=1;combatRound=r;applyGroundHazards();applyGroundHazards();
    assert.equal(units[1].hp,300-r*damage);
    turn=3;applyGroundHazards();
    assert.equal(units[3].hp,300);
    turn=0;combatRound=r+1;applyGroundHazards();
    assert.equal(units[0].hp,300-r*damage);
  }
  assert.equal(groundHazards.length,0);
}
reset();combatRound=1;restoreGroundHazards();
units=units.slice(0,2);
restoreGroundHazards();
placeGroundHazard('Inferno Shell',650,400);
units[1].hp=8;
enemyAim=null; fortressAiming=null; salvageRandom=()=>.99;
finish();
assert.equal(over,true);
assert.equal(units[1].hp,0);
assert.equal(scavengerQueue[0].pilot,0);
assert.equal(scavengerQueue[0].route.length,1);
reset();combatRound=1;restoreGroundHazards();
placeGroundHazard('Ion Lance',650,400);
const hazardSave=JSON.parse(JSON.stringify(checkpoint()));
assert.ok(applyCheckpoint({state:hazardSave,raw:JSON.stringify(hazardSave)}));
assert.equal(groundHazards.length,1);
turn=1;applyGroundHazards();
assert.equal(units[1].hp,294);
units[1].x=800;combatRound++;applyGroundHazards();
assert.equal(units[1].hp,294);
delete hazardSave.groundHazards;
assert.ok(applyCheckpoint({state:hazardSave,raw:JSON.stringify(hazardSave)}));
assert.equal(groundHazards.length,0);

function beep(){}
reset();units[0].hp=180;mode='local';resetSupply();
assert.equal(emergencyResupply.state,'unavailable','normal battle does not offer emergency logistics');
assert.equal(authorizeEmergencyResupply(),false);
mode='fortress';missionState={type:'fortress'};resetSupply();
assert.equal(emergencyResupply.state,'available','fortress request activates at exactly 60% armour');
units[0].hp=181;updateEmergencyResupplyAvailability();
assert.equal(emergencyResupply.state,'unavailable','eligibility is strictly at or below 60%');
units[0].hp=180;updateEmergencyResupplyAvailability();
assert.equal(emergencyResupply.state,'available');

const originalRandom=Math.random;
for(const [random,rounds] of [[0,1],[.75,2]]){
  mode='fortress';missionState={type:'fortress'};
  Math.random=()=>random;turn=0;busy=false;paused=false;over=false;windWarning=0;orbitalAim=null;
  units[0].hp=180;units[0].ammo=arsenal(units[0]).map(w=>w[3]);units[0].ammo[0]=999;
  resetSupply();assert.ok(authorizeEmergencyResupply());
  assert.equal(emergencyResupply.travelRounds,rounds);
  assert.equal(emergencyResupply.remainingRounds,rounds);
  assert.equal(turn,0,'request does not consume a firing turn');
  assert.equal(authorizeEmergencyResupply(),false,'one request per battle');
  // Exercise the same full-round boundary used by finish().
  mode='local';missionState=null;turn=units.length-1;finish();
  assert.equal(emergencyResupply.remainingRounds,rounds-1);
  assert.equal(emergencyResupply.state,rounds===1?'transport-inbound':'en-route');
  let saved=JSON.parse(JSON.stringify(checkpoint()));
  assert.ok(validCheckpoint(saved));
  emergencyResupply=restoreEmergencyResupply(saved.emergencyResupply);
  assert.equal(emergencyResupply.state,rounds===1?'transport-inbound':'en-route');
  if(rounds===2){advanceEmergencyResupplyRound();assert.equal(emergencyResupply.state,'transport-inbound');}
  for(let tick=0;tick<89;tick++)tickEmergencyResupply();
  assert.equal(units[0].hp,180,'approach does not repair before touchdown');
  const inbound=restoreEmergencyResupply(JSON.parse(JSON.stringify(emergencyResupply)));
  assert.equal(inbound.landingRepairApplied,false);
  emergencyResupply=inbound;
  tickEmergencyResupply();
  assert.equal(emergencyResupply.state,'refit-in-progress');
  const stabilization=Math.round(units[0].max*.05);
  assert.equal(units[0].hp,180+stabilization,'touchdown restores five percent armour');
  assert.equal(emergencyResupply.landingRepairApplied,true);
  assert.equal(emergencyResupply.recovered,null,'final rewards wait for refit');
  saved=JSON.parse(JSON.stringify(checkpoint()));
  assert.ok(validCheckpoint(saved));
  emergencyResupply=restoreEmergencyResupply(saved.emergencyResupply);
  assert.equal(emergencyResupply.state,'refit-in-progress');
  assert.equal(emergencyResupply.transportTicks,90);
  assert.equal(emergencyResupply.serviceTicks,0);
  const legacyRefit={...saved.emergencyResupply};
  delete legacyRefit.landingRepairApplied;
  assert.equal(restoreEmergencyResupply(legacyRefit).landingRepairApplied,true);
  stabilizeRefitArmour(emergencyResupply);
  assert.equal(units[0].hp,180+stabilization,'restored landed checkpoint cannot repeat stabilization');
  units[0].hp=rounds===1?1:Math.ceil(units[0].max*.70);
  const beforeRefit=units[0].hp;
  advanceEmergencyResupplyRound();
  assert.equal(emergencyResupply.state,'refit-complete');
  assert.ok(units[0].hp>=beforeRefit&&units[0].hp<=units[0].max,'armour is restored only after the refit round and remains capped');
  assert.equal(units[0].hp,beforeRefit+emergencyResupply.recovered.armour);
  assert.ok(units[0].hp>=Math.max(beforeRefit,Math.ceil(units[0].max*.5)));
  if(rounds===1)assert.equal(units[0].hp,Math.ceil(units[0].max*.5));
  assert.equal(emergencyResupply.availabilityNoticeSeen,true);
  const recovered=JSON.stringify(emergencyResupply.recovered);
  assert.equal(deliverEmergencyResupply(),false,'delivery cannot duplicate');
  assert.equal(JSON.stringify(emergencyResupply.recovered),recovered);
  saved=JSON.parse(JSON.stringify(checkpoint()));
  assert.ok(validCheckpoint(saved));
  assert.equal(restoreEmergencyResupply(saved.emergencyResupply).state,'refit-complete');
}
Math.random=originalRandom;
units[0].hp=units[0].max-1;
const nearFull=makeEmergencyResupply();
stabilizeRefitArmour(nearFull);
assert.equal(units[0].hp,units[0].max,'stabilization caps armour at maximum');
assert.equal(nearFull.landingRepairApplied,true);
reset();mode='local';missionState=null;units[0].hp=180;resetSupply();
const legacyCheckpoint=checkpoint();delete legacyCheckpoint.emergencyResupply;
assert.ok(validCheckpoint(legacyCheckpoint),'legacy checkpoint remains valid');
emergencyResupply=restoreEmergencyResupply(undefined);
assert.equal(emergencyResupply.state,'unavailable','legacy normal battle does not invent an operation');
emergencyResupply={...makeEmergencyResupply(),state:'refit-in-progress',authorized:true,remainingRounds:1};
units[0].hp=0;
assert.ok(cancelEmergencyResupplyForBattleEnd());
assert.equal(emergencyResupply.consumed,true);
assert.equal(emergencyResupply.state,'unavailable');
assert.equal(collectSupply(),false,'shoot-to-resupply is disabled');
`);
console.log('Five hazard profiles, turn boundaries, overlap, movement, expiration, victory salvage, checkpoint migration, and emergency resupply lifecycle passed.');

run(`{
  for(const health of [181,180]){
    reset();
    units[0].hp=health;
    scavengerBeaconRandom=randomValues(.049,.01);
    applyMechHitPoints(units[1],300);
    applyMechHitPoints(units[2],300);
    resolveBattleSalvage(units[0],randomValues(.01,0,0,0,0,.01,0,0,0,0));
    const flight=JSON.stringify(scavengerQueue[0].flight);
    const endOfScan=scavengerTiming.launch+scavengerLegTicks;
    for(let i=0;i<endOfScan-1;i++)tickScavenger();
    assert.equal(activeLogistics.length,0);
    tickScavenger();
    assert.equal(scavengerPose(scavengerQueue[0],false).stage,'outbound');
    assert.equal(activeLogistics[0].title,'RARE SALVAGE RECOVERED');
    assert.match(activeLogistics[0].detail,/EMERGENCY REFIT BEACON/);
    assert.equal(emergencyResupply.beaconAcquired,false);
    assert.equal(units[0].ammo[1],0);
    assert.ok(saveCheckpoint());assert.ok(restore());
    assert.equal(JSON.stringify(scavengerQueue[0].flight),flight);
    assert.equal(activeLogistics.length,0);
    while(scavengerQueue.length)tickScavenger();
    assert.equal(units[0].ammo[1],2);
    assert.equal(emergencyResupply.beaconAcquired,true);
    assert.equal(emergencyResupply.state,health===180?'available':'unavailable');
    assert.equal([...activeLogistics,...logisticsQueue].filter(info=>info.title==='RARE SALVAGE RECOVERED').length,0);
    units[0].hp=180;
    updateEmergencyResupplyAvailability();
    assert.equal(emergencyResupply.state,'available');
    assert.ok(authorizeEmergencyResupply());
    assert.equal(authorizeEmergencyResupply(),false);
    assert.ok(saveCheckpoint());assert.ok(restore());
    assert.equal(emergencyResupply.beaconAcquired,true);
    assert.equal(emergencyResupply.state,'en-route');
    assert.equal(authorizeEmergencyResupply(),false);
    resetSupply();
    assert.equal(emergencyResupply.beaconAcquired,false);
  }
  for(const spendAmmo of [false,true]){
    reset();
    units[0].hp=30;
    units[0].failedSystems=['targeting'];
    units[0].ammo=arsenal(units[0]).map(w=>w[3]);
    if(spendAmmo)units[0].ammo[1]=0;
    units=units.slice(0,2);
    scavengerBeaconRandom=()=>{throw Error('Final kill must not roll a beacon');};
    salvageRandom=success(.7);
    applyMechHitPoints(units[1],300);
    finish();
    assert.ok(over);
    dock();
    assert.equal(units[0].hp,30);
    assert.deepEqual(units[0].failedSystems,['targeting']);
    assert.equal(units[0].ammo[1],spendAmmo?1:2);
    assert.equal(activeLogistics[0].title,spendAmmo?'SALVAGE RECOVERED':'SCAN COMPLETE');
    assert.equal(emergencyResupply.beaconAcquired,false);
  }
}`);
console.log('Scans reveal cargo before docking, checkpoint replay is suppressed, and beacons and final-kill cargo obey eligibility.');

run(`{
  reset();
  const pilot=units[0];
  assert.equal(effectiveAmmoCapacity(pilot,0),Infinity);
  assert.equal(grantAmmoUpgrade(pilot,0),false);
  for(let i=0;i<3;i++)assert.ok(grantAmmoUpgrade(pilot,1));
  assert.equal(grantAmmoUpgrade(pilot,1),false);
  assert.equal(effectiveAmmoCapacity(pilot,1),5);
  assert.equal(pilot.ammo[1],3);
  assert.equal(selectSalvageAmmo(pilot,{weaponRoll:0,rounds:2}).rounds,2);
  assert.ok(saveCheckpoint());assert.ok(restore());
  assert.equal(effectiveAmmoCapacity(units[0],1),5);
  assert.equal(units[0].ammo[1],3);
  assert.equal(validAmmoUpgrades({...units[0],ammoUpgrades:{1:4}}),false);
  emergencyResupply={...makeEmergencyResupply(),state:'refit-in-progress',authorized:true,remainingRounds:1};
  assert.ok(deliverEmergencyResupply());
  assert.ok(units[0].ammo[1]>3 && units[0].ammo[1]<=5,'ER-81 uses upgraded capacity');

  for(const roll of [.199,.2]){
    reset();
    units=units.slice(0,2);
    salvageRandom=success(.1);
    scavengerUpgradeRandom=roll<.2?randomValues(roll,0):randomValues(roll);
    applyMechHitPoints(units[1],300);
    finish();
    for(let i=0;i<scavengerTiming.launch+scavengerLegTicks;i++)tickScavenger();
    assert.equal(units[0].ammo[1],0);
    assert.equal(activeLogistics[0].detail.includes('CAPACITY UPGRADE'),roll<.2);
    if(roll<.2){
      assert.ok(saveCheckpoint());assert.ok(restore());
      assert.equal(scavengerQueue[0].route[0].cargo.upgradeSlot,1);
      assert.equal(activeLogistics.length,0);
    }
    dock();
    assert.equal(units[0].ammo[1],roll<.2?2:1);
    assert.equal(effectiveAmmoCapacity(units[0],1),roll<.2?3:2);
  }
}`);
console.log('Capacity caps, legacy defaults, checkpoint restoration and final-salvage bonus boundary passed.');

run(`{
  for(const [name,kind] of Object.entries(weaponHazards)){
    reset();
    restoreGroundHazards();
    const type=loadouts.findIndex(weapons=>weapons.some(weapon=>weapon[0]===name));
    const pilot=units[0]=make(100,type);
    const slot=arsenal(pilot).findIndex(weapon=>weapon[0]===name);
    const target=units[1];
    units[2].x=850;
    impact({x:target.x-8,y:ground(target.x)-102,w:0,slot},target);
    assert.equal(groundHazards.length,1,name);
    assert.equal(groundHazards[0].kind,kind);
    assert.equal(groundHazards[0].x,650);
    const before=target.hp;
    turn=1;
    applyGroundHazards();
    assert.equal(target.hp,before-hazardProfiles[kind].damage);
    const direct=damageLabels.at(-1);
    assert.notEqual(direct.hit,hazardProfiles[kind].damage);
    for(let frame=0;frame<102&&!damageLabels.some(label=>label.hit===hazardProfiles[kind].damage);frame++)tickDamageLabels();
    assert.equal(damageLabels.at(-1).hit,hazardProfiles[kind].damage);
    applyGroundHazards();
    assert.equal(target.hp,before-hazardProfiles[kind].damage);
  }
}`);
console.log('All five hazards spawn below high direct hits and damage once per subsequent turn.');

run(`{
  for(const [name,kind] of Object.entries(weaponHazards)){
    reset();restoreGroundHazards();
    salvageRandom=()=>.99;
    const victim=units[1];
    const damage=hazardProfiles[kind].damage;
    victim.hp=damage;
    placeGroundHazard(name,victim.x,ground(victim.x));
    showDamageLabel(victim,{unit:victim,y:ground(victim.x)-120,life:38,hit:20},true);
    finish();
    assert.equal(victim.hp,damage);
    assert.ok(busy&&hazardPresentationTicks>0);
    assert.equal(saveCheckpoint(),false);
    const pending=hazardPresentationTicks;
    paused=true;tickHazardPresentation();paused=false;
    assert.equal(hazardPresentationTicks,pending);
    for(let i=0;i<pending;i++){
      tickHazardPresentation();
      tickDamageLabels();
    }
    assert.equal(victim.hp,0);
    assert.equal(turn,2);
    assert.ok(!damageLabels.some(label=>label.unit===victim));
    for(let frame=0;frame<102&&!damageLabels.some(label=>label.hit===damage);frame++)tickDamageLabels();
    assert.equal(damageLabels.at(-1).hit,damage);
    assert.ok(!damageLabels.some(label=>label.hit===20));
    assert.equal(scavengerQueue[0].route[0].wreck,1);
    applyGroundHazards();
    assert.ok(victim.hp===0);
  }
}`);
console.log('All five lethal hazard ticks wait for impact labels, pause correctly and preserve salvage attribution.');

run(`{
  for(const roll of [.049,.05]){
    reset();
    const pilot=units[0];
    pilot.equipment={shield:2};
    scavengerShieldRandom=()=>roll;
    applyMechHitPoints(units[1],300);
    applyMechHitPoints(units[2],300);
    resolveBattleSalvage(pilot,()=>0);
    const scans=scavengerTiming.launch+2*scavengerLegTicks;
    for(let i=0;i<scans;i++)tickScavenger();
    assert.equal(scavengerQueue[0].route.filter(stop=>stop.cargo?.equipment==='shield').length,roll<.05?1:0);
    assert.equal(pilot.equipment.shield,2);
    assert.ok(saveCheckpoint());assert.ok(restore());
    assert.equal(activeLogistics.length,0);
    while(scavengerQueue.length)tickScavenger();
    assert.equal(units[0].equipment.shield,roll<.05?3:2);
    tickScavenger();
    assert.equal(units[0].equipment.shield,roll<.05?3:2);
  }
  reset();
  assert.ok(saveCheckpoint());assert.ok(restore());
  assert.equal(units[0].equipment.shield,1,'legacy checkpoint migrates exactly once');
  assert.ok(activateEquipment(units[0],'shield'));
  advanceEnergyShield(units[0],false);
  assert.ok(saveCheckpoint());assert.ok(restore());
  assert.equal(units[0].equipment.shield,0);
  assert.equal(shieldAbsorption(units[0]),5/6);
  units[0].equipment={shield:0,armour:2,systems:1,orbital:2,targeting:2};
  units[0].targetingBoost=true;
  assert.ok(saveCheckpoint());assert.ok(restore());
  assert.deepEqual(units[0].equipment,{shield:0,armour:2,systems:1,orbital:2});
  assert.equal(units[0].targetingBoost,undefined);
}`);
console.log('Independent shield discovery threshold, docking cap, checkpoint migration and shield strength restoration passed.');

const seededEquipment=run(`{
  const results=[];
  const trials=200000, rates={shield:.05,armour:.025,systems:.025,orbital:.025};
  for(const operation of ['campaign','arcade']) {
    reset();
    mode=operation;
    for(const capped of [[],['shield'],['armour','systems'],Object.keys(rates)]) {
      const pilot=units[0], counts={shield:0,armour:0,systems:0,orbital:0};
      pilot.equipment=Object.fromEntries(Object.keys(rates).map(id=>[id,capped.includes(id)?equipmentConfig[id].capacity:0]));
      let seed=operation==='campaign'?0x143:0x1024;
      const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
      for(let trial=0;trial<trials;trial++){
        const recovered=equipmentRecovery(pilot,random);
        if(recovered)counts[recovered]++;
      }
      let expectedTotal=0;
      for(const [id,rate] of Object.entries(rates)){
        const expected=capped.includes(id)?0:rate;
        expectedTotal+=expected;
        if(!expected)assert.equal(counts[id],0,operation+' '+id+' at capacity');
        else assert.ok(Math.abs(counts[id]/trials-expected)<.0015,operation+' '+id+' rate '+counts[id]/trials);
      }
      assert.ok(Math.abs(Object.values(counts).reduce((a,b)=>a+b)/trials-expectedTotal)<.002);
      if(!capped.length)results.push({operation,trials,...counts});
    }
  }
  results;
}`);
console.log('Seeded equipment recovery: '+JSON.stringify(seededEquipment));

run(`{
  reset();
  const pilot=units[0];
  pilot.ammo=arsenal(pilot).map(weapon=>weapon[3]);
  const realAvailability=weaponAvailable;
  try{
    assert.equal(defaultCombatWeapon(pilot),0);
    weaponAvailable=(unit,slot)=>slot!==0&&realAvailability(unit,slot);
    assert.equal(defaultCombatWeapon(pilot),chassisWeaponSlots[pilot.t][1]);
    weaponAvailable=()=>false;
    assert.equal(defaultCombatWeapon(pilot),-1);
  }finally{weaponAvailable=realAvailability;}
}`);


for(const file of ['force-registry','ground-vehicles','sector-campaign'])
  run(readFileSync(join(__dirname,'../js',file+'.js'),'utf8'));
run(`
reset();
mode='campaign';
const [commander,hostile,escort,bystander]=units;
Object.assign(hostile,{ai:true,factionId:'crimson-dominion'});
Object.assign(escort,{ai:true,factionId:'helix-coalition'});
// A separate neutral fixture follows the supported two-faction battle cap.
Object.assign(bystander,{ai:true,hp:0});
campaign={sector:{missions:[{participants:[{id:hostile.factionId,relation:'hostile'},
  {id:escort.factionId,relation:'friendly'}],factionStance:'hostile'}]}};
assert.equal(combatHostile(escort,commander),false);
assert.equal(combatHostile(escort,hostile),true);
assert.equal(strategicGroundVictory(),false);
applyMechHitPoints(hostile,hostile.hp);
const salvageRoll=success(0);
resolveBattleSalvage(escort,salvageRoll);
resolveBattleSalvage(escort,salvageRoll);
assert.equal(scavengerQueue.length,1);
assert.equal(scavengerQueue[0].pilot,0);
assert.equal(scavengerQueue[0].route[0].wreck,1);
assert.equal(strategicGroundVictory(),true);
dock();
assert.equal(commander.ammo[1],1);
campaign.sector.missions[0].participants[1].relation='neutral';
campaign.sector.missions[0].factionStance='neutral';
assert.equal(combatHostile(escort,commander),false);
assert.equal(combatHostile(escort,hostile),false);
assert.equal(strategicGroundVictory(),true);
commander.hp=0;
assert.equal(strategicGroundVictory(),false);
`);
console.log('Allied kill credit, duplicate salvage prevention and friendly/neutral victory exclusions passed.');
