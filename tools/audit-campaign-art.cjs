'use strict';

const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const definitions=['01','02'].flatMap(id=>require('../assets/campaign/sector-story-library-'+id+'.json').sectors);
const seeds=[0,1,57,147,291,2026,41271,4294967295,
  ...Array.from({length:24},(_,index)=>Math.imul(index+1,0x9e3779b9)>>>0)];
const context=vm.createContext({console,URLSearchParams,location:{search:''},definitions,seeds});
for(const name of ['environment-catalog','config','force-registry','combat-balance','campaign-mission-art',
  'campaign-objectives','voice-clips','story','campaign-content','sector-campaign','strategic-chart',
  'ground-vehicles','aircraft','missions','campaign-regions'])
  vm.runInContext(fs.readFileSync(path.join(root,'js',name+'.js'),'utf8'),context,{filename:name});
const report=vm.runInContext(`
campaignGalaxy.sectors.push(...definitions);
const add=(map,key)=>map[key]=(map[key]??0)+1;
const metrics=[], use={}, biomes={}, roles={}, profiles={}, examples={}, gaps={};
const maximumDistinct=options=>{
  const occupied=new Map();
  function place(index,visited){
    for(const art of options[index]){
      if(visited.has(art))continue;
      visited.add(art);
      if(!occupied.has(art)||place(occupied.get(art),visited)){
        occupied.set(art,index);
        return true;
      }
    }
    return false;
  }
  for(let index=0;index<options.length;index++)place(index,new Set());
  return occupied;
};
const union=(entry,...values)=>values.forEach(value=>entry.add(value));
for(const seed of seeds){
  const allArt=new Set(), allStandardArt=new Set(), availableByMission=[], crossSector=new Map(), distinctByBiome={};
  let standard=0,fortress=0,within=0;
  for(const definition of campaignGalaxy.sectors){
    const sector=generateSector(seed,definition,phase3Forces,true);
    const sectorArt=new Set();
    for(const [index,mission] of sector.missions.entries()){
      const site=definition.stages[index].sites.find(site=>site.id===mission.siteId);
      const planet=sector.planets.find(body=>body.id===mission.planetId);
      const art=mission.fortress?'fortress-khepri':mission.artwork??environmentDefinitions[planet.biome].id;
      if(sectorArt.has(art)){
        within++;
        if(seed===291)(examples[sector.id]??=[]).push({id:mission.id,art});
      }
      sectorArt.add(art);
      allArt.add(art);
      add(use,art);
      (crossSector.get(art)??crossSector.set(art,new Set()).get(art)).add(sector.id);
      if(mission.fortress){fortress++;continue;}
      standard++;
      allStandardArt.add(art);
      const options=environmentProfileChoices(site,planet,sector.planets,false,
        [[planet.visual.profile,planetVisualProfiles[planet.visual.profile]]]).get(planet.visual.profile)??[];
      if(!options.includes(art))throw Error('Generated assignment violates its profile: '+mission.id);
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
    const deficit=options.length-maximumDistinct(options).size;
    biomes[biome].matchingDeficit+=deficit;
    biomes[biome].maxDeficit=Math.max(biomes[biome].maxDeficit,deficit);
  }
  metrics.push({seed,standard,fortress,unique:allArt.size,uniqueStandard:allStandardArt.size,within,
    crossSectorAssets:shared.length,crossSectorRepeats:shared.reduce((sum,owners)=>sum+owners.size-1,0),
    standardMissing:standard-maximumDistinct(availableByMission).size});
}
const serialize=record=>Object.fromEntries(Object.entries(record).map(([key,value])=>[key,
  Object.fromEntries(Object.entries(value).map(([name,item])=>[name,item instanceof Set?[...item].sort():item]))]));
({registered:campaignArt.size,usedDedicated:[...campaignArt.keys()].filter(id=>use[id]).sort(),
  unusedDedicated:[...campaignArt.keys()].filter(id=>!use[id]).sort(),use,metrics,biomes:serialize(biomes),
  roles:serialize(roles),gaps:serialize(gaps),profiles,repeatExamples291:examples});
`,context);
console.log(JSON.stringify(report,null,2));
