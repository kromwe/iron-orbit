'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = vm.createContext({assert, URLSearchParams, location:{search:''}, matchMedia:()=>({matches:false})});
const run = source => vm.runInContext(source,context);
for (const file of ['config','collision','terrain','combat','atmosphere','storage','rendering']) {
  run(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'));
}
run(`
const W=1100,H=510;
let terrain=Array(W).fill(400), wind=.018, biome='Lunar frontier', gravity=biomeGravity(biome);
let paused=false,busy=false,over=false,shots=[],effects=[];
const nodes={};
const $=id=>nodes[id]??={style:{setProperty(){}},dataset:{}};
function playWindWarning(){}
assert.deepEqual(['Highlands','Desert','Ruined city','Lunar frontier'].map(biomeGravity),
  [.23,.23*.82,.23*1.15,.115]);
assert.equal(restoreWind(.018,.115,biome),0);
initializeWind();
assert.equal(wind,0);
assert.equal(windDuration,0);
assert.equal(battleWindConditions().text,'VACUUM');
windWarning=0;
for(let tick=0;tick<45;tick++)completeWindRound();
assert.equal(windWarning,0);assert.equal(windRounds,0);
restoreWindDuration({biome,windDuration:8,windRounds:6});
assert.equal(windDuration,0);
const shooter={x:120,t:0,angle:30};
assert.equal(traceProjectile({x:500,y:380,age:1},500,160,shooter,[]),null);
assert.equal(traceProjectile({x:500,y:420,age:2},500,380,shooter,[]).kind,'terrain');

biome='Desert';
initializeWind();
assert.ok(windDuration>=5&&windDuration<=8);
assert.ok(environmentDefinitions.Desert.background.includes('mining-background.webp'));
assert.equal(restoreWind(.018,biomeGravity(biome),biome),.018000000000000002);
const commands=[];
const painter=new Proxy({}, {get:(_,key)=>key==='createRadialGradient'?((...args)=>({addColorStop:(...stop)=>commands.push(['addColorStop',...stop])})):(...args)=>commands.push([key,...args]),set:()=>true});
const document={createElement:()=>({getContext:()=>painter})};
let g=painter;
environmentArt.Desert={definition:environmentDefinitions.Desert,materials:{surface:{image:'surface'},geology:{image:'geology'},scorch:{image:'scorch'}},weather:[],ready:true};
const coverage=()=>commands.filter(([op,image])=>op==='drawImage'&&typeof image==='string').length;
drawGround();
const first=coverage();
assert.ok(first>0);
drawGround();assert.equal(coverage(),first);
assert.equal(terrainScarsFor(terrain).length,0);
assert.ok(excavateTerrain(500,400,60,4));
assert.deepEqual(terrainScarsFor(terrain),[[500,60]]);
drawGround();assert.ok(coverage()>first);
assert.ok(commands.some(([op,image])=>op==='drawImage'&&image==='scorch'));
const copied=terrain.slice();
restoreTerrainScars(copied,JSON.parse(JSON.stringify(terrainScarsFor(terrain))));
assert.deepEqual(terrainScarsFor(copied),[[500,60]]);
assert.deepEqual(terrainScarsFor(terrain.slice()),[]);
restoreTerrainScars(copied,Array(50).fill([420,45]));
assert.equal(terrainScarsFor(copied).length,32);
const cuts = {};
for (const [type,radius,category] of [['mortar',48,0],['swarm',24,5]]) {
  terrain=Array(W).fill(400);
  assert.equal(excavateTerrain(500,200,radius,category,1,type),false);
  assert.ok(excavateTerrain(500,400,radius,category,1,type));
  assert.equal(terrainScarsFor(terrain)[0][2],type);
  const width=terrain.filter(y=>y>400).length;
  const depth=ground(500)-400;
  assert.equal(traceProjectile({x:500,y:400+depth*.5,age:2},500,380,shooter,[]),null);
  assert.equal(traceProjectile({x:500,y:430+depth,age:2},500,380,shooter,[]).kind,'terrain');
  cuts[type]={width,depth};
}
assert.ok(cuts.mortar.width>2*cuts.swarm.width);
assert.ok(cuts.mortar.depth>2*cuts.swarm.depth);
const firstCut=ground(500);
assert.ok(excavateTerrain(509,ground(509),24,5,1,'swarm'));
assert.ok(ground(500)>firstCut,'overlap excavates the same collision heightfield');
const typed=JSON.parse(JSON.stringify(terrainScarsFor(terrain)));
restoreTerrainScars(copied,[[300,45],...typed,[40,24,'unknown']]);
assert.deepEqual(terrainScarsFor(copied),[[300,45],...typed]);
for(let i=0;i<40;i++) addImpactEffect({x:i,terrainType:'swarm'});
assert.equal(effects.length,maxWeaponImpactEffects);
assert.equal(effects[0].x,16);
for(let i=0;i<40;i++) excavateTerrain(100+i*20,ground(100+i*20),24,5,1,'swarm');
assert.equal(terrainScarsFor(terrain).length,maxTerrainScars);
commands.length=0;
drawGround();
assert.ok(commands.some(([op,image])=>op==='drawImage'&&image==='scorch'));
assert.ok(commands.some(([op])=>op==='stroke'));
const terrainCommands=coverage();
drawGround();
assert.equal(coverage(),terrainCommands,'typed scars are cached with the terrain');
drawEffectLight=(...args)=>commands.push(['light',...args]);
victoryFireTexture=()=>'fire';
cinematicSmokeTexture=()=>'smoke';
const drawImpact = (type,age,life,groundImpact=true) => {
  commands.length=0;
  drawWeaponImpact({x:500,y:ground(500),age,life,r:type==='mortar'?48:24,groundImpact,terrainType:type});
  return commands.slice();
};
assert.ok(drawImpact('mortar',10,72).some(([op])=>op==='ellipse'),'mortar expands a pressure rim');
assert.ok(drawImpact('swarm',4,108).some(([op,image])=>op==='drawImage'&&image==='fire'));
assert.ok(drawImpact('swarm',65,108).some(([op,image])=>op==='drawImage'&&image==='smoke'));
biome='Lunar frontier';
assert.ok(!drawImpact('swarm',65,108).some(([op])=>op==='drawImage'),'vacuum has no drifting smoke');

`);
console.log('Environment defaults, zero-wind vacuum and migration, terrain-only collisions, cache reuse and persistent bounded scars passed.');
console.log('Weapon-specific collision cuts, overlap, typed and legacy scar restoration, bounded effects, cached detail, and distinct atmospheric effects passed.');

