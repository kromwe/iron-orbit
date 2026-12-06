'use strict';

// Balanced seeded fixtures, with the real AI search and live game collision/impact rules.
// P1 uses AI aim as a proxy for input while retaining human supply eligibility.
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({console, URLSearchParams, location:{search:''}, performance});
const run = script => vm.runInContext(script,context);
for(const name of ['config','atmosphere','collision','terrain','combat','rendering','supply','ai']){
  run(readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8'));
}
run(`
const W=1100,H=510;
let terrain,units,turn,wind,gravity,shots,paused=false,busy,over,mode='local',round=1,biome,token=0,damageLabels,effects,particles,notice;
let difficulty;
const $=id=>id==='diff'?{value:difficulty}:{dataset:{},style:{setProperty(){}},classList:{remove(){}}};
function sync(){}
function playWeaponSound(){}
function beep(){}
function playWindWarning(){}
function recordMechHit(){}
function simulate(profile,index,level,count){
  let seed=3171689+index*1013+level.length*541+count*1117;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  biome=Object.keys(worlds)[index%4];
  gravity=biomeGravity(biome);difficulty=level;
  terrain=Array.from({length:W},(_,x)=>390+14*Math.sin(x/115+index));
  const spacing=count>2?970/(count-1):345;
  units=Array.from({length:count},(_,i)=>{
    const t=(index+i)%types.length,max=chassisMaxHealth(t,profile);
    return {t,x:(count>2?65:310)+spacing*i,hp:max,max,credits:0,ammo:arsenal({t}).map(w=>w[3]),ai:i!==0,angle:i===0?45:135,power:65};
  });
  turn=0;busy=false;over=false;shots=[];effects=[];particles=[];damageLabels=[];
  initializeWind();windWarning=0;resetSupply();
  let rounds=1, attacks=0,hits=0,special=0,repair=0,shifts=0,allSpecialUsed=0,totalDamage=0;
  while(units.filter(u=>u.hp>0).length>1&&rounds<=65){
    const actor=units[turn], priorAmmo=actor.ammo.slice(), priorHealth=units.map(u=>u.hp);
    takeAITurn(actor);
    special+=priorAmmo.slice(1).reduce((sum,n,i)=>sum+Math.max(0,n-actor.ammo[i+1]),0);
    attacks++;
    let positiveRepair=0;
    while(shots.length){
      const old=actor.hp;
      tickSupply();shots=shots.filter(step);
      positiveRepair+=Math.max(0,actor.hp-old);
    }
    repair+=positiveRepair;
    const damage=priorHealth.reduce((sum,hp,i)=>i===turn?sum:sum+Math.max(0,hp-units[i].hp),0);
    if(damage)hits++;
    totalDamage+=damage;
    if(priorAmmo.slice(1).some(v=>v>0)&&actor.ammo.slice(1).every(v=>v===0))allSpecialUsed++;
    effects=[];particles=[];damageLabels=[];busy=false;
    if(units.filter(u=>u.hp>0).length<=1) break;
    const previous=turn;
    do{turn=(turn+1)%count}while(units[turn].hp<=0);
    if(turn<=previous){
      rounds++;completeWindRound();
      if(windWarning){shifts++;windWarning=0}
    }
  }
  return {profile,level,chassis:types[index%6][0],count,rounds,attacks,hits,special,
    repair,shifts,allSpecialUsed,totalDamage,supply:supply.state==='hit',complete:units.filter(u=>u.hp>0).length<=1};
}
const rows=[];
for(const profile of Object.keys(combatProfiles)){
  for(const level of ['Easy','Medium','Hard']){
    for(let i=0;i<6;i++)rows.push(simulate(profile,i,level,2));
    rows.push(simulate(profile,2,level,8));
  }
}
console.log(JSON.stringify(rows));
`);
