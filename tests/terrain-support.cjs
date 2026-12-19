'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
for(const name of ['config','terrain','collision','combat','stalker','quadrupeds','rendering']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8'),context);
}
vm.runInContext(`
const W=1100,H=510;
let terrain=Array(W).fill(390), units=[], combatRound=1, turn=0, biome=agriculturalValley;
let mechVisualTick=0;
const windMotionReduced=()=>false;
const tacticalHUD={top:4,height:46};
const wind=0,gravity=biomeGravity(biome);
for(const [index,id] of [null,null,null,null,null,null,'stalker','jackal','enforcer','juggernaut',
  'hellfire','spectre','scorpion','executor','leviathan'].entries()){
  const unit={x:440,t:index%6,hp:100,ai:!!id,enemyUnitId:id,angle:180};
  const width=id?100:mechSpriteWidths[unit.t];
  units=[{x:820,t:0,hp:100,angle:180},unit];
  for(const angle of [0,180]){
    unit.angle=angle;
    terrain.fill(400);
    assert.equal(supportedMechStep(unit,440,459,width),459,id+' walks on flat terrain');
    for(let x=0;x<W;x++)terrain[x]=370+(x-440)*.55;
    assert.equal(supportedMechStep(unit,440,459,width),459,id+' can traverse a gentle slope');
    terrain.fill(390);terrain.fill(491,462,690);
    assert.ok(supportedMechStep(unit,440,459,width)<459,id+' does not step out over a ledge');
    assert.equal(supportedMechStep(unit,440,421,width),421,id+' can back away from exposed footing');
    terrain.fill(390);terrain.fill(450,450,460);
    assert.ok(supportedMechStep(unit,440,459,width)<459,id+' checks the approach under the whole stance');
    terrain.fill(390);terrain.fill(468,350,530);
    assert.equal(groundedMechSupport(unit),468,id+' settles in a crater after its support is excavated');
  }
}
const spectre={enemyUnitId:'spectre',x:440,t:0,hp:10,angle:0,quadLost:0};
terrain.fill(470);terrain[386]=390;terrain[387]=390;
assert.equal(groundedMechSupport(spectre),470,'one narrow edge cannot suspend the chassis');
terrain[398]=390;
assert.equal(groundedMechSupport(spectre),390,'two feet can support the chassis');
spectre.quadLost=2;
assert.equal(groundedMechSupport(spectre),470,'missing feet do not hold a mech above terrain');

for(const id of ['spectre','scorpion']){
  const quad={enemyUnitId:id,x:500,t:quadModels[id].seat,hp:60,angle:180,quadLost:0};
  units=[quad];terrain.fill(390);
  tickQuadrupedSupport();
  assert.equal(quadCollisionBody(quad).y,390);
  for(let x=410;x<=590;x++)terrain[x]=472;
  tickQuadrupedSupport();
  assert.ok(quadCollisionBody(quad).y>390&&quadCollisionBody(quad).y<472,'Loss of terrain support begins a descent');
  for(let tick=0;tick<80;tick++)tickQuadrupedSupport();
  assert.equal(quadCollisionBody(quad).y,472);
  assert.equal(mechBaseY(quad),472);
  quad.quadLost=15;
  for(let tick=0;tick<80;tick++)tickQuadrupedSupport();
  assert.equal(mechBaseY(quad),502,'A chassis without legs settles onto its belly');
}
terrain.fill(470);
const player={x:400,t:0,hp:110,angle:30};
assert.equal(mechBaseY(player),470);
player.vanguardJump={airborne:true,height:55};
assert.equal(mechBaseY(player),415,'Vanguard keeps its separate jump altitude');
terrain.fill(400);
assert.ok(excavateTerrain(470,400,32,0,1,'mortar','Rail Mortar'));
assert.ok(terrainVegetationLoss(terrain).some(([start,end])=>start<470&&end>470));
const losses=terrainVegetationLoss(terrain), reloaded=terrain.slice();
restoreTerrainVegetation(reloaded,losses);
assert.deepEqual(terrainVegetationLoss(reloaded),losses);
assert.equal(validTerrainVegetation([[40,5]]),false);
terrain.fill(400);
const labelOwner={x:630};
tacticalLabelBounds.length=0;
const original=tacticalLabelPosition(630,240,125,36,true,labelOwner);
for(let i=0;i<12;i++){
  mechVisualTick++;
  tacticalLabelBounds.length=0;
  tacticalAircraftClearance={parked:{x:original.x,y:original.y,width:125,height:36},moving:[]};
  const next=tacticalLabelPosition(630,240,125,36,true,labelOwner);
  assert.ok(Math.abs(original.x-next.x)<=.01&&Math.abs(original.y-next.y)<=.01);
  assert.ok(next.opacity<.25);
}
console.log('Mech sole support, full walking paths, jump separation, persistent vegetation and window anchoring passed.');
`,context);
