'use strict';

const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/design/galactic-interface-art-pack-01.json')));
const orbitalManifest=require('../docs/design/orbital-art-pack-01.json');
for(const row of Object.values(orbitalManifest.portraitToOrbital))
  manifest.assets.push({id:row.assetId,kind:'orbital',path:'assets/images/strategic/'+row.registryPath,
    bytes:row.runtimeBytes,sha256:row.sha256});
const catalog=new Map();
for(const asset of manifest.assets){
  assert.ok(!catalog.has(asset.id),'Duplicate asset '+asset.id);
  assert.match(asset.path,/^assets\/images\/strategic\/[\w/-]+\.webp$/);
  const bytes=fs.readFileSync(path.join(root,asset.path));
  assert.equal(bytes.length,asset.bytes,asset.path);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256,asset.path);
  catalog.set(asset.id,asset);
}
const expanded=JSON.parse(fs.readFileSync(path.join(root,'assets/campaign/sector-story-library-01.json')));
const launch=JSON.parse(fs.readFileSync(path.join(root,'assets/campaign/sector-story-library-02.json')));
const inventory=JSON.parse(fs.readFileSync(path.join(root,'assets/environments/planetary-manifest.json')));
const approvedFiles=new Map(inventory.map(asset=>[asset.file,asset]));
assert.equal(approvedFiles.size,inventory.length);
assert.equal(new Set(inventory.map(asset=>asset.sha256)).size,inventory.length,'Duplicate production WebP');
const readManifest=directory=>JSON.parse(fs.readFileSync(path.join(root,'assets/environments',directory,'manifest.json')));
const voice=JSON.parse(fs.readFileSync(path.join(root,'assets/audio/kristin/manifest.json')));
const exists=url=>fs.existsSync(path.join(root,url.split('?')[0]));
const sharedStructurePack=require('../assets/structures/manifest.json');
const W=Number(fs.readFileSync(path.join(root,'index.html'),'utf8').match(/<canvas id=c width=(\d+)/)[1]);
const context=vm.createContext({W,assert,catalog,expanded,launch,voice,exists,sharedStructurePack,URLSearchParams,location:{search:''}});
for(const file of ['environment-catalog','config','collision','force-registry','campaign-mission-art','campaign-objectives','voice-clips','story','campaign-content','strategic-chart','sector-campaign',
  'combat-balance','campaign-progression','ground-vehicles','aircraft','missions','campaign-regions','campaign-threat','fortress-installation-art','fortress-installations'])
  vm.runInContext(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'),context);
vm.runInContext(`
assert.deepEqual(JSON.stringify(voice.missionBriefings),JSON.stringify(campaignBriefingVoiceManifest()));
const unique=(items,context)=>{
  const ids=items.map(item=>item.id);
  assert.equal(new Set(ids).size,ids.length,'Duplicate identifier in '+context);
};
const approved=(id,kind)=>{
  const asset=catalog.get(id);
  assert.ok(asset&&asset.kind===kind,'Missing '+kind+' artwork '+id);
  assert.equal('assets/images/strategic/'+strategicArtFiles[id],asset.path);
  return asset;
};
for(const [id,file] of Object.entries(strategicArtFiles))
  assert.equal(catalog.get(id)?.path,'assets/images/strategic/'+file);
for(const [id,profile] of Object.entries(planetVisualProfiles)){
  const portrait=approved(profile.portrait,'planet');
  const biome=environmentDefinitions[profile.biome];
  assert.ok(biome,'Unknown biome in '+id);
  if(portrait.requiresNewMatchingSurfaceArt){
    assert.ok(profile.bound&&profile.surface.every(id=>campaignArt.get(id)?.portrait===profile.portrait),
      'Unmatched orbital artwork '+profile.portrait);
  }
  assert.ok([biome.id,profile.biome.toLowerCase()].includes(portrait.biomeFamily),portrait.id);
  assert.equal(portrait.suggestedSurfaceSky,profile.sky);
  assert.ok(profile.bound||profile.surface.includes(biome.id),'Missing biome fallback '+id);
  for(const surface of profile.surface)
    assert.ok(surface===biome.id||campaignArt.get(surface)?.biome===profile.biome,'Incompatible surface '+surface);
  if(profile.moonPortrait)approved(profile.moonPortrait,'moon');
  if(profile.atmosphereArt)approved(profile.atmosphereArt,'atmosphere');
}
assert.equal(expanded.schemaVersion,1);
assert.equal(expanded.archetypes.length,12);
assert.equal(expanded.sectors.length,11);
assert.equal(expanded.sectors.flatMap(sector=>sector.names).length,33);
assert.equal(expanded.sectors.flatMap(sector=>sector.stages).length,48);
assert.equal(launch.schemaVersion,1);
assert.equal(launch.sectors.map(sector=>sector.stages.length).join(','),'3,8,6,8,12,5,8,12');
campaignGalaxy.sectors.push(...expanded.sectors,...launch.sectors);
assert.equal(campaignGalaxy.sectors.length,20);
assert.equal(campaignGalaxy.sectors.flatMap(sector=>sector.stages).length,115);
unique(campaignGalaxy.sectors,'galaxy');
assert.equal(Object.keys(battlefieldStructureRegistry).length,23);
assert.equal(Object.keys(fortressInstallationRules).length,18);
assert.equal(missionStructureType('industrial_comms_relay'),'communications_relay');
assert.equal(missionObjectDefinition('industrial_comms_relay').armour,153);
for(const {id,states,suggestedOperationalOpaqueWorldHeight:height} of sharedStructurePack.structures){
  assert.equal(missionStructureType(id),id);
  assert.equal(battlefieldStructureRegistry[id].hp,missionObjectDefinition(id).armour);
  for(const row of states){
    assert.ok(exists(row.path),row.path);
    const registered=battlefieldStructureArt[id][row.state];
    assert.equal(JSON.stringify(registered.slice(0,3)),JSON.stringify([[row.width,row.height],row.groundAnchor,row.relativeScale]));
    assert.equal(JSON.stringify(registered[3]??[]),JSON.stringify(row.collisionBands24x16));
  }
  assert.ok(height>=70&&height<=mechSpriteHeight,id);
}
unique(campaignTraining,'Campaign training');
const stages=new Set();
let training=campaignTraining[0];
while(training){
  assert.ok(!stages.has(training.id),'Training cycle at '+training.id);
  stages.add(training.id);
  assert.ok(training.briefing&&training.objective&&Array.isArray(training.steps));
  assert.equal(new Set(training.steps.map(step=>step.id)).size,training.steps.length,training.id);
  assert.ok(!training.reinforcement,'Training uses ground forces only');
  for(const step of training.steps)assert.ok(step.action&&(step.cue||step.text),training.id+'/'+step.id);
  for(const key of [...training.cues,...training.steps.flatMap(step=>step.cue?[step.cue]:[])])
    assert.ok(sectorVoiceCallouts[key]&&voice.clips[combatVoiceKey(sectorVoiceCallouts[key])],key);
  for(const unit of training.units){
    assert.ok(types[unit.t]&&Number.isFinite(unit.x)&&unit.x>160&&unit.x<1100);
    if(unit.faction)assert.ok(phase3Forces.faction(unit.faction));
    if(unit.vehicle)assert.ok(groundVehicles[unit.vehicle]);
  }
  for(const [id,quantity] of Object.entries(training.setup?.equipment??{}))
    assert.ok(Number.isInteger(quantity)&&quantity>=0&&quantity<=equipmentConfig[id]?.capacity);
  assert.ok(training.next?campaignTrainingById.has(training.next):training.reward==='intro');
  training=campaignTrainingById.get(training.next);
}
assert.equal(stages.size,6);
const fortressPolicy=campaignFortressRedistribution.version;
const expectedSieges=campaignFortressRedistribution.missions;
assert.equal(new Set(expectedSieges.map(entry=>entry.missionId)).size,20);
assert.equal(new Set(expectedSieges.map(entry=>entry.preferredArtwork)).size,20);
for(let seed=0;seed<1024;seed++){
  const plan=planCampaignArtwork(seed,campaignGalaxy.sectors,phase3Forces,fortressPolicy);
  assert.ok(!plan.shortages,'Ordinary artwork shortages at '+seed);
  assert.equal(Object.keys(plan.fortresses).length,20);
  assert.equal(new Set(Object.values(plan.fortresses)).size,20);
  const counts={};
  for(const definition of campaignGalaxy.sectors){
    const sector=generateSector(seed,definition,phase3Forces,true,plan,undefined,fortressPolicy);
    for(const mission of sector.missions.filter(mission=>mission.fortress)){
      const expected=expectedSieges.find(entry=>entry.missionId===mission.id);
      const planet=sector.planets.find(body=>body.id===mission.planetId);
      assert.equal(planet.biome,expected.site.biome,mission.id);
      assert.equal(planet.visual.profile,expected.site.profile,mission.id);
      assert.equal(fortressEnvironmentForMission(sector,mission,planet,plan),expected.preferredArtwork,mission.id);
      counts[planet.biome]=(counts[planet.biome]??0)+1;
    }
  }
  assert.deepEqual(Object.entries(counts).sort(),Object.entries({Desert:5,Frozen:3,Highlands:3,'Ruined city':3,Volcanic:2,Alien:2,'Lunar frontier':2}).sort());
}
assert.ok(Object.keys(fortressArchetypes).every(id=>
  arcadeFortressArtChoices(id).every(art=>art.id!=='fortress-lunar-solcar-horizon-02')));
for(const entry of campaignFortressRedistribution.newCatalog){
  const artwork=fortressEnvironmentArt.get(entry.id);
  assert.ok(artwork?.sky&&Array.isArray(artwork.sky)&&artwork.skyDescription,entry.id);
  assert.ok([artwork.background,artwork.thumbnail,artwork.materials.surface,artwork.materials.geology].every(exists),entry.id);
}
const parentScene=fortressEnvironmentArt.get('fortress-lunar-solcar-horizon-02');
const moon={id:'test/moon',kind:'moon',systemId:'test',parentId:'test/parent'};
const parent={id:'test/parent',kind:'planet',systemId:'test',biome:'Volcanic',visual:{profile:'igneous'}};
assert.ok(environmentSkyFits(parentScene,moon,[parent]));
assert.ok(!environmentSkyFits(parentScene,moon,[]));
assert.ok(!environmentSkyFits(parentScene,moon,[{...parent,systemId:'elsewhere'}]));
assert.ok(!environmentSkyFits(parentScene,moon,[{...parent,visual:{profile:'amber-geothermal'}}]));
assert.ok(!environmentSkyFits(parentScene,moon,[{...parent,biome:'Desert'}]));
const artworkPlans=Array.from({length:128},(_,seed)=>planCampaignArtwork(seed,campaignGalaxy.sectors,phase3Forces));
const expandedBriefings=new Set(), missionBriefingKinds=new Set();
const usedArt=new Set(), stellarNames=new Set(), regionalFrames=new Set(), surveyBackgrounds=new Set(), systemCounts=new Set();
let catalogueOnly=0,binaries=0;
for(const sector of campaignGalaxy.sectors){
  approved(sector.chart.background,'background');
  assert.ok(sector.chart.region?.length,'Missing astronomical region '+sector.id);
  const [scale,x,y]=sector.chart.frame;
  assert.ok(scale>=1&&scale<=1.3&&[x,y].every(value=>value>=0&&value<=100));
  regionalFrames.add(JSON.stringify([sector.chart.background,...sector.chart.frame]));
  surveyBackgrounds.add(sector.chart.background);
  systemCounts.add(sector.systems.length);
  assert.ok(Number.isFinite(sector.chart.x)&&sector.chart.x>0&&sector.chart.x<100);
  assert.ok(Number.isFinite(sector.chart.y)&&sector.chart.y>0&&sector.chart.y<100);
  unique(sector.systems,sector.id);
  unique(sector.stages,sector.id);
  assert.ok(sector.factions.length>=2);
  if(sector.library===2)assert.ok(sector.factions.includes(sector.occupation)&&sector.outcome&&sector.stages.every(stage=>stage.aftermath?.region===sector.id));
  for(const id of sector.factions)assert.ok(phase3Forces.faction(id),'Unknown faction '+id);
  const systemIds=new Set(sector.systems.map(system=>system.id));
  const pairs=new Set();
  for(const [from,to] of sector.routes){
    assert.ok(systemIds.has(from)&&systemIds.has(to)&&from!==to,'Invalid interstellar route in '+sector.id);
    const key=[from,to].sort().join('/');
    assert.ok(!pairs.has(key),'Duplicate interstellar route '+key);
    pairs.add(key);
  }
  assert.ok(pairs.size>0);
  for(const system of sector.systems){
    assert.ok(system.name&&!stellarNames.has(system.name)&&!/^The (Approach|Core)$/.test(system.name),'Repeated system name '+system.name);
    stellarNames.add(system.name);
    if(!sector.stages.some(stage=>stage.system===system.id))catalogueOnly++;
    assert.ok([system.x,system.y].every(value=>value>0&&value<100));
    approved(system.background,'background');
    assert.ok(strategicStellarTypes[system.stellar],'Unknown classification '+system.stellar);
    approved(strategyStellarType(system).art,'star');
    if(system.companion){
      approved(strategicStellarTypes[system.companion]?.art,'star');
      binaries++;
    }
    if(system.scenery!==undefined)assert.ok(Number.isInteger(system.scenery)&&system.scenery>0&&system.scenery<=5);
  }
  const knownBodies=new Map();
  const seenAlternatives=new Set();
  for(const stage of sector.stages){
    assert.ok(sector.systems.some(system=>system.id===stage.system),'Unknown system '+stage.system);
    assert.ok(stage.title&&stage.objective&&stage.sites.length);
    unique(stage.sites,stage.id);
    for(const site of stage.sites){
      const key=stage.system+'/'+site.id;
      const prior=knownBodies.get(key);
      if(prior)assert.equal(prior.biome,site.biome,'Conflicting world '+key);
      knownBodies.set(key,site);
      assert.ok(sectorVoiceBriefings[site.brief]?.length,'Missing voice category '+site.brief);
      if(sector.expanded)expandedBriefings.add(site.brief);
      for(const phrase of sectorVoiceBriefings[site.brief]){
        const clip=voice.clips[combatVoiceKey(phrase)];
        assert.ok(clip?.[1]>0,'Missing recording '+site.brief);
      }
      const identity=planetVisualIdentity(0,{...site,id:key});
      assert.ok(identity.profile,'No visual profile '+site.id);
      if(site.profile)assert.equal(identity.profile,site.profile);
      if(site.orbit)assert.ok(site.orbit.radius>0&&site.orbit.radius<76&&Number.isFinite(site.orbit.phase),'Invalid orbit '+site.id);
      if(stage.fortress)assert.ok(planetVisualProfiles[identity.profile].fortress);
    }
  }
  for(const [key,site] of knownBodies){
    if(site.parent)assert.ok(knownBodies.has(key.split('/')[0]+'/'+site.parent),'Unknown parent of '+key);
  }
  for(let seed=0;seed<128;seed++){
    const candidate=generateSector(seed,sector,phase3Forces,false,artworkPlans[seed]);
    assert.equal(candidate.missions.length,sector.stages.length);
    assert.deepEqual(candidate,generateSector(seed,sector,phase3Forces,false,artworkPlans[seed]));
    assert.ok(candidate.missions.at(-1).fortress&&candidate.missions.slice(0,-1).every(mission=>!mission.fortress));
    const run={sector:candidate,length:candidate.missions.length,
      route:candidate.missions.map(mission=>candidate.planets.find(world=>world.id===mission.planetId).biome),
      environments:candidate.missions.map(mission=>mission.artwork)};
    while(candidate.completed.length<candidate.missions.length){
      const mission=candidate.systems.map(system=>nextSectorMission(candidate,system.id)).find(Boolean);
      const world=candidate.planets.find(world=>world.id===mission.planetId);
      assert.ok(world&&compatiblePlanetEnvironment(world,mission,candidate),'Incompatible battle for '+mission.id);
      const briefing=campaignMissionBriefing(candidate,mission,world);
      missionBriefingKinds.add(briefing.kind);
      const restored=JSON.parse(JSON.stringify(mission));
      assert.deepEqual(campaignMissionBriefing(candidate,restored,world),briefing,'Saved briefing '+mission.id);
      for(const line of briefing.lines)assert.ok(voice.clips[combatVoiceKey(line)],mission.id+' missing recording '+line);
      const rules=campaignObjectiveRules(mission.operation);
      const requirement=campaignObjectiveRequirement(rules);
      if(requirement)assert.ok(briefing.lines.includes(requirement),mission.id+' omitted its actual threshold');
      if(rules&&!['assault','hold','convoy'].includes(rules.kind))assert.ok(briefing.lines.includes(rules.order));
      if(rules&&rules.kind!=='assault'){
        assert.ok(briefing.story.startsWith(world.name+'.'));
        const legacy={...restored,briefing:{category:'fortress',variant:0,text:sectorVoiceBriefings.fortress[0]}};
        assert.deepEqual(campaignMissionBriefing(candidate,legacy,world),briefing,'Stale site script '+mission.id);
      }
      if(briefing.destination){
        const matched=voice.destinations[briefing.destination.id];
        if(matched)assert.ok(voice.clips[matched.key]);
        assert.ok(voice.clips[combatVoiceKey(sectorVoiceCallouts.confirmed)]);
      }
      if(mission.fortress){
        const plan=sectorFortressPlan(candidate,mission,world);
        assert.deepEqual(briefing.lines,[modularFortressBriefings[plan.archetype],fortressBriefingProtection],mission.id+' modular objective');
        assert.ok(briefing.requirement.includes(fortressCommandUnlockPercent+'%'),mission.id+' supporting armour threshold');
        assert.ok(campaignMissionBriefing(null,mission,world).lines.includes(fortressBriefingProtection),
          mission.id+' legacy protection briefing');
      }
      const control=strategyPoliticalControl([world],candidate.missions,candidate.completed);
      assert.ok(['Occupied','Contested','Liberated'].includes(control.status));
      assert.ok(['player',...candidate.presence].includes(control.owner));
      assert.ok(mission.factions.length<=2);
      if(mission.artwork)usedArt.add(mission.artwork);
      const state={mode:'campaign',campaign:run,round:candidate.missions.indexOf(mission)+1,biome:world.biome,mission:mission.fortress?{}:null};
      assert.ok(validSectorCheckpoint(JSON.parse(JSON.stringify(state))));
      assert.ok(completeSectorMission(candidate,mission));
      assert.equal(completeSectorMission(candidate,mission),false);
      assert.ok(validSectorCheckpoint(JSON.parse(JSON.stringify(state))));
      seenAlternatives.add(mission.id.split('/').at(-1)+'/'+mission.siteId);
    }
  }
  for(const stage of sector.stages)for(const site of stage.sites)
    assert.ok(seenAlternatives.has(stage.id+'/'+site.id),'Unreachable site '+site.id);
}
assert.equal(regionalFrames.size,campaignGalaxy.sectors.length);
assert.ok(surveyBackgrounds.size>=4&&systemCounts.size>=4&&catalogueOnly>0&&binaries>0);
assert.equal(expandedBriefings.size,48);
assert.deepEqual([...missionBriefingKinds].sort(),[...Object.keys(campaignObjectiveProfiles),'fortress'].sort());
const oldLunar=generateSector(13,campaignGalaxy.sectors.find(sector=>sector.id==='breadbasket'),phase3Forces);
const oldSite={id:'fixture/lunar',kind:'moon',systemId:'fixture',biome:'Lunar frontier'};
assert.ok(compatiblePlanetEnvironment(oldSite,{artwork:'lunar-mining-colony-01'},{seed:1,planets:[oldSite]}),
  'Previous saves keep their approved Lunar Mining Colony art');
assert.ok(!compatiblePlanetEnvironment(oldSite,{artwork:'lunar-mining-colony-01'},{seed:1,artworkRules:1,planets:[oldSite]}),
  'A new route cannot use a ringed sky without its authored parent');
assert.equal(oldLunar.artworkRules,1);

assert.equal(campaignArt.size,197);
unique(campaignEnvironmentCatalog,'campaign environments');
for(const biome of arcadeBiomes)assert.equal(campaignArtByBiome.get(biome).filter(art=>!art.allocationOnly).length,8,biome);
for(const entry of campaignEnvironmentExpansion){
  const body={id:'world',systemId:'system',kind:entry.parentClass?'moon':'planet',parentId:entry.parentClass?'parent':undefined};
  const system=[body,...Array.from({length:entry.satellites??0},(_,i)=>
    ({id:'moon'+i,kind:'moon',parentId:'world',systemId:'system',rings:entry.ringedSatellite===true}))];
  if(entry.parentClass)system.push({id:'parent',kind:'planet',systemId:'system',
    celestialClass:entry.parentClass,rings:entry.parentClass==='ringed'});
  const profiles=Object.entries(planetVisualProfiles).filter(([,profile])=>profile.portrait===entry.portrait);
  const testSite={biome:entry.biome,tags:entry.purpose,environmentRoles:entry.roles};
  const choices=(site,bodies,fortress=false)=>[...environmentProfileChoices(site,body,bodies,fortress,profiles).values()].flat();
  assert.ok(choices(testSite,system).includes(entry.id),entry.id+' should be reachable with matching authored metadata');
  assert.ok(!choices({...testSite,environmentRoles:['incompatible']},system).includes(entry.id),entry.id+' wrong mission role');
  assert.ok(!choices(testSite,system,true).includes(entry.id),entry.id+' fortress terrain');
  if(entry.satellites||entry.parentClass)
    assert.ok(!choices(testSite,[body]).includes(entry.id),entry.id+' missing required bodies');
  if(entry.parentClass==='ringed')
    assert.ok(!choices(testSite,system.map(world=>({...world,rings:false}))).includes(entry.id),'Unringed parent');
  if(entry.ringedSatellite)
    assert.ok(!choices(testSite,system.map(world=>({...world,rings:false}))).includes(entry.id),'Unringed satellite');
  if(entry.satellites===2)
    assert.ok(!choices(testSite,system.slice(0,2)).includes(entry.id),'One moon cannot bind a two-moon sky');
}
`,context);
const dimensions=bytes=>{
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  switch(bytes.toString('ascii',12,16)){
    case 'VP8X':return [bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1];
    case 'VP8 ':return [bytes.readUInt16LE(26)&16383,bytes.readUInt16LE(28)&16383];
    case 'VP8L':{
      const packed=bytes.readUInt32LE(21);
      return [(packed&16383)+1,((packed>>>14)&16383)+1];
    }
    default:throw Error('Unknown WebP encoding');
  }
};
const environments=vm.runInContext('campaignEnvironmentCatalog',context);
const selected=JSON.parse(vm.runInContext('JSON.stringify([...usedArt].sort())',context));
for(const environment of environments){
  const manifest=readManifest(environment.directory);
  for(const [name,file] of Object.entries(manifest.paths)){
    const bytes=fs.readFileSync(path.join(root,file));
    const record=manifest.files[name];
    assert.equal(approvedFiles.get(file)?.sha256,record.sha256,file);
    if(name==='grass-edge.webp'){
      assert.ok(environment.grassHeight>0&&record.alpha,file);
      const extended=bytes.toString('ascii',12,16)==='VP8X'&&(bytes[20]&16)!==0;
      const lossless=bytes.toString('ascii',12,16)==='VP8L'&&(bytes.readUInt32LE(21)&0x10000000)!==0;
      assert.ok(extended||lossless,'Missing WebP transparency '+file);
    }
    assert.deepEqual(dimensions(bytes),[record.width,record.height],file);
    assert.equal(bytes.length,record.bytes,file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,file);
  }
}
const enabled=environments.filter(environment=>selected.includes(environment.id));
const operationSizes=vm.runInContext(`
  Object.fromEntries(Object.entries(campaignGalaxy.sectors.reduce((counts,definition)=>{
    const sector=generateSector(291,definition,phase3Forces);
    for(const planet of sector.planets){
      const size=sector.missions.filter(mission=>mission.planetId===planet.id).length;
      counts[size]=(counts[size]??0)+1;
    }
    return counts;
  },{})))`,context);
assert.ok([1,2,3,4].every(size=>operationSizes[size]>0),'Expected varied planetary operation sizes');
console.log('Planetary operation counts at seed 291: '+JSON.stringify(operationSizes));
console.log('Verified 2,560 deterministic campaigns across 20 sectors, 115 missions, reused Kristin briefings, '+environments.length+
  ' environment manifests and '+catalog.size+' strategic artwork checksums.');
console.log(enabled.length+' environments assigned by the current stories; '+(environments.length-enabled.length)+' retained for compatible future sites.');
console.log('CAMPAIGN_ENVIRONMENTS '+JSON.stringify({enabled:enabled.map(art=>art.id),
  reserved:environments.filter(art=>!selected.includes(art.id)).map(art=>art.id)}));
