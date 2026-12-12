'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({assert, URLSearchParams, location:{search:''}, console});
ctx.W=1100;ctx.H=510;
const run = source => vm.runInContext(source,ctx);
for (const file of ['config','collision','terrain','rendering'])
  run(readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'));

let ops = 0;
const gradient = {addColorStop(){}};
ctx.g = new Proxy({}, {get(_target,key) {
  if (key === 'createRadialGradient') return () => gradient;
  if (key === 'drawImage') return () => { ops++; };
  return () => { ops++; };
}, set(target,key,value) { target[key]=value; return true; }});
ctx.ground = () => 360;
ctx.terrain = Array(1100).fill(360);
ctx.wind = .003;
ctx.biome = 'Highlands';
ctx.windMotionReduced = () => false;
ctx.hasAtmosphericWind = () => true;
ctx.victoryFireTexture = () => ({});
ctx.cinematicSmokeTexture = () => ({});
ctx.terrainDustTexture = () => ({});
ctx.drawEffectLight = () => { ops++; };

for (const age of [0,5,18,42]) {
  ops=0;
  run(`drawWeaponImpact({x:520,y:360,r:48,age:${age},life:72,groundImpact:true,terrainType:'mortar'})`);
  assert.ok(ops > 0, 'mortar stage has visible drawing operations at tick '+age);
  assert.ok(ops < 800, 'mortar effect remains bounded at tick '+age);
}
for(const age of [0,8,26,58]) {
  ops=0;
  run(`drawWeaponImpact({x:520,y:360,r:24,age:${age},life:108,groundImpact:true,terrainType:'swarm',weaponName:'Missile Swarm'})`);
  assert.ok(ops>0,'Missile Swarm impact stage is visible at tick '+age);
  assert.ok(ops<800,'Missile Swarm impact work remains bounded');
}
for (const weaponName of ['Pulse Rifle','Nova Grenade','Ion Lance']) {
  for (const age of [0,12,26]) {
    ops=0;
    run(`drawVanguardImpact({weaponName:${JSON.stringify(weaponName)},x:520,y:360,r:48,age:${age},life:38,profile:weaponProfiles[${JSON.stringify(weaponName)}]})`);
    assert.ok(ops>0,weaponName+' impact has visible drawing operations at tick '+age);
    assert.ok(ops<500,weaponName+' impact remains bounded at tick '+age);
  }
  ops=0;
  run(`drawWeaponProjectileSignature(${JSON.stringify(weaponName)},{age:3},weaponProfiles[${JSON.stringify(weaponName)}],30)`);
  assert.ok(ops>0,weaponName+' projectile identity is rendered');
  ops=0;
  run(`drawWeaponDischarge({muzzle:{x:100,y:100,dx:1,dy:0},profile:weaponProfiles[${JSON.stringify(weaponName)}],age:2})`);
  assert.ok(ops>0,weaponName+' muzzle identity is rendered');
}
const distinctWeapons = [
  'Inferno Shell','Hydra Rockets','Fragmentation Bomb','Thunder Missile','Twin Siege Cannons',
  'Graviton Bomb','Precision Shell','Cluster Barrage','Titan Breaker','Phase Bolt','EMP Charge',
  'Phantom Missile','Earthshaker','Seismic Bomb','Apocalypse Cannon'
];
run(`for(const name of Object.keys(weaponProfiles))assert.ok(Object.hasOwn(weaponCraterSignatures,name),'missing persistent crater identity: '+name)`);
for (const mechanic of ['burrow','penetrator','flak','arc','gravity']) {
  ops=0;
  run(`drawArsenalImpact({mechanic:${JSON.stringify(mechanic)},x:520,y:350,r:58,age:16,life:65,profile:{color:'#9adfff'},arcTargets:[],fragmentHits:[]})`);
  assert.ok(ops>0,mechanic+' special impact is rendered');
  assert.ok(ops<900,mechanic+' special impact work is bounded');
}
for (const weaponName of distinctWeapons) {
  ops=0;
  run(`drawCinematicWeaponImpact({weaponName:${JSON.stringify(weaponName)},x:520,y:360,r:58,age:16,life:65,profile:weaponProfiles[${JSON.stringify(weaponName)}]})`);
  assert.ok(ops>0,weaponName+' impact signature is rendered');
  assert.ok(ops<900,weaponName+' impact work is bounded');
  ops=0;
  run(`drawWeaponProjectileSignature(${JSON.stringify(weaponName)},{age:3},weaponProfiles[${JSON.stringify(weaponName)}],30)`);
  assert.ok(ops>0,weaponName+' projectile signature is rendered');
  ops=0;
  run(`drawWeaponLaunchSignature({profile:weaponProfiles[${JSON.stringify(weaponName)}],age:3})`);
  assert.ok(ops>0,weaponName+' launch signature is rendered');
}
for (const weaponName of [
  'Rail Mortar','Pulse Rifle','Nova Grenade','Burrowing Torpedo','Ion Lance','Inferno Shell','Hydra Rockets',
  'Fragmentation Bomb','Missile Swarm','Thunder Missile','Twin Siege Cannons','Bunker Buster','Graviton Bomb',
  'Precision Shell','Cluster Barrage','Airburst Flak','Titan Breaker','Phase Bolt','Arc Disruptor','EMP Charge',
  'Phantom Missile','Earthshaker','Seismic Bomb','Gravity Implosion','Apocalypse Cannon'
]) {
  ops=0;
  run(`drawCraterSignature(520,48,${JSON.stringify(weaponName)},groundPal.Highlands)`);
  assert.ok(ops>0,weaponName+' persistent crater signature is rendered');
}
run(`let terrain=Array(1100).fill(400);let biome='Desert';ground=x=>terrain[Math.floor(x)];excavateTerrain(520,400,40,0,1,undefined,'Pulse Rifle');
  const craterSave=JSON.parse(JSON.stringify(terrainScarsFor(terrain)));
  assert.equal(craterSave.at(-1)[3],'Pulse Rifle');
  const restoredTerrain=Array(1100).fill(400);restoreTerrainScars(restoredTerrain,craterSave);
  assert.equal(terrainScarsFor(restoredTerrain).at(-1)[3],'Pulse Rifle');
  restoreTerrainScars(restoredTerrain,[[500,20],[520,40,'mortar']]);
  assert.deepEqual(terrainScarsFor(restoredTerrain),[[500,20],[520,40,'mortar']]);`);
ctx.units=[];ctx.combatRound=1;ctx.turn=0;ctx.biome='Highlands';ctx.wind=.002;
run('groundHazards=[];hazardVisualTick=54');
for (const kind of ['incendiary','thermal','electrical','gravitational','seismic']) {
  run(`groundHazards=[{kind:${JSON.stringify(kind)},x:520,owner:0,start:0,end:120}]`);
  ops=0;run('drawGroundHazards()');
  assert.ok(ops>0,kind+' hazard remains visible at normal motion');
  assert.ok(ops<500,kind+' hazard rendering stays bounded');
}
ctx.windMotionReduced = () => true;
ops=0;
run("drawWeaponImpact({x:520,y:360,r:48,age:10,life:72,groundImpact:true,terrainType:'mortar'})");
assert.ok(ops > 0, 'reduced motion retains readable impact flash');
ops=0;
run("drawVanguardImpact({weaponName:'Nova Grenade',x:520,y:360,r:48,age:18,life:38})");
assert.ok(ops>0, 'reduced motion retains readable plasma rings');
for (const kind of ['incendiary','thermal','electrical','gravitational','seismic']) {
  run(`groundHazards=[{kind:${JSON.stringify(kind)},x:520,owner:0,start:0,end:120}]`);
  ops=0;run('drawGroundHazards()');
  assert.ok(ops>0,kind+' hazard remains readable with reduced motion');
}
console.log('Twenty-five weapon impact signatures and five bounded persistent hazard renderers passed, including reduced motion.');
