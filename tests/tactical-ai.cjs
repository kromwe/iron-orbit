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
const mech=(x,t=0)=>({x,t,hp:100,max:100,credits:0,power:60,angle:x<400?45:135,ammo:[999,2,2,1]});
mode='campaign';
assert.equal(aiDifficulty(),aiProfiles.Easy);
round=3;assert.equal(aiDifficulty(),aiProfiles.Medium);
round=7;assert.equal(aiDifficulty(),aiProfiles.Hard);
assert.ok(aiProfiles.Easy.error>aiProfiles.Medium.error&&aiProfiles.Medium.error>aiProfiles.Hard.error);
mode='local';
const actor=mech(100), near=mech(130), far=mech(600), grouped=mech(633);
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
assert.equal(wind,.013);
assert.equal(gravity,biomeGravity('Volcanic'));
`);
console.log('Difficulty progression, unsafe orbital rejection, grouped orbital targeting, and AI component and ammunition restrictions passed.');
