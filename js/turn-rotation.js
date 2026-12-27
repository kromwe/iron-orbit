'use strict';

// Ground roster seats never move during a battle. Reinforcements append;
// reserve deployment replaces seat zero without changing the enemy cursor.
const rotatingAirSeat=-1;
let rotatingTurns=null;

function usesTurnRotation(operation,fortress){
  return !fortress&&(operation==='campaign'||operation==='arcade');
}

function createTurnRotation(roster,round=1,active=0,migrate=false){
  const prior=migrate?roster.flatMap((unit,index)=>index>0&&index<active&&
    unit.ai&&!unit.objectiveAsset&&unit.hp>0?[index]:[]):[];
  return {cursor:active,active,serial:migrate?round*roster.length+active:1,
    clocks:roster.map((_,index)=>Math.max(0,round-Number(index>active))),
    cycle:prior.slice(),interval:prior.slice(),playerDone:active!==0,forcePlayer:false};
}

function actorTurnClock(unit){
  return rotatingTurns ? rotatingTurns.clocks[units.indexOf(unit)]??combatRound-1 : combatRound;
}

function activeRotatingAirTurn(){
  return rotatingTurns?.active===rotatingAirSeat;
}

function rotationGroundSeats(roster,hostile,aircraft,canAct=()=>true){
  const living=roster.filter(unit=>unit.hp>0&&!unit.objectiveEscaped&&!unit.objectiveWithdrawn);
  if(aircraft?.hp>0)living.push(aircraft);
  return roster.flatMap((unit,seat)=>seat>0&&unit.ai&&!unit.objectiveAsset&&living.includes(unit)&&canAct(unit)&&
    living.some(target=>target!==unit&&hostile(unit,target))?[seat]:[]);
}

function rotationNextSeat(state,seats,hostile,{air=false,convoy,maximum=rotatingHostileTurns}={}){
  if(state.forcePlayer)return 0;
  const interval=new Set(state.interval), cycle=new Set(state.cycle);
  const spent=state.interval.filter(seat=>seat===rotatingAirSeat||hostile(seat)).length;
  const support=state.interval.some(seat=>seat!==rotatingAirSeat&&!hostile(seat));
  if(air&&spent<maximum&&!interval.has(rotatingAirSeat))return rotatingAirSeat;
  const ordered=[...seats.filter(seat=>seat>state.cursor),...seats.filter(seat=>seat<=state.cursor)];
  const seat=ordered.find(seat=>!interval.has(seat)&&!cycle.has(seat)&&
    (hostile(seat)?spent<maximum:!support));
  return seat??convoy??0;
}

function rotationComplete(state,eligible,convoyPending){
  return state.playerDone&&!convoyPending&&eligible.every(seat=>state.cycle.includes(seat));
}

function rotationSettle(state,seat,convoy=false){
  if(seat===0)state.playerDone=true;
  else if(!state.cycle.includes(seat))state.cycle.push(seat);
  if(seat!==0&&!convoy&&!state.interval.includes(seat))state.interval.push(seat);
}

function rotationOpen(state,seat,round,convoy=false){
  state.active=seat;
  state.serial++;
  if(seat===0){
    state.interval=[];
    state.forcePlayer=false;
  }else if(seat!==rotatingAirSeat&&!convoy)state.cursor=seat;
  if(seat>=0)state.clocks[seat]=(state.clocks[seat]??round-1)+1;
}

function resetTurnRotation(saved){
  rotatingTurns=usesTurnRotation(mode,Boolean(typeof missionState!=='undefined'&&missionState))?
    saved?structuredClone(saved):createTurnRotation(units,combatRound,turn,Boolean(arguments.length)):null;
}

function validTurnRotation(saved){
  const state=saved.rotation;
  if(state===undefined)return true;
  const size=saved.units.length;
  const seat=index=>Number.isInteger(index)&&index>=rotatingAirSeat&&index<size;
  const list=seats=>Array.isArray(seats)&&seats.every(index=>seat(index)&&index!==0)&&new Set(seats).size===seats.length;
  return Boolean(state&&usesTurnRotation(saved.mode,Boolean(saved.mission))&&
    Number.isInteger(state.cursor)&&state.cursor>=0&&state.cursor<size&&seat(state.active)&&
    // Checkpoints can be taken at any settled ground/player boundary.
    state.active===saved.turn&&Number.isSafeInteger(state.serial)&&state.serial>=1&&
    list(state.cycle)&&list(state.interval)&&typeof state.playerDone==='boolean'&&typeof state.forcePlayer==='boolean'&&
    Array.isArray(state.clocks)&&state.clocks.length<=size&&state.clocks.every(value=>value===null||
      Number.isSafeInteger(value)&&value>=0&&value<=state.serial+saved.combatRound));
}

function rotatingConvoySeat(){
  if(typeof campaignObjective==='undefined'||!campaignObjective?.rules.transports||
    combatRound<=campaignObjective.rules.graceRounds||campaignObjective.state.convoyRound===combatRound)return;
  const seat=units.findIndex(unit=>unit.objectiveAsset==='convoy'&&unit.hp>0&&!unit.objectiveEscaped);
  if(seat>0)return seat;
}

function isRotatingHostileSeat(seat){
  return combatHostile(units[0],units[seat]);
}

function settleRotatingActor(airAction=true){
  const active=rotatingTurns.active;
  if(active===rotatingAirSeat&&!airAction)return;
  rotationSettle(rotatingTurns,active,Boolean(units[active]?.objectiveAsset==='convoy'));
}

function rotatingGroundOpportunities(){
  const aircraft=typeof aircraftSupport==='undefined'?null:aircraftSupport.active;
  return rotationGroundSeats(units,combatHostile,aircraft,unit=>
    typeof weaponAvailable!=='function'||arsenal(unit).some((_,slot)=>weaponAvailable(unit,slot,true)));
}

function rotatingRoundComplete(){
  const seats=rotatingGroundOpportunities();
  if(rotatingAircraftOpportunity(seats)&&!rotatingTurns.interval.includes(rotatingAirSeat)&&
    rotatingTurns.interval.filter(seat=>seat===rotatingAirSeat||isRotatingHostileSeat(seat)).length<rotatingHostileTurns)
    return false;
  return rotationComplete(rotatingTurns,seats,rotatingConvoySeat()!==undefined);
}

function rotatingAircraftDispatcher(eligible){
  const hostile=eligible.filter(isRotatingHostileSeat);
  return hostile.find(seat=>seat>rotatingTurns.cursor)??hostile[0]??0;
}

function rotatingAircraftOpportunity(eligible){
  if(typeof aircraftSupport==='undefined'||!hasAtmosphericWind(biome)||aircraftSupport.checkedRound===combatRound)return false;
  return Boolean(aircraftSupport.active?.hp>0||
    typeof aircraftDispatchPolicy==='function'&&aircraftDispatchPolicy(false,rotatingAircraftDispatcher(eligible)));
}

function openNextRotatingTurn(){
  const eligible=rotatingGroundOpportunities();
  // After the last escort dies, the empty roster alone cannot release the
  // next convoy move. It still needs this battlefield round's player action.
  const convoy=rotatingTurns.playerDone&&eligible.every(seat=>rotatingTurns.cycle.includes(seat))?
    rotatingConvoySeat():undefined;
  const seat=rotationNextSeat(rotatingTurns,eligible,isRotatingHostileSeat,{air:rotatingAircraftOpportunity(eligible),convoy});
  rotationOpen(rotatingTurns,seat,combatRound,seat===convoy);
  // Aircraft use a hostile dispatcher where possible. They are never inserted
  // in the ground roster, and their action has no ground hazards or aim state.
  turn=seat===rotatingAirSeat?rotatingAircraftDispatcher(eligible):seat;
  return seat;
}
