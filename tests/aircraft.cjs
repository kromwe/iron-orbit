'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const ctx=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
const run=source=>vm.runInContext(source,ctx);
for(const file of ['config','force-registry','collision','terrain','combat','ground-vehicles','aircraft','deployment'])
  run(readFileSync(join(__dirname,'../js',file+'.js'),'utf8'));
run(`
const W=1100,H=510;
let terrain=Array(W).fill(408),biome='Highlands',round=4,combatRound=1,mode='aircraft-test',turn=1;
let wind=0,gravity=biomeGravity(biome),units=[],reduced=false,paused=false,busy=false,over=false,notice='',finishCalls=0;
const effects=[],damageLabels=[],notices=[];
const queueTacticalInfo=title=>notices.push(title);
let selected='talon';
const $=()=>({value:selected});
const windMotionReduced=()=>reduced;
const sync=()=>{};
const preloadCombatAircraft=()=>{};
const playWeaponSound=()=>{};
const recordMechHit=()=>{};
const finish=()=>{finishCalls++;};
const takeAITurn=finish;
const make=(x,ai=false)=>({x,ai,hp:110,max:110,angle:ai?135:35,t:0,credits:0});
const runAction=()=>{for(let i=0;aircraftAction&&i<420;i++)tickAircraftAction();assert.equal(aircraftAction,null);};
for(const id of combatAircraftIds){
  selected=id;resetAircraftSupport();units=[make(110),make(880,true)];combatRound=1;finishCalls=0;
  const spec=combatAircraft[id];
  assert.equal(beginAircraftTurn(()=>.4),true);
  assert.equal(aircraftSupport.active.aircraftId,id);
  assert.ok(aircraftAction.to>W-135,'entry stops near the edge');
  units[1].factionId='crimson-dominion';
  assert.ok(aircraftAction.to-units[0].x>850 && aircraftAction.target===units[0],
    'select the distant hostile over the nearby ally on the entry turn');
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
    const [left,right]=[.28,.72].map(input=>nextAircraftAction(hover,spec,[pilot],()=>input).to);
    assert.ok(left<hover.x&&right>hover.x,'Viper can move in either direction');
    for(combatRound=2;combatRound<=9;combatRound++){
      assert.ok(beginAircraftTurn(()=>.20));
      assert.ok(Math.abs(aircraftAction.to-aircraftAction.from)<=spec.stride[1]);
      runAction();
    }
    assert.ok(aircraftSupport.active);
    assert.equal(units[0].hp,110-9*spec.damage,'Viper keeps one attack per round');
  }else{
    for(combatRound=2;aircraftSupport.active&&combatRound<=12;combatRound++){
      const current=aircraftSupport.active;
      const from=current.x;
      const farTarget=nextAircraftAction(current,spec,[make(140)],()=>.5);
      const nearTarget=nextAircraftAction(current,spec,[make(830)],()=>.5);
      assert.equal(farTarget.to,nearTarget.to,'target coordinates do not choose the aircraft waypoint');
      assert.ok(beginAircraftTurn(()=>.50));
      const {to,duration,departing}=aircraftAction;
      assert.ok((from-Math.max(spec.width*.5+7,to))<=spec.stride[1]+1);
      assert.ok(Math.abs(to-from)/duration<=spec.speed[1], 'final exit keeps the same speed cap');
      if(departing)assert.ok(to<-spec.width*.5);
      runAction();
    }
    assert.ok(combatRound>=7&&combatRound<=11);
    assert.equal(aircraftSupport.active,null,'fixed wing passes leave without wreckage');
    assert.equal(aircraftSupport.wrecks.length,0);
    assert.equal(units[0].hp,110-(combatRound-2)*spec.damage,'one attack per active round and none on departure');
  }
  resetAircraftSupport(JSON.parse(JSON.stringify(saved)));
  const active=aircraftSupport.active;
  assert.equal(damageCombatAircraft(units[0],active.x,active.y,active.max,true,30,.5),active.max);
  assert.equal(aircraftSupport.active,null);
  assert.equal(aircraftCollisionBody(),null);
  assert.equal(aircraftSupport.wrecks.length,1);
  while(aircraftSupport.wrecks[0].ticks<spec.crash[0])tickAircraftWrecks();
  const wreck=aircraftSupport.wrecks[0];
  assert.ok(wreck.x>=0&&wreck.x<W);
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
mode='arcade';combatRound=2;resetAircraftSupport();
units=[make(110),make(900,true)];
assert.equal(beginAircraftTurn(()=>0),false);
combatRound=3;
const vacuum=Object.keys(environmentDefinitions).find(name=>!hasAtmosphericWind(name));
biome=vacuum;assert.equal(beginAircraftTurn(()=>0),false);
biome='Highlands';terrain=Array(W).fill(408);
assert.equal(beginAircraftTurn(()=>.20),false);
combatRound=4;
assert.equal(beginAircraftTurn(()=>.19),true);runAction();
assert.ok(aircraftSupport.active);
assert.equal(aircraftTeamHostile(aircraftSupport.active,{ai:true,factionId:'crimson-dominion'}),false);
assert.equal(aircraftTeamHostile(aircraftSupport.active,{ai:true,factionId:'iron-marauders'}),false);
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
console.log('Aircraft cruising, reachable height, bounded sorties, Viper directions, evasion, pause, collisions, wrecks and checkpoints passed.');
`);
