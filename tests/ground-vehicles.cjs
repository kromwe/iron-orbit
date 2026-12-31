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
for(const name of ['config','collision','combat','force-registry','combat-balance','ground-vehicles','deployment','terrain']){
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
const recordMechHit=()=>{},playWeaponSound=()=>{},interceptableSupply=()=>null;
const hash=n=>{const value=Math.sin(n*127.1+311.8)*43758.5453;return value-Math.floor(value);};
const fxColors=["#fff"];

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
// Points registered independently against the visible PNG layers. Segment endpoints
// stay near the sampled part so a different part cannot satisfy the assertion.
const vehicleHitSamples={
  scouter:{rear:[-160,-42],turret:[-37,-151],track:[-85,-22],barrel:[70,0]},
  rampart:{rear:[-118,-150],turret:[-42,-199],track:[-108,-24],barrel:[183,0]},
  barrage:{rear:[-172,-46],turret:[-110,-172],track:[-138,-15],barrel:[48,-38]},
  thunderbolt:{rear:[-165,-47],turret:[-56,-149],track:[-90,-24],barrel:[238,-46]}
};
const testShooter=pilots()[0];
function testVehicle(id,facing,position=610){
  const unit={x:position,angle:facing>0?0:180,ai:true};
  units=[testShooter,unit];
  setupGroundOpponents('ground-test',1,units,id,()=>0);
  prepareGroundVehicles(units,true);
  return unit;
}
for(const id of groundVehicleIds){
  for(const facing of [-1,1]){
    terrain=Array(W).fill(390);
    const unit=testVehicle(id,facing);
    const base=vehicleTerrainPose(unit), originalX=unit.x;
    assert.equal(base.y,390);assert.equal(base.slope,0);
    const cut=(from,to,height)=>{
      terrain.fill(height,Math.floor(originalX+from),Math.ceil(originalX+to));
      terrainRevision++;
    };
    const settle=()=>{for(let i=0;i<140;i++)tickGroundVehicles();return vehicleTerrainPose(unit);};
    cut(-9,10,420);
    const bridge=settle();
    assert.equal(bridge.y,390,id+' bridges a narrow gap with two supported sides');
    assert.equal(bridge.x,originalX);
    cut(2,65,420);
    assert.ok(vehicleSupportAt(originalX,base.profile).slope>0,id+' tips toward the excavated side');
    cut(-72,73,455);
    cut(-1,2,390);
    const before=vehicleTerrainPose(unit).y;
    tickGroundVehicles();
    assert.ok(vehicleTerrainPose(unit).y-before<10,'the hull descends gradually');
    const landed=settle();
    assert.ok(landed.y>=452,id+' cannot float above an isolated ridge');
    assert.ok(Math.abs(landed.slope)<.01);
    const muzzle=groundVehicleMuzzle(unit,unit.angle,facing);
    const shot=launch(unit,unit.angle,65,0,facing);
    assert.deepEqual([shot.x,shot.y],[muzzle.x,muzzle.y]);
    assert.ok(ballisticImpactDamage(unit,landed.x,landed.y-groundVehicle(unit).height*groundVehicle(unit).scale*.44,
      50,36,1,false)>0);
    const body=groundVehicleBody(unit);
    assert.equal(body.y,landed.y);
    assert.ok(orbitalBodyIntersects(body,landed.x));
    assert.equal(orbitalBodyIntersects(body,landed.x+orbital.radius+body.width*2),false);
    const hp=unit.hp;
    for(let i=0;i<32;i++)tickGroundVehicles();
    assert.deepEqual([unit.x,vehicleTerrainPose(unit).y,unit.hp],[landed.x,landed.y,hp]);
    unit.hp=0;
    cut(-80,83,484);
    reduced=true;
    tickGroundVehicles();
    assert.ok(vehicleTerrainPose(unit).y>=482,id+' wreck follows later excavation in reduced motion');
    assert.equal(collisionBodies().some(body=>body.unit===unit),false);
    reduced=false;
  }
}
const vehicleRay=(body,a,b,mirror=body.facing,age=6)=>{
  const data=groundVehicle(body.unit);
  const pose=groundVehicleRenderPose(body.unit,data,reduced);
  const rotation=Math.atan(pose.slope);
  const point=([x,y])=>({x:pose.x+data.scale*(mirror*x*Math.cos(rotation)-y*Math.sin(rotation)),
    y:pose.y+data.scale*(mirror*x*Math.sin(rotation)+y*Math.cos(rotation))});
  const from=point(a),to=point(b);
  return traceProjectile({...to,age},from.x,from.y,testShooter,[body]);
};
for(const [id,samples] of Object.entries(vehicleHitSamples)){
  for(const facing of [1,-1]){
    for(const surface of ['flat','slope','crater']){
      terrain=Array.from({length:W},(_,x)=>surface==='flat'?400:surface==='slope'?398+(x-610)*.08:
        390+Math.max(0,54-Math.max(0,Math.abs(x-610)-28)*.35));
      const unit=testVehicle(id,facing);
      const body=groundVehicleBody(unit);
      for(const [layer,[x,y]] of Object.entries(samples)){
        if(layer==='barrel')continue;
        assert.equal(vehicleRay(body,[x-9,y],[x+9,y])?.unit,unit,id+' '+layer+' '+surface+' facing '+facing);
      }
      for(const elevation of [0,36]){
        unit.angle=facing>0?elevation:180-elevation;
        if(elevation)enemyAim={unit,age:26,duration:26,from:facing>0?0:180};
        const [x,y]=samples.barrel;
        const slope=groundVehicleRenderPose(unit,groundVehicle(unit),reduced).slope;
        const pose=vehicleBarrelPose(unit,unit.angle+Math.atan(slope)*180/Math.PI,facing,0);
        const px=pose.x+x*Math.cos(pose.rotation)-y*Math.sin(pose.rotation);
        const py=pose.y+x*Math.sin(pose.rotation)+y*Math.cos(pose.rotation);
        assert.equal(vehicleRay(groundVehicleBody(unit),[px,py-6],[px,py+6])?.unit,unit,
          id+' barrel '+elevation+' degrees '+surface+' facing '+facing);
        enemyAim=null;
      }
      const posed=groundVehicleBody(unit), geometry=posed.projectileGeometry;
      const above=geometry.bounds.minY-2;
      assert.equal(traceProjectile({x:unit.x+80,y:above,age:6},unit.x-80,above,testShooter,[posed]),
        null,id+' clears a near miss above the highest layer');
    }
    // A ridge intercepts a shell heading toward a solid rear plate.
    terrain=Array(W).fill(410);
    const unit=testVehicle(id,facing);
    const [rx,ry]=samples.rear;
    const scale=groundVehicle(unit).scale;
    const distance=unit.x-facing*90;
    terrain.fill(330,distance-2,distance+3);
    const y=ground(unit.x)+ry*scale;
    assert.equal(traceProjectile({x:unit.x+facing*rx*scale,y,age:6},unit.x-facing*110,y,
      testShooter,collisionBodies())?.kind,'terrain',id+' cannot be hit through a ridge on either facing');
  }
}
terrain=Array(W).fill(400);
const rearRampart=testVehicle('rampart',1);
let rearBody=groundVehicleBody(rearRampart);
const from=[-142,-150],to=[-110,-150];
// The rear turret plate is outside the original generic shell polygon.
const {projectileGeometry:ignored,...genericBody}=rearBody;
assert.equal(vehicleRay(genericBody,from,to),null);
assert.equal(vehicleRay(rearBody,from,to)?.unit,rearRampart);
const oldTop=rearBody.projectileGeometry.bounds.minY;
assert.ok(excavateTerrain(rearRampart.x,400,96,0,1,'mortar','Rail Mortar'));
for(let tick=0;tick<120;tick++)tickGroundVehicles();
rearBody=groundVehicleBody(rearRampart);
assert.ok(rearBody.projectileGeometry.bounds.minY>oldTop);
assert.equal(vehicleRay(rearBody,from,to)?.unit,rearRampart);
terrain=Array(W).fill(400);
rearRampart.x+=28;
assert.equal(vehicleRay(groundVehicleBody(rearRampart),from,to)?.unit,rearRampart);
assert.equal(vehicleRay(groundVehicleBody(rearRampart),[from[0]-170,from[1]],[to[0]-170,to[1]]),null,
  'a shot at the old rear position misses after the unit moves');
// Strike just inside and just outside the currently exposed Rampart muzzle.
const data=groundVehicle(rearRampart);
const barrelEnd=data.pivot[0]+data.barrel[0]+data.barrel[2]*.98;
const barrelMiddle=data.pivot[1]+data.barrel[1]+data.barrel[3]*.42;
const glancing=groundVehicleBody(rearRampart);
assert.equal(vehicleRay(glancing,[barrelEnd+12,barrelMiddle],[barrelEnd-5,barrelMiddle])?.unit,rearRampart);
assert.equal(vehicleRay(glancing,[barrelEnd+12,barrelMiddle],[barrelEnd+3,barrelMiddle]),null);
const rail=launch(testShooter,10,60,0,1);
Object.assign(rail,{x:rearRampart.x+from[0]*data.scale,y:glancing.y+from[1]*data.scale,
  vx:(to[0]-from[0])*data.scale,vy:0,age:6});
turn=0;
const beforeHit=rearRampart.hp;
assert.equal(step(rail),false,'a real Rail Mortar step resolves at the newly covered rear plate');
assert.ok(rearRampart.hp<beforeHit,'the swept rear hit deals Rail Mortar damage');
resetDamageLabels();turn=1;
console.log('All four vehicle silhouettes: direct and grazing hits, near misses, mirrored aiming, craters and terrain obstruction passed.');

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
      const eligible=groundVehicleIds.slice(0,mode==='arcade'&&battle===2?3:types);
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

run(`{
  for(const id of groundVehicleIds)for(const facing of [-1,1]){
    terrain=Array.from({length:W},(_,x)=>410+(x-610)*.06+Math.max(0,30-Math.abs(x-610)*7));
    const living=testVehicle(id,facing), wreck={...living,hp:0};
    units.push(wreck);
    const liveBody=groundVehicleBody(living), data=groundVehicle(living);
    const pose=groundVehicleRenderPose(living,data,reduced);
    const {bounds}=liveBody.projectileGeometry;
    assert.ok(ground(living.x)-pose.y>20,'tracks span the shot crater');
    assert.equal(collisionBodies().some(body=>body.unit===wreck),false);
    const contact=traceProjectile({x:pose.x,y:bounds.maxY+10,age:6},
      pose.x,bounds.minY-8,testShooter,collisionBodies());
    assert.equal(contact?.unit,living,id+' over a wreck is hit by the real swept collision');
    assert.equal(ballisticImpactDamage(living,contact.x,contact.y,15,20,1,true),15);
    assert.ok(ballisticImpactDamage(living,pose.x,pose.y-data.height*data.scale*.44,15,20,1,false)>0);
    turn=0;
    const hp=living.hp;
    const rail=launch(testShooter,45,55,0,1);
    Object.assign(rail,{x:pose.x,y:bounds.minY-8,vx:0,vy:bounds.maxY-bounds.minY+18,age:6});
    assert.equal(step(rail),false,'production Rail Mortar resolves its collision against the live vehicle');
    assert.ok(living.hp<hp);
    assert.equal(wreck.hp,0);
    turn=1;
  }
}`);
console.log('All four vehicles stay hittable over wrecks after terrain excavation, with direct and splash damage.');
