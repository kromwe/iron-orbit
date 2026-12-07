'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const context = vm.createContext({assert, URLSearchParams, location:{search:''}, matchMedia:()=>({matches:true})});
const run = source => vm.runInContext(source,context);
for(const name of ['config','atmosphere','collision','terrain','combat','rendering','ai','supply']){
  run(readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8'));
}
run(`
const W=1100,H=510;
let terrain,units,turn=0,shots=[],wind=.014,gravity=.1886,paused=false,busy=false,over=false,inMatch=true;
let damageLabels=[],effects=[],particles=[],notice='',g,biome='Desert';
let cue=0;
const nodes={};
const $=id=>nodes[id]??={style:{setProperty(){}},dataset:{},value:0};
function sync(){}
function schedule(){}
function recordMechHit(){}
function playWeaponSound(){}
function playOrbitalSound(){}
function playWindWarning(){cue++}
const pilot=(x,t,max=300)=>({x,t,hp:max,max,credits:0,ammo:[999,2,2,1],power:65,angle:x<550?35:145,facing:x<550?1:-1});
function damage(unit,hp,x,y,direct=true){
  const previous=unit.hp;unit.hp=hp;applyComponentDamage(unit,previous,x,y,direct);
}
terrain=Array(W).fill(400);
for(const max of [100,300])for(let t=0;t<6;t++){
  units=[pilot(120,t,max)];
  const u=units[0];
  damage(u,max/2,u.x,320);
  damage(u,max/4,u.x-20,365);
  damage(u,max/10,u.x,385);
  assert.deepEqual(u.failedSystems,['targeting','port','power']);
  assert.ok(weaponAvailable(u,0));
  assert.ok(!weaponAvailable(u,chassisMounts[t][0][1][0]));
  assert.equal(maxFiringPower(u),75);
  assert.equal(u.systemBands,7);
  assert.deepEqual(repairElectronicSystems(u),['Targeting computer','Power distribution']);
  assert.deepEqual(u.failedSystems,['port']);
  u.hp=max;
  damage(u,max/3,u.x,320);
  assert.deepEqual(u.failedSystems,['port']);
}
systemsFailures.clear();
units=[pilot(120,0),pilot(700,3)];
damage(units[1],150,700,320);
damage(units[1],75,720,365);
flushSystemsWarning();
assert.equal(cue,0);
assert.match(tacticalInfoQueue[0].detail,/Targeting computer.*Precision turret/);
for(let i=0;i<75;i++)tickAtmosphere();
assert.equal(cue,1);
const noticeDuration=tacticalNoticeTicks+activeTacticalInfo.entrance+activeTacticalInfo.exit;
for(let i=0;i<noticeDuration;i++)tickAtmosphere();
assert.equal(activeTacticalInfo,null);
assert.equal(windWarning,0);
const u=units[0];
u.failedSystems=['comms'];
u.orbitalCharge=100;
assert.equal(launchOrbital(700),false);
repairElectronicSystems(u);
assert.equal(orbitalReady(u),true);

units=[pilot(210,3),pilot(790,0)];
resetOrbital();busy=false;
fire(2);
assert.equal(shots.length,3);
const paths=units[0].previousSalvo;
const previousAim={angle:units[0].angle,power:units[0].power};
assert.deepEqual(units[0].previousAim,previousAim);
assert.equal(units[1].previousAim,undefined);
const centers=shots.map(shot=>[Math.round(shot.x),Math.round(shot.y)]);
for(let tick=0;shots.length&&tick<701;tick++)shots=shots.filter(step);
assert.equal(shots.length,0);
assert.deepEqual(paths.map(p=>p.points[0]),centers);
assert.ok(paths.every(p=>p.points.length>1&&p.points.length<=120));
assert.ok(paths.some(p=>p.impact));
const original=JSON.stringify(paths);
wind=-wind;
assert.equal(JSON.stringify(paths),original);
busy=false;units[0].orbitalCharge=100;
assert.equal(launchOrbital(790),true);
assert.equal(JSON.stringify(units[0].previousSalvo),original);
assert.deepEqual(units[0].previousAim,previousAim);
assert.equal(units[1].previousSalvo,undefined);
const saved=JSON.parse(JSON.stringify(units[0]));
restoreComponentState(saved);
assert.equal(JSON.stringify(saved.previousSalvo),original);
assert.deepEqual(saved.previousAim,previousAim);
const older=pilot(120,0,100);older.hp=20;
restoreComponentState(older);
assert.equal(older.failedSystems.length,0);
assert.equal(older.previousSalvo.length,0);
assert.equal(older.previousAim,undefined);
assert.equal(older.systemBands,3);
busy=false;
const commands=[];
g=new Proxy({}, {get:(_,key)=>(...args)=>commands.push([key,...args]),set:()=>true});
units[0].failedSystems=['targeting'];
drawAimReference();assert.equal(commands.length,0);
repairElectronicSystems(units[0]);drawAimReference();
assert.ok(commands.filter(([name])=>name==='moveTo').length>=4);
`);
console.log('Six chassis in both profiles, mount/power/comms restrictions, repairs, consolidated faults, legacy state and recorded spread paths passed.');
