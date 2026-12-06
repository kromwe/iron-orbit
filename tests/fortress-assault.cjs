'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({assert, console, performance, runSimulation: process.argv.includes('--simulate'), URLSearchParams, location:{search:''}});
const run = script => vm.runInContext(script, context);
for (const name of ['config','collision','terrain','combat','rendering','mech-damage','atmosphere','ai','supply','fortress-visuals','missions','storage','ui']) {
  run(readFileSync(join(__dirname, '../js', name + '.js'), 'utf8'));
}
run(`
const W=1100,H=510;
let terrain, units, turn, wind, gravity, shots, paused=false, busy, over, mode='fortress', round=1,
  biome='Desert', combatRound, token=0, damageLabels, effects, particles, notice, campaign=null;
let level='Medium', seed, checkpoints = new Map();
const localStorage = {getItem:key=>checkpoints.get(key)??null, setItem:(key,value)=>checkpoints.set(key,value)};
const elements=new Map();
const $=id=>id==='diff'?{value:level}:elements.get(id)||
  elements.set(id,{dataset:{},style:{setProperty(){}},classList:{remove(){}}}).get(id);
sync=()=>{};
schedule=()=>{};
function playWeaponSound(){}
function playOrbitalSound(){}
function playWindWarning(){}
function recordMechHit(){}
function beep(){}
function setBattle(t=0, profile='development', startingSeed=123) {
  seed=startingSeed;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  mode='fortress'; biome='Desert'; battleProfile=profile; gravity=biomeGravity(biome);
  resetMission(mode);
  terrain=fortressTerrain();
  const max=chassisMaxHealth(t,profile);
  units=[{t,x:missionDefinition().layout.player,hp:max,max,credits:0,ammo:arsenal({t}).map(w=>w[3]),
    angle:45,power:65,ai:false},fortressTurnSlot()];
  turn=0; combatRound=1; busy=false; over=false; shots=[]; particles=[]; effects=[]; damageLabels=[];
  resetOrbital(); initializeWind(); windWarning=0; resetSupply();
}

setBattle();
assert.equal(foundationDamageStage(),0);
assert.equal(mechScale(units[0]),.70);
assert.equal(collisionBodies()[0].scale,.70);
const cleanHealth={...missionState.health};
for(const [fraction,stage] of [[.95,1],[.65,2],[.40,3],[.20,4]]){
  for(const part of fortressStructures())missionState.health[part.id]=Math.floor(cleanHealth[part.id]*fraction);
  assert.equal(foundationDamageStage(),stage);
}
missionState.health={...cleanHealth};
assert.equal(collisionBodies().length,8);
const frames=fortressStructures().map(part=>fortressFrame(part));
const dome=fortressShieldGeometry(foundationBounds(),frames);
for(const [i,frame] of frames.entries()){
  assert.ok(Math.abs(frame.height/frame.width-fortressStructures()[i].source[1]/fortressStructures()[i].source[0])<1e-12);
  for (const edge of [frame.x-9,frame.x+frame.width+9]) {
    assert.ok(((edge-dome.x)/dome.rx)**4+((frame.y-11-dome.y)/dome.ry)**2<=1);
  }
}
for(let i=0;i<20;i++)recordShieldRipple(600,300);
assert.equal(shieldRipples.length,8);

for (const part of fortressStructures()) {
  const hit=traceProjectile({x:part.x,y:fortressFloor+10,age:10},part.x,240,units[0],collisionBodies());
  assert.equal(hit?.structure,part,part.name);
  const margin=part.x+part.width*.49;
  const graze=traceProjectile({x:margin,y:fortressFloor-1,age:10},margin,240,units[0],collisionBodies());
  assert.notEqual(graze?.structure,part,part.name+' transparent margin');
}
const part=fortressStructures().find(part=>part.id==='shield');
const spot=fortressDamageCenter(part);
assert.equal(fortressBallisticDamage(units[0],spot,part,40,48,1),29);
assert.equal(fortressBallisticDamage(units[0],spot,null,40,48,1),29);
assert.equal(fortressHP('command'),120);
fortressBallisticDamage(units[0],spot,part,40,48,1);
assert.equal(fortressShielded(),false);
assert.deepEqual([...missionEvents],['Shield generator destroyed','Shield disabled']);
assert.equal(collisionBodies().length,7);
const turret=fortressStructures().find(part=>part.id==='turretA');
assert.equal(fortressAttackStats(turret.id)[1],16);
damageFortress(units[0],0,0,p=>({amount:p.id==='power'||p.id==='turretA'?200:0,direct:true}));
assert.equal(fortressAttackStats(turret.id)[1],10);
assert.notEqual(chooseFortressAttack(units[1]).part,turret);
const command=fortressStructures().find(part=>part.id==='command');
assert.equal(fortressOrbitalDamage(units[0],command.x),53);
assert.equal(fortressHP('command'),67);
assert.equal(missionOutcome(),'active');
// A manual checkpoint stores the mission by data ID and current health with legacy-compatible player state.
assert.ok(saveCheckpoint());
const saved=readCheckpoint().state;
assert.equal(saved.mission.health.shield,0);
assert.equal(saved.mission.health.command,67);
assert.equal(saved.mission.health.power,0);
assert.equal(saved.turn,0);
assert.ok(saved.mission.marks.length>0);
const marks=JSON.stringify(saved.mission.marks);
resetMission('fortress');
restoreFoundationMarks(saved.mission.marks);
assert.equal(JSON.stringify(missionState.marks),marks);
for(let i=0;i<100;i++)markFoundation(600,428,25);
assert.equal(missionState.marks.length,foundationMarkLimit);
const oldMarks=JSON.stringify(missionState.marks);
markFoundation(0,0,25);
restoreFoundationMarks([[null,428,25]]);
assert.equal(JSON.stringify(missionState.marks),oldMarks);
missionState.health={...saved.mission.health};
assert.ok(!validCheckpoint({...saved, mission:{type:'fortress',health:{}}}));
assert.ok(validCheckpoint({...saved,mode:'campaign',mission:undefined}));
turn=1; takeAITurn(units[1]);
assert.equal(shots.length,1);
assert.notEqual(shots[0].defenseId,'turretA');
assert.equal(shotVisuals.get(shots[0]).profile,weaponProfiles['Rail Mortar']);
busy=false;shots=[];
missionEvents.clear();
damageFortress(units[0],command.x,fortressFloor,p=>({amount:p===command?200:0,direct:true}));
finish();
assert.equal(over,true);
assert.equal(missionOutcome(),'victory');
assert.equal(missionWarning,true);
assert.equal(foundationDamageStage(),5);
assert.equal(fortressVictoryStart,0);
assert.equal($('systemsWarningValue').textContent,'Command center destroyed');
setBattle();
units[0].hp=0; finish();
assert.equal(over,true);
assert.equal(missionOutcome(),'defeat');
console.log('Seven swept hitboxes and transparent margins, damage, shield/power, defense turn, orbital, checkpoints, and mission outcomes passed.');

function playerAim(actor, target) {
  const bodies=collisionBodies();
  const state={unit:actor,min:0,max:90,terrainTop:Math.min(...terrain),bodies};
  let best=null;
  for (let angle=18;angle<=76;angle+=2) for (let power=28;power<=maxFiringPower(actor);power+=1) {
    const hit=predictAIContact(state,angle,power);
    if (hit.structure===target) return {angle,power,direct:true};
    const center=fortressDamageCenter(target);
    const distance=Math.hypot(hit.x-center.x,hit.y-center.y);
    const score=-distance;
    if (!best||score>best.score) best={angle,power,score};
  }
  return best;
}
for (let t=0;t<types.length;t++) {
  setBattle(t);
  const actor=units[0];
  const launchPoint=launch(actor,actor.angle,actor.power,0,1);
  assert.deepEqual(referenceTrajectory(actor,0).points[0],[launchPoint.x,launchPoint.y]);
  for (const part of fortressStructures()) {
    assert.ok(playerAim(actor,part).direct,types[t][0]+' can reach '+part.name);
    if (!part.attack) continue;
    const shot=fortressLaunch(part,130,70);
    const frame=fortressFrame(part);
    assert.ok(shot.x<frame.x&&shot.y<frame.y+frame.height*.10);
    assert.ok(!traceProjectile(shot,shot.x,shot.y,units[1],collisionBodies()));
  }
}
console.log('All 42 chassis/structure ballistic reach checks, reference origins and all three defense muzzle positions passed.');
setBattle();
let g;
const translated = [];
let drawCount = 0;
g = new Proxy({}, {get:(_, method) => {
  if(method==='translate')return (x,y)=>translated.push([x,y]);
  if(method==='drawImage')return ()=>drawCount++;
  return ()=>{};
}, set:()=>true});
wearTexture=()=>({});
mechVisualTick=64;
wind=-.014;
drawWearPlume({t:0},4,600,330,.7);
const left=translated.map(([x])=>x);
translated.length=0;drawCount=0;
wind=.014;
drawWearPlume({t:0},4,600,330,.7);
assert.ok(translated.every(([x],i)=>x>=left[i])&&translated.some(([x],i)=>x>left[i]));
assert.ok(drawCount>0);
missionState.health.power=0;
drawCount=0;
reducedWindMotion={matches:true};
drawFortressWear(4,foundationBounds());
assert.equal(drawCount,0);
reducedWindMotion={matches:false};
drawFortressWear(4,foundationBounds());
assert.ok(drawCount>0);
mechVisualTick=0;
console.log('Damage plumes drift with wind, and reduced motion skips animated fortress particles.');

for (const testMode of ['local','campaign','fortress']) {
  setBattle();
  mode=testMode;
  if (mode==='local') units[1].ai=false;
  let selected=2;
  sync=slot=>{if(slot!==undefined)selected=slot};
  // AI seats choose weapons inside their attack scheduler; initialization touches human selection only.
  finish();
  assert.equal(selected,mode==='local'?0:2);
  assert.equal(turn,1);
  const {angle,power,ammo,previousSalvo,orbitalCharge}=units[0];
  selected=3;
  finish();
  assert.equal(turn,0);
  assert.equal(selected,0);
  assert.deepEqual({angle,power,ammo,previousSalvo,orbitalCharge},Object.fromEntries(
    ['angle','power','ammo','previousSalvo','orbitalCharge'].map(key=>[key,units[0][key]])));
}
sync=()=>{};
console.log('Shared turn initialization resets human weapons and preserves other combat state across all three modes.');



function simulate(t,profile,seed, difficulty) {
  level=difficulty;
  setBattle(t,profile,seed);
  const actor=units[0], defense=units[1], times=[];
  const attackOrder=['power','artillery','turretA','turretB','command'];
  const destroyedOrder=[];
  for (let i=1;i<=55&&missionOutcome()==='active';i++) {
    const target = fortressStructures().find(part=>part.id===attackOrder.find(id=>fortressHP(id)>0));
    const aim=playerAim(actor,target);
    setAimAngle(actor,aim.angle);
    actor.power=aim.power;
    fire(0);
    while(shots.length){tickSupply(); shots=shots.filter(step);}
    busy=false;
    for (const part of fortressStructures()) if (!fortressHP(part.id)&&!destroyedOrder.includes(part.id)) destroyedOrder.push(part.id);
    if (missionOutcome()!=='active') break;
    turn=1;
    const start=performance.now();
    takeAITurn(defense);
    times.push(performance.now()-start);
    assert.ok(shots.length<=1);
    while(shots.length) shots=shots.filter(step);
    turn=0; busy=false; combatRound=i+1;
    effects=[]; particles=[]; damageLabels=[]; missionEvents.clear(); systemsFailures.clear();
    completeWindRound(); windWarning=0;
  }
  return {profile,t,level, outcome:missionOutcome(), rounds:combatRound, destroyedOrder,times};
}
if (runSimulation) {
  const rows=[];
  for (const profile of Object.keys(combatProfiles)) for (const [index,difficulty] of ['Easy','Medium','Hard'].entries()) {
    for (let t=0;t<types.length;t++) rows.push(simulate(t,profile,123+t*977+index*4321,difficulty));
  }
  for (const profile of Object.keys(combatProfiles)) for (const level of ['Easy','Medium','Hard']) {
    const subset=rows.filter(row=>row.profile===profile&&row.level===level);
    const wins=subset.filter(row=>row.outcome==='victory');
    console.log(profile, level, wins.length+'/'+subset.length+' wins',
      'rounds '+(subset.reduce((sum,row)=>sum+row.rounds,0)/subset.length).toFixed(1),
      subset.map(row=>[row.t,row.outcome,row.rounds]).map(row=>row.join(':')).join(' '));
  }
  const times=rows.flatMap(row=>row.times).sort((a,b)=>a-b);
  console.log('Defense turn wall time ms p50/p95/max:', [times[Math.floor(times.length*.5)],times[Math.floor(times.length*.95)],times.at(-1)].map(n=>n.toFixed(2)).join('/'));
  console.log('Destroyed:',Object.fromEntries(fortressStructures().map(part=>[part.id,rows.filter(row=>row.destroyedOrder.includes(part.id)).length])));
}
`);
