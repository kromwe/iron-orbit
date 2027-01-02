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
