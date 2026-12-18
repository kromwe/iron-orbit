'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const runtime=vm.createContext({assert,URLSearchParams,location:{search:''}});
for(const name of ['config','combat','collision'])
  vm.runInContext(readFileSync(join(__dirname,'../js',name+'.js'),'utf8'),runtime);

vm.runInContext(`
const W=1100,terrain=Array(W).fill(420);
const notices=[];
const combatComputer={tactical:(key,line)=>notices.push([key,line])};
const $=()=>({value:0});
const sync=()=>{};
const focusCombatSurface=()=>{};
const windMotionReduced=()=>true;
let mode,units,combatRound,turn=0,inMatch=true,busy=false,paused=false,over=false,windWarning=0;
let reserveDeployment=null;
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

mode='campaign';combatRound=5;
for(const unit of [pilot(1),pilot(0,true),{...pilot(),jetDamage:2},{...pilot(),hp:0}]){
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
`,runtime);
console.log('Vanguard readiness, one-shot callouts, action locks and manual checkpoint compatibility passed.');
