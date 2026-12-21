'use strict';

// Intelligence estimates use production balance and mission data. Only these
// coefficients and thresholds tune the readout. They never tune deployment.
const campaignThreatBalance=freezeCombatBalance({
  ratings:[
    {minimum:0,label:'LOW',color:'#8eeeaf'},
    {minimum:19,label:'MODERATE',color:'#75edff'},
    {minimum:33,label:'HIGH',color:'#ffe58a'},
    {minimum:47,label:'SEVERE',color:'#ffb078'},
    {minimum:61,label:'EXTREME',color:'#ff8994'}
  ],
  peakShare:.72,
  unit:{count:7,armour:.017,attack:.11,weight:{light:0,medium:2,heavy:5,superheavy:8},electronic:5},
  ground:{armour:12,attack:11},
  air:{armour:.05,attack:.48},
  fortress:{base:22,armour:.027,attack:.18,shield:5,boss:12},
  objective:{assault:0,rescue:5,colony:4,convoy:5,commander:3,infrastructure:5,hold:6,joint:1,ambush:6,contested:3},
  protection:5,reinforcement:2.5,timePressure:34,holdRound:1,
  friendlySupport:6,gravity:3,wind:1.5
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

function campaignMissionThreat(mission,sequence,biome,balance=campaignThreatBalance) {
  const registry=phase3Forces,official=officialCombatBalance;
  const factions=mission.participants?.filter(entry=>entry.relation==='hostile').map(entry=>entry.id)??mission.factions;
  const hostile=factions?.length?factions:['crimson-dominion'];
  const count=mission.fortress?0:mission.mechs??1;
  const world=environmentDefinitions[mission.fortress?missionDefinitions.fortress.biome:biome];
  const rules=campaignObjectiveRules(mission.operation)??campaignObjectiveProfiles.assault;
  const familiar=Object.keys(official.arcade.mechs).filter(id=>id!=='leviathan'&&official.arcade.mechs[id].battle<=sequence);
  const unitWeight=(id,doctrine)=>{
    const unit=registry.enemyUnit(id);
    const weight=doctrine.weights[['light','medium','heavy'].indexOf(unit.weightClass)]??0;
    const role=Object.entries(doctrine.roles).find(([name])=>unit.role.includes(name))?.[1]??1;
    return weight*role;
  };
  const groups=hostile.map(faction=>{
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
  const average=key=>groups.reduce((sum,group)=>sum+group[key],0)/groups.length;
  const unitScore=count*(balance.unit.count+average('unit'))+
    Math.min(official.arcade.formation.heavy,count*average('heavy'))*balance.unit.weight.heavy+
    Math.min(official.arcade.formation.electronicWarfare,count*average('electronic'))*balance.unit.electronic;
  const tier=groundSupportTier(sequence);
  const groundCount=sequence<=2||rules.transports?1:sequence<=5?2:(tier.minimum+tier.maximum)/2;
  const supportScore=(mission.fortress?0:groundCount*average('ground'))+aircraftSupportRules.chance*average('air');
  const structures=mission.fortress?missionDefinitions.fortress.structures:[];
  const fortified=mission.fortress?balance.fortress.base+
    structures.reduce((total,defense)=>total+defense.hp*balance.fortress.armour+
      (defense.attack?.damage??0)*balance.fortress.attack,0)+
    (structures.some(defense=>defense.id==='shield')?balance.fortress.shield:0):0;
  const protectedCount=rules.props?.length??rules.rescueCount?.[0]??1;
  const protection=(rules.survivors??0)/protectedCount*balance.protection;
  const convoy=rules.transports?campaignConvoyInterceptionPressure(rules,balance):0;
  const timing=convoy+(rules.rounds??0)*balance.holdRound;
  const reinforcement=(rules.reinforcements?.length??0)*balance.reinforcement;
  const friendly=mission.participants?.some(entry=>entry.relation==='friendly')?balance.friendlySupport:0;
  const environment=world?Math.abs(world.gravity-1)*balance.gravity+(world.wind==='dynamic'?balance.wind:0):0;
  return Math.max(0,unitScore+supportScore+fortified+(mission.boss?balance.fortress.boss:0)+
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
  const peak=Math.max(...scores);
  return campaignThreatRating(peak*balance.peakShare+mean*(1-balance.peakShare),balance);
}

function campaignRemainingThreat(sector,missions=sector.missions,balance=campaignThreatBalance){
  if(!missions.length)return null;
  const completed=new Set(sector.completed);
  const planets=new Map(sector.planets?.map(planet=>[planet.id,planet.biome]));
  const sequence=new Map(sector.missions.map((mission,index)=>[mission.id,index+1]));
  return campaignThreatAggregate(missions.filter(mission=>!completed.has(mission.id)).map(mission=>
    campaignMissionThreat(mission,sequence.get(mission.id),planets.get(mission.planetId)??mission.biome,balance)),balance);
}
