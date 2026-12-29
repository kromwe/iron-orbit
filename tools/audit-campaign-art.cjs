'use strict';

const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const definitions=['01','02'].flatMap(id=>require('../assets/campaign/sector-story-library-'+id+'.json').sectors);
const seeds=[0,1,57,147,291,2026,41271,4294967295,
  ...Array.from({length:24},(_,index)=>Math.imul(index+1,0x9e3779b9)>>>0)];
const inventory=require('../assets/environments/planetary-manifest.json');
const checksums=new Map([...fs.readFileSync(path.join(root,'sw.js'),'utf8').matchAll(
  /'\.\/(assets\/(?:environments|fortress\/environments)\/[^']+)': 'sha256-([^']+)'/g)].map(([,file,base64])=>[file,Buffer.from(base64,'base64').toString('hex')]));
for(const entry of inventory)checksums.set(entry.file,entry.sha256);
const exists=file=>fs.existsSync(path.join(root,file));
const context=vm.createContext({console,performance,URLSearchParams,location:{search:''},definitions,seeds,checksums,exists,legacy:process.argv.includes('--legacy')});
for(const name of ['environment-catalog','config','force-registry','combat-balance','campaign-mission-art',
  'campaign-objectives','voice-clips','story','campaign-content','sector-campaign','strategic-chart',
  'ground-vehicles','aircraft','missions','campaign-regions','campaign-threat','fortress-installation-art','fortress-installations'])
  vm.runInContext(fs.readFileSync(path.join(root,'js',name+'.js'),'utf8'),context,{filename:name});
const report=vm.runInContext(`
const W=1100;
campaignGalaxy.sectors.push(...definitions);
const add=(map,key)=>map[key]=(map[key]??0)+1;
const metrics=[], use={}, biomes={}, roles={}, profiles={}, examples={}, gaps={};
const keyFor=id=>campaignArt.get(id)?.visualFamily??id;
const shortages=[],mismatches=[],fortressFallbacks=[];
const generationPolicy=legacy?undefined:campaignFortressRedistribution.version;
const file=url=>url.slice(2).split('?')[0];
const diskMissing=new Set();
const missingDigests=new Set();
const inspect=art=>{
  for(const url of [art.background,art.thumbnail,art.materials.surface,art.materials.geology,art.materials.grass].filter(Boolean)){
    const name=file(url);
    if(!exists(name))diskMissing.add(name);
    if(!checksums.has(name))missingDigests.add(name);
  }
};
for(const art of [...campaignArt.values(),...fortressEnvironmentArt.values()])inspect(art);
const union=(entry,...values)=>values.forEach(value=>entry.add(value));
for(const seed of seeds){
  const start=performance.now();
  const plan=planCampaignArtwork(seed,campaignGalaxy.sectors,phase3Forces,generationPolicy);
  const elapsedMs=performance.now()-start;
  if(plan.shortages)shortages.push({seed,groups:plan.shortages});
  const allArt=new Set(), allStandardArt=new Set(), allFortressArt=new Set(), standardContent=new Set(), availableByMission=[], crossSector=new Map(), distinctByBiome={};
  let standard=0,fortress=0,within=0;
  for(const definition of campaignGalaxy.sectors){
    const sector=generateSector(seed,definition,phase3Forces,true,plan,undefined,generationPolicy);
    const sectorArt=new Set();
    for(const [index,mission] of sector.missions.entries()){
      const stage=definition.stages.find(stage=>stage.id===mission.id)??definition.stages[index];
      const site=stage.sites.find(site=>site.id===mission.siteId);
      const planet=sector.planets.find(body=>body.id===mission.planetId);
      const art=(mission.fortress?fortressEnvironmentForMission(sector,mission,planet,plan):mission.artwork)??environmentDefinitions[planet.biome].id;
      if(sectorArt.has(art)){
        within++;
        if(seed===291)(examples[sector.id]??=[]).push({id:mission.id,art});
      }
      sectorArt.add(art);
      allArt.add(art);
      add(use,art);
      (crossSector.get(art)??crossSector.set(art,new Set()).get(art)).add(sector.id);
      if(mission.fortress){
        fortress++;
        allFortressArt.add(art);
        const options=fortressEnvironmentCandidates(sector,mission,planet);
        if(!options.includes(art))fortressFallbacks.push({seed,mission:mission.id,art,options:options.length});
        continue;
      }
      standard++;
      allStandardArt.add(art);
      const environment=environmentArtwork(planet.biome,art);
      inspect(environment);
      standardContent.add(checksums.get(file(environment.background))??file(environment.background));
      const options=environmentProfileChoices(site,planet,sector.planets,false,
        [[planet.visual.profile,planetVisualProfiles[planet.visual.profile]]]).get(planet.visual.profile)??[];
      if(!options.includes(art)||!compatiblePlanetEnvironment(planet,mission,sector))
        mismatches.push({seed,mission:mission.id,art,profile:planet.visual.profile,purpose:environmentRolesFor(site),
          celestial:environmentSkyFits(environment,planet,sector.planets)});
      availableByMission.push(options);
      const byBiome=distinctByBiome[planet.biome]??=[];
      byBiome.push(options);
      const biome=biomes[planet.biome]??={total:0,arts:new Set(),matchingDeficit:0,maxDeficit:0};
      biome.total++;
      biome.arts.add(art);
      add(profiles,planet.visual.profile);
      const role=environmentRolesFor(site).join('/');
      const record=roles[role]??={total:0,arts:new Set(),single:0};
      record.total++;
      record.arts.add(art);
      if(options.length===1)record.single++;
      if(options.length<=2){
        const gap=gaps[planet.visual.profile+' / '+role]??={count:0,examples:new Set(),eligible:new Set()};
        gap.count++;
        if(gap.examples.size<3)gap.examples.add(planet.name);
        union(gap.eligible,...options);
      }
    }
  }
  const shared=[...crossSector.values()].filter(owners=>owners.size>1);
  for(const [biome,options] of Object.entries(distinctByBiome)){
    const deficit=options.length-matchCampaignArtwork(options,keyFor).size;
    biomes[biome].matchingDeficit+=deficit;
    biomes[biome].maxDeficit=Math.max(biomes[biome].maxDeficit,deficit);
  }
  metrics.push({seed,standard,fortress,unique:allArt.size,uniqueStandard:allStandardArt.size,uniqueFortress:allFortressArt.size,within,
    crossSectorAssets:shared.length,crossSectorRepeats:shared.reduce((sum,owners)=>sum+owners.size-1,0),
    elapsedMs,duplicateIds:standard-allStandardArt.size,duplicateContent:standard-standardContent.size,
    standardMissing:standard-matchCampaignArtwork(availableByMission,keyFor).size});
}
const serialize=record=>Object.fromEntries(Object.entries(record).map(([key,value])=>[key,
  Object.fromEntries(Object.entries(value).map(([name,item])=>[name,item instanceof Set?[...item].sort():item]))]));
const compatibleByBiome=Object.fromEntries([...campaignArtByBiome].map(([id,art])=>[id,art.map(entry=>entry.id)]));
const compatibleByProfile=Object.fromEntries(Object.entries(planetVisualProfiles).map(([id,profile])=>[id,profile.surface]));
({registered:campaignArt.size,registeredFortress:fortressEnvironmentArt.size,compatibleByBiome,compatibleByProfile,shortages,mismatches,fortressFallbacks,
  missingFiles:[...diskMissing].sort(),missingDigests:[...missingDigests].sort(),usedDedicated:[...campaignArt.keys()].filter(id=>use[id]).sort(),
  unusedDedicated:[...campaignArt.keys()].filter(id=>!use[id]).sort(),
  unusedFortress:[...fortressEnvironmentArt.keys()].filter(id=>!use[id]).sort(),use,metrics,biomes:serialize(biomes),
  roles:serialize(roles),gaps:serialize(gaps),profiles,repeatExamples291:examples});
`,context);
console.log(JSON.stringify(report,null,2));
