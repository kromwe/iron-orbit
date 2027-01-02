'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const runtime=vm.createContext({assert,URLSearchParams,location:{search:''}});
for(const name of ['config','combat','collision','stalker','jackal'])
  vm.runInContext(readFileSync(join(__dirname,'../js',name+'.js'),'utf8'),runtime);

vm.runInContext(`
const W=1100,terrain=Array(W).fill(420);
const notices=[],popups=[];
const queueTacticalInfo=(heading,line,...options)=>popups.push([heading,line,options[4]]);
const combatComputer={tactical:(key,line)=>notices.push([key,line])};
const $=()=>({value:0});
const sync=()=>{};
const focusCombatSurface=()=>{};
const windMotionReduced=()=>true;
let mode,units,combatRound,turn=0,inMatch=true,busy=false,paused=false,over=false,windWarning=0;
let reserveDeployment=null,missionState=null;
const fortressMechScale=.92;
const structureBodies=()=>[];

let groundArrivalInProgress=false;
const groundDeploymentPending=()=>groundArrivalInProgress;
const pilot=(t=0,ai=false)=>({t,ai,x:180,hp:300,max:300,power:80,angle:45});
const ready=()=>announceVanguardJumpReady(units[0]);

for(const operation of ['campaign','arcade']){
  mode=operation;combatRound=1;units=[pilot(),pilot(0,true)];
  const firstNotice=notices.length;
  assert.equal(vanguardJumpAvailable(units[0]),true);
  assert.equal(ready(),false,'initial charge is silent');
  assert.ok(startVanguardJump(units[0]));
  tickVanguardJump();
  assert.equal(ready(),false);
  combatRound=2;
  assert.ok(startVanguardLanding(units[0]));
  tickVanguardJump();
  assert.equal(ready(),false);
  combatRound=3;
  assert.equal(ready(),false);
  const saved=JSON.parse(JSON.stringify(units[0]));
  assert.ok(validVanguardJump(saved,0,operation,combatRound));
  units[0]=saved;
  restoreComponentState(saved);
  assert.equal(ready(),false,'loading a cooling-down jump does not announce it');
  combatRound=4;
  paused=true;
  assert.equal(ready(),false);
  paused=false;turn=1;
  assert.equal(ready(),false);
  turn=0;
  windWarning=1;
  assert.equal(ready(),false,'wait until the card can flash');
  windWarning=0;
  assert.equal(ready(),true);
  assert.equal(ready(),false);
  assert.deepEqual(notices.slice(firstNotice),[['vanguard-jump-ready-4','Jump jets ready.']]);
  assert.equal(vanguardJumpAvailable(units[0]),true);
  const charged=JSON.parse(JSON.stringify(units[0]));
  units[0]=charged;
  restoreComponentState(charged);
  assert.equal(ready(),false,'loading a charged jump does not replay the callout');
  paused=true;assert.equal(ready(),false);
  paused=false;combatRound=5;assert.equal(ready(),false);
  assert.ok(startVanguardJump(units[0]));
  tickVanguardJump();
  combatRound=6;assert.ok(startVanguardLanding(units[0]));tickVanguardJump();
  combatRound=8;
  assert.equal(ready(),true,'a later recharge gets its own callout');
  assert.equal(ready(),false);
}


for(const operation of ['campaign','arcade']){
  mode=operation;combatRound=4;turn=0;
  units=[pilot(),{...pilot(4,true),enemyUnitId:'stalker'},{...pilot(3,true),enemyUnitId:'jackal'}];
  const before=notices.length, beforePopups=popups.length;
  for(const unit of units){
    unit.hp=70;
    const hit=mechBaseY(unit)-55;
    damageMobility(unit,270,hit);
    damageMobility(unit,270,hit);
    assert.equal(unit.jetDamage,2);
    assert.equal(jetMultiplier(unit),0);
  }
  assert.deepEqual(notices.slice(before),[['mobility-jetDamage-2-0','Jump jets offline.']]);
  assert.deepEqual(popups.slice(beforePopups),[
    ['SYSTEMS INTELLIGENCE','Jump jets offline.','info'],
    ['ENEMY SYSTEMS INTELLIGENCE','Jump jets offline.','enemy'],
    ['ENEMY SYSTEMS INTELLIGENCE','Jump jets offline.','enemy']
  ]);
}

mode='campaign';combatRound=5;
for(const unit of [pilot(2),pilot(0,true),{...pilot(),jetDamage:2},{...pilot(),hp:0}]){
  unit.vanguardJump={height:80,airborne:false,readyRound:4,announceReady:true};
  units=[unit];
  assert.equal(ready(),false);
}
units=[pilot()];
units[0].vanguardJump={height:80,airborne:false,readyRound:4,announceReady:true};
mode='local';assert.equal(ready(),false);
mode='campaign';
delete units[0].vanguardJump.announceReady;
restoreComponentState(units[0]);
assert.equal(ready(),false,'an already charged older save is silent on load');
units[0].vanguardJump={height:80,airborne:false,readyRound:6};
restoreComponentState(units[0]);
assert.equal(ready(),false);
combatRound=6;assert.equal(ready(),true,'an older save still cooling down announces when ready');
for(const [seat,range,rounds] of [[0,.40,2],[4,.55,2],[1,.25,3]]){
  mode='campaign';combatRound=5;terrain.fill(420);
  const unit=pilot(seat),hostile={...pilot(0,true),x:450};
  unit.x=350;units=[unit,hostile];
  const profile=tacticalJumpProfile(unit);
  assert.deepEqual([profile.range,profile.recharge],[range,rounds]);
  const initialChoices=tacticalJumpChoices(unit);
  assert.ok(initialChoices.length>50);
  assert.ok(initialChoices.every(c=>Math.abs(c.x-unit.x)<=W*range));
  assert.ok(initialChoices.some(c=>c.x===unit.x-1));
  assert.equal(initialChoices.filter(choice=>choice.hover).length,1);
  assert.ok(initialChoices.some(choice=>choice.x<unit.x));
  assert.ok(initialChoices.some(choice=>choice.x>hostile.x+50),'Can fly over a hostile where clearance permits');
  assert.equal(tacticalJumpLanding(unit,hostile.x),null);
  const x=initialChoices.find(choice=>choice.path&&choice.x>hostile.x+50).x;
  const valid=tacticalJumpLanding(unit,x);
  assert.ok(valid);
  for(let column=x-8;column<=x+8;column++)terrain[column]-=42;
  assert.equal(tacticalJumpLanding(unit,x),null,'A narrow terrain spike invalidates the landing');
  terrain.fill(420);
  for(let column=x-32;column<=x;column++)terrain[column]+=55;
  assert.equal(tacticalJumpLanding(unit,x),null,'A crater edge cannot support both feet');
  terrain.fill(420);
  assert.ok(startVanguardJump(unit,tacticalJumpLanding(unit,x)));
  tickVanguardJump();
  assert.equal(unit.x,x);
  assert.equal(vanguardAltitude(unit),0);
  assert.equal(mechBaseY(unit),groundedMechSupport(unit));
  assert.equal(vanguardJumpRemaining(unit),rounds+1);
  assert.equal(validVanguardJump(unit,0,mode,combatRound,combatRound),true);
  assert.equal(startVanguardJump(unit),false);
  combatRound+=rounds+1;
  assert.equal(vanguardJumpReady(unit),true);
  unit.jetDamage=2;
  assert.equal(vanguardJumpReady(unit),false);
}

const unit=pilot();
unit.x=300;
units=[unit];
combatRound=5;
const foundationBounds=()=>({x:470,y:390,width:132,height:30});
missionState={};
assert.equal(tacticalJumpLanding(unit,525),null,'A fortress deck is not a landing site');
assert.ok(tacticalJumpLanding(unit,685),'A clear landing beyond the deck is legal');
missionState=null;
for(const factionStatus of ['friendly','neutral','hostile']){
  const box={left:439,right:484,top:370,bottom:420,factionStatus};
  assert.equal(tacticalJumpLanding(unit,458,[box]),null,'An occupied landing is blocked regardless of allegiance');
}
assert.equal(tacticalJumpLanding(unit,685,[{left:437,right:560,top:180,bottom:420}]),null,
  'A tall obstacle occupying the flight path cannot be crossed');
groundArrivalInProgress=true;
assert.equal(vanguardJumpAvailable(unit),false,'Cannot jump while vehicles deploy');
groundArrivalInProgress=false;
assert.equal(vanguardJumpAvailable(unit),true);

`,runtime);
console.log('Player jump readiness and offline callouts, silent enemy damage, visual alerts and manual checkpoints passed.');
