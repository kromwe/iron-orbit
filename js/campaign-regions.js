'use strict';

const campaignTerritoryVersion=1;
const campaignRegions=freezeCombatBalance({
  factions:{
    'local-militia':{strength:0,access:-3,heavy:0,ground:.35,air:0,reserves:.3,fort:.70},
    'frontier-collective':{center:[56,81],influence:1.12,strength:1,access:-2,heavy:.25,ground:.75,air:.25,reserves:.45,fort:.83},
    'iron-marauders':{center:[67,61],influence:1.06,strength:2,access:0,heavy:.65,ground:.9,air:.68,reserves:.8,fort:.95},
    'helix-coalition':{center:[28,59],influence:1.18,strength:2,access:0,heavy:.65,ground:1,air:.8,reserves:.85,fort:1},
    'obsidian-syndicate':{center:[59,21],influence:1.15,strength:3,access:1,heavy:.82,ground:1.1,air:1,reserves:1,fort:1.06},
    'axiom-directorate':{center:[40,19],influence:1.15,strength:3,access:1,heavy:.9,ground:1.3,air:.8,reserves:1.04,fort:1.08},
    'bastion-authority':{center:[70,12],influence:1.18,strength:4,access:2,heavy:1.22,ground:1.25,air:.9,reserves:1.15,fort:1.18},
    'zenith-ascendancy':{center:[12,59],influence:1.18,strength:4,access:2,heavy:1.1,ground:1.03,air:1.35,reserves:1.15,fort:1.09},
    'crimson-dominion':{center:[80,37],influence:1.28,strength:5,access:3,heavy:1.38,ground:1.28,air:1.2,reserves:1.28,fort:1.22}
  },
  sectors:{
    breadbasket:0,'frontier-defense':0,'lost-colony':0,'silent-frontier':0,
    'mining-conflict':1,'trade-blockade':1,'corporate-exploitation':1,'civil-war':1,'elysian-expanse':1,'pale-meridian':1,
    'industrial-occupation':2,'pirate-stronghold':2,'energy-crisis':2,'strategic-territory':2,'ashen-covenant':2,
    'military-expansion':3,'hollow-crown':3,'shattered-veil':3,
    'blackstar-dominion':4,'iron-citadel':4
  },
  // New campaigns retain territorial ownership while selecting deployment profiles.
  launchBalance:{
    tiers:[
      ['breadbasket','frontier-defense','lost-colony','silent-frontier','mining-conflict','trade-blockade'],
      ['corporate-exploitation','civil-war','elysian-expanse','pale-meridian','energy-crisis'],
      ['industrial-occupation','pirate-stronghold','strategic-territory','ashen-covenant'],
      ['military-expansion','hollow-crown','shattered-veil'],
      ['blackstar-dominion','iron-citadel']
    ],
    typicalScores:[22,31,44,58,71],
    scaleRange:[.49,1.82]
  },
  independent:['lost-colony'],
  readiness:{'iron-citadel':{heavy:1.5,ground:1.13,fort:1.23},
    'mining-conflict':{entryPatrol:.40},'corporate-exploitation':{entryPatrol:.55,patrolBattles:2,patrolVehicle:'rampart'}},

  adjacency:27,borderShare:.85,interiorIncursion:.055,borderMargin:8,regionalVariance:.3,
  profiles:[
    {access:-4,budget:.26,heavy:.07,ground:.12,vehicles:1,air:.08,reserves:.12,fort:.22},
    {access:-2,budget:.48,heavy:.22,ground:.34,vehicles:1,air:.29,reserves:.36,fort:.43},
    {access:0,budget:.88,heavy:.46,ground:.65,vehicles:2,air:.62,reserves:.66,fort:.70},
    {access:2,budget:1.27,heavy:.72,ground:.88,vehicles:3,air:.94,reserves:.88,fort:.94},
    {access:3,budget:1.66,heavy:.94,ground:1,vehicles:4,air:1.3,reserves:1,fort:1.15}
  ],
  mechCost:{stalker:1,jackal:1.1,enforcer:1.35,spectre:1.25,scorpion:1.5,juggernaut:1.7,hellfire:1.6,executor:1.9},
  weightClass:['light','medium','heavy']
});

const campaignDefaultStrength=Object.freeze({strength:2,access:0,heavy:.65,ground:1,air:.8,reserves:.85,fort:1});

function campaignFactionStrength(id){
  return campaignRegions.factions[id]??campaignDefaultStrength;
}

let campaignTerritoryPositions;
function campaignTerritorialAssignment(seed,definition,registry,generationPolicy){
  if(!campaignTerritoryPositions||campaignTerritoryPositions.size!==campaignGalaxy.sectors.length){
    const definitions=campaignGalaxy.sectors;
    const coordinates=strategySpread('galaxy',definitions);
    campaignTerritoryPositions=new Map(definitions.map((sector,index)=>[sector.id,coordinates[index]]));
  }
  const random=sectorRandom((seed^strategySeed('territory:'+definition.id))>>>0);
  const point=campaignTerritoryPositions.get(definition.id)??{x:50,y:50};
  const eligible=definition.factions.filter(id=>fieldableFaction(registry,id));
  const proximity=id=>{
    const {center,influence}=campaignFactionStrength(id);
    return center?Math.hypot(point.x-center[0],point.y-center[1]) / influence:100;
  };
  const territorial=eligible.filter(id=>campaignFactionStrength(id).center);
  const candidates=(territorial.length?territorial:eligible).map(id=>({id,score:proximity(id)+random()*7}))
    .sort((one,two)=>one.score-two.score);
  const occupier=eligible.includes(definition.occupation)?definition.occupation:candidates[0]?.id;
  const regional=candidates.find(entry=>entry.id!==occupier)?.id;
  const rival=regional??eligible.find(id=>id!==occupier);
  const adjoining=rival&&Math.hypot(point.x-(campaignFactionStrength(rival).center?.[0]??Infinity),
    point.y-(campaignFactionStrength(rival).center?.[1]??Infinity))<=campaignRegions.adjacency;
  const border=Boolean(rival&&(adjoining||proximity(rival)-proximity(occupier)<=campaignRegions.borderMargin)
    &&proximity(rival)<campaignRegions.adjacency+campaignRegions.borderMargin);
  const owner=campaignRegions.independent.includes(definition.id)?null:occupier;
  const authored=generationPolicy?campaignRegions.launchBalance.tiers.findIndex(group=>group.includes(definition.id)):-1;
  const tier=authored>=0?authored:campaignRegions.sectors[definition.id]??Math.min(4,Math.floor(campaignFactionStrength(occupier).strength*.8));
  const kind=owner===null?'Frontier':border?'Border':tier>=3?'Stronghold':
    proximity(occupier)>campaignRegions.adjacency?'Outpost':'Interior';
  return {owner,occupier,rival,border,tier,kind};
}

function campaignTerritorialForces(stage,territory,available,index,seed,sectorId){
  const {occupier,rival,border}=territory;
  if(stage.assistance||stage.fortress)return campaignMissionForces(stage,occupier,rival,available,index);
  const random=sectorRandom((seed^strategySeed('border:'+sectorId+'/'+stage.id))>>>0);
  const chance=border?campaignRegions.borderShare:campaignRegions.interiorIncursion;
  const contested=stage.operation?.kind==='contested'||stage.rivalEncounter===true;
  return {factions:index>=2&&rival&&stage.rivalEncounter!==false&&(contested||random()<chance)?
    [occupier,rival]:[occupier]};
}

const campaignVehicleVersion = 2;
const campaignVehicleChance = [.55,.70,.85,.95,1];

function campaignVehicleCandidates(mission,battle,plan,sectorId,world){
  const tier=plan.tier;
  const rules=campaignObjectiveRules(mission.operation);
  const aid=mission.participants?.some(entry=>entry.relation==='friendly'||entry.relation==='neutral'&&mission.factionStance==='hostile');
  const reserved=(rules?.rescueCount?.[1]??rules?.props?.length??rules?.transports?.length??0)+
    (rules?.reinforcements?.length??0)+(rules?.relay?1:0);
  const occupied=1+mission.mechs+Number(Boolean(aid));
  const cap=mission.fortress?0:Math.max(0,Math.min([1,2,2,3,4][tier],
    missionObjectiveSupportLimit(mission,occupied,world??null),9-occupied-reserved));
  const factions=[...new Set(plan.roster.map(unit=>unit.faction))];
  const profile=campaignRegions.profiles[tier], readiness=campaignRegions.readiness[sectorId]??{};
  const options=factions.flatMap(faction=>{
    const access=Math.max(1,battle+profile.access+campaignFactionStrength(faction).access);
    const types=tier===0?1:tier===1?2:groundSupportTier(access).types;
    return groundVehicleIds.slice(0,types).filter(id=>phase3Forces.canField(faction,id)).map(id=>({id,faction}));
  });
  return {cap,options,readiness};
}

// Preserve the original seeded slot count and owning factions. Vehicle types
// are rolled separately so a wider pool cannot change subsequent slot rolls.
function planCampaignVehicleSlots(mission,battle,plan,seed,world,minimum){
  const sectorId=mission.id.split('/')[0];
  const {cap,options,readiness}=campaignVehicleCandidates(mission,battle,plan,sectorId,world);
  if(!cap||!options.length)return [];
  const random=sectorRandom((seed^strategySeed('vehicle-v1:'+mission.id))>>>0);
  const patrol=battle<=(readiness.patrolBattles??1)&&readiness.entryPatrol&&random()<readiness.entryPatrol;
  const factionFactor=campaignFactionStrength(plan.roster[0]?.faction).ground;
  const chance=Math.min(1,campaignVehicleChance[plan.tier]*clamp(factionFactor,.88,1.12)*(readiness.ground??1));
  if(!minimum&&!patrol&&random()>=chance)return [];
  const vehicles=[];
  for(let slot=0;slot<cap;slot++){
    if(slot&&random()>=([0,.23,.42,.58,.70][plan.tier]))break;
    const preferred=plan.roster[slot%plan.roster.length]?.faction;
    const local=options.filter(option=>option.faction===preferred);
    const pool=local.length?local:options;
    const ids=[...new Set(pool.map(option=>option.id))];
    const id=patrol&&slot===0&&ids.includes(readiness.patrolVehicle)?readiness.patrolVehicle:
      selectGroundVehicle(ids,new Set(vehicles.map(vehicle=>vehicle.id).filter(id=>ids.includes(id))),random);
    vehicles.push({...pool.find(option=>option.id===id)});
  }
  return vehicles;
}

function selectCampaignVehicleTypes(mission,battle,plan,seed,world,slots){
  if(!slots.length)return slots;
  const sectorId=mission.id.split('/')[0];
  const {options,readiness}=campaignVehicleCandidates(mission,battle,plan,sectorId,world);
  const slotRandom=sectorRandom((seed^strategySeed('vehicle-v1:'+mission.id))>>>0);
  const patrol=battle<=(readiness.patrolBattles??1)&&readiness.entryPatrol&&slotRandom()<readiness.entryPatrol;
  const random=sectorRandom((seed^strategySeed('vehicle-types-v2:'+mission.id))>>>0);
  const selected=new Set();
  return slots.map(({id,faction},index)=>{
    const eligible=groundVehicleIds.filter(candidate=>candidate===id||
      options.some(option=>option.faction===faction&&option.id===candidate)||
      Object.hasOwn(groundEncounterPolicy.campaignWeights,candidate)&&phase3Forces.canField(faction,candidate));
    const doctrine=factionCombatDoctrine(faction,officialCombatBalance);
    const choice=patrol&&index===0&&id===readiness.patrolVehicle?id:
      selectEncounterGroundVehicle(eligible,selected,random,candidate=>
        (doctrine.support[candidate]??1)*(groundEncounterPolicy.campaignWeights[candidate]?.[plan.tier]??1));
    selected.add(choice);
    return {id:choice,faction};
  });
}

function planCampaignVehicles(mission,battle,plan,seed,world,minimum=false){
  const slots=planCampaignVehicleSlots(mission,battle,plan,seed,world,minimum);
  return selectCampaignVehicleTypes(mission,battle,plan,seed,world,slots);
}

function reviseCampaignVehiclePlans(missions,seed,excluded=new Set(),worldFor=mission=>mission.biome){
  const eligible=missions.flatMap((mission,index)=>{
    if(!mission.regional||excluded.has(mission.id))return [];
    return [{mission,battle:index+1}];
  });
  const revised=eligible.filter(({mission})=>mission.regional.vehicleVersion!==campaignVehicleVersion);
  const needsMinimum=revised.length?revised.some(({mission})=>mission.regional.vehicleVersion===undefined):
    eligible.length===missions.length;
  for(const {mission,battle} of revised){
    const plan=mission.regional;
    plan.threatVehicles??=plan.vehicles;
    plan.vehicles=plan.vehicleVersion===1?
      selectCampaignVehicleTypes(mission,battle,plan,seed,worldFor(mission),plan.vehicles):
      planCampaignVehicles(mission,battle,plan,seed,worldFor(mission));
    plan.vehicleVersion=campaignVehicleVersion;
  }
  if(needsMinimum&&!eligible.some(({mission})=>mission.regional.vehicles.length)){
    for(const {mission,battle} of eligible){
      const plan=mission.regional;
      const vehicles=planCampaignVehicles(mission,battle,plan,seed,worldFor(mission),true);
      if(vehicles.length){plan.vehicles=vehicles;break;}
    }
  }
}

function campaignRegionalPlan(mission,battle,biome,territory,seed,generationPolicy){
  const random=sectorRandom((seed^strategySeed('encounter:'+mission.id))>>>0);
  const tier=territory.tier;
  const factions=mission.participants?.filter(entry=>entry.relation==='hostile').map(entry=>entry.id)??mission.factions;
  const primary=factions[0];
  const strength=campaignFactionStrength(primary);
  const localDifficulty=clamp(tier+(random()-.5)*2*campaignRegions.regionalVariance+
    (battle>2&&random()<.16?(random()<.5?-1:1):0),0,4);
  const profile=campaignRegions.profiles[Math.round(localDifficulty)];
  const opening=tier===0&&battle===1;
  const sector=mission.id.split('/')[0];
  const readiness=campaignRegions.readiness[sector]??{};
  const reinforcedEntry=battle<=(readiness.patrolBattles??1)&&readiness.entryPatrol&&random()<readiness.entryPatrol;
  const roster=[],legacyVehicles=[];
  const doctrines=officialCombatBalance.arcade;
  const budget=mission.mechs+profile.budget+strength.strength*.075;
  const heavyIds=new Set(),ewIds=new Set();
  let spent=0;
  for(let slot=0;slot<(mission.fortress?0:mission.mechs);slot++){
    const faction=factions[slot%factions.length],force=campaignFactionStrength(faction);
    const doctrine=factionCombatDoctrine(faction,officialCombatBalance);
    const access=opening?1:Math.max(1,battle+profile.access+force.access);
    const allowHeavy=!opening&&heavyIds.size<doctrines.formation.heavy&&random()<profile.heavy*force.heavy*(readiness.heavy??1);
    const pool=Object.keys(campaignRegions.mechCost).filter(id=>{
      const chassis=phase3Forces.enemyUnit(id);
      return phase3Forces.canField(faction,id)&&doctrines.mechs[id].battle<=access&&
        (!opening||chassis.weightClass==='light')&&
        (chassis.weightClass!=='heavy'||allowHeavy)&&
        (chassis.role!=='electronic warfare'||ewIds.size<doctrines.formation.electronicWarfare)&&
        spent+campaignRegions.mechCost[id]+mission.mechs-slot-1<=budget;
    });
    const id=weightedBalanceChoice(pool,id=>{
      const chassis=phase3Forces.enemyUnit(id);
      const militaryWeight=chassis.weightClass==='heavy'?1+Math.max(0,localDifficulty-2)*1.25*(readiness.heavy??1):
        chassis.weightClass==='light'?1-Math.max(0,localDifficulty-2)*.17:reinforcedEntry?2:1;
      return doctrine.weights[campaignRegions.weightClass.indexOf(chassis.weightClass)]*militaryWeight*
        (doctrine.roles[chassis.role]??1)*doctrines.formation.duplicates**roster.filter(unit=>unit.id===id).length;
    },random)??pool[0];
    if(!id)throw Error('No regional chassis for '+faction);
    roster.push({id,faction});
    spent+=campaignRegions.mechCost[id];
    const chassis=phase3Forces.enemyUnit(id);
    if(chassis.weightClass==='heavy')heavyIds.add(id);
    if(chassis.role==='electronic warfare')ewIds.add(id);
  }
  const rules=campaignObjectiveRules(mission.operation);
  const aid=mission.participants?.some(entry=>entry.relation==='friendly'||entry.relation==='neutral'&&mission.factionStance==='hostile');
  const reserved=(rules?.rescueCount?.[1]??rules?.props?.length??rules?.transports?.length??0)+
    (rules?.reinforcements?.length??0)+(rules?.relay?1:0);
  const occupied=1+mission.mechs+Number(Boolean(aid));
  const cap=mission.fortress||opening?0:Math.max(0,Math.min(reinforcedEntry?2:profile.vehicles,
    missionObjectiveSupportLimit(mission,occupied),9-occupied-reserved));
  for(let i=0;i<cap&&random()<(reinforcedEntry?1:Math.min(1,profile.ground*strength.ground*(readiness.ground??1)));i++){
    const faction=roster[i%roster.length]?.faction??primary;
    const types=groundSupportTier(Math.max(1,battle+profile.access+campaignFactionStrength(faction).access)).types;
    const pool=groundVehicleIds.slice(0,types).filter(id=>phase3Forces.canField(faction,id));
    const patrol=reinforcedEntry&&pool.includes(readiness.patrolVehicle)?readiness.patrolVehicle:null;
    const id=patrol??selectGroundVehicle(pool,new Set(legacyVehicles.map(asset=>asset.id)),random);
    if(id)legacyVehicles.push({id,faction});
  }
  const air={};
  if(battle>=3&&environmentDefinitions[mission.fortress&&!generationPolicy?missionDefinitions.fortress.biome:biome]?.wind==='dynamic'){
    for(const faction of factions){
      const force=campaignFactionStrength(faction);
      const pool=encounterAircraftPool(Math.max(3,battle+profile.access+force.access))
        .filter(id=>phase3Forces.canField(faction,id));
      const chance=Math.min(.64,aircraftSupportRules.chance*profile.air*force.air);
      if(pool.length&&chance>0)air[faction]={pool,chance};
    }
  }
  const reinforcements=(rules?.reinforcements??[]).filter(()=>random()<Math.min(1,profile.reserves*strength.reserves));
  const fortification=mission.fortress?Math.round(clamp(profile.fort*strength.fort*(readiness.fort??1)*(.92+random()*.16),.18,1.55)*100)/100:1;
  const plan={tier,roster,vehicleVersion:campaignVehicleVersion,air,reinforcements,fortification,
    threatVehicles:legacyVehicles};
  return {...plan,vehicles:planCampaignVehicles(mission,battle,plan,seed,biome)};

}

function balanceCampaignSectorEncounters(missions,biomeFor,tier,seed){
  const target=campaignRegions.launchBalance.typicalScores[tier];
  const baseFortification=missions.map(mission=>mission.regional.fortification);
  function estimate(factor){
    const armour=Math.sqrt(factor);
    return missions.reduce((sum,mission,index)=>{
      const plan=mission.regional;
      plan.armour=armour;
      plan.accuracy=factor;
      if(mission.fortress)plan.fortification=Math.round(clamp(baseFortification[index]*armour,.18,1.55)*100)/100;
      return sum+campaignMissionThreat(mission,index+1,biomeFor(mission),campaignThreatBalance,false,seed);
    },0)/missions.length;
  }
  let [min,max]=campaignRegions.launchBalance.scaleRange;
  for(let pass=0;pass<10;pass++){
    const factor=(min+max)/2;
    const score=estimate(factor);
    if(score<target)min=factor;
    else max=factor;
  }
  estimate(Math.round((min+max)*500)/1000);
}

function regionalCombatAccuracy(unit){
  if(typeof mode==='undefined'||mode!=='campaign'||!unit?.ai||
    typeof tutorialBattle!=='undefined'&&tutorialBattle||typeof activeSectorMission!=='function')return 1;
  if(typeof battleFactionStatus==='function'&&['friendly','neutral'].includes(battleFactionStatus(unit)))return 1;
  return activeSectorMission()?.regional?.accuracy??1;
}

function campaignRegionalObjectiveRules(mission){
  const rules=campaignObjectiveRules(mission?.operation);
  return rules?.reinforcements&&mission.regional?{...rules,reinforcements:mission.regional.reinforcements}:rules;
}

function validCampaignTerritory(territory){
  return Boolean(territory&&Number.isInteger(territory.tier)&&campaignRegions.profiles[territory.tier]&&
    typeof territory.border==='boolean'&&['Frontier','Border','Interior','Stronghold','Outpost'].includes(territory.kind)&&
    fieldableFaction(phase3Forces,territory.occupier)&&(territory.owner===null||territory.owner===territory.occupier)&&
    (territory.rival===undefined||territory.rival!==territory.occupier&&fieldableFaction(phase3Forces,territory.rival)));
}

function validCampaignRegionalPlan(mission){
  const plan=mission.regional;
  if(plan===undefined)return true;
  if(!plan||!Number.isInteger(plan.tier)||!campaignRegions.profiles[plan.tier]||
    !Number.isFinite(plan.fortification)||plan.fortification<.18||plan.fortification>1.55||
    (plan.accuracy!==undefined&&(!Number.isFinite(plan.accuracy)||plan.accuracy<.49||plan.accuracy>1.82))||
    (plan.armour!==undefined&&(!Number.isFinite(plan.armour)||plan.armour<.70||plan.armour>1.35))||
    !Array.isArray(plan.roster)||plan.roster.length!==(mission.fortress?0:mission.mechs)||
    (plan.vehicleVersion!==undefined&&plan.vehicleVersion!==1&&plan.vehicleVersion!==campaignVehicleVersion)||
    (plan.threatVehicles!==undefined&&(!Array.isArray(plan.threatVehicles)||plan.threatVehicles.length>4))||
    !Array.isArray(plan.vehicles)||plan.vehicles.length>(mission.fortress?0:4)||
    !Array.isArray(plan.reinforcements)||!plan.air||Array.isArray(plan.air)||typeof plan.air!=='object')return false;
  const canField=({id,faction}={})=>mission.factions.includes(faction)&&phase3Forces.canField(faction,id);
  if(plan.roster.some(unit=>!unit||!Object.hasOwn(campaignRegions.mechCost,unit.id)||!canField(unit))||
    [...plan.vehicles,...(plan.threatVehicles??[])].some(unit=>!unit||!Object.hasOwn(groundVehicles,unit.id)||!canField(unit)))return false;
  const light=plan.roster.map(({id})=>phase3Forces.enemyUnit(id));
  if(light.filter(unit=>unit.weightClass==='heavy').length>officialCombatBalance.arcade.formation.heavy||
    light.filter(unit=>unit.role==='electronic warfare').length>officialCombatBalance.arcade.formation.electronicWarfare||
    !mission.fortress&&plan.fortification!==1)return false;
  const rules=campaignObjectiveRules(mission.operation);
  return plan.reinforcements.every((round,index)=>rules?.reinforcements?.includes(round)&&(!index||round>plan.reinforcements[index-1]))&&
    Object.entries(plan.air).every(([faction,support])=>mission.factions.includes(faction)&&support&&
      Number.isFinite(support.chance)&&support.chance>0&&support.chance<=.64&&Array.isArray(support.pool)&&support.pool.length>0&&
      new Set(support.pool).size===support.pool.length&&support.pool.every(id=>Object.hasOwn(combatAircraft,id)&&canField({id,faction})));
}

function campaignTerritoryControl(sector,control){
  if(!sector.territory||sector.liberated)return control;
  const {owner}=sector.territory;
  return {...control,owner,status:owner===null?'Independent':control.status==='Contested'?'Contested':
    phase3Forces.relationship('player',owner)==='allied'?'Allied':'Occupied',
    presence:[...new Set([control.owner,...control.presence])].filter(id=>id&&id!==owner)};
}
