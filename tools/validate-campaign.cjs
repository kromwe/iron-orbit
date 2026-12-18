'use strict';

const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/design/galactic-interface-art-pack-01.json')));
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
const visualPacks=JSON.parse(fs.readFileSync(path.join(root,'docs/design/campaign-environment-packs-02-03.json')));
const voice=JSON.parse(fs.readFileSync(path.join(root,'assets/audio/kristin/manifest.json')));
const context=vm.createContext({assert,catalog,expanded,visualPacks,voice,URLSearchParams,location:{search:''}});
for(const file of ['config','force-registry','voice-clips','story','campaign-content','strategic-chart','sector-campaign'])
  vm.runInContext(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'),context);
vm.runInContext(`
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
  if(profile.atmosphereArt)approved(profile.atmosphereArt,'atmosphere');
}
assert.equal(expanded.schemaVersion,1);
assert.equal(expanded.archetypes.length,12);
assert.equal(expanded.sectors.length,11);
assert.equal(expanded.sectors.flatMap(sector=>sector.names).length,33);
assert.equal(expanded.sectors.flatMap(sector=>sector.stages).length,48);
campaignGalaxy.sectors.push(...expanded.sectors);
unique(campaignGalaxy.sectors,'galaxy');
const expandedBriefings=new Set();
const usedArt=new Set();
for(const sector of campaignGalaxy.sectors){
  approved(sector.chart.background,'background');
  assert.ok(Number.isFinite(sector.chart.x)&&sector.chart.x>0&&sector.chart.x<100);
  assert.ok(Number.isFinite(sector.chart.y)&&sector.chart.y>0&&sector.chart.y<100);
  unique(sector.systems,sector.id);
  unique(sector.stages,sector.id);
  assert.ok(sector.factions.length>=2);
  for(const id of sector.factions)assert.ok(phase3Forces.faction(id),'Unknown faction '+id);
  for(const system of sector.systems){
    assert.ok(sector.stages.some(stage=>stage.system===system.id),'Unreachable system '+system.id);
    assert.ok([system.x,system.y].every(value=>value>0&&value<100));
    approved(system.background,'background');
    approved(system.star,'star');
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
    const candidate=generateSector(seed,sector,phase3Forces);
    assert.equal(candidate.missions.length,sector.stages.length);
    assert.deepEqual(candidate,generateSector(seed,sector,phase3Forces));
    assert.ok(candidate.missions.at(-1).fortress&&candidate.missions.slice(0,-1).every(mission=>!mission.fortress));
    const run={sector:candidate,length:candidate.missions.length,
      route:candidate.missions.map(mission=>candidate.planets.find(world=>world.id===mission.planetId).biome),
      environments:candidate.missions.map(mission=>mission.artwork)};
    for(const mission of candidate.missions){
      const world=candidate.planets.find(world=>world.id===mission.planetId);
      assert.ok(world&&compatiblePlanetEnvironment(world,mission,candidate),'Incompatible battle for '+mission.id);
      const control=strategyPoliticalControl([world],candidate.missions,candidate.completed);
      assert.ok(['Occupied','Contested','Liberated'].includes(control.status));
      assert.ok(['player',...candidate.presence].includes(control.owner));
      assert.ok(mission.factions.length<=2);
      if(mission.artwork)usedArt.add(mission.artwork);
      const state={mode:'campaign',campaign:run,round:candidate.completed.length+1,biome:world.biome,mission:mission.fortress?{}:null};
      assert.ok(validSectorCheckpoint(JSON.parse(JSON.stringify(state))));
      assert.ok(completeSectorMission(candidate,mission));
      assert.equal(completeSectorMission(candidate,mission),false);
      assert.ok(validSectorCheckpoint(JSON.parse(JSON.stringify(state))));
      seenAlternatives.add(mission.id.split('/').at(-1)+'/'+world.id.split('/').at(-1));
    }
  }
  for(const stage of sector.stages)for(const site of stage.sites)
    assert.ok(seenAlternatives.has(stage.id+'/'+site.id),'Unreachable site '+site.id);
}
assert.equal(expandedBriefings.size,48);
for(const entry of visualPacks)assert.equal(usedArt.has(entry.id),!campaignArt.get(entry.id).requiresPurpose,entry.id);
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
for(const environment of visualPacks){
  const manifest=JSON.parse(fs.readFileSync(path.join(root,environment.manifest)));
  for(const [name,file] of Object.entries(manifest.paths)){
    const bytes=fs.readFileSync(path.join(root,file));
    const record=manifest.files[name];
    assert.deepEqual(dimensions(bytes),[record.width,record.height],file);
    assert.equal(bytes.length,record.bytes,file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,file);
  }
}
console.log('Verified 1,536 deterministic campaigns across 12 archetypes, 48 recordings, and 34 battlefield and '+catalog.size+' strategic artwork checksums.');
