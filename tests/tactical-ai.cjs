'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = vm.createContext({assert, URLSearchParams, location:{search:''}});
const run = source => vm.runInContext(source,context);
for(const file of ['config','collision','terrain','combat','atmosphere','rendering','ai']){
  run(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'));
}
run(`
const W=1100,H=510;
let terrain=Array(W).fill(400), wind=.013, gravity=biomeGravity('Volcanic'), mode='local', round=1, biome='Volcanic';
let units=[],turn=0,shots=[],paused=false,busy=false,over=false,notice='';
const $=()=>({value:'Hard'});
function sync(){}
function playWeaponSound(){}
function playOrbitalSound(){}
const makeMech=(x,t=0)=>({x,t,hp:100,max:100,credits:0,power:60,angle:x<400?45:135,ammo:[999,2,2,1]});
mode='campaign';
assert.equal(aiDifficulty(),aiProfiles.Easy);
round=3;assert.equal(aiDifficulty(),aiProfiles.Medium);
round=7;assert.equal(aiDifficulty(),aiProfiles.Hard);
assert.ok(aiProfiles.Easy.error>aiProfiles.Medium.error&&aiProfiles.Medium.error>aiProfiles.Hard.error);
mode='local';
const actor=makeMech(100), near=makeMech(130), far=makeMech(600), grouped=makeMech(633);
units=[actor,near,far,grouped];
actor.orbitalCharge=100;
assert.equal(chooseOrbitalTarget(actor,[near]),null);
const site=chooseOrbitalTarget(actor,[near,far,grouped]);
assert.ok(site>550&&site<675);
assert.equal(orbitalDamageAt(actor, site),0);
assert.ok(orbitalDamageAt(far,site)>0&&orbitalDamageAt(grouped,site)>0);
actor.failedSystems=['comms'];
assert.equal(chooseOrbitalTarget(actor,[near,far,grouped]),null);
actor.failedSystems=['targeting','power','port'];
actor.orbitalCharge=0;
units=[actor,far];
Math.random=()=>.5;
takeAITurn(actor);
assert.ok(shots.length>0&&shots[0].slot===0&&actor.power<=75);
assert.equal(actor.ammo[1],2);
resetOrbital();busy=false;shots=[];
actor.failedSystems=['power','port','comms'];
actor.ammo=[999,2,0,1];
takeAITurn(actor);
assert.ok(shots.length>0&&shots[0].slot===0&&actor.power<=75);
assert.equal(actor.ammo[3],1);
resetOrbital();busy=false;shots=[];
actor.ai=true;
reducedWindMotion={matches:false};
takeAITurn(actor,true);
assert.ok(enemyAim);
assert.equal(shots.length,0);
const committed=launch(actor,actor.angle,actor.power,enemyAim.slot,actor.facing);
paused=true;tickEnemyAim();
assert.equal(enemyAim.age,0);
paused=false;
for(let i=1;i<enemyAimTicks;i++)tickEnemyAim();
assert.equal(shots.length,0);
tickEnemyAim();
assert.equal(shots.length,1);
assert.equal(enemyAim,null);
assert.deepEqual([shots[0].x,shots[0].y,shots[0].vx,shots[0].vy],[committed.x,committed.y,committed.vx,committed.vy]);
tickEnemyAim();
assert.equal(shots.length,1);
resetOrbital();busy=false;shots=[];
reducedWindMotion={matches:true};
takeAITurn(actor,true);
assert.equal(enemyAim,null);
assert.equal(shots.length,1);
assert.equal(wind,.013);
assert.equal(gravity,biomeGravity('Volcanic'));
`);
console.log('Difficulty progression, unsafe orbital rejection, grouped orbital targeting, and AI restrictions, paused visual aim, exact muzzle launch and reduced motion passed.');

run(`
let campaign = {startingDifficulty:'Medium', openingBalance:true};
mode='campaign';
actor.ai=true;
assert.deepEqual([1,2,3,4,7].map(battle => {
  round=battle;
  return campaignEnemyDamage(actor,100);
}),[80,87,93,100,100]);
round=1;
assert.equal(campaignEnemyDamage(far,100),100);
delete campaign.openingBalance;
assert.equal(campaignEnemyDamage(actor,100),100);
campaign.openingBalance=true;
mode='arcade';
assert.equal(campaignEnemyDamage(actor,100),100);
mode='campaign';
resetOrbital();busy=false;shots=[];
reducedWindMotion={matches:false};
takeAITurn(actor,true);
assert.equal(enemyAim.duration,14);
for(let tick=1;tick<14;tick++) tickEnemyAim();
assert.equal(shots.length,0);
tickEnemyAim();
assert.ok(shots.length);
`);
console.log('Campaign opening damage ramp, legacy and Arcade isolation, and slower aim timing passed.');
