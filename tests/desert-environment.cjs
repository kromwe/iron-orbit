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
let paused=false,busy=false,over=false,shots=[];
const nodes={};
const $=id=>nodes[id]??={style:{setProperty(){}},dataset:{}};
function playWindWarning(){}
assert.deepEqual(Object.keys(environmentDefinitions),['Highlands','Desert','Ruined city','Lunar frontier']);
assert.deepEqual(Object.keys(environmentDefinitions).map(biomeGravity),[.23,.23*.82,.23*1.15,.115]);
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
const painter=new Proxy({}, {get:(_,key)=>(...args)=>commands.push([key,...args]),set:()=>true});
const document={createElement:()=>({getContext:()=>painter})};
let g=painter;
environmentArt.Desert={materials:{surface:{image:'surface'},geology:{image:'geology'},scorch:{image:'scorch'}},weather:[]};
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
`);
console.log('Environment defaults, zero-wind vacuum and migration, terrain-only collisions, cache reuse and persistent bounded scars passed.');
