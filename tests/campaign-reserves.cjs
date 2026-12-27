'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({assert, console, URLSearchParams, location:{search:''}});
const run = code => vm.runInContext(code,context);
run(`
  const nodes=new Map(), arena={inert:false}, W=1100;
  function element() {
    return {hidden:true,dataset:{},children:[],append(){},addEventListener(){},focus(){},
      classList:{add(){},remove(){}},setAttribute(){},
      replaceChildren(...next){this.children=next;}};
  }
  const $=id=>nodes.has(id)?nodes.get(id):nodes.set(id,element()).get(id);
  const document={createElement:element,querySelector:()=>arena};
  const holographicChassisCard=(name,t,max,hp,disabled)=>Object.assign(element(),{disabled,hp});
  let campaign={lostChassis:[]},arcade,mode='campaign',units,turn,terrain,paused=false,over=false,busy=false,
    shots=[],orbitalBeam=null,orbitalAim=null,windWarning=0,hazardPresentationTicks=0,combatRound,notice='',
    missionState=null,round=1;
  const particles=[],effects=[],events=[],cues=[];
  const combatComputer={reserve:(stage,count)=>events.push([stage,count])};
  let hazard,settled,scheduled,initialized,airThreat;
  const arcadeOutcomes=[];
  const recordArcadeOutcome=(...outcome)=>arcadeOutcomes.push(outcome);
  const arcadeCycle=battle=>(battle-1)%5+1;
  let defeatedThisAttack=new Set(),scavengerQueue=[];
  const windMotionReduced=()=>true,mechScale=()=>1;
  let biome="Highlands";
  const mechSpriteWidths=[85,81,79,83,83,85],mechSpriteHeight=104,ground=x=>terrain[Math.floor(x)];
  const aimFacing=()=>1,arsenal=()=>[[0,0,0,999],[0,0,0,2]],gun=()=>['Weapon'];
  const equipmentInventory=()=>({armour:1}),weaponAvailable=(_,slot)=>slot===0;
  const settleEquipmentAttack=()=>settled++,settleFortressAttack=()=>{},cancelAI=()=>{};
  const flushSystemsWarning=()=>{};
  const playReservePodCue=cue=>cues.push([cue,reserveDeployment.age]);
  const kickCombatShake=()=>{};
  const resolveBattleSalvage=()=>{},deferGroundHazardsForImpact=()=>false;
  const completeWindRound=()=>{},advanceEmergencyResupplyRound=()=>{};
  const activeAircraftThreat=()=>airThreat,recoveryReportsPending=()=>false;
  const isEmergencyResupplyBattle=()=>false,cancelEmergencyResupplyForBattleEnd=()=>{};
  const resetAtmosphere=()=>{},playWeaponSound=()=>{};
  const missionOutcome=()=>units[0].hp<=0?'defeat':'active';
  function applyGroundHazards() { if(hazard&&turn===0){hazard=false;units[0].hp=0;return units[1];} }
  function fixture(seat=0) {
    resetReserveDeployment(); campaign={lostChassis:[]}; battleEnding=null;
    turn=seat;combatRound=2;over=false;busy=true;missionState=null;mode='campaign';
    terrain=Array(W).fill(350);terrain[200]=390;
    units=[{x:200,t:0,hp:100,max:100,angle:20,power:42,credits:200,orbitalCharge:48},
      {x:820,t:1,hp:70,max:100,ai:true},{x:900,t:2,hp:50,max:100,ai:true}];
    hazard=airThreat=false; settled=scheduled=initialized=0;events.length=0;
  }
`);
for(const name of ['config','reserve-pod','reserves','ui']) {
  run(fs.readFileSync(path.resolve(__dirname,'../js',name+'.js'),'utf8'));
}
run(`
  sync=()=>{};updateCombatStatus=()=>{}; closeEquipmentInventory=()=>{};focusCombatSurface=()=>{};schedule=()=>scheduled++;initializeTurn=()=>initialized++;
  function deployReserve() {
    assert.equal(reserveDeployment.phase,'loss');
    battleEnding.age=battleEndingTicks-1;tickBattleEnding();
    assert.equal(reserveDeployment.phase,'selection');
    authorizeReserve();
    while(reserveDeployment)tickReserveDeployment();
  }
  fixture(1);
  units[0].hp=0;const originalTerrain=terrain, enemies=units.slice(1);
  finish();finish();assert.equal(settled,1);
  assert.equal(turn,1);assert.equal(combatRound,2);assert.equal(scheduled,0);
  deployReserve();
  assert.deepEqual(units.slice(1),enemies);
  assert.equal(terrain,originalTerrain);
  assert.equal(units[0].x,200);assert.equal(units[0].orbitalCharge,48);
  assert.deepEqual([units[0].angle,units[0].power],[5,20]);
  assert.equal(turn,2);assert.equal(combatRound,2);
  assert.equal(settled,1);assert.equal(scheduled,1);
  assert.deepEqual(events.map(event=>event[0]),['lost','select','inbound','online']);
  assert.deepEqual(cues,[['thrusters',8],['touchdown',24],['doors',40]]);
  assert.equal(validReserveCheckpoint({mode,campaign,units,over,reserveWrecks}),true);
  assert.equal(validReserveCheckpoint({mode,campaign:{lostChassis:[0,0]},units,over}),false);
  assert.equal(validReserveCheckpoint({mode,campaign:{lostChassis:[1]},units,over}),false);

  fixture(2);
  hazard=true; finish();
  assert.equal(turn,0);assert.equal(combatRound,3);assert.equal(scheduled,0);
  deployReserve();
  assert.equal(turn,0);assert.equal(combatRound,3);assert.equal(settled,1);
  assert.equal(initialized,1);assert.equal(scheduled,1);

  fixture(0); missionState={type:'fortress'};units[0].hp=0;finish();
  deployReserve();
  assert.equal(missionState.type,'fortress');assert.equal(turn,1);assert.equal(over,false);

  fixture(); campaign.lostChassis=[1,2,3,4,5]; units[0].hp=0; finish();
  assert.equal(over,true);assert.equal(reserveDeployment,null);
  assert.deepEqual(JSON.parse(JSON.stringify(campaign)).lostChassis,[1,2,3,4,5,0]);
  assert.ok(reservesExhausted());
  assert.deepEqual(events.map(event=>event[0]),['lost','exhausted']);

  fixture(2); mode='arcade'; round=5; missionState={type:'fortress'};
  arcade={wins:4,fortresses:0,enemies:8}; units[0].hp=0;
  assert.equal(validReserveCheckpoint({mode,arcade,units,over}),true,'legacy Arcade roster');
  finish();
  deployReserve();
  assert.deepEqual(arcade,{wins:4,fortresses:0,enemies:8,lostChassis:[0]});
  assert.equal(arcadeOutcomes.length,0,'recoverable Arcade losses must not record an outcome');
  assert.equal(validReserveCheckpoint({mode,arcade,units,over,reserveWrecks}),true);
  assert.equal(validReserveCheckpoint({mode,arcade:{lostChassis:[0,8]},units,over}),false);
  assert.equal(validReserveCheckpoint({mode:'local',units,over,reserveWrecks}),false);

  arcade.lostChassis=remainingReserves().filter(t=>t!==units[0].t).concat(0);
  units[0].hp=0; finish();
  assert.deepEqual(arcadeOutcomes,[[false,true]],'exhausting the Arcade roster records one fortress defeat');
  assert.equal(over,true);assert.equal(reserveDeployment,null);
  assert.deepEqual(events.map(event=>event[0]),['lost','select','inbound','online','lost','exhausted']);
`);
run(fs.readFileSync(path.resolve(__dirname,'../js/turn-rotation.js'),'utf8'));
run(`
  const combatHostile=(one,two)=>one.ai!==two.ai;
  fixture();
  resetTurnRotation();
  finish();
  assert.equal(turn,1);
  const enemy=turn;
  units[0].hp=0;
  finish();
  assert.ok(reserveDeployment);
  assert.equal(rotatingTurns.cursor,enemy);
  deployReserve();
  assert.equal(turn,0,'Replacing a chassis restores player control immediately');
  assert.equal(rotatingTurns.cursor,enemy);
  assert.ok(rotatingTurns.cycle.includes(enemy));
  finish();
  assert.equal(turn,2,'The next hostile inherits the preserved cursor');
`);
console.log('Campaign and Arcade reserves preserve attack settlement, hazard turns, fortress state, checkpoint rosters and final defeat.');
