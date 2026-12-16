'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const {join} = require('node:path');
const vm = require('node:vm');
const read = path => readFileSync(join(__dirname,'..',path));
const directory = 'assets/images/reserve-pod/';
const atlas = read(directory+'drop-pod-atlas.png');
assert.equal(createHash('sha256').update(atlas).digest('hex'),'7976ead3e03e78a821b98205ce53de75f0dea2063353642282581d57579e3c6a');
const map = JSON.parse(read(directory+'sprite-map.json'));
assert.deepEqual([atlas.readUInt32BE(16),atlas.readUInt32BE(20)],map.atlasSize);
assert.equal(atlas[25],6,'approved atlas retains RGBA transparency');
for(const [x,y,w,h] of Object.values(map.sprites))
  assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=map.atlasSize[0]&&y+h<=map.atlasSize[1]);
const context = vm.createContext({assert});
const run = code => vm.runInContext(code,context);
run('const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));');
run(read('js/reserve-pod.js').toString());
run(`
  const footing={x:430,y:366,atlasScale:.35};
  const pose=(age,timing=reservePodTiming,reduced=false)=>reservePodPose({age,timing,footing,reduced});
  assert.ok(Math.abs(reservePodTiming.done/60-3.68)<.004);
  assert.ok(pose(28).top+694*footing.atlasScale<0);
  let prior=Infinity;
  for(let age=29;age<=88;age++){
    const speed=pose(age).top-pose(age-1).top;
    assert.ok(speed>0&&speed<prior,'retro braking slows descent every tick');
    prior=speed;
  }
  assert.equal(pose(88).top+694*footing.atlasScale,footing.y);
  assert.ok(pose(55).thrust>.9&&pose(78).dust>0);
  assert.equal(pose(102).thrust,0);
  assert.equal(pose(123).slide,0);
  assert.ok(pose(150).slide>.5);
  assert.equal(pose(163).slide,1);
  assert.ok(pose(178).shell>0&&pose(178).doors<pose(178).shell);
  assert.equal(pose(194).shell,0);
  assert.equal(pose(221).dust,0);
  assert.equal(pose(9,reducedReservePodTiming,true).top,pose(22,reducedReservePodTiming,true).top);
`);
console.log('Approved atlas, transparent regions, 3.68-second timing, braking, door fade and reduced motion passed.');
