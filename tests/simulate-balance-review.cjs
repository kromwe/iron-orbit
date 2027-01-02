'use strict';
const assert=require('node:assert/strict');
const {review}=require('../tools/balance-review.cjs');
const standard=require('../docs/balance-standard.json');
const guide=require('node:fs').readFileSync(__dirname+'/../docs/balance-standard.md','utf8');
for(const [tier,bands] of Object.entries(standard.winPercent)){
  const name=tier[0]+tier.slice(1).toLowerCase();
  assert.ok(guide.includes('| '+name+' | '+Object.values(bands).map(b=>b.join('–')+'%').join(' | ')+' |'));
}
function check(wins,capped){
  return review({'normal / LOW':{wins,capped,trials:100,losses:100-wins-capped,early:0,median:6}});
}
assert.match(check(90,0),/Within/);
assert.match(check(95,0),/Within/);
assert.match(check(89,1),/Uncertain/);
assert.match(check(89,1),/Review capped/);
assert.match(check(88,1),/Below/);
assert.match(check(96,0),/Above/);
assert.match(check(95,0),/Protection coverage missing/);
assert.throws(()=>check(100,1));
assert.throws(()=>review({}));
const raw=review({rows:[{group:'protection',threat:'HIGH',outcome:'defeat',rounds:1,hp:330}]});
assert.match(raw,/First-round protection losses — 1 \/ 1/);
console.log('Balance bands, cap boundaries, input validation and objective accounting passed.');
