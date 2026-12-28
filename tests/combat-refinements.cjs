'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=name=>fs.readFileSync(require('node:path').join(__dirname,'../js',name+'.js'),'utf8');
const game=read('game'),air=read('aircraft');
const code=game.slice(game.indexOf('function randomEnemyChassis'),game.indexOf('function start('));
const ctx=vm.createContext({assert,location:{search:""},URLSearchParams,rnd:(a,b)=>a+(b-a)*.75});
for(const file of ["config","force-registry"])vm.runInContext(read(file),ctx);
vm.runInContext(code+`
 Math.random=()=>.75;
 assert.equal(randomEnemyChassis('campaign'),2);
 assert.equal(randomEnemyChassis('arcade'),2);
 assert.equal(randomEnemyChassis('local'),4);
 for(const operation of ['campaign','arcade'])for(const definition of phase3Forces.factions){
   if(definition.commanded)continue;
   for(let stage=1;stage<=12;stage++){
     const seat=randomEnemyChassis(operation,stage,definition.id);
     assert.ok(npcCanDeployChassis(definition.id,npcCombatChassis[seat]));
   }
 }
`,ctx);
const bankTiming=air.match(/^const aircraftBankTicks=\d+;/m)[0];
vm.runInContext(bankTiming+air.slice(air.indexOf('function startAircraftAttack'))+`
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
`,vm.createContext({assert}));
console.log('Dedicated enemy pick and delayed Viper firing passed.');
