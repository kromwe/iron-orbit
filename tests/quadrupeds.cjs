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

  const flat=()=>410;
  const surfaces=[flat,x=>410+(x-550)*.20,x=>410-(x-550)*.20,
    x=>385+Math.max(0,24-Math.abs(x-550)*.40),
    x=>385+Math.max(0,65-Math.abs(x-550)*.80),
    x=>Math.abs(x-550)<9?386:450];
  for(const [id,model] of Object.entries(quadModels)){
    const rig=quadLegRigs[id], x=550;
    for(const face of [-1,1])for(const groundAt of surfaces)for(const index of [0,1,2,3]){
      const length=(dx,dy)=>Math.hypot(dx,dy);
      const end=(part,u,v)=>{
        const [,px,py,w,h,angle,ax,ay,flip]=part;
        const dx=(u-ax)*w*flip,dy=(v-ay)*h;
        return [px+dx*Math.cos(angle)-dy*Math.sin(angle),py+dx*Math.sin(angle)+dy*Math.cos(angle)];
      };
      const sole=rig.soles[index]/model.scale, base=groundAt(x+rig.soles[index]*face);
      const points=id==='scorpion'?[[.46,.95]]:[[rig.lower[4],rig.lower[5]]];
      const pose=quadGroundedLeg(id,index,0,sole,0,base,x,model.scale*face,model.scale,points,groundAt);
      const [upper,lower,foot]=pose;
      const hinge=end(upper,rig.upper[4],rig.upper[5]);
      const tip=end(lower,rig.lower[4],rig.lower[5]);
      assert.ok(length(hinge[0]-lower[1],hinge[1]-lower[2])<1e-8,id+' knee remains connected');
      if(foot)assert.ok(length(tip[0]-foot[1],tip[1]-foot[2])<1e-8,id+' ankle remains connected');
      const [sx,sy]=end(pose.at(-1),...points[0]);
      const error=groundAt(x+sx*face*model.scale)-base-sy*model.scale;
      if(groundAt===flat)assert.ok(Math.abs(error)<2.5,id+' neutral foot meets flat terrain: '+error);
      const far=quadLegGeometry(id,index,0,sole,500).parts;
      assert.deepEqual(far.map(part=>part.slice(3,5)),pose.map(part=>part.slice(3,5)),id+' never stretches a sprite');
    }
  }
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
