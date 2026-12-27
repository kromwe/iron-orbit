'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({assert,console,structuredClone,URLSearchParams,location:{search:''}});
const run=code=>vm.runInContext(code,context);
for(const file of ['config','turn-rotation','ai','terrain','combat'])
  run(fs.readFileSync(__dirname+'/../js/'+file+'.js','utf8'));

run(`
const W=1100;
let mode='campaign',missionState=null,combatRound=1,turn=0,units=[],paused=false,windWarning=0,busy=false,over=false,token=0,notice='';
let campaignObjective, aircraftSupport={active:null,nextRound:2,checkedRound:0},biome='Desert',air=false;
const aircraftSupportRules={firstRound:2};
hasAtmosphericWind=()=>air;
const combatHostile=(a,b)=>a!==b&&a.role!==b.role&&(a.role==='hostile'||b.role==='hostile'||a.role==='neutral'&&b.relation==='rival');
arsenal=()=>[['Primary']];
weaponAvailable=u=>!u.disarmed;
const make=(hostile,additional=[])=>[
  {role:'player',hp:100,x:80},...Array.from({length:hostile},(_,i)=>({role:'hostile',hp:50,x:200+i*120,ai:true})),...additional];
function start(hostile,additional){
  units=make(hostile,additional); combatRound=1; turn=0; resetTurnRotation();
}
function advance(options){
  if(rotatingTurns.active!==-1||options?.airAction!==false)settleRotatingActor();
  if(rotatingRoundComplete()){
    combatRound++;
    rotatingTurns.cycle=[];
    rotatingTurns.playerDone=false;
  }
  return openNextRotatingTurn();
}
for(const count of [0,1,2,3,4,5,8]){
  start(count);
  const passes=[], all=new Set();
  for(let i=0;i<90;i++){
    const next=advance();
    if(next===0){
      assert.ok(passes.length<=Math.min(count,2));
      assert.equal(new Set(passes).size,passes.length);
      passes.length=0;
    }else{passes.push(next);all.add(next);}
    const saved=JSON.parse(JSON.stringify({mode,turn,units,combatRound,rotation:rotatingTurns}));
    assert.ok(validTurnRotation(saved));
    resetTurnRotation(saved.rotation);
  }
  assert.equal(all.size,count);
}
start(5);
assert.deepEqual(Array.from({length:12},()=>advance()),[1,2,0,3,4,0,5,1,0,2,3,0]);
assert.equal(combatRound,2);
assert.equal(actorTurnClock(units[0]),5);

start(4,[{role:'friendly',hp:100,ai:true},{role:'neutral',hp:100,ai:true},{role:'rescue',objectiveAsset:'rescue',hp:100,ai:true}]);
assert.equal(advance(),1);
units[2].hp=0;
units[3].disarmed=true;
units.push({role:'hostile',hp:75,ai:true,vehicleId:'rampart'});
const traced=Array.from({length:20},()=>advance());
assert.ok(traced.includes(4)&&traced.includes(5)&&traced.includes(6)&&traced.includes(8));
assert.ok(!traced.includes(2)&&!traced.includes(3)&&!traced.includes(7));
assert.ok(traced.join(',').split(',0,').every(chunk=>chunk.split(',').filter(seat=>seat==='5'||seat==='6').length<=1));

start(3);
assert.equal(advance(),1);
assert.equal(advance(),2);
assert.equal(advance(),0);
aircraftSupport={active:{role:'hostile',hp:50,aircraftId:'viper'},checkedRound:0,nextRound:2};
air=true;
assert.equal(advance(),-1);
aircraftSupport.checkedRound=combatRound;
assert.equal(advance(),3);
assert.equal(advance(),0,'Air and ground action consume the same allowance');
units.slice(1).forEach(unit=>unit.hp=0);
assert.equal(advance(),-1);
aircraftSupport.checkedRound=combatRound;
assert.equal(advance(),0,'Air-only opposition alternates with the player');
assert.ok(actorTurnClock(units[0])>combatRound);
air=false;
aircraftSupport.active=null;

start(2,[{role:'hostile',hp:70,ai:true,objectiveAsset:'convoy'}]);
combatRound=2;
campaignObjective={rules:{transports:['truck'],graceRounds:1},state:{convoyRound:0}};
assert.deepEqual([advance(),advance(),advance()],[1,2,3]);
campaignObjective.state.convoyRound=2;
assert.equal(advance(),0);
assert.equal(combatRound,3);

start(0,[{role:'hostile',hp:70,ai:true,objectiveAsset:'convoy'}]);
campaignObjective.state.convoyRound=0;
combatRound=2;
for(let round=2;round<=4;round++){
  assert.equal(advance(),1,'The convoy moves once after the player acts');
  campaignObjective.state.convoyRound=round;
  assert.equal(advance(),0,'Finishing convoy movement gives control back to the player');
  assert.equal(combatRound,round+1);
}
campaignObjective=null;
for(const name of ['local','ground-test','aircraft-test','fortress']){
  mode=name;resetTurnRotation();assert.equal(rotatingTurns,null);
}
mode='arcade';missionState={type:'fortress'};resetTurnRotation();assert.equal(rotatingTurns,null);
missionState=null;mode='campaign';
start(5);
turn=3;combatRound=4;resetTurnRotation(undefined);
assert.deepEqual(rotatingTurns.interval,[1,2]);
assert.equal(advance(),0,'Legacy mid-round slots are not scheduled again');

let measured=[];
environmentArtwork=()=>({materials:{}});
ground=()=>400;
mechScale=()=>1;
const isFortressBattle=()=>false;
const recordMechHit=()=>{};
showDamageLabel=()=>{};
applyMechHitPoints=(unit,damage)=>{unit.hp-=damage;measured.push(damage);};
impactLabelDelay=()=>10;
let terrain=Array(W).fill(400);
start(5);
units.forEach(unit=>unit.x=300);
restoreGroundHazards();
placeGroundHazard('Ion Lance',300,400);
assert.equal(applyGroundHazards(),undefined);
for(let i=0;i<24;i++){
  advance();
  applyGroundHazards();
  applyGroundHazards();
}
assert.deepEqual(units.map(unit=>unit.hp),[88,38,38,38,38,38]);
assert.equal(measured.length,12,'Each actor gets at most two ticks even when player turns outnumber rounds');

start(3);
units.forEach(unit=>unit.x=300);
restoreGroundHazards();
placeGroundHazard('Inferno Shell',300,400);
advance();
applyGroundHazards();
const snapshot=JSON.parse(JSON.stringify({rotation:rotatingTurns,groundHazards}));
resetTurnRotation(snapshot.rotation);
restoreGroundHazards(snapshot.groundHazards);
applyGroundHazards();
assert.equal(units[1].hp,42,'Restoring a turn cannot replay its hazard');
advance();
assert.ok(deferGroundHazardsForImpact());
applyGroundHazards();
assert.equal(units[2].hp,42);

start(5);
const player=units[0];
player.t=0;player.vanguardJump={readyRound:4,airborne:false};
player.powerRecoveryRound=4;player.failedSystems=['power'];
assert.ok(applyElectronicInterference(player,()=>0));
const checked=[];
for(let i=0;checked.length<3&&i<20;i++){
  if(advance()!==0)continue;
  updateElectronicInterference(player);
  checked.push([actorTurnClock(player),vanguardJumpReady(player),updatePlayerPowerRecovery(player),player.electronicJam.recovered]);
}
assert.deepEqual(checked,[[2,false,false,false],[3,false,false,true],[4,true,true,true]]);
assert.ok(combatRound<actorTurnClock(player),'Cooldowns count player opportunities, not full roster cycles');

let time=0,serial=0,played=[];
const timers=new Map();
const performance={now:()=>time};
const setTimeout=(callback,ms)=>{const id=++serial;timers.set(id,{callback,due:time+ms});return id;};
const clearTimeout=id=>timers.delete(id);
const beginAircraftTurn=()=>false;
const originalAI=takeAITurn;
takeAITurn=u=>played.push(u);
const finish=()=>{};
start(3);advance();
schedule();
time=300;pauseAI();paused=true;
assert.equal(timers.size,0);
assert.equal(pendingAI.remaining,500);
time=1000;paused=false;resumeAI();resumeAI();
assert.equal(timers.size,1);
const [job]=timers.values();assert.equal(job.due,1500);job.callback();
assert.deepEqual(played,[units[1]]);
schedule();const callback=pendingAI.timer;
cancelAI();assert.ok(!timers.has(callback));
takeAITurn=originalAI;
`);
console.log('Rotating turns passed for zero to eight hostiles, reinforcements, friendly and neutral actors, aircraft, convoy cycles, pauses, hazard ticks and checkpoints.');
