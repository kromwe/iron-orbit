'use strict';

// Shared weapon definitions remain in config.js. These are encounter rules and
// complete enemy attack targets, separate from player ordnance.
const officialCombatBalance = {
  shared: {
    orbital: {scouter:1, vehicle:.95, aircraft:.95},
    equipment: {shield:.05, armour:.025, systems:.025, orbital:.025},
    salvageChance: [scavengerTuning.baseChance,scavengerTuning.healthBonus,scavengerTuning.maxChance],
    refitBeacon: .05
  },
  arcade: {
    damage: 1,
    mechs: {
      stalker:{battle:1,seat:4,armour:1,attack:28,cooldown:[1,1,1,1,1]},
      jackal:{battle:1,seat:3,armour:1,attack:36,cooldown:[1,1,1,1,1]},
      enforcer:{battle:1,seat:2,armour:1,attack:45,cooldown:[1,1]},
      spectre:{battle:3,seat:6,armour:1,attack:22,cooldown:[1]},
      scorpion:{battle:5,seat:7,armour:1,attack:55,cooldown:[1]},
      juggernaut:{battle:4,seat:5,armour:1,attack:64,cooldown:[1,2]},
      hellfire:{battle:6,seat:1,armour:1,attack:70,cooldown:[1,2]},
      executor:{battle:7,seat:8,armour:1,attack:78,cooldown:[1]},
      leviathan:{battle:9,seat:9,armour:1,attack:90,cooldown:[1,1,1]}
    },
    weapons: {},
    formation: {heavy:1, electronicWarfare:1, duplicates:.52, candidates:26, variety:.10},
    intensity: {opening:[58,33,9,0,0], early:[30,42,22,6,0],
      established:[15,25,40,15,5], postFortress:[25,32,30,11,2], strength:[.07,.27,.52,.75,1]},
    ai: {profiles:[[1,0,0],[.60,.40,0],[0,1,0],[0,.68,.32],[0,.30,.70],[0,.15,.85]],
      error:{Easy:13,Medium:5,Hard:2}, windMemory:.025, targetMemory:30},
    vehicles: {scouter:{armour:1,damage:1,cooldown:1},rampart:{armour:1,damage:1,cooldown:1},
      barrage:{armour:1,damage:1,cooldown:2},thunderbolt:{armour:1,damage:1,cooldown:1}},
    aircraft: {talon:{armour:1,damage:1},wraith:{armour:1,damage:1},
      harbinger:{armour:1,damage:1},viper:{armour:1,damage:1}},
    orbital: {light:.65,medium:.55,heavy:.48,superheavy:.35},
    salvage: {lowArmour:.40, weights:[45,21,9,25], emergencyWeights:[22,28,8,42],
      armour:{vehicle:[.03,.06],aircraft:[.03,.06],light:[.08,.12],medium:[.10,.15],heavy:[.15,.20],superheavy:[.20,.30]}},
    refitBeacon:.10
  },
  campaign:{orbital:'shared',refitBeacon:'shared'},
  multiplayer:{orbital:'legacy',refitBeacon:'shared'},
  fortress:{combat:'legacy',structures:'missionDefinitions'},
  boss:{combat:'legacy'},
  doctrines: {
    reconnaissance:{weights:[2.5,.8,.42],roles:{reconnaissance:1.7},support:{scouter:1.8,talon:1.4}},
    conventional:{weights:[1.1,1.7,.72],roles:{'frontline assault':1.7},support:{rampart:1.5}},
    assault:{weights:[.9,1.1,2.05],roles:{'heavy siege':1.5},support:{barrage:1.6}},
    electronic:{weights:[1.15,1.65,.72],roles:{'electronic warfare':2.35},support:{wraith:1.35}},
    artillery:{weights:[.85,1.55,1.38],roles:{artillery:2},support:{thunderbolt:2,harbinger:1.5}},
    air:{weights:[1.55,1.18,.67],roles:{skirmisher:1.25},support:{talon:1.8,wraith:1.4,viper:1.3}},
    attrition:{weights:[1.05,1.48,1.3],roles:{'frontline assault':1.4},support:{rampart:1.45,thunderbolt:1.4}},
    irregular:{weights:[1.8,1.06,.72],roles:{skirmisher:1.7},support:{scouter:1.4,viper:1.5}}
  },
  factions:{'crimson-dominion':'assault','obsidian-syndicate':'electronic',
    'iron-marauders':'reconnaissance','helix-coalition':'conventional'}
};

function freezeCombatBalance(value){
  if(value&&typeof value==='object'){Object.values(value).forEach(freezeCombatBalance);Object.freeze(value);}
  return value;
}
freezeCombatBalance(officialCombatBalance);
let labBattleBalance=null;
function combatBalanceRules(){return labBattleBalance??officialCombatBalance;}

function arcadeEncounterBalance(){
  if(typeof mode==='undefined'||mode!=='arcade'||typeof round!=='number'||round%5===0||
     (round>=9&&round%5===4))return null;
  return combatBalanceRules().arcade;
}

function weightedBalanceChoice(list,weight,random){
  let ticket=random()*list.reduce((sum,item)=>sum+weight(item),0);
  for(const item of list){ticket-=weight(item);if(ticket<0)return item;}
  return list.at(-1);
}

function arcadeAILevel(level,random=Math.random,rules=combatBalanceRules().arcade){
  const table=rules.ai.profiles;
  const group=level===1?0:level===2?1:level<=5?2:level<=7?3:level<=9?4:5;
  const names=['Easy','Medium','Hard'];
  return weightedBalanceChoice(names,name=>table[group][names.indexOf(name)],random);
}

function factionCombatDoctrine(id,rules=combatBalanceRules()){
  const faction=phase3Forces.faction(id);
  return rules.doctrines[rules.factions[id]??faction?.doctrine?.profile]??rules.doctrines.irregular;
}

function selectArcadeFormation({level,factions,count,boss=false,history,random=Math.random,
    balance=combatBalanceRules(),forced}){
  const {formation,intensity,mechs}=balance.arcade;
  const heavy=id=>['heavy','superheavy'].includes(phase3Forces.enemyUnit(id).weightClass);
  const ew=id=>phase3Forces.enemyUnit(id).role==='electronic warfare';
  const available=Object.keys(mechs).filter(id=>id!=='leviathan'&&mechs[id].battle<=level);
  const odds=level<=2?intensity.opening:level%5===1?intensity.postFortress:level<=4?intensity.early:intensity.established;
  let band=weightedBalanceChoice([0,1,2,3,4],i=>i===4&&history?.intensity===4?0:odds[i],random);
  const possible=(id,roster,faction)=>available.includes(id)&&phase3Forces.canField(faction,id)&&
    (!heavy(id)||roster.filter(heavy).length<formation.heavy)&&(!ew(id)||roster.filter(ew).length<formation.electronicWarfare);
  const weightedUnit=(pool,roster,faction)=>{
    const doctrine=factionCombatDoctrine(faction,balance);
    return weightedBalanceChoice(pool,id=>{
      const unit=phase3Forces.enemyUnit(id);
      const rating=doctrine.weights[['light','medium','heavy'].indexOf(unit.weightClass)];
      const role=Object.entries(doctrine.roles).find(([role])=>unit.role.includes(role))?.[1]??1;
      const copies=roster.filter(member=>member===id).length;
      return rating*role*formation.duplicates**copies;
    },random);
  };
  const candidates=[],variants=[];
  const build=template=>{
    const roster=boss?['leviathan']:[];
    while(roster.length<count){
      const faction=factions[roster.length%factions.length];
      const weight=template?.[roster.length-(boss?1:0)];
      const pool=available.filter(id=>possible(id,roster,faction)&&
        (!weight||phase3Forces.enemyUnit(id).weightClass===weight));
      if(!pool.length)return;
      roster.push(weightedUnit(pool,roster,faction));
    }
    return roster;
  };
  for(let attempt=0;attempt<formation.candidates;attempt++){
    const roster=build();
    if(roster)candidates.push(roster);
  }
  const positions=count-(boss?1:0);
  for(let h=0;h<=Math.min(positions,formation.heavy-(boss?1:0));h++){
    for(let lights=0;lights<=positions-h;lights++){
      const template=Array(lights).fill('light').concat(Array(positions-h-lights).fill('medium'),Array(h).fill('heavy'));
      for(let i=template.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [template[i],template[j]]=[template[j],template[i]];
      }
      const roster=build(template);
      if(roster){candidates.push(roster);variants.push(roster);}
    }
  }
  if(forced?.length===count&&forced.every((id,index)=>boss&&index===0?id==='leviathan':
      possible(id,forced.slice(0,index),factions[index%factions.length]))){
    candidates.unshift(forced);
    band=null;
  }
  const supportPotential=()=>{
    const tier=groundSupportTier(level);
    const vehicles=groundVehicleIds.slice(0,tier.types);
    const aircraft=encounterAircraftPool(level);
    return factions.reduce((total,faction)=>{
      const support=factionCombatDoctrine(faction,balance).support;
      const average=(ids,field)=>ids.length?ids.reduce((sum,id)=>sum+(support[id]??1)*balance.arcade[field][id].damage,0)/ids.length:0;
      return total+4*average(vehicles,'vehicles')+3*average(aircraft,'aircraft');
    },0)/factions.length;
  };
  const support=supportPotential();
  const score=roster=>roster.reduce((sum,id)=>{
    const unit=mechs[id];
    const scout=phase3Forces.enemyUnit(id).weightClass==='light';
    return sum+unit.attack*.7+unit.armour*12+(ew(id)?10:0)+(heavy(id)?14:0)+(scout?support:0);
  },0);
  const signature=roster=>roster.slice().sort().join(',');
  const alternative=candidates.filter(roster=>signature(roster)!==history?.formation);
  const ranked=(alternative.length?alternative:candidates).sort((a,b)=>score(a)-score(b));
  let roster=band===null?forced:ranked[Math.round((ranked.length-1)*intensity.strength[band])];
  if(band!==null&&variants.length&&random()<formation.variety){
    const choices=variants.filter(candidate=>signature(candidate)!==history?.formation&&
      (history?.intensity!==4||ranked.indexOf(candidate)<ranked.length*.91));
    if(choices.length){
      roster=choices[Math.floor(random()*choices.length)];
      const rank=ranked.indexOf(roster)/Math.max(1,ranked.length-1);
      band=rank<.15?0:rank<.40?1:rank<.80?2:rank<.95||history?.intensity===4?3:4;
    }
  }
  return roster?{roster,intensity:band,formation:signature(roster)}:null;
}

function arcadeSupportWeight(id,faction){
  const doctrine=factionCombatDoctrine(faction);
  return doctrine.support[id]??1;
}

function arcadeUnitCooldown(unit,slot){
  const rules=arcadeEncounterBalance();
  return rules?.vehicles[unit.vehicleId]?.cooldown??rules?.mechs[unit.enemyUnitId]?.cooldown[slot]??1;
}

function arcadeWeaponReady(unit,slot){
  return arcadeUnitCooldown(unit,slot)===1||(unit.weaponReadyRounds?.[slot]??0)<=combatRound;
}

function markArcadeWeaponFired(unit,slot){
  if(!unit.ai)return;
  const duration=arcadeUnitCooldown(unit,slot);
  if(duration>1)(unit.weaponReadyRounds??={})[slot]=combatRound+duration;
}

function balanceTargetClass(unit){
  if(unit.aircraftId)return 'aircraft';
  if(unit.vehicleId)return unit.vehicleId==='scouter'?'scouter':'vehicle';
  return (unit.enemyUnitId?phase3Forces.enemyUnit(unit.enemyUnitId):playerChassis[unit.t])?.weightClass??'medium';
}

function balancedOrbitalFraction(unit){
  if(typeof mode==='undefined'||!['arcade','campaign'].includes(mode))return null;
  const target=balanceTargetClass(unit);
  const shared=combatBalanceRules().shared.orbital[target];
  if(shared!==undefined)return shared;
  return arcadeEncounterBalance()&&unit.enemyUnitId!=='leviathan'?combatBalanceRules().arcade.orbital[target]:null;
}

const peakEnemyDamage=new Map();
function balancedEnemyDamage(unit,slot,damage,member=0){
  const rules=arcadeEncounterBalance();
  if(!rules||!unit.ai||unit.enemyUnitId==='leviathan')return damage;
  if(unit.vehicleId)return roundVehicleDamage(damage*(rules.vehicles[unit.vehicleId]?.damage??1)*rules.damage);
  const settings=rules.mechs[unit.enemyUnitId];
  if(!settings)return damage;
  let peak=peakEnemyDamage.get(unit.enemyUnitId);
  if(!peak){
    const intact={...unit,heavyLost:0,quadLost:0,failedSystems:[]};
    peak=Math.max(...arsenal(unit).map((weapon,index)=>{
      if(typeof heavyMech==='function'&&heavyMech(unit))
        return heavySalvo(intact,index).reduce((total,round)=>total+round.damage,0);
      return weapon[1]*salvoOffsets(weapon[4]).length;
    }));
    peakEnemyDamage.set(unit.enemyUnitId,peak);
  }
  const perRound=damage*settings.attack/peak*rules.damage*(rules.weapons[unit.enemyUnitId+'/'+slot]??1);
  return Math.max(0,Math.round((member+1)*perRound)-Math.round(member*perRound));
}

function arcadeSalvageArmourRange(wreck){
  const rules=arcadeEncounterBalance();
  if(!rules||!wreck)return null;
  const target=balanceTargetClass(wreck);
  return rules.salvage.armour[target==='scouter'?'vehicle':target];
}
