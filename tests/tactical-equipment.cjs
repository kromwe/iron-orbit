'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {join}=require('node:path');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
const read=name=>fs.readFileSync(join(__dirname,'../js',name+'.js'),'utf8');
for(const name of ['config','voice-clips','force-registry','ground-vehicles','aircraft','combat','collision','fortress-visuals','missions','storage'])
  vm.runInContext(read(name),context);
const game=read('game');
vm.runInContext(game.slice(game.indexOf('function randomEnemyChassis'),game.indexOf('function start(advance')),context);
vm.runInContext(`
let hazardVisualTick=1, randomFraction=0, turn=0, over=false;
const W=500, terrain=Array(W).fill(260);
Math.random=()=>randomFraction;
const player={t:0,x:90,hp:100,max:100,ammo:[0,1,1,1,1],equipment:{shield:1}};
const enemy={t:2,x:400,hp:0,max:100,ai:true};
const units=[player,enemy];
const spoken=[], invalidations=[], cues=[];
const playEnergyShieldCue=cue=>cues.push(cue);
const combatComputer={shield:(line,offline)=>spoken.push([line,offline===true]),
  equipment:(id,line)=>spoken.push([id,line]),
  tactical:(id,line)=>spoken.push([id,line]),discard:key=>invalidations.push(key)};
assert.equal(activateEquipment(enemy,'shield'),false);
assert.equal(activateEquipment(player,'shield'),true);
assert.equal(player.equipment.shield,0);
assert.equal(activateEquipment(player,'shield'),false);
settleEquipmentAttack(enemy);
assert.equal(shieldAbsorption(player),1,'miss causes no depletion');
assert.equal(shieldAdjustedDamage(player,100,92,210,player),0);
assert.deepEqual(shieldVisuals.get(player).ripples[0],{x:92,y:210,offsetX:2,offsetY:-50,tick:1});
settleEquipmentAttack(player);
assert.equal(shieldAbsorption(player),1,'self damage does not deplete shields');
const hostile=(properties={})=>({ai:true,factionId:'crimson-dominion',...properties});
const exempt=[...groundVehicleIds.map(vehicleId=>hostile({vehicleId})),hostile({aircraftId:'viper'})];
const qualifying=[enemy,hostile({aircraftId:'talon'}),hostile({aircraftId:'wraith'}),
  hostile({aircraftId:'harbinger'}),hostile(),hostile({factionId:'obsidian-syndicate'})];
for(const [stage,selfDamage] of [0,17,33,50,67,83].entries()){
  const [firstX,secondX]=[92,98];
  const voiceCount=spoken.length;
  for(const attacker of exempt){
    hazardVisualTick++;
    const soundCount=cues.length;
    for(let projectile=0;projectile<(attacker.vehicleId==='barrage'?12:2);projectile++){
      const x=projectile%2?firstX:secondX;
      assert.equal(shieldAdjustedDamage(player,100,x,210,attacker),0);
    }
    assert.equal(shieldVisuals.get(player).ripples.filter(r=>r.tick===hazardVisualTick).length,2);
    assert.equal(cues.length,soundCount+1,'one sound per tick, two visible contact points');
    settleEquipmentAttack();
    assert.equal(player.energyShield.step,stage);
  }
  assert.equal(spoken.length,voiceCount,'exempt impacts do not repeat strength announcements');
  const attacker=qualifying[stage];
  assert.equal(shieldAdjustedDamage(player,0,firstX,210,attacker),0);
  settleEquipmentAttack();
  assert.equal(player.energyShield.step,stage,'misses do not spend a charge');
  assert.equal(shieldAdjustedDamage(player,100,firstX,210,player),selfDamage);
  for(let projectile=0;projectile<6;projectile++)
    assert.equal(shieldAdjustedDamage(player,100,firstX+projectile,205,attacker),0);
  assert.equal(player.energyShield.step,stage);
  settleEquipmentAttack();
  settleEquipmentAttack();
  assert.equal(spoken.length,voiceCount+1,'one charge and callout per salvo');
}
assert.ok(shieldVisuals.get(player).ripples.length,'the final impact survives into collapse');
for(const attacker of [...exempt,...qualifying])
  assert.equal(shieldAdjustedDamage(player,100,92,210,attacker),100,'offline shield has no protection');
assert.equal(equipmentRecovery({equipment:{shield:0,armour:3,systems:2,orbital:2}},()=>0),'shield');
assert.equal(shieldAbsorption(player),0);
assert.deepEqual(spoken.slice(1).map(([line])=>line),[
  'Shield strength at eighty-three percent.','Shield strength at sixty-seven percent.',
  'Shield strength at fifty percent.','Shield strength at thirty-three percent.',
  'Shield strength at seventeen percent.','Shield offline.'
]);
// Jam windows are measured at the affected pilot's turn boundary.
combatRound=4;turn=1;
const notifications=[], originalTactical=combatComputer.tactical;
combatComputer.tactical=(key,line)=>notifications.push(line);
for(const [index,system] of ['targeting','comms','power','shield'].entries()){
  delete player.electronicJam;
  player.energyShield={step:0,version:2};
  combatRound=4;
  assert.ok(applyElectronicInterference(player,()=>(index+.25)/4));
  assert.equal(player.electronicJam.system,system);
  const blocked=()=>system==='shield'?shieldAbsorption(player)===.5:systemOffline(player,system);
  assert.ok(blocked());
  if(system==='power')assert.equal(maxFiringPower(player),75);
  if(system==='shield')assert.equal(player.energyShield.step,0);
  combatRound=5;updateElectronicInterference(player);assert.ok(blocked());
  combatRound=6;updateElectronicInterference(player);assert.equal(blocked(),false);
  assert.equal(applyElectronicInterference(player,()=>0),false,'cannot immediately re-jam');
}
delete player.electronicJam;
delete player.energyShield;
assert.ok(notifications.includes('Shield strength restored.'));
combatRound=7;
assert.ok(applyElectronicInterference(player,()=>0));
player.failedSystems=['targeting'];
combatRound=9;updateElectronicInterference(player);
assert.ok(systemOffline(player,'targeting'));
assert.notEqual(notifications.at(-1),'Targeting system online.');
delete player.failedSystems;
player.energyShield={step:0,version:2};
player.electronicJam={system:'shield',until:combatRound+1,recovered:false};
advanceEnergyShield(player);
assert.equal(shieldAbsorption(player),5/12);
assert.equal(energyShieldStrength(player),5/6);
assert.equal(shieldAdjustedDamage(player,100,92,210,enemy),0);
settleEquipmentAttack();
assert.equal(energyShieldStrength(player),4/6);
assert.equal(spoken.at(-2)[0],'Shield strength at eighty-three percent.');
assert.equal(spoken.at(-1)[0],'Shield strength at sixty-seven percent.');
delete player.energyShield;
delete player.electronicJam;
combatComputer.tactical=originalTactical;
turn=0;
player.equipment=equipmentInventory({targeting:1,systems:2,orbital:1});
assert.equal(activateEquipment(player,'armour'),false);
player.hp=90;
assert.ok(activateEquipment(player,'armour'));
assert.equal(player.hp,100);
assert.ok(spoken.some(([id,line])=>id==='armour'&&line==='ten percent armor restored.'));
assert.equal(equipmentQuantity(player,'targeting'),0);
assert.equal(validEquipmentInventory({targeting:2,systems:1}),true,'old booster stock can be loaded');
player.failedSystems=['comms','power','targeting','port'];
assert.equal(activateEquipment(player,'targeting'),false);
for(const id of ['targeting','power','comms']){
  if(!player.equipment.systems)player.equipment.systems=1;
  assert.ok(activateEquipment(player,'systems'));
  assert.equal(systemOffline(player,id),false);
}
assert.deepEqual(player.failedSystems,['port']);
for(const line of ['Targeting system repaired.','Weapon power restored.','Communications system repaired.'])assert.ok(spoken.some(([id,value])=>id==='systems'&&value===line));
player.equipment.systems=1;
assert.equal(equipmentUsable(player,'systems'),false);
assert.equal(activateEquipment(player,'systems'),false);
assert.equal(player.equipment.systems,1);
player.orbitalCharge=92;
assert.ok(activateEquipment(player,'orbital'));
assert.equal(player.orbitalCharge,100);
assert.ok(spoken.some(([id,line])=>id==='orbital'&&line==='Orbital power restored.'));
assert.equal(validEquipmentInventory({armour:4}),false);
assert.equal(equipmentRecovery({equipment:{shield:3,armour:3,systems:2,orbital:0}},()=>.11),'orbital');
assert.equal(equipmentRecovery(player,()=>.125),null);

for(const operation of ['campaign','arcade'])for(let round=1;round<=8;round++){
  const pool=new Set();
  for(let sample=0;sample<120;sample++){
    randomFraction=sample/120;
    pool.add(randomEnemyChassis(operation,round));
  }
  assert.deepEqual([...pool],[4,3,2,...(round>=4?[5]:[]),...(round>=6?[1]:[]),...(round>=3?[6]:[]),...(round>=5?[7]:[]),...(round>=7?[8]:[])]);
}
assert.deepEqual(Array.from({length:12},(_,index)=>encounterMechCount('arcade',index+1)),
  [1,1,2,2,2,3,3,3,3,4,4,4]);
assert.equal(encounterMechCount('campaign',2,true),1);
assert.equal(encounterMechCount('campaign',4,true),3);
for(const operation of ['campaign','arcade'])for(let level=1;level<=12;level++){
  const count=encounterMechCount(operation,level);
  for(const roll of [0,.25,.5,.75,.999]){
    randomFraction=roll;
    let budget=encounterFormationBudget(operation,level,count);
    for(let remaining=count-1;remaining>=0;remaining--){
      const seat=randomEnemyChassis(operation,level,null,budget-remaining);
      budget-=formationMechCost[seat];
      assert.ok(budget>=remaining-1e-9,'retain budget for each remaining chassis');
    }
  }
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
