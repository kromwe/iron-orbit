'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({assert, reportFortressAudit:report=>console.log(
  'Fortress artwork audit: '+report.used+' of '+report.available+' candidates compatible with '+report.missionCount+
  ' current missions; '+report.repeated+' repeats required. All six authored archetypes and deterministic briefings passed.'), URLSearchParams,location:{search:''}, library:require('../assets/campaign/sector-story-library-01.json'), library02:require('../assets/campaign/sector-story-library-02.json')});
for(const file of ['environment-catalog','config','force-registry','campaign-mission-art','campaign-objectives','voice-clips','story','combat','campaign-content','strategic-chart','sector-campaign'])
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
assert.ok(sectorMissionAvailable(original,original.missions[1]));
assert.equal(sectorMissionAvailable(original,original.missions.at(-1)),false);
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
  assert.equal(completeSectorMission(original,mission,true),true);
  assert.equal(completeSectorMission(original,mission,true),false);
  const another=original.missions.slice(index+1).some(item=>item.planetId===mission.planetId);
  assert.equal(sites.get(mission.planetId).owner,another?mission.factions[0]:'player');
  assert.ok(validSectorCheckpoint(save(index)));
}
assert.ok(original.liberated);
assert.equal(sectorContinuation(original).view,'galaxy');
const route=generateSector(291,template,phase3Forces);
completeSectorMission(route,route.missions[0]);
assert.equal(sectorContinuation(route).view,'system');
completeSectorMission(route,route.missions[1]);
assert.equal(sectorContinuation(route).view,'sector');

const branch=generateSector(291,template,phase3Forces);
assert.equal(nextSectorMission(branch,branch.systems[1].id),branch.missions[2]);
assert.ok(sectorMissionAvailable(branch,branch.missions[3]));
assert.equal(completeSectorMission(branch,branch.missions[3]),true);
assert.equal(completeSectorMission(branch,branch.missions[2]),true);
assert.equal(nextSectorMission(branch,branch.systems[0].id),branch.missions[0]);
assert.equal(nextSectorMission(branch,branch.systems[1].id),undefined);
assert.equal(completeSectorMission(branch,branch.missions[0]),true);
assert.deepEqual(branch.completed,[branch.missions[3].id,branch.missions[2].id,branch.missions[0].id]);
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
const c=Math.cos(orbit.tilt),s=Math.sin(orbit.tilt),dx=moon.x-orbit.x,dy=moon.y-orbit.y;
assert.ok(Math.abs(((dx*c+dy*s)/orbit.rx)**2+((-dx*s+dy*c)/orbit.ry)**2-1)<1e-12);
assert.ok(centers.every(point=>Number.isFinite(point.x)&&Number.isFinite(point.y)));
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

vm.runInContext(`
const cardinal=[[1,0],[0,1],[-1,0],[0,-1]];
const diagonals=[[1,1],[-1,1],[-1,-1],[1,-1]];
const base={x:415,y:237,available:true};
const landmarks=[
  {x:566,y:226,available:true},{x:402,y:338,available:true},
  {x:285,y:215,available:true},{x:457,y:97,available:true},
  {x:505,y:329,available:true},{x:349,y:310,available:true},
  {x:323,y:138,available:true},{x:503,y:161,available:true}
];
const unavailable={x:419,y:245,available:false};
for(const [index,[dx,dy]] of [...cardinal,...diagonals].entries())
  assert.equal(strategyDestination([base,unavailable,...landmarks],base,dx,dy),landmarks[index]);
assert.equal(strategyDestination([base,unavailable,landmarks[0]],landmarks[0],1,0),undefined,'no wrapping across the chart');

function verifyReachable(points,directions){
  const available=points.filter(point=>point.available);
  for(const first of available){
    const seen=new Set([first]),pending=[first];
    for(const point of pending)for(const [dx,dy] of directions){
      const next=strategyDestination(points,point,dx,dy);
      if(next&&!seen.has(next)){
        seen.add(next);
        pending.push(next);
      }
    }
    assert.equal(seen.size,available.length);
  }
}
for(const [width,height] of [[1280,800],[1920,1080]]){
  for(const count of [12,50,100]){
    const records=Array.from({length:count},(_,index)=>({id:'spatial-sector-'+index}));
    const placements=strategySpread('galaxy',records);
    assert.deepEqual(placements,strategySpread('galaxy',JSON.parse(JSON.stringify(records))));
    assert.deepEqual(placements.slice(0,12),strategySpread('galaxy',records.slice(0,12)),
      'expanding the existing catalog leaves its first sectors in place');
    assert.equal(new Set(placements.map(point=>point.x)).size,count);
    assert.equal(new Set(placements.map(point=>point.y)).size,count);
    const points=placements.map(({x,y},index)=>({x:x*width/100,y:y*height/100,available:index%7!==6}));
    verifyReachable(points,cardinal);
  }
  const definitions=[template,...library.sectors];
  verifyReachable(strategySpread('galaxy',definitions).map(({x,y},index)=>({
    x:x*width/100,y:y*height/100,available:definitions[index].available!==false
  })),cardinal);
}
const limit={x:22,y:18,w:1236,h:764};
const point={x:1186,y:229,radius:22,box:{x:1164,y:207,w:44,h:44}};
const hud={x:1077,y:85,w:180,h:95};
const placed=strategyCaptionPosition(point,{w:188,h:38},limit,[point.box,hud],[]);
assert.ok(placed&&placed.box.x+placed.box.w<=limit.x+limit.w&&!strategyIntersects(placed.box,hud));
assert.ok(!strategyLineHits(placed.a,placed.b,hud));
const clustered=[
  {x:461,y:341,radius:22},{x:606,y:346,radius:22},{x:565,y:436,radius:22},
  {x:525,y:502,radius:22},{x:709,y:434,radius:22}
];
const clusterObstacles=clustered.map(point=>{
  point.obstacle={x:point.x-26,y:point.y-26,w:52,h:52,marker:{x:point.x,y:point.y,radius:26}};
  return point.obstacle;
});
const dimensions=new Map(clustered.map((point,index)=>[point,{w:150+index*10,h:42}]));
const packed=strategyPackCallouts(clustered,dimensions,limit,[hud,...clusterObstacles],()=>true,true);
assert.equal(packed.size,clustered.length);
const leaders=[...packed.values()];
assert.ok(leaders.every((leader,index)=>leader.length<65&&
  leaders.slice(index+1).every(other=>!strategyCalloutsConflict(leader,other))));
assert.deepEqual(strategyPackCallouts(clustered,dimensions,limit,[hud,...clusterObstacles],()=>true,true),packed);

`,context);
console.log('Irregular cardinal and diagonal destinations, unavailable markers, no wrapping, stable placement, label bounds and reachability at 12, 50 and 100 sectors passed.');

vm.runInContext(`
const definitions=[...campaignGalaxy.sectors,...library.sectors];
campaignGalaxy.sectors.push(...library.sectors);
const layouts=new Set(),regionalFrames=new Set(),stellarNames=new Set(),orbitalPlanes=new Set();
let binaryCount=0,sceneryCount=0,missionCount=0;
for(const definition of definitions){
  const sector=generateSector(147,definition,phase3Forces);
  const geography=strategySectorGeography(sector);
  assert.equal(geography.systems.length,definition.systems.length);
  assert.equal(geography.routes.length,definition.routes.length);
  layouts.add(JSON.stringify(geography.systems.map(({x,y})=>[x,y])));
  regionalFrames.add(JSON.stringify([geography.chart.background,geography.chart.frame]));
  for(const system of geography.systems){
    assert.ok(!stellarNames.has(system.name));
    stellarNames.add(system.name);
    if(!sector.systems.some(record=>record.id===system.id)){
      assert.equal(nextSectorMission(sector,system.id),undefined,'Survey stars never unlock a mission');
      continue;
    }
    const layout=strategySystemPositions(sector,system);
    assert.deepEqual(layout,strategySystemPositions(JSON.parse(JSON.stringify(sector)),system));
    for(const [width,height] of [[1280,800],[1112,834],[1920,1080]]){
      const frame=strategySystemFrame(layout,width,height,110,height*.78);
      const objects=[...layout.stars,...layout.centers];
      assert.ok(layout.stars[0].diameter>Math.max(...layout.centers.map(body=>body.diameter))*1.35);
      for(const [index,body] of objects.entries()){
        assert.ok(objects.slice(index+1).every(other=>
          Math.hypot(body.x-other.x,body.y-other.y)>=body.radius+other.radius+4.99));
        assert.ok(frame.x+(body.x-body.radius)*frame.scale>=0&&frame.x+(body.x+body.radius)*frame.scale<=width);
      }
      for(const orbit of layout.routes)for(let i=0;i<72;i++){
        const point=strategyOrbitPoint(orbit,i*Math.PI/36);
        const x=frame.x+point.x*frame.scale,y=frame.y+point.y*frame.scale;
        assert.ok(x>=0&&x<=width&&y>=109.99&&y<=height*.78+.01);
      }
    }
    assert.equal(layout.stars.length,system.companion?2:1);
    if(system.companion)binaryCount++;
    orbitalPlanes.add(layout.routes[0].tilt);
    for(const {planet} of layout.centers.filter(({planet})=>planet.decorative)){
      sceneryCount++;
      assert.ok(!sector.planets.some(world=>world.id===planet.id));
    }
    assert.ok(sector.planets.filter(world=>world.systemId===system.id).every(world=>
      layout.centers.some(({planet})=>planet.id===world.id)));
  }

  const legacy=JSON.parse(JSON.stringify(sector));
  legacy.systems[0]={...legacy.systems[0],name:'The Approach',x:29,y:59,visited:true};
  const chart=strategySectorGeography(legacy);
  assert.equal(chart.systems.find(system=>system.id===legacy.systems[0].id).name,definition.systems[0].name);
  assert.equal(legacy.systems[0].visited,true);
  assert.deepEqual(legacy.missions,sector.missions);
  missionCount+=legacy.missions.length;
}
assert.equal(missionCount,53);
assert.equal(layouts.size,12);
assert.equal(regionalFrames.size,12);
assert.equal(orbitalPlanes.size,24);
assert.ok(binaryCount>=4&&sceneryCount>=12);
`,context);
console.log('All 12 astronomical regions, stable orbit orientations, display-only scenery, binaries and 53 existing missions passed.');

vm.runInContext(`
{
globalThis.document={activeElement:null};
const point=(x,y,available=true)=>{
  const destination={x,y,available};
  destination.element={focus(){document.activeElement=this;strategyLayout.selected=destination;}};
  return destination;
};
const start=point(200,110), below=point(220,270), left=point(85,232), survey=point(230,340,false);
strategyLayout={points:[start,below,left,survey]};
start.element.focus();
strategyMoveFocus(0,1);
assert.equal(document.activeElement,below.element,'Down reaches the next available map destination');
strategyMoveFocus(1,1);
assert.equal(document.activeElement,below.element,'Diagonal input at a map edge does not enter the footer');
strategyMoveFocus(0,1);
assert.equal(document.activeElement,below.element,'Repeated Down at the edge stays on the map');
strategyMoveFocus(-1,0);
assert.equal(document.activeElement,left.element,'Spatial navigation stays on chart points');
}
`,context);
console.log('Spatial navigation stays within available map destinations.');

vm.runInContext(`
{
  const all=[...campaignGalaxy.sectors,...library02.sectors];
  const coordinates=strategySpread('galaxy',all);
  assert.deepEqual(coordinates.slice(0,12),strategySpread('galaxy',campaignGalaxy.sectors));
  for(const [width,height] of [[1280,800],[1112,834],[1920,1080]]){
    const points=coordinates.map(({x,y})=>({x:x*width/100,y:y*height/100,available:true}));
    verifyReachable(points,cardinal);
  }
  const definition=library02.sectors.find(item=>item.id==='shattered-veil');
  const snapshot=generateSector(151,definition,phase3Forces);
  const opening=snapshot.missions[0];
  assert.equal(opening.participants.length,2);
  assert.equal(opening.factionStance,'hostile');
  assert.ok(completeSectorMission(snapshot,opening));
  const roundTrip=JSON.parse(JSON.stringify(snapshot));
  assert.equal(roundTrip.planets.find(world=>world.id===opening.planetId).owner,null);
  assert.equal(roundTrip.missions[0].aftermath.effect,'communications-restored');
  for(const system of roundTrip.systems){
    const next=nextSectorMission(roundTrip,system.id);
    assert.ok(next&&!roundTrip.completed.includes(next.id));
  }
}
`,context);
console.log('All 20 sectors remain directionally reachable and new independent outcomes survive the checkpoint round trip.');

vm.runInContext(`
const worldA={id:'test/a',systemId:'test/system',owner:'crimson-dominion'};
const worldB={id:'test/b',systemId:'test/system',owner:'crimson-dominion'};
const sorties=[
  {id:'test/one',planetId:worldA.id,factions:['crimson-dominion'],aftermath:{effect:'communications-restored'}},
  {id:'test/two',planetId:worldA.id,factions:['crimson-dominion']},
  {id:'test/three',planetId:worldB.id,factions:['crimson-dominion']}
];
const operationSector={planets:[worldA,worldB],missions:sorties,completed:[],liberated:false};
campaign={sector:operationSector,lostChassis:[]};
enterPlanetaryOperation(campaign,worldA.id);
campaign.lostChassis.push(0);
const t=3;
const damaged={t,ai:false,hp:37,credits:112,angle:34,power:19,ammoUpgrades:{1:1},
  ammo:arsenal({t}).map((weapon,slot)=>slot===1?0:weapon[3]),equipment:equipmentInventory(),
  failedSystems:['port','targeting'],systemBands:3,jetDamage:1,energyShield:{step:3,version:2}};
damaged.equipment.armour=0;
rememberCampaignChassis(damaged);
assert.equal(campaignChassisCarry(campaign,t).hp,37);
assert.equal(campaignChassisCarry(campaign,t).ammo[1],0);
assert.equal(campaignChassisCarry(campaign,t).energyShield.step,3);
assert.equal(campaign.roster[t].equipment.armour,0);
assert.ok(completeSectorMission(operationSector,sorties[0]));
assert.equal(campaignPlanetSupportDelay(operationSector,sorties[1]),1);
assert.equal(applyPlanetaryRefit(campaign,operationSector,sorties[0]),false);
assert.deepEqual(sectorContinuation(operationSector),{
  view:'missions',planetId:worldA.id,systemId:worldA.systemId,missionId:sorties[1].id
});
const interleaved={...operationSector,missions:[sorties[0],sorties[2],sorties[1]],completed:[sorties[0].id]};
assert.equal(nextSectorMission(interleaved,worldA.systemId),sorties[2]);
assert.ok(completeSectorMission(interleaved,sorties[2]));
assert.ok(completeSectorMission(interleaved,sorties[1]));
assert.equal(completeSectorMission(interleaved,sorties[2]),false);
assert.equal(sectorContinuation(interleaved).view,'galaxy');
enterPlanetaryOperation(campaign,worldB.id);
campaign.roster[t].hp=20;
rememberCampaignChassis({...damaged,hp:20,energyShield:{step:5,version:2},
  ammo:damaged.ammo.map((count,slot)=>slot===2?0:count)});
enterPlanetaryOperation(campaign,worldA.id);
assert.equal(campaign.roster[t].hp,20,'Travel cannot heal damage from another planet');
assert.equal(campaignChassisCarry(campaign,t).ammo[2],0);
assert.equal(campaignChassisCarry(campaign,t).energyShield.step,5);
assert.deepEqual(campaign.lostChassis,[0]);
assert.equal(campaign.roster[t].equipment.armour,0);
assert.deepEqual(campaign.roster[t].failedSystems,['port','targeting']);
const reserveType=4;
const reserveEquipment={...equipmentInventory(),shield:3,armour:2,orbital:2};
rememberCampaignChassis({...damaged,t:reserveType,hp:55,ammoUpgrades:{},ammo:arsenal({t:reserveType}).map(w=>w[3]),
  failedSystems:[],energyShield:undefined,equipment:reserveEquipment});
const active=campaignChassisCarry(campaign,t),other=campaignChassisCarry(campaign,reserveType);
other.equipment.shield--;
other.ammo[1]--;
other.ammoUpgrades[1]=1;
rememberCampaignChassis({...other,t:reserveType});
assert.equal(active.equipment.armour,0);
assert.equal(campaignChassisCarry(campaign,t).ammo[1],0);
assert.deepEqual(campaignChassisCarry(campaign,t).ammoUpgrades,{1:1});
assert.deepEqual(campaignChassisCarry(campaign,reserveType).equipment,{...reserveEquipment,shield:2});
assert.equal(campaignChassisCarry(campaign,reserveType).hp,55);
assert.deepEqual(campaignChassisCarry(JSON.parse(JSON.stringify(campaign)),reserveType),campaignChassisCarry(campaign,reserveType));
const savedRoster=JSON.stringify(campaign.roster);
for(let i=0;i<3;i++){
  campaignChassisCarry(campaign,t);
  campaignChassisCarry(campaign,reserveType);
}
assert.equal(JSON.stringify(campaign.roster),savedRoster,'Selection does not write or duplicate equipment');

assert.ok(validPlanetaryOperations(JSON.parse(JSON.stringify(campaign))));
assert.ok(completeSectorMission(operationSector,sorties[1]));
assert.deepEqual(sectorContinuation(operationSector),{
  view:'system',planetId:worldB.id,systemId:worldB.systemId,missionId:sorties[2].id
});
assert.equal(worldA.owner,'player');
assert.ok(applyPlanetaryRefit(campaign,operationSector,sorties[1]));
assert.deepEqual(campaign.lostChassis,[0]);
assert.equal(campaignChassisCarry(campaign,0),undefined);
for(const ledger of ['roster','combatStores','capacityRewards'])assert.equal(campaign[ledger]?.[0],undefined);
assert.equal(campaign.roster[t].hp,chassisMaxHealth(t,checkpointCombatProfile(campaign.combatProfile)));
assert.equal(campaign.roster[t].failedSystems,undefined);
assert.equal(campaign.roster[t].equipment.armour,equipmentConfig.armour.start);
assert.deepEqual(campaignChassisCarry(campaign,t).ammoUpgrades,{1:1});
assert.equal(campaignChassisCarry(campaign,t).energyShield,undefined,'An unshielded refitted chassis omits the active shield field from checkpoints.');
campaign=JSON.parse(JSON.stringify(campaign));
campaign.roster[t].equipment.armour=0;
assert.equal(applyPlanetaryRefit(campaign,campaign.sector,campaign.sector.missions[1]),false);
assert.equal(campaign.roster[t].equipment.armour,0);
assert.ok(validPlanetaryOperations(campaign));
enterPlanetaryOperation(campaign,worldB.id);
assert.equal(campaign.roster[t].hp,chassisMaxHealth(t,checkpointCombatProfile(campaign.combatProfile)));
assert.deepEqual(campaign.lostChassis,[0],'Travel and refits both preserve permanent losses');
const legacy=JSON.parse(JSON.stringify(campaign));
delete legacy.inventoryVersion;
legacy.activeChassis=t;
legacy.operationEquipment={...equipmentInventory(),armour:0,shield:3};
delete legacy.refittedPlanets;
delete legacy.sector.operationAssignments;
legacy.operations={[worldA.id]:{roster:{[t]:{...legacy.roster[t],hp:27,failedSystems:['targeting']}},lostChassis:[2]}};
const legacyMissionIds=legacy.sector.missions.map(mission=>[mission.id,mission.planetId]);
migrateCampaignOperations(legacy);
assert.equal(legacy.sector.operationAssignments,0);
assert.deepEqual(legacy.sector.missions.map(mission=>[mission.id,mission.planetId]),legacyMissionIds);
assert.deepEqual(legacy.lostChassis,[0,2]);
assert.equal(legacy.roster[t].hp,27);
assert.equal(legacy.operations,undefined);
assert.equal(legacy.roster[t].equipment.armour,0);
assert.equal(legacy.roster[t].equipment.shield,3);
assert.equal(legacy.roster[reserveType].equipment.shield,0,'Shared equipment is assigned once, to the recorded carrier');
assert.equal(legacy.operationEquipment,undefined);
const migratedRoster=JSON.stringify(legacy.roster);
migrateCampaignOperations(legacy);
assert.equal(JSON.stringify(legacy.roster),migratedRoster);

assert.equal(campaignChassisCarry(legacy,2),undefined);
assert.equal(applyPlanetaryRefit({...legacy,lostChassis:[0,1,2,3,4,5]},operationSector,sorties[1]),false);

`,context);
console.log('Planetary damage, individual equipment, archived reserves, consequences, refit and checkpoint deduplication passed.');

vm.runInContext(`
{
  const sector=generateSector(291,campaignGalaxy.sectors[0],phase3Forces);
  const first=sector.planets.find(world=>world.id===sector.missions[0].planetId);
  const system=sector.systems.find(entry=>entry.id===first.systemId);
  assert.equal(availableCampaignView('missions',sector,system,first),'missions');
  assert.equal(completeSectorMission(sector,sector.missions[0]),true);
  assert.equal(availableCampaignView('missions',sector,system,first),'system');
  assert.equal(availableCampaignView('briefing',sector,system,first),'system');
  assert.equal(completeSectorMission(sector,sector.missions[1]),true);
  assert.equal(availableCampaignView('system',sector,system),'sector');
  assert.equal(availableCampaignView('system-report',sector,system),'system-report');
  for(const mission of sector.missions.slice(2))assert.ok(completeSectorMission(sector,mission,true));
  assert.ok(sector.liberated);
  assert.equal(availableCampaignView('sector',sector),'galaxy');
  const required=[{id:sector.id},{id:'other'},{id:'survey',available:false}];
  const run={sector,liberatedSectors:[sector.id,'survey','historical']};
  assert.equal(campaignLiberationProgress(run,required).victory,false);
  const loaded=JSON.parse(JSON.stringify({...run,sectorArchive:[{id:'other',liberated:true}]}));
  const progress=campaignLiberationProgress(loaded,required);
  assert.deepEqual([progress.count,progress.total,progress.victory],[2,2,true]);
}
`,context);
console.log('Completed navigation tiers normalize legacy routes, and victory requires all playable sectors.');

vm.runInContext(fs.readFileSync(__dirname+'/../js/storage.js','utf8'),context);
vm.runInContext(`
const stored=new Map();
let writeDenied=false;
const localStorage={
  getItem:key=>stored.get(key)??null,
  setItem:(key,value)=>{if(writeDenied)throw Error('storage quota');stored.set(key,value);}
};
const start=generateSector(147,campaignGalaxy.sectors[0],phase3Forces);
const destinations=new Map(start.planets.map(world=>[world.id,world]));
const initial={environmentSeed:147,length:start.missions.length,sector:start,route:start.missions.map(mission=>destinations.get(mission.planetId).biome),
  environments:start.missions.map(mission=>mission.artwork),choices:[],lostChassis:[]};
campaign=initial;
assert.equal(readCheckpoint('campaign').state,undefined);
assert.ok(saveStrategicCampaign({view:'galaxy'}));
const firstSave=readCheckpoint('campaign').raw;
assert.equal(readCheckpoint('campaign').state.view,'galaxy');
assert.ok(!stored.has(manualSaveKey));
initial.lostChassis.push(3);
assert.equal(completeSectorMission(start,start.missions[0]),true);
const result=campaignResultDestination(initial,start.missions[0]);
assert.ok(saveStrategicCampaign(result));
assert.deepEqual(readCheckpoint('campaign').state.campaign.lostChassis,[3]);
assert.equal(readCheckpoint('campaign').state.view,result.view);
assert.equal(readCheckpoint('campaign').state.system,result.systemId);
const good=readCheckpoint('campaign').raw;
writeDenied=true;
assert.equal(saveStrategicCampaign({view:'galaxy'}),false);
assert.equal(readCheckpoint('campaign').raw,good);
writeDenied=false;
assert.equal(writeCampaignCheckpoint({mode:'campaign',strategic:true}),false);
assert.equal(readCheckpoint('campaign').raw,good);
stored.set(manualSaveKey,firstSave);
assert.equal(readCheckpoint('campaign').raw,good);
stored.set(campaignSaveKey,'{unavailable');
assert.equal(readCheckpoint('campaign').raw,firstSave);
assert.equal(readCheckpoint('arcade').state,undefined);
const playable=JSON.parse(firstSave);
const historical={...playable,view:'campaign-defeat',
  campaign:{...playable.campaign,lostChassis:types.map((_,index)=>index)}};
stored.set(campaignSaveKey,JSON.stringify(historical));
assert.ok(readCheckpoint('campaign').defeated,'Legacy exhausted roster supersedes the earlier manual save');
assert.equal(readCheckpoint('campaign').state,undefined);
assert.ok(saveStrategicCampaign({view:'galaxy'},true));
assert.ok(readCheckpoint('campaign').state);
initial.lostChassis=types.map((_,index)=>index);
assert.ok(persistCampaignDefeat());
assert.ok(readCheckpoint('campaign').defeated,'Terminal record supersedes the earlier manual save');
assert.equal(readCheckpoint('campaign').state,undefined);
assert.equal(applyCheckpoint({state:playable,raw:firstSave}),false);
assert.equal(writeCampaignCheckpoint(playable),false,'A stale campaign cannot overwrite terminal defeat');
localStorage.setItem(campaignSaveKey,JSON.stringify({mode:'campaign',strategic:true,view:'campaign-victory',campaign:{progression:{terminal:'victory'}}}));
assert.equal(readCheckpoint('campaign').completed,true,'An outdated terminal save supersedes earlier playable data');
assert.equal(writeCampaignCheckpoint(playable),false);
localStorage.setItem(campaignSaveKey,JSON.stringify({mode:'campaign',campaign:{progression:{terminal:'defeat'}}}));
assert.equal(readCheckpoint('campaign').defeated,true,'A terminal marker survives payload schema changes');
assert.ok(writeCampaignCheckpoint(playable,true),'Starting a fresh run replaces the terminal record');
assert.deepEqual(readCheckpoint('campaign').state.campaign.lostChassis,[]);
`,context);
console.log('Campaign creation, next-map persistence, terminal defeat, legacy recovery and failed-write protection passed.');

vm.runInContext(fs.readFileSync(__dirname+'/../js/campaign-progression.js','utf8'),context);
vm.runInContext(`
{
  const sector=generateSector(308,campaignGalaxy.sectors[0],phase3Forces);
  const plan={sector,lostChassis:[],combatProfile:'standard',length:sector.missions.length,
    route:sector.missions.map(mission=>sector.planets.find(planet=>planet.id===mission.planetId).biome),
    environments:sector.missions.map(mission=>mission.artwork)};
  const first=sector.missions[0];
  first.operation={kind:'convoy'};
  createCampaignProgression(plan);
  assert.deepEqual(plan.progression.owned,[0]);
  assert.equal(campaignTutorialPending(plan),true);
  assert.equal(finishCampaignTutorial(plan,'failed'),false);
  assert.equal(campaignTutorialPending(plan),true);
  assert.equal(campaignChassisAvailable(plan,4),false);
  for(const outcome of ['completed','skipped']){
    const candidate=JSON.parse(JSON.stringify(plan));
    assert.equal(finishCampaignTutorial(candidate,outcome),true);
    assert.equal(finishCampaignTutorial(candidate,outcome),false);
    assert.deepEqual(candidate.progression.owned,[0,4]);
  }
  finishCampaignTutorial(plan,'completed');
  assert.ok(campaignChassisAvailable(plan,4));
  assert.equal(completeSectorMission(sector,first,false),true);
  assert.deepEqual(sector.failed,[first.id]);
  assert.deepEqual(sector.completed,[]);
  assert.equal(completeSectorMission(sector,first,true),false);
  assert.deepEqual(awardCampaignProgression(plan,first,false,false),{materials:0,chassis:[]});
  assert.equal(campaignProgressTotals(plan).missions,0);
  assert.ok(validSectorResolution(sector));
  const firstWorld=sector.planets.find(planet=>planet.id===first.planetId);
  const next=nextSectorMission(sector,firstWorld.systemId)??sector.systems.map(system=>nextSectorMission(sector,system.id)).find(Boolean);
  const save={mode:'campaign',campaign:plan,round:sector.missions.indexOf(next)+1,biome:plan.route[sector.missions.indexOf(next)],
    mission:next.fortress?{}:undefined};
  assert.equal(validSectorCheckpoint(JSON.parse(JSON.stringify(save))),true);
  assert.equal(completeSectorMission(sector,next,true),true);
  const reward=awardCampaignProgression(plan,next,true,true);
  assert.equal(reward.materials,campaignOperationPolicy(next)?2:1);
  assert.deepEqual(reward.chassis,[]);
  const milestones=JSON.parse(JSON.stringify(plan));
  milestones.sector.liberated=true;
  milestones.sector.completed=milestones.sector.missions.filter(mission=>!milestones.sector.failed.includes(mission.id)).map(mission=>mission.id);
  milestones.sector.resolved=milestones.sector.missions.map(mission=>mission.id);
  for(let count=1;count<=8;count++){
    milestones.liberatedSectors=Array.from({length:count-1},(_,index)=>'secured-'+index);
    const awarded=awardCampaignProgression(milestones,next,true,false).chassis;
    assert.deepEqual(awarded,({1:[1],3:[3],5:[2],8:[5]})[count]??[]);
    if(count===1)milestones.lostChassis=[1];
    assert.deepEqual(awardCampaignProgression(milestones,next,true,false).chassis,[]);
  }
  assert.deepEqual(campaignRosterOrder(JSON.parse(JSON.stringify(milestones))),[0,4,1,3,2,5]);
  assert.equal(campaignChassisAvailable(milestones,1),false);
  assert.ok(validCampaignProgression(milestones));
  assert.equal(awardCampaignProgression(plan,next,true,true).materials,0);
  plan.lostChassis=[0];
  assert.equal(campaignChassisAvailable(plan,0),false);
  plan.progression.materials=8;
  assert.equal(recommissionCampaignChassis(plan,0),false);
  plan.progression.materials=4;
  plan.progression.reconstruction={0:8};
  assert.ok(queueCampaignRecovery(plan,{view:'galaxy'},0,{refit:true,planetId:next.planetId}));
  assert.equal(recommissionCampaignChassis(plan,0),true);
  assert.equal(plan.progression.materials,3);
  assert.equal(recommissionCampaignChassis(plan,0),false);
  assert.deepEqual(plan.progression.recommissioned,[0]);
  plan.lostChassis=[0];
  plan.progression.materials=50;
  plan.progression.terminal='defeat';
  assert.equal(recommissionCampaignChassis(plan,0),false);
  migrateCampaignProgression(plan);
  assert.equal(plan.progression.terminal,'defeat');
  const legacy={lostChassis:[4]};
  migrateCampaignProgression(legacy);
  migrateCampaignProgression(legacy);
  assert.equal(legacy.progression.tutorial,'legacy');
  assert.equal(legacy.progression.owned.length,6);
  assert.equal(legacy.progression.partialHistory,true);
  assert.equal(campaignChassisAvailable(legacy,4),false);
  assert.ok(validCampaignProgression(legacy));
  // A local base only needs its own planet's required assault and convoy
  // opportunity. Another system and planet can be played independently.
  const worldA={id:'scope/a',systemId:'scope/one'};
  const worldB={id:'scope/b',systemId:'scope/one'};
  const worldC={id:'scope/c',systemId:'scope/two'};
  const systemA={id:worldA.systemId},systemB={id:worldC.systemId};
  const mission=(id,world,other={})=>({id:'scope/'+id,planetId:world.id,factions:['crimson-dominion'],...other});
  const local=mission('local',worldA),convoy=mission('convoy',worldA,{operation:{kind:'convoy'}});
  const base=mission('base',worldA,{base:true}),offworld=mission('offworld',worldB),distant=mission('distant',worldC);
  const finale=mission('finale',worldC,{finalAssault:true,prerequisites:{scope:'sector',objectives:[base.id,distant.id]}});
  const mock={id:'scope',planets:[worldA,worldB,worldC],systems:[systemA,systemB],completed:[],
    missions:[base,offworld,local,finale,convoy,distant],liberated:false};
  assert.ok(validSectorAssaultGraph(mock));
  assert.equal(availableCampaignView('system',mock,systemA), 'system');
  assert.equal(availableCampaignView('system',mock,systemB), 'system');
  assert.ok(sectorMissionAvailable(mock,local));
  assert.ok(sectorMissionAvailable(mock,offworld));
  assert.ok(sectorMissionAvailable(mock,distant));
  assert.equal(completeSectorMission(mock,base),false);
  assert.equal(completeSectorMission(mock,finale),false);
  const waiting=JSON.parse(JSON.stringify(mock));
  const lockedWorld=waiting.planets.find(planet=>planet.id===worldC.id);
  assert.ok(completeSectorMission(waiting,waiting.missions.find(item=>item.id===distant.id)));
  assert.equal(availableCampaignView('missions',waiting,systemB,lockedWorld),'sector');
  assert.deepEqual(sectorContinuation(waiting),{view:'sector',systemId:systemA.id},
    'A locked finale stays visible while the automatic route leads to playable objectives');
  assert.ok(completeSectorMission(mock,convoy,false));
  assert.equal(sectorMissionAvailable(mock,base),false);
  assert.ok(completeSectorMission(mock,local));
  assert.ok(sectorMissionAvailable(mock,base),'Base opens despite unresolved unrelated planets');
  assert.ok(completeSectorMission(mock,base));
  assert.equal(sectorMissionAvailable(mock,convoy),false);
  assert.notEqual(availableCampaignView('missions',mock,systemA,worldA),'missions');
  assert.ok(completeSectorMission(mock,distant));
  assert.ok(sectorMissionAvailable(mock,finale));
  assert.ok(completeSectorMission(mock,finale));
  assert.equal(mock.liberated,false);
  assert.ok(completeSectorMission(mock,offworld));
  assert.equal(mock.liberated,true);
  assert.equal(completeSectorMission(mock,offworld),false);
  assert.deepEqual(mock.failed,[convoy.id]);

  // Every shipped sector remains finishable in reverse available order,
  // even when all time-sensitive opportunities end in failure.
  const commanded={...template,factions:[...template.factions,'iron-orbit'],occupation:'iron-orbit'};
  const enemySector=generateSector(221,commanded,phase3Forces);
  assert.ok(enemySector.missions.every(item=>!item.factions.includes('iron-orbit')));
  assert.ok(enemySector.planets.every(planet=>planet.owner!=='iron-orbit'));
  for(const definition of [template,...library.sectors,...library02.sectors]){
    const target=generateSector(291,definition,phase3Forces);
    assert.ok(validSectorAssaultGraph(target),target.id);
    while(!target.liberated){
      const available=target.missions.findLast(item=>sectorMissionAvailable(target,item));
      assert.ok(available,target.id+' has no reachable remaining operation');
      assert.ok(completeSectorMission(target,available,!campaignOperationPolicy(available)));
    }
  }
}
`,context);
console.log('Tutorial parity, progressive roster, one-time failure, reward claims, recommissioning and legacy migration passed.');


vm.runInContext(`{
  const sector=generateSector(291,template,phase3Forces);
  sector.started=true;
  sector.completed=['breadbasket/power','breadbasket/port'];
  const command=sector.missions.find(mission=>mission.id==='breadbasket/command');
  const run={sector,lostChassis:[]};
  const state={mode:'campaign',campaign:run,round:sector.missions.indexOf(command)+1,mission:{type:'fortress'}};
  assert.ok(!sectorMissionAvailable(sector,command));
  assert.equal(completeSectorMission(sector,command),false);
  assert.equal(legacyFortressCheckpointMission(state),command.id);
  assert.equal(legacyFortressCheckpointMission({...state,strategic:true}),undefined);
  assert.equal(legacyFortressCheckpointMission({...state,mission:null}),undefined);
  sector.completed.pop();
  assert.equal(legacyFortressCheckpointMission(state),undefined);
  sector.completed.push('breadbasket/port');
  migrateCampaignProgression(run);
  assert.equal(legacyFortressCheckpointMission(state),undefined);
  assert.equal(legacyFortressCheckpointMission({...state,legacyFortressSettlement:command.id}),command.id);
  assert.equal(legacyFortressCheckpointMission({...state,legacyFortressSettlement:'breadbasket/ore'}),undefined);
  assert.ok(completeSectorMission(sector,command,true,true));
  assert.equal(completeSectorMission(sector,command,true,true),false);
  assert.equal(legacyFortressCheckpointMission({...state,legacyFortressSettlement:command.id}),undefined);
}`,context);
console.log('Legacy fortress settlement accepts only a formerly deployable, unresolved tactical checkpoint and does not open a strategic gate.');

for(const file of ['combat-balance','ground-vehicles','aircraft','missions','campaign-regions','campaign-threat',
  'fortress-installation-art','fortress-installations']) {
  vm.runInContext(fs.readFileSync(__dirname+'/../js/'+file+'.js','utf8'),context,{filename:file});
}
vm.runInContext(`{
  const definitions=[template,...library.sectors,...library02.sectors];
  assert.equal(fortressEnvironmentArt.size,24);
  assert.equal(campaignArt.size,197);
  const archetypes=new Set(),installedTypes=new Set();
  const allUsed=new Set();
  const examples=[];
  for (let seed=0;seed<12;seed++) {
    const sectors=definitions.map(definition=>generateSector(seed,definition,phase3Forces));
    const art={profiles:{}};
    art.fortresses=allocateFortressEnvironments(sectors,art);
    assert.deepEqual(art.fortresses,allocateFortressEnvironments(sectors,art));
    const choices=Object.values(art.fortresses);
    assert.equal(choices.length,20);
    const used=new Set(choices);
    const compatible=new Set();
    for (const sector of sectors){
      const mission=sector.missions.find(entry=>entry.fortress);
      const planet=sector.planets.find(body=>body.id===mission.planetId);
      const candidates=fortressEnvironmentCandidates(sector,mission,planet);
      candidates.forEach(id=>compatible.add(id));
      const id=fortressEnvironmentForMission(sector,mission,planet,art);
      assert.ok(candidates.includes(id),mission.id+' '+id);
      const plan=sectorFortressPlan(sector,mission,planet);
      archetypes.add(plan.archetype);
      plan.types.forEach(type=>installedTypes.add(type));
      const restored=JSON.parse(JSON.stringify(mission));
      assert.deepEqual(campaignMissionBriefing(sector,restored,planet),campaignMissionBriefing(sector,mission,planet));
      const briefing=campaignMissionBriefing(sector,mission,planet);
      assert.deepEqual(briefing.lines,[modularFortressBriefings[plan.archetype],fortressBriefingProtection]);
      assert.ok(briefing.requirement.includes(fortressCommandUnlockPercent+'%'));
    }
    assert.equal(used.size,compatible.size,'Every compatible backdrop used before any repeat');
    used.forEach(id=>allUsed.add(id));
    if (!seed) examples.push(...Object.entries(art.fortresses));
  }
  assert.equal(archetypes.size,6);
  assert.equal(installedTypes.size,18);
  assert.equal(allUsed.size,8);
  reportFortressAudit({available:fortressEnvironmentArt.size,used:allUsed.size,missionCount:examples.length,
    repeated:examples.length-new Set(examples.map(([,id])=>id)).size,examples});
}`,context);

vm.runInContext(`
{
  const run={combatProfile:'standard',lostChassis:[],destroyedInventory:{},sector:original};
  createCampaignProgression(run,true);
  const refit=planetId=>({refit:true,planetId});
  assert.equal(queueCampaignRecovery(run,{view:'galaxy'},0),false);
  run.lostChassis=[0,1];
  run.progression.materials=20;
  run.destroyedInventory[0]={equipment:{shield:3}};
  assert.equal(queueCampaignRecovery(run,{view:'galaxy'},0,{refit:false,planetId:'normal'}),false);
  assert.equal(queueCampaignRecovery(run,{view:'galaxy'},1,refit('first')),true);
  assert.deepEqual(applyCampaignRecoveryMaterials(run,0),{amount:1,completed:false});
  const restored=JSON.parse(JSON.stringify(run));
  assert.deepEqual(applyCampaignRecoveryMaterials(restored,0),{amount:1,completed:false});
  assert.equal(campaignRecoveryInvestment(restored,0),2);
  assert.equal(applyCampaignRecoveryMaterials(restored,0),null);
  assert.equal(campaignChassisAvailable(restored,0),false);
  assert.ok(validCampaignProgression(restored));
  assert.ok(applyCampaignRecoveryMaterials(restored,1));
  assert.ok(applyCampaignRecoveryMaterials(restored,1));
  assert.equal(campaignCanAllocateRecovery(restored),false);
  assert.equal(restored.progression.materials,16);
  delete restored.progression.recovery;
  assert.equal(queueCampaignRecovery(restored,{view:'galaxy'},0,refit('first')),false);
  for(let n=2;n<=5;n++){
    assert.equal(queueCampaignRecovery(restored,{view:'galaxy'},0,refit('planet-'+n)),true);
    for(let i=0;i<2&&canAllocateCampaignUnit(restored,0);i++)applyCampaignRecoveryMaterials(restored,0);
    assert.equal(campaignChassisAvailable(restored,0),n===5);
    delete restored.progression.recovery;
  }
  assert.deepEqual(restored.roster[0],campaignInitialLoadout(restored,0));
  assert.equal(restored.destroyedInventory[0],undefined);
  assert.deepEqual(restored.progression.recommissioned,[0]);
  assert.ok(validCampaignProgression(restored));
  restored.progression.terminal='defeat';
  assert.equal(queueCampaignRecovery(restored,{view:'galaxy'},0,refit('terminal')),false);
  assert.equal(applyCampaignRecoveryMaterials(restored,1),null);
  const legacy=JSON.parse(JSON.stringify(run));
  const jumpSave={progression:{training:{stage:'stores',step:'jump'}}};
  migrateCampaignProgression(jumpSave);
  const resumedStep=campaignTrainingStage(jumpSave).steps.find(item=>item.id===jumpSave.progression.training.step);
  assert.equal(resumedStep?.action,'jump-open','A saved jump lesson must resume at the Jump control');
  legacy.progression.recovery={destination:{view:'galaxy'},banked:19,earned:1,completed:[],arrival:{refit:false}};
  migrateCampaignProgression(legacy);
  assert.equal(legacy.progression.recovery,undefined);
  assert.equal(legacy.progression.materials,19);
  assert.equal(campaignRecoveryInvestment(legacy,0),1);
}
`,context);
console.log('Partial reconstruction, save migration, automatic surplus retention, restored loadout and terminal defeat passed.');

vm.runInContext(`
{
  const definition=library02.sectors.find(sector=>sector.id==='silent-frontier');
  const sector=generateSector(188,definition,phase3Forces);
  const defense=sector.missions.find(mission=>mission.operation?.kind==='colony');
  const fortress=sector.missions.find(mission=>mission.fortress);
  const ternvault=sector.planets.find(planet=>planet.id===fortress.planetId);
  const dorsa=sector.systems.find(system=>system.id===ternvault.systemId);
  const avarra=sector.systems.find(system=>system.id!==dorsa.id);
  assert.equal(sectorOperations(sector,sectorSystemMissions(sector,dorsa.id)).status,'locked');
  assert.equal(availableCampaignView('system',sector,dorsa),'sector');
  assert.equal(availableCampaignView('missions',sector,dorsa,ternvault),'sector');
  for(const playerAlive of [true,false]){
    const copy=JSON.parse(JSON.stringify(sector)),mission=copy.missions.find(item=>item.id===defense.id);
    assert.equal(campaignObjectiveResult({survivors:1},{playerAlive,survivors:0}),'defeat');
    assert.ok(completeSectorMission(copy,mission,false));
    assert.equal(sectorMissionOutcome(copy,mission),'failed');
    assert.equal(sectorOperations(copy,sectorSystemMissions(copy,avarra.id)).status,'available');
    const loaded=JSON.parse(JSON.stringify(copy)),failed=loaded.missions.find(item=>item.id===defense.id);
    assert.equal(validSectorResolution(loaded),true);
    assert.equal(completeSectorMission(loaded,failed,true),false);
    assert.equal(loaded.completed.includes(failed.id),false);
  }
  assert.equal(campaignObjectiveResult({transports:3,required:2},{playerAlive:true,transports:0,intercepted:1}),'defeat');
  const flawless=JSON.parse(JSON.stringify(sector));
  for(const mission of flawless.missions)assert.ok(completeSectorMission(flawless,mission));
  assert.equal(sectorOperations(flawless).status,'secured');
  assert.equal(campaignLiberationProgress({sector:flawless},[definition]).flawless,true);
  assert.ok(completeSectorMission(sector,defense,false));
  assert.equal(sectorMissionAvailable(sector,fortress),false);
  assert.ok(completeSectorMission(sector,sector.missions.find(item=>item!==defense&&item!==fortress)));
  assert.equal(sectorOperations(sector,sectorSystemMissions(sector,avarra.id)).status,'closed');
  assert.equal(sectorMissionAvailable(sector,fortress),true,'Failed defense resolves the authored fortress prerequisite');
  assert.ok(completeSectorMission(sector,fortress));
  assert.equal(sectorOperations(sector).status,'closed');
  const progress=campaignLiberationProgress({sector,liberatedSectors:[sector.id]},[definition]);
  assert.equal(progress.victory,true);
  assert.equal(progress.liberated.has(sector.id),false,'Legacy completion flag cannot turn a failed objective into liberation');
  const failedOnly={...sector,missions:[defense],completed:[],failed:[defense.id],resolved:[defense.id]};
  assert.deepEqual(sectorOperations(failedOnly),{status:'closed',successful:0,failed:1,resolved:1,total:1,available:[],locked:[]});
}
`,context);
console.log('Dorsa and Ternvault prerequisites, permanent defense failures, successful and mixed outcomes, and campaign completion passed.');
