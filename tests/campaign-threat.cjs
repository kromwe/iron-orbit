'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''},
  libraries:['01','02'].map(id=>require('../assets/campaign/sector-story-library-'+id+'.json'))});
for(const file of ['environment-catalog','config','force-registry','combat-balance','campaign-mission-art',
  'campaign-objectives','voice-clips','story','campaign-content','sector-campaign','ground-vehicles','aircraft','missions','combat','campaign-progression','campaign-threat']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'),context,{filename:file});
}
vm.runInContext(`
const W=1100;
const [low,moderate,high,severe,extreme]=campaignThreatBalance.ratings;
for(const [index,rating] of campaignThreatBalance.ratings.entries()){
  assert.equal(campaignThreatRating(rating.minimum),rating);
  if(index)assert.equal(campaignThreatRating(rating.minimum-.01),campaignThreatBalance.ratings[index-1]);
}
const config={...campaignThreatBalance,ratings:[low,{...moderate,minimum:5},high,severe,extreme]};
assert.equal(campaignThreatRating(6,config).label,'MODERATE');
const assault={mechs:2,factions:['crimson-dominion']};
const score=(mission=assault,battle=4,biome='Highlands')=>campaignMissionThreat(mission,battle,biome);
assert.ok(score({...assault,mechs:3})>score());
assert.ok(score(assault,9)>score(assault,1));
assert.notEqual(score({...assault,factions:['iron-marauders']},6),score(assault,6));
assert.ok(score({...assault,fortress:true})>score({...assault,mechs:1}));
assert.ok(score({...assault,boss:true})>score());
assert.ok(score({...assault,operation:{kind:'rescue'}})>score());
assert.ok(score({...assault,operation:{kind:'hold',reinforcements:[2,3]}})>
  score({...assault,operation:{kind:'hold',reinforcements:[]}}));
assert.ok(score({...assault,operation:{kind:'convoy',travel:90}})>
  score({...assault,operation:{kind:'convoy',travel:45}}));
assert.ok(score({...assault,participants:[{id:'crimson-dominion',relation:'hostile'},{id:'helix-coalition',relation:'friendly'}]})<score());
assert.equal(campaignThreatAggregate([low.minimum,low.minimum,extreme.minimum+10]),low);
assert.equal(campaignThreatAggregate([]),campaignThreatSecured);

const beforeRandom=Math.random;
Math.random=()=>{throw Error('Read-only intelligence touched gameplay RNG');};
const labels=new Set();
for(const seed of [22,291,619])for(const definition of [...campaignGalaxy.sectors,...libraries.flatMap(library=>library.sectors)]){
  const sector=generateSector(seed,definition,phase3Forces);
  const preview=previewSector(seed,definition,phase3Forces,true);
  assert.equal(campaignRemainingThreat(sector),campaignRemainingThreat(preview),definition.id);
  assert.deepEqual(sector,generateSector(seed,definition,phase3Forces),'Threat evaluation cannot affect generation');
  for(const [index,mission] of sector.missions.entries()){
    const biome=sector.planets.find(planet=>planet.id===mission.planetId).biome;
    assert.equal(campaignMissionThreat(mission,index+1,biome),
      campaignMissionThreat(preview.missions[index],index+1,preview.missions[index].biome));
    labels.add(campaignRemainingThreat(sector,[mission]).label);
  }
  const resumed=JSON.parse(JSON.stringify(sector));
  for(const system of sector.systems){
    const missions=sectorSystemMissions(resumed,system.id);
    const critical=missions.slice().sort((a,b)=>score(b,resumed.missions.indexOf(b)+1,
      resumed.planets.find(planet=>planet.id===b.planetId).biome)-score(a,resumed.missions.indexOf(a)+1,
      resumed.planets.find(planet=>planet.id===a.planetId).biome))[0];
    assert.equal(campaignRemainingThreat(resumed,missions),campaignRemainingThreat(sector,sectorSystemMissions(sector,system.id)));
    // For unfinished systems, the later locked objectives still contribute.
    const onlyCritical={...resumed,completed:resumed.missions.filter(mission=>mission!==critical).map(mission=>mission.id)};
    assert.equal(campaignRemainingThreat(onlyCritical,missions),campaignRemainingThreat(sector,[critical]));
    for(const planet of resumed.planets.filter(planet=>planet.systemId===system.id)){
      const local=missions.filter(mission=>mission.planetId===planet.id);
      assert.equal(campaignRemainingThreat(resumed,local),campaignRemainingThreat(JSON.parse(JSON.stringify(resumed)),local));
      resumed.completed.push(...local.map(mission=>mission.id));
      assert.equal(campaignRemainingThreat(resumed,local),campaignThreatSecured);
    }
    assert.equal(campaignRemainingThreat(resumed,missions),campaignThreatSecured);
  }
  assert.equal(campaignRemainingThreat(resumed),campaignThreatSecured);
}
Math.random=beforeRandom;
const fixture=generateSector(291,campaignGalaxy.sectors[0],phase3Forces);
const first=fixture.missions.find(mission=>!mission.fortress);
const run={activeChassis:0,lostChassis:[],inventoryVersion:1,progression:{owned:[0,4]},
  roster:{0:campaignInitialLoadout({},0),4:campaignInitialLoadout({},4)}};
const untouched=JSON.stringify(run);
Math.random=()=>{throw Error('Readiness sampled random state');};
const fresh=campaignForceReadiness(run,fixture,first);
assert.ok(fresh?.label);
assert.deepEqual(campaignForceReadiness(JSON.parse(untouched),fixture,first),fresh);
assert.equal(JSON.stringify(run),untouched);
const categories=new Set();
const sample={...run,progression:{owned:[0,1,2,3,4,5]}};
for(const mission of fixture.missions){
  const full=campaignForceReadiness(sample,fixture,mission,0);
  const depleted={...sample,lostChassis:[1,2,3,4,5],roster:{0:{...run.roster[0],hp:10,
    ammo:[0,0,0,0,0],equipment:{},failedSystems:['power','targeting']}}};
  categories.add(full.label);
  categories.add(campaignForceReadiness(depleted,fixture,mission,0).label);
}
const fortress=fixture.missions.find(mission=>mission.fortress);
assert.ok(campaignForceReadiness(run,fixture,fortress).score<fresh.score);
assert.ok(categories.has('CRITICAL RISK')&&categories.has('SUPERIOR'));
run.roster[0].hp=1;
run.roster[0].ammo.fill(0);
run.roster[0].equipment={shield:0,armour:0,systems:0,orbital:0};
run.roster[0].failedSystems=['port','power','targeting'];
const damaged=campaignForceReadiness(run,fixture,first,0);
assert.ok(damaged.score<fresh.score);
assert.ok(campaignForceReadiness(run,fixture,first,4).score>damaged.score);
run.lostChassis=[4];
assert.ok(campaignForceReadiness(run,fixture,first,0).score<damaged.score);
assert.equal(campaignForceReadiness(run,fixture,{...first,planetId:'missing'}),null);
assert.equal(campaignForceReadiness(run,{...fixture,completed:[first.id]},first),null);
run.lostChassis=[0,4];
assert.equal(campaignForceReadiness(run,fixture,first),null);
Math.random=beforeRandom;
assert.equal(labels.size,5,'Actual campaign missions exercise every threat band');
console.log('Five threat bands across 20 sectors, scoring, estimates, progression, save/resume and RNG isolation passed.');
`,context);
