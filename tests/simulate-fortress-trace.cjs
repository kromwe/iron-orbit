'use strict';
const assert=require('node:assert/strict');
const {worldFor,simulate}=require('../tools/simulate-combat.cjs');
const seed=42;
const {missions,plan}=worldFor({seed});
const item=missions.find(m=>m.id==='breadbasket/command');
const options={seed,item,plan,chassis:0,battleSeed:47,error:2,limit:30};
const raw=simulate(options).row;
const traced=simulate({...options,diagnostics:true}).row;
const events=traced.events;
delete traced.events;
delete raw.events;
assert.deepEqual(traced,raw,'Instrumentation must preserve trial outcomes and RNG');
for(const [weapon,count] of Object.entries(traced.launches)){
  const salvos=events.filter(e=>e.weapon===weapon);
  assert.equal(salvos.length,count);
  for(const salvo of salvos){
    if(weapon==='gun')assert.equal(salvo.projectiles.length,3);
    if(weapon==='missile')assert.equal(salvo.projectiles.length,2);
    for(const shot of salvo.projectiles){
      assert.notEqual(shot.contact,'pending');
      assert.ok(shot.raw>=shot.blocked+shot.hp);
    }
  }
}
assert.ok(events.some(e=>e.planned==='direct'&&e.fired!=='direct'));
const perfect=simulate({...options,diagnostics:true,correction:{perfect:true}}).row;
assert.ok(perfect.events.length>0&&perfect.events.every(e=>e.fired===e.planned));
assert.deepEqual(simulate(options).row.launches,raw.launches);
console.log('Observed live projectiles, salvos, damage, isolation and replay parity.');
