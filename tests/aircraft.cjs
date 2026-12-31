'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const ctx=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
const run=source=>vm.runInContext(source,ctx);
for(const file of ['config','force-registry','combat-balance','collision','terrain','combat','ground-vehicles','aircraft','deployment','story'])
  run(readFileSync(join(__dirname,'../js',file+'.js'),'utf8'));
run(`
const W=1100,H=510;
let terrain=Array(W).fill(408),biome='Highlands',round=4,combatRound=1,mode='aircraft-test',turn=1;
let wind=0,gravity=biomeGravity(biome),units=[],reduced=false,paused=false,busy=false,over=false,notice='',finishCalls=0;
const effects=[],damageLabels=[],notices=[],tacticalLabelBounds=[];
const queueTacticalInfo=title=>notices.push(title);
let selected='talon';
const $=()=>({value:selected});
const windMotionReduced=()=>reduced;
const sync=()=>{};
const preloadCombatAircraft=()=>{};
const playWeaponSound=()=>{};
const recordMechHit=()=>{};
let finish=()=>{finishCalls++;};
const takeAITurn=finish;
let beginReserveDeployment;
const isEmergencyResupplyBattle=()=>true;
const make=(x,ai=false)=>({x,ai,hp:110,max:110,angle:ai?135:35,t:0,credits:0,ammo:[999,0,0,0,0]});
units=[make(110),make(880,true)];
units[0].hp=0;
let resumeReserve;
beginReserveDeployment=resume=>{resumeReserve=resume;return true;};
finishAircraftAction({unit:{legs:0}});
assert.equal(finishCalls,0,'the ground turn waits while a reserve is deploying');
assert.equal(turn,1);
resumeReserve();
assert.equal(finishCalls,1,'ground initiative resumes after the reserve arrives');
beginReserveDeployment=undefined;
const runAction=()=>{for(let i=0;aircraftAction&&i<800;i++)tickAircraftAction();assert.equal(aircraftAction,null);};
for(const [x,draw,direction] of [[110,.1,-1],[550,.1,-1],[550,.9,1],[990,.1,1]]){
  units=[make(x),{...make(800,true),factionId:'crimson-dominion'}];
  selected='talon';combatRound=1;resetAircraftSupport();
  assert.ok(beginAircraftTurn(()=>draw));
  const craft=aircraftSupport.active;
  assert.equal(craft.travelDirection,direction);
  assert.equal(craft.runTarget,0);
  runAction();
  const shot=aircraftAttackSolution(craft);
  assert.ok(shot&&shot.vx*direction>0);
  units[0].x=craft.x-direction*150;
  assert.equal(aircraftAttackSolution(craft),null,'a target crossing the nose cannot be attacked from behind');
  combatRound=2;
  const saved=JSON.parse(JSON.stringify(aircraftSupport));
  assert.ok(validAircraftSupport(saved,biome,battleProfile,combatRound));
  resetAircraftSupport(saved);
  assert.ok(beginAircraftTurn(()=>.5));
  assert.ok(aircraftAction.departing);
  const before=units[0].hp;
  runAction();
  assert.equal(units[0].hp,before);
  assert.equal(aircraftSupport.active,null);
}
for(const phase of ['approach','bank','departure']){
  units=[make(110),{...make(800,true),factionId:'crimson-dominion'}];
  selected='talon';combatRound=1;resetAircraftSupport();
  assert.ok(beginAircraftTurn(()=>.4));
  if(phase!=='approach'){
    runAction();
    units[0].x=aircraftSupport.active.x+65;
    combatRound=2;
    assert.ok(beginAircraftTurn(()=>.4));
    assert.equal(aircraftAction.phase,'turn');
    if(phase==='departure')for(let i=0;i<aircraftBankTicks;i++)tickAircraftAction();
  }else{
    for(let i=0;aircraftSupport.active.x>=W&&i<100;i++)tickAircraftAction();
  }
  const airframe=aircraftSupport.active;
  const before=finishCalls;
  assert.ok(applyAircraftDamage(units[0],airframe,airframe.hp,true));
  assert.equal(aircraftSupport.wrecks.length,1,phase+' creates exactly one wreck');
  tickAircraftAction();
  assert.equal(aircraftAction,null);
  assert.equal(finishCalls,before+1,phase+' settles the interrupted action once');
}
for(const id of combatAircraftIds){
  selected=id;resetAircraftSupport();scavengerQueue.length=0;units=[make(110),make(880,true)];combatRound=1;finishCalls=0;
  const spec=combatAircraft[id];
  assert.equal(beginAircraftTurn(()=>.4),true);
  assert.equal(aircraftSupport.active.aircraftId,id);
  assert.ok(aircraftAction.to>W-135,'entry stops near the edge');
  units[1].factionId='crimson-dominion';
  assert.ok(aircraftAction.to-units[0].x>850,'the first pass covers a distant hostile');
  assert.equal(aircraftTeamHostile(aircraftSupport.active,units[1]),false);
  assert.equal(aircraftSupport.active.hp,spec.health);
  const fixed=aircraftSupport.active.x;
  paused=true;tickAircraftAction();
  assert.equal(aircraftSupport.active.x,fixed);
  paused=false;runAction();
  assert.equal(finishCalls,1);
  assert.equal(units[0].hp,110-spec.damage,'the first pass attacks the far edge once');
  assert.equal(units[1].hp,110,'the aircraft does not attack allied forces');
  assert.equal(beginAircraftTurn(()=>0),false,'support cannot act twice in a round');
  const unit=aircraftSupport.active, body=aircraftCollisionBody();
  assert.ok(unit.y>=aircraftMinimumCenter(spec));
  assert.ok(id==='viper'?unit.y>=180:unit.y<=H/3);
  const held=[unit.x,unit.y,unit.pitch];
  tickAircraftAction();
  assert.deepEqual([unit.x,unit.y,unit.pitch],held);
  const hit=traceProjectile({x:unit.x+70,y:unit.y,age:10},unit.x-75,unit.y,units[0],collisionBodies());
  assert.equal(hit.unit,body.unit);
  const saved=JSON.parse(JSON.stringify(aircraftSupport));
  assert.ok(validAircraftSupport(saved,biome,battleProfile,combatRound));
  resetAircraftSupport(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual([aircraftSupport.active.x,aircraftSupport.active.y,aircraftSupport.active.legs],[unit.x,unit.y,1]);

  if(id==='viper'){
    const pilot=units[0], hover={...aircraftSupport.active,x:W/2};
    const [left,right]=[.28,.72].map(input=>nextAircraftAction(hover,spec,()=>input).to);
    assert.ok(left<hover.x&&right>hover.x,'Viper can move in either direction');
    for(combatRound=2;combatRound<=9;combatRound++){
      assert.ok(beginAircraftTurn(()=>.20));
      assert.ok(Math.abs(aircraftAction.to-aircraftAction.from)<=spec.stride[1]);
      runAction();
    }
    assert.ok(aircraftSupport.active);
    assert.equal(units[0].hp,110-9*spec.damage,'Viper keeps one attack per round');
  }else{
    let sawReturn=false;
    for(combatRound=2;aircraftSupport.active&&combatRound<=12;combatRound++){
      const current=aircraftSupport.active;
      const before=units[0].hp;
      assert.ok(beginAircraftTurn(()=>.50));
      const {from,to,duration,departing}=aircraftAction;
      assert.ok(Math.abs(to-from)/duration<=spec.speed[1], 'return to the entry side keeps the speed cap');
      if(departing){
        assert.ok(to>W+spec.width*.5,'return to the right-hand entry edge');
        assert.equal(aircraftAction.phase,'turn');
        tickAircraftAction();
        assert.ok(aircraftBankPose(current).yaw<1&&aircraftBankPose(current).yaw>0);
        assert.equal(current.facing,-1,'the jet does not flip at the start of its bank');
        sawReturn=true;
      }else {
        assert.ok(from-to>0&&from-to<=spec.stride[1]+1);
        assert.ok(to>=units[0].x+fixedWingRun[id].turnDistance);
      }
      runAction();
      if(departing)assert.equal(units[0].hp,before,'the return leg never fires');
      else assert.ok(before-units[0].hp<=spec.damage,'at most one attack per round');
    }
    assert.ok(sawReturn);
    assert.equal(aircraftSupport.active,null,'fixed wing passes leave without wreckage');
    assert.equal(aircraftSupport.wrecks.length,0);
  }
  resetAircraftSupport(JSON.parse(JSON.stringify(saved)));
  const active=aircraftSupport.active;
  assert.equal(damageCombatAircraft(units[0],active.x,active.y,active.max,true,30,.5),active.max);
  assert.equal(aircraftSupport.active,null);
  assert.equal(aircraftCollisionBody(),null);
  assert.equal(aircraftSupport.wrecks.length,1);
  assert.equal(scavengerQueue.length,0,'crashing aircraft are not available to the Scavenger');
  while(aircraftSupport.wrecks[0].ticks<spec.crash[0])tickAircraftWrecks();
  const wreck=aircraftSupport.wrecks[0];
  assert.ok(wreck.x>=0&&wreck.x<W);
  assert.equal(scavengerQueue.length,1);
  const stop=scavengerQueue[0].route[0];
  assert.deepEqual(stop.airWreck,{id:wreck.id,aircraftId:id,x:wreck.x});
  assert.equal(wreck.salvagePilot,undefined);
  tickAircraftWrecks();
  assert.equal(scavengerQueue.length,1);
  const smaller=planScavengerRecovery(units[0],wreck,()=>.7);
  assert.equal(smaller.rounds,1);
  restoreScavengerQueue({scavengers:JSON.parse(JSON.stringify([scavengerQueue[0],scavengerQueue[0]]))});
  assert.equal(scavengerQueue.length,1,'checkpoint restores each air wreck only once');
  assert.equal(scavengerWreck(scavengerQueue[0].route[0]).x,wreck.x);
  assert.ok(validAircraftSupport(JSON.parse(JSON.stringify(aircraftSupport)),biome,battleProfile,combatRound));
}
terrain=Array.from({length:W},(_,x)=>435-233*Math.max(0,1-Math.abs(x-560)/165));
const obstacle={x:780,y:411,width:85,height:103};
const spec=combatAircraft.talon;
const route=planAircraftRoute(200,1010,undefined,spec,180,[obstacle]);
assert.ok(route);
assert.ok(route[100]<route[0]-23);
assert.ok(route.at(-1)>route[100]+23);
for(let i=0;i<route.length;i++){
  const x=200+810*i/(route.length-1);
  assert.ok(route[i]<=aircraftClearanceCeiling(x,spec,[obstacle])+1e-8);
  if(i)assert.ok(Math.abs(route[i]-route[i-1])<=1.45);
}
mode='arcade';round=4;battleProfile='standard';combatRound=1;resetAircraftSupport();
units=[make(110),make(900,true)];
assert.equal(beginAircraftTurn(()=>{throw Error('round one must not roll');}),false);
combatRound=2;
const vacuum=Object.keys(environmentDefinitions).find(name=>!hasAtmosphericWind(name));
biome=vacuum;assert.equal(beginAircraftTurn(()=>{throw Error('vacuum must not roll');}),false);
biome='Highlands';terrain=Array(W).fill(408);
let dispatchRolls=0;
assert.equal(beginAircraftTurn(()=>{dispatchRolls++;return .35;}),false);
assert.equal(beginAircraftTurn(()=>{dispatchRolls++;return .1;}),false);
assert.equal(dispatchRolls,1);
resetAircraftSupport();
assert.equal(beginAircraftTurn(()=>.3499),true);
const sortie=aircraftSupport.active;
assert.equal(beginAircraftTurn(()=>0),false);
runAction();
assert.equal(aircraftSupport.active,sortie);
for(const [roll,rounds] of [[0,3],[.5,4],[.999,5]]){
  cooldownAircraftSupport(()=>roll);
  assert.equal(aircraftSupport.nextRound,combatRound+rounds);
}
battleProfile='development';
assert.ok(aircraftSupport.active);
assert.equal(aircraftTeamHostile(aircraftSupport.active,{ai:true,factionId:'crimson-dominion'}),false);
assert.equal(aircraftTeamHostile(aircraftSupport.active,{ai:true,factionId:'iron-marauders'}),true);
assert.equal(validAircraftSupport(undefined,biome,battleProfile,combatRound),true);
// Real launch and swept-hit logic can reach both cruising planes even in high gravity.
terrain=Array(W).fill(408);wind=-.018;gravity=biomeGravity('Volcanic');
units=[make(65),make(900,true)];
for(const id of combatAircraftIds){
  const data=combatAircraft[id], unit=spawnCombatAircraft(id,battleProfile,W);
  unit.x=W-data.width*.5-30;
  unit.y=reachableCruiseY(unit.x,data.cruiseY[0]);
  aircraftSupport.active=unit;
  const bodies=collisionBodies();
  let reached=false;
  for(let angle=30;angle<=73&&!reached;angle++){
    for(let power=88;power<=100&&!reached;power+=2){
      const shot=launch(units[0],angle,power,0,1);
      while(!projectileExpired(shot)){
        const {x,y}=shot;
        advanceProjectile(shot);
        const contact=traceProjectile(shot,x,y,units[0],bodies);
        if(contact){reached=contact.unit===unit;break;}
      }
    }
  }
  assert.ok(reached,id+' is reachable at its inbound cruise height on high gravity and headwind');
}
// Evasion rolls once for the whole salvo and moves the live body without changing any shell.
wind=0;gravity=0;resetAircraftSupport();
const evasive=spawnCombatAircraft('talon',battleProfile,W);
Object.assign(evasive,{x:570,y:158,legs:1});aircraftSupport.active=evasive;
const shot={x:320,y:158,vx:10,vy:0,age:0,w:0,slot:0};
const salvo=[{...shot,y:55},{...shot},{...shot,launchDelay:10}];
const ballistic=JSON.stringify(salvo);
let rolls=0;
assert.equal(planAircraftEvasion(units[0],[salvo[0]],()=>{rolls++;return 0;}),false);
assert.equal(rolls,0,'a salvo that cannot hit does not roll');
assert.equal(planAircraftEvasion(units[0],salvo,()=>{rolls++;return .25;}),false);
assert.equal(rolls,1,'failed evasion rolls once for a multi-projectile salvo');
assert.deepEqual([evasive.x,evasive.y],[570,158]);
assert.ok(planAircraftEvasion(units[0],salvo,()=>{rolls++;return .24;}));
assert.equal(rolls,2);
assert.equal(planAircraftEvasion(units[0],salvo,()=>{rolls++;return 0;}),false);
assert.equal(rolls,2);
for(let i=0;aircraftEvasion&&i<70;i++)tickAircraftEvasion(true);
assert.equal(aircraftEvasion,null);
assert.deepEqual(notices,['EVASIVE MANEUVER']);
assert.notDeepEqual([evasive.x,evasive.y],[570,158]);
assert.equal(aircraftCollisionBody().x,evasive.x);
assert.equal(JSON.stringify(salvo),ballistic);
const nextHit=traceProjectile({x:evasive.x+110,y:evasive.y,age:10},evasive.x-110,evasive.y,units[0],collisionBodies());
assert.equal(nextHit.unit,evasive,'another projectile can still hit the moved hull');
assert.ok(damageCombatAircraft(units[0],evasive.x+15,evasive.y,10,false,25,.5)>0,'a nearby explosion still damages an evading aircraft');

// Real low trajectories stop on the first ridge, even when a target lies directly behind it.
gravity=.23;wind=0;
units=[make(820),make(900,true)];
const gunship=spawnCombatAircraft('viper',battleProfile,W);
Object.assign(gunship,{x:185,y:150,legs:1,facing:1});
aircraftSupport.active=gunship;
for(const height of [165,225]){
  terrain=Array.from({length:W},(_,x)=>x>=420&&x<=510?height:408);
  const low={x:220,y:215,vx:16,vy:0,age:0,aircraft:gunship};
  while(step(low)){}
  assert.ok(low.x>=419&&low.x<511);
  assert.equal(units[0].hp,110);
}
terrain=Array.from({length:W},(_,x)=>x>=420&&x<=510?72:408);
assert.equal(aircraftAttackSolution(gunship),null,'the solver skips a hostile behind a ridge it cannot clear downward');
const alternate=make(350);
units.push(alternate);
const close=aircraftAttackSolution(gunship);
assert.equal(close.kind,'gun','Viper uses direct fire on a nearby valid target');
while(step(close)){}
assert.equal(alternate.hp,102);
assert.equal(units[0].hp,110);
terrain=Array(W).fill(408);
units=[make(820),make(900,true)];
const flightProfiles=[];
for(const id of combatAircraftIds){
  const aircraft=spawnCombatAircraft(id,battleProfile,W);
  Object.assign(aircraft,{x:185,y:150,legs:1,facing:1});
  aircraftSupport.active=aircraft;
  const shot=aircraftAttackSolution(aircraft);
  assert.ok(shot&&shot.vy>=0,id+' can hit a clear distant target without launching upward');
  flightProfiles.push([shot.kind,shot.airGravity]);
  let previousY=shot.y;
  do {
    const flying=step(shot);
    assert.ok(shot.y>=previousY);
    previousY=shot.y;
    if(!flying)break;
  }while(true);
  assert.equal(units[0].hp,110-combatAircraft[id].damage);
  units[0].hp=110;
}
assert.deepEqual(flightProfiles.map(profile=>profile[0]),['gun','missile','bomb','rocket']);
const drops=flightProfiles.map(profile=>profile[1]);
assert.ok(drops[0]<drops[1]&&drops[1]<drops[3]&&drops[3]<drops[2]);
for(const vehicleId of groundVehicleIds){
  const wreck={...make(420,true),hp:0,vehicleId};
  units=[make(100),wreck];
  const stop=planScavengerRecovery(units[0],wreck,()=>.6);
  assert.equal(scavengerWreck(stop).x,420);
  assert.equal(stop.rounds,1);
}
const unsafe=[];
mode='aircraft-test';reduced=true;wind=0;gravity=biomeGravity('Highlands');
for (let fixture=1;fixture<=32;fixture++){
  let seed=fixture*191;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
  const p=random()*6,q=random()*6;
  const surface=Array.from({length:W},(_,x)=>clamp(345+65*Math.sin(x/125+p)+36*Math.sin(x/53+q)+15*Math.sin(x/23),175,455));
  for(const id of combatAircraftIds){
    units=[make(65),make(1035,true)];terrain=surface.slice();placeStandardDeployment(random);
    selected=id;resetAircraftSupport();
    for(combatRound=1;combatRound<=3;combatRound++){
      if(!beginAircraftTurn(random))unsafe.push([fixture,id,combatRound]);
      else runAction();
    }
  }
}
assert.deepEqual(unsafe,[],'all four aircraft have safe routes through the first three turns over 32 seeded deployments');
terrain=Array(W).fill(400);units=[make(110),make(730,true)];
const visibilityViper=spawnCombatAircraft('viper',battleProfile,W);
const viperSpec=combatAircraft.viper;
const viperBounds=aircraftVisualBounds(viperSpec,510,180);
assert.ok(viperBounds.x<510-viperSpec.width/2);
assert.ok(viperBounds.width>viperSpec.width);
const rotorOnly={x:viperBounds.x-3,y:viperBounds.y+10,width:6,height:8};
assert.equal(aircraftCanStop(viperSpec,510,180,[rotorOnly]),false);
assert.equal(aircraftCanStop(viperSpec,510,180,[{...rotorOnly,x:rotorOnly.x-14}]),true);
assert.equal(aircraftCanStop(viperSpec,510,aircraftMinimumCenter(viperSpec)-1,[]),false);
const fortressSprite={structure:{id:'radar'},x:585,y:260,width:96,height:120};
assert.equal(aircraftCanStop(viperSpec,510,180,aircraftStopObstacles(visibilityViper,[fortressSprite])),false);


const incoming=nextAircraftAction(visibilityViper,viperSpec,()=>.5);
const blockedPanel={x:incoming.to-34,y:incoming.route.at(-1)-18,width:68,height:36,owner:units[1]};
tacticalLabelBounds.push(blockedPanel);
const arrival=nextAircraftAction(visibilityViper,viperSpec,()=>.5);
assert.ok(arrival&&aircraftCanStop(viperSpec,arrival.to,arrival.route.at(-1),aircraftStopObstacles(visibilityViper,collisionBodies())));
assert.deepEqual([arrival.to,arrival.route],[incoming.to,incoming.route],'tactical windows cannot obstruct arrival');
tacticalLabelBounds.length=0;

Object.assign(visibilityViper,{x:510,y:190,legs:2});
const obstacles=collisionBodies().filter(body=>!body.unit?.aircraftId);
const dodgeBefore=safeAircraftEvasion(visibilityViper,viperSpec,1,obstacles);
const dodgePanel={x:dodgeBefore.x+45,y:dodgeBefore.y-18,width:64,height:36,owner:units[1]};
tacticalLabelBounds.push(dodgePanel);
const dodgeAfter=safeAircraftEvasion(visibilityViper,viperSpec,1,obstacles);
assert.ok(dodgeAfter&&aircraftCanStop(viperSpec,dodgeAfter.x,dodgeAfter.y,aircraftStopObstacles(visibilityViper,obstacles)));
assert.deepEqual(dodgeAfter,dodgeBefore,'tactical windows cannot influence evasion');
tacticalLabelBounds.length=0;

// Several windows can cover every forward stop just inside the Talon's entry edge.
const entryTalon=spawnCombatAircraft('talon',battleProfile,W);
Object.assign(entryTalon,{x:988,y:145,legs:1,facing:-1,travelDirection:-1});
const clearEntryLeg=nextAircraftAction(entryTalon,combatAircraft.talon,()=>.5);
for(const x of [620,740,860])for(const y of [52,100,148,196])
  tacticalLabelBounds.push({x,y,width:120,height:48,owner:units[1]});
assert.ok(!aircraftCanStop(combatAircraft.talon,clearEntryLeg.to,clearEntryLeg.route.at(-1),tacticalLabelBounds),
  'fixture places windows in the forward route');
const crowdedEntryLeg=nextAircraftAction(entryTalon,combatAircraft.talon,()=>.5);
assert.ok(crowdedEntryLeg&&crowdedEntryLeg.to<=entryTalon.x-8,'Talon leaves its entry point that round');
assert.deepEqual([crowdedEntryLeg.to,crowdedEntryLeg.route],[clearEntryLeg.to,clearEntryLeg.route]);
tacticalLabelBounds.length=0;
// Real terrain can still force an immediate short retreat instead of a stationary leg.
for(let x=800;x<=880;x++)terrain[x]=105;
const retreatLeg=nextAircraftAction(entryTalon,combatAircraft.talon,()=>.5);
assert.ok(retreatLeg&&retreatLeg.to>entryTalon.x,'a ridge blocks forward flight but permits a retreat');
const retreatObstacles=collisionBodies().filter(body=>!body.unit?.aircraftId);
for(let sample=0;sample<=20;sample++){
  const pose=aircraftRoutePose(retreatLeg,sample/20);
  assert.ok(pose.y<=aircraftClearanceCeiling(pose.x,combatAircraft.talon,retreatObstacles));
}
terrain.fill(400);
const crimson='crimson-dominion';
for(const [roll,id] of [[0,'viper'],[.4999,'viper'],[.5,'talon'],[.7499,'talon'],
  [.75,'wraith'],[.8999,'wraith'],[.9,'harbinger'],[.999,'harbinger']]){
  assert.equal(selectAircraftSupport(combatAircraftIds,crimson,()=>roll),id);
}
const openingAir=encounterAircraftPool(3);
assert.equal(selectAircraftSupport(openingAir,crimson,()=>.66),'viper');
assert.equal(selectAircraftSupport(openingAir,crimson,()=>.67),'talon');
assert.equal(selectAircraftSupport(['wraith'],crimson,()=>.9),'wraith');
assert.equal(selectAircraftSupport(combatAircraftIds,'missing-faction',()=>{throw Error('no eligible aircraft');}),null);
assert.equal(selectAircraftSupport([],crimson,()=>{throw Error('no eligible aircraft');}),null);
for(let length=8;length<=12;length++)assert.ok(campaignFortressChapter(length)<length);
biome='Highlands';terrain=Array(W).fill(408);gravity=.23;wind=0;
for(const gameMode of ['campaign','arcade']){
  mode=gameMode;
  for(round=1;round<=9;round++){
    resetAircraftSupport();
    assert.equal(aircraftSupport.nextRound,2);
    combatRound=1;
    aircraftSupport.nextRound=0; // Older valid checkpoints can contain a lower scheduler threshold.
    assert.equal(beginAircraftTurn(()=>{throw Error('normal round one cannot roll');}),false);
    combatRound=2;
    units=[make(110),make(870,true)];turn=1;
    if(round<3){
      assert.equal(beginAircraftTurn(()=>{throw Error('early battles cannot roll');}),false);
    }else{
      const rolls=[.34,.999];
      assert.ok(beginAircraftTurn(()=>rolls.shift()??.5));
      assert.equal(aircraftSupport.active.aircraftId,round<6?'talon':round<8?'wraith':'harbinger');
    }
  }
}

const progressionSave=JSON.parse(JSON.stringify(aircraftSupport));
for(const operation of ['campaign','arcade']){
  mode=operation;round=8;
  for(const [id,ticket] of [['viper',.25],['talon',.62],['wraith',.82],['harbinger',.95]]){
    resetAircraftSupport();combatRound=2;wind=0;gravity=.23;
    units=[make(110),make(640,true),make(950,true)];turn=1;
    for(const unit of units.slice(1))unit.factionId=crimson;
    const rolls=[.05,ticket];
    assert.ok(beginAircraftTurn(()=>rolls.shift()??.5,true));
    const craft=aircraftSupport.active,spec=combatAircraft[id];
    assert.equal(craft.aircraftId,id);
    runAction();
    assert.equal(units[0].hp,110-spec.damage,operation+' '+id+' opening attack');
    const saved=JSON.parse(JSON.stringify(aircraftSupport));
    assert.ok(validAircraftSupport(saved,biome,battleProfile,combatRound));
    resetAircraftSupport(JSON.parse(JSON.stringify(saved)));
    const restored=aircraftSupport.active;
    assert.deepEqual([restored.x,restored.y,restored.legs],[craft.x,craft.y,1]);
    const projectile={x:restored.x-150,y:restored.y,vx:14,vy:0,age:0,w:0,slot:0};
    gravity=0;
    assert.ok(planAircraftEvasion(units[0],[projectile],()=>0),operation+' '+id+' evasive action');
    for(let i=0;aircraftEvasion&&i<70;i++)tickAircraftEvasion(true);
    assert.ok(!aircraftEvasion);
    assert.notDeepEqual([restored.x,restored.y],[craft.x,craft.y]);
    assert.equal(aircraftCollisionBody().x,restored.x);
    if(id!=='viper'){
      restored.x=spec.width*.5+28;restored.travelDirection=-1;restored.facing=-1;
      combatRound++;
      assert.ok(beginAircraftTurn(()=>.5,true)&&aircraftAction.departing);
      runAction();
      assert.equal(aircraftSupport.active,null);
    }
    resetAircraftSupport(JSON.parse(JSON.stringify(saved)));
    const target=aircraftSupport.active;
    assert.equal(damageCombatAircraft(units[0],target.x,target.y,target.max,true,30,.5),target.max);
    assert.equal(aircraftSupport.wrecks[0].aircraftId,id);
  }
}
resetAircraftSupport(progressionSave);
// A valid in-progress aircraft remains present after loading, even under a newer progression gate.
round=1;combatRound=2;mode='arcade';
const legacyAir=JSON.parse(JSON.stringify(aircraftSupport));
assert.equal(legacyAir.active.aircraftId,'harbinger');
assert.ok(validAircraftSupport(legacyAir,biome,battleProfile,combatRound));
resetAircraftSupport(legacyAir);
assert.equal(aircraftSupport.active.aircraftId,'harbinger');
console.log('Aircraft cruising, reachable height, bounded sorties, Viper directions, evasion, pause, collisions, wrecks and checkpoints passed.');
`);

const factionFixture=vm.createContext({
  assert,phase3Forces:{canField:(faction,id)=>faction==='restricted'&&['talon','wraith'].includes(id)}
});
vm.runInContext(readFileSync(join(__dirname,'../js/aircraft.js'),'utf8'),factionFixture);
vm.runInContext(`
  assert.equal(selectAircraftSupport(combatAircraftIds,'restricted',()=>.6249),'talon');
  assert.equal(selectAircraftSupport(combatAircraftIds,'restricted',()=>.625),'wraith');
  assert.equal(selectAircraftSupport(['viper'],'restricted',()=>{throw Error('aircraft unavailable');}),null);
`,factionFixture);

const ui=readFileSync(join(__dirname,'../js/ui.js'),'utf8');
const campaignVictory=ui.slice(ui.indexOf('function strategicGroundVictory('),ui.indexOf('function finish('));
const combatFinish=ui.slice(ui.indexOf('function finish('),ui.indexOf('\nfunction showMatch('));
run(`
${campaignVictory}
finish=(${combatFinish});
let shots=[],windWarning=0,battleEnding=null,missionState=null;
let scheduled=0;
const isFortressBattle=()=>Boolean(missionState);
const missionOutcome=()=>missionState?.outcome;
const settleFortressAttack=()=>{};
let fortressCinematics=0,arcadeWins=0;
const startFortressVictory=()=>{fortressCinematics++;};
recordArcadeOutcome=(won,fortress)=>{if(won&&fortress)arcadeWins++;};
const cancelEmergencyResupplyForBattleEnd=()=>{};
const recoveryReportsPending=()=>false;
const flushSystemsWarning=()=>{};
const cinematicDefeatedMechs=()=>[];
const resetAtmosphere=()=>{};
const schedule=()=>{scheduled++;};
const initializeTurn=()=>{};
const completeWindRound=()=>{};
const advanceEmergencyResupplyRound=()=>{};
const $status={textContent:''};
const playOrbitalSound=()=>{};
const hash=n=>{const v=Math.sin(n*127.1+311.8)*43758.5453;return v-Math.floor(v);};
const spoken=[];
const combatComputer={
  announce:(key,text)=>spoken.push(text),
  hit(){},orbitalSpent(){},battleEnd(won){if(won)spoken.push('Mission victory.');}
};
const reset=()=>{
  mode='local';biome='Highlands';terrain=Array(W).fill(408);gravity=.23;wind=0;
  units=[make(110),make(820,true)];turn=0;combatRound=3;over=false;busy=false;reduced=true;
  battleEnding=null;missionState=null;resetAircraftSupport();scavengerQueue.length=0;
};
reset();
units[1].vehicleId='scouter';
finish();
assert.equal(over,false);
assert.equal(turn,1,'a surviving ground vehicle receives an ordinary turn');
reset();
units[1].hp=0;
assert.equal(beginAircraftTurn(()=>0),false,'no new support once ground forces are gone');
aircraftSupport.active=spawnCombatAircraft('talon',battleProfile,W);
Object.assign(aircraftSupport.active,{x:105,y:150,legs:3});
finish();
assert.equal(over,false);
assert.equal(aircraftAction.departing,true);
runAction();
assert.equal(aircraftSupport.active,null);
assert.equal(over,true,'a fixed-wing exit ends a battle with no remaining enemies');
assert.equal(scavengerQueue.length,0,'a departure produces no salvage');

reset();
units[1].hp=0;
aircraftSupport.active=spawnCombatAircraft('viper',battleProfile,W);
Object.assign(aircraftSupport.active,{x:540,y:190,legs:2});
finish();
assert.ok(aircraftAction.standalone);
runAction();
assert.equal(over,false);
assert.equal(turn,0);
assert.equal(busy,false,'the player can fire again against the surviving helicopter');
const aircraft=aircraftSupport.active;
damageCombatAircraft(units[0],aircraft.x,aircraft.y,aircraft.max,true,30,.5);
finish();
assert.equal(over,true);
assert.ok(battleEnding.recovering,'results are gated while the aircraft is still crashing');
assert.equal(scavengerQueue.length,0);
tickAircraftWrecks();
assert.equal(scavengerQueue.length,1);
assert.ok(battleEnding.recovering);
reset();
resetOrbital();
units=[make(65),...Array.from({length:4},(_,i)=>make(330+i*95,true))];
setupGroundOpponents('arcade',8,units,undefined,()=>.999);
assert.equal(units.length,9);
for(let seat=1;seat<units.length;seat++){
  finish();
  assert.equal(turn,seat,'each supplemental vehicle receives an independent turn');
  assert.equal(over,false);
}
finish();
assert.equal(turn,0);
assert.equal(combatRound,4);
assert.equal(orbital.radius,76*1.25);
for(const [index,id] of combatAircraftIds.entries()){
  reset();
  resetOrbital();
  const pilot=units[0];
  const mech=make(552,true);
  const vehicle=configureGroundOpponent(make(470,true),groundVehicleIds[index]);
  const partial=make(609,true);
  const outside=make(660,true);
  units=[pilot,mech,vehicle,partial,outside];
  const craft=spawnCombatAircraft(id,battleProfile,W);
  Object.assign(craft,{x:515,y:index%2?190:126,legs:1});
  aircraftSupport.active=craft;
  const before=analyzeOrbitalTarget(515,pilot);
  assert.deepEqual(before.hostile.map(contact=>contact.unit),[mech,vehicle,partial,craft]);
  assert.equal(before.hostile.find(contact=>contact.unit===partial).damage,1);
  assert.equal(before.hostile.find(contact=>contact.unit===craft).damage,Math.round(craft.max*.48));
  const expected=before.hostile.map(({unit,damage})=>[unit,unit.hp-damage]);
  pilot.orbitalCharge=100;
  assert.ok(launchOrbital(515));
  for(let i=0;i<orbital.impactVisual;i++)tickOrbital();
  for(const [unit,hp] of expected)assert.equal(unit.hp,hp);
  assert.equal(outside.hp,110);
  assert.equal(aircraftEvasion,null);
}
reset();
resetOrbital();
const pilot=units[0];
pilot.x=420;
pilot.factionId=crimson;
pilot.energyShield={step:1};
const ally={...make(594),factionId:crimson};
units.push(ally);
const warning=analyzeOrbitalTarget(500,pilot);
assert.deepEqual(warning.friendly.map(({unit})=>unit),[pilot,ally]);
const hull=pilot.hp;
pilot.orbitalCharge=100;
assert.ok(launchOrbital(500));
for(let i=0;i<orbital.impactVisual;i++)tickOrbital();
assert.equal(hull-pilot.hp,warning.friendly[0].damage);
assert.equal(110-ally.hp,warning.friendly[1].damage);
reset();
resetOrbital();
spoken.length=0;
units[1]=configureGroundOpponent(make(500,true),'barrage');
units[1].hp=1;
const bomber=spawnCombatAircraft('harbinger',battleProfile,W);
Object.assign(bomber,{x:500,y:136,hp:1,legs:1});
aircraftSupport.active=bomber;
units[0].orbitalCharge=100;
assert.ok(launchOrbital(500));
for(let i=0;i<orbital.impactVisual;i++)tickOrbital();
assert.ok(groundDeaths.has(units[1]));
assert.ok(aircraftCrashesPending());
assert.equal(aircraftSupport.wrecks[0].salvagePilot,0);
assert.ok(!scavengerQueue.length);
for(let i=orbital.impactVisual;i<orbital.finish;i++)tickOrbital();
finish();
assert.deepEqual(spoken,['Orbital strike complete.','Mission victory.']);
assert.ok(battleEnding.recovering);
assert.ok(scavengerQueue[0].route.some(stop=>stop.wreck===1));
tickAircraftWrecks();
assert.equal(aircraftSupport.wrecks[0].salvagePilot,undefined);
assert.equal(scavengerQueue.length,2);
for(const operation of ['campaign','arcade'])for(const phase of ['approach','hover','attack','departure']){
  reset();mode=operation;reduced=false;
  missionState={outcome:'victory'};
  const craft=spawnCombatAircraft(phase==='hover'?'viper':'talon',battleProfile,W);
  Object.assign(craft,{x:phase==='approach'?W+24:phase==='departure'?160:550,y:170});
  aircraftSupport.active=craft;
  const previousArmour=units[0].hp, beforeWrecks=aircraftSupport.wrecks;
  aircraftAction=phase==='hover'?null:{unit:craft,phase:phase==='attack'?'attack':'flight',
    from:craft.x,to:phase==='departure'?-130:500,departing:phase==='departure',tick:8,
    projectile:phase==='attack'?{x:units[0].x,y:380,vx:0,vy:15}:null};
  busy=!!aircraftAction;
  const previousX=craft.x, previousCinematics=fortressCinematics;
  finish();
  assert.equal(over,true,operation+' '+phase+' cannot delay mission victory');
  assert.equal(fortressCinematics,previousCinematics+1);
  assert.equal(aircraftSupport.active,null);
  assert.equal(aircraftAction,null);
  assert.equal(aircraftSupport.wrecks,beforeWrecks);
  assert.equal(beginAircraftTurn(()=>{throw Error('Unexpected post-victory dispatch');}),false);
  assert.equal(craft.x,previousX,'withdrawal begins from the visible pose');
  paused=true;tickFortressAircraftWithdrawal();assert.equal(craft.x,previousX);paused=false;
  for(let frame=0;frame<260;frame++)tickFortressAircraftWithdrawal();
  assert.equal(fortressAircraftWithdrawal,null);
  assert.ok(craft.x<0||craft.x>W);
  assert.equal(units[0].hp,previousArmour);
  assert.equal(scavengerQueue.length,0);
}
assert.equal(arcadeWins,4);
console.log('Orbital Strike hit all aircraft and vehicle types, including simultaneous and partial contacts, with warnings, crash recovery and completion priority preserved.');
console.log('Turn resolution passed for a lone ground vehicle, fixed-wing departure, helicopter and pending crash recovery.');
`);
