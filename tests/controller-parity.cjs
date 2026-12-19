'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({assert});
vm.runInContext(fs.readFileSync(__dirname+'/../js/controller.js','utf8'),context);
vm.runInContext(`
const directions=[
  [12,0,-1,0,1], [13,0,1,0,-1], [14,-1,0,-1,0], [15,1,0,1,0]
];
for(const [button,x,y,expectedX,expectedY] of directions){
  const dpad=Array(17).fill(false);
  dpad[button]=true;
  const expected=[expectedX,expectedY];
  assert.deepEqual(controllerLeftAxes([],x,y).map(axis=>axis||0),expected);
  assert.deepEqual(controllerLeftAxes(dpad,0,0),expected);
  for(const source of [controllerLeftAxes([],x,y),controllerLeftAxes(dpad,0,0),controllerLeftAxes(dpad,x,y)]){
    assert.equal(controllerMenuStick('menu',...source,false),button);
    assert.equal(controllerMenuStick('capacity-reward',...source,false),button);
    for(const context of ['combat','orbital','locked','reserve']){
      assert.equal(controllerMenuStick(context,...source,false),undefined);
    }
    assert.equal(controllerMenuStick('menu',...source,true),x?undefined:button);
  }
  assert.deepEqual(controllerLeftAxes(dpad,x*.53,y*.53).map(axis=>axis||0),expected.map(axis=>axis*.53),
    'an active stick keeps its sensitivity while the D-pad is held');
}
for(const [index,[x,y]] of [[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1],[0,1],[1,1]].entries()){
  assert.equal(controllerChartDirection(x,y),index);
}
assert.equal(controllerChartDirection(.25,.22),undefined);
assert.equal(controllerMenuStick('menu',...controllerLeftAxes([],0,-.44),false),undefined);
assert.equal(controllerMenuStick('menu',...controllerLeftAxes([],0,-.46),false),12);
`,context);
console.log('Raw-axis vertical parity, shared context routing, analog priority and original menu sensitivity passed.');
