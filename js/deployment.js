'use strict';

// Standard deployment reservations include the
// widest chassis, a level footing, and a tapered approach on both sides.
const deploymentAttempts = 12;
const deploymentShoulder = 10;
const deploymentMargin = Math.ceil(Math.max(...mechSpriteWidths) / 2) + 3 + deploymentShoulder;
const deploymentSpacing = 2 * deploymentMargin + 4;

function supportsRandomDeployment(mode, authored) {
  return (mode === 'campaign' || mode === 'arcade') && !authored;
}

function deploymentSeparation(enemyCount) {
  return Math.ceil(W * (enemyCount === 1 ? .5 : .3));
}

function deploymentFooting(unit,scale=1) {
  const vehicle=typeof groundVehicle==='function'?groundVehicle(unit):null;
  return Math.ceil((vehicle?vehicle.width*vehicle.scale:mechSpriteWidths[unit.t]*scale)/2)+3;
}

function applyDeploymentPads(surface,roster,footing=deploymentFooting,limit=W) {
  const result=surface.slice(), weights=new Float32Array(limit);
  for (const unit of roster) {
    const radius=footing(unit);
    const center = surface[unit.x];
    for (let offset = -radius-deploymentShoulder; offset <= radius+deploymentShoulder; offset++) {
      const weight = clamp((radius+deploymentShoulder-Math.abs(offset))/deploymentShoulder,0,1);
      const x = unit.x+offset;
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
  const targetY = ground(target.x)-(targetVehicle?targetVehicle.height*targetVehicle.scale*.44:mechSpriteHeight*.69);
  const [minimum,maximum] = aimRange(shooter);
  for (let time=24; time<=240; time+=12) {
    const accelerationTicks = time*(time+1)/2;
    const correctedX=target.x-wind*accelerationTicks, correctedY=targetY-gravity*accelerationTicks;
    let dx=correctedX-base.x, dy=correctedY-base.y, barrelLength=base.len+2;
    if(shooterVehicle){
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

function placeStandardDeployment(random = Math.random, attempts = deploymentAttempts) {
  const original = terrain;
  const [player,...enemies] = units;
  const footprints=enemies.map(enemy=>deploymentFooting(enemy));
  const margin=Math.max(deploymentMargin,...footprints.map(size=>size+deploymentShoulder));
  const spacing=Math.max(deploymentSpacing,2*margin+4);
  let first=player.x+deploymentSeparation(enemies.length);
  let offsetsBySeat=enemies.map((_,index)=>index*spacing);
  if(first+offsetsBySeat.at(-1)+margin>=W){
    // Large combined formations reserve each hull's actual footing and approaches.
    offsetsBySeat=[0];
    for(let index=1;index<enemies.length;index++){
      offsetsBySeat.push(offsetsBySeat.at(-1)+footprints[index-1]+footprints[index]+2*deploymentShoulder+4);
    }
    first=Math.min(first,W-1-margin-offsetsBySeat.at(-1));
  }
  const slack=W-1-margin-first-offsetsBySeat.at(-1);
  if(first<player.x+deploymentFooting(player)+footprints[0]+2*deploymentShoulder)
    throw new RangeError('Battlefield cannot fit the combined formation');

  function place(offsets,surface) {
    enemies.forEach((enemy,index)=>{enemy.x=first+offsetsBySeat[index]+offsets[index];});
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

  for(let attempt=0;attempt<attempts;attempt++){
    const offsets=enemies.map(()=>Math.floor(random()*(slack+1))).sort((a,b)=>a-b);
    place(offsets,original);
    if(fairRange()) return 'random';
  }

  // Preserve the terrain when the nearest deterministic formation can engage.
  const compact = enemies.map(()=>0);
  place(compact,original);
  if(fairRange()) return 'compact';

  // Keep the broad terrain shape if trimming its relief opens the firing lanes.
  const datum=original[player.x];
  place(compact,original.map(y=>datum+(y-datum)*.5));
  if(fairRange()) return 'graded';

  // Only an obstructed procedural battle can use the level range.
  place(compact,Array(W).fill(datum));
  return 'level';
}
