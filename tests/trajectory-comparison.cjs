'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const context = vm.createContext({assert, URLSearchParams, location:{search:''}, console});
const run = source => vm.runInContext(source, context);
for (const name of ['config','atmosphere','collision','terrain','combat']) {
  run(readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8'));
}
run(`
const W=1100,H=510;
let terrain,units,wind,gravity;
const neutral=projectileTuning.referenceGravity;
const groups={};
const namedWeapons=new Set();
const expectedWindSamples={
  Highlands:37,Desert:37,'Ruined city':37,'Lunar frontier':1,Frozen:37,Volcanic:37,Alien:37,
  'Agricultural Valley 01':37
};
assert.deepEqual(Object.keys(worlds).sort(),Object.keys(expectedWindSamples).sort());
const facings=[1,-1],angles=[15,43,72],powers=[25,55,90];
const casesPerWind=types.reduce((total,_,t)=>total+arsenal({t}).length,0)*
  facings.length*angles.length*powers.length;
let cases=0,neutralCases=0,referenceInvariant=0;
function impactAt(actor,slot,angle){
  const shot=launch(actor,angle,actor.power,slot,aimFacing(actor,actor.angle));
  for(let tick=0;tick<projectileTuning.maxAge;tick++){
    const x=shot.x,y=shot.y;
    advanceProjectile(shot);
    const hit=traceProjectile(shot,x,y,actor,[]);
    if(hit)return hit.x;
    if(projectileExpired(shot))return null;
  }
  return null;
}
function collect(key,ref,actual) {
  const item=groups[key]??={pairs:[],oneExit:0,bothExit:0};
  if(ref!==null&&actual!==null)item.pairs.push(Math.abs(ref-actual));
  else if(ref===null&&actual===null)item.bothExit++;
  else item.oneExit++;
}
for(const [name,world] of Object.entries(worlds)){
 const firstCase=cases;
 for(let t=0;t<types.length;t++)for(let slot=0;slot<arsenal({t}).length;slot++){
  namedWeapons.add(gun({t},slot)[0]);
  for(const facing of facings)for(const a of angles)for(const power of powers){
   const variant=(t+slot+power+a)%3;
   terrain=Array.from({length:W},(_,x)=>variant===0?400:400+20*Math.sin(x/90+variant));
   const x=100+variant*100;
   const actor={t, x:facing===1?x:W-x, angle:facing===1?a:180-a,power,facing};
   units=[actor];
   wind=0;gravity=biomeGravity('Highlands');
   const reference=referenceTrajectory(actor,slot);
   const guide=reference.impact?.[0]??null;
   const matching=impactAt(actor,slot,actor.angle);
   assert.ok(guide===matching || guide!==null&&matching!==null&&Math.abs(guide-matching)<1e-7);
   gravity=neutral;
   const ref=impactAt(actor,slot,actor.angle);
   neutralCases++;
   gravity=.25;
   const candidate25=impactAt(actor,slot,actor.angle);
   gravity=.26;
   const candidate26=impactAt(actor,slot,actor.angle);
   const range=ref===null?'reference exit':Math.abs(ref-actor.x)<250?'short':Math.abs(ref-actor.x)<500?'medium':'long';
   for(let step=-18;step<=18;step++){
    if(!hasAtmosphericWind(name)&&step!==0)continue;
    gravity=neutral*world[1];wind=step*.001;
    const conditions=windConditions();
    const actual=impactAt(actor,slot,actor.angle);
    assert.equal(referenceTrajectory(actor,slot),reference);
    referenceInvariant++;
    for(const key of ['all',name,conditions.severity,range])collect(key,ref,actual);
    if(name==='Highlands'&&conditions.level===1)collect('Highlands light',ref,actual);
    if(step===0)collect(name+' calm',ref,actual);
    collect('current guide',guide,actual);
    collect('candidate reference .25',candidate25,actual);
    collect('candidate reference .26',candidate26,actual);
    if(step===0){
      collect('current guide '+name+' calm',guide,actual);
      collect('candidate .25 '+name+' calm',candidate25,actual);
      collect('candidate .26 '+name+' calm',candidate26,actual);
    }
    cases++;
   }
  }
 }
 assert.equal(cases-firstCase,casesPerWind*expectedWindSamples[name],name+' samples');
}
assert.equal(namedWeapons.size,25);
assert.equal(neutralCases,casesPerWind*Object.keys(expectedWindSamples).length);
assert.equal(cases,casesPerWind*Object.values(expectedWindSamples).reduce((sum,count)=>sum+count,0));
assert.equal(referenceInvariant,cases);
const quantile=(values,p)=>values[Math.floor((values.length-1)*p)];
const summary=Object.fromEntries(Object.entries(groups).map(([key,v])=>{
 const sorted=v.pairs.sort((a,b)=>a-b);
 return [key,{pairs:sorted.length,oneExit:v.oneExit,bothExit:v.bothExit,
  median:quantile(sorted,.5),p90:quantile(sorted,.9),near25:sorted.filter(x=>x<=25).length}];
}));
assert.ok(summary['Highlands calm'].median<1e-7);
assert.ok(summary['Highlands calm'].pairs>0);
assert.ok(summary.Severe.median>summary.Light.median);
console.log(JSON.stringify({cases,neutralCases,uniqueWeapons:namedWeapons.size,referenceInvariant,summary},null,2));
`);
