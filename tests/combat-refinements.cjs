'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=name=>fs.readFileSync(require('node:path').join(__dirname,'../js',name+'.js'),'utf8');
const game=read('game'),air=read('aircraft');
const code=game.slice(game.indexOf('function randomEnemyChassis'),game.indexOf('function start('));
const ctx=vm.createContext({assert,rnd:(a,b)=>a+(b-a)*.75});
vm.runInContext(code+`
 assert.equal(randomEnemyChassis('campaign'),3);
 assert.equal(randomEnemyChassis('arcade'),3);
 assert.equal(randomEnemyChassis('local'),4);
`,ctx);
vm.runInContext(air.slice(air.indexOf('function startAircraftAttack'))+`
 let paused=false, shots=0, notice='';
 const phase3Forces={enemyUnit:()=>({name:'Viper'})};
 const combatAircraft={viper:{profile:'gun'}},weaponProfiles={gun:{}};
 const windMotionReduced=()=>false, playWeaponSound=()=>shots++;
 const unit={aircraftId:'viper',facing:-1};
 let aircraftAction={unit,phase:'turn',tick:0,projectile:{facing:1}};
 for(let i=0;i<23;i++)tickAircraftAction();
 assert.equal(unit.facing,-1);
 assert.equal(shots,0);
 tickAircraftAction();
 assert.equal(unit.facing,1);
 assert.equal(shots,1);
 assert.equal(aircraftAction.phase,'attack');
`,ctx);
console.log('Dedicated enemy pick and delayed Viper firing passed.');
