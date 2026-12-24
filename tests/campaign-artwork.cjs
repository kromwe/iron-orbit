'use strict';

const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const definitions=['01','02'].flatMap(id=>require('../assets/campaign/sector-story-library-'+id+'.json').sectors);
const seeds=[...new Set([0,1,57,147,291,2026,41271,4294967295,
  ...Array.from({length:24},(_,i)=>Math.imul(i+1,0x9e3779b9)>>>0),
  ...Array.from({length:992},(_,i)=>Math.imul(i+31,0x9e3779b9)>>>0)])];
assert.equal(seeds.length,1024);
const digest=file=>createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
const context=vm.createContext({assert,console,performance,URLSearchParams,location:{search:''},definitions,seeds,digest});
for(const file of ['environment-catalog','config','force-registry','combat-balance','campaign-mission-art','campaign-objectives',
  'voice-clips','story','campaign-content','sector-campaign','strategic-chart','ground-vehicles','aircraft','missions','campaign-regions'])
  vm.runInContext(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'),context,{filename:file});
vm.runInContext(`
  campaignGalaxy.sectors.push(...definitions);
  assert.equal(campaignArt.size,197);
  const hashes=new Map();
  const runtimeFile=asset=>asset.slice(2).split('?')[0];
  for(const [id,art] of [...campaignArt,...Object.values(environmentDefinitions).map(art=>[art.id,art])]){
    const file=runtimeFile(art.background);
    if(!hashes.has(id))hashes.set(id,digest(file));
  }
  assert.equal(new Set(hashes.values()).size,hashes.size,'Distinct catalog panoramas have distinct bytes');
  const times=[],matching=[],used=new Set();
  const allocate=allocateCampaignArtwork;
  let matchingTime=0;
  allocateCampaignArtwork=(...args)=>{
    const start=performance.now();
    const result=allocate(...args);
    matchingTime+=performance.now()-start;
    return result;
  };
  for(const seed of seeds){
    matchingTime=0;
    const start=performance.now();
    const plan=planCampaignArtwork(seed,campaignGalaxy.sectors,phase3Forces);
    times.push(performance.now()-start);
    matching.push(matchingTime);
    assert.equal(plan.shortages,undefined,'Production allocation shortage at seed '+seed);
    assert.equal(Object.keys(plan.missions).length,95);
    const content=new Set(), ids=new Set();
    for(const def of campaignGalaxy.sectors){
      const sector=generateSector(seed,def,phase3Forces,true,plan);
      for(const [index,mission] of sector.missions.entries()){
        const planet=sector.planets.find(world=>world.id===mission.planetId);
        assert.ok(compatiblePlanetEnvironment(planet,mission,sector),mission.id+' at '+seed);
        if(mission.fortress){assert.equal(mission.artwork,null);continue;}
        assert.equal(plan.profiles[planet.id],planet.visual.profile);
        assert.equal(mission.artwork,plan.missions[mission.id]);
        const site=def.stages[index].sites.find(site=>site.id===mission.siteId);
        const allowed=environmentProfileChoices(site,planet,sector.planets,false,
          [[planet.visual.profile,planetVisualProfiles[planet.visual.profile]]]).get(planet.visual.profile);
        assert.ok(allowed?.includes(mission.artwork),'Purpose, profile and celestial compatibility for '+mission.id);
        assert.ok(hashes.get(mission.artwork));
        assert.ok(!content.has(hashes.get(mission.artwork))&&!ids.has(mission.artwork),mission.id+' duplicate at '+seed);
        content.add(hashes.get(mission.artwork));ids.add(mission.artwork);used.add(mission.artwork);
      }
    }
    assert.equal(content.size,95);
    if([0,147,291,2026].includes(seed)){
      const restored=JSON.parse(JSON.stringify(plan));
      assert.deepEqual(planCampaignArtwork(seed,campaignGalaxy.sectors,phase3Forces),restored);
      assert.ok(validCampaignArtworkPlan(restored));
      for(const definition of [...campaignGalaxy.sectors].reverse()){
        const before=generateSector(seed,definition,phase3Forces,true,plan);
        assert.deepEqual(generateSector(seed,definition,phase3Forces,true,restored),before);
        const legacy=generateSector(seed,definition,phase3Forces,true);
        assert.ok(legacy.missions.every(mission=>!campaignArt.get(mission.artwork)?.allocationOnly));
        assert.deepEqual(before.missions.map(({artwork,...rest})=>rest),legacy.missions.map(({artwork,...rest})=>rest));
      }
    }
  }
  const fixture=[{planet:{id:'one',visual:{profile:'a'}},missions:['m1','m2'],
    choices:[{profile:'a',options:[['shared'],['shared']]}]},
    {planet:{id:'two',visual:{profile:'b'}},missions:['m3'],
    choices:[{profile:'b',options:[['alternate','shared']]}]}];
  const fallback=allocateCampaignArtwork(fixture,1,id=>id);
  assert.equal(fallback.shortages.length,1);
  assert.equal(fallback.exhausted,false);
  assert.deepEqual(new Set(Object.values(fallback.missions)),new Set(['shared','alternate']));
  const flexible=[...fixture.slice(1),{...fixture[0],choices:[...fixture[0].choices,
    {profile:'c',options:[['third'],['shared']]}]}];
  const solved=allocateCampaignArtwork(flexible,1,id=>id);
  assert.equal(solved.shortages.length,0);
  assert.equal(solved.profiles.one,'c');
  const describe=values=>{
    const rounded=number=>Math.round(number*100)/100;
    values.sort((a,b)=>a-b);
    return {median:rounded(values[values.length>>1]),p95:rounded(values[Math.floor(values.length*.95)]),max:rounded(values.at(-1))};
  };
  console.log('Production allocation: 1024 seeds, 95 unique compatible missions per seed, zero duplicates and zero unmatched.');
  console.log('Artwork plan generation (ms): '+JSON.stringify({total:describe(times),matching:describe(matching),used:used.size}));
`,context);
