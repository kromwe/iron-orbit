'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
const run=source=>vm.runInContext(source,context);
for(const script of ['config','force-registry','collision','combat','storage','stalker','jackal'])
  run(readFileSync(join(__dirname,'../js',script+'.js'),'utf8'));
for(const layer of ['body','near','far','arm','wreck','bodyDamage1','bodyDamage2','bodyDamage3','armDamage','nearDamage']){
  const bytes=readFileSync(join(__dirname,'../assets/images/jackal',layer+'.png'));
  assert.equal(bytes.subarray(1,4).toString(),'PNG');
  assert.ok(bytes[25]===6||bytes.includes('tRNS'),layer+' keeps transparency');
}
run(`
const W=1100,H=510,terrain=Array(W).fill(410);
let paused=false,busy=false,over=false,combatRound=3,turn=1,mode='jackal-test',round=1;
let biome='Highlands',wind=0,gravity=biomeGravity(biome),mechVisualTick=0;
let damageLabels=[],attacks=0;
const isEmergencyResupplyBattle=()=>true, sync=()=>{}, windMotionReduced=()=>false;
function takeAITurn(unit,animate,afterMovement){
  assert.equal(unit,units[1]);assert.ok(animate&&afterMovement);attacks++;
}
const max=chassisMaxHealth(3,'development');
const player={t:3,x:65,hp:max,max,angle:35,power:45,ai:false,credits:100,ammo:[999,2,2,1,2]};
const enemy={...player,x:800,angle:147,ai:true,enemyUnitId:'jackal'};
const units=[player,enemy];
assert.equal(isJackal(player),false);
assert.deepEqual(arsenal(enemy),arsenal(player));
assert.equal(phase3Forces.enemyUnit('jackal').weightClass,'light');

let rolls=[.2,.9,.2,.4];
assert.ok(beginJackalTurn(enemy,()=>rolls.shift()));
assert.equal(jackalMotion.jump.to,448);
assert.equal(jackalMotion.jump.hover,true);
paused=true;tickJackalMotion();assert.equal(enemy.x,800);
paused=false;
while(jackalMotion)tickJackalMotion();
assert.equal(attacks,1);
assert.equal(enemy.jackalAltitude,jackalHoverHeight);
assert.equal(enemy.jackalNextJump,7);
const body=collisionBodies().find(entry=>entry.unit===enemy);
const y=body.y-78;
assert.equal(traceProjectile({x:enemy.x,y,age:9},enemy.x-150,y,player,collisionBodies()).unit,enemy);
for(const facing of [-1,1]){
  const angle=facing===1?35:145;
  const near=jackalMuzzle(enemy,angle,facing,0);
  const far=jackalMuzzle(enemy,angle,facing,1);
  assert.notDeepEqual(near,far);
  const actual=launch(enemy,angle,55,0,facing,1);
  assert.deepEqual([actual.x,actual.y],[far.x,far.y]);
}
const save={mode,round,terrain,units,turn,biome,over,combatProfile:'development'};
assert.ok(validCheckpoint(JSON.parse(JSON.stringify(save))));
turn=0;
assert.equal(beginJackalTurn(enemy,()=>0),false);
enemy.facing=1;enemy.hp=3;
applyComponentDamage(enemy,max,enemy.x-28,jackalBase(enemy)-67,true);
assert.ok(enemy.jackalArms?.[0]);
const anchor=enemy.jackalArms[0].x;
applyMechHitPoints(enemy,enemy.hp);
resolveBattleSalvage(player,()=>.99);
assert.equal(scavengerQueue.length,0);
assert.ok(jackalCrashesPending());
assert.ok(validCheckpoint(JSON.parse(JSON.stringify(save))));
for(let i=0;i<Math.ceil(Math.sqrt(jackalHoverHeight/.045))+1&&jackalCrashesPending();i++)tickJackalWrecks();
assert.ok(!jackalCrashesPending());
assert.equal(enemy.jackalArms[0].x,anchor);
assert.ok(scavengerQueue[0].route.some(stop=>stop.wreck===1));

resetDamageLabels();
const fresh=hit=>({x:430,y:280,hit,life:100,color:'#ffad82'});
for(const hit of [30,15,8,4])showDamageLabel(player,fresh(hit),true);
showDamageLabel('fortress-command',fresh(18));
showDamageLabel('fortress-command',fresh(13));
assert.deepEqual(damageLabels.map(label=>label.hit),[30,18]);
assert.equal(impactLabelDelay(player),40);
assert.equal(impactLabelDelay(player),0);
const seen=new Map(), other=new Map();
for(let tick=0;tick<340;tick++){
  for(const label of damageLabels){
    const list=label.hit===18||label.hit===13?other:seen;
    if(!list.has(label.hit))list.set(label.hit,{x:label.x,y:label.y,life:label.life});
  }
  const group=damageLabels.filter(label=>![18,13].includes(label.hit));
  for(let i=1;i<group.length;i++)assert.ok(group[i].y-group[i-1].y>=damageLabelGap-.001);
  tickDamageLabels();
}
assert.deepEqual([...seen.keys()],[30,15,8,4]);
assert.deepEqual([...other.keys()],[18,13]);
assert.ok([...seen.values()].every(label=>label.x===430&&label.y===280&&label.life===100));
showDamageLabel(enemy,fresh(14));showDamageLabel(enemy,fresh(21));
resetDamageLabels();
tickDamageLabels();
assert.equal(damageLabels.length,0);
console.log('Jackal artwork, twin mounts, live movement, fall and salvage, checkpoint identity, and isolated floating damage queues passed.');
`);
