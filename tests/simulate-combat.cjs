'use strict';

// Manual simulator smoke test. Avoid rerunning the full benchmark in PR checks.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const simulate = (...args) => JSON.parse(execFileSync(process.execPath,
  [require.resolve('../tools/simulate-combat.cjs'), '--json', ...args], {encoding:'utf8'}));

const relay = ['--mission','energy-crisis/infrastructure'];
const first = simulate(...relay);
assert.deepEqual(simulate(...relay), first);
assert.equal(first.rows.length, 1);
const [row] = first.rows;
assert.equal(row.group, 'protection');
assert.equal(row.initial, 1);
if (row.survivors === 0) assert.equal(row.outcome, 'defeat');
assert.equal(first.summary.at(-1).lostAlive, Number(row.outcome === 'defeat' && row.hp > 0));

const short = simulate('--mission','pirate-stronghold/command','--rounds','1','--trials','2');
assert.equal(short.rows.length, 2);
assert.notEqual(short.rows[0].battleSeed, short.rows[1].battleSeed);
assert.equal(short.summary.at(-1).unresolved, 2);
assert.equal(short.summary.at(-1).losses, 0);
assert.ok(short.rows.every(r => r.stop === 'round cap' && r.rounds === 1));
console.log('Seed replay, protection accounting, trial variation and round cap passed.');

const {summarize}=require('../tools/combat-report.cjs');
const report=summarize([row,...short.rows]);
assert.equal(report['fortress / ALL'].capped,2);
assert.equal(report['fortress / ALL'].losses,0);
assert.equal(report['protection / ALL'].alive,first.summary.at(-1).lostAlive);

const {worldFor,simulate:play}=require('../tools/simulate-combat.cjs');
const world=worldFor({seed:42});
const groups=new Set(world.missions.map(m=>m.kind));
for(const type of ['convoy','rescue','commander','joint','ambush','contested'])assert.ok(groups.has(type));
const item=world.missions.find(m=>m.id==='breadbasket/harvest');
function deploy(chassis,previous){
  return play({seed:42,item,chassis,plan:structuredClone(world.plan),battleSeed:43,error:2,limit:30,equipment:true,previous});
}
for(let t=0;t<6;t++){
  const {row:result,record}=deploy(t);
  assert.equal(result.chassis,t);
  assert.ok(result.equipmentUses>0);
  if(record){
    const carried=deploy(t,record);
    assert.equal(carried.row.startingHp,result.hp);
    assert.equal(carried.row.equipmentUses<=1,true);
  }
}
console.log('Additional objectives, six chassis, equipment, carry and summary accounting passed.');
