'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const images=[];
for(const dir of ['executor-v6','leviathan-v4']){
  const folder=path.join(root,'assets/images',dir);
  const rig=JSON.parse(fs.readFileSync(path.join(folder,'rig.json')));
  const keys=Object.keys(rig.parts);
  if(dir==='leviathan-v4')keys.push('core-left');
  for(const key of keys)for(const suffix of ['','-1','-2','-3']){
    const source=fs.readFileSync(path.join(folder,key+suffix+'.webp'));
    assert.equal(source.toString('ascii',0,4),'RIFF');
    assert.equal(source.toString('ascii',8,12),'WEBP');
    images.push(require('node:crypto').createHash('sha256').update(source).digest('hex'));
  }
}
assert.equal(images.length,108);
assert.equal(new Set(images).size,108);
vm.runInNewContext(['config','liveries','siege-mechs','heavy-mechs'].map(name=>read('js/'+name+'.js')).join('\n')+`
  const W=1200,H=510;
  const ground=()=>400, groundedMechSupport=()=>400;
  const aimFacing=(unit,angle)=>angle<90?1:-1;
  const mechVisualTick=1;
  const applyMechHitPoints=(unit,damage)=>{unit.hp-=damage;};
  const e={enemyUnitId:'executor',ai:true,t:0,max:180,hp:180,x:550,angle:135};
  const l={enemyUnitId:'leviathan',ai:true,t:2,max:200,hp:200,x:550,angle:135};
  siegeRigs.set('executor',createExecutorRig(executor,{},siegeSpecs.executor.scale));
  siegeRigs.set('leviathan',createLeviathanRig(leviathan,{},siegeSpecs.leviathan.scale));
  for(const unit of [e,l]){
    assert.ok(validHeavyCheckpoint(unit,1,'campaign'));
    assert.equal(validHeavyCheckpoint(unit,0,'campaign'),false);
    assert.equal(validHeavyCheckpoint(unit,1,'local'),false);
    assert.equal(heavyCollisionBody(unit).y,400);
    for(const slot of siegeMech(unit).mounts.keys()){
      const left=heavyMuzzle(unit,135,-1,slot),right=heavyMuzzle(unit,45,1,slot);
      assert.ok([left.x,left.y,right.x,right.y].every(Number.isFinite));
      assert.ok(left.dx<0&&right.dx>0&&left.dy<0&&right.dy<0);
      assert.ok(left.x<unit.x&&right.x>unit.x||slot===1);
      assert.ok(heavyMuzzle(unit,145,-1,slot).y>left.y);
    }
  }
  assert.equal(new Set(heavySalvo(l,1).map(shot=>heavyMuzzle(l,135,-1,1,135,shot.port).x)).size,6);
  assert.equal(heavySalvo(l,1).reduce((sum,shot)=>sum+shot.damage,0),66);
  l.hp=120;
  damageHeavyMounts(l,200,550,270,true);
  assert.ok(siegeLost(l,'radar'));
  assert.equal(heavySalvo(l,0).length,1);
  l.hp=95;
  damageHeavyMounts(l,120,590,330,true);
  assert.ok(siegeLost(l,'shield'));
  assert.equal(heavySalvo(l,1).length,6);
  l.hp=65;
  damageHeavyMounts(l,95,550,320,true);
  assert.equal(heavySalvo(l,0).length,0);
  assert.equal(heavySalvo(l,2).length,1);
  assert.ok(validHeavyCheckpoint(l,1,'arcade'));
  e.hp=125;
  damageHeavyMounts(e,180,505,320,true);
  assert.equal(heavySalvo(e,0).length,0);
  assert.deepEqual(heavySalvo(e,1).map(round=>round.damage),[40]);
  const free={...e,heavyLost:2};
  assert.equal(heavySalvo(free,0).length,1);
  assert.equal(heavySalvo(free,1).length,1);
  assert.equal(heavyMountOperational(e,1),true);
  for(const facing of [-1,1]){
    const angle=facing<0?135:45;
    const backup=heavyMuzzle(e,angle,facing,1),arm=heavyMuzzle(free,angle,facing,0);
    assert.ok(Math.hypot(backup.x-arm.x,backup.y-arm.y)>12);
    assert.strictEqual(Math.sign(backup.x-e.x),facing);
  }
  const drawOrder=[];
  const gradient={addColorStop(){}};
  const context=new Proxy({createRadialGradient:()=>gradient,drawImage:name=>drawOrder.push(name)},
    {get:(target,key)=>target[key]??(()=>{})});
  const imgs=Object.fromEntries(Object.keys(executor.parts).map(name=>[name+'-0',name]));
  const rig=createExecutorRig(executor,imgs,siegeSpecs.executor.scale);
  for(const face of [-1,1]){
    drawOrder.length=0;
    const frame={face,x:550,damage:0,blend:0,phase:0,lost:new Set(),aim:0,shot:-100,t:0,wreckAt:null};
    rig.draw(context,400,ground,frame);
    assert.deepEqual(drawOrder,face<0?
      ['gunUpper','footL','shinL','thighL','freeUpper','core','head','footR','shinR','thighR','freeFore','cannon']:
      ['freeUpper','freeFore','footR','shinR','thighR','gunUpper','core','head','footL','shinL','thighL','cannon']);
    const feet=rig.fragments(400,ground,frame).filter(piece=>piece.name.startsWith('foot'));
    const expected=(face<0?[-42,74]:[-74,42]).map(offset=>550+offset*siegeSpecs.executor.scale/.36);
    for(const [index,piece] of feet.entries())assert.ok(Math.abs(piece.x-expected[index])<.01);
    const uneven=x=>400+.09*(x-550);
    for(const piece of rig.fragments(400,ground,frame)){
      const pose=siegeFragmentPose(rig,siegeSpecs.executor,piece,1,uneven);
      const clearance=Math.min(...siegeFragmentFootprint(rig,piece,pose.angle).map(([dx,dy])=>
        uneven(pose.x+dx*siegeSpecs.executor.scale)-pose.y-dy*siegeSpecs.executor.scale));
      assert.ok(Math.abs(clearance)<1e-8,'rotated rigid component is supported by terrain');
    }
  }
  for(const unit of [e,l]){
    unit.hp=28;
    damageHeavyMounts(unit,60,unit.x+18,ground(unit.x)-24,true);
    assert.equal(unit.hp,0,'support-leg loss destroys the chassis');
  }

`,{assert,executor:JSON.parse(read('assets/images/executor-v6/rig.json')),
  leviathan:JSON.parse(read('assets/images/leviathan-v4/rig.json'))});
console.log('108 unique WebP assets, live muzzle geometry, individual weapons and checkpoint masks verified.');
