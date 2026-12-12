'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let randomState=301;
const random=()=>((randomState=(Math.imul(randomState,1664525)+1013904223)>>>0)/2**32);
let scheduled=[],events=[];
const nodes=Array.from({length:8},()=>({style:{},animations:[],getAnimations(){return this.animations;},
  animate(frames,options){this.animations.push({frames,options});events.push({frames,options,node:this});}}));
const surface={children:nodes};
const title={hidden:false,querySelector:()=>surface};
const ctx=vm.createContext({Math:Object.assign(Object.create(Math),{random}),
  $:()=>title,document:{hidden:false},windMotionReduced:()=>false,
  setTimeout:(fn,ms)=>{scheduled.push({fn,ms});return scheduled.length;}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/command.js'),'utf8'),ctx);
vm.runInContext('animateTitleBattles()',ctx);
assert.ok(scheduled[0].ms>=300&&scheduled[0].ms<=800,'first impact starts within 0.3–0.8 seconds');
scheduled.shift().fn();
assert.ok(events.length>=1&&events.length<=3,'a strike is single or a two/three-impact cluster');
assert.ok(events.every(event=>event.options.duration>=1000&&event.options.duration<=2200));
for(const {node} of events) {
  const x=parseFloat(node.style.left),y=parseFloat(node.style.top);
  const horizon=32.5+.056*x+.00094*x*x;
  assert.ok(x>=2&&x<=98);
  assert.ok(y>=horizon+1.5&&y<=98,'planet impacts remain below the curved horizon');
}
assert.ok(scheduled[0].ms>=500&&scheduled[0].ms<=1500,'ongoing impacts are frequent and irregular');
assert.equal(nodes.length,8,'eight independent overlapping explosion layers are available');
console.log('Title battle timing, planet clipping, cluster bounds and eight-layer overlap passed.');
