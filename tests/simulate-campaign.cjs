'use strict';
const assert=require('node:assert/strict');
const {start,step,report}=require('../tools/simulate-campaign.cjs');
const json=x=>JSON.parse(JSON.stringify(x));
const state=start(42,'invasion',2);
assert.equal(state.run.progression.tutorial,'completed');
assert.equal(state.run.progression.owned.length,2);
step(state);
const replay=json(state);
function finish(s){
  while(s.status==='running')step(s);
  assert.ok(['victory','defeat','round cap','tick cap'].includes(s.status));
  const seen=new Set();
  for(const h of s.history){
    assert.ok(!seen.has(h.id),'Closed mission replayed');
    if(h.outcome==='victory'||['colony','infrastructure','hold','convoy','rescue','escort'].includes(h.kind))seen.add(h.id);
  }
  const result=report(s);
  assert.equal(result.earned-result.spent,s.run.progression.materials);
  if(s.status==='defeat')assert.equal(s.run.lostChassis.length,result.owned.length);
  assert.throws(()=>step(s),/ended/);
}
finish(state);
finish(replay);
assert.deepEqual(json(state.history),json(replay.history));
assert.deepEqual(json(report(state)),json(report(replay)));
assert.throws(()=>start(-1),/Invalid/);
console.log('Route, campaign settlement, reserve exhaustion, materials and checkpoint replay passed.',report(state));

assert.throws(()=>start(42,'gradual',2,'unknown'),/commander/);
const tactical=start(42,'invasion',5,'tactical');
step(tactical);
const resumed=json(tactical);
finish(tactical);
finish(resumed);
assert.deepEqual(json(tactical.history),json(resumed.history));
assert.equal(report(tactical).commander,'tactical');
assert.equal(report(state).commander,'baseline');
const decisions=tactical.history.map(h=>h.decisions);
assert.ok(decisions.some(d=>d.jumps));
assert.ok(decisions.some(d=>d.hovers));
assert.ok(decisions.some(d=>d.reserves.length));
assert.ok(decisions.some(d=>d.resupplied));
assert.ok(decisions.every(d=>d.resupplied<=d.requests&&d.requests<=1));
assert.ok(tactical.history.every(h=>h.actions===h.orbitalUses+
  Object.values(h.decisions.shotsByWeapon).reduce((a,b)=>a+b,0)));
console.log('Tactical movement, resupply, weapon counts, reserves and checkpoint replay passed.');

// Isolate close decisions without forcing particular campaign drops.
const vm=require('node:vm');
const factory=require('../tools/tactical-commander.cjs');
const pilot={x:0,hp:150,max:200,orbitalCharge:75};
const sandbox={
  campaign:{},units:[pilot],W:1200,combatHostile:(_,unit)=>unit.hostile,
  campaignRecoveryCost:()=>8,campaignRecoveryInvestment:(_,t)=>t,
  campaignChassisCarry:(_,t)=>({hp:t===2?1:200,equipment:{shield:1,armour:1,systems:1},ammo:[999,2]}),
  chassisMaxHealth:()=>200,tacticalJumpProfile:()=>null,
  emergencyResupplyEligible:()=>false,equipmentUsable:(_,id)=>id==='orbital',
  activateEquipment:(unit,id)=>{assert.equal(id,'orbital');unit.orbitalCharge+=25;return true;},
  arsenal:({t})=>[['Rail Mortar',40,48],t===1?['Area',55,95]:['Heavy',120,40]],
  gun:(u,i)=>sandbox.arsenal(u)[i],weaponProjectileCount:()=>1,weaponAvailable:()=>true,mechBaseY:()=>0
};
const make=vm.runInNewContext('('+factory.toString()+')',sandbox);
const guard=make({group:'protection'}),siege=make({group:'fortress'});
assert.equal(guard.choose([0,1]),1);
assert.equal(siege.choose([1,0]),0);
assert.equal(siege.choose([2,1]),1);
assert.equal(guard.repair([1,5]),5);
assert.ok(guard.service(pilot));
assert.equal(pilot.orbitalCharge,100);
const far={x:400,y:0,unit:{hp:130,hostile:true}};
const close={x:950,y:0,unit:{hp:130,hostile:true}};
const asset={x:970,y:0,unit:{objectiveAsset:'protected'}};
const plan=guard.plan(pilot,[far,close],[far,close,asset]);
assert.equal(plan.target,close);
assert.equal(plan.orbital,false);
assert.ok(guard.penalty(asset,close)>guard.penalty(close,close));
console.log('Mission fit, damaged hulls, recovery, orbital cells and protected targets passed.');

const truck={x:700,y:0,unit:{vehicleId:'test',hp:10,hostile:true}};
assert.equal(guard.plan(pilot,[truck,far],[truck,far]).target,far);
truck.unit.objectiveAsset='convoy';
assert.equal(guard.plan(pilot,[truck,far],[truck,far]).target,truck);
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {summarize}=require('../tools/campaign-report.cjs');
async function verifyReport(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'campaign-report-'));
  try{
    const file=path.join(dir,'sample.rows');
    const row={...report(tactical),history:tactical.history};
    const legacy={...row,commander:undefined,history:row.history.map(({decisions,...h})=>h)};
    fs.writeFileSync(file,[row,legacy].map(r=>JSON.stringify(r)).join('\n'));
    const grouped=await summarize([file]);
    assert.equal(grouped['invasion / 5'].trials,1);
    assert.equal(grouped['tactical / invasion / 5'].resupplied,1);
    await assert.rejects(summarize([file,file]),/Duplicate route/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
verifyReport().catch(error=>{console.error(error);process.exitCode=1;});
