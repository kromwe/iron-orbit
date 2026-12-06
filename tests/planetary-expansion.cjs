'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({assert, URLSearchParams, location:{search:''}, matchMedia:()=>({matches:false})});
const run = source => vm.runInContext(source,context);
for(const file of ['config','collision','terrain','combat','atmosphere','storage','rendering']){
  run(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'));
}
run(`
const W=1100,H=510;
let terrain=Array(W).fill(400), wind=0, biome, gravity, g;
const manifestProfiles=[
 ['Highlands','highlands',1,'mist'],['Desert','desert',.82,'dust'],
 ['Ruined city','urban',1.15,'ash'],['Lunar frontier','lunar',.5,null],
 ['Frozen','frozen',.82,'snow'],['Volcanic','volcanic',1.15,'embers'],['Alien','alien',1,'spores']
];
assert.deepEqual(campaignBiomes,manifestProfiles.slice(0,4).map(data=>data[0]));
for(const [name,directory,factor,weather] of manifestProfiles){
  biome=name;
  const definition=environmentDefinitions[name];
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
console.log('Seven environments: gravity, campaign pool, noncollidable scenery, bounded weather, vacuum and reduced motion passed.');
