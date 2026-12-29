'use strict';

// Intelligence estimates use production balance and mission data. Campaign
// generation uses the same estimate to calibrate regional encounter plans.
const campaignThreatBalance=freezeCombatBalance({
  ratings:[
    {minimum:0,label:'LOW',color:'#8eeeaf'},
    {minimum:27,label:'MODERATE',color:'#75edff'},
    {minimum:35,label:'HIGH',color:'#ffe58a'},
    {minimum:53,label:'SEVERE',color:'#ffb078'},
    {minimum:64,label:'EXTREME',color:'#ff8994'}
  ],
  unit:{count:7,armour:.017,attack:.11,weight:{light:0,medium:2,heavy:5,superheavy:8},electronic:5},
  ground:{armour:12,attack:11},
  air:{armour:.05,attack:.48},
  fortress:{base:22,armour:.027,attack:.18,shield:5,boss:12},
  objective:{assault:0,rescue:5,colony:4,convoy:5,commander:3,infrastructure:5,hold:6,joint:1,ambush:6,contested:3},
  protection:5,reinforcement:2.5,timePressure:34,holdRound:1,
  friendlySupport:6,gravity:3,wind:1.5,
  regional:{airExposure:2.5,fortressDuration:1.35,vehicleInitiative:1.45}
});

const campaignThreatSecured=Object.freeze({label:'SECURED',color:'#8eeeaf'});

function campaignThreatRating(score,balance=campaignThreatBalance){
  return balance.ratings.findLast(rating=>score>=rating.minimum)??balance.ratings[0];
}

function campaignThreatWeighted(entries,weight,value){
  let total=0,weighted=0;
  for(const entry of entries){
    const share=weight(entry);
    total+=share;
    weighted+=share*value(entry);
  }
  return total?weighted/total:0;
}

function campaignPlannedForceThreat(plan,balance){
  const roster=plan.roster.reduce((sum,{id})=>{
    const unit=phase3Forces.enemyUnit(id),spec=officialCombatBalance.arcade.mechs[id];
    const healthSeat=id==='enforcer'||id==='spectre'?0:id==='hellfire'||id==='scorpion'?2:id==='executor'?5:spec.seat;
    const armoured=types[healthSeat][1]*(id==='executor'&&typeof siegeSpecs!=='undefined'?siegeSpecs.executor.armourMultiplier:1);
    return sum+balance.unit.count+armoured*(plan.armour??1)*balance.unit.armour+spec.attack*balance.unit.attack+
      balance.unit.weight[unit.weightClass]+(unit.role==='electronic warfare'?balance.unit.electronic:0);
  },0);
  const vehicles=(plan.threatVehicles??plan.vehicles).reduce((sum,{id})=>{
    const spec=groundVehicles[id];
    return sum+balance.regional.vehicleInitiative+spec.armour*balance.ground.armour+spec.attack*balance.ground.attack;
  },0);
  const sorties=Object.entries(plan.air).map(([id,{pool,chance}])=>{
    const doctrine=factionCombatDoctrine(id,officialCombatBalance);
    return chance*campaignThreatWeighted(pool,kind=>aircraftSupportWeights[kind]*(doctrine.support[kind]??1),kind=>
      combatAircraft[kind].health*balance.air.armour+combatAircraft[kind].damage*balance.air.attack);
  });
  const air=sorties.reduce((sum,value)=>sum+value,0)/Math.max(1,sorties.length);
  return roster+vehicles+air*balance.regional.airExposure;
}

function fortressThreatSeed(mission) {
  return typeof fortressSeed==='function'?fortressSeed(mission.id):0;
}

function campaignMissionThreat(mission,sequence,biome,balance=campaignThreatBalance,baseFortress=false,sectorSeed=fortressThreatSeed(mission)) {
  const registry=phase3Forces,official=officialCombatBalance,plan=mission.regional;
  const factions=mission.participants?.filter(entry=>entry.relation==='hostile').map(entry=>entry.id)??mission.factions;
  const hostile=factions?.length?factions:['crimson-dominion'];
  const count=mission.fortress?0:mission.mechs??1;
  const world=environmentDefinitions[(baseFortress&&mission.fortress)?missionDefinitions.fortress.biome:biome];
  const rules=(plan?campaignRegionalObjectiveRules(mission):campaignObjectiveRules(mission.operation))??campaignObjectiveProfiles.assault;
  const familiar=Object.keys(official.arcade.mechs).filter(id=>id!=='leviathan'&&official.arcade.mechs[id].battle<=sequence);
  const unitWeight=(id,doctrine)=>{
    const unit=registry.enemyUnit(id);
    const weight=doctrine.weights[['light','medium','heavy'].indexOf(unit.weightClass)]??0;
    const role=Object.entries(doctrine.roles).find(([name])=>unit.role.includes(name))?.[1]??1;
    return weight*role;
  };
  const groups=plan?[]:hostile.map(faction=>{
    const doctrine=factionCombatDoctrine(faction,official);
    const available=familiar.filter(id=>registry.canField(faction,id));
    const expected=(value)=>campaignThreatWeighted(available,id=>unitWeight(id,doctrine),value);
    const tier=groundSupportTier(sequence);
    const groundPool=groundVehicleIds.slice(0,tier.types).filter(id=>registry.canField(faction,id));
    const ground=campaignThreatWeighted(groundPool,id=>doctrine.support[id]??1,id=>
      groundVehicles[id].armour*balance.ground.armour+groundVehicles[id].attack*balance.ground.attack);
    const airPool=world?.wind==='dynamic'?encounterAircraftPool(sequence).filter(id=>registry.canField(faction,id)):[];
    const air=campaignThreatWeighted(airPool,id=>aircraftSupportWeights[id]*(doctrine.support[id]??1),id=>
      combatAircraft[id].health*balance.air.armour+combatAircraft[id].damage*balance.air.attack);
    return {
      unit:expected(id=>{
        const spec=official.arcade.mechs[id],unit=registry.enemyUnit(id);
        const armour=types[spec.seat]?.[1]??types[mediumMechReference][1];
        return armour*balance.unit.armour+spec.attack*balance.unit.attack+
          (['heavy','superheavy'].includes(unit.weightClass)?0:balance.unit.weight[unit.weightClass]);
      }),
      heavy:expected(id=>['heavy','superheavy'].includes(registry.enemyUnit(id).weightClass)?1:0),
      electronic:expected(id=>registry.enemyUnit(id).role==='electronic warfare'?1:0),
      ground,air
    };
  });
  const average=key=>groups.reduce((sum,group)=>sum+group[key],0)/Math.max(1,groups.length);
  const unitScore=count*(balance.unit.count+average('unit'))+
    Math.min(official.arcade.formation.heavy,count*average('heavy'))*balance.unit.weight.heavy+
    Math.min(official.arcade.formation.electronicWarfare,count*average('electronic'))*balance.unit.electronic;
  const tier=groundSupportTier(sequence);
  const groundCount=sequence<=2||rules.transports?1:sequence<=5?2:(tier.minimum+tier.maximum)/2;
  const supportScore=(mission.fortress?0:groundCount*average('ground'))+aircraftSupportRules.chance*average('air');
  const installationPlan=mission.fortress&&!baseFortress&&typeof fortressPlanForMission==='function' ?
    fortressPlanForMission(mission,sequence,sectorSeed,campaignThreatRating(
      campaignMissionThreat(mission,sequence,biome,balance,true),balance).label) : null;
  const structures=installationPlan?fortressPlanParts(installationPlan):mission.fortress?missionDefinitions.fortress.structures:[];
  const fortification=installationPlan?fortressModuleFortification(plan?.fortification):plan?.fortification??1;
  const fortified=mission.fortress?(balance.fortress.base+
    structures.reduce((total,defense)=>total+defense.hp*(installationPlan?1+installationPlan.threat*.16:1)*balance.fortress.armour+
      (defense.attack?.damage??0)*balance.fortress.attack+
      (defense.rule?.reserves??0)*balance.reinforcement*.45,0)+
    (structures.some(defense=>defense.id==='shield')?balance.fortress.shield:0))*
    (plan?fortification*balance.regional.fortressDuration:1):0;
  const protectedCount=rules.props?.length??rules.rescueCount?.[0]??1;
  const protection=(rules.survivors??0)/protectedCount*balance.protection;
  const convoy=rules.transports?campaignConvoyInterceptionPressure(rules,balance):0;
  const timing=convoy+(rules.rounds??0)*balance.holdRound;
  const reinforcement=(rules.reinforcements?.length??0)*balance.reinforcement;
  const friendly=mission.participants?.some(entry=>entry.relation==='friendly')?balance.friendlySupport:0;
  const environment=world?Math.abs(world.gravity-1)*balance.gravity+(world.wind==='dynamic'?balance.wind:0):0;
  const forceScore=plan?campaignPlannedForceThreat(plan,balance):unitScore+supportScore;
  return Math.max(0,(forceScore+fortified)*(plan?.accuracy??1)+(mission.boss?balance.fortress.boss:0)+
    (balance.objective[rules.kind??'assault']??0)+protection+timing+reinforcement+environment-friendly);
}

function campaignConvoyInterceptionPressure(rules,balance){
  const convoy=campaignConvoyBalance;
  const start=(convoy.startRange[0]+convoy.startRange[1])/2;
  const decisiveTransport=start+(rules.required-1)*convoy.spacing;
  const window=(W+convoy.escapeOffset-decisiveTransport)/rules.travel+rules.graceRounds;
  return balance.timePressure/Math.max(1,window);
}

function campaignThreatAggregate(scores,balance=campaignThreatBalance){
  if(!scores.length)return campaignThreatSecured;
  const mean=scores.reduce((sum,score)=>sum+score,0)/scores.length;
  return campaignThreatRating(mean,balance);
}

function campaignRemainingThreatScores(sector,missions,balance){
  const completed=new Set(sector.resolved??sector.completed);
  const planets=new Map(sector.planets?.map(planet=>[planet.id,planet.biome]));
  const sequence=new Map(sector.missions.map((mission,index)=>[mission.id,index+1]));
  return missions.filter(mission=>!completed.has(mission.id)).map(mission=>
    campaignMissionThreat(mission,sequence.get(mission.id),planets.get(mission.planetId)??mission.biome,balance,false,sector.seed));
}

function campaignRemainingThreat(sector,missions=sector.missions,balance=campaignThreatBalance){
  return missions.length?campaignThreatAggregate(campaignRemainingThreatScores(sector,missions,balance),balance):null;
}

function campaignThreatIntel(sector,missions=sector.missions,balance=campaignThreatBalance){
  if(!missions.length)return {};
  const scores=campaignRemainingThreatScores(sector,missions,balance);
  return {threat:campaignThreatAggregate(scores,balance),
    peakThreat:scores.length?campaignThreatRating(Math.max(...scores),balance):undefined};
}

// Readiness compares supplied capability with the existing encounter score.
// Unit composition, support, objectives and fortress difficulty enter once,
// through campaignMissionThreat. This assessment never participates in rules.
const campaignReadinessBalance=freezeCombatBalance({
  baseline:16, armour:30, ordnance:17, systems:8, failedSystemPenalty:4,
  equipment:{shield:4,armour:2.5,systems:1,orbital:1.5}, equipmentLimit:10,
  reserveLimit:15, reserveContribution:6, reserveSupplies:.15,
  threatScale:.85,
  ratings:[
    {minimum:-Infinity,label:'CRITICAL RISK',color:'#ff8994'},
    {minimum:0,label:'UNDERSTRENGTH',color:'#ffd081'},
    {minimum:22,label:'PREPARED',color:'#75edff'},
    {minimum:47,label:'SUPERIOR',color:'#8eeeaf'}
  ]
});

function campaignReadinessUnit(run,seat,balance){
  const record=campaignChassisCarry(run,seat);
  if(!record)return null;
  const max=chassisMaxHealth(seat,checkpointCombatProfile(run.combatProfile));
  const armour=Math.max(0,Math.min(1,record.hp/max));
  if(!Number.isFinite(armour)||!armour)return null;
  const unit={...record,t:seat};
  const slots=loadouts[seat].map((_,index)=>index+1);
  const capacity=slots.reduce((total,slot)=>total+effectiveAmmoCapacity(unit,slot),0);
  const ammunition=slots.reduce((total,slot)=>total+(weaponMountOffline(unit,slot)?0:record.ammo[slot]),0)/Math.max(1,capacity);
  const equipment=Math.min(balance.equipmentLimit,Object.entries(balance.equipment).reduce((total,[id,value])=>
    total+(record.equipment[id]??0)*value,0));
  const failed=['power','targeting'].filter(id=>record.failedSystems?.includes(id)).length;
  const systems=Math.max(0,balance.systems-failed*balance.failedSystemPenalty);
  return {armour,ordnance:Math.max(0,Math.min(1,ammunition)),equipment,systems};
}

function campaignForceReadiness(run,sector,mission,selected=run?.activeChassis,balance=campaignReadinessBalance){
  if(!run||!mission||!sector?.missions||!sector.planets||
     (sector.resolved??sector.completed??[]).includes(mission.id))return null;
  const index=sector.missions.findIndex(candidate=>candidate.id===mission.id);
  const planet=sector.planets.find(body=>body.id===mission.planetId);
  if(index<0||!planet||!environmentDefinitions[planet.biome])return null;
  const seats=campaignRosterOrder(run).filter(seat=>campaignChassisAvailable(run,seat));
  const seat=seats.includes(selected)?selected:seats[0];
  if(seat===undefined)return null;
  const active=campaignReadinessUnit(run,seat,balance);
  if(!active)return null;
  const reserves=seats.filter(other=>other!==seat).reduce((total,other)=>{
    const unit=campaignReadinessUnit(run,other,balance);
    return unit?total+unit.armour*(balance.reserveContribution+
      balance.reserveSupplies*(unit.equipment+unit.ordnance*balance.ordnance)):total;
  },0);
  const threat=campaignMissionThreat(mission,index+1,planet.biome,campaignThreatBalance,false,sector.seed);
  const capability=balance.baseline+active.armour*balance.armour+active.ordnance*balance.ordnance+
    active.equipment+active.systems+Math.min(reserves,balance.reserveLimit);
  const score=capability-threat*balance.threatScale;
  if(!Number.isFinite(score))return null;
  const rating=balance.ratings.findLast(entry=>score>=entry.minimum);
  return {...rating,score,seat};
}
