'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'js/quadrupeds.js'),'utf8');
const rig=JSON.parse(fs.readFileSync(path.join(root,'assets/images/quadrupeds/rig.json'),'utf8'));
for(const [id,parts] of Object.entries(rig)){
  const image=fs.readFileSync(path.join(root,'assets/images/quadrupeds',id+'.png'));
  assert.equal(image[25],6,'Atlas must be truecolor with alpha');
  for(const [key,[x,y,w,h,width,height]] of Object.entries(parts)){
    assert.ok(x>=0&&y>=0&&w>0&&h>0&&width>0&&height>0,key);
    assert.ok(x+w<=image.readUInt32BE(16)&&y+h<=image.readUInt32BE(20),key);
  }
}
vm.runInNewContext(source+`
  const W=1100, ground=x=>x<650?400:400+(x-650)*.05, clamp=(value,lo,hi)=>Math.max(lo,Math.min(hi,value));
  const groundedMechSupport=unit=>ground(unit.x);
  const aimFacing=(unit,angle)=>angle>90?-1:1;
  for(const [id,model] of Object.entries(quadModels)){
    const unit={enemyUnitId:id,t:model.seat,ai:true,x:500,angle:145,hp:65,max:100};
    assert.ok(validQuadCheckpoint(unit,1,'campaign'));
    assert.ok(validQuadCheckpoint(unit,1,'arcade'));
    assert.ok(!validQuadCheckpoint(unit,0,'campaign'));
    assert.ok(!validQuadCheckpoint(unit,1,'local'));
    const body=quadCollisionBody(unit);
    assert.equal(body.facing,-1);
    assert.equal(body.y,ground(unit.x));
    assert.equal(body.unit,unit);
    const left=quadMuzzle(unit,145,-1);
    const right=quadMuzzle(unit,35,1);
    assert.ok(Math.abs(left.x+right.x-1000)<1e-9);
    assert.ok(Math.abs(left.y-right.y)<1e-9);
    damageQuadComponent(unit,100,488,335,false);
    assert.equal(unit.quadLost,undefined);
    damageQuadComponent(unit,100,488,335,true);
    assert.equal(unit.quadLost,16);
    unit.hp=40;
    damageQuadComponent(unit,65,488,385,true);
    assert.equal(unit.quadLost,24);
    assert.equal(unit.quadDebris.length,2);
    assert.ok(validQuadCheckpoint(unit,1,id+'-test'));
    unit.quadDebris.push(unit.quadDebris[0]);
    assert.ok(!validQuadCheckpoint(unit,1,'campaign'));
  }
  const fresh=spectreCollapseParts(0), prior=spectreCollapseParts(1|16);
  assert.equal(fresh.length,12);
  assert.equal(prior.length,9);
  assert.ok(!prior.some(part=>part.sprite[0]==='dish'));
  const collapse={x:650,y:ground(650),facing:-1};
  const initial=fresh.map(part=>spectreFragmentPose(collapse,part,0));
  const fallen=fresh.map(part=>spectreFragmentPose(collapse,part,75));
  assert.notDeepEqual(initial,fallen);
  assert.deepEqual(fallen,fresh.map(part=>spectreFragmentPose(collapse,part,150)));
  assert.ok(new Set(fallen.map(pose=>pose.angle)).size>=7);

  quadRig=rig;
  const scorpion=scorpionCollapseParts(0,-1,0,.4);
  assert.equal(scorpion.length,15);
  assert.equal(scorpion.filter(part=>part.sprite[0]==='bodyLeft').length,1);
  assert.equal(scorpionCollapseParts(1|16,1,0,0).length,11);
  const detached=scorpionCollapseParts(0,-1,0,.4,0);
  assert.deepEqual(detached.map(part=>part.sprite[0]),['upper','lower','foot']);
  const wreck={id:'scorpion',x:650,y:ground(650),facing:-1};
  for(const part of scorpion){
    const landed=spectreFragmentPose(wreck,part,90);
    assert.deepEqual(landed,spectreFragmentPose(wreck,part,200));
    const [, , ,w,h, ,px,py,flip]=part.sprite;
    assert.equal(landed.y,quadFragmentGround(landed.x,w*.25,h*.25,landed.angle,px,py,flip,-1,
      [[0,0],[1,0],[0,1],[1,1]]));
  }
`,{assert,rig});
console.log('Quadruped PNG atlas bounds, mirrored muzzle, independent component damage and checkpoint validation passed.');
