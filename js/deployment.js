'use strict';

// Standard battles have at most four enemies. These reservations include the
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

function applyDeploymentPads(surface, roster) {
  const result = surface.slice();
  for (const unit of roster) {
    const radius = Math.ceil(mechSpriteWidths[unit.t] / 2) + 3;
    const center = surface[unit.x];
    for (let offset = -radius-deploymentShoulder; offset <= radius+deploymentShoulder; offset++) {
      const weight = clamp((radius+deploymentShoulder-Math.abs(offset))/deploymentShoulder,0,1);
      const x = unit.x+offset;
      result[x] = surface[x]+(center-surface[x])*weight;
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
  const targetY = ground(target.x)-mechSpriteHeight*.69;
  const [minimum,maximum] = aimRange(shooter);
  for (let time=24; time<=240; time+=12) {
    const accelerationTicks = time*(time+1)/2;
    const dx = target.x-base.x-wind*accelerationTicks;
    const dy = targetY-base.y-gravity*accelerationTicks;
    if (dy>0 || dx*facing<=0) continue;
    const angle = Math.atan2(-dy,dx)*180/Math.PI;
    const power = (Math.hypot(dx,dy)-base.len-2)/(time*projectileTuning.speedPerPower);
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

function placeStandardDeployment(random = Math.random, attempts = deploymentAttempts) {
  const original = terrain;
  const [player,...enemies] = units;
  const first = player.x + deploymentSeparation(enemies.length);
  const slack = W-1-deploymentMargin-first-(enemies.length-1)*deploymentSpacing;
  if (slack<0) throw new RangeError('Battlefield cannot fit the approved deployment separation and chassis clearances');

  function place(offsets, surface) {
    enemies.forEach((enemy,index)=>{enemy.x=first+index*deploymentSpacing+offsets[index];});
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
