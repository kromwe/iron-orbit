'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const ctx=vm.createContext({assert,console,assetExists:relative=>fs.existsSync(path.join(root,relative))});
const run=source=>vm.runInContext(source,ctx);
for(const file of ['config','force-registry'])
  run(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'));

run(`
const forces=phase3Forces;
assert.deepEqual(forces.factions.map(faction=>faction.name),[
  'Crimson Dominion','Obsidian Syndicate','Iron Marauders','Helix Coalition',
  'Axiom Directorate','Zenith Ascendancy','Bastion Authority','Frontier Collective','Local Militia','Iron Orbit'
]);
assert.equal(commandedFaction('campaign').id,'iron-orbit');
assert.equal(commandedFaction('arcade').id,'iron-orbit');
assert.equal(commandedFaction('local'),undefined);
assert.equal(forces.canField('iron-orbit','stalker'),false);
assert.deepEqual(encounterFactions(8,3,()=>0,forces,['iron-orbit']),[]);
assert.deepEqual(forces.enemyUnits.map(unit=>unit.id),[
  'stalker','jackal','raptor','enforcer','spectre','scorpion','juggernaut','hellfire','executor','leviathan',
  'scouter','rampart','barrage','thunderbolt','talon','wraith','harbinger','viper'
]);
assert.deepEqual(playerChassis.map(chassis=>chassis.id),['vanguard','marauder','titan','longbow','phantom','behemoth']);
for(const [index,player] of playerChassis.entries()){
  assert.equal(player.saveSlot,index);
  assert.equal(player.name,types[index][0]);
  assert.equal(player.capabilities.movement.jumpJets,['vanguard','phantom','marauder'].includes(player.id));
  assert.equal(forces.enemyUnit(player.id),undefined);
}
for(const unit of forces.enemyUnits){
  assert.ok(assetExists(unit.conceptArt),unit.conceptArt);
  assert.equal(unit.readiness, ['stalker','jackal','enforcer','juggernaut','hellfire','spectre','scorpion','executor','leviathan'].includes(unit.id)?'production':'concept');
  if(unit.readiness==='concept')assert.ok(Object.values(unit.assets).every(value=>value===null));
  for(const value of Object.values(unit.assets).flat().filter(Boolean))
    assert.ok(assetExists(value),value);
  if(['spectre','scorpion'].includes(unit.id))assert.equal(unit.assets.body,'./assets/images/quadrupeds/'+unit.id+'.png');
  assert.ok(Object.isFrozen(unit.capabilities.movement));
  if(unit.category==='mech'&&['heavy','superheavy'].includes(unit.weightClass)){
    assert.equal(unit.capabilities.movement.jumpJets,false);
    assert.equal(unit.capabilities.movement.hovering,false);
  }
}
assert.ok(forces.factions.every(faction=>faction.commanded?
  [faction.insignia.tactical,faction.insignia.cinematic].every(url=>assetExists(url.split('?')[0].slice(2))):
  assetExists(faction.insignia.detailed.concept)));
assert.deepEqual(forces.enemyUnits.filter(unit=>unit.capabilities.movement.jumpJets).map(unit=>unit.id),['stalker','jackal']);
assert.equal(forces.canOperate('viper',{atmosphere:'air',relativeDensity:1}),false,'uncalibrated rotorcraft stays ineligible');
const clone=value=>JSON.parse(JSON.stringify(value));
const factions=Array.from({length:500},(_,i)=>({...foundingFactions[0],name:'Faction '+i,id:'test-'+i}));
factions[0].exclusiveUnitIds=['leviathan'];
factions[0].preferredUnitIds=['leviathan','jackal'];
const units=clone(forces.enemyUnits);
units.find(unit=>unit.id==='viper').environment.minimumRelativeDensity=.4;
const relationships=[{from:'test-0',to:'test-1',stance:'hostile'},{from:'test-4',to:'test-5',stance:'allied'}];
const large=createForceRegistry({factions,units,relationships});
assert.equal(large.factions.length,500);
assert.equal(large.enemyUnits.length,18);
assert.equal(large.relationship('test-0','test-1'),'hostile');
assert.equal(large.relationship('test-1','test-0'),'neutral');
assert.equal(large.relationship('test-4','test-5'),'allied');
assert.equal(large.relationship('test-99','test-99'),'allied');
assert.equal(large.relationship('test-499','not-a-faction'),undefined);
assert.equal(createForceRegistry({factions,units,defaultRelationship:'hostile'}).relationship('test-499','test-498'),'hostile');
assert.equal(large.canField('test-0','leviathan'),true);
assert.equal(large.canField('test-499','leviathan'),false);
assert.equal(large.canField('test-0','jackal'),true);
assert.equal(large.canField('test-499','jackal'),true);
assert.equal(large.canOperate('viper',{atmosphere:'air',relativeDensity:.39,breathable:true}),false);
assert.equal(large.canOperate('viper',{atmosphere:'toxic',relativeDensity:.4,breathable:false}),true);
assert.equal(large.canOperate('viper',{atmosphere:'vacuum',relativeDensity:1}),false);
assert.equal(large.canOperate('viper',{atmosphere:'air'}),false);
assert.equal(large.canOperate('talon',{}),true,'unconfigured restriction remains provisional');
factions[0].preferredUnitIds.push('stalker');
assert.deepEqual(large.faction('test-0').preferredUnitIds,['leviathan','jackal']);

function rejects(pattern,change){
  const data={factions:clone(foundings()),units:clone(units),relationships:[]};
  change(data);
  assert.throws(()=>createForceRegistry(data),pattern);
}
function foundings(){return forces.factions;}
rejects(/Duplicate faction/,data=>data.factions.push(data.factions[0]));
rejects(/Duplicate enemy/,data=>data.units.push(data.units[0]));
rejects(/Invalid faction identity/,data=>data.factions[0].id='??');
rejects(/Invalid faction palette/,data=>data.factions[0].palette.accent='rainbow');
rejects(/Invalid faction roster/,data=>data.factions[0].preferredUnitIds=['ghost']);
rejects(/exclusive owner/,data=>data.factions.forEach(f=>f.exclusiveUnitIds=['jackal']));
rejects(/another faction/,data=>{data.factions[0].exclusiveUnitIds=['jackal'];data.factions[1].preferredUnitIds=['jackal'];});
rejects(/Invalid faction relationship/,data=>data.relationships.push(relationships[0]));
rejects(/Invalid physical dimensions/,data=>data.units[0].physical.heightMetres=-1);
rejects(/Invalid battlefield scale/,data=>data.units[0].battlefield.relativeScale=0);
rejects(/Invalid atmospheric restriction/,data=>data.units.find(u=>u.id==='viper').environment.minimumRelativeDensity=-1);
rejects(/Jump jets require/,data=>data.units.find(u=>u.id==='juggernaut').capabilities.movement.jumpJets=true);
rejects(/cannot hover/,data=>data.units.find(u=>u.id==='leviathan').capabilities.movement.hovering=true);
rejects(/distance and cooldown/,data=>data.units.find(unit=>unit.id==='scorpion').capabilities.movement.jumpDistance=2);
assert.throws(()=>validateMobility('mech','heavy',mobilityDefinition('mech',{jumpJets:true})),/Jump jets require/);
assert.throws(()=>validateMobility('mech','superheavy',mobilityDefinition('mech',{hovering:true})),/cannot hover/);
assert.doesNotThrow(()=>validateMobility('mech','medium',mobilityDefinition('mech',{jumpJets:true})));
console.log('9 playable faction records, 18 enemy units, 6 legacy player seats, 500 synthetic factions, restrictions and invalid records passed.');
`);
