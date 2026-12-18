'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({assert, URLSearchParams, location:{search:''}, matchMedia:()=>({matches:false})});
const run = source => vm.runInContext(source,context);
for(const file of ['config','collision','terrain','combat','atmosphere','storage','rendering','story']){
  run(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'));
}
run(`
const W=1100,H=510;
const $ = () => ({value:'Easy'});
let terrain=Array(W).fill(400), wind=0, biome, gravity, g;
const manifestProfiles=[
 ['Highlands','highlands',1,'mist'],['Desert','desert',.82,'dust'],
 ['Ruined city','urban',1.15,'ash'],['Lunar frontier','lunar',.5,null],
 ['Frozen','frozen',.82,'snow'],['Volcanic','volcanic',1.15,'embers'],['Alien','alien',1,'spores']
];
assert.deepEqual(arcadeBiomes,manifestProfiles.map(data=>data[0]));
assert.deepEqual(campaignBiomes,[...arcadeBiomes,agriculturalValley]);
assert.equal(environmentDefinitions[agriculturalValley].gravity,environmentDefinitions.Highlands.gravity);
assert.equal(environmentDefinitions[agriculturalValley].music,'highlands');
assert.ok(environmentDefinitions[agriculturalValley].campaignOnly);
assert.equal(groundPal[agriculturalValley],groundPal.Highlands);
let seed=703;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
for(let n=0;n<16;n++){
  newCampaign();
  const route=Array.from({length:campaign.length},(_,index)=>campaignMissionWorld(index+1));
  assert.equal(route[campaignFortressChapter(campaign.length)-1],'Desert');
  assert.ok(new Set(route.slice(0,8)).size>=7);
  assert.equal(new Set(route).size,7);
  assert.ok(route.every((name,index)=>name!==route[index-1]||
    index===campaignFortressChapter(campaign.length)-1));
}
const reached=new Set();
for(let n=0;n<32;n++){
  newCampaign();
  const route=Array.from({length:campaign.length},(_,index)=>campaignMissionWorld(index+1));
  const selected=route.map((world,i)=>assignCampaignEnvironment(world,i+1));
  const seed=campaign.environmentSeed;
  campaign=JSON.parse(JSON.stringify(campaign));
  assert.deepEqual(route.map((world,i)=>assignCampaignEnvironment(world,i+1)),selected);
  campaign.environments=[];
  campaign.environmentSeed=seed;
  assert.deepEqual(route.map((world,i)=>assignCampaignEnvironment(world,i+1)),selected);
  route.forEach((world,i)=>{
    if(i+1===campaignFortressChapter(campaign.length))return assert.equal(selected[i],undefined);
    const def=environmentArtwork(world,selected[i]);
    reached.add(def.id);
    assert.equal(def.gravity,environmentDefinitions[world].gravity);
    assert.equal(def.wind,environmentDefinitions[world].wind);
    assert.equal(def.sector,worlds[world][0]);
  });
}
for(const entry of campaignEnvironmentCatalog){
  const base=environmentDefinitions[entry.biome];
  const art=environmentArtwork(entry.biome,entry.id);
  if(entry.portrait){
    assert.ok(!reached.has(entry.id),'legacy routes cannot acquire an exotic palette: '+entry.id);
    assert.equal(chooseCampaignEnvironment(entry.biome,entry.purpose,new Set(),.84,[entry.id]),entry.id);
  }else{
    assert.ok(reached.has(entry.id),entry.id);
    assert.equal(chooseCampaignEnvironment(entry.biome,[],new Set([entry.visualFamily]),0),base.id);
    assert.notEqual(chooseCampaignEnvironment(entry.biome,entry.purpose,new Set(),.84),
      chooseCampaignEnvironment(entry.biome,[],new Set(),.84),'story tags increase the selection weight');
  }
  assert.equal(environmentArtwork(entry.biome,'unknown'),base);
  assert.equal(environmentArtwork(entry.biome,'another/../../file'),base);
  assert.equal(art.weather,base.weather);
  assert.equal(Boolean(art.materials.grass),entry.biome==='Highlands');
}
assert.equal(environmentArtwork('Desert','highlands-agricultural-valley-01'),environmentDefinitions.Desert);
campaign.route=['Highlands','Desert','Highlands'];
const legacy=campaign.route.slice();
for(let index=4;index<=8;index++)campaignMissionWorld(index);
assert.deepEqual(campaign.route.slice(0,3),legacy);
assert.equal(new Set(campaign.route.slice(0,8)).size,7);
for(const [name,directory,factor,weather] of manifestProfiles){
  biome=name;
  const definition=environmentDefinitions[name];
  assert.equal(definition.id,directory);
  assert.equal(definition.gravity,factor);
  assert.equal(definition.weather,weather);
  assert.ok(definition.background.includes('/'+directory+'/'));
  assert.equal(definition.weatherArt.length,weather?3:0);
  assert.equal(hasAtmosphericWind(name),name!=='Lunar frontier');
  gravity=biomeGravity(name);
  assert.equal(gravity,.23*factor);
  assert.equal(restoreWind(.012,gravity,name),weather ? .012 : 0);
  const shooter={x:120,t:0,angle:30};
  assert.equal(traceProjectile({x:500,y:380,age:1},500,160,shooter,[]),null);
  assert.equal(traceProjectile({x:500,y:420,age:2},500,380,shooter,[]).kind,'terrain');
  const commands=[];
  g=new Proxy({}, {get:(_,key)=>(...args)=>commands.push([key,...args]),set:()=>true});
  environmentArt[name]={ready:true,weather:definition.weatherArt.map(image=>({image}))};
  resetEnvironmentWeather();
  wind=weather ? .012 : 0;
  tickEnvironmentWeather();
  drawEnvironmentWeather();
  const draws=commands.filter(([op])=>op==='drawImage');
  assert.equal(draws.length,weather?weatherStyles[weather].count:0);
  assert.ok(draws.length<=7);
  const drift=weatherDrift;
  reducedWindMotion={matches:true};
  tickEnvironmentWeather();drawEnvironmentWeather();
  assert.equal(weatherDrift,drift);
  assert.equal(commands.filter(([op])=>op==='drawImage').length,draws.length);
  reducedWindMotion=undefined;
}
`);
console.log('Seven Campaign artwork profiles, seeded weighted selection, route and repetition rules, legacy Valley, Arcade biomes and weather passed.');
