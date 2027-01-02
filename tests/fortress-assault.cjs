'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({assert, console, performance, matchMedia:()=>({matches:false}), runSimulation: process.argv.includes('--simulate'), URLSearchParams, location:{search:''}});
const run = script => vm.runInContext(script, context);
for (const name of ['config','collision','terrain','combat','rendering','mech-damage','atmosphere','ai','supply','fortress-installation-art','fortress-installations','fortress-visuals','missions','storage','force-registry','story','ui']) {
  run(readFileSync(join(__dirname, '../js', name + '.js'), 'utf8'));
}
run(`
const W=1100,H=510;
const rect=(left,top,width,height)=>({left,top,width,height});
const C={getBoundingClientRect:()=>rect(0,84,1100,550)};
let terrain, units, turn, wind, gravity, shots, paused=false, busy, over, mode='fortress', round=1,
  biome='Desert', combatRound, token=0, damageLabels, effects, particles, notice;
let level='Medium', seed, checkpoints = new Map();
const localStorage = {getItem:key=>checkpoints.get(key)??null, setItem:(key,value)=>checkpoints.set(key,value)};
const elements=new Map();
const $=id=>id==='diff'?{value:level}:elements.get(id)||
  elements.set(id,{dataset:{},style:{setProperty(key,value){this[key]=value}},classList:{remove(){},toggle(){}}}).get(id);
// The VM exercises fortress combat without a DOM canvas. Chromium and
// WebKit validate the rendered faction insignias.
let lastConsoleIdentity;
updateCombatConsoleIdentity=identity=>{lastConsoleIdentity=identity;};
function battleFactionStatus(){return '';}
sync=()=>{};
focusCombatSurface=()=>{};
schedule=()=>{};
let armorSounds=0;
function playWeaponSound(profile){if(profile===fortressEffect)armorSounds++;}
function playOrbitalSound(){}
let briefingSounds=0;
function playWindWarning(){briefingSounds++;}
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
  battleEnding=null; resetMechVisuals(); resetOrbital(); initializeWind(); windWarning=0; resetSupply();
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
    assert.ok(shieldDomePoint(dome,Math.acos((edge-dome.x)/dome.rx))[1] < frame.y);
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
assert.deepEqual([...missionEvents],['Shield generator. Fortress damage protection disabled.']);
assert.equal(collisionBodies().length,7);
const turret=fortressStructures().find(part=>part.id==='turretA');
assert.equal(fortressAttackStats(turret.id)[1],16);
damageFortress(units[0],0,0,p=>({amount:p.id==='power'||p.id==='turretA'?200:0,direct:true}));
assert.equal(fortressAttackStats(turret.id)[1],10);
assert.notEqual(chooseFortressAttack(units[1]).part,turret);
const command=fortressStructures().find(part=>part.id==='command');
assert.equal(fortressHP('command'),120);
assert.equal(fortressOrbitalDamage(units[0],command.x),0);
assert.equal(fortressHP('command'),120);
damageFortress(units[0],0,0,p=>({amount:p.id==='artillery'?200:0,direct:true}));
settleFortressAttack();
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
assert.equal(saved.mission.commandUnlocked,true);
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
missionState.commandUnlocked=saved.mission.commandUnlocked;
assert.ok(!validCheckpoint({...saved, mission:{type:'fortress',health:{}}}));
assert.ok(validCheckpoint({...saved,mode:'campaign',mission:undefined}));
turn=1; takeAITurn(units[1]);
assert.ok(fortressAiming && !shots.length);
while(fortressAiming)tickFortressAim();
assert.equal(shots.length,1);
assert.notEqual(shots[0].defenseId,'turretA');
assert.equal(lastConsoleIdentity.label,'FORTRESS TURN');
assert.equal(shotVisuals.get(shots[0]).profile,weaponProfiles['Rail Mortar']);
busy=false;shots=[];
missionEvents.clear();
clearCombatNotices();
damageFortress(units[0],command.x,fortressFloor,p=>({amount:p===command?200:0,direct:true}));
finish();
assert.equal(over,true);
assert.equal(missionOutcome(),'victory');
assert.equal(missionWarning,false);
assert.equal(windWarning,0);
assert.equal(missionEvents.size,0);
assert.equal(foundationDamageStage(),5);
assert.equal(fortressVictoryStart,0);
const stateBeforeCinematic=JSON.stringify(checkpoint());
let resultsShown=0;
const originalResultScreen=resultScreen;
resultScreen=()=>resultsShown++;
for (const reduced of [false,true]) {
  reducedWindMotion={matches:reduced};
  mechVisualTick=179;
  assert.equal(fortressSceneryWrecked(),false);
  mechVisualTick=180;
  assert.equal(fortressSceneryWrecked(),true);
  assert.equal(fortressVictoryAnimating(),true);
  startFortressVictory();
  assert.equal(fortressVictoryStart,0);
  paused=true;
  mechVisualTick=300;
  tickFortressVisuals();
  assert.equal(resultsShown,Number(reduced));
  paused=false;
  mechVisualTick=299;
  tickFortressVisuals();
  assert.equal(fortressVictoryAnimating(),true);
  mechVisualTick++;
  tickFortressVisuals();
  assert.equal(fortressVictoryAnimating(),false);
  assert.equal(resultsShown,Number(reduced)+1);
  mechVisualTick++;
  tickFortressVisuals();
  assert.equal(resultsShown,Number(reduced)+1);
}
assert.equal(JSON.stringify(checkpoint()),stateBeforeCinematic);
resultScreen=originalResultScreen;
reducedWindMotion={matches:false};
console.log('Victory takes 300 ticks, suppresses tactical notices, and preserves gameplay state in both motion settings.');
setBattle();
units[0].hp=0; finish();
assert.equal(over,true);
assert.equal(missionOutcome(),'defeat');
console.log('Seven swept hitboxes and transparent margins, damage, shield/power, defense turn, orbital, checkpoints, and mission outcomes passed.');
for (const profile of Object.keys(combatProfiles)) {
  setBattle(1,profile);
  assert.equal(missionState.commandUnlocked,false);
  const actor=units[0];
  const target=fortressStructures().find(part=>part.id==='command');
  const center=fortressDamageCenter(target);
  fire(1);
  assert.equal(shots.length,3);
  const prior=armorSounds;
  const baseHP=fortressHP('command');
  for(const shot of shots){
    Object.assign(shot,center);
    impact(shot,null,target);
  }
  assert.equal(fortressHP('command'),baseHP);
  assert.equal(actor.orbitalCharge||0,0);
  assert.equal(actor.credits,0);
  assert.equal(armorSounds,prior+3);
  assert.equal(tacticalNoticeTicks,240);
  assert.equal(enemyNotices.length,0);
  assert.equal(effects.filter(effect=>effect.profile===fortressEffect).length,3);
  assert.equal(fortressBallisticDamage(actor,center,null,80,20,1),0,'splash must be blocked');
  missionState.health.command=baseHP-1;
  assert.equal(supportingFortressDamage(),0,'command HP must be excluded');
  missionState.health.command=baseHP;
  missionState.health.shield=0;
  assert.equal(fortressShielded(),false);
  assert.equal(fortressBallisticDamage(actor,center,target,80,20,1),0,'shield loss must not bypass lock');

  const supports=fortressStructures().filter(part=>part.id!=='command');
  const maximum=supports.reduce((sum,part)=>sum+fortressMaxHealth(part),0);
  let remainingToSet=maximum*.60-fortressMaxHealth(supports.find(part=>part.id==='shield'))-1;
  for(const part of supports.filter(part=>part.id!=='shield')){
    const damage=Math.min(remainingToSet,fortressHP(part.id));
    missionState.health[part.id]-=damage;
    remainingToSet-=damage;
  }
  updateMissionStatus();
  assert.ok($('missionObjective').textContent.includes('59% / 60%'));
  const survivor=supports.find(part=>fortressHP(part.id)>0);
  damageFortress(actor,center.x,center.y,part=>({amount:part===survivor?1:20*(part===target),direct:true}));
  assert.equal(supportingFortressDamage(),60);
  assert.equal(fortressHP('command'),baseHP);
  assert.equal(fortressBallisticDamage(actor,center,target,40,20,1),0,'later pellet must remain blocked');
  shots=[];
  finish();
  assert.equal(missionState.commandUnlocked,true);
  assert.ok(!enemyNotices.some(info=>info.title==='TARGET PROTECTED'));
  assert.equal(missionState.armorNoticeSeen,false);
  assert.equal(enemyNotices.find(info=>info.title==='TARGET VULNERABLE')?.title,'TARGET VULNERABLE');
  assert.equal(missionEvents.has(commandVulnerableEvent),false);
  settleFortressAttack();
  assert.equal(missionEvents.has(commandVulnerableEvent),false);
  assert.equal(fortressBallisticDamage(actor,center,target,40,20,1),40);
  updateMissionStatus();
  assert.match($('missionObjective').textContent,/COMMAND CENTER VULNERABLE/);
  assert.equal($('missionArmorProgress').hidden,true);
}
console.log('Armor lock protects direct, split, splash and orbital attacks, unlocks at exactly 60% after the salvo, and notifies once in both profiles.');

for (const reduced of [false,true]) {
  setBattle();
  reducedWindMotion={matches:reduced};
  for(const part of fortressStructures())if(part.id!=='command')missionState.health[part.id]=0;
  settleFortressAttack();
  flushSystemsWarning();
  const notice=enemyNotices[0];
  assert.equal(notice.title,'TARGET VULNERABLE');
  assert.equal(notice.age,reduced?0:-combatNoticeMotion.enemy[0]);
  const before=notice.age;
  paused=true;tickAtmosphere();assert.equal(notice.age,before);
  paused=false;
  fire(0);
  assert.ok(shots.length,'aim and fire remain available during the alert');
  shots=[];
  finish();
  assert.equal(turn,1);
  assert.equal(windWarning,0);
  for(let i=0;i<notice.entrance+239;i++)tickAtmosphere();
  assert.ok(enemyNotices.includes(notice));
  for(let i=0;i<1+notice.exit;i++)tickAtmosphere();
  assert.ok(!enemyNotices.includes(notice));
}
console.log('Enemy alerts appear at resolution, hold 240 ticks, pause and leave combat available.');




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
    const [min,max]=fortressFiringRange(part);
    const shot=fortressLaunch(part,min,70);
    assert.ok(fortressBarrelFits(part,min,fortressDome(foundationBounds())));
    assert.ok(fortressBarrelFits(part,max,fortressDome(foundationBounds())));
    const transform=fortressWeaponTransform(part,min);
    const bore=fortressWeaponPoint(part,transform,part.attack.pivot);
    assert.ok(shot.x<bore.x);
    assert.ok(Math.abs((shot.x-bore.x)*shot.vy-(shot.y-bore.y)*shot.vx)<1e-8);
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
cinematicSmokeTexture=()=>({});
drawEffectLight=()=>{};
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

setBattle();
shieldGeometry=dome;
let strokeWidth=[];
let width=0;
let fragments=0;
g=new Proxy({}, {
  get:(_,method)=>['createLinearGradient','createRadialGradient'].includes(method)?()=>({addColorStop(){}}):method==='stroke'?()=>strokeWidth.push(width):method==='fillRect'?()=>fragments++:()=>{},
  set:(_,method,value)=>{if(method==='lineWidth')width=value;return true;}
});
mechVisualTick=100;
recordShieldRipple(640,330,true);
mechVisualTick++;
drawFortressShield(foundationBounds());
assert.ok(strokeWidth.includes(7)&&strokeWidth.includes(1)&&strokeWidth.includes(2) &&
  Math.max(...strokeWidth)===7,'a soft rim and localized contact ripple replace scanning bars');
reducedWindMotion={matches:true};
strokeWidth=[];
drawFortressShield(foundationBounds());
assert.ok(strokeWidth.includes(1)&&!strokeWidth.includes(2)&&Math.max(...strokeWidth)===7,'reduced motion retains the rim and localized glow without expanding rings');
reducedWindMotion={matches:false};
missionState.health.shield=0;
fortressShieldCollapse=mechVisualTick;
strokeWidth=[];fragments=0;
drawFortressShield(foundationBounds());
assert.ok(strokeWidth.includes(1)&&fragments===30,'collapse draws 28 fragments, the surface and contact glow');
mechVisualTick+=33;
strokeWidth=[];
drawFortressShield(foundationBounds());
assert.equal(strokeWidth.length,0,'collapsed dome disappears');
console.log('Rounded shield coverage, soft rim, reduced motion, impact and collapse paths passed.');

setBattle();
const testGuns=fortressStructures().filter(part=>part.attack);
for(const part of testGuns){
  const [min,max]=fortressFiringRange(part);
  for(let angle=min;angle<=max;angle++){
    assert.ok(fortressBarrelFits(part,angle,fortressDome(foundationBounds())));
    const muzzle=fortressMuzzle(part,angle);
    const shot=fortressLaunch(part,angle,80);
    assert.equal(shot.x,muzzle.x);
    assert.equal(shot.y,muzzle.y);
    assert.ok(Math.abs(Math.atan2(-shot.vy,shot.vx)*180/Math.PI-angle)<1e-8);
    const contact=traceProjectile({...shot,x:shot.x+shot.vx,y:shot.y+shot.vy,age:1},shot.x,shot.y,units[1],collisionBodies());
    assert.notEqual(contact?.structure,part,'shot starts outside its own turret');
  }
}
for(const part of testGuns){
  setBattle();
  turn=1;
  for(const other of testGuns)if(other!==part)missionState.health[other.id]=0;
  takeFortressTurn(units[1]);
  const plan=fortressAiming;
  assert.equal(plan.part,part);
  assert.equal(plan.initial,180);
  const firingBore=fortressMuzzle(part,180);
  assert.ok(firingBore.dx<0&&Math.abs(firingBore.dy)<1e-10);
  takeFortressTurn(units[1]);
  assert.equal(fortressAiming,plan);
  finish();
  assert.equal(turn,1);
  paused=true;tickFortressAim();assert.equal(plan.age,0);
  paused=false;
  for(let i=0;i<12;i++)tickFortressAim();
  assert.equal(shots.length,0);
  assert.ok(fortressWeaponPoses.has(part.id)&&fortressWeaponPoses.size===1);
  while(fortressAiming)tickFortressAim();
  assert.equal(shots.length,1);
  assert.equal(shots[0].defenseId,part.id);
  assert.equal(fortressWeaponPoses.get(part.id).angle,plan.target);
  assert.equal(fortressRestingAngle(part),part.attack.standby);
  const current=JSON.parse(JSON.stringify(missionState));
  assert.equal(current.restingGunAngles[part.id],part.attack.standby);
  assert.equal(shots[0].x,fortressMuzzle(part,plan.target).x);
  tickFortressAim();
  assert.equal(shots.length,1);
}
setBattle();turn=1;reducedWindMotion={matches:true};
takeFortressTurn(units[1]);
assert.equal(fortressAiming,null);
assert.equal(shots.length,1);
reducedWindMotion={matches:false};
console.log('Independent gun pivots, safe angle ranges, muzzle origins, single attacks, pause, and reduced motion passed.');
setBattle();
recordFortressDestruction(['radar','power','turretA','turretB','artillery'],true);
for (const label of ['Enemy targeting accuracy reduced','Enemy weapon damage reduced by 36%','Defense turret A. Can no longer fire','Defense turret B. Can no longer fire','Heavy artillery. Can no longer fire']){
  assert.ok([...missionEvents].join(' ').includes(label));
}
missionEvents.clear();
recordFortressDestruction(['shield','power'],true);
assert.equal([...missionEvents].filter(text=>text.includes('protection disabled')).length,1);
assert.ok(![...missionEvents].join(' ').includes('Shield offline'),'simultaneous shield shutdown reported once');
missionEvents.clear();
recordFortressDestruction(['shield'],false);
assert.ok([...missionEvents][0].includes('Protection was already disabled.'));
missionEvents.clear();
queueTacticalInfo('TARGET PROTECTED');
queueTacticalInfo('LOGISTICS UPDATE','Repairs and ammunition','#91e9a1','▣',true,null,'info');
flushSystemsWarning();
assert.equal(enemyNotices[0].title,'TARGET PROTECTED');
assert.equal(activeLogistics[0].title,'LOGISTICS UPDATE');
assert.equal(windWarning,0);
console.log('Destruction and logistics display without waiting for each other.');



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

setBattle();
let acc,last;
showMatch=()=>{};
localConfig=()=>{};
const commandPart=fortressStructures().find(part=>part.id==='command');
showArmorBlock(commandPart,commandPart.x,350);
settleFortressAttack();
assert.equal(enemyNotices.length,1);
assert.ok(saveCheckpoint());
assert.ok(restore());
assert.equal(enemyNotices.length,0);
const restoredSound=armorSounds;
showArmorBlock(commandPart,commandPart.x,350);
assert.equal(armorSounds,restoredSound+1);
settleFortressAttack();
assert.equal(enemyNotices.length,0);
const legacy=readCheckpoint();
delete legacy.state.mission.armorNoticeSeen;
assert.ok(validCheckpoint(legacy.state));
assert.ok(applyCheckpoint(legacy));
assert.equal(missionState.armorNoticeSeen,false);
showArmorBlock(commandPart,commandPart.x,350);
settleFortressAttack();
assert.equal(enemyNotices.length,1);
setBattle();
assert.equal(missionState.armorNoticeSeen,false);
showWindWarning(true);
assert.equal($('windWarning').style['--wind-color'],battleWindConditions().color);
windWarning=0;
systemsFailures.set(units[0],['Targeting computer']);
systemsFailures.set(units[1],['Weapon power']);
recordFortressDestruction(['radar'],false);
missionEvents.add(commandVulnerableEvent);
assert.equal(collectSupply(),false);
assert.equal(interceptableSupply(),null);
flushSystemsWarning();
assert.equal(activeDiagnostics.kind,'warning');
const notices=Object.fromEntries([...enemyNotices,...activeLogistics].map(info=>[info.title,info]));
assert.equal(activeDiagnostics.color,playerDamageColor);
assert.equal(activeDiagnostics.detail,'Targeting computer. Aiming guides disabled.');
assert.equal(notices['ENEMY SYSTEM OFFLINE'].detail,'Weapon power reduced.');
assert.equal(notices['ENEMY SYSTEM OFFLINE'].color,'#ffb477');
assert.equal(notices['ENEMY SYSTEM DESTROYED'].color,'#ffb477');
assert.equal(notices['TARGET VULNERABLE'].color,'#ffb477');
console.log('Manual restore suppresses the seen popup, legacy/new battles default unseen, and tactical colors retain their roles.');




function simulate(t,profile,seed, difficulty) {
  level=difficulty;
  setBattle(t,profile,seed);
  const actor=units[0], defense=units[1], times=[];
  let defenseShots=0, damagingShots=0;
  const attackOrder=['power','artillery','turretA','turretB','command'];
  const destroyedOrder=[];
  for (let i=1;i<=55&&missionOutcome()==='active';i++) {
    const next = missionState.commandUnlocked ? 'command' : attackOrder.find(id=>id!=='command'&&fortressHP(id)>0);
    const target = fortressStructures().find(part=>part.id===next);
    const aim=playerAim(actor,target);
    setAimAngle(actor,aim.angle);
    actor.power=aim.power;
    fire(0);
    while(shots.length){tickSupply(); shots=shots.filter(step);}
    busy=false;
    settleFortressAttack();
    for (const part of fortressStructures()) if (!fortressHP(part.id)&&!destroyedOrder.includes(part.id)) destroyedOrder.push(part.id);
    if (missionOutcome()!=='active') break;
    turn=1;
    const start=performance.now();
    takeAITurn(defense);
    times.push(performance.now()-start);
    while(fortressAiming)tickFortressAim();
    assert.ok(shots.length<=1);
    defenseShots+=shots.length;
    const beforeHP=actor.hp;
    while(shots.length) shots=shots.filter(step);
    damagingShots+=Number(actor.hp<beforeHP);
    settleFortressAttack();
    turn=0; busy=false; combatRound=i+1;
    effects=[]; particles=[]; damageLabels=[]; missionEvents.clear(); systemsFailures.clear(); clearCombatNotices();
    completeWindRound(); windWarning=0;
  }
  return {profile,t,level, outcome:missionOutcome(), rounds:combatRound, supportingDamage:supportingFortressDamage(), defenseShots,damagingShots,destroyedOrder,times};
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
      'support damage '+(subset.reduce((sum,row)=>sum+row.supportingDamage,0)/subset.length).toFixed(1)+'%',
      subset.map(row=>[row.t,row.outcome,row.rounds]).map(row=>row.join(':')).join(' '));
  }
  console.log('Defense accuracy', Object.fromEntries(['Easy','Medium','Hard'].map(level=>{
    const subset=rows.filter(r=>r.level===level);
    return [level,subset.reduce((a,r)=>[a[0]+r.damagingShots,a[1]+r.defenseShots],[0,0])];
  })));
  const times=rows.flatMap(row=>row.times).sort((a,b)=>a-b);
  console.log('Defense turn wall time ms p50/p95/max:', [times[Math.floor(times.length*.5)],times[Math.floor(times.length*.95)],times.at(-1)].map(n=>n.toFixed(2)).join('/'));
  console.log('Destroyed:',Object.fromEntries(fortressStructures().map(part=>[part.id,rows.filter(row=>row.destroyedOrder.includes(part.id)).length])));
}
`);

const renderer = readFileSync(join(__dirname,'../js/rendering.js'),'utf8');
const frame = renderer.slice(renderer.indexOf('function draw(){'),renderer.indexOf('function drawAimReference()'));
assert.ok(frame.indexOf('drawFortress();') < frame.indexOf('drawFortressVictory();'));
assert.ok(frame.indexOf('effects.forEach(impactFX)') < frame.indexOf('drawFortressVictory();'));
assert.ok(frame.indexOf('drawFortressVictory();') < frame.indexOf('battleHUD();'));
run(`
setBattle();
fortressVictoryStart=0;
reducedWindMotion={matches:false};
let textured=[],drawn=0,rings=0;
victoryFireTexture=()=>'flame';
g=new Proxy({}, {get:(_,key)=>key==='drawImage'?(image,x,y,w)=>{drawn++;if(image==='flame')textured.push(w)}:key==='ellipse'?()=>rings++:()=>{},set:()=>true});
mechVisualTick=193;
drawFortressVictory();
assert.ok(textured.length>=2&&Math.max(...textured)>=300);
assert.ok(rings>=2&&drawn>0);
console.log('Overlapping foreground fireballs, large final blast, shockwaves, and smoke passed.');
`);

run(`
const strokes=[];
const tracePath=[[12,40],[45,70],[97,99]];
let paint, thickness;
g=new Proxy({}, {get:(_,key)=>key==='stroke'?()=>strokes.push([paint,thickness]):()=>{},
  set:(_,key,value)=>{if(key==='strokeStyle')paint=value;if(key==='lineWidth')thickness=value;return true;}});
drawPreviousSalvo({previousSalvo:[{points:tracePath,impact:true}]});
assert.deepEqual(strokes,[['#290711',6.8],['#ff3c55',3.6],['#290711',6.8],['#ff3c55',3.6]]);
assert.deepEqual(tracePath,[[12,40],[45,70],[97,99]]);
over=true;
tickAtmosphere();
assert.equal(enemyNotices.length,0);
assert.equal(activeLogistics[0],undefined);
console.log('Previous shot uses an outlined red trail and impact marker without rewriting points.');
`);

run(`
setBattle();
turn=1;
const ordinary=units[0], hp=ordinary.hp;
impact({x:ordinary.x,y:ground(ordinary.x)-24,w:0,slot:0},ordinary);
flushSystemsWarning();
assert.ok(ordinary.hp<hp&&damageLabels.length>0);
assert.equal(enemyNotices.length,0);
setBattle();
missionState.commandUnlocked=true;
missionState.health.command=30;
units[0].orbitalCharge=100;
assert.ok(launchOrbital(734));
for(let i=1;i<orbital.impactVisual;i++)tickOrbital();
assert.equal(fortressHP('command'),30);
tickOrbital();
assert.equal(fortressHP('command'),0);
for(let i=orbital.impactVisual;i<orbital.finish-1;i++)tickOrbital();
finish();
assert.equal(over,false);
assert.equal(fortressVictoryStart,null);
tickOrbital();
finish();
assert.equal(over,true);
assert.ok(fortressVictoryAnimating());
console.log('Ordinary hits show damage without a popup, and Orbital Strike completes before fortress victory starts.');
`);

const noticeCss=readFileSync(join(__dirname,'../css/game.css'),'utf8');
assert.match(noticeCss,/\.combat-notice \{[\s\S]*?pointer-events: none/);
assert.match(noticeCss,/data-kind="warning"[\s\S]*?polygon\(16px/);
assert.match(noticeCss,/data-kind="enemy"[\s\S]*?100% 50%/);
assert.match(noticeCss,/#windWarningCard::before \{[^}]*border-radius:/);
assert.match(noticeCss,/repeating-conic-gradient/);
assert.match(noticeCss,/scaleX\(calc\(\.12/);
const noticeHtml=readFileSync(join(__dirname,'../index.html'),'utf8');
assert.match(noticeHtml,/class="notice-icon"[\s\S]*?<svg/);
run(`
setBattle();
reducedWindMotion={matches:false};
const fixed=JSON.stringify(checkpoint());
mechVisualTick=15;
kickCombatShake(8);
let translations=0;
g=new Proxy({}, {get:(_,key)=>key==='translate'?()=>translations++:()=>{},set:()=>true});
applyCombatShake();
assert.equal(translations,1);
reducedWindMotion={matches:true};
applyCombatShake();
assert.equal(translations,1);
assert.equal(JSON.stringify(checkpoint()),fixed);
`);

run(`
setBattle();
reducedWindMotion={matches:false};
let texts=[],fills=[],edges=[],outlineStrokes=[],lastOutlineWidth,textColor;
g=new Proxy({}, {
  get:(_,key)=>key==='measureText'?text=>({width:text.length*6.6}):
    key==='fillText'?(text,...point)=>texts.push({text,point,color:textColor}):
    key==='fillRect'?(...args)=>fills.push(args):key==='stroke'?()=>outlineStrokes.push(lastOutlineWidth):()=>{},
  set:(_,key,value)=>{if(key==='strokeStyle')edges.push(value);if(key==='fillStyle')textColor=value;
    if(key==='lineWidth')lastOutlineWidth=value;return true}
});
for(const profile of ['standard','development']){
  battleProfile=profile;
  for(let chassis=0;chassis<6;chassis++){
    tacticalLabelBounds.length=0;
    const max=chassisMaxHealth(chassis,profile);
    const unit={t:chassis,max,hp:max,x:chassis%2?0:W};
    healthHUD(unit,turn);
    const [box]=tacticalLabelBounds;
    assert.ok(box.x>=0&&box.x+box.width<=W&&box.y>tacticalHUD.top+tacticalHUD.height);
    assert.ok(box.width>=texts.at(-1).text.length*6.6+16);
    assert.equal(edges.at(-1),'#ffd19a');
    assert.equal(outlineStrokes.at(-1),2,'Player labels use the thicker outline');
    unit.hp=max/5;
    healthHUD(unit,turn+1);
    assert.equal(texts.at(-1).text,Math.ceil(unit.hp)+' / '+max+' ARMOUR');
    assert.match(texts.at(-3).text,/^PLAYER.*CRITICAL$/);
    assert.equal(tacticalReadouts.get(unit).from,1);
    assert.equal(tacticalReadouts.get(unit).target,.2);
    mechVisualTick+=10;
    assert.ok(tacticalMeterRatio(tacticalReadouts.get(unit),.2,false)<1);
    unit.hp=max;
    healthHUD(unit,turn);
    assert.ok(tacticalReadouts.get(unit).from<1);
    assert.equal(tacticalMeterRatio(tacticalReadouts.get(unit),1,true),1);
    const count=texts.length;
    unit.hp=0;healthHUD(unit,turn);
    assert.equal(texts.length,count);
  }
}
assert.equal(tacticalHealthColor(.2),'#ff716c');
assert.equal(tacticalHealthColor(.4),'#ffad65');
assert.equal(tacticalHealthColor(.6),'#ffd16b');
assert.equal(tacticalHealthColor(.8),'#75e5a8');
setBattle();tacticalLabelBounds.length=0;texts=[];outlineStrokes=[];
drawFortressStatus();
assert.equal(outlineStrokes.filter(width=>width===2).length,fortressStructures().length,'Every fortress label keeps its thicker contour');
assert.ok(texts.some(item=>item.text==='COMMAND'&&item.color==='#fff'));
assert.ok(texts.some(item=>item.text===' · PROTECTED'&&item.color==='#ffe1ab'));
assert.equal(tacticalLabelBounds.length,fortressStructures().length);
missionState.commandUnlocked=true;texts=[];
drawFortressStatus();
assert.ok(texts.some(item=>item.text==='COMMAND'&&item.color==='#fff'));
assert.ok(texts.some(item=>item.text===' · VULNERABLE'&&item.color==='#ffb2b9'));
console.log('Measured health panels fit all six chassis in both profiles, ease damage and repair, and preserve fortress status.');
`);

run(`
const actualResultScreen=resultScreen;
for(const setup of ['local victory','campaign defeat','fortress defeat']){
  setBattle();
  mode=setup.split(' ')[0];
  if(mode!=='fortress')resetMission();
  reducedWindMotion={matches:setup==='campaign defeat'};
  units[mode==='local'?1:0].hp=0;
  const terrainBefore=JSON.stringify(terrain), healthBefore=JSON.stringify(units);
  const fortressBefore=JSON.stringify(missionState);
  let reports=0;
  resultScreen=()=>reports++;
  finish();
  assert.equal(over,true);
  assert.equal(saveCheckpoint(),false);
  assert.ok(battlePresentationActive());
  const seat=turn;
  finish();
  assert.equal(turn,seat);
  paused=true;tickBattleEnding();assert.equal(battleEnding.age,0);
  paused=false;
  for(let i=0;i<299;i++)tickBattleEnding();
  assert.equal(reports,0);
  assert.ok(effects.some(effect=>effect.cinematic));
  tickBattleEnding();tickBattleEnding();
  assert.equal(reports,1);
  assert.equal(battlePresentationActive(),false);
  assert.equal(JSON.stringify(terrain),terrainBefore);
  assert.equal(JSON.stringify(units),healthBefore);
  assert.equal(JSON.stringify(missionState),fortressBefore);
}
resultScreen=actualResultScreen;
console.log('Normal and fortress defeat cinematics hold results for 300 ticks, pause, and leave authoritative combat state intact.');
`);

run(`
setBattle();
mode='local';biome='Highlands';resetMission();
units[1].ai=true;
assert.ok(saveCheckpoint());
const legacyAir=readCheckpoint();
legacyAir.state.enemyOrbital={authorized:true,used:false};
assert.ok(applyCheckpoint(legacyAir));
turn=1;units[1].orbitalCharge=100;
assert.equal(launchOrbital(units[0].x),false,'legacy allowance cannot restore enemy orbital assaults');
console.log('Legacy checkpoints load without granting enemy orbital assaults.');
`);

run(`
for(const profile of ['development','standard'])for(const protectedCommand of [true,false]){
  setBattle(0,profile);
  missionState.commandUnlocked=!protectedCommand;
  const point = 774;
  const before=JSON.stringify(checkpoint()), seedBefore=seed;
  const analysis=analyzeOrbitalTarget(point);
  assert.ok(analysis.structures.length>=2);
  const command=analysis.structures.find(contact=>contact.part.id==='command');
  assert.equal(command.blocked,protectedCommand);
  assert.equal(command.damage===0,protectedCommand);
  assert.equal(JSON.stringify(checkpoint()),before);
  assert.equal(seed,seedBefore);
  const hp={...missionState.health};
  const dealt=fortressOrbitalDamage(units[0],point);
  assert.equal(dealt,analysis.structures.reduce((sum,contact)=>sum+contact.damage,0));
  for(const {part,damage} of analysis.structures) assert.equal(hp[part.id]-fortressHP(part.id),damage);
}
setBattle();
const hull=structureBodies().find(body=>body.structure.id==='command');
const edge=Math.min(...hull.pieces.flat().map(([x])=>hull.x+x*hull.facing));
assert.ok(fortressOrbitalContacts(edge-orbital.radius+1).some(contact=>contact.part.id==='command'));
assert.ok(!fortressOrbitalContacts(edge-orbital.radius-1).some(contact=>contact.part.id==='command'));
console.log('Read-only orbital reconnaissance matches protected and vulnerable fortress damage in both profiles.');
`);

run(`
for(const scenario of ['campaign','local','fortress']){
  setBattle();
  mode=scenario;
  if(mode!=='fortress'){
    resetMission();
    units[1].x=870;
    units.push({...units[1],x:610,hp:0});
  }
  const [pilot, survivor, earlier]=units;
  const survivorHP=survivor.hp, previousMission=JSON.stringify(missionState);
  applyMechHitPoints(pilot,pilot.hp);
  finish();
  assert.equal(over,true);
  assert.deepEqual(battleEnding.defeated,[pilot]);
  tickBattleEnding();
  assert.ok(effects.some(effect=>effect.cinematic));
  assert.ok(effects.filter(effect=>effect.cinematic).every(effect=>effect.x===pilot.x));
  assert.equal(survivor.hp,survivorHP);
  if(earlier)assert.equal(earlier.hp,0);
  assert.equal(JSON.stringify(missionState),previousMission);
}
setBattle();mode='local';resetMission();
const [first,cpu]=units;
const second={...first,x:400,orbitalCharge:100};
cpu.orbitalCharge=100;
units=[first,second,cpu];
turn=2;
assert.equal(orbitalDisplayPilot(),second);
queueTacticalInfo('ORBITAL STRIKE READY','',undefined,undefined,false,cpu,'info');
assert.equal(enemyNotices.length,0);
first.orbitalCharge=100;
queueTacticalInfo('ORBITAL STRIKE READY','',undefined,undefined,false,first,'info');
flushSystemsWarning();
tickAtmosphere();
assert.equal(activeLogistics[0],undefined);
turn=0;tickAtmosphere();
assert.equal(activeLogistics[0].unit,first);
turn=1;tickAtmosphere();
assert.equal(activeLogistics[0],undefined);
console.log('Human defeat cinematics exclude earlier wrecks and survivors. Orbital readiness remains private to the displayed human pilot.');
`);

run(`{
  setBattle(1);
  const command = fortressStructures().find(part => part.id === 'command');
  const previous = fortressHP(command.id);
  fire(4);
  assert.equal(shots.length,6);
  assert.equal(units[0].ammo[4],0);
  const direct = shots.shift();
  impact({...direct,x:command.x,y:fortressDamageCenter(command).y},null,command);
  assert.equal(fortressHP(command.id),previous,'swarm obeys command center protection');
  finish();
  assert.equal(turn,0,'swarm does not yield the fortress turn while missiles are queued');
  shots=[];
  finish();
  assert.equal(turn,1,'after the complete volley the fortress gets one turn');
  assert.equal(scavengerQueue.length,0);
}`);
console.log('Fortress shields, attack ordering and exclusions passed for Missile Swarm.');


run(`{
  setBattle();
  restoreGroundHazards();
  const base=fortressHP('command');
  placeGroundHazard('Inferno Shell',units[1].x,ground(units[1].x));
  finish();
  assert.equal(turn,1);
  assert.equal(units[1].hp,1);
  assert.equal(fortressHP('command'),base);
  placeGroundHazard('Inferno Shell',units[0].x,ground(units[0].x));
  units[0].hp=8;
  finish();
  assert.equal(over,true);
  assert.equal(missionOutcome(),'defeat');
  assert.equal(scavengerQueue.length,0);
}`);
console.log('Fortress hazard damage excludes structures and the synthetic defense seat and resolves player defeat.');

run(`{
  const layouts=new Set();
  for (const seed of [1,156,778,9001,4412,17646]) {
    setBattle(0,'development',seed);
    resetMission('fortress',null,true);
    units[1]=fortressTurnSlot();
    assert.ok(fortressStructures()[0].attack);
    const geometry=fortressDome(foundationBounds());
    const frames=fortressStructures().map(part=>fortressFrame(part));
    for(const side of [-.7,0,.7]){
      const [base]=shieldSurfacePoint(geometry,side,0);
      const [mid]=shieldSurfacePoint(geometry,side,.5);
      assert.equal(Math.sign(mid-base),Math.sign(side),'wave bows outward from its endpoints');
      assert.equal(shieldSurfacePoint(geometry,side,1)[0],base,'wave ends on the same meridian');
    }
    for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){
      const [x,y]=shieldSurfacePoint(geometry,i/10-1,j/20);
      assert.ok(y>=shieldRoofY(geometry,x)-1e-8 && y<=geometry.y);
    }
    for(const [i,frame] of frames.entries()){
      assert.ok(frame.x>=404 && frame.x+frame.width<=1064);
      if(i)assert.ok(frame.x>frames[i-1].x+frames[i-1].width);
      for(const x of [frame.x,frame.x+frame.width]){
        const contact=fortressShieldContact(geometry,x,100,x,frame.y);
        assert.ok(contact && contact.y<frame.y);
      }
    }
    const guns=fortressStructures().filter(part=>part.attack);
    const fire=()=>{
      busy=false;shots=[];turn=1;
      takeFortressTurn(units[1]);
      const {part,target,power}=fortressAiming;
      launchFortressAttack();
      assert.deepEqual(shots,[fortressLaunch(part,target,power)]);
      return part.id;
    };
    assert.equal(fire(),guns[0].id);
    missionState.health[guns[1].id]=0;
    assert.equal(fire(),guns[2].id);
    missionState.health[guns[0].id]=0;
    assert.equal(fire(),guns[2].id);
    assert.equal(fire(),guns[2].id);
    assert.equal(fortressDome(foundationBounds()),geometry);
    const saved=JSON.parse(JSON.stringify(missionState));
    layouts.add(saved.layoutOrder.join());
    resetMission('fortress',saved);
    assert.deepEqual(fortressStructures().map(part=>fortressFrame(part)),frames);
    assert.deepEqual(missionState.shield,geometry);
    assert.equal(missionState.nextGunId,saved.nextGunId);
  }
  assert.ok(layouts.size>1);
}`);
console.log('Seeded fortress placement, swept shield contact, rotating gun fire and layout checkpoint state passed.');

run(`{
  setBattle();
  clearCombatNotices();
  units[0].hp=Math.floor(units[0].max*.6);
  updateEmergencyResupplyAvailability();
  assert.equal(activeLogistics[0].title,'EMERGENCY RESUPPLY AVAILABLE');
  assert.equal(activeLogistics[0].duration,240);
  updateEmergencyResupplyAvailability();
  assert.equal(logisticsQueue.length,0);
  const saved=JSON.parse(JSON.stringify(emergencyResupply));
  clearCombatNotices();
  emergencyResupply=restoreEmergencyResupply(saved);
  updateEmergencyResupplyAvailability();
  assert.equal(activeLogistics.length,0);
}`);
console.log('Emergency resupply shows one four-second availability notice, including across checkpoint restore.');

run(`{
  let cases=0;
  const parts=missionDefinitions.fortress.structures;
  for (const target of parts) {
    for (let slot=0;slot<parts.length;slot++) {
      if (!slot && !target.attack) continue;
      setBattle();
      const other=parts.filter(part=>part.id!==target.id);
      const front=slot && other.find(part=>part.attack);
      const order=other.filter(part=>part!==front).map(part=>part.id);
      if(front)order.unshift(front.id);
      order.splice(slot,0,target.id);
      resetMission('fortress',{layoutOrder:order});
      units[1]=fortressTurnSlot();
      missionState.commandUnlocked=true;
      const part=fortressStructures().find(component=>component.id===target.id);
      const center=fortressDamageCenter(part);
      const hit=traceProjectile({x:part.x,y:fortressFloor-2,age:10},part.x,240,units[0],collisionBodies());
      assert.equal(hit.structure.id,target.id);
      const original=fortressHP(part.id);
      const splash=fortressBallisticDamage(units[0],center,null,8,12,1);
      assert.ok(splash>0 && fortressHP(part.id)<original);
      assert.ok(fortressOrbitalContacts(part.x).some(contact=>contact.part.id===part.id));
      const before={...missionState.health};
      fortressBallisticDamage(units[0],center,{...part},500,1,0);
      assert.equal(fortressHP(part.id),0);
      for(const id of Object.keys(before))if(id!==part.id)assert.equal(fortressHP(id),before[id]);
      assert.equal(fortressShielded(),part.id!=='shield');
      assert.equal(fortressShieldCollapse!==null,part.id==='shield');
      assert.equal(fortressRadarErrorFactor(),part.id==='radar'?1.65:1);
      assert.equal(fortressAttackStats('artillery')[1],part.id==='power'?16:25);
      assert.ok(!structureBodies().some(body=>body.structure.id===part.id));
      cases++;
    }
  }
  assert.equal(cases,45);
}`);
console.log('Stable identity across all 45 legal component/slot combinations passed.');

run(`{
  setBattle(0,'standard');
  const stock=missionState.health.command;
  resetMission('fortress',null,false,.42);
  const weaker=JSON.parse(JSON.stringify(missionState));
  assert.equal(weaker.health.command,Math.round(stock*.42));
  assert.equal(fortressMaxHealth(fortressStructures().find(part=>part.id==='command')),weaker.health.command);
  assert.equal(fortressShielded(),true);
  assert.equal(commandThresholdReached(),false);
  resetMission('fortress',weaker);
  assert.equal(missionState.health.command,weaker.health.command);
  resetMission('fortress');
  assert.equal(missionState.health.command,stock,'Legacy and Arcade fortress supply stays unchanged');
}`);
console.log('Regional fortress supply changes structure capacity and restores without changing command protection.');

run(`{
assert.ok(validateFortressTemplates());
const allTypes=new Set();
const orders=new Set();
for(const archetype of Object.keys(fortressArchetypes)){
  for(let threat=0;threat<5;threat++){
    for(let seed=0;seed<12;seed++){
      const plan=buildFortressPlan(archetype,threat,fortressSeed(seed));
      assert.ok(validFortressPlan(plan));
      assert.deepEqual(plan,buildFortressPlan(archetype,threat,fortressSeed(seed)));
      assert.ok(!validFortressPlan({...plan,links:[...plan.links,['command_center','command_center']]}));
      assert.ok(plan.types.length<9);
      orders.add(plan.types.join(','));
      plan.types.forEach(type=>allTypes.add(type));
      const state=createFortressModuleState(plan);
      assert.ok(validFortressModuleState(plan,JSON.parse(JSON.stringify(state))));
      const parts=fortressPlanParts(plan);
      const placed=placeFortressParts({...missionDefinitions.fortress,structures:parts},parts.map(part=>part.id));
      const frames=placed.map(part=>fortressModuleFrame(part,'operational',fortressDeck));
      const player=missionDefinitions.fortress.layout.player;
      const widths=placed.map(part=>[part.width,part.wreckWidth]);
      const {start,end,artStart,artEnd,tiles}=placeModularFoundation(placed,player);
      assert.deepEqual(placed.map(part=>[part.width,part.wreckWidth]),widths);
      const {left,right}=modularFoundationSpan(placed);
      assert.ok(artStart>=player+96&&artEnd<=W-2+1e-6,JSON.stringify({artStart,artEnd}));
      for(const extension of [left-start,end-right]){
        assert.ok(extension/(right-left)>=.05&&extension/(right-left)<=.08);
      }
      assert.ok(tiles.every((tile,index)=>!index||Math.abs(tile.x-tiles[index-1].x-tiles[index-1].width)<1e-6));
      assert.ok(frames.every((frame,index)=>index===0||frame.x>frames[index-1].x+frames[index-1].width));
    }
  }
}
assert.equal(allTypes.size,18);
assert.ok(orders.size>30);
setBattle();
const powerPlan=buildFortressPlan('power',1,7,1);
const priorBattle={plan:powerPlan,world:'Desert',commandUnlocked:true};
resetMission('fortress',priorBattle,true);
const powerParts=fortressStructures();
const shieldedCommand=powerParts.find(part=>part.id==='command');
const shieldSource=powerParts.find(part=>part.id==='shield');
const plasma=powerParts.find(part=>part.type==='plasma_cannon');
const conventional=powerParts.find(part=>part.type==='twin_gun_turret');
assert.ok(fortressPartShielded(shieldedCommand));
assert.ok(!fortressPartShielded(shieldSource));
assert.ok(!fortressPartProtected(shieldedCommand));
const health=missionState.health[shieldedCommand.id];
assert.equal(damageFortress(units[0],0,0,part=>({amount:part===shieldedCommand?20:0,direct:true})),14);
assert.equal(missionState.health[shieldedCommand.id],health-14);
damageFortress(units[0],0,0,part=>({amount:part.id==='power'?500:0,direct:true}));
assert.ok(!fortressPartOperational(plasma));
assert.ok(!fortressPartShielded(shieldedCommand));
assert.equal(fortressShieldCollapse,mechVisualTime());
assert.ok(fortressPartOperational(conventional));
assert.equal(damageFortress(units[0],0,0,part=>({amount:part===shieldedCommand?20:0,direct:true})),20);
const save=JSON.parse(JSON.stringify(missionState));
assert.ok(validMissionCheckpoint({mode:'fortress',combatProfile:'development',biome:'Desert',mission:save,units}));
assert.ok(!validMissionCheckpoint({mode:'fortress',combatProfile:'development',biome:'Frozen',mission:save,units}));
resetMission('fortress',save);
missionState.health={...save.health};
assert.deepEqual(JSON.parse(JSON.stringify(missionState.modules)),save.modules);
assert.ok(!fortressPartOperational(fortressStructures().find(part=>part.type==='plasma_cannon')));
assert.equal(fortressHP('power'),0);
const plan=buildFortressPlan('manufacturing',0,42);
const repairs=fortressPlanParts(plan);
const bunker=repairs.find(part=>part.type==='armored_bunker');
const supply=createFortressModuleState(plan);
const maximum=part=>fortressModuleMaxHealth(part,plan,'standard');
const healthById=Object.fromEntries(repairs.map(part=>[part.id,maximum(part)]));
healthById[bunker.id]=1;
healthById.artillery=0;
for(let tick=0;tick<18;tick++)advanceFortressModules(plan,repairs,healthById,supply,maximum);
assert.equal(healthById[bunker.id],55);
assert.equal(healthById.artillery,0);
assert.equal(supply.nodes.repair_facility.reserves,0);
const airPlan=buildFortressPlan('airbase',2,13);
const airParts=fortressPlanParts(airPlan);
const airState=createFortressModuleState(airPlan);
const airHealth=Object.fromEntries(airParts.map(part=>[part.id,part.hp]));
airState.nodes.missile_launcher.ammo=0;
for(let tick=0;tick<18;tick++)advanceFortressModules(airPlan,airParts,airHealth,airState,part=>part.hp);
assert.equal(airState.nodes.missile_launcher.ammo,5);
assert.equal(airState.nodes.ammunition_depot.reserves,0);
assert.ok(validFortressModuleState(airPlan,airState));
airState.nodes.missile_launcher.ammo++;
airState.nodes.ammunition_depot.reserves=6;
assert.ok(!validFortressModuleState(airPlan,airState));
console.log('Modular fortress: all installation IDs, seeded templates, packing, finite supply, power and shield links, and checkpoint state passed.');
}`);

run(`{
const reachable=new Set();
const fired=new Set();
for(const archetype of Object.keys(fortressArchetypes)){
  for(let seed=0;seed<12;seed++){
    setBattle(0,'standard',seed);
    const plan=buildFortressPlan(archetype,seed%5,fortressSeed(archetype+seed));
    resetMission('fortress',null,true,1,plan,'Desert');
    terrain=fortressTerrain();
    units[1]=fortressTurnSlot();
    const command=fortressStructures().find(part=>part.id==='command');
    const solution=playerAim(units[0],command);
    assert.ok(solution?.direct,archetype+' Vanguard command access '+seed);
    for(const body of structureBodies()){
      const part=body.structure;
      for(const piece of body.pieces){
        const [x,y]=piece.reduce(([x,y],[px,py])=>[x+px/piece.length,y+py/piece.length],[body.x,body.y]);
        const hit=traceProjectile({x:x+.05,y,age:7},x,y,units[0],[body]);
        if(hit?.structure===part){reachable.add(part.type);break;}
      }
      if (!part.attack) continue;
      turn=1;
      busy=false;
      shots=[];
      missionState.nextGunId=part.id;
      const attack=chooseFortressAttack(units[1]);
      assert.equal(attack.part,part,part.name+' ready in rotation');
      const muzzle=fortressMuzzle(part,attack.angle);
      const initial=fortressLaunch(part,attack.angle,attack.power);
      assert.equal(initial.x,muzzle.x);
      assert.equal(initial.y,muzzle.y);
      if(part.rule.rig){
        const supplied=fortressTurretRegistration[part.type];
        const [min,max]=fortressFiringRange(part);
        for(const artState of ['operational','damaged']){
          missionState.health[part.id]=artState==='operational'?fortressMaxHealth(part):Math.floor(fortressMaxHealth(part)*.52);
          const frame=fortressFrame(part);
          for(const angle of [min,(min+max)/2,max,180]){
            part.rule.muzzles.forEach((_,member)=>{
              const registered=registeredTurretPose(part,artState,frame,angle,1.5)?.members[member];
              const barrel=registered??modularBarrelSpritePose(part,frame,angle,member,1.5);
              const {pin,tip}=registered??fortressBarrelArt[part.type].barrels[member];
              const muzzle=fortressMuzzle(part,angle,member,1.5);
              const [dx,dy]=[(tip[0]-pin[0])*barrel.scale,(tip[1]-pin[1])*barrel.scale];
              const c=Math.cos(barrel.rotation),s=Math.sin(barrel.rotation);
              assert.ok(Math.abs(barrel.x+dx*c-dy*s-muzzle.x)<1e-8,part.type+' source-pixel muzzle X');
              assert.ok(Math.abs(barrel.y+dx*s+dy*c-muzzle.y)<1e-8,part.type+' source-pixel muzzle Y');
            });
          }
          assert.ok(frame.width>0&&frame.height>0);
          if(supplied){
            const first=registeredTurretPose(part,artState,frame,min);
            const last=registeredTurretPose(part,artState,frame,max);
            assert.deepEqual(first.housing,last.housing,part.type+' stationary housing');
            const active=registeredTurretCollision(part,artState,frame,min,3);
            const disabled=registeredTurretCollision(part,artState,frame,min,0);
            assert.ok(active.pieces.length>disabled.pieces.length);
            assert.deepEqual(active.pieces.slice(0,disabled.pieces.length),disabled.pieces,
              part.type+' stationary housing collision');
            const moving=registeredTurretCollision(part,artState,frame,min,3,[1.5,1.5]);
            assert.deepEqual(moving.pieces.slice(0,disabled.pieces.length),disabled.pieces,
              part.type+' recoil leaves the housing collision stationary');
            assert.notDeepEqual(moving.pieces.slice(disabled.pieces.length),active.pieces.slice(disabled.pieces.length));
            if(part.rule.muzzles.length===2){
              const one=registeredTurretCollision(part,artState,frame,min,1);
              assert.ok(one.pieces.length<active.pieces.length,part.type+' disabled member loses its barrel collider');
            }
          }
        }
        missionState.health[part.id]=fortressMaxHealth(part);
      }
      assert.notEqual(traceProjectile({...initial,x:initial.x+initial.vx,y:initial.y+initial.vy,age:1},
        initial.x,initial.y,units[1],structureBodies())?.structure,part,part.name+' muzzle clearance');
      fortressAiming={part,target:attack.angle,power:attack.power};
      launchFortressAttack();
      assert.equal(shots.length,part.rule.muzzles.length);
      assert.equal(shots[0].x,muzzle.x);
      fired.add(part.type);
    }
  }
}
assert.equal(fired.size,7);
assert.equal(reachable.size,18);
const commandPlan=buildFortressPlan('airbase',2,3942);
resetMission('fortress',null,true,1,commandPlan,'Desert');
missionState.health.command=0;
missionState.health[fortressStructures().find(part=>part.rule.role==='ammo').id]=0;
startFortressVictory();
assert.ok(activeFortressVictoryBlasts.every(([,id])=>fortressStructures().some(part=>part.id===id)));
assert.equal(activeFortressVictoryBlasts.length,3);
console.log('Modular fortress ballistic checks: Vanguard command access across 72 layouts, swept hulls for all 18 installations, and all seven defense launches.');
}`);

if(process.argv.includes('--simulate-modular'))run(`{
const rows=[];
const settle=finish;
try{
  // Isolate the gun exchange from AI scheduling, reserves, aircraft and logistics.
  finish=()=>{};
  for(const archetype of Object.keys(fortressArchetypes)){
    for(const threat of [0,2,4]){
      for(const chassis of [0,5]){
        setBattle(chassis,'standard',291+threat*17+chassis);
        const plan=buildFortressPlan(archetype,threat,fortressSeed(archetype+threat+chassis));
        resetMission('fortress',null,true,threat===0?.34:1.01,plan,'Desert');
        terrain=fortressTerrain();
        const actor=units[0];
        units[1]=fortressTurnSlot();
        actor.hp=Math.round(actor.hp*(chassis===0?1:.68));
        let attacks=0,received=0,rounds=0;
        let offense=0;
        for(;rounds<32&&missionOutcome()==='active';rounds++){
          const target=fortressStructures().find(part=>part.id==='shield'&&fortressPartOperational(part))??
            fortressStructures().find(part=>part.id==='command');
          turn=0;busy=false;
          const aim=playerAim(actor,target);
          if(!aim)break;
          setAimAngle(actor,aim.angle);
          actor.power=aim.power;
          offense+=fire(0)===false?0:1;
          while(shots.length)shots=shots.filter(step);
          settleFortressAttack();
          if(missionOutcome()!=='active')break;
          turn=1;busy=false;combatRound=rounds+1;
          const before=actor.hp;
          takeFortressTurn(units[1]);
          while(fortressAiming)tickFortressAim();
          attacks+=shots.length;
          while(shots.length)shots=shots.filter(step);
          while(orbitalBeam)tickOrbital();
          settleFortressAttack();
          received+=Math.max(0,before-actor.hp);
          updateElectronicInterference(actor);
          effects=[]; particles=[]; damageLabels=[]; missionEvents.clear(); systemsFailures.clear(); clearCombatNotices();
          completeWindRound();windWarning=0;$('windWarning').hidden=true;
        }
        rows.push({archetype,threat,chassis,rounds,damageReceived:received,defenseProjectiles:attacks,
          playerAttacks:offense,outcome:missionOutcome()});
      }
    }
  }
}finally{finish=settle;}
const summary=rows.reduce((result,row)=>{
  const entry=result[row.archetype]??={victories:0,defeats:0,active:0,min:Infinity,max:0,received:0};
  entry[row.outcome==='victory'?'victories':row.outcome==='defeat'?'defeats':'active']++;
  entry.min=Math.min(entry.min,row.rounds);
  entry.max=Math.max(entry.max,row.rounds);
  entry.received+=row.damageReceived;
  return result;
},{});
console.log(JSON.stringify({summary,rows}));
}`);

run(`{
  for (const [archetype,threat,count] of [['command',0,4],['airbase',2,6],['power',4,7]]) {
    setBattle();
    const plan=buildFortressPlan(archetype,threat,3942,1);
    resetMission('fortress',null,true,1,plan,'Desert');
    terrain=fortressTerrain();
    assert.equal(fortressStructures().length,count);
    const foundation=modularFortressFoundation;
    const {start,end,artStart,artEnd}=foundation;
    assert.equal(ground(start),fortressFloor);
    assert.equal(ground(end),fortressFloor);
    for(const x of [start+.5,end-.5]){
      const hit=traceProjectile({x,y:fortressFloor+20,age:6},x,fortressDeck-40,units[0],structureBodies());
      assert.equal(hit.kind,'foundation');
      assert.ok(Math.abs(hit.y-fortressDeck)<.0001);
    }
    for(const x of [artStart-1,artEnd+1]){
      assert.equal(traceProjectile({x,y:fortressDeck+5,age:6},x,fortressDeck-40,units[0],structureBodies()),null);
    }
    const slopeX=start-(start-artStart)/10;
    const slopeHit=traceProjectile({x:slopeX,y:fortressFoundationBottom(),age:6},slopeX,fortressDeck-10,units[0],[]);
    assert.equal(slopeHit.kind,'foundation');
    for(const x of [start-1,end+1]){
      assert.equal(traceProjectile({x,y:fortressDeck+.1,age:6},x,fortressDeck-40,units[0],structureBodies()),null);
    }
    assert.ok(excavateTerrain(start,fortressFloor,85,4,3));
    assert.ok(ground(start)<=fortressFoundationBottom());
    assert.ok(ground(start-1)>fortressFloor);
    const saved=JSON.parse(JSON.stringify(missionState));
    resetMission('fortress',saved);
    assert.deepEqual(modularFortressFoundation,foundation);
  }
}`);
console.log('Small, medium and large modular foundations support all damage states, match swept deck contacts, and restore deterministically.');

run(`{
  const attempts=512;
  for (const [archetype,template] of Object.entries(fortressArchetypes)) {
    for (let threat=0;threat<fortressThreatLevels.length;threat++) {
      let shields=0;
      for(let trial=0;trial<attempts;trial++){
        const plan=buildFortressPlan(archetype,threat,fortressSeed('distribution:'+trial));
        if(!plan.types.includes('shield_generator'))continue;
        shields++;
        assert.ok(plan.links.some(([from,to])=>from==='shield_generator'&&to==='command_center'));
        assert.ok(plan.links.some(([from,to])=>from==='shield_generator'&&to!=='command_center'));
        assert.ok(!plan.links.some(([from,to])=>from==='shield_generator'&&to==='shield_generator'));
      }
      const expected=template.required.includes('shield_generator')?1:fortressShieldAvailability[threat];
      if(expected===1)assert.equal(shields,attempts);
      else assert.ok(Math.abs(shields/attempts-expected)<.055,archetype+' threat '+threat+' '+shields);
    }
  }

  for(const operation of ['campaign','arcade']){
    setBattle();
    mode=operation;
    const plan=buildFortressPlan('airbase',4,70);
    resetMission('fortress',null,true,1,plan,'Desert');
    terrain=fortressTerrain();
    units[1]=fortressTurnSlot();
    const parts=fortressStructures();
    const command=parts.find(part=>part.id==='command');
    const shield=parts.find(part=>part.id==='shield');
    const full=fortressHP('command');
    const record=()=>JSON.parse(JSON.stringify(missionState));
    const valid=saved=>validModularFortressCheckpoint({mode:operation,combatProfile:'development',biome:'Desert',mission:saved,units});
    const hit=(target,amount)=>damageFortress(units[0],target.x,fortressDeck,part=>({amount:part===target?amount:0,direct:true}));
    assert.equal(missionState.commandUnlocked,false);
    assert.ok(valid(record()));
    assert.ok(!valid({...record(),health:{...missionState.health,command:full-1}}));
    assert.ok(fortressPartShielded(command));
    assert.ok(!fortressPartShielded(shield));
    assert.equal(hit(command,100),0);
    assert.ok(shieldRipples.length>0);
    fortressOrbitalDamage(units[0],command.x);
    assert.equal(fortressHP('command'),full);
    settleFortressAttack();
    assert.equal(missionState.armorNoticeSeen,true);

    const supports=parts.filter(part=>part!==command);
    const targetDamage=Math.ceil(supports.reduce((total,part)=>total+fortressMaxHealth(part),0)*
      fortressCommandUnlockPercent/100);
    // Stage an in-flight salvo at the boundary, keeping the shield source alive.
    for(const support of supports)missionState.health[support.id]=fortressMaxHealth(support);
    let damage=targetDamage-1;
    for(const support of supports.filter(part=>part!==shield)){
      const removed=Math.min(fortressHP(support.id),damage);
      missionState.health[support.id]-=removed;
      damage-=removed;
    }
    assert.equal(damage,0);
    settleFortressAttack();
    assert.equal(missionState.commandUnlocked,false);
    damageFortress(units[0],shield.x,fortressDeck,part=>({
      amount:part===shield?1:part===command?100:0,direct:true
    }));
    assert.equal(fortressHP('command'),full,'threshold-crossing salvo cannot damage command');
    assert.equal(missionEvents.has(commandVulnerableEvent),false);
    settleFortressAttack();
    assert.equal(missionState.commandUnlocked,true);
    assert.ok(missionEvents.has(commandVulnerableEvent));
    for(const support of supports)missionState.health[support.id]=fortressMaxHealth(support);
    settleFortressAttack();
    assert.equal(missionState.commandUnlocked,true,'repair cannot re-lock the command center');
    assert.equal(hit(command,20),14);
    assert.ok(valid(record()));

    const deck=modularFortressFoundation;
    const dome=fortressDome(foundationBounds());
    assert.equal(dome.y,fortressDeck);
    assert.ok(Math.abs(dome.x-dome.rx-deck.artStart)<1e-8&&Math.abs(dome.x+dome.rx-deck.artEnd)<1e-8);
    const roof=shieldDomePoint(dome,Math.PI/2);
    const contact=fortressShieldContact(dome,roof[0],roof[1]-20,roof[0],roof[1]+20);
    assert.ok(contact&&Math.abs(contact.y-roof[1])<1);
    hit(shield,fortressHP('shield'));
    assert.equal(fortressShielded(),false);
    assert.equal(fortressShieldCollapse,mechVisualTime());
    assert.equal(hit(command,20),20);
    const saved=record();
    resetMission('fortress',saved);
    assert.equal(missionState.commandUnlocked,true);
    assert.ok(valid(saved));

    const v1=buildFortressPlan('communications',0,70,1);
    assert.ok(validFortressPlan(v1));
    assert.ok(!v1.types.includes('shield_generator'));
    resetMission('fortress',{plan:v1,world:'Desert',commandUnlocked:true});
    assert.ok(valid(record()));
    assert.equal(missionState.commandUnlocked,true);
  }
  setBattle();
  const power=buildFortressPlan('power',4,17);
  resetMission('fortress',null,true,1,power,'Desert');
  units[1]=fortressTurnSlot();
  const local=fortressStructures().find(part=>part.type==='shielded_emplacement');
  const barrier=missionState.modules.nodes[local.id];
  const capacity=barrier.barrier;
  damageFortress(units[0],0,0,part=>({amount:part.id==='shield'?5000:0,direct:true}));
  assert.ok(!fortressShielded());
  assert.ok(capacity>0);
  assert.equal(barrier.barrier,capacity);
  const armor=fortressHP(local.id);
  damageFortress(units[0],local.x,fortressDeck,part=>({amount:part===local?1:0,direct:true}));
  assert.equal(fortressHP(local.id),armor);
  assert.equal(barrier.barrier,capacity-1);
}`);
console.log('Versioned shield distribution, modular protection, shield independence, collapse and checkpoints passed in Campaign and Arcade.');


run(`{
  for (const operation of ['campaign','arcade']) {
    setBattle();
    mode=operation;
    round=operation==='arcade'?5:1;
    const plan=buildFortressPlan('power',0,17);
    resetMission('fortress',null,true,1,plan,'Desert');
    units[1]=fortressTurnSlot();
    terrain=fortressTerrain();
    const guns=fortressStructures().filter(part=>part.attack);
    assert.ok(guns.every(part=>fortressHP(part.id)>0));
    assert.ok(fortressShielded());
    assert.equal(missionState.commandUnlocked,false);
    turn=1;
    Math.random=()=>.5;
    const simulateCommandShot=key=>{
      const earlier=missionState.modules.tick;
      const surface=terrain.join(',');
      const hp=units[0].hp;
      takeFortressTurn(units[1]);
      const part=fortressCommandWeapons[key];
      if(fortressAiming)launchFortressAttack();
      assert.ok(shots.every(shot=>shot.defenseId===part.id));
      assert.equal(lastConsoleIdentity.label,'FORTRESS TURN');
      assert.deepEqual(shots.map(shot=>shot.launchDelay),key==='gun'?[0,6,12]:[0,14]);
      assert.equal(shots[0].w,key==='gun'?0:missileSwarm.category);
      const muzzle=fortressMuzzle(part,fortressWeaponPoses.get(part.id).angle);
      assert.deepEqual([shots[0].x,shots[0].y],[muzzle.x,muzzle.y]);
      assert.equal(missionState.modules.tick,earlier+1);
      assert.equal(missionState.modules.commandDefense.firedRound,combatRound);
      assert.equal(readyCommandDefense(),null);
      for(let i=0;i<360&&shots.length;i++)shots=shots.filter(step);
      assert.equal(shots.length,0);
      assert.ok(units[0].hp<hp,part.id+' inflicts swept projectile damage');
      if(key==='gun')assert.equal(terrain.join(','),surface,'light guns leave terrain intact');
      busy=false;
    };
    simulateCommandShot('gun');
    assert.ok(continueFortressInstallations(),'dedicated defenses follow the command burst on the same turn');
    if(fortressAiming)launchFortressAttack();
    assert.ok(shots.length>0&&shots.every(shot=>guns.some(part=>part.id===shot.defenseId)));
    assert.equal(continueFortressInstallations(),false);
    assert.equal(missionState.modules.tick,1);
    shots=[];busy=false;
    takeFortressTurn(units[1]);
    assert.equal(shots.length,0,'a repeated dispatch in the first round cannot launch again');
    assert.equal(missionState.modules.tick,1);

    if(operation==='arcade'){
      missionState.commandUnlocked=true;
      for(const gun of guns)missionState.health[gun.id]=0;
    }
    combatRound++;
    const beforeSalvo=units[0].hp;
    simulateCommandShot('missile');
    assert.ok(beforeSalvo-units[0].hp<=20,'low threat salvo shares the old single missile damage budget');
    assert.equal(missionState.modules.commandDefense.missiles,0);
    assert.equal(missionState.modules.commandDefense.missileReady,missionState.modules.tick+5);
    const saved=JSON.parse(JSON.stringify(missionState));
    assert.ok(validFortressModuleState(plan,saved.modules));
    resetMission('fortress',saved);
    missionState.health=saved.health;
    assert.deepEqual(missionState.modules.commandDefense,saved.modules.commandDefense);
    combatRound++;
    simulateCommandShot('gun');
    missionState.health.command=0;
    assert.equal(readyCommandDefense(),null);
    assert.equal(missionOutcome(),'victory');

    const legacy=JSON.parse(JSON.stringify(saved));
    delete legacy.modules.commandDefense;
    legacy.modules.lastStand={missiles:0,ready:{gun:3,missile:6},next:'gun',selected:'missile'};
    assert.ok(validFortressModuleState(plan,legacy.modules));
    resetMission('fortress',legacy);
    assert.equal(missionState.modules.commandDefense.missiles,0);
    assert.equal(missionState.modules.commandDefense.missileReady,6);
  }
}`);
console.log('Campaign and Arcade command defenses fire in round one while protected and shielded, share an installation turn, and preserve missile expenditure.');

run(`{
  for(const outcome of ['active','victory','defeat']){
    setBattle();
    const pilot=units[0];
    missionState.commandUnlocked=true;
    pilot.orbitalCharge=90;
    orbitalAttack={attacker:pilot,hit:0};
    const before=[...activeLogistics,...logisticsQueue].filter(notice=>notice.title==='ORBITAL STRIKE READY').length;
    chargeOrbital(pilot,{hp:0},true,25);
    assert.equal(pilot.orbitalCharge,100);
    assert.equal(orbitalReadinessPending.size,1,'charge does not announce during impact');
    assert.equal([...activeLogistics,...logisticsQueue].filter(notice=>notice.title==='ORBITAL STRIKE READY').length,before);
    if(outcome==='victory')missionState.health.command=0;
    if(outcome==='defeat')pilot.hp=0;
    finish();
    assert.equal(over,outcome!=='active');
    assert.equal(orbitalReadinessPending.size,0);
    const queued=[...activeLogistics,...logisticsQueue].some(notice=>notice.title==='ORBITAL STRIKE READY');
    assert.equal(queued,outcome==='active');
  }
}`);
console.log('Orbital charge announces after a non-final salvo and stays quiet on victory or defeat.');

run(`{
  const sizes=new Set();
  for(const operation of ['campaign','arcade']){
    for(const archetype of Object.keys(fortressArchetypes))for(let threat=0;threat<5;threat++){
      for(let seed=1;seed<=8;seed++){
        const plan=buildFortressPlan(archetype,threat,seed);
        if(!plan.types.includes('shield_generator'))continue;
        setBattle();
        mode=operation;
        resetMission('fortress',null,true,1,plan,'Desert');
        terrain=fortressTerrain();
        units[1]=fortressTurnSlot();
        const parts=fortressStructures(), deck=modularFortressFoundation;
        const generator=parts.find(part=>part.id==='shield');
        const dome=fortressDome(foundationBounds());
        sizes.add(parts.length);
        assert.ok(Math.abs(dome.x-dome.rx-deck.artStart)<1e-7);
        assert.ok(Math.abs(dome.x+dome.rx-deck.artEnd)<1e-7);
        for(const part of parts){
          assert.equal(fortressPartShielded(part),part!==generator);
          for(const frame of fortressShieldFrames(part)){
            for(const x of [frame.x,frame.x+frame.width/2,frame.x+frame.width]){
              assert.ok(x>dome.x-dome.rx&&x<dome.x+dome.rx,
                JSON.stringify({archetype,threat,seed,part:part.type,x,edges:[dome.x-dome.rx,dome.x+dome.rx]}));
              assert.ok(shieldRoofY(dome,x)<frame.y,part.type+' is under the rendered dome');
            }
          }
        }
        const contact=structureBodies().find(body=>body.structure===generator);
        const band=contact.pieces[0];
        const x=contact.x+(band[0][0]+band[1][0])/2;
        const y=contact.y+band[0][1];
        const predicted=traceProjectile({x,y:y+6,age:12},x,y-12,units[0],collisionBodies());
        assert.equal(predicted?.structure,generator,'generator is targetable through the full shield');
        const before=fortressHP('shield');
        assert.equal(fortressBallisticDamage(units[0],{x,y,slot:0},generator,before,0,0),before);
        assert.ok(!fortressShielded());
        assert.ok(fortressShieldCollapse!==null);
        assert.equal(fortressDome(foundationBounds()),dome,'collapse uses the same geometry');
        const saved=JSON.parse(JSON.stringify(missionState));
        assert.ok(validModularFortressCheckpoint({mode:operation,combatProfile:'development',
          biome:'Desert',mission:saved,units,combatRound}));
        resetMission('fortress',saved);
        missionState.health=saved.health;
        assert.ok(!fortressShielded(),'restoring the checkpoint cannot rebuild a destroyed generator');
        assert.deepEqual(fortressDome(foundationBounds()),dome);
      }
    }
  }
  assert.ok([5,6,7].every(size=>sizes.has(size)));
}`);
console.log('Full fortress shield cover fits all installed parts and weapon limits, preserves exposed generators, and restores Campaign and Arcade checkpoints.');

run(`
function activeSectorMission(){return campaign.sector.missions[0];}
function campaignRemainingThreat(){return {label:campaign.sector.label};}
{
  setBattle();
  const plan=buildFortressPlan('power',1,17);
  const setup=()=>resetMission('fortress',null,true,1,plan,'Desert');
  mode='campaign';
  campaign={sector:{missions:[{fortress:true}],label:'MODERATE'}};
  setup();
  const damage=()=>fortressAttackStats('command-gun')[1];
  const base=fortressCommandBalance(plan).damage*fortressCommandWeapons.gun.attack.damage;
  assert.equal(damage(),Math.round(base*2.4));
  assert.equal(siegeProfile.margin,20);
  const snapshot=JSON.parse(JSON.stringify(missionState));
  resetMission('fortress',snapshot);
  assert.equal(damage(),Math.round(base*2.4));
  for(const label of ['LOW','EXTREME','HIGH','SEVERE']){
    campaign.sector.label=label;
    setup();
    assert.equal(damage(),Math.round(base*({HIGH:2.6,SEVERE:1.25}[label]??1)));
    assert.equal(siegeProfile?.steps,({HIGH:4,SEVERE:3})[label]);
    assert.equal(siegeProfile?.margin,({HIGH:18,SEVERE:24})[label]);
  }
  mode='arcade';
  setup();
  assert.equal(siegeProfile,null);
  assert.equal(damage(),Math.round(base));
}
`);
console.log('Campaign siege profiles use the displayed threat, survive resume and clear on Arcade deployment.');
