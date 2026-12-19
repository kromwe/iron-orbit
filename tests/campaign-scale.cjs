'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {voiceInventory,campaignVoiceInventory}=require('../tools/kristin-catalog.cjs');
const {performance}=require('node:perf_hooks');

const scope=vm.createContext({assert,URLSearchParams,location:{search:''}});
for(const file of ['environment-catalog','config','force-registry','voice-clips','story','campaign-content','strategic-chart','sector-campaign']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',file+'.js'),'utf8'),scope,{filename:file});
}
const run=source=>vm.runInContext(source,scope);
const start=performance.now();
const fixture=run(`(()=>{
  const env=environmentDefinitions.Highlands;
  const factions=Array.from({length:100},(_,index)=>({...phase3Forces.factions[0],id:'simulation-'+index,
    name:'Simulation faction '+combatVoiceNumber(index),appearance:undefined}));
  const registry=createForceRegistry({factions,units:phase3Forces.enemyUnits,defaultRelationship:'hostile'});
  const environments=Array.from({length:200},(_,index)=>({...env,id:'terrain-'+index,biome:'Highlands',
    purpose:['agricultural'],weight:1}));
  const authored=campaignGalaxy.sectors[0];
  const sectors=Array.from({length:100},(_,index)=>({
    id:'simulation-'+index,synopsis:'Fixture',names:['Simulation sector '+index],chart:{x:8+(index%10)*9,y:8+Math.floor(index/10)*9},
    systems:[{id:'local'}],factions:[registry.factions[index].id,registry.factions[(index+1)%100].id],
    stages:Array.from({length:50},(_,stage)=>({
      id:'battle-'+stage,system:'local',title:'Objective '+stage,objective:'Restore the food route.',
      mechs:[1,2],sites:[{id:'world-'+stage%10,name:'Test world '+combatVoiceNumber(index)+' '+combatVoiceNumber(stage%10),
        biome:'Highlands',kind:'planet',brief:'agricultural',briefPurpose:'agricultural-liberation',tags:['agricultural']}]
    }))
  }));
  for(const definition of sectors){
    const summary=previewSector(151,definition,registry);
    const sector=generateSector(151,definition,registry);
    assert.equal(summary.name,sector.name);
    assert.equal(summary.control.owner,sector.planets[0].owner);
    assert.equal(sector.missions.length,50);
    assert.equal(sector.planets.length,10);
    assert.ok(sector.missions.every((mission,index)=>mission.factions.length<=2&&
      mission.briefing.text!==sector.missions[index-1]?.briefing.text));
    const restored=JSON.parse(JSON.stringify(sector));
    assert.deepEqual(restored,sector);
    assert.ok(restored.missions.every(mission=>restored.planets.some(planet=>planet.id===mission.planetId)));
  }
  const sample=generateSector(151,sectors[0],registry);
  for(const world of sample.planets){
    const missions=sample.missions.filter(mission=>mission.planetId===world.id);
    const visual=planetVisual(sample,world);
    const original=strategyPlanetGeography(sample,world,missions,visual);
    const restored=JSON.parse(JSON.stringify(sample));
    const savedWorld=restored.planets.find(planet=>planet.id===world.id);
    const reloaded=strategyPlanetGeography(restored,savedWorld,
      restored.missions.filter(mission=>mission.planetId===world.id),planetVisual(restored,savedWorld));
    assert.deepEqual(original.sites,reloaded.sites);
    assert.deepEqual(original.view,reloaded.view);
    assert.equal(original.sites.length,missions.length);
    assert.ok(original.sites.every(site=>site.x>=18&&site.x<=83&&site.y>=25&&site.y<=68&&site.role));
    assert.ok(original.sites.every(site=>Math.hypot(site.x*10-original.view.cx,site.y*6.25-original.view.cy)<original.view.radius));
    const operations={orientation:'left',sites:{[missions[0].id]:{x:52,y:46}}};
    const authored=strategyPlanetGeography(sample,{...world,operations},missions,visual);
    assert.equal(authored.view.orientation,'left');
    assert.equal(authored.sites[0].x,52);
    assert.equal(authored.sites[0].y,46);
  }
  // Existing content still produces the same political summaries without an early map generation.
  for(let seed=0;seed<32;seed++){
    const preview=previewSector(seed,authored,phase3Forces);
    const full=generateSector(seed,authored,phase3Forces);
    assert.equal(preview.name,full.name);
    assert.deepEqual(preview.control,strategyPoliticalControl(full.planets,full.missions,full.completed));
  }
  const before=campaignArtByBiome.get('Highlands');
  campaignArtByBiome.set('Highlands',environments);
  const choices=environments.map((_,index)=>chooseCampaignEnvironment('Highlands',['agricultural'],new Set(),
    (index+.3)/environments.length,environments.map(entry=>entry.id)));
  assert.equal(new Set(choices).size,200);
  campaignArtByBiome.set('Highlands',before);
  return {sectors,factions,environments,phrases:[],briefings:sectorVoiceBriefings,briefingChoices:missionVoiceChoices,
    callouts:{},number:combatVoiceNumber,key:combatVoiceKey};
})()`);
const inventory=voiceInventory(fixture);
assert.equal(fixture.sectors.length,100);
assert.equal(fixture.sectors.reduce((total,sector)=>total+sector.stages.length,0),5000);
assert.equal(Object.keys(inventory.destinations).length,1000);
assert.equal(Object.keys(inventory.factions).length,100);
assert.equal(Object.values(inventory.recordings).filter(record=>record.category==='factions').length,200);
assert.equal(Object.values(inventory.recordings).filter(record=>record.category==='briefings').length,3);
assert.equal(Object.values(inventory.recordings).filter(record=>record.category==='names').length,1000);

const actual=campaignVoiceInventory();
const runtime=require('../assets/audio/kristin/manifest.json');
assert.equal(Object.keys(actual.destinations).length,48);
assert.deepEqual(actual.destinations,runtime.destinations);
for(const key of Object.keys(actual.recordings))assert.ok(runtime.clips[key]??runtime.fragments[key],key);
console.log('Computed 100 sectors, 1,000 worlds, 100 factions, 5,000 missions and 200 environment options in '+
  Math.round(performance.now()-start)+' ms. 200 faction clips, three reusable fixture briefings, seeded variation and snapshot recovery verified.');
