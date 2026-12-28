'use strict';

const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({assert,console,performance,URLSearchParams,location:{search:''}});
const run=source=>vm.runInContext(source,context);
for(const name of ['config','collision','combat','deployment'])
  run(readFileSync(join(__dirname,'../js',name+'.js'),'utf8'));

run(`
const W=1100,H=510;
let terrain,units,gravity,wind;
let seed=134051;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
function fixture(biome,count){
  const wave=random()*6, detail=random()*6;
  terrain=Array.from({length:W},(_,x)=>
    clamp(345+65*Math.sin(x/125+wave)+36*Math.sin(x/53+detail)+15*Math.sin(x/23),175,455));
  units=Array.from({length:count+1},(_,i)=>({x:i?970:65,t:Math.floor(random()*6),angle:i?135:5,hp:100}));
  gravity=biomeGravity(biome);
  wind=hasAtmosphericWind(biome)?(Math.floor(random()*37)-18)*.001:0;
}
function verify(count){
  assert.equal(units[0].x,Math.round(W*artilleryDeploymentProfiles.standard.player));
  const bodies=collisionBodies(),top=Math.min(...terrain);
  for(const [index,unit] of units.entries()){
    const half=Math.ceil(mechSpriteWidths[unit.t]/2);
    assert.ok(unit.x-half>=0&&unit.x+half<W);
    for(let dx=-half;dx<=half;dx++)assert.equal(ground(unit.x+dx),ground(unit.x));
    const direction=index?-1:1;
    assert.equal(aimFacing(unit,unit.angle),direction);
    const muzzle=muzzleVector(unit,unit.angle,direction);
    assert.ok(muzzle.x>=0&&muzzle.x<W&&muzzle.y<ground(muzzle.x));
    if(index){
      assert.ok(unit.x-units[0].x>=Math.ceil(W*(count===1?.45:.30)));
      assert.ok(unit.x-units[index-1].x>half+mechSpriteWidths[units[index-1].t]/2);
      assert.ok(deploymentCanEngage(unit,units[0],bodies,top),'enemy can engage player');
      assert.ok(deploymentCanEngage(units[0],unit,bodies,top),'player can engage enemy');
    }
  }
}
const cases=1120, timings=[], outcomes={}, layouts=new Set(), spans=[], elevationOffsets=[];
for(let i=0;i<cases;i++){
  const biome=campaignBiomes[i%7], enemies=1+Math.floor(i/7)%4;
  fixture(biome,enemies);
  const now=performance.now();
  const result=placeStandardDeployment(random);
  timings.push(performance.now()-now);
  outcomes[result]=(outcomes[result]??0)+1;
  verify(enemies);
  const formation=units.slice(1);
  if(enemies<=2)assert.ok(formation.every(unit=>unit.x-units[0].x>=W*.45&&unit.x-units[0].x<=W*.75));
  layouts.add(formation.map(unit=>unit.x).join(','));
  if(enemies>1)spans.push(formation.at(-1).x-formation[0].x);
  elevationOffsets.push(ground(formation[0].x)-ground(units[0].x));
}
assert.ok(layouts.size>800);
assert.ok(Math.max(...spans)-Math.min(...spans)>170);
assert.ok(Math.max(...elevationOffsets)-Math.min(...elevationOffsets)>80);
assert.equal(supportsRandomDeployment('campaign',true),false);
assert.equal(supportsRandomDeployment('arcade',true),false);
assert.equal(supportsRandomDeployment('local',false),false);
assert.equal(supportsRandomDeployment('fortress',false),false);
assert.equal(supportsRandomDeployment('arcade',false),true);
fixture('Volcanic',4);
terrain.fill(490);terrain.fill(1,132,380);
const recovery=placeStandardDeployment(()=>{throw Error('fallback must not roll randomness');},0);
assert.equal(recovery,'level');
verify(4);
timings.sort((a,b)=>a-b);
console.log(JSON.stringify({cases,outcomes,invalid:0,separationViolations:0,overlaps:0,layouts:layouts.size,
  formationSpan:[Math.min(...spans),Math.max(...spans)],
  elevation:[Math.min(...elevationOffsets),Math.max(...elevationOffsets)],
  medianMs:+timings[Math.floor(cases/2)].toFixed(2),p95Ms:+timings[Math.floor(cases*.95)].toFixed(2)}));
`);
