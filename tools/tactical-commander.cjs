'use strict';

// Injected into the game scope by simulate-combat. All decisions use current
// observations, never the seed, upcoming rolls or future mission outcomes.
module.exports=function tacticalCommander(item){
  const stats={jumps:0,hovers:0,requests:0,resupplied:0,orbitalKits:0,reserves:[],shotsByWeapon:{}};
  const siege=item.group==='fortress';
  const area=item.group==='convoy'||item.group==='protection';
  const best=(options,score)=>options.map(value=>({value,score:score(value)}))
    .sort((a,b)=>b.score-a.score)[0]?.value;
  function readiness(t){
    const carry=campaignChassisCarry(campaign,t);
    const weapons=arsenal({t});
    const stock=weapons.slice(1).filter((_,i)=>carry.ammo[i+1]>0);
    const fit=Math.max(0,...stock.map(([,damage,radius])=>area?radius:damage));
    const gear=carry.equipment;
    const health=carry.hp/chassisMaxHealth(t,'standard');
    const mobility=tacticalJumpProfile({t});
    // Keep the largest reserves for sieges. Outside them, reward mobility
    // and intact armour instead of always preferring the largest hull.
    return health*100+carry.hp*(siege ? .45 : .1)+fit*(siege||area?1.6:.55)+stock.length*10+
      (gear.shield||carry.energyShield?40:0)+gear.armour*15+gear.systems*5+
      (!siege&&mobility?45+mobility.lift*.1:0);
  }
  const choose=options=>best(options,readiness);
  function priority(body,assets){
    if(body.structure){
      const part=body.structure;
      if(part.id==='command')return 1000;
      return (part.attack?200:100)-fortressHP(part.id)*.15;
    }
    const enemy=body.unit;
    if(enemy.objectiveCommander||enemy.objectiveAsset==='convoy')return 500;
    const distance=Math.min(W,...assets.map(a=>Math.abs(a.x-body.x)));
    // Vehicle and Viper shots do not consume player shield hits. Keep
    // convoy objectives and nearby threats to protected assets urgent.
    const light=enemy.vehicleId||enemy.aircraftId==='viper';
    const discount=light?(assets.length?20:100):0;
    return 100+100*(1-distance/W)-Math.min(80,enemy.hp*.24)-discount;
  }
  function move(u,target){
    if(!vanguardJumpAvailable(u))return false;
    const floor=groundedMechSupport(u);
    // Seek higher ground and room to fire. Hover to escape a deep depression.
    const space=x=>Math.min(W*.32,Math.abs(x-target.x));
    const score=p=>floor-p.y+(space(p.x)-space(u.x))*.45+(p.hover??0)*.35;
    const options=tacticalJumpChoices(u).filter(p=>p.path||floor-target.y>55);
    const pick=best(options,score);
    if(!pick||score(pick)<24||!startVanguardJump(u,pick))return false;
    stats[pick.path?'jumps':'hovers']++;
    return true;
  }
  function plan(u,goals,bodies){
    const assets=bodies.filter(b=>b.unit?.objectiveAsset==='protected');
    const target=best(goals,b=>priority(b,assets));
    const hp=target.structure?fortressHP(target.structure.id):target.unit.hp;
    const near=(b,r)=>Math.hypot(b.x-target.x,b.y-target.y)<r;
    const slots=arsenal(u).map((_,i)=>i).filter(i=>weaponAvailable(u,i));
    const slot=best(slots,i=>{
      const [,damage,radius]=gun(u,i);
      const cluster=goals.some(b=>b!==target&&near(b,radius+35));
      const spread=weaponProjectileCount(gun(u,i)[4])>1;
      const risk=assets.some(b=>near(b,radius+60))||near({x:u.x,y:mechBaseY(u)},radius+35);
      return Math.min(hp,damage*(spread&&cluster?2:1))+
        (risk?-radius:cluster?radius*.7:radius*.12)-(i?7:0);
    });
    return {target,slot,orbital:!assets.some(b=>near(b,150))&&(hp>40||goals.length>1||u.hp<u.max*.5)};
  }
  return {stats,choose,plan,move,
    robustAim(state,target,options,error){
      // Check tolerance to small input errors. Never sample the actual aim RNG.
      const delta=Math.max(1,Math.round(error*.65));
      const top=options.sort((a,b)=>a.score-b.score).slice(0,3);
      return best(top,({angle,power,score})=>{
        let cost=score;
        for(const [da,dp] of [[delta,0],[-delta,0],[0,delta],[0,-delta]]){
          const hit=predictAIContact(state,clamp(angle+da,state.min,state.max),
            clamp(power+dp,minimumFiringPower,maxFiringPower(state.unit)));
          const miss=Math.hypot(hit.x-target.x,hit.y-target.y+(target.height??72)*.5);
          cost+=Math.min(150,miss)+this.penalty(hit,target);
        }
        return -cost;
      });
    },
    penalty(hit,target){
      if(hit.unit&&!combatHostile(units[0],hit.unit))return 2*W;
      if((hit.unit&&hit.unit===target.unit)||(hit.structure&&hit.structure===target.structure))return -100;
      if(hit.unit||hit.structure)return -30;
      return 0;
    },
    reserve(state){
      state.selected=choose(state.available);
      stats.reserves.push(state.selected);
    },
    service(u){
      if(emergencyResupplyEligible()&&authorizeEmergencyResupply())stats.requests++;
      if(u.orbitalCharge>=75&&equipmentUsable(u,'orbital')&&activateEquipment(u,'orbital')){
        stats.orbitalKits++;
        return true;
      }
      return false;
    },
    repair(options){
      return best(options,t=>campaignRecoveryInvestment(campaign,t)-campaignRecoveryCost(t));
    },
    upgrade(u,slots){return best(slots,i=>gun(u,i)[area?2:1]);}
  };
};
