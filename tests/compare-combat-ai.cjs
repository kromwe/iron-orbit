'use strict';

// node tests/compare-combat-ai.cjs /path/to/v2.10.1 baseline|candidate
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const baseline = process.argv[2];
if (!baseline) throw Error('Pass a checkout of accepted v2.10.1');
const candidate = process.argv[3] !== 'baseline';
const root = candidate ? path.join(__dirname, '..') : baseline;
const context = vm.createContext({console, URLSearchParams, location:{search:''}, performance, candidate});
const run = script => vm.runInContext(script, context);
for(const name of ['config','atmosphere','collision','terrain','combat','rendering','supply','ai']){
  run(readFileSync(path.join(root,'js',name+'.js'),'utf8'));
}
const old = readFileSync(path.join(baseline,'js/ai.js'),'utf8');
run(old.slice(old.indexOf('function takeAITurn(')).replace('function takeAITurn(', 'function baselineAI('));
run(`
const W=1100,H=510;
let terrain,units,turn,wind,gravity,shots,paused=false,busy,over,mode='local',round=1,biome,token=0,damageLabels,effects,particles,notice;
let difficulty;
const $=id=>id==='diff'?{value:difficulty}:{dataset:{},style:{setProperty(){}},classList:{remove(){}}};
function sync(){}
function playWeaponSound(){}
function playOrbitalSound(){}
function beep(){}
function playWindWarning(){}
function recordMechHit(){}
let direct;
const gameImpact=impact;
impact=(shot, target)=>{
  const attacker=units[turn];
  if(target&&target!==attacker) direct=true;
  gameImpact(shot,target);
};
function simulate(profile,index,level,count){
  let seed=3171689+index*1013+level.length*541+count*1117;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  biome=Object.keys(worlds)[index%7];
  gravity=biomeGravity(biome);difficulty=level;battleProfile=profile;
  terrain=Array.from({length:W},(_,x)=>390+18*Math.sin(x/115+index)+8*Math.sin(x/35));
  const spacing=count>2?970/(count-1):index%3===0?850:index%3===1?510:345;
  units=Array.from({length:count},(_,i)=>{
    const t=(index+i)%types.length,max=chassisMaxHealth(t,profile);
    return {t,x:(W-spacing*(count-1))/2+spacing*i,hp:max,max,credits:0,
      ammo:arsenal({t}).map(w=>w[3]),ai:i!==0,angle:i===0?45:135,power:65};
  });
  const subject=Math.floor(index/2)%count;
  resetOrbital();turn=0;busy=false;over=false;shots=[];effects=[];particles=[];damageLabels=[];
  initializeWind();windWarning=0;resetSupply();
  const weapons={};
  const times=[];
  let rounds=1, turns=0, attempts=0,hits=0,onTarget=0,special=0,shifts=0;
  while(units.filter(u=>u.hp>0).length>1&&rounds<=48&&turns++<270){
    const actor=units[turn];
    const measured=turn===subject;
    const previousCredits=actor.credits;
    const start=performance.now();
    (candidate&&measured?takeAITurn:baselineAI)(actor);
    if(measured) times.push(performance.now()-start);
    const slot=shots[0]?.slot;
    const name=orbitalBeam?'Orbital Strike':slot===undefined?'No shot':gun(actor,slot)[0];
    const row=measured?(weapons[name]??={shots:0,hits:0,direct:0,damage:0}):null;
    if(row){row.shots++; attempts++; if(slot>0)special++;}
    direct=false;
    while(shots.length||orbitalBeam){
      if(orbitalBeam)tickOrbital();
      else{tickSupply();shots=shots.filter(step);}
    }
    const dealt=actor.credits-previousCredits;
    if(row){if(dealt>0){row.hits++;hits++;}if(direct){row.direct++;onTarget++;}row.damage+=dealt;}
    effects=[];particles=[];damageLabels=[];busy=false;systemsFailures.clear();
    if(units.filter(u=>u.hp>0).length<=1) break;
    const previous=turn;
    do{turn=(turn+1)%count}while(units[turn].hp<=0);
    if(turn<=previous){rounds++;const prior=wind;completeWindRound();if(wind!==prior)shifts++;windWarning=0;}
  }
  const alive=units.filter(u=>u.hp>0);
  return {profile,level,biome,chassis:types[units[subject].t][0],count,rounds,attempts,hits,onTarget,special,shifts,
    supply:supply.state==='hit',won:alive.length===1&&alive[0]===units[subject],complete:alive.length<=1,weapons,times};
}
const rows=[];
for(const profile of Object.keys(combatProfiles)){
 for(const [di,level] of ['Easy','Medium','Hard'].entries()){
  for(let i=0;i<14;i++)rows.push(simulate(profile,i+di*14,level,2));
  rows.push(simulate(profile,di+1,level,8));
 }
}
console.log(JSON.stringify(rows));
`);
