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
const context=vm.createContext({assert,catalog,URLSearchParams,location:{search:''}});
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
  assert.ok(!portrait.requiresNewMatchingSurfaceArt,'Unmatched orbital artwork '+profile.portrait);
  assert.ok([biome.id,profile.biome.toLowerCase()].includes(portrait.biomeFamily),portrait.id);
  assert.equal(portrait.suggestedSurfaceSky,profile.sky);
  assert.ok(profile.surface.includes(biome.id),'Missing biome fallback '+id);
  for(const surface of profile.surface)
    assert.ok(surface===biome.id||campaignArt.get(surface)?.biome===profile.biome,'Incompatible surface '+surface);
  if(profile.atmosphereArt)approved(profile.atmosphereArt,'atmosphere');
}
unique(campaignGalaxy.sectors,'galaxy');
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
    for(const mission of candidate.missions){
      const world=candidate.planets.find(world=>world.id===mission.planetId);
      assert.ok(world&&compatiblePlanetEnvironment(world,mission,candidate),'Incompatible battle for '+mission.id);
      const control=strategyPoliticalControl([world],candidate.missions,candidate.completed);
      assert.ok(['Occupied','Contested'].includes(control.status));
      assert.ok(candidate.presence.includes(control.owner));
      seenAlternatives.add(mission.id.split('/').at(-1)+'/'+world.id.split('/').at(-1));
    }
  }
  for(const stage of sector.stages)for(const site of stage.sites)
    assert.ok(seenAlternatives.has(stage.id+'/'+site.id),'Unreachable site '+site.id);
}
`,context);
console.log('Campaign graph, faction references, compatible profiles and '+catalog.size+' strategic artwork checksums verified.');
