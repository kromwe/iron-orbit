'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const ctx = vm.createContext({assert, URLSearchParams, location:{search:''}});
const run = code => vm.runInContext(code,ctx);
for (const file of ['config','story']) {
  run(readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'));
}
run(`
let round=1; battleProfile='standard';
const store=new Map();
const localStorage={getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)};
const reset=()=>{arcade={combatProfile:battleProfile,recent:[],wins:0,fortresses:0,enemies:0};};
const units=[{hp:100},{hp:0},{hp:0}];
for(const battle of [1,2]){
  round=battle;
  const available=campaignBiomes.filter(name=>battle!==1||environmentDefinitions[name].id!=='lunar');
  for(let i=0;i<available.length;i++){
    reset();
    Math.random=()=>(i+.1)/available.length;
    assert.equal(selectArcadeBiome(),available[i]);
  }
}
reset();Math.random=()=>0;
for(round=1;round<=21;round++){
  const phase=arcadeCycle(round);
  assert.equal(phase===5,round%5===0);
  const biome=phase===5?'Desert':selectArcadeBiome();
  const state={round,biome,arcade,combatProfile:battleProfile};
  assert.ok(validArcadeCheckpoint(state));
  assert.equal(new Set(arcade.recent).size,Math.min(4,phase));
  recordArcadeOutcome(round<21,phase===5);
}
assert.equal(arcade.wins,20);
assert.equal(arcade.fortresses,4);
assert.equal(arcade.enemies,34);
assert.equal(arcadeRecord(0),20);
battleProfile='development';reset();
assert.equal(arcadeRecord(0),0);
recordArcadeOutcome(true,false);
assert.equal(arcadeRecord(0),1);
assert.equal(store.get('ironOrbitArcadeBest.standard'),'20');
`);
console.log('Arcade cycle, all seven environment draws, checkpoint state and isolated records passed.');
