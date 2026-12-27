'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx=vm.createContext({assert});
const read=file=>fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8');

for(const file of ['js/config.js','js/force-registry.js'])
  vm.runInContext(read(file),ctx);

vm.runInContext(`
  const expectedPlayers=[
    ['vanguard','XR-01 Vanguard',110],['marauder','M-06 Ridgehammer',100],
    ['titan','H-09 Gravemast',145],['longbow','A-77 Horizon Pike',95],
    ['phantom','S-13 Shiverveil',85],['behemoth','D-88 Dreadmass',155]
  ];
  assert.deepEqual(playerChassis.map(({id,name,saveSlot})=>[id,name,types[saveSlot][1]]),expectedPlayers);
  assert.deepEqual(playerChassis.map(({saveSlot})=>saveSlot),[0,1,2,3,4,5]);

  const expectedOpponents=[
    ['stalker','ST-01 Dustneedle'],['jackal','JK-02 Riftspur'],['raptor','Razorvane'],
    ['enforcer','EF-04 Breachhound'],['spectre','SP-05 Signalbane'],['scorpion','SC-06 Siegeback'],
    ['juggernaut','JG-07 Platecrusher'],['hellfire','HF-08 Flarebank'],
    ['executor','Executor'],['leviathan','Leviathan'],
    ['scouter','R-01 Scouter'],['rampart','A-02 Rampart'],['barrage','M-03 Barrage'],
    ['thunderbolt','S-04 Stormcarriage'],['talon','F-01 Galehook'],['wraith','F-02 Shadejet'],
    ['harbinger','B-03 Harbinger'],['viper','H-04 Rotorhook']
  ];
  assert.deepEqual(phase3Forces.enemyUnits.map(({id,name})=>[id,name]),expectedOpponents);
  assert.deepEqual(Object.keys(unitIdentities),[...expectedPlayers,...expectedOpponents].map(([id])=>id));
  assert.equal(new Set(Object.keys(unitIdentities).map(unitDisplayName)).size,Object.keys(unitIdentities).length);
  assert.equal(phase3Forces.factions.length,10);
  for(const {id,conceptArt} of phase3Forces.enemyUnits)
    assert.ok(conceptArt.includes(id),'Asset identities must continue to use the existing stable IDs.');
`,ctx);

const voice=JSON.parse(read('assets/audio/kristin/manifest.json'));
const formerNames=/\b(marauder|titan|longbow|phantom|behemoth|stalker|jackal|raptor|enforcer|spectre|scorpion|juggernaut|hellfire|thunderbolt|talon|wraith|viper)\b/i;
const affectedPhrases=[...Object.keys(voice.clips),...Object.keys(voice.fragments)]
  .filter(phrase=>formerNames.test(phrase)&&phrase!=='iron marauder forces detected');
assert.deepEqual(affectedPhrases,[],'Faction speech is independent of unit names.');

for(const phrase of ['iron orbit','combat chassis acquired','combat chassis recommissioned',
  'opportunity lost this operation cannot be repeated']){
  const normalized=key=>key.replace(/[^a-z ]/g,'').replace(/ +/g,' ').trim();
  assert.ok(Object.keys(voice.clips).some(key=>normalized(key)===phrase)||
    Object.keys(voice.fragments).some(key=>normalized(key)===phrase),phrase);
}

console.log('All 24 public names, permanent IDs, player seats, art paths and unchanged Kristin phrase inventory passed.');
