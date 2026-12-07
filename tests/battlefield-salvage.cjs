'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({assert, performance, URLSearchParams, location:{search:''}, matchMedia:()=>({matches:false})});
const run = code => vm.runInContext(code, context);
for (const file of ['config','collision','terrain','combat','atmosphere','ai','supply','fortress-visuals','missions','storage','ui']) {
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
sync=()=>{};schedule=()=>{};showMatch=()=>{};localConfig=()=>{};
function recordMechHit(){}
function playOrbitalSound(){}
function playWindWarning(){}
function playWeaponSound(){}
function resetMechVisuals(){}
function resetEnvironmentWeather(){}
function requestEnvironmentMaterials(){}
function hash(){return .5}
const make=(x,t=0)=>({t,x,hp:300,max:300,credits:0,facing:1,angle:45,power:65,ammo:[999,0,0,0]});
function reset(){
  resetOrbital();resetAtmosphere();resetMission();battleEnding=null;
  mode='local';terrain=Array(W).fill(400);units=[make(100),make(650),make(666),make(990)];
  turn=0;shots=[];effects=[];damageLabels=[];particles=[];paused=false;busy=false;over=false;resetSupply();
}
function randomValues(...values){
  let calls=0;
  const fn=()=>{assert.ok(calls<values.length,'unexpected random draw');return values[calls++]};
  fn.calls=()=>calls;
  return fn;
}
for(const [roll,ammo,repair] of [[0,false,false],[.84999,false,false],[.85,true,false],
    [.93999,true,false],[.94,false,true],[.98499,false,true],[.985,true,true],[.99999,true,true]]){
  reset();const [pilot,enemy]=units;
  pilot.failedSystems=['targeting','power','comms'];pilot.systemBands=7;pilot.orbitalUsed=true;
  applyMechHitPoints(enemy,enemy.hp);
  const rng=randomValues(roll,...(ammo?[0,.49]:[]),...(repair?[0]:[]));
  resolveBattleSalvage(pilot,rng);resolveBattleSalvage(pilot,rng);
  assert.equal(pilot.ammo[1],ammo?1:0);
  assert.equal(systemOffline(pilot,'targeting'),!repair);
  assert.equal(pilot.systemBands,7);assert.equal(pilot.orbitalUsed,true);
  assert.equal(tacticalInfoQueue.length,ammo||repair?1:0);
  assert.equal(rng.calls(),1+(ammo?2:0)+(repair?1:0));
}
for(const [index,id] of ['targeting','power','comms'].entries()){
  reset();const [pilot,enemy]=units;
  pilot.failedSystems=['targeting','power','comms'];pilot.orbitalCharge=100;
  pilot.ammo=arsenal(pilot).map(w=>w[3]);
  applyMechHitPoints(enemy,enemy.hp);
  resolveBattleSalvage(pilot,randomValues(.85,(index+.1)/3));
  assert.equal(systemOffline(pilot,id),false);
  if(id==='power')assert.equal(maxFiringPower(pilot),100);
  if(id==='comms')assert.ok(orbitalReady(pilot));
  assert.equal(pilot.failedSystems.length,2);
}
reset();
units[0].failedSystems=['port'];units[0].ammo[2]=2-1;
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],randomValues(.94,0,.8));
assert.deepEqual(units[0].ammo,[999,0,2,0]);
assert.equal(tacticalInfoQueue[0].detail,'+1 Nova Grenade');
reset();
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],randomValues(.85,0,.5));
assert.equal(units[0].ammo[1],2);
reset();
units[0].ammo=arsenal(units[0]).map(w=>w[3]);
applyMechHitPoints(units[1],300);
resolveBattleSalvage(units[0],randomValues(.99));
assert.equal(tacticalInfoQueue.length,0);
for(const scenario of ['ai','self','mutual','prior','fortress']){
  reset();const [pilot,enemy]=units;
  if(scenario==='ai')pilot.ai=true;
  if(scenario==='self'||scenario==='mutual')applyMechHitPoints(pilot,pilot.hp);
  if(scenario==='prior'){enemy.hp=0;applyMechHitPoints(enemy,1);}
  if(scenario==='ai'||scenario==='mutual')applyMechHitPoints(enemy,enemy.hp);
  if(scenario==='fortress'){mode='fortress';resetMission(mode);fortressOrbitalDamage(pilot,620);}
  resolveBattleSalvage(pilot,randomValues());
  assert.equal(tacticalInfoQueue.length,0);
}
for(const profile of ['development','standard'])for(const attack of ['ballistic','split','orbital']){
  reset();battleProfile=profile;
  if(attack==='split')units[0]=make(100,3);
  const [pilot,direct,splash]=units;
  pilot.failedSystems=['power'];direct.hp=1;splash.hp=1;
  const rng=randomValues(.95,0,.85,0,.25);salvageRandom=rng;
  if(attack==='orbital'){
    pilot.orbitalCharge=100;assert.ok(launchOrbital(direct.x));
    while(orbitalBeam && orbitalBeam.age<orbital.impactVisual)tickOrbital();
    finish();assert.equal(rng.calls(),0);
    while(orbitalBeam)tickOrbital();
  }else{
    const slot=attack==='split'?2:0;
    if(slot)pilot.ammo[slot]=1;
    fire(slot);
    assert.equal(shots.length,attack==='split'?3:1);
    for(const shell of shots)impact({...shell,x:direct.x,y:375},direct);
    finish();assert.equal(rng.calls(),0);
    shots=[];
  }
  assert.equal(direct.hp,0);assert.equal(splash.hp,0);
  finish();assert.equal(rng.calls(),5);
  assert.equal(pilot.failedSystems.length,0);
  const [reward]=tacticalInfoQueue.filter(info=>info.title==='SALVAGE RECOVERED');
  assert.equal(reward.recipient,pilot);
  assert.match(reward.detail,/^\\+1 .*\\nPOWER DISTRIBUTION RESTORED$/);
  for(let i=0;i<combatNoticeDelay+2;i++)tickAtmosphere();
  assert.notEqual(activeTacticalInfo?.title,'SALVAGE RECOVERED');
  turn=0;tickAtmosphere();
  assert.equal($('combatNoticeHeading').textContent,'FIELD RECOVERY SYSTEM');
}
reset();
mode='campaign';units[0].failedSystems=['targeting'];units[1].hp=1;
const rng=randomValues(.99,0,.9,0);salvageRandom=rng;
impact({x:units[1].x,y:375,slot:0,w:0},units[1]);
finish();
const pilot=units[0];
assert.equal(pilot.ammo[1],2);
assert.equal(systemOffline(pilot,'targeting'),false);
assert.ok(saveCheckpoint());assert.ok(restore());
assert.equal(units[0].ammo[1],2);
assert.ok(!systemOffline(units[0],'targeting'));
resolveBattleSalvage(units[0],randomValues());
assert.equal(units[0].ammo[1],2);
turn=0;fire(1);
assert.equal(units[0].ammo[1],1);
`);
console.log('Salvage probability boundaries, fallback and capacity, independent lethal contacts, private notifications and checkpoint compatibility passed.');
