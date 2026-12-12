'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({URLSearchParams, location:{search:''}, console});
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
ctx.windMotionReduced = () => true;
ops=0;
run("drawWeaponImpact({x:520,y:360,r:48,age:10,life:72,groundImpact:true,terrainType:'mortar'})");
assert.ok(ops > 0, 'reduced motion retains readable impact flash');
console.log('Rail Mortar staged detonation, dust, fragments and reduced-motion impact passed.');
