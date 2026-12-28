'use strict';

// Standard deployment reservations include the
// widest chassis, a level footing, and a tapered approach on both sides.
const deploymentAttempts = 12;
const deploymentShoulder = 10;

function supportsRandomDeployment(mode, authored) {
  return (mode === 'campaign' || mode === 'arcade') && !authored;
}

function deploymentFooting(unit,scale=1) {
  if(unit.structureType&&typeof missionStructureWidth==='function')return Math.ceil(missionStructureWidth(unit)/2)+3;
  if(unit.objectiveObject&&typeof missionObjectDefinition==='function')
    return Math.ceil(missionObjectDefinition(unit.objectiveObject).worldWidth/2)+3;
  const vehicle=typeof groundVehicle==='function'?groundVehicle(unit):null;
  if(typeof isJackal==='function'&&isJackal(unit))return jackalWidth/2+3;
  if(typeof isStalker==='function'&&isStalker(unit))return stalkerWidth/2+3;
  const model=(typeof heavyMech==='function'&&heavyMech(unit))||
    (typeof quadMech==='function'&&quadMech(unit));
  if(model)return Math.ceil(model.width/2)+3;
  if(typeof isEnforcer==='function'&&isEnforcer(unit))return Math.ceil(enforcerWidth/2)+3;
  return Math.ceil((vehicle?vehicle.width*vehicle.scale:mechSpriteWidths[unit.t]*scale)/2)+3;
}

function applyDeploymentPads(surface,roster,footing=deploymentFooting,limit=W) {
  const result=surface.slice(), weights=new Float32Array(limit);
  for (const unit of roster) {
    const radius=Math.ceil(footing(unit));
    const origin=clamp(Math.round(unit.x),0,limit-1);
    const center=surface[origin];
    for (let offset = -radius-deploymentShoulder; offset <= radius+deploymentShoulder; offset++) {
      const weight = clamp((radius+deploymentShoulder-Math.abs(offset))/deploymentShoulder,0,1);
      const x = origin+offset;
      if(x<0||x>=limit||weight<=weights[x])continue;
      weights[x]=weight;
      result[x]=surface[x]+(center-surface[x])*weight;
    }
  }
  return result;
}

// Probe a bounded set of flight times by working backwards from the target's
// torso. Validate the solutions with the live launch, step and swept collision.
// This check only accepts/rejects layouts. It supplies no aim data to either side.
function deploymentCanEngage(shooter, target, bodies, terrainTop) {
  const facing = target.x > shooter.x ? 1 : -1;
  const base = mount(shooter,facing===1?0:180,facing);
  const shooterVehicle=typeof groundVehicle==='function'?groundVehicle(shooter):null;
  const targetVehicle=typeof groundVehicle==='function'?groundVehicle(target):null;
  const object=target.objectiveObject&&typeof missionObjectPose==='function'?missionObjectPose(target):null;
  const targetY=object?object.y-object.height*.55:
    ground(target.x)-(targetVehicle?targetVehicle.height*targetVehicle.scale*.44:mechSpriteHeight*.69);
  const [minimum,maximum] = aimRange(shooter);
  for (let time=24; time<=240; time+=12) {
    const accelerationTicks = time*(time+1)/2;
    const correctedX=target.x-wind*accelerationTicks, correctedY=targetY-gravity*accelerationTicks;
    let dx=correctedX-base.x, dy=correctedY-base.y, barrelLength=base.len+2;
    if(shooterVehicle||shooter.enemyUnitId){
      // Vehicle muzzle offsets rotate with the barrel. Refine the bearing against the actual tip.
      barrelLength=0;
      for(let iteration=0;iteration<6;iteration++){
        const probe=clamp(Math.atan2(-dy,dx)*180/Math.PI,minimum,maximum);
        const tip=muzzleVector(shooter,probe,facing);
        dx=correctedX-tip.x;dy=correctedY-tip.y;
      }
    }
    if (dy>0 || dx*facing<=0) continue;
    const angle = Math.atan2(-dy,dx)*180/Math.PI;
    const power = (Math.hypot(dx,dy)-barrelLength)/(time*projectileTuning.speedPerPower);
    if (angle<minimum || angle>maximum || power<minimumFiringPower || power>100) continue;
    const shot = launch(shooter,angle,power,0,facing);
    for (let tick=0; tick<=time && !projectileExpired(shot); tick++) {
      const {x,y}=shot;
      advanceProjectile(shot);
      const hit=traceProjectile(shot,x,y,shooter,bodies,terrainTop);
      if (hit?.unit===target) return true;
      if (hit) break;
    }
  }
  return false;
}

function placeFortressEscorts(player, escorts, platformStart) {
  const gap=3;
  const left=escorts.slice(2), right=escorts.slice(0,2);
  const footprint=group=>group.reduce((width,unit)=>width+2*deploymentFooting(unit)+gap,0);
  const half=deploymentFooting(player,fortressMechScale);
  player.x=clamp(player.x,half+footprint(left)+1,platformStart-half-footprint(right)-2);
  for(const [group,direction] of [[left,-1],[right,1]]){
    let edge=player.x+direction*half;
    for(const unit of group){
      const radius=deploymentFooting(unit);
      unit.x=edge+direction*(gap+radius);
      unit.angle=direction<0?45:135;
      edge=unit.x+direction*radius;
    }
  }
  terrain=applyDeploymentPads(terrain,[player,...escorts],unit=>
    deploymentFooting(unit,unit===player?fortressMechScale:1),platformStart);
}

function mixedDeploymentOrder(enemies,random) {
  const mechs=enemies.filter(unit=>!unit.vehicleId);
  const vehicles=enemies.filter(unit=>unit.vehicleId);
  if(!mechs.length||!vehicles.length)return enemies;
  const gaps=Array.from({length:Math.max(1,mechs.length-1)},()=>[]);
  const choices=gaps.slice();
  // Shuffle both the interior gaps and the vehicles, then spread vehicles evenly.
  for(const list of [choices,vehicles]){
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
  }
  vehicles.forEach((unit,index)=>choices[index%choices.length].push(unit));
  if(mechs.length===1)return [...vehicles,mechs[0]];
  return mechs.flatMap((unit,index)=>[unit,...(gaps[index]??[])]);
}

function deploymentPositions(player,order,random,compact=false,profile=artilleryDeploymentProfiles.standard,end=W) {
  if(!order.length)return [];
  const footprints=order.map(unit=>Math.ceil(deploymentFooting(unit)));
  const maxLast=end-1-footprints.at(-1)-deploymentShoulder;
  const intendedFirst=Math.round(player.x+W*profile.range[0]);
  const minimumFirst=Math.max(Math.round(player.x+W*profile.minimum),
    player.x+Math.ceil(deploymentFooting(player))+footprints[0]+2*deploymentShoulder);
  const breadth=2*footprints.reduce((sum,radius)=>sum+radius,0)-footprints[0]-footprints.at(-1);
  const gap=clamp(Math.floor((maxLast-minimumFirst-breadth)/Math.max(1,order.length-1)),6,2*deploymentShoulder+4);
  const offsets=[0];
  for(let index=1;index<order.length;index++)
    offsets.push(offsets.at(-1)+footprints[index-1]+footprints[index]+gap);
  const first=Math.min(maxLast-offsets.at(-1),Math.max(minimumFirst,intendedFirst));
  if(first<player.x+Math.ceil(deploymentFooting(player))+footprints[0]+4)
    throw new RangeError('Battlefield cannot fit the combined formation');
  const intendedLast=Math.round(player.x+W*profile.range[1]);
  const slack=Math.max(0,Math.min(maxLast,intendedLast)-first-offsets.at(-1));
  return offsets.map((offset,index)=>first+offset+(compact?0:
    Math.floor(slack*(index+random())/order.length)));
}

function vehicleFootingScore(surface,order,positions) {
  let grade=0;
  for(const [index,unit] of order.entries()){
    if(!unit.vehicleId)continue;
    const x=positions[index], radius=deploymentFooting(unit);
    const left=surface[x-radius], right=surface[x+radius];
    grade+=Math.abs(left-right)+Math.abs(left+right-2*surface[x]);
    // Favor a level approach from the rear of each individual seat.
    const end=index===order.length-1?W-1:positions[index+1]-deploymentFooting(order[index+1])-2;
    const approach=Math.min(64,end-x-radius);
    grade+=Math.abs(surface[x+radius+Math.max(0,approach)]-right)*.5;
  }
  return grade;
}

function placeStandardDeployment(random=Math.random,attempts=deploymentAttempts,profile=artilleryDeploymentProfiles.standard) {
  const original=terrain;
  const [player,...enemies]=units;
  player.x=Math.round(W*profile.player);
  const mixed=enemies.some(unit=>unit.vehicleId)&&enemies.some(unit=>!unit.vehicleId);
  function place(order,positions,surface) {
    order.forEach((enemy,index)=>{enemy.x=positions[index];});
    terrain=applyDeploymentPads(surface,units);
  }

  function fairRange() {
    for(const unit of units){
      for(const angle of [unit.angle,...aimRange(unit)]){
        const muzzle=muzzleVector(unit,angle,aimFacing(unit,angle));
        if(muzzle.x<0 || muzzle.x>=W || muzzle.y>=ground(muzzle.x))return false;
      }
    }
    const bodies=collisionBodies(), terrainTop=Math.min(...terrain);
    return enemies.every(enemy=>deploymentCanEngage(player,enemy,bodies,terrainTop) &&
      deploymentCanEngage(enemy,player,bodies,terrainTop));
  }

  let fallbackOrder=enemies;
  if(mixed){
    const choices=Array.from({length:Math.max(1,attempts)},()=>{
      const order=mixedDeploymentOrder(enemies,random);
      const positions=deploymentPositions(player,order,random,false,profile);
      return {order,positions,score:vehicleFootingScore(original,order,positions)};
    }).sort((a,b)=>a.score-b.score);
    fallbackOrder=choices[0].order;
    for(const {order,positions} of choices.slice(0,attempts)){
      place(order,positions,original);
      if(fairRange())return 'random';
    }
  }else{
    for(let attempt=0;attempt<attempts;attempt++){
      place(enemies,deploymentPositions(player,enemies,random,false,profile),original);
      if(fairRange())return 'random';
    }
  }

  // Preserve the least obstructed procedural layout before grading the terrain.
  const compact=deploymentPositions(player,fallbackOrder,random,true,profile);
  place(fallbackOrder,compact,original);
  if(fairRange())return 'compact';

  const datum=original[player.x];
  place(fallbackOrder,compact,original.map(y=>datum+(y-datum)*.5));
  if(fairRange())return 'graded';

  place(fallbackOrder,compact,Array(W).fill(datum));
  return 'level';
}
