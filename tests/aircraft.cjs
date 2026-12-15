'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const ctx=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
const run=source=>vm.runInContext(source,ctx);
for(const file of ['config','force-registry','collision','terrain','combat','ground-vehicles','aircraft'])
  run(readFileSync(join(__dirname,'../js',file+'.js'),'utf8'));
run(`
const W=1100,H=510;
let terrain=Array(W).fill(408),biome='Highlands',round=4,combatRound=1,mode='aircraft-test',turn=1;
let wind=0,gravity=biomeGravity(biome),units=[],reduced=false,paused=false,busy=false,notice='',finishCalls=0;
const effects=[],damageLabels=[];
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
  assert.equal(aircraftSupport.active.hp,spec.health);
  const fixed=aircraftSupport.active.x;
  paused=true;tickAircraftAction();
  assert.equal(aircraftSupport.active.x,fixed);
  paused=false;runAction();
  assert.equal(finishCalls,1);
  assert.equal(units[0].hp,110-spec.damage);
  assert.equal(units[1].hp,110,'the aircraft does not attack allied forces');
  assert.equal(beginAircraftTurn(()=>0),false,'support cannot act twice in a round');
  const unit=aircraftSupport.active, body=aircraftCollisionBody();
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
    const pilot=units[0];
    const [left,right]=[.28,.72].map(input=>nextAircraftAction(aircraftSupport.active,spec,[pilot],()=>input,true).to);
    assert.ok(left<unit.x&&right>unit.x,'Viper can move in either direction');
    combatRound++;assert.ok(beginAircraftTurn(()=>.66));runAction();
    assert.ok(aircraftSupport.active);
  }else{
    for(combatRound=2;combatRound<=spec.rounds;combatRound++){assert.ok(beginAircraftTurn(()=>.50));runAction();}
    assert.equal(aircraftSupport.active,null,'fixed wing passes leave without wreckage');
    assert.equal(aircraftSupport.wrecks.length,0);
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
terrain=Array.from({length:W},(_,x)=>435-168*Math.max(0,1-Math.abs(x-560)/165));
const obstacle={x:780,y:411,width:85,height:103};
const spec=combatAircraft.talon;
const route=planAircraftRoute(200,1010,undefined,spec,93,[obstacle]);
assert.ok(route);
assert.ok(route[100]<route[0]-70);
assert.ok(route.at(-1)>route[100]+70);
for(let i=0;i<route.length;i++){
  const x=200+810*i/(route.length-1);
  assert.ok(route[i]<=aircraftClearanceCeiling(x,spec,[obstacle],93)+1e-8);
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
console.log('Aircraft rounds, dispositions, attack damage, terrain clearance, both Viper directions, pause, hull collision, wrecks and checkpoints passed.');
`);
