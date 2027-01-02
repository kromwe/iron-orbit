'use strict';

// Serialized into the simulator's private game scope. No game files import this.
// Only track projectiles actually launched, never the AI's search probes.
function installTrace(correction) {
  const events=[], tracked=new WeakMap();
  const aim=aimFortressAttack, launchAttack=launchFortressAttack;
  const trace=traceProjectile, advance=step, adjust=shieldAdjustedDamage;
  let plan, current;
  aimFortressAttack=(defense,attack)=>{
    plan=attack;
    return aim(defense,attack);
  };
  launchFortressAttack=()=>{
    const {part}=fortressAiming;
    const weapon=!part.donor?'installation':part===fortressCommandWeapons.gun?'gun':'missile';
    const member=part.type && !(missionState.modules.nodes[part.id].mounts&1)?1:0;
    const bodies=collisionBodies();
    function forecast(angle,output){
      const shot=fortressLaunch(part,angle,output,member);
      while(!projectileExpired(shot)){
        const x=shot.x,y=shot.y;
        advanceProjectile(shot);
        const hit=trace(shot,x,y,units[1],bodies);
        if(hit)return hit.unit===units[0]?'direct':hit.kind;
      }
      return 'expired';
    }
    // Optional experiment. Halve only excessive deviations toward the original
    // solution, leaving close misses, ammunition and damage rules untouched.
    const {target,power}=fortressAiming;
    const planned=forecast(plan.angle,plan.power);
    const fired=forecast(target,power);
    if(correction?.perfect){
      fortressAiming.target=plan.angle;
      fortressAiming.power=plan.power;
    }else if(correction && planned==='direct' && fired!=='direct'){
      const state={unit:units[1],bodies,terrainTop:Math.min(...terrain),
        launch:(angle,output)=>fortressLaunch(part,angle,output,member)};
      [state.min,state.max]=fortressFiringRange(part);
      for(let i=0;i<correction.steps;i++){
        const hit=predictAIContact(state,fortressAiming.target,fortressAiming.power);
        if(hit.unit===units[0]||hit.kind==='terrain'&&Math.abs(hit.x-units[0].x)<=correction.margin)break;
        fortressAiming.target=(fortressAiming.target+plan.angle)/2;
        fortressAiming.power=(fortressAiming.power+plan.power)/2;
      }
    }
    const salvo={round:combatRound,weapon,id:part.id,angle:plan.angle,power:plan.power,
      firedAngle:fortressAiming.target,firedPower:fortressAiming.power,planned,
      fired:correction?forecast(fortressAiming.target,fortressAiming.power):fired,projectiles:[]};
    const result=launchAttack();
    for(const shot of shots){
      const entry={contact:'pending',raw:0,blocked:0,hp:0};
      tracked.set(shot,entry);
      salvo.projectiles.push(entry);
    }
    events.push(salvo);
    return result;
  };
  traceProjectile=(shot,...args)=>{
    const hit=trace(shot,...args);
    const entry=tracked.get(shot);
    if(entry&&hit){
      entry.contact=hit.unit===units[0]?'direct':hit.kind;
      entry.dx=Math.round(hit.x-units[0].x);
      if(hit.structure)entry.obstacle=hit.structure.type??hit.structure.id;
    }
    return hit;
  };
  step=shot=>{
    current=tracked.get(shot);
    try{
      const live=advance(shot);
      if(current&&!live&&current.contact==='pending')current.contact='expired';
      return live;
    }finally{current=null;}
  };
  shieldAdjustedDamage=(unit,damage,...args)=>{
    const actual=adjust(unit,damage,...args);
    if(current&&unit===units[0]){
      current.raw+=damage;
      current.blocked+=damage-actual;
      current.hp+=Math.min(unit.hp,actual);
    }
    return actual;
  };
  return events;
}
module.exports=installTrace;
