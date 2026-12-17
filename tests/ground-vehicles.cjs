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
for(const name of ['config','collision','combat','force-registry','ground-vehicles','deployment','terrain']){
  run(fs.readFileSync(join(__dirname,'../js',name+'.js'),'utf8'));
}

run(`
const W=1100,H=510;
let terrain,units,wind=0,gravity=biomeGravity('Highlands');
let reduced=false;
const windMotionReduced=()=>reduced;
const effects=[],particles=[];
let damageLabels=[];
let turn=1,notice,enemyAim=null;
const recordMechHit=()=>{},playWeaponSound=()=>{};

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
  const [oldScale,armour,damage] = {
    scouter:[.27,10,3.2],rampart:[.25,25,6],barrage:[.24,15,8],thunderbolt:[.25,20,10]
  }[id];
  const data = groundVehicle(unit);
  assert.equal(data.scale,oldScale*.625);
  assert.equal(unit.hp,armour);
  assert.equal(groundVehicleArmour(data,'standard'),armour*3);
  assert.equal(arsenal(unit).length,1);
  assert.equal(gun(unit,0)[1],damage);
  assert.equal(gun(unit,0)[2],(id==='barrage'?24:48)*.3125,'blast damage footprint does not scale with art');
  assert.equal(weaponAvailable(unit,1),false);
  unit.orbitalCharge=100;
  assert.equal(orbitalReady(unit),false);
  const oldSave={...unit,max:120,hp:60,ammo:[999,2,2,2,2],failedSystems:['power']};
  assert.equal(restoreGroundVehicle(oldSave,'development'),true);
  assert.equal(oldSave.hp,armour/2);
  assert.deepEqual(oldSave.ammo,[999]);
  assert.equal(oldSave.failedSystems,undefined);
  assert.equal(oldSave.orbitalCharge,undefined);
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
  const oldHullY=body.y-body.height*2;
  assert.equal(traceProjectile({x:unit.x+80,y:oldHullY,age:6},unit.x-80,oldHullY,units[0],collisionBodies()),null,
    'flight through old vehicle silhouette misses');
  if (id==='barrage') {
    const fractions=Array.from({length:12},(_,i)=>barrageRocketDamage(damage,i));
    assert.equal(roundVehicleDamage(fractions.reduce((sum,part)=>sum+part,0)),8);
    assert.ok(fractions.every(part=>part>0));
    for(let i=0;i<12;i++){
      const rocket=launch(unit,140,50,0,-1,i,135);
      const tube=groundVehicleMuzzle(unit,135,-1,i);
      assert.deepEqual([rocket.x,rocket.y],[tube.x,tube.y],'spread does not move the active launch tube');
    }
  }
  const pilot=units[0];
  const before=pilot.hp;
  const count=id==='barrage'?12:1;
  for(let i=0;i<count;i++){
    const shot={x:pilot.x,y:ground(pilot.x)-30,w:gun(unit,0)[4],slot:0};
    shotVisuals.set(shot,{member:i});
    impact(shot,pilot);
  }
  assert.equal(roundVehicleDamage(before-pilot.hp),damage);
  assert.equal(damageLabels.length,1);
  const snapshots=new Set(damageLabels);
  assert.equal(damageLabelTracks.get(pilot).pending.length,count-1);
  for(let tick=0;tick<count*102;tick++){
    tickDamageLabels();
    for(const label of damageLabels)snapshots.add(label);
    if(damageLabels.length>1)assert.ok(damageLabels.at(-1).y-damageLabels[0].y>=damageLabelGap-.001);
  }
  assert.equal(snapshots.size,count);
  assert.ok([...snapshots].every(label=>label.hit>0));
  resetDamageLabels();
  prepareGroundVehicles(units);
  assert.ok(groundDeploymentPending());
  for(let i=0;i<groundArrivalEnd;i++)tickGroundVehicles();
  assert.equal(groundDeploymentPending(),false);
  const initial=groundVehicleGunAngle(unit,false);
  unit.angle=138;
  enemyAim={unit,age:groundVehicleAimTicks/2,duration:groundVehicleAimTicks,from:initial};
  assert.equal(initial,180);
  assert.equal(groundVehicleGunAngle(unit,false),159);
  enemyAim=null;
  groundGunFired(unit);
  assert.equal(groundVehicleGunAngle(unit,false),138);
  if(id==='barrage'){
    for(let tick=0;tick<200;tick++)tickGroundVehicles();
    assert.equal(groundVehicleGunAngle(unit,false),138,'hold both banks across the missile salvo');
    finishGroundGunSalvo(unit);
  } else for(let tick=0;tick<groundVehicleRecoilTicks;tick++)tickGroundVehicles();
  for(let tick=0;tick<groundVehicleReturnTicks/2;tick++)tickGroundVehicles();
  assert.equal(groundVehicleGunAngle(unit,false),159);
  for(let tick=0;tick<groundVehicleReturnTicks;tick++)tickGroundVehicles();
  assert.equal(groundVehicleGunAngle(unit,false),180);
  assert.equal(unit.angle,138,'visual return leaves the ballistic aim alone');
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
battleProfile='standard';
for(const mode of ['campaign','arcade']){
  for(const [battle,minimum,maximum,types] of [[1,1,2,2],[2,1,2,2],[3,1,3,3],[5,1,3,3],
    [6,2,3,4],[7,2,3,4],[8,2,4,4],[12,2,4,4]]){
    for(const random of [0,.999]){
      units=pilots(4);
      const original=units.slice();
      const count=random?maximum:minimum;
      assert.ok(setupGroundOpponents(mode,battle,units,undefined,()=>random));
      assert.equal(units.length,5+count);
      for(const [seat,pilot] of original.entries()){
        assert.equal(units[seat],pilot);
        assert.equal(pilot.vehicleId,undefined);
      }
      const support=units.slice(5);
      const eligible=groundVehicleIds.slice(0,types);
      assert.deepEqual(support.map(unit=>unit.vehicleId),random?eligible.reverse().slice(0,count):Array(count).fill('scouter'));
      assert.ok(support.every(unit=>unit.hp===groundVehicleArmour(groundVehicle(unit),'standard')));
      assert.equal(combatHostile(units[1],units.at(-1)),false);
      placeStandardDeployment(()=>.2,1);
      const ordered=units.toSorted((a,b)=>a.x-b.x);
      for(let seat=1;seat<ordered.length;seat++){
        const [left,right]=ordered.slice(seat-1,seat+1);
        assert.ok(right.x-left.x>=deploymentFooting(left)+deploymentFooting(right));
      }
      assert.ok(collisionBodies().every(body=>body.x>=0&&body.x<W));
    }
  }
}
const earlyPool=['scouter','rampart'];
const already=new Set(['scouter']);
let repeated=0;
for(let trial=0;trial<100;trial++){
  const rolls=[trial/100,.7];
  if(selectGroundVehicle(earlyPool,already,()=>rolls.shift())==='scouter')repeated++;
}
assert.equal(repeated,10);
assert.equal(selectGroundVehicle(earlyPool,new Set(earlyPool),()=>.9),'rampart');

const scoringVehicle={vehicleId:'rampart'};
const footingProfile=Array.from({length:W},(_,x)=>x<400?400:400+(x-400)*.24);
assert.ok(vehicleFootingScore(footingProfile,[scoringVehicle],[250])<
  vehicleFootingScore(footingProfile,[scoringVehicle],[650]),'the formation search prefers level ground and approaches');

const layouts=new Set();
for(let sample=1;sample<=8;sample++){
  let seed=sample*193;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
  units=pilots(4);
  const p=random()*6,q=random()*6;
  terrain=Array.from({length:W},(_,x)=>clamp(340+57*Math.sin(x/115+p)+35*Math.sin(x/52+q),205,445));
  let roll=0;
  setupGroundOpponents(sample%2?'campaign':'arcade',8,units,undefined,()=>roll++===0 ? .999 : random());
  const roster=units.slice();
  const result=placeStandardDeployment(random);
  assert.deepEqual(units,roster,'spatial order does not change combat seats');
  const enemySeats=units.slice(1).toSorted((a,b)=>a.x-b.x);
  assert.equal(enemySeats.length,8);
  assert.ok(!enemySeats[0].vehicleId&&!enemySeats.at(-1).vehicleId);
  layouts.add(enemySeats.map(unit=>unit.vehicleId?'vehicle':'mech').join(','));
  const bodies=collisionBodies(), top=Math.min(...terrain), player=units[0];
  for(const [index,unit] of enemySeats.entries()){
    assert.ok(unit.x-player.x>deploymentFooting(unit)+deploymentFooting(player));
    assert.ok(deploymentCanEngage(unit,player,bodies,top),'incoming firing lane '+result+' seed '+sample);
    assert.ok(deploymentCanEngage(player,unit,bodies,top),'outgoing firing lane '+result+' seed '+sample);
    if(!unit.vehicleId)continue;
    const next=enemySeats[index+1];
    const origin=groundVehicleArrivalOrigin(unit,units);
    assert.ok(origin>=unit.x&&origin+deploymentFooting(unit)<=next.x-deploymentFooting(next));
    assert.equal(terrain[unit.x-deploymentFooting(unit)],terrain[unit.x+deploymentFooting(unit)]);
  }
}
assert.ok(layouts.size>=2,'seeded layouts vary their interior vehicle gaps');
const fortressMechScale=.70;
units=pilots(1);
units[0].x=175;
for(const mode of ['campaign','arcade','fortress','fortress-test']){
  const defense=units[1];
  assert.equal(setupGroundOpponents(mode,8,units,undefined,()=>{throw Error('Unexpected support roll');},true),false);
  assert.equal(units.length,2);
  assert.equal(units[1],defense);
}
// Existing escort checkpoints still use the original placement and wreck paths.
for(const id of groundVehicleIds)units.push(configureGroundOpponent({ai:true,angle:135,power:65,credits:100},id));
placeFortressEscorts(units[0],units.slice(2),404);
const sorted=[units[0],...units.slice(2)].sort((a,b)=>a.x-b.x);
for(let i=1;i<sorted.length;i++){
  const [a,b]=sorted.slice(i-1,i+1);
  const footing=unit=>deploymentFooting(unit,unit===units[0]?fortressMechScale:1);
  assert.ok(b.x-a.x>=footing(a)+footing(b));
  assert.ok(b.x+footing(b)<404);
}
const arrivals=units.slice(2);
const destinations=arrivals.map(unit=>unit.x);
const arrivalRolls=[1,0,.5,.75];
let arrivalDraws=0;
prepareGroundVehicles(units,false,()=>arrivalRolls[arrivalDraws++]);
const arrivalsByUnit=arrivals.map(unit=>groundArrivals.get(unit));
assert.equal(arrivalDraws,4);
assert.equal(arrivalsByUnit[0].travel,groundArrivalTravel);
assert.equal(arrivalsByUnit[1].travel,groundArrivalTravel/.75);
assert.equal(groundArrivalEnd,218);
const settledPositions=arrivals.map(unit=>unit.x);
while(groundArrival<groundArrivalTravel+groundStabilizerTicks)tickGroundVehicles();
assert.ok(groundDeploymentPending(),'the slower vehicles hold the briefing open');
while(groundDeploymentPending())tickGroundVehicles();
assert.equal(arrivalDraws,4,'movement ticks do not reroll speeds');
assert.deepEqual(arrivals.map(unit=>unit.x),destinations);
assert.deepEqual(arrivals.map(unit=>unit.x),settledPositions);
prepareGroundVehicles(units,true,()=>{throw Error('saved deployments must not resample');});
assert.equal(groundDeploymentPending(),false);
reduced=true;
prepareGroundVehicles(units);
tickGroundVehicles();
assert.equal(groundDeploymentPending(),false);
console.log('Ground vehicle scale, swept collision, muzzle alignment, applied damage, stabilizer timing, destruction and restore passed.');
`);
