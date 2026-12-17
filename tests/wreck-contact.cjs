'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../js/rendering.js'),'utf8');
const section=source.slice(source.indexOf('function terrainSpriteSupport('),source.indexOf('function drawSettlingWreck('));
vm.runInNewContext(section+`
let mechVisualTick=0,gravity=.23,reduced=false,terrainRevision=0;
let ground=()=>390;
const windMotionReduced=()=>reduced;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const key={x:500};
wreckOrigins.set(key,{tick:0,y:395});
assert.equal(wreckSettleY(key,425,395),395,'fatal crater does not teleport the body');
mechVisualTick=10;
const first=wreckSettleY(key,425,395);
assert.ok(first>395&&first<425,'first movement is downward');
assert.equal(wreckSettleY(key,425,395),first,'a second render at the same tick does not advance physics');
mechVisualTick=80;
assert.equal(wreckSettleY(key,425,395),425);
assert.equal(wreckSettleY(key,456,395),425,'erosion below a settled wreck starts a new visual fall');
mechVisualTick=90;
assert.ok(wreckSettleY(key,456,395)<456);
mechVisualTick=180;
assert.equal(wreckSettleY(key,456,395),456);
reduced=true;
assert.equal(wreckSettleY(key,473,395),473);
reduced=false;
const lunar={},high={};
mechVisualTick=0;gravity=.115;
wreckSettleY(lunar,500,396);wreckSettleY(high,500,396);
mechVisualTick=12;
const lunarY=wreckSettleY(lunar,500,396);
gravity=.2645;
assert.ok(wreckSettleY(high,500,396)>lunarY);
const hull=[[0,1],[.5,1],[1,1],[0,0],[1,0]];
ground=x=>390+(x-500)*.35;
terrainRevision++;
const slope=wreckFooting(key,500,hull,80,30,.5,1,1);
assert.ok(slope.angle>0,'wreck rolls with downhill grade');
assert.equal(slope.y,390);
const mirror=wreckFooting({},500,hull,80,30,.5,1,-1);
assert.ok(mirror.angle<0);
assert.equal(mirror.y,slope.y);
ground=x=>x===500?433:412;terrainRevision++;
assert.ok(wreckFooting(key,500,hull,80,30,.5,1,1).y>slope.y,'revisions invalidate cached support');

const originalPixels=Uint8ClampedArray.from([24,171,255,255,255,170,48,255,80,82,81,255]);
let baked;
globalThis.document={createElement:()=>({
  getContext:()=>({drawImage(){},getImageData(){return {data:originalPixels.slice()};},
    putImageData(frame){baked=frame.data;}})
})};
const lit={width:3,height:1};
const wreckTexture=darkenedWreckLayer({image:lit,rect:[0,0,3,1]});
assert.ok(baked[2]<128&&baked[4]<128,'operational blue and amber lighting is extinguished');
assert.deepEqual([...baked.slice(8)],[80,82,81,255],'neutral armour texture and alpha remain intact');
assert.equal(darkenedWreckLayer({image:lit,rect:[0,0,3,1]}),wreckTexture,'reuse the baked damage texture');
`,{assert});
console.log('Wreck contact follows terrain, gravity, facing and reduced-motion without double-stepping.');
