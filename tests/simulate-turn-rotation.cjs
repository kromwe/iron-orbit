'use strict';

// Same seed, geometry, pilot, enemy roster and AI aim in both variants.
// The clock includes projectile frames plus normal AI reaction and aiming time.
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({console,performance,URLSearchParams,location:{search:''},matchMedia:()=>({matches:false})});
const run=code=>vm.runInContext(code,context);
for(const file of ['config','atmosphere','collision','terrain','combat','rendering','supply','turn-rotation','ai'])
  run(fs.readFileSync(__dirname+'/../js/'+file+'.js','utf8'));
run(`
const W=1100,H=510;
let campaign=null,missionState=null,terrain,units,turn,wind,gravity,shots,paused=false,busy,over,mode='local',round=1,biome,token=0,damageLabels,effects,particles,notice,combatRound=1;
const $=id=>id==='diff'?{value:'Easy'}:{dataset:{},style:{setProperty(){}},classList:{remove(){}}};
function sync(){}
function missionDefinition(){return null;}
function finish(){}
function playWeaponSound(){}
function beep(){}
function playWindWarning(){}
function recordMechHit(){}
const combatHostile=(a,b)=>a!==b&&a.ai!==b.ai;
const sampleCount=4;

function battle(count,seed,rotated){
  let random=seed;
  Math.random=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/2**32);
  biome=['Highlands','Desert','Frozen','Volcanic'][seed%sampleCount];
  gravity=biomeGravity(biome);
  terrain=Array.from({length:W},(_,x)=>387+15*Math.sin(x/112+seed));
  units=Array.from({length:count+1},(_,index)=>{
    const t=index?(seed+index)%types.length:0;
    const max=chassisMaxHealth(t,'standard');
    return {t,x:index?325+(index-1)*139:88,hp:max,max,credits:0,ammo:arsenal({t}).map(w=>w[3]),
      ai:index>0,angle:index?155:25,power:65};
  });
  turn=0;combatRound=1;busy=false;over=false;shots=[];effects=[];particles=[];damageLabels=[];
  rotatingTurns=rotated?createTurnRotation(units):null;
  initializeWind();windWarning=0;resetSupply();
  let player=0,enemy=0,damage=0,time=0,priorPlayer=0,intervals=0,gap=0,limit=160;
  while(units[0].hp>0&&units.slice(1).some(unit=>unit.hp>0)&&limit--){
    const actor=units[turn],health=units[0].hp;
    if(turn){
      enemy++;
      time+=800+enemyAimTicks*1000/60;
    }else{
      if(player++){gap+=time-priorPlayer;intervals++;}
      priorPlayer=time;
    }
    takeAITurn(actor);
    while(shots.length){
      tickSupply();shots=shots.filter(step);time+=1000/60;
    }
    damage+=Math.max(0,health-units[0].hp);
    effects=[];particles=[];damageLabels=[];busy=false;
    const eligible=rotationGroundSeats(units,combatHostile);
    if(units[0].hp<=0||!eligible.length)break;
    if(rotated){
      rotationSettle(rotatingTurns,turn);
      if(rotationComplete(rotatingTurns,eligible,false)){
        combatRound++;completeWindRound();windWarning=0;
        rotatingTurns.cycle=[];rotatingTurns.playerDone=false;
      }
      turn=rotationNextSeat(rotatingTurns,eligible,()=>true);
      rotationOpen(rotatingTurns,turn,combatRound);
    }else{
      const previous=turn;
      do{turn=(turn+1)%units.length;}while(units[turn].hp<=0);
      if(turn<=previous){combatRound++;completeWindRound();windWarning=0;}
    }
  }
  return {player,enemy,damage,time,gap,intervals,won:units[0].hp>0&&units.slice(1).every(u=>u.hp<=0),bounded:limit>=0};
}
for(let count=1;count<=5;count++){
  for(const rotated of [false,true]){
    const rows=Array.from({length:sampleCount},(_,index)=>battle(count,431+index*53,rotated));
    const sum=key=>rows.reduce((total,row)=>total+row[key],0);
    const mean=key=>Math.round(sum(key)/rows.length*10)/10;
    console.log(JSON.stringify({hostiles:count,schedule:rotated?'rotation':'full-roster',samples:rows.length,
      playerTurns:mean('player'),enemyTurns:mean('enemy'),gapSeconds:Math.round(sum('gap')/sum('intervals')/100)/10,
      seconds:mean('time')/1000,damage:mean('damage'),wins:sum('won'),bounded:rows.every(row=>row.bounded)}));
  }
}
`);
