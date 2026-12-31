'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''},
  report:process.argv.includes('--report'),
  definitions:['01','02'].flatMap(id=>require('../assets/campaign/sector-story-library-'+id+'.json').sectors)});
for(const file of ['environment-catalog','config','force-registry','combat-balance','campaign-mission-art',
  'campaign-objectives','voice-clips','story','campaign-content','sector-campaign','strategic-chart',
  'ground-vehicles','aircraft','missions','campaign-regions','campaign-threat']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'),context,{filename:file});
}
vm.runInContext(`
const W=1100;
const labels=campaignThreatBalance.ratings.map(rating=>rating.label);
const bucket=()=>Object.fromEntries(labels.map(label=>[label,0]));
const stats={seeds:128,sectors:bucket(),missions:bucket(),peak:bucket(),starts:{min:20,max:0},
  threatAgreement:{higherPeak:0,samePeak:0,lowMissions:0,extremeMissions:0,lowForce:0,extremeForce:0},
  firstMissions:bucket(),startingFactions:{},multiple:{border:0,deep:0,authoredBorder:0,authoredDeep:0,cooperative:0,single:0},
  territories:{},factions:{},tiers:{},examples:{low:null,moderate:null,mixed:null},bySector:{}};
const accumulate=(map,name)=>map[name]??={missions:0,units:0,heavy:0,electronic:0,vehicles:0,
  sorties:0,airChance:0,fortresses:0,fortification:0,reinforcements:0};
const means=entry=>{
  const {missions,units,heavy,electronic,vehicles,sorties,airChance,fortresses,fortification,reinforcements}=entry;
  const n=(value,count)=>count?Number((value/count).toFixed(3)):0;
  return {missions,unitsPerMission:n(units,missions),heavyShare:n(heavy,units),electronicShare:n(electronic,units),
    vehiclesPerMission:n(vehicles,missions),airEligible:n(sorties,missions),dispatchChanceWhenEligible:n(airChance,sorties),
    reinforcementsPerMission:n(reinforcements,missions),fortification:n(fortification,fortresses)};
};
campaignGalaxy.sectors.push(...definitions);
const reference=campaignGalaxy.sectors.map(definition=>generateSector(291,definition,phase3Forces));
const originalRandom=Math.random;
Math.random=()=>{throw Error('Regional generation must use the campaign seed');};
for(let sample=0;sample<stats.seeds;sample++){
  const seed=Math.imul(sample+1,0x9e3779b9)>>>0;
  let accessible=0;
  for(const [index,definition] of campaignGalaxy.sectors.entries()){
    const sector=generateSector(seed,definition,phase3Forces,true);
    const baseline=generateSector(seed,definition,phase3Forces);
    const preview=previewSector(seed,definition,phase3Forces,true,true);
    assert.deepEqual(sector.missions.map(mission=>[mission.id,mission.planetId,mission.mechs,mission.operation,mission.briefing,mission.artwork]),
      baseline.missions.map(mission=>[mission.id,mission.planetId,mission.mechs,mission.operation,mission.briefing,mission.artwork]));
    assert.deepEqual(sector.territory,preview.territory);
    assert.equal(JSON.stringify(sector.missions.map(mission=>mission.regional)),JSON.stringify(preview.missions.map(mission=>mission.regional)));
    const restored=JSON.parse(JSON.stringify(sector));
    const intel=campaignThreatIntel(sector);
    assert.deepEqual(intel,campaignThreatIntel(restored));
    const {threat,peakThreat}=intel;
    stats.sectors[threat.label]++;stats.peak[peakThreat.label]++;
    stats.threatAgreement[peakThreat.minimum>threat.minimum?'higherPeak':'samePeak']++;
    if(definition.available!==false&&['LOW','MODERATE'].includes(threat.label))accessible++;
    const record=stats.bySector[sector.id]??={scores:[],ratings:bucket()};
    record.ratings[threat.label]++;
    const scores=campaignRemainingThreatScores(sector,sector.missions,campaignThreatBalance);
    record.scores.push(scores.reduce((sum,score)=>sum+score,0)/scores.length);
    const onset=campaignRemainingThreat(sector,[sector.missions[0]]);
    stats.firstMissions[onset.label]++;
    if(['LOW','MODERATE'].includes(threat.label)){
      assert.ok(['LOW','MODERATE'].includes(onset.label)||sector.territory.tier>=2);
      if(definition.available!==false)stats.startingFactions[sector.territory.occupier]=(stats.startingFactions[sector.territory.occupier]??0)+1;
    }
    const territoryKey=sector.territory.owner??'independent';
    const territory=stats.territories[territoryKey]??={sectors:0,interior:0,border:0,stronghold:0,frontier:0,outpost:0,withinInfluence:0};
    territory.sectors++;territory[sector.territory.kind.toLowerCase()]++;
    const center=campaignFactionStrength(territoryKey).center,point=campaignTerritoryPositions.get(sector.id);
    if(center&&Math.hypot(center[0]-point.x,center[1]-point.y)<=campaignRegions.adjacency+campaignRegions.borderMargin)
      territory.withinInfluence++;
    if(peakThreat.label==='LOW')stats.examples.low??={seed,sector:sector.id};
    if(threat.label==='MODERATE'&&peakThreat.label==='MODERATE'&&scores.every(score=>campaignThreatRating(score).label==='MODERATE'))
      stats.examples.moderate??={seed,sector:sector.id};
    if(threat.label==='MODERATE'&&['HIGH','SEVERE','EXTREME'].includes(peakThreat.label))
      stats.examples.mixed??={seed,sector:sector.id,peak:peakThreat.label};
    const weakest=sector.missions[0];
    if(sector.territory.tier===0){
      assert.equal(weakest.regional.roster.length,1);
      assert.equal(phase3Forces.enemyUnit(weakest.regional.roster[0].id).weightClass,'light');
      assert.ok(weakest.regional.vehicles.length<=1&&weakest.regional.vehicles.every(vehicle=>['scouter','barrage'].includes(vehicle.id)));
      assert.deepEqual(weakest.regional.air,{});
    }
    for(const [offset,mission] of sector.missions.entries()){
      const plan=mission.regional;
      assert.ok(validCampaignRegionalPlan(mission),mission.id);
      if(plan.tier===0)assert.ok(plan.vehicles.length<=1&&plan.vehicles.every(vehicle=>['scouter','barrage'].includes(vehicle.id)),mission.id);
      if(plan.tier===1)assert.ok(plan.vehicles.length<=2&&plan.vehicles.every(vehicle=>['scouter','rampart','barrage'].includes(vehicle.id)),mission.id);
      assert.ok(mission.factions.every(id=>definition.factions.includes(id)||
        id===definition.stages[offset].assistance?.faction),mission.id);
      const scripted=definition.stages[offset].assistance||mission.operation?.kind==='contested';
      if(mission.factions.length===1)stats.multiple.single++;
      else if(mission.participants?.some(participant=>participant.relation!=='hostile'))stats.multiple.cooperative++;
      else if(scripted)stats.multiple[sector.territory.border?'authoredBorder':'authoredDeep']++;
      else stats.multiple[sector.territory.border?'border':'deep']++;
      const heavy=plan.roster.filter(unit=>phase3Forces.enemyUnit(unit.id).weightClass==='heavy').length;
      const ew=plan.roster.filter(unit=>phase3Forces.enemyUnit(unit.id).role==='electronic warfare').length;
      assert.ok(heavy<=1&&ew<=1,mission.id);
      if(mission.operation?.kind==='ambush')assert.ok(plan.roster.length+plan.vehicles.length<=6,mission.id);
      if(mission.operation?.kind==='convoy')assert.ok(plan.vehicles.length<=1,mission.id);
      const world=sector.planets.find(planet=>planet.id===mission.planetId);
      if(!mission.fortress&&world.biome==='Lunar frontier')assert.deepEqual(plan.air,{});
      const label=campaignThreatRating(scores[offset]).label;
      stats.missions[label]++;
      if(label==='LOW'||label==='EXTREME'){
        const name=label.toLowerCase();
        stats.threatAgreement[name+'Missions']++;
        stats.threatAgreement[name+'Force']+=campaignPlannedForceThreat(plan,campaignThreatBalance)+plan.fortification*Number(mission.fortress)*30;
      }
      const owning=mission.participants?.find(record=>record.relation==='hostile')?.id??mission.factions[0];
      const counts=[accumulate(stats.factions,owning),accumulate(stats.tiers,sector.territory.tier)];
      for(const entry of counts){
        entry.missions++;entry.units+=plan.roster.length;entry.heavy+=heavy;entry.electronic+=ew;
        entry.vehicles+=plan.vehicles.length;
        const value=plan.air[owning]?.chance??0;
        if(value){entry.sorties++;entry.airChance+=value;}
        if(mission.fortress){entry.fortresses++;entry.fortification+=plan.fortification;}
        entry.reinforcements+=plan.reinforcements.length;
      }
    }
    const peak=sector.missions[scores.indexOf(Math.max(...scores))];
    restored.completed.push(peak.id);
    assert.ok(campaignThreatIntel(restored).peakThreat.minimum<=peakThreat.minimum);
    restored.completed=restored.missions.map(mission=>mission.id);
    assert.equal(campaignThreatIntel(restored).threat.label,'SECURED');
    if(sample===0){
      assert.deepEqual(sector,generateSector(seed,definition,phase3Forces,true));
      const first=sector.missions[0],world=sector.planets.find(planet=>planet.id===first.planetId);
      const run={sector,territorialRules:campaignTerritoryVersion,length:sector.missions.length,route:sector.missions.map(item=>
        sector.planets.find(planet=>planet.id===item.planetId).biome),environments:sector.missions.map(item=>item.artwork)};
      assert.ok(validSectorCheckpoint({mode:'campaign',round:1,biome:world.biome,campaign:run}),first.id);
      first.regional.roster[0].id='not-a-unit';
      assert.equal(validSectorCheckpoint({mode:'campaign',round:1,biome:world.biome,campaign:run}),false);
    }
    assert.deepEqual(reference[index],generateSector(291,definition,phase3Forces));
  }
  stats.starts.min=Math.min(stats.starts.min,accessible);
  stats.starts.max=Math.max(stats.starts.max,accessible);
}
Math.random=originalRandom;
assert.equal(Object.values(stats.sectors).reduce((a,b)=>a+b),128*20);
assert.equal(Object.values(stats.missions).reduce((a,b)=>a+b),128*115);
assert.ok(stats.starts.min>=6,JSON.stringify(stats.starts));
assert.ok(stats.multiple.border>stats.multiple.deep*3);
assert.ok(stats.examples.low&&stats.examples.moderate&&stats.examples.mixed);
assert.ok(stats.tiers[4].vehicles/stats.tiers[4].missions>stats.tiers[0].vehicles/stats.tiers[0].missions);
assert.ok(stats.tiers[4].fortification/stats.tiers[4].fortresses>4*stats.tiers[0].fortification/stats.tiers[0].fortresses);
assert.ok(stats.threatAgreement.extremeForce/stats.threatAgreement.extremeMissions>
  2*stats.threatAgreement.lowForce/stats.threatAgreement.lowMissions);
for(const key of ['factions','tiers'])stats[key]=Object.fromEntries(Object.entries(stats[key]).map(([id,entry])=>[id,means(entry)]));
for(const record of Object.values(stats.bySector)){
  record.mean=Number((record.scores.reduce((sum,score)=>sum+score,0)/record.scores.length).toFixed(2));
  record.range=[Math.min(...record.scores),Math.max(...record.scores)].map(value=>Number(value.toFixed(2)));
  delete record.scores;
}
for(const name of ['low','extreme'])stats.threatAgreement[name+'Force']=Number((
  stats.threatAgreement[name+'Force']/stats.threatAgreement[name+'Missions']).toFixed(2));
if(report)console.log(JSON.stringify(stats,null,2));
console.log('128 seeded regional campaigns preserve authored missions, saves, force limits and accessible starting routes.');
`,context);

for(const file of ['fortress-installation-art','fortress-installations']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'),context,{filename:file});
}
vm.runInContext(`
{
  let distinctPeak=0,lowPeaks=0,moderatePeaks=0;
  const support=labels.map(label=>({label,encounters:0,before:0,after:0,types:{}}));
  for(let sample=0;sample<128;sample++){
    const seed=Math.imul(sample+1,0x9e3779b9)>>>0;
    const counts=bucket();
    for(const definition of campaignGalaxy.sectors){
      const version=campaignFortressRedistribution.version;
      const sector=generateSector(seed,definition,phase3Forces,true,undefined,undefined,version);
      const preview=previewSector(seed,definition,phase3Forces,true,true,version);
      const intel=campaignThreatIntel(sector);
      const worlds=new Map(sector.planets.map(planet=>[planet.id,planet.biome]));
      const original=sector.missions.map((mission,index)=>
        planCampaignVehicleSlots(mission,index+1,mission.regional,seed,worlds.get(mission.planetId),false));
      if(!original.some(slots=>slots.length)){
        for(const [index,mission] of sector.missions.entries()){
          original[index]=planCampaignVehicleSlots(mission,index+1,mission.regional,seed,worlds.get(mission.planetId),true);
          if(original[index].length)break;
        }
      }
      for(const [index,{regional:plan,id}] of sector.missions.entries()){
        const before=original[index],after=plan.vehicles;
        assert.deepEqual(after.map(unit=>unit.faction),before.map(unit=>unit.faction),id+' preserves every vehicle slot');
        assert.ok(after.filter(unit=>unit.id==='barrage').length<=1,id);
        assert.ok(after.every(unit=>phase3Forces.canField(unit.faction,unit.id)),id);
        if(!before.some(unit=>phase3Forces.canField(unit.faction,'barrage')))continue;
        const record=support[plan.tier];
        record.encounters++;
        record.before+=Number(before.some(unit=>unit.id==='barrage'));
        record.after+=Number(after.some(unit=>unit.id==='barrage'));
        for(const {id} of after)record.types[id]=(record.types[id]??0)+1;
      }
      counts[intel.threat.label]++;
      assert.equal(intel.threat.label,labels[sector.territory.tier]);
      assert.deepEqual(intel,campaignThreatIntel(preview));
      assert.equal(JSON.stringify(sector.missions.map(mission=>mission.regional)),
        JSON.stringify(preview.missions.map(mission=>mission.regional)));
      const scores=campaignRemainingThreatScores(sector,sector.missions,campaignThreatBalance);
      assert.equal(intel.peakThreat.label,campaignThreatRating(Math.max(...scores)).label);
      if(intel.threat.label!==intel.peakThreat.label)distinctPeak++;
      if(intel.peakThreat.label==='LOW')lowPeaks++;
      if(intel.peakThreat.label==='MODERATE')moderatePeaks++;
      assert.ok(sector.missions.every(mission=>Number.isFinite(mission.regional?.accuracy)&&validCampaignRegionalPlan(mission)));
    }
    assert.deepEqual(Object.values(counts),[6,5,4,3,2]);
  }
  assert.ok(distinctPeak>0&&lowPeaks>0&&moderatePeaks>0);
  const rates=support.map(record=>record.after/record.encounters);
  assert.ok(support.every(record=>record.after>record.before));
  assert.ok(rates.slice(0,2).every(rate=>rate>.08&&rate<.30));
  assert.ok(rates[2]>.30&&rates[3]>rates[2]&&rates[4]>rates[3]&&rates[4]>.60);
  assert.deepEqual(new Set(support.flatMap(record=>Object.keys(record.types))),new Set(groundVehicleIds));
  for(const {label,encounters,before,after,types} of support)
    console.log(label+' Barrage '+(100*before/encounters).toFixed(1)+'% → '+(100*after/encounters).toFixed(1)+'% (n='+encounters+'), vehicles '+JSON.stringify(types));
  console.log('128 new campaigns have 6 Low, 5 Moderate, 4 High, 3 Severe and 2 Extreme sectors. Preview, deployed plans and separate peak ratings agree.');
}
`,context);

vm.runInContext(`
{
  const definition=campaignGalaxy.sectors.find(entry=>entry.id==='breadbasket');
  const samples=[];
  for(let seed=0;seed<64;seed++){
    const sector=generateSector(seed,definition,phase3Forces,true);
    assert.ok(sector.missions.some(mission=>mission.regional.vehicles.length));
    samples.push(sector.missions[0].regional.vehicles.length);
  }
  const frequency=samples.reduce((total,count)=>total+count,0)/samples.length;
  assert.ok(frequency>.35&&frequency<.8,'Low opening reconnaissance '+frequency);
  const sector=generateSector(3,definition,phase3Forces,true);
  const saved=JSON.parse(JSON.stringify(sector));
  for(const mission of saved.missions){delete mission.regional.vehicleVersion;mission.regional.vehicles=[];}
  const excluded=new Set(saved.missions.slice(0,2).map(mission=>mission.id));
  const before=JSON.parse(JSON.stringify(saved.missions));
  reviseCampaignVehiclePlans(saved.missions,saved.seed,excluded);
  assert.deepEqual(saved.missions.slice(0,2),before.slice(0,2));
  assert.ok(saved.missions.slice(2).some(mission=>mission.regional.vehicles.length));
  for(const [index,mission] of saved.missions.entries()){
    const {vehicleVersion,vehicles,...rest}=mission.regional;
    const {vehicles:priorVehicles,...legacy}=before[index].regional;
    assert.deepEqual(rest,legacy);
  }
  // A prior version already committed the number and ownership of its slots.
  const versionOne=JSON.parse(JSON.stringify(sector));
  for(const [index,mission] of versionOne.missions.entries()){
    mission.regional.vehicleVersion=1;
    mission.regional.vehicles=planCampaignVehicleSlots(mission,index+1,mission.regional,sector.seed,undefined,false);
    assert.ok(validCampaignRegionalPlan(mission));
  }
  const versionOneBefore=JSON.parse(JSON.stringify(versionOne.missions));
  reviseCampaignVehiclePlans(versionOne.missions,sector.seed,excluded);
  assert.deepEqual(versionOne.missions.slice(0,2),versionOneBefore.slice(0,2));
  for(const [index,mission] of versionOne.missions.entries()){
    assert.deepEqual(mission.regional.vehicles.map(unit=>unit.faction),
      versionOneBefore[index].regional.vehicles.map(unit=>unit.faction));
    assert.deepEqual(mission.regional.threatVehicles,versionOneBefore[index].regional.threatVehicles);
  }
  const upgraded=JSON.stringify(saved);
  reviseCampaignVehiclePlans(saved.missions,saved.seed,excluded);
  assert.equal(JSON.stringify(saved),upgraded);
  console.log('Low-threat opening vehicles in '+samples.filter(Boolean).length+'/64 sectors; unplayed migration preserved completed encounters and the active plan.');
}
`,context);
