'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const root=join(__dirname,'..');
const rig=JSON.parse(fs.readFileSync(join(root,'assets/images/enforcer/ef04-enforcer-rig.json')));
for(const {atlas,sourceRect:[x,y,w,h]} of Object.values(rig.sprites)){
  const {file,width,height}=rig.atlases[atlas];
  assert.ok(x>=0&&y>=0&&x+w<=width&&y+h<=height);
  const png=fs.readFileSync(join(root,'assets/images/enforcer',file.split('/').at(-1)));
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[25]],[width,height,6]);
}
const ctx=vm.createContext({assert,rig});
const rendering=fs.readFileSync(join(root,'js/rendering.js'),'utf8');
const supporting=rendering.slice(rendering.indexOf('function terrainSpriteSupport('),rendering.indexOf('function drawSettlingWreck('));
vm.runInContext(supporting+fs.readFileSync(join(root,'js/enforcer.js'),'utf8')+`
  const W=1100, ground=()=>400, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const groundedMechSupport=()=>400;
  const aimFacing=u=>u.facing, windMotionReduced=()=>true;
  const mechVisualTick=30, terrainRevision=0, gravity=.23;
  const spriteSupportOutline=()=>[[0,0],[1,0],[0,1],[.5,1],[1,1]];
  const drawComponentCombustion=()=>{},drawWreckCombustion=()=>{};

  const fired=[],firingVisual=null,mechWeaponVisualAngle=u=>u.angle;
  const g={save(){},restore(){},translate(){},scale(){},rotate(){},drawImage(image){fired.push(image)}};
  enforcerRig=rig;
  const spriteKeys=Object.keys(rig.sprites);
  // Identify individual source crops, even when layers share the atlas.
  g.drawImage=(image,x,y)=>fired.push(spriteKeys.find(key=>rig.sprites[key].atlas===image.atlas&&
    rig.sprites[key].sourceRect[0]===x&&rig.sprites[key].sourceRect[1]===y));
  for(const atlas of ['parts','damage','shield'])enforcerLayers.set(atlas,{atlas,width:rig.atlases[atlas].width,height:rig.atlases[atlas].height});
  const unit={enemyUnitId:'enforcer',ai:true,t:2,x:500,hp:150,max:150,facing:1,angle:5};
  assert.ok(validEnforcerCheckpoint(unit,1,'campaign'));
  assert.equal(validEnforcerCheckpoint(unit,0,'campaign'),false);
  assert.equal(validEnforcerCheckpoint(unit,1,'local'),false);
  const right=enforcerMuzzle(unit,30,1), left=enforcerMuzzle(unit,150,-1);
  assert.ok(Math.abs(right.x+left.x-1000)<1e-9);
  assert.equal(right.y,left.y);
  drawEnforcer(unit);
  assert.equal(fired.filter(x=>x==='shield').length,1);
  assert.equal(enforcerShieldDamage(unit,100,468,347),100,'rear shot bypasses shield');
  assert.equal(enforcerShieldDamage(unit,24,532,347),0);
  fired.length=0;drawEnforcer(unit);assert.ok(fired.includes('broken'));
  assert.equal(enforcerShieldDamage(unit,24,532,347),3);
  fired.length=0;drawEnforcer(unit);
  assert.ok(fired.includes('arm')&&!fired.includes('shield'));
  assert.equal(fired.filter(x=>x==='broken').length,1,'one detached shield');
  assert.ok(validEnforcerCheckpoint(unit,1,'arcade'));
  unit.hp=0;fired.length=0;drawEnforcer(unit);
  assert.ok(fired.includes('arm')&&!fired.includes('wreck')&&!fired.includes('shield'));
  assert.equal(fired.filter(x=>x==='broken').length,1);
`,ctx);
console.log('Enforcer atlas registration, mirrored muzzle, directional shield, exposed arm, wreck and checkpoint validation passed.');
