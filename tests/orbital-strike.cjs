'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const get = name => readFileSync(path.join(__dirname, '..', 'js', name+'.js'), 'utf8');
const nodes = new Map();
const volumeStorage = new Map([['ironOrbitMusicVolume','37']]);
const node = id => {
  if (!nodes.has(id)) nodes.set(id, {textContent:'20%', addEventListener(type, callback){ this[type]=callback; }});
  return nodes.get(id);
};
const audioContext = vm.createContext({
  document:{getElementById:node,addEventListener(){}},window:{addEventListener(){}},
  localStorage:{getItem:key=>volumeStorage.get(key),setItem:(key,value)=>volumeStorage.set(key,value)}
});
vm.runInContext(get('audio'),audioContext);
assert.equal(node('menuMusicPercent').textContent,'37%');
assert.equal(node('pauseMusicPercent').textContent,'37%');
vm.runInContext('audio = {currentTime: 0}; themeGain = {gain: {value: .37, cancelScheduledValues(){}}}',audioContext);
node('pauseMusicVolume').value='82';
node('pauseMusicVolume').input();
assert.equal(node('menuMusicPercent').textContent,'82%');
assert.equal(node('pauseMusicPercent').textContent,'82%');
assert.equal(node('menuMusicVolume').value,82);
assert.equal(volumeStorage.get('ironOrbitMusicVolume'),'82');
assert.equal(vm.runInContext('themeGain.gain.value',audioContext),.82);

const context = vm.createContext({assert,URLSearchParams,location:{search:''},matchMedia:()=>({matches:false}),playWindWarning(){}});
const run = source => vm.runInContext(source,context);
for (const name of ['config','atmosphere','collision','terrain','combat','rendering','ai']) run(get(name));
run(`
const W=1100,H=510;
let mode="local";
let terrain,units,turn=0,shots=[],wind=.018,gravity=.115,paused=false,busy=false,over=false;
let damageLabels=[],effects=[],particles=[],notice='';
const sounds=[];
function sync(){}
function recordMechHit(){}
function playWeaponSound(){}
function playOrbitalSound(active){sounds.push(active)}
const make=(x,max=330)=>({x,t:3,hp:max,max,credits:0,ammo:[999,2,2,1],angle:x<500?45:135,power:65});
const fresh=()=>{
  resetOrbital();busy=false;shots=[];terrain=Array(W).fill(400);units=[make(120),make(700)];
  damageLabels=[];effects=[];particles=[];
};
// A loaded checkpoint may already have charge from an earlier build.
let tutorialBattle=true;
const campaign={},campaignTrainingStage=()=>({orbitalLocked:true});
fresh();
units[0].orbitalCharge=80;
units[0].equipment={orbital:1};
orbitalAttack={attacker:units[0],hit:0};
chargeOrbital(units[0],units[1],true,40);
assert.equal(units[0].orbitalCharge,80);
assert.equal(equipmentUsable(units[0],'orbital'),false);
units[0].orbitalCharge=100;
assert.equal(orbitalReady(units[0]),false);
assert.equal(toggleOrbitalAim(),false);
assert.equal(launchOrbital(700),false);
tutorialBattle=false;
for (const [x, angle, direction, edge] of [[320,45,1,false],[780,135,-1,false],[W-5,45,1,true],[4,135,-1,true]]) {
  fresh();
  const player = units[0];
  Object.assign(player,{x,angle,orbitalCharge:100});
  assert.ok(toggleOrbitalAim());
  assert.equal(orbitalAim.acquired,undefined);
  assert.equal(orbitalBeam,null);
  assert.equal(Math.sign(orbitalAim.x-x),direction);
  if (edge) assert.equal(orbitalAim.x,direction===1 ? W-1 : 0);
  else assert.ok(Math.abs(orbitalAim.x-x)>orbital.radius+Math.max(...mechHitPieces[player.t].flat().map(([dx])=>dx))*mechScale(player));
  assert.equal(analyzeOrbitalTarget(orbitalAim.x).friendly.length,edge ? 1 : 0);
  assert.ok(toggleOrbitalAim());
  assert.equal(orbitalAim,null);
  assert.equal(player.orbitalCharge,100);
}
fresh();
for (const [enemyX,aimX,expected] of [
  [700,400,'#a5f3ff'], [700,607,'#ff777e'], [700,170,'#ffe275'], [255,187,'#ffe275']
]) {
  units[1].x=enemyX;
  assert.equal(orbitalCrosshairColor(analyzeOrbitalTarget(aimX)),expected);
}
assert.equal(orbitalCrosshairColor({friendly:[],hostile:[],structures:[{blocked:true,damage:0}]}),'#ff777e');
fresh();
assert.equal(gun(units[0],3)[0],'Titan Breaker');
assert.deepEqual(gun(units[0],3).slice(1),[115,55,1,4]);
assert.equal(weaponProfiles['Titan Breaker'].slug,'orbital-strike');
const oldPower=units[0].power, ammoBeforeZero=units[0].ammo[2];
units[0].power=0;
fire(2);
assert.equal(busy,false);
assert.equal(shots.length,0);
assert.equal(units[0].ammo[2],ammoBeforeZero);
units[0].power=oldPower;
fire(2);
const [actor,enemy]=units;
const hit={x:enemy.x,y:375,slot:2,w:2};
impact({...hit,x:100},actor);
assert.equal(actor.orbitalCharge,undefined);
impact({...hit,x:400});
assert.equal(actor.orbitalCharge,undefined);
impact(hit);
assert.equal(actor.orbitalCharge,10);
impact(hit,enemy);
assert.equal(actor.orbitalCharge,20);
impact(hit,enemy);
assert.equal(actor.orbitalCharge,20);
enemy.hp=1;
impact(hit,enemy);
impact(hit,enemy);
assert.equal(actor.orbitalCharge,45);
for (const profile of ['development','standard']){
  fresh();battleProfile=profile;
  units=profile==='development'?[make(120,100),make(700,100)]:units;
  units[0].orbitalCharge=100;
  paused=true;assert.equal(launchOrbital(700),false);paused=false;
  assert.equal(toggleOrbitalAim(),true);
  assert.ok(orbitalAim);
  assert.equal(toggleOrbitalAim(),true);
  assert.equal(orbitalAim,null);
  assert.equal(units[0].orbitalCharge,100);
  assert.equal(busy,false);
  assert.equal(launchOrbital(700),true);
  assert.equal(shots.length,0);
  assert.equal(units[0].orbitalUsed,true);
  const prior=units[1].hp;
  const priorRevision=terrainRevision;
  for(let i=1;i<orbital.impactVisual;i++)tickOrbital();
  assert.equal(units[1].hp,prior);
  assert.equal(terrainRevision,priorRevision);
  assert.equal(damageLabels.length,0);
  tickOrbital();
  assert.equal(terrainRevision,priorRevision+1);
  assert.equal(damageLabels.length,1);
  assert.equal(effects.at(-1).age,0);
  assert.ok(units[1].hp>prior*.5 && units[1].hp<prior);
  assert.equal(units[0].hp,units[0].max);
  assert.ok(terrain[700]>400);
  assert.equal(orbitalBeam.x,700);
  assert.equal(wind,.018);assert.equal(gravity,.115);
  const damaged=units[1].hp, crater=JSON.stringify(terrain), credits=units[0].credits;
  paused=true;tickOrbital();assert.equal(orbitalBeam.age,orbital.impactVisual);paused=false;
  for(let i=orbital.impactVisual;i<orbital.finish-1;i++)tickOrbital();
  assert.ok(orbitalBeam && busy);
  tickOrbital();
  assert.equal(units[1].hp,damaged);
  assert.equal(JSON.stringify(terrain),crater);
  assert.equal(terrainRevision,priorRevision+1);
  assert.equal(units[0].credits,credits);
  assert.equal(orbitalBeam,null);
  busy=false;units[0].orbitalCharge=100;
  assert.equal(launchOrbital(700),false);
}
fresh();units[0].orbitalCharge=100;
const systemTarget=units[1];
systemTarget.hp=systemTarget.max*.55;
assert.equal(launchOrbital(systemTarget.x),true);
for(let i=1;i<orbital.impactVisual;i++)tickOrbital();
assert.equal(systemTarget.failedSystems?.length??0,0);
tickOrbital();
assert.ok(systemTarget.failedSystems.length>0);
assert.equal(systemsFailures.has(systemTarget),false);
assert.ok(activeDiagnostics || enemyNotices.length,'impact publishes resolved component intel before the cinematic ends');
while(orbitalBeam)tickOrbital();
fresh();units[0].ai=true;units[0].orbitalCharge=100;
const seat=units[0];
units=[seat,make(seat.x+40),make(seat.x+60)];
const priorAnalysis=JSON.stringify({units,terrain,turn});
const hull=collisionBodies().find(body=>body.unit===seat);
const hullOffsets=mechHitPieces[hull.type].flat().map(([x])=>x*hull.facing);
const leftEdge=seat.x+Math.min(...hullOffsets)-orbital.radius;
const rightEdge=seat.x+Math.max(...hullOffsets)+orbital.radius;
assert.equal(analyzeOrbitalTarget(leftEdge-1).friendly.length,0);
assert.equal(analyzeOrbitalTarget(rightEdge+1).friendly.length,0);
assert.equal(analyzeOrbitalTarget(leftEdge).friendly[0].damage,1);
assert.equal(analyzeOrbitalTarget(rightEdge).friendly[0].damage,1);
assert.equal(analyzeOrbitalTarget(seat.x+orbital.radius-1).friendly[0].damage,
  orbitalDamageAt(seat,seat.x+orbital.radius-1));
assert.equal(analyzeOrbitalTarget(seat.x+40).hostile.length,2);
assert.equal(analyzeOrbitalTarget(1000).hostile.length,0);
assert.equal(JSON.stringify({units,terrain,turn}),priorAnalysis);
units=[seat,make(700)];
assert.equal(launchOrbital(units[1].x),false,'AI cannot authorize an orbital strike at full charge');
assert.equal(orbitalBeam,null);
assert.deepEqual(sounds,[false,true,'impact',false,true,'impact',false,true,'impact']);
`);
console.log('Music labels, persistence and gain; Titan Breaker; orbital charge deduplication, player authorization, beam, terrain and AI orbital exclusion passed.');
