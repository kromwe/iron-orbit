'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
for(const name of ['config','combat-balance','force-registry','campaign-content','sector-campaign',
    'ground-vehicles','aircraft','collision','combat','ai']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8'),context);
}
vm.runInContext(`
const W=1100,H=510;
const terrain=Array(W).fill(420);
const units=[{t:0,x:86,hp:330,max:330,angle:45},{t:4,x:270,hp:160,max:160,angle:0,ai:true,factionId:'iron-marauders'},
  {t:2,x:650,hp:280,max:280,angle:180,ai:true,factionId:'crimson-dominion'}];
const [pilot,neutral,hostile]=units;
const turn=0,round=8,combatRound=3,mode='campaign';
let cadence=0;
const finish=()=>cadence++;
const fixture={id:'neutral-fixture',factions:['iron-marauders','crimson-dominion'],owner:'crimson-dominion',
  participants:[{id:'iron-marauders',relation:'neutral',reason:'Independent mining defense.'},
    {id:'crimson-dominion',relation:'hostile',reason:'Occupation.'}],factionStance:'hostile',securedBy:null};
const campaign={sector:{missions:Array(8).fill(fixture)}};
const registry=phase3Forces;
assert.equal(registry.factions.length,10);
assert.deepEqual(registry.factions.filter(faction=>!faction.commanded).slice(4).map(faction=>faction.id),
  ['axiom-directorate','zenith-ascendancy','bastion-authority','frontier-collective','local-militia']);
assert.ok(registry.factions.every(({palette})=>Object.values(palette).every(color=>registryColour.test(color))));
for(const unit of registry.enemyUnits.filter(unit=>
  ['heavy','superheavy'].includes(unit.weightClass)||unit.category==='aircraft'||unit.id==='spectre'))
  assert.equal(registry.canField('local-militia',unit.id),false,unit.id);
assert.ok(registry.canField('local-militia','scouter'));
for(let seed=0;seed<100;seed++)
  assert.ok(!encounterFactions(8,4,sectorRandom(seed)).includes('local-militia'));
const independent=campaignMissionForces({assistance:{faction:'local-militia',stance:'neutral',
  factionStance:'hostile',displayName:'Mining Militia',reason:'Independent crews protect a mine.',
  opposition:'Occupying garrison.',securedBy:'independent'}},'crimson-dominion','iron-marauders',
  ['crimson-dominion','iron-marauders'],0);
assert.equal(independent.owner,'crimson-dominion');
assert.equal(independent.securedBy,null);
assert.deepEqual(independent.factions,['crimson-dominion','local-militia']);
assert.equal(independent.participants[1].displayName,'Mining Militia');
assert.equal(campaignFactionRelation(undefined,'local-militia',independent),'neutral');
assert.equal(validCampaignParticipants(independent),true);
independent.participants[1].displayName='Unapproved identity';
assert.equal(validCampaignParticipants(independent),false);
const tally=id=>{
  let heavy=0,light=0,spectre=0;
  const signatures=new Set();
  let history;
  for(let seed=1;seed<=120;seed++){
    history=selectArcadeFormation({level:8,factions:[id],count:3,registry,random:sectorRandom(seed),history,formationBudget:5});
    const roster=history.roster.map(registry.enemyUnit);
    const heavyCount=roster.filter(unit=>unit.weightClass==='heavy'||unit.weightClass==='superheavy').length;
    assert.ok(heavyCount<=1);
    assert.ok(roster.every(unit=>registry.canField(id,unit.id)));
    heavy+=heavyCount;
    light+=roster.filter(unit=>unit.weightClass==='light').length;
    spectre+=roster.filter(unit=>unit.id==='spectre').length;
    signatures.add(history.formation);
  }
  return {heavy,light,spectre,signatures:signatures.size};
};
const fingerprints=Object.fromEntries(registry.factions.filter(faction=>!faction.commanded).map(({id})=>[id,tally(id)]));
const {['local-militia']:militia,['crimson-dominion']:crimson}=fingerprints;
assert.ok(Object.values(fingerprints).every(result=>result.signatures>=3));
assert.ok(new Set(Object.values(fingerprints).map(({heavy,light,spectre})=>[heavy,light,spectre].join(','))).size>=7);
assert.equal(militia.heavy,0);
assert.equal(militia.spectre,0);
assert.ok(militia.signatures>=3&&crimson.signatures>=8);
assert.ok(crimson.heavy>militia.heavy&&militia.light>crimson.light);
assert.equal(battleFactionStatus(neutral),'neutral');
assert.equal(combatHostile(neutral,pilot),false);
assert.equal(combatHostile(neutral,hostile),true);
assert.equal(combatHostile(hostile,neutral),true);
assert.equal(aircraftTeamHostile({factionId:neutral.factionId},pilot),false);
assert.equal(aircraftTeamHostile({factionId:neutral.factionId},hostile),true);
const scan=analyzeOrbitalTarget(neutral.x,pilot);
assert.equal(scan.neutral[0].unit,neutral);
assert.equal(scan.friendly.length,0);
assert.equal(orbitalCrosshairColor(scan),'#ffe275');
hostile.hp=0;
takeAITurn(neutral);
assert.equal(cadence,1,'an independent unit with no hostile target ends its turn');
`,context);
console.log('Ten faction registrations, restricted militia forces, deterministic doctrine variety, neutral combat and strike caution passed.');
