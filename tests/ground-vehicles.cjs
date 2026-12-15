'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {join}=require('node:path');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''},Image:class{
  complete=true;
  naturalWidth=100;
  naturalHeight=100;
}});
const run=source=>vm.runInContext(source,context);
for(const name of ['config','collision','combat','force-registry','ground-vehicles','deployment']){
  run(fs.readFileSync(join(__dirname,'../js',name+'.js'),'utf8'));
}

run(`
const W=1100,H=510;
let terrain,units,wind=0,gravity=biomeGravity('Highlands'),hazardVisualTick=0;
let reduced=false;
const windMotionReduced=()=>reduced;
const effects=[];
function pilots(aiCount=1){
  terrain=Array(W).fill(400);
  return Array.from({length:aiCount+1},(_,index)=>({
    t:0,x:index?500+index*110:65,hp:110,max:110,angle:index?135:45,ai:index>0,ammo:[999,2,2,1,2]
  }));
}
for(const id of groundVehicleIds){
  units=pilots();
  assert.ok(setupGroundOpponents('ground-test',1,units,id,()=>{throw Error('DEV selection must be repeatable');}));
  const unit=units[1];
  assert.equal(combatUnitName(unit),phase3Forces.enemyUnit(id).name);
  assert.equal(unit.factionId,'crimson-dominion');
  assert.equal(combatHostile(unit,units[0]),true);
  const start=placeStandardDeployment(()=>.1);
  assert.notEqual(start,'level');
  const launchPose=groundVehicleMuzzle(unit,135,-1);
  const shell=launch(unit,135,50,0,-1);
  assert.deepEqual([shell.x,shell.y],[launchPose.x,launchPose.y]);
  assert.ok(shell.vx<0&&shell.vy<0);
  const mirror=groundVehicleMuzzle(unit,45,1);
  assert.ok(Math.abs(launchPose.x+mirror.x-2*unit.x)<1e-8);
  assert.ok(Math.abs(launchPose.y-mirror.y)<1e-8);
  const body=collisionBodies()[1], y=body.y-body.height*.3;
  const hit=traceProjectile({x:unit.x+80,y,age:6},unit.x-80,y,units[0],collisionBodies());
  assert.equal(hit.unit,unit,'swept shot hits the vehicle hull');
  prepareGroundVehicles(units);
  assert.ok(groundDeploymentPending());
  for(let i=0;i<groundArrivalTicks;i++)tickGroundVehicles();
  assert.equal(groundDeploymentPending(),false);
  unit.hp=0;
  recordGroundVehicleLoss(unit);
  assert.equal(collisionBodies().length,1,'wrecks never block projectiles');
  for(let i=0;i<150;i++)tickGroundVehicles();
  assert.equal(groundDeaths.get(unit).stage,groundVehicles[id].stages.length);
  assert.ok(groundDeaths.get(unit).parts.length<=28);
  prepareGroundVehicles(units,true);
  assert.equal(groundDeploymentPending(),false);
  assert.equal(groundDeaths.get(unit),undefined,'restored wreck does not replay destruction');
}
units=pilots(3);
assert.equal(setupGroundOpponents('arcade',1,units,undefined,()=>0),false);
assert.equal(setupGroundOpponents('campaign',4,units,undefined,()=>0),false);
assert.equal(setupGroundOpponents('arcade',4,units,undefined,()=>.2),true);
assert.equal(units.filter(unit=>unit.vehicleId).length,1);
assert.equal(units.length,4);
assert.equal(combatHostile(units[1],units[2]),false);
assert.ok(['random','compact','graded'].includes(placeStandardDeployment(()=>.2)));
reduced=true;
prepareGroundVehicles(units);
tickGroundVehicles();
assert.equal(groundDeploymentPending(),false);
console.log('Ground vehicle seating, teams, swept collision, mirrored launch, stabilizer timing, bounded destruction and restore passed.');
`);
