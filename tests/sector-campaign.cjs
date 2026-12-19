'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({assert, URLSearchParams,location:{search:''}, library:require('../assets/campaign/sector-story-library-01.json')});
for(const file of ['environment-catalog','config','force-registry','voice-clips','story','campaign-content','strategic-chart','sector-campaign'])
  vm.runInContext(fs.readFileSync(__dirname+'/../js/'+file+'.js','utf8'),context);
vm.runInContext(`
const template=campaignGalaxy.sectors[0];
const original=generateSector(291,template,phase3Forces);
assert.deepEqual(original,generateSector(291,template,phase3Forces));
assert.notDeepEqual(original,generateSector(311,template,phase3Forces));
assert.equal(original.missions.length,5);
assert.equal(original.missions.at(-1).fortress,true);
assert.equal(original.missions.slice(0,-1).some(mission=>mission.fortress),false);
assert.equal(original.missions[0].briefing.category,'agricultural');
const sites=new Map(original.planets.map(site=>[site.id,site]));
const run={sector:original,length:5,route:original.missions.map(mission=>sites.get(mission.planetId).biome),
  environments:original.missions.map(mission=>mission.artwork)};
const save=(index)=>({campaign:run,mode:'campaign',round:index+1,biome:run.route[index],
  mission:original.missions[index].fortress?{type:'fortress'}:undefined});
assert.equal(validSectorCheckpoint({campaign:{route:['Highlands']}}),true);
assert.equal(completeSectorMission(original,original.missions[1]),false);
for(const [index,mission] of original.missions.entries()){
  const snapshot=save(index);
  assert.ok(validSectorCheckpoint(snapshot));
  assert.equal(campaignUsesFortress(run,index+1),mission.fortress);
  const loaded=JSON.parse(JSON.stringify(snapshot));
  assert.deepEqual(loaded.campaign.sector,original);
  assert.ok(validSectorCheckpoint(loaded));
  const loadedWorld=loaded.campaign.sector.planets.find(world=>world.id===mission.planetId);
  assert.deepEqual(planetVisual(loaded.campaign.sector,loadedWorld),planetVisual(original,sites.get(mission.planetId)));
  assert.ok(compatiblePlanetEnvironment(loadedWorld,mission,loaded.campaign.sector));
  loadedWorld.visual.seed^=1;
  assert.equal(validSectorCheckpoint(loaded),false);
  for(const world of loaded.campaign.sector.planets)delete world.visual;
  assert.ok(validSectorCheckpoint(loaded),'BUILD 0149 snapshots without an explicit visual profile are accepted');
  assert.ok(!validSectorCheckpoint({...snapshot,biome:'Frozen'}));
  assert.ok(mission.factions.length<=2);
  assert.ok(mission.factions.every(id=>original.presence.includes(id)));
  assert.equal(mission.briefing.text,sectorVoiceBriefings[mission.briefing.category][mission.briefing.variant]);
  assert.equal(completeSectorMission(original,mission),true);
  assert.equal(completeSectorMission(original,mission),false);
  const another=original.missions.slice(index+1).some(item=>item.planetId===mission.planetId);
  assert.equal(sites.get(mission.planetId).owner,another?mission.factions[0]:'player');
  assert.ok(validSectorCheckpoint(save(index)));
}
assert.ok(original.liberated);
assert.equal(sectorContinuation(original).view,'system-report');
const route=generateSector(291,template,phase3Forces);
completeSectorMission(route,route.missions[0]);
assert.equal(sectorContinuation(route).view,'system');
completeSectorMission(route,route.missions[1]);
assert.equal(sectorContinuation(route).view,'system-report');
route.missions[2].planetId=route.missions[1].planetId;
assert.equal(sectorContinuation(route).view,'system');
const branch=generateSector(291,template,phase3Forces);
assert.equal(nextSectorMission(branch,branch.systems[1].id),branch.missions[2]);
assert.equal(completeSectorMission(branch,branch.missions[3]),false);
assert.equal(completeSectorMission(branch,branch.missions[2]),true);
assert.equal(nextSectorMission(branch,branch.systems[0].id),branch.missions[0]);
assert.equal(nextSectorMission(branch,branch.systems[1].id),branch.missions[3]);
assert.equal(completeSectorMission(branch,branch.missions[0]),true);
assert.deepEqual(branch.completed,[branch.missions[2].id,branch.missions[0].id]);
campaign={environmentSeed:291};
selectCampaignSector(template);
const saved=campaign.sector;
assert.ok(completeSectorMission(saved,saved.missions[0]));
selectCampaignSector(library.sectors[1]);
assert.equal(campaign.sectorArchive[0],saved);
const supported=campaign.sector.missions[0];
assert.ok(validCampaignParticipants(supported));
const escort=supported.participants.find(faction=>faction.relation==='friendly');
assert.equal(campaignFactionRelation(escort.id,undefined,supported),'friendly');
assert.equal(campaignFactionRelation(escort.id,supported.owner,supported),'hostile');
const contestedMine=generateSector(291,library.sectors[0],phase3Forces);
const bystander=contestedMine.missions[0].participants.find(faction=>faction.relation==='neutral');
assert.equal(campaignFactionRelation(undefined,bystander.id,contestedMine.missions[0]),'neutral');
assert.ok(completeSectorMission(contestedMine,contestedMine.missions[0]));
assert.equal(contestedMine.planets[0].owner,null);
selectCampaignSector(template);
assert.equal(campaign.sector,saved);
assert.equal(campaign.sector.completed.length,1);
const occupation=strategyPoliticalControl([{id:'a',owner:'crimson-dominion',contested:true}],
  [{planetId:'a',factions:['crimson-dominion','helix-coalition']}]);
assert.deepEqual(occupation,{owner:'crimson-dominion',status:'Contested',presence:['helix-coalition']});
assert.equal(strategyPoliticalControl([{owner:'player'}]).status,'Liberated');
assert.equal(strategyPoliticalControl([{owner:null}]).status,'Independent');
assert.equal(strategyPoliticalControl([{owner:'helix-coalition',allied:true}]).status,'Allied');
const moonSector=Array.from({length:12},(_,seed)=>generateSector(seed,template,phase3Forces))
  .find(candidate=>candidate.planets.some(world=>world.kind==='moon'));
const {centers,routes}=strategySystemPositions(moonSector,moonSector.systems[0]);
const moon=centers.find(point=>point.planet.kind==='moon');
const parent=centers.find(point=>point.planet.id===moon.planet.parentId);
const orbit=routes.find(path=>path.x===parent.x&&path.y===parent.y);
assert.ok(Math.abs(((moon.x-orbit.x)/orbit.rx)**2+((moon.y-orbit.y)/orbit.ry)**2-1)<1e-12);
assert.ok(centers.every(point=>point.x>0&&point.x<100&&point.y>0&&point.y<100));
const factionRecords=Array.from({length:120},(_,i)=>({...foundingFactions[i%4],id:'faction-'+i,name:'Faction '+i}));
const largeRegistry=createForceRegistry({factions:factionRecords,units:enemyUnitDesigns,defaultRelationship:'hostile'});
const allPlanets=new Set(),allSystems=new Set(),allMissions=new Set(),seenFactions=new Set();
let planetCount=0;
for(let i=0;i<120;i++){
  const spec={...template,id:'sector-'+i,factions:[factionRecords[i].id,factionRecords[(i+1)%120].id]};
  const sector=generateSector(i,spec,largeRegistry);
  assert.equal(sector.presence.length,2);
  sector.presence.forEach(id=>seenFactions.add(id));
  planetCount+=sector.planets.length;
  sector.planets.forEach(planet=>allPlanets.add(planet.id));
  sector.systems.forEach(system=>allSystems.add(system.id));
  sector.missions.forEach(mission=>allMissions.add(mission.id));
}
assert.ok(planetCount>=480);
assert.deepEqual([allPlanets.size,allSystems.size,allMissions.size,seenFactions.size],[planetCount,240,600,120]);
`,context);
console.log('Sector seeds, objectives, faction limits, save snapshots, liberation, legacy compatibility and hundreds of planets across 120 factions passed.');
