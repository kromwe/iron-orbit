'use strict';
const assert=require('node:assert/strict');
const {start,step,report}=require('../tools/simulate-campaign.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const state=start(42,'invasion',2);
assert.equal(state.run.progression.tutorial,'completed');
assert.equal(state.run.progression.owned.length,2);
step(state);
const replay=json(state);
function finish(s){
  while(s.status==='running')step(s);
  assert.ok(['victory','defeat','round cap','tick cap'].includes(s.status));
  const seen=new Set();
  for(const h of s.history){
    assert.ok(!seen.has(h.id),'Closed mission replayed');
    if(h.outcome==='victory'||['colony','infrastructure','hold','convoy','rescue','escort'].includes(h.kind))seen.add(h.id);
  }
  const result=report(s);
  assert.equal(result.earned-result.spent,s.run.progression.materials);
  if(s.status==='defeat')assert.equal(s.run.lostChassis.length,result.owned.length);
  assert.throws(()=>step(s),/ended/);
}
finish(state);
finish(replay);
assert.deepEqual(json(state.history),json(replay.history));
assert.deepEqual(json(report(state)),json(report(replay)));
assert.throws(()=>start(-1),/Invalid/);
console.log('Route, campaign settlement, reserve exhaustion, materials and checkpoint replay passed.',report(state));
