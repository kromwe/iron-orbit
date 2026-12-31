'use strict';

// Stable content IDs and a versioned generation snapshot keep existing campaigns independent
// of later additions to the catalog. Biomes and factions resolve against the shared registries.
const sectorGenerationVersion = 1;
function sectorRandom(seed) {
  let value=seed>>>0;
  return ()=>{
    value=(value+0x6d2b79f5)>>>0;
    let mixed=Math.imul(value^(value>>>15),value|1);
    mixed^=mixed+Math.imul(mixed^(mixed>>>7),mixed|61);
    return ((mixed^(mixed>>>14))>>>0)/4294967296;
  };
}

function planetVisualIdentity(sectorSeed, site) {
  let seed=sectorSeed>>>0;
  for(const char of site.id)seed=Math.imul(seed^char.charCodeAt(0),16777619)>>>0;
  const profiles=Object.entries(planetVisualProfiles).filter(([,profile])=>profile.biome===site.biome);
  const compatible=profiles.find(([id])=>id===site.profile)??profiles.find(([,profile])=>!profile.bound);
  return {seed,profile:compatible?.[0]};
}

function planetVisual(sector, planet) {
  const identity=planet.visual??planetVisualIdentity(sector.seed,planet);
  return {...planetVisualProfiles[identity.profile],...identity};
}

function environmentSkyFits(art,planet,planets) {
  if(!art?.satellites&&!art?.ringedSatellite&&!art?.parentClass&&!art?.parentBiome&&!art?.parentProfile)return true;
  if(art.satellites||art.ringedSatellite){
    const moons=planets.filter(body=>body.kind==='moon'&&body.systemId===planet.systemId&&body.parentId===planet.id);
    if(moons.length<(art.satellites??1)||art.ringedSatellite&&!moons.some(moon=>moon.rings===true))return false;
  }
  if(art.parentClass||art.parentBiome||art.parentProfile){
    if(planet.kind!=='moon')return false;
    const parent=planets.find(body=>body.id===planet.parentId&&body.systemId===planet.systemId&&body.kind==='planet');
    if(!parent)return false;
    if(art.parentBiome&&parent.biome!==art.parentBiome)return false;
    if(art.parentProfile&&(parent.visual?.profile??parent.profile)!==art.parentProfile)return false;
    if(art.parentClass==='ringed')return parent.rings===true;
    if(art.parentClass&&parent.celestialClass!==art.parentClass)return false;
  }
  return true;
}

function compatiblePlanetEnvironment(planet, mission, sector) {
  const visual=planetVisual(sector,planet);
  if(!visual.profile||visual.biome!==planet.biome)return false;
  if(mission.fortress)return visual.fortress===true||
    (sector.generationPolicy===campaignFortressRedistribution.version &&
      campaignFortressRedistribution.missions.some(entry=>entry.missionId===mission.id&&entry.site.profile===visual.profile));
  const id=mission.artwork??environmentDefinitions[planet.biome].id;
  const art=campaignArt.get(id);
  const strict=sector.artworkRules===1||art?.roles;
  return visual.surface.includes(id)&&(!strict||environmentSkyFits(art??baseCampaignSkies[id],planet,sector.planets));
}

const strategicEnvironmentRoles={
  agriculture:['agricultural'],
  mining:['mining','rare-minerals','technology-resources'],
  research:['scientific-research','research','communications','technology-recovery'],
  refining:['fuel-production'],
  transport:['trade','transportation','blockade'],
  power:['energy-production','power-generation','infrastructure'],
  open:['open-terrain','patrol','recon','route-clearing']
};

function environmentRolesFor(site) {
  const tags=site.tags??[];
  if(site.environmentRoles)return site.environmentRoles;
  const specific=Object.entries(strategicEnvironmentRoles).filter(([,values])=>values.some(tag=>tags.includes(tag)));
  if(specific.length)return specific.map(([role])=>role);
  return [tags.includes('industrial')?'industry':'civilian'];
}

function environmentProfileChoices(site,planet,bodies,fortress,profiles,expanded=true) {
  const roles=environmentRolesFor(site);
  return new Map(profiles.flatMap(([id,profile])=>{
    if(fortress)return (site.profile ? site.profile===id : profile.fortress)?[[id,[]]]:[];
    if(site.profile&&site.profile!==id)return [];
    const surfaces=profile.surface.filter(artId=>{
      const art=campaignArt.get(artId);
      if(!art)return environmentSkyFits(baseCampaignSkies[artId],planet,bodies);
      if(!expanded&&art.allocationOnly)return false;
      if(art.roles&&!art.roles.some(role=>roles.includes(role)))return false;
      if(art.requiresPurpose&&!art.purpose.some(tag=>site.tags.includes(tag)))return false;
      if(profile.bound&&!art.roles&&!site.profile&&!art.purpose.some(tag=>site.tags.includes(tag)))return false;
      return environmentSkyFits(art,planet,bodies);
    });
    return surfaces.length?[[id,surfaces]]:[];
  }));
}

function sectorRolls(seed,definition,registry) {
  const random=sectorRandom(seed);
  const pick=list=>list[Math.floor(random()*list.length)];
  const available=[...new Set(definition.factions)].filter(id=>fieldableFaction(registry,id));
  const seededOccupier=pick(available);
  const occupier=available.includes(definition.occupation)?definition.occupation:seededOccupier;
  const rival=pick(available.filter(id=>id!==occupier));
  return {occupier,rival,mission(stage){
    return {site:pick(stage.sites),artRoll:stage.fortress?null:random(),briefRoll:random(),mechs:pick(stage.mechs)};
  },name:()=>pick(definition.names)};
}

// A location on the galactic chart needs ownership and a seeded name. It
// doesn't need to generate visual identities, terrain choices or briefings.
function previewSector(seed,definition,registry,includeThreat=false,territorial=false,generationPolicy) {
  if(generationPolicy)definition=campaignGenerationDefinition(definition,generationPolicy);
  const rolls=sectorRolls(seed,definition,registry);
  const territory=territorial?campaignTerritorialAssignment(seed,definition,registry,generationPolicy):null;
  let contested=false;
  const present=new Set(), missions=[];
  for(const [index,stage] of definition.stages.entries()){
    const {site,mechs}=rolls.mission(stage);
    const forces=territory?campaignTerritorialForces(stage,territory,definition.factions,index,seed,definition.id):
      campaignMissionForces(stage,rolls.occupier,rolls.rival,definition.factions,index);
    if(includeThreat){
      const mission={id:definition.id+'/'+stage.id,biome:site.biome,siteId:site.id,title:stage.title,objective:stage.objective,mechs,fortress:Boolean(stage.fortress),operation:stage.operation,...(stage.fortressArchetype?{fortressArchetype:stage.fortressArchetype}:{}),...forces};
      if(territory)mission.regional=campaignRegionalPlan(mission,index+1,site.biome,territory,seed,generationPolicy);
      missions.push(mission);
    }
    for(const id of forces.factions)if(id!==(territory?.occupier??rolls.occupier))present.add(id);
    if(forces.factions.length>1&&(!forces.participants||forces.participants.every(record=>record.relation==='hostile')))contested=true;
  }
  if(territory&&typeof reviseCampaignVehiclePlans==='function')reviseCampaignVehiclePlans(missions,seed);
  if(generationPolicy&&territory&&missions.length)balanceCampaignSectorEncounters(missions,mission=>mission.biome,territory.tier,seed);
  const owner=territory?.occupier??rolls.occupier;
  const control={owner,status:contested?'Contested':registry.relationship('player',owner)==='allied'?'Allied':'Occupied',
    presence:[...present]};
  return {id:definition.id,name:rolls.name(),chart:definition.chart,
    ...(territory?{territory}:{}),...(includeThreat?{missions,completed:[],...(generationPolicy?{seed}:{})}:{}),
    control:territory?campaignTerritoryControl({territory},control):control};
}

function campaignMissionForces(stage,occupier,rival,available,index){
  const assignment=stage.assistance;
  const opposition=index>=2&&!stage.fortress&&rival&&stage.rivalEncounter!==false?[occupier,rival]:[occupier];
  if(!assignment||stage.fortress)return {factions:opposition};
  const partner=assignment.faction??rival;
  if(typeof fieldableFaction==='function'&&partner&&!fieldableFaction(phase3Forces,partner))return {factions:opposition};
  const enemy=occupier===partner?available.find(id=>id!==partner&&fieldableFaction(phase3Forces,id)):occupier;
  if(!enemy||!partner)return {factions:opposition};
  return {owner:enemy,securedBy:assignment.securedBy==='independent'?null:'player',
    factions:[enemy,partner],factionStance:assignment.stance==='friendly'?'hostile':assignment.factionStance??'neutral',
    participants:[{id:enemy,relation:'hostile',reason:assignment.opposition},
      {id:partner,relation:assignment.stance,reason:assignment.reason,
        ...(assignment.displayName?{displayName:assignment.displayName}:{})}]};
}

function validCampaignParticipants(mission){
  if(mission.participants===undefined)return true;
  if(mission.fortress||!Array.isArray(mission.participants)||!mission.participants.length||
    !['hostile','neutral','friendly'].includes(mission.factionStance))return false;
  const ids=new Set();
  for(const participant of mission.participants){
    if(!participant||ids.has(participant.id)||!mission.factions.includes(participant.id)||
      !['hostile','neutral','friendly'].includes(participant.relation)||
      typeof participant.reason!=='string'||participant.reason.length>180||
      participant.displayName!==undefined&&!phase3Forces.faction(participant.id)?.localNames?.includes(participant.displayName))return false;
    ids.add(participant.id);
  }
  return ids.size===mission.factions.length&&
    mission.participants.some(record=>record.id===mission.owner&&record.relation==='hostile')&&
    (mission.securedBy==='player'||mission.securedBy===null||mission.factions.includes(mission.securedBy));
}

function campaignFactionRelation(one,two,mission){
  if(!mission?.participants)return undefined;
  if(one&&one===two)return 'friendly';
  if(!one||!two)return mission.participants.find(participant=>participant.id===(one??two))?.relation;
  return mission.participants.some(record=>record.id===one)&&mission.participants.some(record=>record.id===two)
    ?mission.factionStance:undefined;
}

const campaignArtworkPlanVersion=1;

// An augmenting path can reassign an earlier mission to free its panorama.
// Candidates in the same visual family share a single allocation slot.
function matchCampaignArtwork(options,keyFor){
  const occupied=new Map(), order=options.map((_,index)=>index);
  order.sort((a,b)=>options[a].length-options[b].length);
  const augment=(index,seen)=>{
    for(const artwork of options[index]){
      const key=keyFor(artwork);
      if(seen.has(key))continue;
      seen.add(key);
      const conflict=occupied.get(key);
      if(!conflict||augment(conflict.index,seen)){
        occupied.set(key,{index,artwork});
        return true;
      }
    }
    return false;
  };
  for(const index of order)augment(index,new Set());
  return new Map([...occupied.values()].map(({index,artwork})=>[index,artwork]));
}

function allocateCampaignArtwork(groups,seed,keyFor,maxEvaluations=3000){
  const random=sectorRandom(seed);
  const count=groups.reduce((total,group)=>total+group.missions.length,0);
  const assignment=groups.map(group=>Math.max(0,group.choices.findIndex(choice=>choice.profile===group.planet.visual.profile)));
  const optionsFor=choices=>groups.flatMap((group,index)=>group.choices[choices[index]].options);
  let best=assignment.slice(), match=matchCampaignArtwork(optionsFor(best),keyFor), evaluated=1, exhausted=false;
  const check=choices=>{
    evaluated++;
    const result=matchCampaignArtwork(optionsFor(choices),keyFor);
    if(result.size>match.size){
      best=choices.slice();
      match=result;
    }
    return result.size;
  };
  const flexible=groups.map((_,index)=>index).filter(index=>groups[index].choices.length>1);
  // Stop as soon as we have a witness. On a future larger catalogue, cap the
  // work independently of the number of possible profile combinations.
  for(let pass=0;pass<8&&match.size<count&&evaluated<maxEvaluations;pass++){
    const choices=pass?groups.map(group=>Math.floor(random()*group.choices.length)):assignment.slice();
    let current=pass?check(choices):match.size;
    while(current<count&&evaluated<maxEvaluations){
      let improved=current, next;
      for(const index of flexible){
        const before=choices[index];
        for(let choice=0;choice<groups[index].choices.length&&evaluated<maxEvaluations;choice++){
          if(choice===before)continue;
          choices[index]=choice;
          const size=check(choices);
          if(size>improved){improved=size;next=[index,choice];}
          if(size===count)break;
        }
        choices[index]=before;
        if(improved===count)break;
      }
      if(!next)break;
      choices[next[0]]=next[1];
      current=improved;
    }
  }
  if(match.size<count){
    // Prove shortages with an optimistic bound, then search profile choices
    // exactly where needed. Report a budget limit separately from exhaustion.
    const union=groups.map(group=>group.missions.map((_,index)=>
      [...new Set(group.choices.flatMap(choice=>choice.options[index]))]));
    const search=(depth,choices)=>{
      if(match.size===count)return;
      if(evaluated>=maxEvaluations){exhausted=true;return;}
      if(depth===flexible.length){check(choices);return;}
      const undecided=new Set(flexible.slice(depth));
      const optimistic=groups.flatMap((group,index)=>undecided.has(index)?union[index]:group.choices[choices[index]].options);
      evaluated++;
      if(matchCampaignArtwork(optimistic,keyFor).size<=match.size)return;
      const index=flexible[depth];
      for(let choice=0;choice<groups[index].choices.length&&!exhausted&&match.size<count;choice++){
        choices[index]=choice;
        search(depth+1,choices);
      }
    };
    search(0,best.slice());
  }
  const options=optionsFor(best);
  const missionIds=groups.flatMap(group=>group.missions);
  const shortages=missionIds.flatMap((mission,index)=>match.has(index)?[]:[{mission,candidates:options[index]}]);
  return {profiles:Object.fromEntries(groups.map((group,index)=>[group.planet.id,group.choices[best[index]].profile])),
    missions:Object.fromEntries(missionIds.map((mission,index)=>[mission,match.get(index)??options[index][0]])),
    shortages,evaluated,exhausted};
}

function preserveCampaignArtwork(worlds,legacy,lock=true) {
  if(!legacy)return worlds;
  return worlds.map(group=>{
    const previous=legacy.profiles[group.planet.id];
    const profile=group.choices.find(choice=>choice.profile===previous);
    if(!profile)return group;
    const options=profile.options.map((choices,index)=>{
      const id=legacy.missions[group.missions[index]];
      if(!choices.includes(id))return choices;
      return lock?[id]:[id,...choices.filter(choice=>choice!==id)];
    });
    const choices=lock?[{profile:previous,options}]:group.choices.map(choice=>
      choice===profile?{profile:previous,options}:choice);
    return {...group,planet:{...group.planet,visual:{...group.planet.visual,profile:previous}},choices};
  });
}

function planCampaignArtwork(seed,definitions,registry,generationPolicy){
  const legacy=generationPolicy?planCampaignArtwork(seed,definitions,registry):null;
  const groups=[];
  // Territorial rules change opponents and briefing intelligence, while
  // the seeded site and astronomical rolls are shared with older saves.
  const sectors=definitions.map(definition=>generateSector(seed,definition,registry,false,undefined,groups,generationPolicy));
  const byBiome=new Map();
  for(const group of groups){
    const biome=group.planet.biome;
    if(!byBiome.has(biome))byBiome.set(biome,[]);
    byBiome.get(biome).push(group);
  }
  const plan={version:campaignArtworkPlanVersion,profiles:{},missions:{}};
  const keyFor=id=>campaignArt.get(id)?.visualFamily??id;
  for(const [biome,worlds] of byBiome){
    // Seed candidate preference without using the gameplay RNG.
    const random=sectorRandom(seed^worlds[0].planet.visual.seed);
    for(const world of worlds)for(const choice of world.choices){
      choice.options=choice.options.map(options=>{
        const start=Math.floor(random()*options.length);
        return [...options.slice(start),...options.slice(0,start)];
      });
    }
    const preferred=preserveCampaignArtwork(worlds,legacy);
    const first=allocateCampaignArtwork(preferred,seed,keyFor);
    const result=first.shortages.length&&legacy ?
      allocateCampaignArtwork(preserveCampaignArtwork(worlds,legacy,false),seed,keyFor) : first;
    Object.assign(plan.profiles,result.profiles);
    Object.assign(plan.missions,result.missions);
    if(result.shortages.length){
      (plan.shortages??=[]).push({biome,reason:result.exhausted?'profile search budget':'compatible artwork shortage',
        missions:result.shortages});
    }
  }
  if(typeof allocateFortressEnvironments==='function')plan.fortresses=allocateFortressEnvironments(sectors,plan);
  if(plan.shortages)console.warn('Campaign artwork allocation',seed,plan.shortages);
  return plan;
}

function validCampaignArtworkPlan(plan){
  if(plan===undefined)return true;
  const validMap=map=>map&&typeof map==='object'&&!Array.isArray(map);
  if(!plan||plan.version!==campaignArtworkPlanVersion||!validMap(plan.profiles)||!validMap(plan.missions))return false;
  const bases=new Set(Object.values(environmentDefinitions).map(art=>art.id));
  return Object.values(plan.profiles).every(profile=>Object.hasOwn(planetVisualProfiles,profile))&&
    Object.values(plan.missions).every(id=>campaignArt.has(id)||bases.has(id))&&
    (plan.fortresses===undefined||typeof fortressEnvironmentArt!=='undefined'&&validMap(plan.fortresses)&&
      Object.values(plan.fortresses).every(id=>fortressEnvironmentArt.has(id)))&&
    (plan.shortages===undefined||Array.isArray(plan.shortages));
}

function campaignGenerationDefinition(definition, policy) {
  if(policy!==campaignFortressRedistribution.version)return definition;
  const {missions,removeOperationAssignments,pinStandardSiteProfiles}=campaignFortressRedistribution;
  const operations={...(definition.operations??campaignOperationAssignments[definition.id]??{})};
  for(const rule of removeOperationAssignments.filter(rule=>rule.sector===definition.id)){
    if(operations[rule.stage]!==rule.expectedAnchor)throw Error('Unexpected operation anchor '+rule.stage);
    delete operations[rule.stage];
  }
  const stages=definition.stages.map(stage=>{
    const id=definition.id+'/'+stage.id;
    const siege=missions.find(entry=>entry.missionId===id);
    if(siege){
      if(!stage.fortress||stage.system!==siege.system||stage.sites.length!==1)throw Error('Invalid fortress revision '+id);
      const site={...stage.sites[0],...siege.site};
      if(site.kind!=='moon')delete site.parent;
      return {...stage,sites:[site]};
    }
    const pin=pinStandardSiteProfiles.find(entry=>entry.missionId===id);
    return pin?{...stage,sites:stage.sites.map(site=>site.id===pin.siteId?{...site,profile:pin.profile}:site)}:stage;
  });
  return {...definition,operations,stages};
}

function generateSector(seed, definition, registry,territorial=false,artworkPlan,collectArtwork,generationPolicy) {
  definition=campaignGenerationDefinition(definition,generationPolicy);
  const rolls=sectorRolls(seed,definition,registry);
  const territory=territorial?campaignTerritorialAssignment(seed,definition,registry,generationPolicy):null;
  const {occupier,rival}=territory??rolls;
  const presence=(territory?[occupier]:[occupier,rival]).filter(Boolean);
  const visualFamilies=new Set();
  const missionSystems=new Set(definition.stages.map(stage=>stage.system));
  const systems=definition.systems.filter(system=>missionSystems.has(system.id))
    .map(system=>({...system,id:definition.id+'/'+system.id}));
  const planets=new Map(),missions=[];
  const stages=definition.stages.map((stage,index)=>({stage,index,...rolls.mission(stage)}));
  const stagesById=new Map(stages.map(entry=>[entry.stage.id,entry]));
  const operations=definition.operations??campaignOperationAssignments[definition.id]??{};
  const planned=stages.map(entry=>{
    const {stage,site}=entry;
    const anchor=stagesById.get(operations[stage.id]);
    if(Object.hasOwn(operations,stage.id)&&(!anchor||anchor.site.biome!==site.biome||
      (anchor.stage.system!==stage.system&&(site.kind==='moon'||anchor.site.kind==='moon'))))
      throw Error('Incompatible campaign operation assignment for '+definition.id+'/'+stage.id);
    const world=anchor?.site??site;
    const systemId=definition.id+'/'+(anchor?.stage.system??stage.system),planetId=systemId+'/'+world.id;
    if(!planets.has(planetId))planets.set(planetId,{id:planetId,systemId,name:world.name,kind:world.kind,
      biome:world.biome,owner:occupier,contested:false,
      ...(world.parent?{parentId:systemId+'/'+world.parent}:{}),...(generationPolicy&&world.profile?{profile:world.profile}:{}),...(world.orbit?{orbit:world.orbit}:{}),
      ...(world.rings?{rings:true}:{}),...(world.celestialClass?{celestialClass:world.celestialClass}:{}),
      ...(world.operations?{operations:world.operations}:{})});
    return {...entry,planetId,world};
  });
  if(systems.some(system=>!planned.some(entry=>planets.get(entry.planetId).systemId===system.id)))
    throw Error('Campaign operation assignment leaves a playable system empty in '+definition.id);
  const groups=new Map();
  for(const entry of planned){
    if(!groups.has(entry.planetId))groups.set(entry.planetId,[]);
    groups.get(entry.planetId).push(entry);
  }
  const bodies=[...planets.values()];
  for(const [id,entries] of groups){
    const planet=planets.get(id);
    const profiles=Object.entries(planetVisualProfiles).filter(([,profile])=>profile.biome===planet.biome);
    for(const entry of entries){
      entry.choices=environmentProfileChoices(entry.site,planet,bodies,entry.stage.fortress,profiles,Boolean(artworkPlan));
    }
    const shared=new Set(profiles.map(([key])=>key).filter(key=>entries.every(entry=>entry.choices.has(key))));
    for(const entry of entries)for(const key of entry.choices.keys())if(!shared.has(key))entry.choices.delete(key);
    if(!shared.size)throw Error('No compatible battlefield and orbital profile for '+id);
    if(collectArtwork){
      const standard=entries.filter(entry=>!entry.stage.fortress);
      if(standard.length){
        const expanded=entries.map(entry=>environmentProfileChoices(entry.site,planet,bodies,entry.stage.fortress,profiles));
        const choices=profiles.flatMap(([profile])=>expanded.every(options=>options.has(profile))?
          [{profile,options:entries.flatMap((entry,index)=>entry.stage.fortress?[]:[expanded[index].get(profile)])}]:[]);
        collectArtwork.push({planet,missions:standard.map(({stage})=>definition.id+'/'+stage.id),choices});
      }
    }
  }
  let composition,sky;
  for(const {stage,index,planetId,site,world,artRoll,briefRoll,mechs,choices} of planned){
    const planet=planets.get(planetId);
    const profile=planet.visual?.profile??artworkPlan?.profiles[planetId];
    const options=profile&&choices.has(profile)?[[profile,choices.get(profile)]]:[...choices];
    const compatible=[...new Set(options.flatMap(([,assets])=>assets))];
    const skyOf=artId=>planetVisualProfiles[options.find(([,assets])=>assets.includes(artId))?.[0]]?.sky;
    const assigned=artworkPlan?.missions[definition.id+'/'+stage.id];
    const artwork=stage.fortress?null:compatible.includes(assigned)?assigned:
      chooseCampaignEnvironment(site.biome,site.tags,visualFamilies,artRoll,compatible,composition,skyOf,sky);
    if(!planet.visual){
      const profile=stage.fortress?options[0][0]:options.find(([,assets])=>assets.includes(artwork))[0];
      planet.visual={...planetVisualIdentity(seed,{...world,id:planetId}),profile};
    }
    if(!stage.fortress){
      const environment=environmentArtwork(site.biome,artwork);
      visualFamilies.add(environment.visualFamily??environment.id);
      composition=environment.composition;
      sky=planetVisualProfiles[planet.visual.profile].sky;
    }
    const previous=missions.at(-1)?.briefing.text;
    const {category,variant:briefing,text}=selectMissionVoiceBriefing(site,briefRoll,previous);
    const forces=territory?campaignTerritorialForces(stage,territory,definition.factions,index,seed,definition.id):
      campaignMissionForces(stage,occupier,rival,definition.factions,index);
    // A mixed-assistance encounter uses its authored occupying faction.
    if(forces.participants&&!missions.some(mission=>mission.planetId===planetId))planet.owner=forces.owner;
    if(forces.factions.length>1&&(!forces.participants||forces.participants.every(record=>record.relation==='hostile')))
      planet.contested=true;
    for(const id of forces.factions)if(!presence.includes(id))presence.push(id);
    const mission={id:definition.id+'/'+stage.id,planetId,siteId:site.id,title:stage.title,objective:stage.objective,
      fortress:Boolean(stage.fortress),...forces,mechs,artwork,
      ...(stage.fortressArchetype?{fortressArchetype:stage.fortressArchetype}:{}),...(stage.base?{base:true}:{}),...(stage.finalAssault?{finalAssault:true}:{}),
      ...(stage.prerequisites?{prerequisites:{...stage.prerequisites,
        ...(stage.prerequisites.objectives?{objectives:stage.prerequisites.objectives.map(id=>definition.id+'/'+id)}:{})}}:{}),
      ...(stage.operation?{operation:JSON.parse(JSON.stringify(stage.operation))}:{}),...(stage.aftermath?{aftermath:stage.aftermath}:{}),briefing:{category,variant:briefing,text}};
    if(territory)mission.regional=campaignRegionalPlan(mission,index+1,site.biome,territory,seed,generationPolicy);
    missions.push(mission);
  }
  if(territory&&typeof reviseCampaignVehiclePlans==='function')
    reviseCampaignVehiclePlans(missions,seed,undefined,mission=>planets.get(mission.planetId)?.biome);
  if(generationPolicy&&territory)balanceCampaignSectorEncounters(missions,mission=>planets.get(mission.planetId).biome,territory.tier,seed);
  return {version:sectorGenerationVersion,...(generationPolicy?{generationPolicy}:{}),operationAssignments:1,artworkRules:1,seed:seed>>>0,galaxyId:campaignGalaxy.id,id:definition.id,name:rolls.name(),
    ...(territory?{territory}:{}),synopsis:definition.synopsis,...(definition.archetype?{archetype:definition.archetype,outcome:definition.outcome}:{}),
    chart:definition.chart,systems,planets:[...planets.values()],missions,presence,completed:[],liberated:false};
}

function migrateCampaignOperations(run,activeUnit) {
  if(!run?.sector)return;
  // A saved sector is a world snapshot. Freezing older bindings preserves the
  // original battlefield, mission order and keys used by refits and rewards.
  // Generation of any subsequently entered sector uses the new catalog.
  for(const sector of [run.sector,...(run.sectorArchive??[])]){
    sector.operationAssignments??=0;
    if(typeof reviseCampaignVehiclePlans!=='function'||sector.liberated||run.progression?.terminal)continue;
    const excluded=new Set(sectorResolution(sector));
    if(activeUnit&&sector===run.sector&&sector.missions[round-1])excluded.add(sector.missions[round-1].id);
    const worlds=new Map(sector.planets.map(planet=>[planet.id,planet.biome]));
    reviseCampaignVehiclePlans(sector.missions,sector.seed,excluded,mission=>worlds.get(mission.planetId));
  }
  migratePlanetaryRoster(run);
  migrateCampaignInventories(run,activeUnit);
  discardDestroyedCampaignChassis(run);
  if(typeof migrateCampaignProgression==='function')migrateCampaignProgression(run);
}

function validSectorCheckpoint(state) {
  const sector=state.campaign?.sector;
  if (!sector) return true; // Legacy chapter campaigns keep their original route and progress.
  const policy=state.campaign.generationPolicy;
  if(policy!==undefined&&(policy!==campaignFortressRedistribution.version||sector.generationPolicy!==policy))return false;
  if(!validCampaignArtworkPlan(state.campaign.artworkPlan)||
    typeof validCampaignProgression==='function'&&!validCampaignProgression(state.campaign))return false;
  if(state.tutorialBattle){
    const first=sector.missions[0];
    return Boolean(state.campaign.progression?.tutorial==='briefing'&&state.units?.[0]?.t===0&&
      state.round===1&&!state.mission&&state.biome==='Highlands'&&
      validSectorCheckpoint({mode:'campaign',campaign:state.campaign,round:1,
        biome:state.campaign.route[0],mission:first?.fortress?{}:null}));
  }
  const ids=(records)=>Array.isArray(records)&&records.every(record=>typeof record?.id==='string')&&
    new Set(records.map(record=>record.id)).size===records.length;
  const factionIds=ids=>Array.isArray(ids)&&ids.length>0&&new Set(ids).size===ids.length&&
    ids.every(id=>fieldableFaction(phase3Forces,id));
  if(state.campaign.territorialRules!==undefined&&
    (typeof campaignTerritoryVersion==='undefined'||state.campaign.territorialRules!==campaignTerritoryVersion))return false;
  if(sector.territory!==undefined&&
    (typeof validCampaignTerritory!=='function'||!validCampaignTerritory(sector.territory)))return false;
  if (state.mode!=='campaign'||(typeof validCampaignRoster==='function'&&!validCampaignRoster(state.campaign))||sector.version!==sectorGenerationVersion||!Number.isInteger(sector.seed)||
      sector.seed<0||sector.seed>0xffffffff||!ids(sector.systems)||!ids(sector.planets)||!ids(sector.missions)||
      (state.campaign.liberatedSectors!==undefined&&(!Array.isArray(state.campaign.liberatedSectors)||
        state.campaign.liberatedSectors.some(id=>typeof id!=='string')||
        new Set(state.campaign.liberatedSectors).size!==state.campaign.liberatedSectors.length))||
      (state.campaign.sectorArchive!==undefined&&(!ids(state.campaign.sectorArchive)||
        state.campaign.sectorArchive.some(saved=>saved.id===sector.id||!ids(saved.planets)||
          !ids(saved.systems)||!ids(saved.missions)||!Array.isArray(saved.completed)||
          saved.completed.some(id=>!saved.missions.some(mission=>mission.id===id))||!validSectorResolution(saved))))||
      !factionIds(sector.presence)||sector.presence.length>3||!Array.isArray(sector.completed)||
      sector.completed.length>sector.missions.length||typeof sector.liberated!=='boolean'||
      sector.liberated!==((sector.resolved??sector.completed).length===sector.missions.length)||!validSectorResolution(sector)||
      state.campaign.length!==sector.missions.length||state.campaign.route.length!==sector.missions.length||
      !Array.isArray(state.campaign.environments)||state.campaign.environments.length!==sector.missions.length||
      !sector.missions[state.round-1]||
      new Set(sector.completed).size!==sector.completed.length||
      !sector.completed.every(id=>sector.missions.some(mission=>mission.id===id))) return false;
  if(typeof validPlanetaryOperations==='function'&&!validPlanetaryOperations(state.campaign))return false;
  const worldsById=new Map(sector.planets.map(planet=>[planet.id,planet]));
  const systemIds=new Set(sector.systems.map(system=>system.id));
  const completed=new Set(sectorResolution(sector));
  const openPlanets=new Set(sector.missions.filter(mission=>!completed.has(mission.id)).map(mission=>mission.planetId));
  // Completed history records what earlier versions actually permitted.
  // A legal in-battle checkpoint remains resumable if a gate changed later.
  if(!validSectorAssaultGraph(sector))return false;
  return sector.missions.every((mission,index)=>{
    const planet=worldsById.get(mission.planetId);
    return planet&&systemIds.has(planet.systemId)&&Object.hasOwn(environmentDefinitions,planet.biome)&&
      state.campaign.route[index]===planet.biome&&(!mission.artwork||
        environmentArtwork(planet.biome,mission.artwork).id===mission.artwork)&&
      mission.artwork===state.campaign.environments[index]&&
      (!planet.visual||(Number.isInteger(planet.visual.seed)&&planet.visual.seed>=0&&planet.visual.seed<=0xffffffff&&
        planet.visual.seed===planetVisualIdentity(sector.seed,planet).seed&&compatiblePlanetEnvironment(planet,mission,sector)))&&factionIds(mission.factions)&&
      mission.factions.length<=2&&mission.factions.every(id=>sector.presence.includes(id))&&
      (openPlanets.has(planet.id) ? Boolean(phase3Forces.faction(planet.owner)) :
        (planet.owner==='player'||planet.owner===null||Boolean(phase3Forces.faction(planet.owner))))&&
      validCampaignParticipants(mission)&&
      (mission.regional===undefined||typeof validCampaignRegionalPlan==='function'&&validCampaignRegionalPlan(mission))&&
      (!mission.operation||!mission.fortress&&typeof validObjectiveAssignment==='function'&&validObjectiveAssignment(mission.operation))&&
      typeof mission.fortress==='boolean'&&Number.isInteger(mission.mechs)&&mission.mechs>=0&&mission.mechs<=4&&
      typeof mission.briefing?.text==='string'&&mission.briefing.text.length<600&&
      Object.hasOwn(sectorVoiceBriefings,mission.briefing.category)&&Number.isInteger(mission.briefing.variant);
  })&&worldsById.get(sector.missions[state.round-1].planetId)?.biome===state.biome&&
    Boolean(state.mission)===sector.missions[state.round-1].fortress;
}

function activeSectorMission(run=campaign,index=round) {
  return run?.sector?.missions[index-1];
}

function activeSectorPlanet(run=campaign,index=round) {
  const mission=activeSectorMission(run,index);
  return mission?run.sector.planets.find(planet=>planet.id===mission.planetId):undefined;
}

function campaignUsesFortress(run,index) {
  return run?.sector ? Boolean(activeSectorMission(run,index)?.fortress) :
    Boolean(run&&index===campaignFortressChapter(run.length));
}

function sectorSystemMissions(sector,systemId){
  const planets=new Set(sector.planets.filter(planet=>planet.systemId===systemId).map(planet=>planet.id));
  return sector.missions.filter(mission=>planets.has(mission.planetId));
}

function campaignAssaultPrerequisites(mission){
  if(!mission)return null;
  return mission.prerequisites??(mission.fortress||mission.base||mission.finalAssault?
    {scope:mission.base?'planet':typeof campaignAssaultScopes!=='undefined'&&
      campaignAssaultScopes[mission.id]||'sector'}:null);
}

function sectorPrerequisiteMissions(sector,mission){
  const rule=campaignAssaultPrerequisites(mission);
  if(!rule)return [];
  const planet=sector.planets.find(item=>item.id===mission.planetId);
  const scoped=rule.scope==='planet'?sector.missions.filter(item=>item.planetId===planet?.id):
    rule.scope==='system'?sectorSystemMissions(sector,planet?.systemId):sector.missions;
  if(rule.objectives)return rule.objectives.map(id=>scoped.find(item=>item.id===id));
  return scoped.filter(item=>item!==mission&&!campaignAssaultPrerequisites(item));
}

function validSectorAssaultGraph(sector){
  const validated=new Set(),visiting=new Set();
  function visit(mission){
    if(!mission||visiting.has(mission.id))return false;
    if(validated.has(mission.id))return true;
    const rule=campaignAssaultPrerequisites(mission);
    if(!rule)return true;
    if(!['planet','system','sector'].includes(rule.scope)||
      rule.objectives!==undefined&&(!Array.isArray(rule.objectives)||
        new Set(rule.objectives).size!==rule.objectives.length))return false;
    visiting.add(mission.id);
    if(!sectorPrerequisiteMissions(sector,mission).every(visit))return false;
    visiting.delete(mission.id);
    validated.add(mission.id);
    return true;
  }
  return sector.missions.every(visit);
}

function sectorMissionOutcome(sector,mission,resolved=new Set(sectorResolution(sector))){
  if(!mission||!sector.missions.includes(mission))return 'unavailable';
  if(sector.failed?.includes(mission.id))return 'failed';
  if(sector.completed.includes(mission.id))return 'successful';
  return sectorPrerequisiteMissions(sector,mission).every(item=>item&&resolved.has(item.id))?'available':'locked';
}

function sectorMissionAvailable(sector,mission){
  return sectorMissionOutcome(sector,mission)==='available';
}

function sectorOperations(sector,missions=sector.missions){
  const available=[],locked=[];
  let successful=0,failed=0;
  const resolved=new Set(sectorResolution(sector));
  for(const mission of missions){
    const outcome=sectorMissionOutcome(sector,mission,resolved);
    if(outcome==='successful')successful++;
    else if(outcome==='failed')failed++;
    else if(outcome==='available')available.push(mission);
    else if(outcome==='locked')locked.push(mission);
  }
  const total=missions.length,count=successful+failed;
  const status=!total?'uninhabited':available.length?'available':locked.length?'locked':failed?'closed':'secured';
  return {status,successful,failed,resolved:count,total,available,locked};
}

function nextSectorMission(sector,systemId){
  return sectorOperations(sector,sectorSystemMissions(sector,systemId)).available[0];
}

function systemHasPendingObjectives(sector,systemId){
  const operations=sectorOperations(sector,sectorSystemMissions(sector,systemId));
  return operations.resolved<operations.total;
}

function campaignLiberationProgress(run,definitions=campaignGalaxy.sectors){
  // Keep legacy progression IDs for saves without surviving sector snapshots.
  const resolved=new Set(run.liberatedSectors??[]);
  const liberated=new Set(resolved);
  for(const sector of [run.sector,...(run.sectorArchive??[])]){
    if(!sector)continue;
    if(!sector.missions){if(sector.liberated){resolved.add(sector.id);liberated.add(sector.id);}continue;}
    const operations=sectorOperations(sector);
    if(operations.resolved===operations.total&&operations.total)resolved.add(sector.id);
    else resolved.delete(sector.id);
    if(operations.status==='secured')liberated.add(sector.id);
    else liberated.delete(sector.id);
  }
  const required=definitions.filter(definition=>definition.available!==false);
  const count=required.filter(definition=>resolved.has(definition.id)).length;
  const flawless=required.every(definition=>liberated.has(definition.id));
  return {resolved,liberated,count,total:required.length,flawless,victory:required.length>0&&count===required.length};
}

function availableCampaignView(view,sector,system,planet){
  const operations=sectorOperations(sector);
  const systemMissions=system?sectorSystemMissions(sector,system.id):[];
  if(view==='liberated')return operations.status==='secured'?'liberated':'galaxy';
  if(view==='sector'&&!operations.available.length)return 'galaxy';
  if(view==='system-report'&&sectorOperations(sector,systemMissions).status!=='secured')
    return availableCampaignView('sector',sector,system,planet);
  if(view==='system'&&!sectorOperations(sector,systemMissions).available.length)
    return availableCampaignView('sector',sector,system,planet);
  if((view==='briefing'||view==='missions')&&
    (!planet||!sectorOperations(sector,sector.missions.filter(mission=>mission.planetId===planet.id)).available.length))
    return availableCampaignView('system',sector,system,planet);
  return view;
}

function sectorResolution(sector){
  return sector.resolved??sector.completed;
}

function validSectorResolution(sector){
  if(sector.resolved===undefined)return true;
  if(!Array.isArray(sector.resolved)||new Set(sector.resolved).size!==sector.resolved.length||
    !Array.isArray(sector.failed)||new Set(sector.failed).size!==sector.failed.length||
    sector.resolved.length!==sector.completed.length+sector.failed.length)return false;
  return sector.completed.every(id=>sector.resolved.includes(id)&&!sector.failed.includes(id))&&
    sector.failed.every(id=>sector.resolved.includes(id)&&typeof campaignOperationPolicy==='function'&&
      campaignOperationPolicy(sector.missions.find(mission=>mission.id===id)));
}

// BUILD 0172 selected the next objective within each system. A valid tactical
// save can therefore already be in a fortress that the new sector gate locks.
function legacyFortressCheckpointMission(state) {
  const run=state.campaign,sector=run?.sector;
  if(state.mode!=='campaign'||state.strategic||state.mission?.type!=='fortress'||state.mission.plan!==undefined||sector?.started!==true||
    sector.resolved!==undefined)return undefined;
  const mission=activeSectorMission(run,state.round),planet=activeSectorPlanet(run,state.round);
  if(!mission?.fortress||!planet||sectorResolution(sector).includes(mission.id)||
    sectorMissionAvailable(sector,mission))return undefined;
  if(run.progression!==undefined&&(run.progression?.tutorial!=='legacy'||state.legacyFortressSettlement!==mission.id))
    return undefined;
  const systemMissions=sectorSystemMissions(sector,planet.systemId);
  const history=sector.completed.filter(id=>systemMissions.some(item=>item.id===id));
  const previous=systemMissions.find(item=>item.id===history.at(-1));
  const pending=systemMissions.filter(item=>!history.includes(item.id));
  const formerlyAvailable=pending.find(item=>item.planetId===previous?.planetId)??pending[0];
  return formerlyAvailable===mission?mission.id:undefined;
}

let restoredLegacyFortress;

function restoredLegacyFortressMission(run,mission) {
  return restoredLegacyFortress?.token===token&&restoredLegacyFortress.run===run&&
    restoredLegacyFortress.missionId===mission?.id&&!sectorResolution(run.sector).includes(mission.id)?
    mission.id:undefined;
}

function completeSectorMission(sector,mission,won=true,restoringLegacyVictory=false) {
  const planet=sector?.planets.find(candidate=>candidate.id===mission?.planetId);
  if(!planet||!sector.missions.includes(mission)||sectorResolution(sector).includes(mission.id)||
    !(sectorMissionAvailable(sector,mission)||won&&restoringLegacyVictory&&mission.fortress)||
    !won&&(typeof campaignOperationPolicy!=='function'||!campaignOperationPolicy(mission)))return false;
  if(!won){
    sector.resolved??=sector.completed.slice();
    (sector.failed??=[]).push(mission.id);
  }else sector.completed.push(mission.id);
  sector.resolved?.push(mission.id);
  const planetOperations=sectorOperations(sector,sector.missions.filter(item=>item.planetId===planet.id));
  if(planetOperations.status==='secured')
    planet.owner=Object.hasOwn(mission,'securedBy')?mission.securedBy:'player';
  planet.contested=[...planetOperations.available,...planetOperations.locked].some(item=>item.factions.length>1&&!item.participants);
  // The saved field predates failed outcomes. It remains an operational
  // completion flag for checkpoint compatibility, not a successful result.
  const operations=sectorOperations(sector);
  sector.liberated=operations.resolved===operations.total;
  return true;
}


let strategyView='galaxy', strategySystem, strategyPlanet, strategyVisit=0, strategyMission;
let briefingChassisSelection;
const briefingArtwork=new Map();

const briefingArtworkPainters=new WeakMap();
let briefingArtworkObserver;

function observeBriefingArtwork(canvas) {
  briefingArtworkObserver??=new ResizeObserver(entries=>{
    for(const {target,contentRect} of entries){
      if(!target.isConnected){
        briefingArtworkObserver.unobserve(target);
        continue;
      }
      if(!contentRect.width||!contentRect.height)continue;
      const resolution=Math.min(devicePixelRatio||1,2);
      const width=Math.round(contentRect.width*resolution),height=Math.round(contentRect.height*resolution);
      const count=Number(target.closest('.campaign-roster')?.dataset.rosterCount)||1;
      const scale=rosterArtworkScales[count-1]??rosterArtworkScales.at(-1);
      if(target.width===width&&target.height===height&&target.rosterArtScale===scale)continue;
      target.width=width;
      target.height=height;
      target.rosterArtScale=scale;
      briefingArtworkPainters.get(target)?.();
    }
  });
  queueMicrotask(()=>{
    if(canvas.isConnected)briefingArtworkObserver.observe(canvas);
  });
}

function briefingChassisArtwork(t,level=0,status='operational',fresh=false,format='card') {
  const key=t+':'+status+':'+level+':'+format;
  const cached=briefingArtwork.get(key);
  if(!fresh&&cached){
    observeBriefingArtwork(cached);
    return cached;
  }
  const canvas=strategyElement('canvas','','briefing-chassis-art');
  canvas.width=fresh?780:420;
  canvas.height=fresh?420:280;
  canvas.rosterArtScale=1;
  canvas.setAttribute('aria-hidden','true');
  if(!fresh)briefingArtwork.set(key,canvas);
  const finish=draw=>{
    const paint=()=>{
      canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
      draw(canvas.rosterArtScale);
    };
    briefingArtworkPainters.set(canvas,paint);
    paint();
    canvas.dataset.artReady='true';
  };
  const stage=status==='stage-25'||status==='stage-50';
  if(status==='destroyed'||stage){
    const url=stage?'./assets/chassis/recommissioning/'+playerUnitIds[t]+'/'+status+'.webp?v='+gameBuild.version:
      chassisArt[t].wreck;
    const asset=loadImage(url);
    canvas.dataset.artSource=url;
    if(stage)canvas.dataset.reconstructionStage=status;
    canvas.artworkReady=asset.ready.then(()=>finish(scale=>drawBriefingStaticChassis(canvas,t,asset.image,status,scale)));
  }else{
    const [body,weapon]=chassisPreviewAssets(t);
    canvas.artworkReady=Promise.all([body.ready,weapon.ready]).then(()=>{
      const image=level?battleSprite(t,level,body.image):body.image;
      finish(scale=>drawBriefingChassis(canvas,t,image,weapon.image,0,scale));
    });
  }
  canvas.artworkReady.catch(()=>{if(!fresh)briefingArtwork.delete(key);});
  observeBriefingArtwork(canvas);
  return canvas;
}

function setCampaignRosterLayout(lineup,count){
  lineup.classList.add('campaign-roster');
  lineup.dataset.rosterCount=Math.max(1,count);
  lineup.style.setProperty('--roster-count',lineup.dataset.rosterCount);
}

function holographicChassisCard(name,t,max,hp,destroyed,campaignCard=false,condition) {
  const card=strategyElement('button','','briefing-chassis');
  card.type='button';
  card.disabled=destroyed;
  card.dataset.chassis=t;
  const damaged=hp<max||condition?.failedSystems?.length||condition?.jetDamage;
  const status=destroyed?'destroyed':damaged?'damaged':'operational';
  card.dataset.rosterStatus=status;
  const state=destroyed?(campaignCard?'OUT OF COMMISSION':'DESTROYED'):Math.round(hp)+' / '+Math.round(max)+' ARMOUR';
  card.setAttribute('aria-label',name+' · '+state);
  const armour=strategyElement('meter','','briefing-armour');
  armour.max=max;
  armour.value=destroyed?0:hp;
  armour.setAttribute('aria-label',name+' armour');
  const gauge=strategyElement('span','','briefing-armour-display');
  gauge.style.setProperty('--armour-fill',Math.round(armour.value/armour.max*100)+'%');
  if(armour.value>0&&armour.value<armour.max*.35)gauge.classList.add('armour-critical');
  gauge.append(armour);
  const level=campaignCard&&status==='damaged'?Math.max(1,damageLevel({hp,max})):0;
  const artSlot=strategyElement('span','','briefing-art-slot');
  artSlot.append(briefingChassisArtwork(t,level,campaignCard?status:'operational'));
  card.append(artSlot,strategyElement('strong',name,'briefing-chassis-name'),strategyElement('small',state,'briefing-chassis-state'),campaignCard?gauge:armour);
  return card;
}
const strategySelections=new Map();
function restoreStrategySelections(run){
  strategySelections.clear();
  for(const [key,id] of Object.entries(run?.strategyFocus??{}).slice(0,500))
    if(typeof id==='string')strategySelections.set(key,id);
}
const strategyPrevious={sector:'galaxy',system:'sector',missions:'system',briefing:'missions','system-report':'sector',liberated:'galaxy'};

function closeSectorMap() {
  const panel=$('strategy');
  if(!panel.hidden){
    strategyVisit++;
    $('strategyScene').removeAttribute('src');
    panel.querySelector('.strategy-surface')?.remove();
    const lineup=$('briefingChassis');
    if(lineup){lineup.hidden=true;lineup.replaceChildren();}
    const refitNotice=$('briefingRefitNotice');
    if(refitNotice)refitNotice.hidden=true;
    clearStrategyMapArtwork($('strategyCards'),$('strategyObjects'));
    strategyLayout=undefined;
  }
  panel.hidden=true;
  combatComputer.discard('strategy:');
}

function returnFromStrategy() {
  if(strategyView==='campaign-victory')return;
  if(strategyView==='tutorial'){leaveMatch();return;}
  if(strategyView==='recommission')return;
  if(campaign?.lostChassis?.length===types.length||campaign?.progression?.terminal==='defeat')return;
  if(strategyView==='galaxy'){
    if($('confirmDialog').open)return;
    const buttons=[...$('strategyCards').querySelectorAll('button')];
    const selected=buttons.find(button=>button.dataset.destination===strategySelections.get('galaxy::'));
    (selected??buttons[0]??$('strategy')).focus({preventScroll:true});
    confirmBattleAction('Are you sure you want to quit the campaign?',
      hasUnsavedCampaignProgress()?'Campaign progress will be saved before exiting.':'',
      'Save and Exit',leaveMatch,'Cancel',()=>saveStrategicCampaign());
  }else openSectorMap(strategyPrevious[strategyView]);
}

if(typeof document!=='undefined'){
const strategyPanel=document.getElementById('strategy');
document.getElementById('strategyBack').onclick=returnFromStrategy;
bindStrategyPan(strategyPanel);
strategyPanel.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
    event.preventDefault();
    event.stopPropagation();
    if(!event.repeat)returnFromStrategy();
  }else if(event.key==='Enter'&&event.repeat)event.preventDefault();
  else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)){
    event.preventDefault();
    const direction=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(event.key);
    const [dx,dy]=[[0,-1],[0,1],[-1,0],[1,0]][direction];
    if(!strategyMoveFocus(dx,dy))navigateController(strategyPanel,direction+12);
  }
});
}

function kristinTransmission(title,stateId) {
  const transmission=strategyElement('div','','strategy-transmission');
  const label=strategyElement('span',title,'strategy-transmission-label');
  const state=strategyElement('span','Standing by','strategy-voice-state');
  state.id=stateId;
  const signal=strategyElement('span','','strategy-wave');
  signal.setAttribute('aria-hidden','true');
  for(let i=0;i<19;i++){
    const bar=strategyElement('i');
    bar.style.setProperty('--bar',i);
    signal.append(bar);
  }
  transmission.append(label,state,signal);
  return transmission;
}

function setKristinTransmissionState(label,state) {
  if(!label)return;
  label.textContent=({playing:'Transmitting',queued:'Standing by',complete:'Transmission complete'})[state]??'Text briefing';
  label.parentElement.dataset.voice=state;
}

function refreshStrategyReadiness(assessment){
  const status=$('strategyIntel').querySelector('.strategy-status-line');
  if(!status)return;
  let badge=status.querySelector('.strategy-readiness');
  if(!assessment){badge?.remove();return;}
  if(!badge){
    badge=strategyElement('span','FORCE READINESS ','strategy-readiness');
    badge.title='Advisory assessment of the selected unit and reserves for this mission.';
    badge.append(strategyElement('strong'));
    status.append(badge);
  }
  badge.style.setProperty('--threat',assessment.color);
  badge.lastElementChild.textContent=assessment.label;
}

function strategyReadout({title,control,threat,peakThreat,readiness,rows=[],copy='',story='',briefing=false,factions=[],participants}) {
  const panel=$('strategyIntel');
  panel.style.setProperty('--faction',strategyColor(control.owner));
  const heading=strategyElement('h2',title);
  const icon=strategyInsignia(control.owner);
  if(icon)heading.prepend(icon);
  const status=strategyElement('div','','strategy-status-line');
  if(control.status)status.append(strategyElement('span',control.status,'strategy-status'));
  for(const [label,value] of [['THREAT LEVEL',threat],['PEAK THREAT',peakThreat]]){
    if(!value)continue;
    const rating=strategyElement('strong',value.label);
    const assessment=strategyElement('span',label+' ',label==='PEAK THREAT'?
      'strategy-threat strategy-peak-threat':'strategy-threat');
    assessment.style.setProperty('--threat',value.color);
    assessment.append(rating);
    status.append(assessment);
  }
  panel.replaceChildren(heading,status);
  refreshStrategyReadiness(readiness?.());
  if(rows.length){
    const facts=strategyElement('dl');
    for(const [label,value] of rows){
      const term=strategyElement('dt',label);
      const field=strategyElement('dd');
      if(typeof value==='string')field.textContent=value;
      else field.append(...value);
      facts.append(term,field);
    }
    panel.append(facts);
  }
  if(copy)panel.append(strategyElement('p',copy,'strategy-copy'));
  if(story)panel.append(strategyElement('p',story,'strategy-story'));
  const communications=briefing?strategyElement('div','','strategy-briefing-comms'):null;
  if(communications){
    communications.append(kristinTransmission('Combat Computer · Mission Briefing','strategyVoiceState'));
    panel.append(communications);
  }
  if(factions.length){
    const presence=strategyElement('div','','strategy-presence');
    presence.append(strategyElement('small',participants?'Participating factions':briefing?'Hostile factions':'Other factions present'),
      ...factions.map(id=>{
        const participant=participants?.find(record=>record.id===id);
        const label=strategyFactionLabel(id,participant?.displayName);
        if(participant){
          label.append(document.createTextNode(' · '+participant.relation.toUpperCase()));
          label.title=participant.reason;
        }
        return label;
      }));
    (communications??panel).append(presence);
  }
}

function strategyProgress(sector,view,systemId,planetId) {
  const label=$('strategyProgressLabel');
  const marks=$('strategyProgress');
  if(view==='tutorial'||view==='recommission'){
    label.textContent=$('strategyProgressCount').textContent='';
    marks.replaceChildren();
    return;
  }
  if(view==='galaxy'||view==='campaign-victory'||view==='campaign-defeat'){
    const progress=campaignLiberationProgress(campaign);
    label.textContent='Galactic progress';
    $('strategyProgressCount').textContent=progress.count+' / '+progress.total+' sectors';
    marks.replaceChildren(...campaignGalaxy.sectors.filter(definition=>definition.available!==false)
      .map(({id})=>strategyElement('i','',progress.liberated.has(id)?'secured':progress.resolved.has(id)?'resolved':'')));
    return;
  }
  const planetary=view==='missions'||view==='briefing';
  const missions=planetary?sector.missions.filter(mission=>mission.planetId===planetId):
    (view==='system'||view==='system-report')&&systemId?
    sectorSystemMissions(sector,systemId):sector.missions;
  const total=missions.length;
  label.textContent=planetary?'Planet progress':missions===sector.missions?'Sector progress':'System progress';
  const operations=sectorOperations(sector,missions);
  $('strategyProgressCount').textContent=operations.resolved+' / '+total;
  const resolved=new Set(sectorResolution(sector));
  marks.replaceChildren(...missions.slice(0,12).map(mission=>{
    const outcome=sectorMissionOutcome(sector,mission,resolved);
    return strategyElement('i','',outcome==='successful'?'secured':outcome==='failed'?'resolved':'');
  }));
}

function setBriefingDeployment(ready) {
  const action=$('strategyAction');
  const seat=briefingChassisSelection?.t;
  action.disabled=!ready||!Number.isInteger(seat)||!types[seat]||!campaignChassisAvailable(campaign,seat);
  action.textContent=ready?'Ⓐ DEPLOY':'BRIEFING IN PROGRESS';
  action.toggleAttribute('data-briefing-in-progress',!ready);
}

function strategyVoice(key,text) {
  const briefing=key.startsWith('strategy:briefing:');
  const lines=(Array.isArray(text)?text:[text]).filter(Boolean);
  const visit=strategyVisit;
  let index=0, currentKey, previous, waitingSince=performance.now(), usedText=false;
  const update=state=>{
    if(previous===state)return;
    previous=state;
    setKristinTransmissionState($('strategyVoiceState'),state);
  };
  const next=()=>{
    if(visit!==strategyVisit)return;
    if(index===lines.length){
      update(usedText?'unavailable':'complete');
      if(briefing)setBriefingDeployment(true);
      return;
    }
    currentKey=index===0?key:key+':objective:'+index;
    const line=lines[index];
    combatComputer.announce(currentKey,line.text??line,2,false,false,line.destination);
    waitingSince=performance.now();
    monitor();
  };
  const monitor=()=>{
    if(visit!==strategyVisit)return;
    const state=combatComputer.announcementState(currentKey);
    if(state==='playing'||document.hidden)waitingSince=performance.now();
    // A missing bank or blocked audio device must leave the full text usable.
    const stalled=state==='queued'&&performance.now()-waitingSince>12000;
    if(state==='complete'||state==='unavailable'||stalled){
      if(stalled)combatComputer.discard(currentKey);
      usedText||=state!=='complete';
      index++;
      next();
      return;
    }
    update(state);
    setTimeout(monitor,80);
  };
  next();
}

function strategyPlanetIntel(sector,planet,control) {
  const visual=planetVisual(sector,planet);
  const objectives=sector.missions.filter(mission=>mission.planetId===planet.id);
  const secured=objectives.filter(mission=>sector.completed.includes(mission.id));
  const {resolved}=sectorOperations(sector,objectives);
  const outcomes=typeof planetaryConsequences==='undefined'?[]:[...new Set(secured
    .map(mission=>planetaryConsequences[mission.aftermath?.effect]?.label).filter(Boolean))];
  return {title:planet.name,control,...campaignThreatIntel(sector,objectives),rows:[
    ['Control',[strategyControlLabel(control)]],
    ['Biome',planet.biome],
    ['Atmosphere',visual.density??environmentDefinitions[planet.biome].atmosphere],
    ['Terrain',visual.geology??planet.biome],
    ['Function',visual.function??'Unclassified'],
    ...(objectives.length?[['Objectives',resolved+' / '+objectives.length+' resolved']]:[]),
    ...(outcomes.length?[['Operations',outcomes.join(' · ')]]:[])
  ],factions:control.presence};
}

function strategyRequirements(sector,missions,title,control,threat){
  const outstanding=new Set();
  const scopes=new Set();
  const resolved=new Set(sectorResolution(sector));
  for(const mission of missions){
    scopes.add(campaignAssaultPrerequisites(mission)?.scope??'sector');
    for(const item of sectorPrerequisiteMissions(sector,mission))
      if(item&&!resolved.has(item.id))outstanding.add(item.planetId);
  }
  const destinations=sector.planets.filter(planet=>outstanding.has(planet.id)).map(planet=>planet.name);
  const scope=scopes.size===1?[...scopes][0]:null;
  const area=scope?' in this '+scope:'';
  const fortress=missions.length>0&&missions.every(mission=>mission.fortress);
  return {title,control:{...control,status:fortress?'Fortress locked':'Prerequisites required'},threat,
    copy:'Resolve the remaining operations'+area+(fortress?' before assaulting this installation.':'.'),
    rows:destinations.length?[['Outstanding destinations',destinations.slice(0,3).join(' · ')+
      (destinations.length>3?' +' +(destinations.length-3):'')]]:[]};
}

function campaignOutcomeIntel({count,total,flawless}){
  return {title:flawless?'Campaign victory':'Campaign complete',control:{owner:'player',
    status:flawless?'All required sectors liberated':'All required operations resolved'},
    rows:[['Sector progress',count+' / '+total],
      ['Surviving chassis',String(types.length-(campaign.lostChassis?.length??0))]]};
}

let galaxyPreviews;
function campaignGalaxyPreview(run,definition){
  const key=JSON.stringify([run.environmentSeed,run.territorialRules,run.generationPolicy]);
  if(galaxyPreviews?.run!==run||galaxyPreviews.key!==key)
    galaxyPreviews={run,key,charts:new WeakMap()};
  let chart=galaxyPreviews.charts.get(definition);
  if(!chart){
    const preview=previewSector(run.environmentSeed,definition,phase3Forces,true,
      Boolean(run.territorialRules),run.generationPolicy);
    const {missions,...location}=preview;
    chart={...location,intel:campaignThreatIntel(preview)};
    galaxyPreviews.charts.set(definition,chart);
  }
  return {...chart,control:{...chart.control}};
}

// Use the displayed sector rating first, then the least dangerous peak.
function introductorySector(nodes){
  const rank=rating=>rating?.minimum??Infinity;
  return nodes.filter(node=>node.activate&&!node.locked&&!node.completed&&node.intel.threat)
    .sort((a,b)=>rank(a.intel.threat)-rank(b.intel.threat)||
      rank(a.intel.peakThreat)-rank(b.intel.peakThreat))[0]?.id;
}

function openSectorMap(view='galaxy',{welcomeTraining=false}={}) {
  if(campaign?.lostChassis?.length===types.length)return;
  const sector=campaign.sector;
  if(!sector)return;
  if(campaign.progression?.recovery)view='recommission';
  else if(view==='recommission')view='galaxy';
  const planet=sector.planets.find(item=>item.id===strategyPlanet);
  const geography=strategySectorGeography(sector);
  const system=geography.systems.find(item=>item.id===strategySystem);
  const missionSystem=sector.systems.find(item=>item.id===strategySystem);
  const planetMissions=planet?sector.missions.filter(mission=>mission.planetId===planet.id):[];
  const chosen=planetMissions.find(mission=>mission.id===strategyMission);
  const next=chosen??planetMissions.find(mission=>sectorMissionAvailable(sector,mission));
  if(view==='briefing'){
    if(sectorMissionAvailable(sector,next))strategyMission=next.id;
    else view=planet?'missions':'sector';
  }
  // Normalize routes stored by earlier builds which allowed entry into cleared destinations.
  view=availableCampaignView(view,sector,missionSystem,planet);
  if(view==='system-report'&&!system)view=availableCampaignView('sector',sector);
  const progress=campaignLiberationProgress(campaign);
  const victory=campaignLibraryLoaded&&progress.victory;
  if(campaign.progression?.terminal==='victory')view='campaign-victory';
  else if(typeof campaignTutorialPending==='function'&&campaignTutorialPending(campaign))view='tutorial';
  else if(view==='campaign-defeat'||view==='campaign-victory'&&!victory)view='galaxy';
  combatComputer.discard('strategy:');
  const visit=++strategyVisit;
  cancelAI();
  releaseEnvironmentArt();
  inMatch=false;
  selectBattleSoundtrack();
  $('match').hidden=true;
  $('menu').hidden=true;
  $('story').hidden=true;
  const panel=$('strategy');
  const scene=$('strategyScene');
  const cards=$('strategyCards');
  const objects=$('strategyObjects');
  const previous=strategyView;
  if(typeof emitSound==='function'&&previous!==view)emitSound('maps.map_transition',undefined,{cooldown:180});
  strategyView=view;
  panel.hidden=false;
  panel.dataset.view=view==='tutorial'?'briefing':view;
  $('strategyBack').setAttribute('aria-label',({galaxy:'Exit campaign',system:'Return to sector',
    missions:'Return to system'})[view]??'Return to the previous campaign map');
  if(missionSystem&&(view==='system'||view==='missions'||view==='briefing'))missionSystem.visited=true;
  $('strategySaveStatus').textContent='';
  scene.removeAttribute('src');
  panel.querySelector('.strategy-surface')?.remove();
  const lineup=$('briefingChassis');
  if(lineup){lineup.hidden=true;lineup.replaceChildren();}
  const refitNotice=$('briefingRefitNotice');
  if(refitNotice)refitNotice.hidden=true;
  clearStrategyMapArtwork(cards,objects);
  $('strategyIntel').replaceChildren();
  $('strategyHeadingMark').replaceChildren();
  $('strategyObjective').textContent='';
  const action=$('strategyAction'),aux=$('strategyAux');
  if(aux){aux.hidden=true;aux.onclick=null;}
  action.hidden=true;
  action.onpointerdown=null;
  action.disabled=false;
  action.removeAttribute('data-briefing-in-progress');
  const nodes=[];
  const opinion=worlds=>strategyPoliticalControl(worlds,sector.missions,sectorResolution(sector));
  const sectorControl=opinion(sector.planets);
  let heading, background, context, systemLayout, orbitalArt, briefingProgram;
  if(!campaignLibraryLoaded&&(view==='galaxy'||sector.id!==campaignGalaxy.sectors[0].id)){
    loadCampaignSectorLibrary().then(added=>{
      if(added&&strategyVisit===visit&&['galaxy','sector','system','system-report','liberated'].includes(view))openSectorMap(view);
    });
  }
  if(view==='tutorial'){
    const stage=campaignTrainingStage(campaign);
    heading=stage.title;
    $('strategyObjective').textContent='Introductory operation · Wave '+(campaignTraining.indexOf(stage)+1)+' / '+campaignTraining.length;
    $('strategyHeadingMark').append(strategyInsignia('player'));
    strategyPanorama('Highlands',campaignTutorialArt,false,visit);
    const cues=welcomeTraining&&stage===campaignTraining[0]?['trainingWelcome',...stage.cues]:stage.cues;
    briefingProgram={lines:cues.map(id=>sectorVoiceCallouts[id])};
    context={title:stage.objective,control:{owner:'player'},briefing:true,copy:stage.briefing};
    renderBriefingChassis({id:'tutorial'});
    action.hidden=false;
    action.onclick=deployCampaignTutorial;
    setBriefingDeployment(false);
    aux.textContent='SKIP TRAINING';
    aux.hidden=false;
    aux.onclick=()=>continueCampaignTutorial('skipped');
    try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});}catch{}
  }else if(view==='recommission'){
    heading='Salvage & Recommissioning';
    background='galaxy';
    const {materials,recovery}=campaign.progression;
    $('strategyObjective').textContent='RECOVERY MATERIALS AVAILABLE · '+materials;
    $('strategyHeadingMark').append(strategyInsignia('player'));
    context={title:'Recovery materials',control:{owner:'player'},
      copy:campaignCanAllocateRecovery(campaign)?'Allocate recovery materials among disabled units.':
        materials?'Surplus materials are retained for future recovery.':'Recovery allocation complete.',
      rows:[['Earned this mission',String(recovery.earned)],['Carried forward',String(recovery.banked)]]};
    action.hidden=false;
    renderCampaignRecovery(lineup,action);
  }else if(view==='galaxy'){
    heading='Galactic Operations';
    background='galaxy';
    const {resolved,liberated}=progress;
    if(victory)context=campaignOutcomeIntel(progress);
    const definitions=campaignGalaxy.sectors.some(definition=>definition.id===sector.id)?campaignGalaxy.sectors:
      [...campaignGalaxy.sectors,sector];
    panel.classList.toggle('strategy-dense',definitions.length>4);
    const archives=new Map(campaign.sectorArchive?.map(saved=>[saved.id,saved]));
    for(const definition of definitions){
      const active=definition.id===sector.id;
      const archived=archives.get(definition.id);
      const saved=active?sector:archived;
      const chart=saved??campaignGalaxyPreview(campaign,definition);
      const control=chart.control??(saved.territory?campaignTerritoryControl(saved,
        strategyPoliticalControl(saved.planets,saved.missions,saved.completed)):
        strategyPoliticalControl(saved.planets,saved.missions,saved.completed));
      const completed=liberated.has(chart.id);
      const closed=resolved.has(chart.id)&&!completed;
      const operations=saved&&sectorOperations(saved);
      const locked=operations?.status==='locked';
      if(completed)control.status='Secured';
      const missions=saved?.missions??definition.stages;
      nodes.push({id:definition.id,title:chart.name,control,completed,closed,locked,annotation:completed?'SECURED':undefined,
        intel:{title:chart.name,control,...(completed?{threat:campaignThreatSecured}:saved?campaignThreatIntel(chart):chart.intel),rows:[['Control',[strategyControlLabel(control)]],
          ['Star systems',String(definition.systems.length)],...(chart.territory?[['Territory',chart.territory.kind]]:[]),...(definition.chart?.region?[['Region',definition.chart.region]]:[]),['Sector progress',(operations?.resolved??0)+' / '+missions.length+' objectives']],
          factions:control.presence},
        prefetch:strategyAsset(chart.chart?.background??'region-meridian'),
        ...(locked?{intel:strategyRequirements(saved,operations.locked,chart.name,control,campaignThreatIntel(saved).threat)}:{}),
        activate:!closed&&!completed&&definition.available!==false?()=>{
          if(!active)selectCampaignSector(definition);
          openSectorMap('sector');
        }:null});
    }
  }else if(view==='sector'){
    heading=sector.name;
    $('strategyObjective').textContent=geography.chart?.region??'';
    panel.style.setProperty('--heading-faction',strategyColor(sectorControl.owner));
    background=geography.chart?.background??'region-meridian';
    for(const destination of geography.systems){
      const worlds=sector.planets.filter(item=>item.systemId===destination.id);
      const control=opinion(worlds);
      const missions=sectorSystemMissions(sector,destination.id);
      const operations=sectorOperations(sector,missions);
      const playable=destination.available!==false&&missions.length>0;
      const completed=operations.status==='secured',closed=operations.status==='closed',locked=playable&&operations.status==='locked';
      if(completed)control.status='Secured';
      const primary=strategyStellarType(destination), companion=strategicStellarTypes[destination.companion];
      const threat=campaignThreatIntel(sector,missions);
      nodes.push({id:destination.id,title:destination.name,control,completed,closed,locked,x:destination.x,y:destination.y,
        art:primary.art,scale:primary.scale,annotation:completed?'SECURED':playable?(companion?control.status+' · Binary':control.status):'Survey only',
        intel:locked?strategyRequirements(sector,operations.locked,destination.name,control,threat.threat):
          {title:destination.name,control,...threat,copy:sector.synopsis,rows:[['Control',[strategyControlLabel(control)]],
            ['Stellar class',companion?primary.name+' + '+companion.name:primary.name],
            ['Destinations',worlds.map(world=>world.name).join(' · ')||'No charted worlds'],
            ['Progress',operations.resolved+' / '+missions.length+' objectives']],factions:control.presence},
        prefetch:strategyAsset(destination.background??'region-violet'),
        activate:playable&&(locked||operations.available.length)?()=>{strategySystem=destination.id;openSectorMap('system');}:null});
    }
  }else if(view==='system'){
    heading=system.name+' System';
    background=system.background??'region-violet';
    systemLayout=strategySystemPositions(sector,system);
    $('strategyObjective').textContent=systemLayout.stars.length===2?'Binary system':systemLayout.stars[0].name;
    panel.style.setProperty('--heading-faction',strategicNeutral);
    systemLayout.stars.forEach((star,index)=>objects.append(strategySystemStar(star,system.id,index,visit)));
    for(const point of systemLayout.centers){
      const target=point.planet;
      if(target.decorative){
        nodes.push({...point,id:target.id,title:target.name,control:{owner:null,status:'Uninhabited'},
          annotation:'Uninhabited',planet:{...target,lightFromRight:point.x<systemLayout.center.x}});
        continue;
      }
      const control=opinion([target]);
      const missions=sector.missions.filter(mission=>mission.planetId===target.id);
      const operations=sectorOperations(sector,missions);
      const completed=operations.status==='secured',closed=operations.status==='closed',locked=operations.status==='locked';
      const offered=operations.available[0];
      if(completed)control.status='Secured';
      nodes.push({...point,id:target.id,title:target.name,control,completed,closed,locked,annotation:completed?'SECURED':undefined,
        planet:{...target,visual:planetVisual(sector,target),lightFromRight:point.x<systemLayout.center.x},
        intel:locked?strategyRequirements(sector,operations.locked,target.name,control,campaignThreatIntel(sector,missions).threat):
          strategyPlanetIntel(sector,target,control),
        prefetch:offered?strategyBattleArtwork(target.biome,
          offered.fortress&&typeof fortressEnvironmentForMission==='function'?
            fortressEnvironmentForMission(sector,offered,target,campaign.artworkPlan)??offered.artwork:offered.artwork,
          offered.fortress&&typeof fortressEnvironmentForMission!=='function'):'',
        activate:(locked||offered)?()=>{
          strategyPlanet=target.id;
          strategyMission=undefined;
          openSectorMap('missions');
        }:null});
    }
  }else if(view==='missions'){
    const control=opinion([planet]);
    heading=planet.name;
    $('strategyObjective').textContent='Planetary Operations Map';
    panel.style.setProperty('--heading-faction',strategyColor(control.owner));
    context=strategyPlanetIntel(sector,planet,control);
    const missions=sector.missions.filter(mission=>mission.planetId===planet.id);
    const geography=strategyPlanetGeography(sector,planet,missions,planetVisual(sector,planet));
    orbitalArt=geography.view;
    drawStrategyPlanetSurface(panel.querySelector('.strategy-stage'),geography,visit);
    for(const [index,mission] of missions.entries()){
      const outcome=sectorMissionOutcome(sector,mission);
      const completed=outcome==='successful',closed=outcome==='failed',available=outcome==='available',locked=outcome==='locked';
      const status=completed?'Secured':locked?'Locked':'Available';
      const missionControl={...control,owner:completed?planet.owner:mission.owner??mission.factions[0],status};
      const threat=campaignRemainingThreat(sector,[mission]);
      nodes.push({id:mission.id,title:mission.title,control:missionControl,completed,closed,locked,...geography.sites[index],
        x:geography.sites[index].u*100,y:geography.sites[index].v*100,
        siteRole:geography.sites[index].role,annotation:completed?'SECURED':geography.sites[index].role+' · '+status,
        intel:locked?strategyRequirements(sector,[mission],mission.title,missionControl,threat):
          {title:mission.title,control:missionControl,threat,copy:mission.objective,
            readiness:available?()=>campaignForceReadiness(campaign,sector,mission):undefined},
        activate:available||locked?()=>{
          if(!sectorMissionAvailable(sector,mission))return;
          strategyMission=mission.id;
          openSectorMap('briefing');
        }:null});
    }
  }else if(view==='briefing'){
    const control=opinion([planet]);
    heading=planet.name;
    $('strategyObjective').textContent=(strategyFaction(control.owner)?.name??'Independent')+' · '+control.status;
    const icon=strategyInsignia(control.owner);
    if(icon)$('strategyHeadingMark').append(icon);
    panel.style.setProperty('--heading-faction',strategyColor(control.owner));
    const siegeArt=next.fortress&&typeof fortressEnvironmentForMission==='function' ?
      fortressEnvironmentForMission(sector,next,planet,campaign.artworkPlan) : undefined;
    strategyPanorama(planet.biome,siegeArt??next.artwork,next.fortress&&!siegeArt,visit);
    briefingProgram=campaignMissionBriefing(sector,next,planet);
    const {order,requirement,story}=briefingProgram;
    const siegePlan=next.fortress&&typeof sectorFortressPlan==='function' ? sectorFortressPlan(sector,next,planet) : null;
    context={title:next.title,control:{...control,status:''},threat:campaignRemainingThreat(sector,[next]),
      readiness:()=>campaignForceReadiness(campaign,sector,next,briefingChassisSelection?.t),
      copy:[order,requirement].filter(Boolean).join(' '),story,briefing:true,factions:next.factions,participants:next.participants,
      ...(siegePlan?{rows:[['Installation',fortressArchetypes[siegePlan.archetype].name]]}:{})};
    renderBriefingChassis(next);
    const commandIcon=strategyInsignia('player');
    if(commandIcon){
      commandIcon.title='Iron Orbit';
      $('strategyHeadingMark').append(commandIcon);
    }
    setBriefingDeployment(false);
    let armedPointer=false;
    action.onpointerdown=()=>{armedPointer=!action.disabled;};
    action.onclick=event=>{
      if(event.detail&& !armedPointer)return;
      armedPointer=false;
      deploySectorMission(next);
    };
    action.hidden=false;
    for(const line of briefingProgram.lines)combatComputer.prefetch?.(line);
    if(typeof warmMissionAssets==='function')warmMissionAssets(next,planet.biome);
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      audio.resume().catch(()=>{});
    }catch{}
  }else if(view==='system-report'){
    heading='System secured';
    background=system.background??'region-violet';
    const missions=sectorSystemMissions(sector,system.id);
    const control=opinion(sector.planets.filter(world=>world.systemId===system.id));
    control.status=control.owner==='player'?'Liberated':'Objectives complete';
    context={title:system.name,control,threat:campaignThreatSecured,copy:system.outcome??'Operations complete. Local control has been restored.',
      rows:[['Territorial control',[strategyControlLabel(control)]],['Objectives secured',missions.filter(mission=>sector.completed.includes(mission.id)).map(mission=>mission.title).join(' · ')||'None']]};
    const operations=sectorOperations(sector);
    action.textContent=operations.status==='secured'?'Ⓐ SECTOR REPORT':operations.status==='closed'?'Ⓐ GALACTIC OPERATIONS':'Ⓐ SECTOR MAP';
    action.onclick=()=>{
      const next=sector.systems.find(destination=>nextSectorMission(sector,destination.id));
      if(next)strategySelections.set('sector:'+sector.id+':',next.id);
      openSectorMap(operations.status==='secured'?'liberated':operations.status==='closed'?'galaxy':'sector');
    };
    action.hidden=false;
  }else if(view==='liberated'){
    heading='Sector liberated';
    background=sector.chart?.background??'region-meridian';
    context={title:sector.name,control:sectorControl,threat:campaignThreatSecured,copy:sector.outcome??campaignGalaxy.sectors.find(definition=>definition.id===sector.id)?.outcome??
      'Territory secured. Regional supply routes are open to friendly traffic.',
      rows:[['Territorial control',[strategyControlLabel(sectorControl)]],
        ['Objectives secured',sector.missions.filter(mission=>sector.completed.includes(mission.id)).map(mission=>mission.title).join(' · ')]]};
    action.textContent=victory?'Ⓐ CAMPAIGN REPORT':'Ⓐ GALACTIC OPERATIONS';
    action.onclick=()=>openSectorMap(victory?'campaign-victory':'galaxy');
    action.hidden=false;
  }else if(view==='campaign-victory'){
    context=campaignOutcomeIntel(progress);
    heading=context.title;
    background='galaxy';
    action.textContent='Ⓐ RETURN TO MISSION CONTROL';
    action.onclick=leaveMatch;
    if(typeof campaignReportTotals==='function')context.rows=campaignReportTotals(campaign).map(([label,value])=>[label,String(value)]);
    $('strategyHeadingMark').append(strategyInsignia('player',true));
    action.hidden=false;
  }

  $('strategyBack').disabled=view==='campaign-victory'||view==='recommission';
  $('strategyTitle').textContent=heading;
  const hint=$('strategyHint');
  const mapPrompt=({galaxy:'Select sector',sector:'Select system',system:'Select destination',missions:'Select mission'})[view]??'';
  const hasPlayable=nodes.some(node=>node.activate&&!node.locked);
  hint.textContent=hasPlayable?mapPrompt:nodes.some(node=>node.locked)?'Prerequisites required':'';
  hint.toggleAttribute('data-prerequisites',!hasPlayable);
  strategyProgress(sector,view,strategySystem,strategyPlanet);
  if(background)strategyImage(scene,strategyAsset(background),strategyAsset('galaxy'),visit);
  if(view==='galaxy'||view==='sector'&&nodes.some(node=>!Number.isFinite(node.x)||!Number.isFinite(node.y))){
    const positions=strategySpread(view,nodes);
    nodes.forEach((node,index)=>{
      if(!Number.isFinite(node.x)||!Number.isFinite(node.y))Object.assign(node,positions[index]);
    });
  }
  strategyChart(view,nodes,systemLayout,geography.routes);
  const selectionKey=[view,view==='galaxy'?'':sector.id,view==='system'?strategySystem:view==='missions'?strategyPlanet:''].join(':');
  let selectedDestination;
  for(const node of nodes){
    const element=strategyNode(node,visit);
    element.dataset.destination=node.id;
    if(node.activate){
      const select=()=>{
        if(typeof emitSound==='function'&&selectedDestination&&selectedDestination!==node.id)
          emitSound(view==='galaxy'||view==='sector'?'maps.star_selection':'maps.navigation',undefined,{cooldown:75});
        selectedDestination=node.id;
        strategySelections.set(selectionKey,node.id);
        (campaign.strategyFocus??={})[selectionKey]=node.id;
        strategyReadout(node.intel);
        strategyFocusLayout(element);
        strategyPrefetch(node.prefetch);
        hint.textContent=node.locked?'View requirements':mapPrompt;
        hint.removeAttribute('data-prerequisites');
      };
      element.addEventListener('focus',select);
      element.onclick=()=>{
        if(visit!==strategyVisit||!element.isConnected)return;
        if(document.activeElement!==element)element.focus({preventScroll:true});
        if(node.locked){
          if(typeof emitSound==='function')emitSound('maps.locked_destination',undefined,{cooldown:250});
          select();
          hint.textContent='Prerequisites required';
          hint.setAttribute('data-prerequisites','');
        }else node.activate();
      };
    }
    cards.append(element);
  }
  strategyPrepareLayout(view,nodes,panel,view==='sector'?geography.chart?.frame:undefined,systemLayout,orbitalArt);
  if(context)strategyReadout(context);
  else if(!nodes.some(node=>node.activate)&&nodes.some(node=>node.intel&&!node.closed))strategyReadout(nodes.find(node=>node.intel&&!node.closed).intel);
  const buttons=[...cards.querySelectorAll('button')];
  const selectedChassis=view==='briefing'||view==='tutorial'?lineup?.querySelector('[aria-pressed="true"]'):null;
  const firstGalaxy=view==='galaxy'&&['completed','skipped'].includes(campaign.progression?.tutorial)&&
    !progress.resolved.size&&!sectorResolution(sector).length;
  const preferred=strategySelections.get(selectionKey)??(firstGalaxy?introductorySector(nodes):undefined);
  const playable=buttons.filter(button=>button.dataset.status!=='locked');
  const target=selectedChassis??playable.find(button=>button.dataset.destination===preferred)??
    playable[0]??buttons[0]??(!action.hidden?action:panel);
  target.focus({preventScroll:true});
  if(strategyLayout)strategyDrawLayout(strategyLayout);
  const stage=panel.querySelector('.strategy-stage');
  stage.getAnimations().forEach(animation=>animation.cancel());
  if(!windMotionReduced()){
    const backward=strategyPrevious[previous]===view;
    stage.animate([{opacity:.6,transform:'scale('+(backward?'1.06':'.94')+')'},{opacity:1,transform:'scale(1)'}],
      {duration:340,easing:'cubic-bezier(.2,.72,.26,1)'});
  }
  if(briefingProgram){
    const {destination,lines}=briefingProgram;
    const transmission=destination?[{text:sectorVoiceCallouts.confirmed,destination},...lines]:lines;
    strategyVoice('strategy:briefing:'+(next?.id??'tutorial')+':'+visit,transmission);
  }
  if(view==='campaign-victory'&&progress.flawless&&sectorVoiceCallouts.campaignVictory)strategyVoice('strategy:victory:'+visit,sectorVoiceCallouts.campaignVictory);
  if(view==='system-report')strategyVoice('strategy:system:'+visit,sectorVoiceCallouts.systemComplete);
  if(view==='liberated')strategyVoice('strategy:liberation:'+visit,sectorVoiceBriefings.liberation[0]);
}

function briefingChassisStores(run,t) {
  const stores=strategyElement('span','','briefing-stores');
  stores.id='briefing-stores-'+t;
  for(const [id,count] of Object.entries(campaignEquipmentInventory(run,t))){
    if(!count)continue;
    const name=equipmentConfig[id].name;
    const item=strategyElement('span','','briefing-store');
    item.dataset.store=id;
    item.title=name+' ×'+count;
    item.innerHTML=inventoryIcon(id);
    item.append(strategyElement('span',name+' ×','briefing-store-name'),
      strategyElement('b',String(count)));
    stores.append(item);
  }
  if(!stores.children.length)stores.textContent='No tactical equipment';
  return stores;
}

function renderBriefingChassis(mission) {
  const lineup=$('briefingChassis');
  if(!lineup)return;
  const action=$('strategyAction');
  const operation=campaign;
  const roster=mission.id==='tutorial'?campaignStartingSeats():campaignRosterOrder(operation);
  const available=roster.filter(t=>!operation.lostChassis?.includes(t));
  setCampaignRosterLayout(lineup,roster.length);
  const selected=available.includes(operation.activeChassis)?operation.activeChassis:available[0];
  briefingChassisSelection={missionId:mission.id,t:selected};
  const profile=checkpointCombatProfile(campaign.combatProfile);
  lineup.hidden=false;
  const refitNotice=$('briefingRefitNotice');
  if(refitNotice){
    refitNotice.textContent=campaignRefitNotice;
    refitNotice.hidden=mission.id==='tutorial';
  }
  lineup.replaceChildren(...roster.map(t=>{
    const [name]=types[t];
    const max=chassisMaxHealth(t,profile);
    const condition=operation.roster?.[t];
    const card=holographicChassisCard(name,t,max,condition?.hp??max,!available.includes(t),true,condition);
    card.dataset.briefingChassis=t;
    if(mission.id!=='tutorial')renderCampaignReconstructionCard(card,operation,t);
    const stores=card.disabled?null:briefingChassisStores(operation,t);
    if(stores)card.append(stores);
    const selectedState=(element,active)=>{
      element.setAttribute('aria-pressed',String(active));
      const inventory=element.querySelector('.briefing-stores');
      if(inventory)inventory.hidden=!active;
      if(active&&inventory)element.setAttribute('aria-describedby',inventory.id);
      else element.removeAttribute('aria-describedby');
    };
    selectedState(card,t===selected);
    const select=()=>{
      if(card.disabled)return;
      if(briefingChassisSelection?.t!==t&&typeof emitSound==='function')
        emitSound('interface.mech_selection',undefined,{cooldown:80});
      briefingChassisSelection={missionId:mission.id,t};
      if(mission.id!=='tutorial')refreshStrategyReadiness(campaignForceReadiness(operation,operation.sector,mission,t));
      for(const sibling of lineup.children)selectedState(sibling,sibling===card);
      setBriefingDeployment(!action.hasAttribute('data-briefing-in-progress'));
    };
    card.addEventListener('focus',select);
    card.onclick=()=>{select();card.focus({preventScroll:true});};
    return card;
  }));
  setBriefingDeployment(!action.hasAttribute('data-briefing-in-progress'));
}

function deploySectorMission(mission) {
  const sector=campaign?.sector;
  if(!sector||campaign.lostChassis?.length===types.length||campaign.progression?.terminal)return false;
  if(mission===undefined)mission=sector.missions.find(item=>item.id===strategyMission);
  const selected=briefingChassisSelection;
  if(!mission||strategyView!=='briefing'||$('strategy').hidden||$('strategyAction').disabled||
    !sectorMissionAvailable(sector,mission)||mission.planetId!==strategyPlanet||
    selected?.missionId!==mission.id||!Number.isInteger(selected.t)||
    (campaign.lostChassis?.includes(selected.t)||campaign.progression&&!campaign.progression.owned.includes(selected.t)))return false;
  briefingChassisSelection=undefined;
  enterPlanetaryOperation(campaign,mission.planetId);
  sector.started=true;
  round=sector.missions.indexOf(mission)+1;
  campaign.activeChassis=selected.t;
  $('chassis').value=String(selected.t);
  $('map').value=campaign.route[round-1];
  closeSectorMap();
  deploy(true,'campaign');
  if(typeof emitSound==='function')emitSound('interface.deployment_confirmation');
  return true;
}

function sectorContinuation(sector,previous=sector.missions.find(mission=>mission.id===sectorResolution(sector).at(-1))) {
  if(!sectorOperations(sector).available.length)return {view:'galaxy'};
  const old=sector.planets.find(target=>target.id===previous?.planetId);
  const systemId=old?.systemId;
  const onPlanet=sector.missions.find(mission=>mission.planetId===old?.id&&sectorMissionAvailable(sector,mission));
  if(onPlanet)return {view:'missions',planetId:old.id,systemId,missionId:onPlanet.id};
  // A nearby final assault can still depend on another world or system.
  // Leave its map accessible, but return results to a playable destination.
  const inSystem=nextSectorMission(sector,systemId);
  if(inSystem)return {view:'system',planetId:inSystem.planetId,systemId,missionId:inSystem.id};
  const system=sector.systems.find(destination=>nextSectorMission(sector,destination.id));
  return {view:'sector',systemId:system?.id};
}

function campaignResultDestination(run,mission) {
  const destination=sectorContinuation(run.sector,mission);
  if(destination.view==='galaxy'&&campaignLibraryLoaded&&campaignLiberationProgress(run).victory)
    destination.view='campaign-victory';
  return destination;
}

let settledSectorBattle;

function settleSectorBattle(win){
  const objective=typeof campaignObjective==='undefined'?null:campaignObjective?.state.outcome;
  if(objective==='victory'||objective==='defeat')win=objective==='victory';
  if(settledSectorBattle?.token!==token)settledSectorBattle={token};
  const record=settledSectorBattle;
  const sector=campaign.sector, mission=activeSectorMission(), planet=activeSectorPlanet();
  if(win&&units[0].pendingAmmoUpgrade&&ammoUpgradeSlots(units[0]).length){
    // Resume the final reward choice if the player closes the game before making it.
    if(!record.pendingSaved)record.pendingSaved=writeCampaignCheckpoint(checkpoint());
    return {pending:true,saved:record.pendingSaved};
  }
  if(!record.destination){
    const consequence=planetaryConsequences[mission?.aftermath?.effect];
    const consumed=!win&&Boolean(typeof campaignOperationPolicy==='function'&&campaignOperationPolicy(mission));
    const resolved=(win||consumed)&&completeSectorMission(sector,mission,win,
      win&&Boolean(restoredLegacyFortressMission(campaign,mission)));
    record.consumed=consumed;
    if(win&&resolved)units[0].credits+=100+(consequence?.credits??0);
    if(campaign.progression)campaign.progression.eliminations+=campaignBattleEliminations();
    if(units[0].hp>0)rememberCampaignChassis(units[0]);
    else{
      if(campaign.lostChassis?.includes(units[0].t)&&!campaign.destroyedInventory?.[units[0].t])
        archiveDestroyedCampaignChassis(campaign,units[0]);
      discardDestroyedCampaignChassis(campaign);
    }
    record.refit=Boolean(resolved&&applyPlanetaryRefit(campaign,sector,mission));
    if(resolved&&typeof awardCampaignProgression==='function')
      record.rewards=awardCampaignProgression(campaign,mission,win,record.refit);
    if(sector.liberated)campaign.liberatedSectors=[...new Set([...(campaign.liberatedSectors??[]),sector.id])];
    record.destination=resolved?campaignResultDestination(campaign,mission):
      {view:'missions',systemId:planet.systemId,planetId:planet.id,missionId:mission.id};
    const next=record.destination;
    if(next.view==='campaign-victory'&&campaign.progression)campaign.progression.terminal='victory';
    if(record.refit&&typeof queueCampaignRecovery==='function')
      record.recovery=queueCampaignRecovery(campaign,next,record.rewards?.materials??0,
        {win,refit:record.refit,planetId:mission.planetId,systemId:planet.systemId});
    const focus={
      missions:['missions:'+sector.id+':'+next.planetId,next.missionId],
      system:['system:'+sector.id+':'+next.systemId,next.planetId],
      sector:['sector:'+sector.id+':',next.systemId]
    }[next.view];
    if(focus?.[1]){
      strategySelections.set(...focus);
      (campaign.strategyFocus??={})[focus[0]]=focus[1];
    }
  }
  if(!record.saved)record.saved=saveStrategicCampaign(record.recovery?{view:'recommission'}:record.destination);
  return record;
}

function announceCampaignArrival(next,{win,refit,planetId,systemId},refitAlreadyAnnounced=false){
  const sector=campaign.sector;
  const planet=sectorOperations(sector,sector.missions.filter(mission=>mission.planetId===planetId));
  const system=sectorOperations(sector,sectorSystemMissions(sector,systemId));
  const operation=sectorOperations(sector);
  if(refit){
    $('strategySaveStatus').textContent=planet.status==='secured'?'Planet secured · Full combat refit complete':'Full combat refit complete';
    if(!refitAlreadyAnnounced){
      if(planet.status==='secured')combatComputer.announce('planet-secured:'+planetId,sectorVoiceCallouts.secured,3);
      combatComputer.announce('planet-refit:'+planetId,sectorVoiceCallouts.refit,3);
    }
  }
  if(win&&operation.status==='secured'){
    $('strategySaveStatus').textContent='Sector liberated · '+sector.name+(refit?' · Full combat refit complete':'');
    combatComputer.announce('sector-secured:'+sector.id,sectorVoiceBriefings.liberation[0],3);
  }else if(win&&next.view==='sector'&&system.status==='secured')
    combatComputer.announce('system-secured:'+systemId,sectorVoiceCallouts.systemComplete,3);
}

function continueSectorCampaign(win=true) {
  if(!inMatch||!over||campaign.lostChassis?.length===types.length)return;
  const {destination:next,refit,saved,recovery}=settleSectorBattle(win);
  if(!next||!saved){$('resultDetail').textContent+=' · Retry to save your progress.';return;}
  if(recovery&&campaign.progression?.recovery){
    openSectorMap('recommission');
    announceCampaignRecoveryOpening();
    return;
  }
  const planet=activeSectorPlanet();
  strategySystem=next.systemId;
  strategyPlanet=next.planetId;
  strategyMission=undefined;
  openSectorMap(next.view);
  announceCampaignArrival(next,{win,refit,planetId:planet?.id,systemId:planet?.systemId});
}
