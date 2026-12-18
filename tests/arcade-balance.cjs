'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
const run=code=>vm.runInContext(code,context);
for(const name of ['config','combat-balance','force-registry','ground-vehicles','aircraft','collision','terrain','combat','heavy-mechs','siege-mechs','quadrupeds','balance-lab'])
  run(fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8'));
run(`
let mode='arcade',round=11,combatRound=3,W=1100,H=510,terrain=Array(1100).fill(400);
let seed=144;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const factions=phase3Forces.factions.map(faction=>faction.id);
const classes=ids=>ids.map(id=>phase3Forces.enemyUnit(id).weightClass);
const samples=new Set();
let prior;
for(let i=0;i<2000;i++){
  const next=selectArcadeFormation({level:11,count:4,factions:[factions[i%4],factions[(i+1)%4]],history:prior,random});
  assert.equal(next.roster.length,4);
  const kinds=classes(next.roster), ew=next.roster.filter(id=>id==='spectre');
  assert.ok(kinds.filter(value=>value==='heavy'||value==='superheavy').length<=1);
  assert.ok(ew.length<=1);
  assert.notEqual(next.formation,prior?.formation);
  assert.ok(!(next.intensity===4&&prior?.intensity===4));
  samples.add(kinds.slice().sort().join(','));
  prior=next;
}
for(const formation of [
  ['light','light','light','light'],['medium','light','light','light'],
  ['medium','medium','light','light'],['medium','medium','medium','light'],
  ['medium','medium','medium','medium'],['heavy','light','medium','medium'],
  ['heavy','light','light','light'],['heavy','medium','medium','medium']
])assert.ok(samples.has(formation.sort().join(',')),formation.join(','));
for(let battle=1;battle<=15;battle++){
  const boss=battle>=9&&battle%5===4, count=battle<=2?1:battle<=5?2:battle<=9?3:4;
  const next=selectArcadeFormation({level:battle,count,factions:[factions[0]],boss,random});
  assert.ok(next.roster.every(id=>officialCombatBalance.arcade.mechs[id].battle<=battle));
  if(boss)assert.equal(next.roster[0],'leviathan');
  assert.ok(classes(next.roster).filter(kind=>['heavy','superheavy'].includes(kind)).length<=1);
}
assert.equal(arcadeAILevel(1,()=>.99),'Easy');
assert.equal(arcadeAILevel(2,()=>.2),'Easy');
assert.equal(arcadeAILevel(2,()=>.8),'Medium');
assert.equal(arcadeAILevel(3,()=>.99),'Medium');
const spectre={enemyUnitId:'spectre',ai:true,t:2};
assert.equal(balancedEnemyDamage(spectre,0,64),22);
assert.equal(balancedEnemyDamage({...spectre,ai:false},0,64),64);
const barrage={vehicleId:'barrage',ai:true};
assert.equal(arcadeWeaponReady(barrage,0),true);
markArcadeWeaponFired(barrage,0);
combatRound++;
assert.equal(arcadeWeaponReady(barrage,0),false);
combatRound++;
assert.equal(arcadeWeaponReady(barrage,0),true);
assert.equal(balancedOrbitalFraction({vehicleId:'scouter'}),1);
assert.equal(balancedOrbitalFraction({vehicleId:'barrage'}),.95);
assert.equal(balancedOrbitalFraction({aircraftId:'viper'}),.95);
assert.equal(balancedOrbitalFraction(spectre),.55);
assert.deepEqual(arcadeSalvageArmourRange({enemyUnitId:'hellfire'}),[.15,.20]);
mode='campaign';
assert.equal(balancedEnemyDamage(spectre,0,64),64);
assert.equal(balancedOrbitalFraction(spectre),null);
assert.equal(balancedOrbitalFraction({aircraftId:'talon'}),.95);
assert.equal(arcadeSalvageArmourRange(spectre),null);
const copy=()=>JSON.parse(JSON.stringify(officialCombatBalance));
assert.deepEqual(validateBalanceConfig(copy()),officialCombatBalance);
const invalid=copy();invalid.shared.equipment.shield=2;
assert.throws(()=>validateBalanceConfig(invalid),/Invalid/);
const custom=copy();custom.arcade.weapons['spectre/0']=.9;
assert.ok(balanceConfigDiff(validateBalanceConfig(custom)).some(field=>field.includes('spectre/0')));
console.log('Arcade formation variety, limits, availability, scope, cooldowns and Balance Lab schema passed.');
`);
