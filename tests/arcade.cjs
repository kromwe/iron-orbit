'use strict';

const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const ctx = vm.createContext({assert, URLSearchParams, location:{search:''}});
const run = code => vm.runInContext(code,ctx);
for (const file of ['config','story']) {
  run(readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'));
}
run(`
let round=1; battleProfile='standard';
const store=new Map();
const localStorage={getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)};
const reset=()=>{arcade={combatProfile:battleProfile,recent:[],wins:0,fortresses:0,enemies:0};};
const units=[{hp:100},{hp:0},{hp:0}];
for(const battle of [1,2]){
  round=battle;
  const available=arcadeBiomes.filter(name=>battle!==1||environmentDefinitions[name].id!=='lunar');
  for(let i=0;i<available.length;i++){
    reset();
    Math.random=()=>(i+.1)/available.length;
    assert.equal(selectArcadeBiome(),available[i]);
  }
}
reset();Math.random=()=>0;
for(round=1;round<=21;round++){
  const phase=arcadeCycle(round);
  assert.equal(phase===5,round%5===0);
  const biome=phase===5?'Desert':selectArcadeBiome();
  const state={round,biome,arcade,combatProfile:battleProfile};
  assert.ok(validArcadeCheckpoint(state));
  assert.equal(new Set(arcade.recent).size,Math.min(4,phase));
  recordArcadeOutcome(round<21,phase===5);
  recordArcadeOutcome(round<21,phase===5);
}
assert.equal(arcade.wins,20);
assert.equal(arcade.fortresses,4);
assert.equal(arcade.enemies,34);
assert.equal(arcadeRecord(0),20);
assert.deepEqual(JSON.parse(store.get('ironOrbitArcadeLast.standard')),{wins:20,fortresses:4,enemies:34,best:20});
battleProfile='development';reset();
assert.equal(arcadeRecord(0),0);
recordArcadeOutcome(true,false);
assert.equal(arcadeRecord(0),1);
assert.equal(store.get('ironOrbitArcadeBest.standard'),'20');
`);
console.log('Arcade cycle, all seven environment draws, checkpoint state and isolated records passed.');

for(const file of ['force-registry','campaign-content','fortress-installation-art','fortress-installations']){
  run(readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'));
}
run(`{
  const allTypes=new Set(),allArchetypes=new Set(),allScenes=new Set(),allFactions=new Set(),compositions=new Map();
  const layouts=new Set();
  for(let seed=0;seed<32;seed++){
    let run=createArcadeRun(),previous,previousArmour=0,seedDraws=0;
    const random=()=>{seedDraws++;return fortressSeed('arcade-test:'+seed)/2**32;};
    const seenInRun=new Set();
    for(let battle=1;battle<=180;battle++){
      if(arcadeCycle(battle)!==5){
        assert.equal(nextArcadeFortress(run,battle,random),null);
        continue;
      }
      const rotation=nextArcadeFortress(run,battle,random);
      const plan=buildFortressPlan(rotation.archetype,rotation.threat,rotation.planSeed,rotation.planVersion);
      const art=fortressEnvironmentArt.get(rotation.artwork);
      const tier=Math.min(4,battle/5-1);
      assert.equal(rotation.threat,tier);
      assert.ok(arcadeFortressUnlock[plan.archetype]<=tier);
      assert.ok(validFortressPlan(plan));
      assert.ok(!art.satellites&&arcadeFortressBiomes[plan.archetype].includes(art.biome));
      if(plan.archetype==='airbase')assert.equal(environmentDefinitions[art.biome].wind,'dynamic');
      assert.ok(fieldableFaction(phase3Forces,rotation.factionId));
      assert.notEqual(rotation.factionId,'iron-orbit');
      if(previous){
        assert.notEqual(rotation.archetype,previous.archetype);
        assert.notEqual(rotation.artwork,previous.artwork);
        assert.notEqual(rotation.factionId,previous.factionId);
      }
      if(tier===0)assert.ok(plan.types.every(type=>!['orbital_uplink','plasma_cannon','buried_missile_silo'].includes(type)));
      if(tier<3)assert.ok(!plan.types.includes('orbital_uplink'));
      if(tier<2)assert.ok(!plan.types.includes('buried_missile_silo'));
      const command=fortressPlanParts(plan).find(part=>part.id==='command');
      const armour=fortressModuleMaxHealth(command,plan,'standard');
      assert.ok(battle>25?armour===previousArmour:armour>previousArmour);
      previousArmour=armour;
      for(const type of plan.types)allTypes.add(type);
      allArchetypes.add(plan.archetype);
      seenInRun.add(plan.archetype);
      allScenes.add(art.id);
      allFactions.add(rotation.factionId);
      layouts.add(plan.types.join(','));
      if(!compositions.has(plan.archetype))compositions.set(plan.archetype,new Set());
      compositions.get(plan.archetype).add(plan.types.slice().sort().join(',')+' '+JSON.stringify(plan.links));
      const state={mode:'arcade',round:battle,arcade:run,mission:{plan,background:art.id},biome:art.biome,
        units:[{}, {factionId:rotation.factionId}]};
      assert.ok(validArcadeFortressRotation(JSON.parse(JSON.stringify(state))));
      if(battle===5){
        const legacy=JSON.parse(JSON.stringify(state));
        delete legacy.arcade.fortressRotation.planVersion;
        legacy.mission.plan=buildFortressPlan(rotation.archetype,rotation.threat,rotation.planSeed,1);
        assert.ok(validArcadeFortressRotation(legacy));
        assert.equal(nextArcadeFortress(legacy.arcade,battle,random).planVersion,undefined);
        assert.equal(nextArcadeFortress(legacy.arcade,battle+5,random).planVersion,fortressModuleVersion);
      }
      assert.equal(validArcadeFortressRotation({...state,units:[{}, {factionId:'iron-orbit'}]}),false);
      run=JSON.parse(JSON.stringify(run));
      assert.deepEqual(nextArcadeFortress(run,battle,random),rotation,'Reload must not reroll the active siege.');
      previous=rotation;
    }
    assert.equal(seedDraws,1);
    assert.equal(seenInRun.size,6);
  }
  assert.equal(allTypes.size,18);
  assert.equal(allArchetypes.size,6);
  assert.ok(allFactions.size>=4);
  assert.ok(allScenes.size>=16);
  for(const scene of campaignFortressRedistribution.newCatalog)
    assert.equal(allScenes.has(scene.id),scene.arcade!==false,scene.id);
  assert.ok(layouts.size>40);
  assert.ok([...compositions.values()].every(options=>options.size>=3));
  assert.ok(validArcadeFortressRotation({round:5,arcade:createArcadeRun()}),'Legacy Arcade saves have no rotation record.');
}`);
console.log('Arcade fortress rotation: 32 seeded runs through battle 180, all 6 archetypes and 18 installations, no consecutive repeats, staged durability, dependency and faction variety, and stable saves.');
