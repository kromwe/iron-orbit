'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {join}=require('node:path');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
const read=name=>fs.readFileSync(join(__dirname,'../js',name+'.js'),'utf8');
for(const name of ['config','combat','collision','fortress-visuals','missions','storage'])
  vm.runInContext(read(name),context);
const game=read('game');
vm.runInContext(game.slice(game.indexOf('function randomEnemyChassis'),game.indexOf('function start(advance')),context);
vm.runInContext(`
let hazardVisualTick=1, randomFraction=0, turn=0, over=false;
Math.random=()=>randomFraction;
const player={t:0,x:90,hp:100,max:100,ammo:[0,1,1,1,1],equipment:{shield:1}};
const enemy={t:2,x:400,hp:0,max:100,ai:true};
const units=[player,enemy];
const spoken=[], invalidations=[];
const combatComputer={shield:(line,offline)=>spoken.push([line,offline===true]),
  tactical:(id,line)=>spoken.push([id,line]),discard:key=>invalidations.push(key)};
assert.equal(activateEquipment(enemy,'shield'),false);
assert.equal(activateEquipment(player,'shield'),true);
assert.equal(player.equipment.shield,0);
assert.equal(activateEquipment(player,'shield'),false);
const shots=[0,25,50,75];
for(const [step,damage] of shots.entries()){
  assert.equal(shieldAdjustedDamage(player,100,92,210),damage);
  assert.equal(shieldAdjustedDamage(player,100,98,205),damage,'entire salvo has the same shielding');
  assert.equal(player.energyShield.step,step);
  advanceEnergyShield(player,false);
}
assert.equal(shieldAdjustedDamage(player,100,90,210),100);
advanceEnergyShield(player,true);
assert.equal(spoken.filter(([line])=>line==='Shield offline.').length,1);
assert.deepEqual(spoken.slice(1,4).map(([line])=>line),[
  'Shield strength at seventy-five percent.','Shield strength at fifty percent.','Shield strength at twenty-five percent.'
]);
player.equipment.shield=1;
assert.ok(activateEquipment(player,'shield'));
advanceEnergyShield(player,false);
advanceEnergyShield(player,true);
assert.equal(shieldAbsorption(player),.75);
advanceEnergyShield(player,false);
advanceEnergyShield(player,true);
assert.equal(shieldAbsorption(player),.50);
advanceEnergyShield(player,false);
advanceEnergyShield(player,true);
assert.equal(shieldAbsorption(player),.25);
advanceEnergyShield(player,false);
assert.equal(shieldAbsorption(player),0);
assert.equal(spoken.filter(([line])=>line==='Shield strength at fifty percent.').length,2);
assert.equal(shieldAdjustedDamage(enemy,40,400,200),40);

for(let round=0;round<=4;round++){
  const pool=new Set();
  for(let sample=0;sample<120;sample++){
    randomFraction=sample/120;
    pool.add(randomEnemyChassis(round));
  }
  assert.deepEqual([...pool],round>=1&&round<=3?[0,1,3,4]:[0,1,2,3,4,5]);
}
resetMission('fortress');
for (const id of ['shield','power','radar','turretA','turretB','artillery']) {
  missionState.health[id]=0;
  recordFortressDestruction([id],id==='shield');
}
for(const phrase of ['Enemy shields offline.','Enemy firepower reduced.','Enemy targeting accuracy reduced.',
  'Enemy firepower weakened.','Enemy weapons offline.'])
  assert.ok(spoken.some(([,line])=>line===phrase),phrase);
assert.ok(invalidations.includes('tactical:fortress-gun-'));
`,context);
console.log('Equipment consumption, player-only shielding, stable salvo absorption, expiration, Arcade pools and fortress destruction calls passed.');

// Verify the actual cinematic selector without initializing the combat UI.
const ui=read('ui');
const cinematicContext=vm.createContext({assert});
vm.runInContext(ui.slice(ui.indexOf('function cinematicDefeatedMechs'),ui.indexOf('function finish(')),cinematicContext);
vm.runInContext(`
  const player={hp:100}, oldWreck={hp:0,ai:true}, first={hp:0,ai:true}, last={hp:0,ai:true};
  const units=[player,oldWreck,last,first];
  const defeatedThisAttack=new Set([first,last]);
  let mode='campaign', boss=false;
  const isEmergencyResupplyBattle=()=>boss;
  assert.deepEqual(cinematicDefeatedMechs([player]),[last]);
  mode='arcade';
  assert.deepEqual(cinematicDefeatedMechs([player]),[last]);
  boss=true;
  assert.deepEqual(cinematicDefeatedMechs([player]),[oldWreck,last,first]);
  boss=false; player.hp=0;
  assert.deepEqual(cinematicDefeatedMechs([]),[player]);
`,cinematicContext);
console.log('Final enemy cinematic selection and unchanged boss/defeat behavior passed.');
