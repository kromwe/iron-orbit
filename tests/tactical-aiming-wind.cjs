'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({assert, URLSearchParams, location:{search:''}, matchMedia: () => ({matches: false})});
const run = script => vm.runInContext(script, context);
for (const file of ['config', 'atmosphere', 'collision', 'terrain', 'combat', 'supply', 'rendering', 'storage', 'ui']) {
  run(readFileSync(path.join(__dirname, '../js', file + '.js'), 'utf8'));
}
run(`
const W=1100, H=510;
const C={getBoundingClientRect:()=>({left:0,top:0,width:1100,height:510})};
let g;
let terrain=Array(W).fill(410), units=[], turn=0, wind=0, gravity=.23, shots=[];
let paused=false, busy=false, over=false, mode='local', biome='Highlands', round=1, combatRound=1, campaign=null, notice='';
let soundCount=0, schedules=0;
const nodes={};
const $=id=>nodes[id]??={dataset:{}, style:{setProperty(){}},classList:{remove(){}}};
let cueBlocked=false;
function playWindWarning(){if(cueBlocked)return false;soundCount++;return true}
function sync(){}
function initializeTurn(){}
function schedule(){schedules++}
function clearResupplyNoticeForTurn(){}
function unit(x,t,angle,power){return {x,t,angle,power,hp:100,facing:angle<=90?1:-1}}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+' versus '+b);

let cases=0;
for(let t=0;t<6;t++)for(let slot=0;slot<4;slot++)for(const angle of [0,25,89,90,91,155,180])for(const power of [5,55,100]){
  const actor=unit(550,t,angle,power); units=[actor];
  const reference=referenceTrajectory(actor,slot);
  const shot=launch(actor,angle,power,slot,aimFacing(actor,angle));
  assert.deepEqual(reference.points[0],[shot.x,shot.y]);
  gravity=biomeGravity('Highlands'); wind=0;
  for(const point of reference.points.slice(1,-1)){
    advanceProjectile(shot); close(point[0],shot.x); close(point[1],shot.y);
    assert.ok(point[1]<ground(point[0]));
  }
  if(reference.impact) close(reference.impact[1],ground(reference.impact[0]));
  else assert.ok([0,W].includes(reference.points.at(-1)[0]));
  gravity=.115; wind=.018;
  assert.equal(referenceTrajectory(actor,slot),reference);
  cases++;
}
assert.equal(cases,504);
units=[unit(300,0,38,53)];
const actor=units[0];
const flat=referenceTrajectory(actor,0);
assert.ok(flat.impact);
const [hitX]=flat.impact;
excavateTerrain(hitX,410,65,1);
const crater=referenceTrajectory(actor,0);
assert.notEqual(crater,flat);
assert.ok(crater.impact[1]>flat.impact[1]);
terrain=Array.from({length:W},(_,x)=> x===420?210:410);
units=[unit(350,0,0,95)];
const hill=referenceTrajectory(units[0],0);
assert.ok(hill.impact[0]<420);
close(hill.impact[1],ground(hill.impact[0]));

const durations=new Set(), winds=new Set();
let seed=2769401;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
for(let i=0;i<600;i++){initializeWind(); durations.add(windDuration); winds.add(Math.round(wind/.001))}
assert.equal(soundCount,600);
assert.equal(windWarning,1);
assert.equal(initialScanTicks,tacticalNoticeTicks-30);
assert.equal($('planetBriefingValue').textContent,'VERIDIAN IV');
assert.equal($('windWarningTitle').textContent,'INITIAL ATMOSPHERIC CONDITIONS');
assert.equal($('windWarningValue').textContent,windConditions().speed+' km/h');
assert.equal($('windSensorArrow').textContent,windConditions().arrow);
assert.ok($('windWarningDetail').textContent.includes(windConditions().severity.toUpperCase()));
assert.equal($('windWarningBars').dataset.level,windConditions().level);
assert.equal($('gravityWarningValue').textContent,'1.00 g');
assert.equal($('gravityBriefing').hidden,false);
const startingWind=wind, startingDuration=windDuration, startingRound=combatRound, startingSeed=seed;
completeWindRound();
for(let i=0;i<initialScanTicks+tacticalNoticeFadeTicks-1;i++)tickAtmosphere();
assert.ok(windWarning);
paused=true;tickAtmosphere();assert.ok(windWarning);
paused=false;tickAtmosphere();assert.equal(windWarning,0);
assert.equal(windRounds,0);
assert.equal(wind,startingWind);
assert.equal(windDuration,startingDuration);
assert.equal(combatRound,startingRound);
assert.equal(seed,startingSeed);
assert.equal(soundCount,600);
assert.deepEqual([...durations].sort(),[5,6,7,8]);
assert.equal(winds.size,37);
for(let step=-18;step<=18;step++){
  const reading=windConditions(step*.001);
  assert.equal(reading.arrow,step<0?'←':step>0?'→':'—');
  assert.equal(reading.level,step===0?0:Math.abs(step)<=4?1:Math.abs(step)<=9?2:Math.abs(step)<=14?3:4);
  if(step>0)assert.ok(reading.speed>windConditions((step-1)*.001).speed);
}
function tickAtmosphereUntilClear(){for(let tick=0;tick<initialScanTicks+tacticalNoticeFadeTicks;tick++)tickAtmosphere()}
for(const duration of durations){
  initializeWind(); tickAtmosphereUntilClear(); windDuration=duration;
  units=[unit(100,0,40,50),unit(300,1,140,50),unit(500,2,140,50),unit(800,3,140,50)];
  units[1].hp=0; units[2].ai=true; turn=0; combatRound=1;
  const original=wind;
  for(let i=1;i<=duration;i++){
    finish(); assert.equal(turn,2); assert.equal(wind,original);
    finish(); assert.equal(turn,3); assert.equal(wind,original);
    shots=[{},{}]; finish(); assert.equal(turn,3);
    shots=[]; paused=true; finish(); assert.equal(turn,3);
    paused=false; finish(); assert.equal(turn,0); assert.equal(combatRound,i+1);
    if(i<duration){assert.equal(wind,original); assert.equal(windWarning,0)}
  }
  assert.ok(Math.abs(wind-original)>=.003-1e-9);
  const severe = windConditions().level === 4;
  assert.equal(windWarning,0);
  assert.equal(windHighlight,windHighlightTicks);
  assert.equal($('windInstrument').dataset.severe,String(severe));
  assert.equal($('windInstrumentSpeed').textContent,windConditions(original).speed+' km/h');
  assert.equal($('windInstrumentPrevious').textContent,'PREVIOUS · '+windConditions(original).text);
  assert.equal(windRounds,0);
  const count=soundCount;
  assert.equal(combatRound,duration+1);
  const nextSeed=seed;
  for(let i=0;i<tacticalNoticeTicks+tacticalNoticeFadeTicks;i++)tickAtmosphere();
  assert.equal(seed,nextSeed); assert.equal(soundCount,count); assert.equal(windWarning,0);
}

resetAtmosphere();
wind=.008;
showWindInstrument(windConditions(-.014));
assert.equal(windWarning,0);
assert.equal(windHighlight,windHighlightTicks);
assert.equal($('windWarning').hidden,true);
assert.equal($('windIndicator').textContent,'Wind '+windConditions().text);
paused=true;
tickAtmosphere();
assert.equal(windHighlight,windHighlightTicks);
paused=false;
for(let i=0;i<windAlertTicks+windAdjustmentTicks/2;i++)tickAtmosphere();
drawWindInstrument();
assert.equal($('windInstrumentSpeed').textContent,'18 km/h');
assert.equal($('windInstrumentArrow').style.transform,'rotate(0deg)');
for(let i=0;i<windAdjustmentTicks/2;i++)tickAtmosphere();
drawWindInstrument();
assert.equal($('windInstrumentSpeed').textContent,windConditions().speed+' km/h');
assert.equal(windAlertLevel(),1);
for(let i=0;i<tacticalNoticeTicks;i++)tickAtmosphere();
assert.equal(windHighlight,windRetractionTicks);
assert.equal($('windInstrument').hidden,false);
for(let i=0;i<windRetractionTicks;i++)tickAtmosphere();
assert.equal(windHighlight,0);
wind=.018;
showWindInstrument(windConditions(-.014));
assert.equal(windWarning,0);
assert.equal($('windInstrument').dataset.severe,'true');
resetAtmosphere();
reducedWindMotion={matches:true};
showWindInstrument(windConditions(-.014));
assert.equal(windHighlight,tacticalNoticeTicks);
for(let i=0;i<tacticalNoticeTicks;i++)tickAtmosphere();
assert.equal($('windInstrument').hidden,true);
reducedWindMotion={matches:false};

wind=.008;
cueBlocked=true;
const beforeCue=soundCount;
showWindInstrument(windConditions(-.014));
assert.ok(windCuePending);
tickAtmosphere();
assert.equal(soundCount,beforeCue);
cueBlocked=false;
paused=true;
tickAtmosphere();
assert.equal(soundCount,beforeCue);
paused=false;
tickAtmosphere();
assert.equal(soundCount,beforeCue+1);
tickAtmosphere();
assert.equal(soundCount,beforeCue+1);
resetAtmosphere();

const hudCommands=[];
g=new Proxy({}, {get:(_,key)=>(...args)=>hudCommands.push([key,...args]),set:()=>true});
const recordedFrames=[];
const originalPoly=poly;
poly=(points,fill,stroke)=>recordedFrames.push({points,fill,stroke});
wind=.012;
for(const phase of [0,25,127,151,179]){
  windWarning=phase;
  recordedFrames.length=0; hudCommands.length=0;
  battleHUD();
  assert.equal(recordedFrames.length,4);
  for(const frame of recordedFrames){
    assert.equal(frame.points.length,6);
    assert.equal(frame.fill,'#07172462');
    assert.equal(frame.stroke,'#8bd3e777');
  }
  assert.ok(hudCommands.some(([method,text])=>method==='fillText'&&text==='WIND'));
  assert.ok(hudCommands.some(([method,text])=>method==='fillText'&&text==='→ 20 km/h'));
  assert.ok(hudCommands.some(([method,text])=>method==='fillText'&&text==='STRONG'));
  assert.equal(hudCommands.filter(([method])=>method==='fillRect').length,9);
}
poly=originalPoly;
const fitted={left:10,top:20,width:1100,height:800};
const displayedHudY = fitted.top + 29.5 * (800 / 510);
const displayedHudHeight = 39 * (800 / 510);
assert.deepEqual(hudCellCenter('gravity',fitted),{x:469,y:displayedHudY,width:190,height:displayedHudHeight});
assert.deepEqual(hudCellCenter('wind',fitted),{x:692,y:displayedHudY,width:240,height:displayedHudHeight});

resetAtmosphere();
biome='Lunar frontier';
initializeWind();
assert.equal($('windWarningValue').textContent,'VACUUM');
assert.equal($('windWarningBars').hidden,true);
assert.equal(wind,0);
reducedWindMotion={matches:true};
for(let i=0;i<initialScanTicks+11;i++)tickAtmosphere();
assert.ok(windWarning);
tickAtmosphere();
assert.equal(windWarning,0);

restoreWindDuration({windDuration:8,windRounds:6});
assert.equal(windDuration,8); assert.equal(windRounds,6);
restoreWindDuration({});
assert.equal(windDuration,5); assert.equal(windRounds,0);
// A player systems notice must have a registered timing kind and no orbital readiness gate.
reducedWindMotion={matches:false};
clearCombatNotices();
paused=false;over=false;turn=0;combatRound=2;
units=[{...unit(90,0,35,40),ai:false,max:100,orbitalCharge:0}];
assert.equal(applyElectronicInterference(units[0],()=>0),true);
assert.equal(activeLogistics[0].detail,'Targeting system jammed.');
assert.equal(activeLogistics[0].entrance,combatNoticeMotion.info[0]);
assert.equal(activeLogistics[0].recipient,units[0]);
combatRound=units[0].electronicJam.until+1;
assert.doesNotThrow(()=>updateElectronicInterference(units[0]));
assert.ok([...activeLogistics,...logisticsQueue].some(info=>info.detail==='Targeting system online.'));

// Compare the shared simulation at different presentation rates and actual biome extremes.
terrain.fill(410);
const calibrate=(world,acceleration,fps,ai=false)=>{
  biome=world; gravity=biomeGravity(world);wind=hasAtmosphericWind(world)?acceleration:0;
  const pilot={...unit(60,0,40,78),ai};
  const shot=launch(pilot,40,78,0,1);
  let accumulator=0,apex=shot.y;
  for(let frame=0;frame<2000;frame++){
    accumulator+=1000/fps;
    while(accumulator>=1000/60){
      accumulator-=1000/60;
      const {x,y}=shot;
      advanceProjectile(shot);
      apex=Math.min(apex,shot.y);
      const hit=traceProjectile(shot,x,y,pilot,[],410);
      if(hit||projectileExpired(shot))return {x:hit?.x??shot.x,apex,ticks:shot.age,kind:hit?.kind??'exit'};
    }
  }
  assert.fail('Projectile never resolved');
};
const environmentalMatrix={};
for(const world of campaignBiomes){
  for(const wind of [-.018,0,.018]){
    const expected=calibrate(world,wind,60);
    assert.deepEqual(calibrate(world,wind,30),expected);
    assert.deepEqual(calibrate(world,wind,120),expected);
    assert.deepEqual(calibrate(world,wind,60,true),expected);
    if(!hasAtmosphericWind(world))assert.deepEqual(expected,calibrate(world,0,60));
    environmentalMatrix[world+' / '+wind]=expected;
  }
  const ratio=environmentDefinitions[world].gravity;
  assert.equal(gravityReadout(),ratio.toFixed(2)+' g');
  close(biomeGravity(world),projectileTuning.referenceGravity*ratio);
  if(hasAtmosphericWind(world)){
    assert.ok(environmentalMatrix[world+' / -0.018'].x < environmentalMatrix[world+' / 0.018'].x);
  }
}
const standard=environmentalMatrix['Highlands / 0'];
const low=environmentalMatrix['Lunar frontier / 0'];
const high=environmentalMatrix['Volcanic / 0'];
assert.ok(low.apex<standard.apex&&standard.apex<high.apex);
assert.ok(low.x>standard.x&&standard.x>high.x);
assert.ok(low.ticks>standard.ticks&&standard.ticks>high.ticks);
// Advisory prediction uses the same swept projectile and splash rules without
// changing the original reference guide or any combat state.
function battleFactionStatus(target){return target?.factionId==='escort'?'friendly':'hostile'}
terrain=Array(W).fill(410);
wind=0;gravity=.23;
const shooter=unit(220,0,0,85), escort={...unit(390,0,180,60),factionId:'escort'};
units=[shooter,escort];
const originalGuide=referenceTrajectory(shooter,0);
assert.equal(friendlyTrajectoryRisk(shooter,0),true,'Direct friendly collision');
escort.factionId='hostile';
assert.equal(friendlyTrajectoryRisk(shooter,0),false,'Hostile collision is not friendly fire');
escort.factionId='escort';
units=[shooter];
const shell=launch(shooter,shooter.angle,shooter.power,0,shooter.facing);
const landing=aimPrediction(shell,shooter,collisionBodies()).contact;
assert.equal(landing.kind,'terrain');
escort.x=landing.x+45;
units.push(escort);
assert.equal(aimPrediction(launch(shooter,shooter.angle,shooter.power,0,shooter.facing),shooter,collisionBodies()).contact.kind,'terrain');
assert.equal(friendlyTrajectoryRisk(shooter,0),true,'Friendly splash without direct collision');
escort.x+=100;
assert.equal(friendlyTrajectoryRisk(shooter,0),false,'Friendly outside the splash radius');
assert.equal(referenceTrajectory(shooter,0),originalGuide);
assert.equal(shots.length,0);
// The warning forecast must stop at the flak fuse and continue the burrow at
// the same positions used by live combat, without changing terrain or shots.
for(const [chassis,weapon,kind] of [[3,'Airburst Flak','flak'],[0,'Burrowing Torpedo','underground']]){
  const pilot=unit(200,chassis,22,60);
  units=[pilot];
  const slot=arsenal(pilot).findIndex(entry=>entry[0]===weapon);
  const make=()=>({...launch(pilot,pilot.angle,pilot.power,slot,1),mechanic:arsenalMechanics[weapon]});
  const ordinary=aimPrediction(make(),pilot,[],true);
  const forecast=aimPrediction(make(),pilot,[],true,null,true);
  assert.equal(ordinary.contact?.kind,'terrain');
  assert.equal(forecast.contact?.kind,kind);
  if(kind==='flak'){
    assert.equal(forecast.fragments.length,5);
    assert.ok(forecast.contact.y<ordinary.contact.y);
    assert.deepEqual(forecast.fragments,flakFragmentContacts({x:forecast.contact.x,y:forecast.contact.y,age:30},pilot,[]));
  }else{
    assert.ok(forecast.contact.x>ordinary.contact.x&&forecast.contact.y>ground(forecast.contact.x));
    assert.deepEqual(forecast.points.at(-1),[forecast.contact.x,forecast.contact.y]);
  }
}
const strokes=[];
g={save(){},restore(){},setLineDash(){},beginPath(){},moveTo(){},lineTo(){},stroke(){strokes.push(this.strokeStyle)}};
drawTacticalPath([[5,4],[6,5]],tacticalFriendly(escort));
drawTacticalPath([[5,4],[6,5]],tacticalFriendly({factionId:'hostile'}));
assert.deepEqual(strokes,['#142D38','#70ed9c','#142D38','#ff5565']);
globalThis.environmentalMatrix=environmentalMatrix;

`);
console.log('504 reference trajectories, swept hill/crater contacts, all wind steps and durations, safe turn wrapping and legacy defaults passed.');


if(process.env.IRON_ORBIT_BALANCE==='1')console.log('ENVIRONMENT_MATRIX '+JSON.stringify(context.environmentalMatrix));
