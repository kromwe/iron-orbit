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
  if(!art?.satellites&&!art?.ringedSatellite&&!art?.parentClass)return true;
  if(art.satellites||art.ringedSatellite){
    const moons=planets.filter(body=>body.kind==='moon'&&body.systemId===planet.systemId&&body.parentId===planet.id);
    if(moons.length<(art.satellites??1)||art.ringedSatellite&&!moons.some(moon=>moon.rings===true))return false;
  }
  if(art.parentClass){
    if(planet.kind!=='moon')return false;
    const parent=planets.find(body=>body.id===planet.parentId&&body.systemId===planet.systemId&&body.kind==='planet');
    if(!parent)return false;
    if(art.parentClass==='ringed')return parent.rings===true;
    if(parent.celestialClass!==art.parentClass)return false;
  }
  return true;
}

function compatiblePlanetEnvironment(planet, mission, sector) {
  const visual=planetVisual(sector,planet);
  if(!visual.profile||visual.biome!==planet.biome)return false;
  if(mission.fortress)return visual.fortress===true;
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

function environmentProfileChoices(site,planet,bodies,fortress,profiles) {
  const roles=environmentRolesFor(site);
  return new Map(profiles.flatMap(([id,profile])=>{
    if(fortress)return profile.fortress?[[id,[]]]:[];
    if(site.profile&&site.profile!==id)return [];
    const surfaces=profile.surface.filter(artId=>{
      const art=campaignArt.get(artId);
      if(!art)return environmentSkyFits(baseCampaignSkies[artId],planet,bodies);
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
  const available=[...new Set(definition.factions)].filter(id=>registry.faction(id));
  const occupier=pick(available);
  const rival=pick(available.filter(id=>id!==occupier));
  return {occupier,rival,mission(stage){
    return {site:pick(stage.sites),artRoll:stage.fortress?null:random(),briefRoll:random(),mechs:pick(stage.mechs)};
  },name:()=>pick(definition.names)};
}

// A location on the galactic chart needs ownership and a seeded name. It
// doesn't need to generate visual identities, terrain choices or briefings.
function previewSector(seed,definition,registry) {
  const rolls=sectorRolls(seed,definition,registry);
  let contested=false;
  for(const [index,stage] of definition.stages.entries()){
    rolls.mission(stage);
    if(index>=2&&!stage.fortress&&rolls.rival)contested=true;
  }
  return {id:definition.id,name:rolls.name(),chart:definition.chart,
    control:{owner:rolls.occupier,status:contested?'Contested':
      registry.relationship('player',rolls.occupier)==='allied'?'Allied':'Occupied',
      presence:contested?[rolls.rival]:[]}};
}

function generateSector(seed, definition, registry) {
  const rolls=sectorRolls(seed,definition,registry);
  const {occupier,rival}=rolls;
  const presence=[occupier,rival].filter(Boolean);
  const visualFamilies=new Set();
  const systems=definition.systems.map(system=>({...system,id:definition.id+'/'+system.id}));
  const planets=new Map(),missions=[];
  const planned=definition.stages.map((stage,index)=>{
    const roll=rolls.mission(stage),{site}=roll;
    const systemId=definition.id+'/'+stage.system,planetId=systemId+'/'+site.id;
    if(!planets.has(planetId))planets.set(planetId,{id:planetId,systemId,name:site.name,kind:site.kind,
      biome:site.biome,owner:occupier,contested:false,
      ...(site.parent?{parentId:systemId+'/'+site.parent}:{}),...(site.orbit?{orbit:site.orbit}:{}),
      ...(site.rings?{rings:true}:{}),...(site.celestialClass?{celestialClass:site.celestialClass}:{})});
    return {stage,index,planetId,...roll};
  });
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
      entry.choices=environmentProfileChoices(entry.site,planet,bodies,entry.stage.fortress,profiles);
    }
    const shared=new Set(profiles.map(([key])=>key).filter(key=>entries.every(entry=>entry.choices.has(key))));
    for(const entry of entries)for(const key of entry.choices.keys())if(!shared.has(key))entry.choices.delete(key);
    if(!shared.size)throw Error('No compatible battlefield and orbital profile for '+id);
  }
  let composition,sky;
  for(const {stage,index,planetId,site,artRoll,briefRoll,mechs,choices} of planned){
    const planet=planets.get(planetId);
    const options=planet.visual?[[planet.visual.profile,choices.get(planet.visual.profile)]]:[...choices];
    const compatible=[...new Set(options.flatMap(([,assets])=>assets))];
    const skyOf=artId=>planetVisualProfiles[options.find(([,assets])=>assets.includes(artId))?.[0]]?.sky;
    const artwork=stage.fortress?null:chooseCampaignEnvironment(site.biome,site.tags,visualFamilies,artRoll,
      compatible,composition,skyOf,sky);
    if(!planet.visual){
      const profile=stage.fortress?options[0][0]:options.find(([,assets])=>assets.includes(artwork))[0];
      planet.visual={...planetVisualIdentity(seed,{...site,id:planetId}),profile};
    }
    if(!stage.fortress){
      const environment=environmentArtwork(site.biome,artwork);
      visualFamilies.add(environment.visualFamily??environment.id);
      composition=environment.composition;
      sky=planetVisualProfiles[planet.visual.profile].sky;
    }
    const previous=missions.at(-1)?.briefing.text;
    const {category,variant:briefing,text}=selectMissionVoiceBriefing(site,briefRoll,previous);
    const opposition=index>=2&&!stage.fortress&&rival?[occupier,rival]:[occupier];
    if(opposition.length>1)planet.contested=true;
    missions.push({id:definition.id+'/'+stage.id,planetId,title:stage.title,objective:stage.objective,
      fortress:Boolean(stage.fortress),factions:opposition,mechs,artwork,briefing:{category,variant:briefing,text}});
  }
  return {version:sectorGenerationVersion,artworkRules:1,seed:seed>>>0,galaxyId:campaignGalaxy.id,id:definition.id,name:rolls.name(),
    synopsis:definition.synopsis,...(definition.archetype?{archetype:definition.archetype,outcome:definition.outcome}:{}),
    chart:definition.chart,systems,planets:[...planets.values()],missions,presence,completed:[],liberated:false};
}

function validSectorCheckpoint(state) {
  const sector=state.campaign?.sector;
  if (!sector) return true; // Legacy chapter campaigns keep their original route and progress.
  const ids=(records)=>Array.isArray(records)&&records.every(record=>typeof record?.id==='string')&&
    new Set(records.map(record=>record.id)).size===records.length;
  const factionIds=ids=>Array.isArray(ids)&&ids.length>0&&new Set(ids).size===ids.length&&
    ids.every(id=>phase3Forces.faction(id));
  if (state.mode!=='campaign'||sector.version!==sectorGenerationVersion||!Number.isInteger(sector.seed)||
      sector.seed<0||sector.seed>0xffffffff||!ids(sector.systems)||!ids(sector.planets)||!ids(sector.missions)||
      (state.campaign.liberatedSectors!==undefined&&(!Array.isArray(state.campaign.liberatedSectors)||
        state.campaign.liberatedSectors.some(id=>typeof id!=='string')||
        new Set(state.campaign.liberatedSectors).size!==state.campaign.liberatedSectors.length))||
      (state.campaign.sectorArchive!==undefined&&(!ids(state.campaign.sectorArchive)||
        state.campaign.sectorArchive.some(saved=>!saved.liberated||saved.id===sector.id||!ids(saved.planets))))||
      !factionIds(sector.presence)||sector.presence.length>3||!Array.isArray(sector.completed)||
      sector.completed.length>sector.missions.length||typeof sector.liberated!=='boolean'||
      sector.liberated!==(sector.completed.length===sector.missions.length)||
      state.campaign.length!==sector.missions.length||state.campaign.route.length!==sector.missions.length||
      !Array.isArray(state.campaign.environments)||state.campaign.environments.length!==sector.missions.length||
      !sector.missions[state.round-1]||sector.completed.length<state.round-1||sector.completed.length>state.round||
      !sector.completed.every((id,i)=>id===sector.missions[i].id)) return false;
  const worldsById=new Map(sector.planets.map(planet=>[planet.id,planet]));
  const systemIds=new Set(sector.systems.map(system=>system.id));
  const completed=new Set(sector.completed);
  const openPlanets=new Set(sector.missions.filter(mission=>!completed.has(mission.id)).map(mission=>mission.planetId));
  return sector.missions.every((mission,index)=>{
    const planet=worldsById.get(mission.planetId);
    return planet&&systemIds.has(planet.systemId)&&Object.hasOwn(environmentDefinitions,planet.biome)&&
      state.campaign.route[index]===planet.biome&&(!mission.artwork||
        environmentArtwork(planet.biome,mission.artwork).id===mission.artwork)&&
      mission.artwork===state.campaign.environments[index]&&
      (!planet.visual||(Number.isInteger(planet.visual.seed)&&planet.visual.seed>=0&&planet.visual.seed<=0xffffffff&&
        planet.visual.seed===planetVisualIdentity(sector.seed,planet).seed&&compatiblePlanetEnvironment(planet,mission,sector)))&&factionIds(mission.factions)&&
      mission.factions.length<=2&&mission.factions.every(id=>sector.presence.includes(id))&&
      planet.owner===(openPlanets.has(planet.id)?mission.factions[0]:'player')&&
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

function completeSectorMission(sector,mission) {
  if (!sector||sector.missions[sector.completed.length]!==mission) return false;
  const planet=sector.planets.find(candidate=>candidate.id===mission.planetId);
  sector.completed.push(mission.id);
  const open=sector.missions.slice(sector.completed.length).filter(item=>item.planetId===planet.id);
  if (!open.length) planet.owner='player';
  planet.contested=open.some(item=>item.factions.length>1);
  sector.liberated=sector.completed.length===sector.missions.length;
  return true;
}


let strategyView='galaxy', strategySystem, strategyPlanet, strategyVisit=0;
const strategyPrevious={sector:'galaxy',system:'sector',briefing:'system',liberated:'galaxy'};

function closeSectorMap() {
  const panel=$('strategy');
  if(!panel.hidden){
    strategyVisit++;
    $('strategyScene').removeAttribute('src');
    $('strategyCards').replaceChildren();
    $('strategyObjects').replaceChildren();
  }
  panel.hidden=true;
  combatComputer.discard('strategy:');
}

function returnFromStrategy() {
  if(strategyView==='galaxy')leaveMatch();
  else openSectorMap(strategyPrevious[strategyView]);
}

if(typeof document!=='undefined')document.getElementById('strategy').addEventListener('keydown',event=>{
  if(event.key==='Escape'){
    event.preventDefault();
    event.stopPropagation();
    if(!event.repeat)returnFromStrategy();
  }else if(event.key==='Enter'&&event.repeat)event.preventDefault();
  else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)){
    event.preventDefault();
    navigateController($('strategy'),['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(event.key)+12);
  }
});

function strategyReadout({title,control,rows=[],copy='',story='',briefing=false,factions=[]}) {
  const panel=$('strategyIntel');
  panel.style.setProperty('--faction',strategyColor(control.owner));
  const heading=strategyElement('h2',title);
  const icon=strategyInsignia(control.owner);
  if(icon)heading.prepend(icon);
  panel.replaceChildren(heading,strategyElement('p',control.status,'strategy-status'));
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
  if(briefing){
    const transmission=strategyElement('div','','strategy-transmission');
    const label=strategyElement('span','Kristin · Mission briefing','strategy-transmission-label');
    const state=strategyElement('span','Standing by','strategy-voice-state');
    state.id='strategyVoiceState';
    const signal=strategyElement('span','','strategy-wave');
    signal.setAttribute('aria-hidden','true');
    for(let i=0;i<19;i++){
      const bar=strategyElement('i');
      bar.style.setProperty('--bar',i);
      signal.append(bar);
    }
    transmission.append(label,state,signal);
    panel.append(transmission);
  }
  if(factions.length){
    const presence=strategyElement('div','','strategy-presence');
    presence.append(strategyElement('small',briefing?'Hostile factions':'Other factions present'),
      ...factions.map(strategyFactionLabel));
    panel.append(presence);
  }
}

function strategyProgress(sector,view) {
  const label=$('strategyProgressLabel');
  const marks=$('strategyProgress');
  if(view==='galaxy'){
    const liberated=new Set(campaign.liberatedSectors??[]);
    if(sector.liberated)liberated.add(sector.id);
    const sectors=new Set([...campaignGalaxy.sectors.map(definition=>definition.id),sector.id,...liberated]);
    const total=sectors.size;
    label.textContent='Galactic liberation';
    const charted=liberated.size;
    $('strategyProgressCount').textContent=charted+' / '+total+' sectors';
    marks.replaceChildren();
    return;
  }
  const total=sector.missions.length;
  label.textContent='Sector progress';
  $('strategyProgressCount').textContent=sector.completed.length+' / '+total;
  marks.replaceChildren(...sector.missions.slice(0,12).map((_,index)=>
    strategyElement('i','',index<sector.completed.length?'secured':'')));
}

function strategyVoice(key,text) {
  if(!text)return;
  combatComputer.announce(key,text,2);
  const visit=strategyVisit;
  let previous;
  const monitor=()=>{
    if(visit!==strategyVisit)return;
    const state=combatComputer.announcementState(key);
    if(previous!==state){
      previous=state;
      const label=$('strategyVoiceState');
      if(label){
        label.textContent=({playing:'Transmitting',queued:'Standing by',complete:'Transmission complete'})[state]??'Text briefing';
        label.parentElement.dataset.voice=state;
      }
    }
    if(state==='queued'||state==='playing')setTimeout(monitor,80);
  };
  monitor();
}

function strategyPlanetIntel(sector,planet,control) {
  const visual=planetVisual(sector,planet);
  return {title:planet.name,control,rows:[
    ['Control',[strategyControlLabel(control)]],
    ['Biome',planet.biome],
    ['Atmosphere',visual.density??environmentDefinitions[planet.biome].atmosphere],
    ['Terrain',visual.geology??planet.biome],
    ['Function',visual.function??'Unclassified']
  ],factions:control.presence};
}

function openSectorMap(view='galaxy') {
  const sector=campaign.sector;
  if(!sector)return;
  const next=sector.missions[sector.completed.length];
  const planet=sector.planets.find(item=>item.id===strategyPlanet);
  const system=sector.systems.find(item=>item.id===strategySystem);
  if((view==='briefing'&&(!next||planet?.id!==next.planetId))||
    (view==='system'&&!system))view='sector';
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
  strategyView=view;
  panel.hidden=false;
  panel.dataset.view=view;
  scene.removeAttribute('src');
  cards.replaceChildren();
  objects.replaceChildren();
  $('strategyIntel').replaceChildren();
  $('strategyHeadingMark').replaceChildren();
  $('strategyObjective').textContent='';
  const action=$('strategyAction');
  action.hidden=true;
  const nodes=[];
  const opinion=worlds=>strategyPoliticalControl(worlds,sector.missions,sector.completed);
  const sectorControl=opinion(sector.planets);
  let heading, background, context, systemLayout;
  if(view==='galaxy'){
    heading='Galactic Operations';
    background='galaxy';
    if(!campaignLibraryLoaded)loadCampaignSectorLibrary().then(added=>{
      if(added&&strategyVisit===visit)openSectorMap('galaxy');
    });
    const liberated=new Set(campaign.liberatedSectors??[]);
    if(sector.liberated)liberated.add(sector.id);
    const definitions=campaignGalaxy.sectors.some(definition=>definition.id===sector.id)?campaignGalaxy.sectors:
      [...campaignGalaxy.sectors,sector];
    panel.classList.toggle('strategy-dense',definitions.length>4);
    const archives=new Map(campaign.sectorArchive?.map(saved=>[saved.id,saved]));
    for(const [index,definition] of definitions.entries()){
      const active=definition.id===sector.id;
      const archived=archives.get(definition.id);
      const saved=active?sector:archived;
      const chart=saved??previewSector(campaign.environmentSeed,definition,phase3Forces);
      const control=liberated.has(chart.id)?{owner:'player',status:'Liberated',presence:[]}:
        chart.control??strategyPoliticalControl(saved.planets,saved.missions,saved.completed);
      const missions=saved?.missions??definition.stages;
      nodes.push({title:chart.name,control,x:chart.chart?.x??(20+index%5*14),y:chart.chart?.y??(32+Math.floor(index/5)*12),
        intel:{title:chart.name,control,rows:[['Control',[strategyControlLabel(control)]],
          ['Star systems',String(definition.systems.length)],['Sector progress',(saved?.completed.length??0)+' / '+missions.length+' objectives']],
          factions:control.presence},
        prefetch:strategyAsset(chart.chart?.background??'region-meridian'),
        activate:!liberated.has(chart.id)&&(!sector.started||active||sector.liberated)?()=>{
          if(!active)selectCampaignSector(definition);
          openSectorMap('sector');
        }:null});
    }
  }else if(view==='sector'){
    heading=sector.name;
    background=sector.chart?.background??'region-meridian';
    for(const destination of sector.systems){
      const worlds=sector.planets.filter(item=>item.systemId===destination.id);
      const control=opinion(worlds);
      const available=worlds.some(world=>world.id===next?.planetId);
      nodes.push({title:destination.name,control,x:destination.x,y:destination.y,art:destination.star??'star-yellow-white',
        intel:{title:destination.name,control,copy:sector.synopsis,
          rows:[['Control',[strategyControlLabel(control)]],
            ['Destinations',worlds.map(world=>world.name).join(' · ')||'No charted worlds']],factions:control.presence},
        prefetch:strategyAsset(destination.background??'region-violet'),
        activate:available?()=>{strategySystem=destination.id;openSectorMap('system');}:null});
    }
  }else if(view==='system'){
    heading=system.name+' System';
    background=system.background??'region-violet';
    systemLayout=strategySystemPositions(sector,system);
    const star=strategyElement('img','','strategy-system-star');
    star.alt='';
    star.style.left=systemLayout.center.x+'%';
    star.style.top=systemLayout.center.y+'%';
    strategyImage(star,strategyAsset(system.star??'star-yellow-white'),'',visit);
    objects.append(star);
    for(const point of systemLayout.centers){
      const target=point.planet;
      const control=opinion([target]);
      nodes.push({...point,title:target.name,control,planet:{...target,visual:planetVisual(sector,target),
        lightFromRight:point.x<systemLayout.center.x},
        intel:strategyPlanetIntel(sector,target,control),
        prefetch:target.id===next?.planetId?strategyBattleArtwork(target.biome,next.artwork,next.fortress):'',
        activate:target.id===next?.planetId?()=>{strategyPlanet=target.id;openSectorMap('briefing');}:null});
    }
  }else if(view==='briefing'){
    const control=opinion([planet]);
    heading=planet.name;
    $('strategyObjective').textContent=(strategyFaction(control.owner)?.name??'Independent')+' · '+control.status;
    const icon=strategyInsignia(control.owner);
    if(icon)$('strategyHeadingMark').append(icon);
    panel.style.setProperty('--heading-faction',strategyColor(control.owner));
    strategyPanorama(planet.biome,next.artwork,next.fortress,visit);
    context={title:next.title,control:{...control,status:''},copy:next.objective,story:next.briefing.text,briefing:true,factions:next.factions};
    action.textContent='Ⓐ DEPLOY';
    action.onclick=()=>deploySectorMission(next);
    action.hidden=false;
    combatComputer.prefetch?.(next.briefing.text,planet);
    if(typeof warmMissionAssets==='function')warmMissionAssets(next,planet.biome);
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      audio.resume().catch(()=>{});
    }catch{}
  }else if(view==='liberated'){
    heading='Sector liberated';
    background=sector.chart?.background??'region-meridian';
    context={title:sector.name,control:sectorControl,copy:sector.outcome??'Territory secured. Regional supply routes are open to friendly traffic.',
      rows:[['Territorial control',[strategyFactionLabel('player')]],
        ['Objectives secured',sector.missions.filter(mission=>sector.completed.includes(mission.id)).map(mission=>mission.title).join(' · ')]]};
    action.textContent='Ⓐ GALACTIC OPERATIONS';
    action.onclick=()=>openSectorMap('galaxy');
    action.hidden=false;
  }

  $('strategyTitle').textContent=heading;
  $('strategyHint').textContent=({galaxy:'Select sector',sector:'Select system',system:'Select destination'})[view]??'';
  strategyProgress(sector,view);
  if(background)strategyImage(scene,strategyAsset(background),strategyAsset('galaxy'),visit);
  strategyChart(view,nodes,systemLayout);
  for(const node of nodes){
    const element=strategyNode(node,visit);
    if(node.activate)element.addEventListener('focus',()=>{
      strategyReadout(node.intel);
      strategyPrefetch(node.prefetch);
    });
    cards.append(element);
  }
  if(context)strategyReadout(context);
  else if(nodes.length&&!nodes.some(node=>node.activate))strategyReadout(nodes[0].intel);
  const target=cards.querySelector('button')??(!action.hidden?action:panel);
  target.focus({preventScroll:true});
  const stage=panel.querySelector('.strategy-stage');
  stage.getAnimations().forEach(animation=>animation.cancel());
  if(!windMotionReduced()){
    const backward=strategyPrevious[previous]===view;
    stage.animate([{opacity:.6,transform:'scale('+(backward?'1.06':'.94')+')'},{opacity:1,transform:'scale(1)'}],
      {duration:340,easing:'cubic-bezier(.2,.72,.26,1)'});
  }
  if(view==='briefing')strategyVoice('strategy:briefing:'+next.id+':'+visit,next.briefing.text);
  if(view==='liberated')strategyVoice('strategy:liberation:'+visit,sectorVoiceBriefings.liberation[0]);
}

function deploySectorMission(mission) {
  const sector=campaign.sector;
  if(sector.missions[sector.completed.length]!==mission||$('strategy').hidden||strategyView!=='briefing')return;
  closeSectorMap();
  sector.started=true;
  round=sector.completed.length+1;
  $('map').value=campaign.route[round-1];
  deploy(round>1||Boolean(campaign.sectorArchive?.length),'campaign');
}

function sectorContinuation(sector) {
  if(sector.liberated)return {view:'liberated'};
  const previous=sector.missions[sector.completed.length-1];
  const mission=sector.missions[sector.completed.length];
  const planet=sector.planets.find(target=>target.id===mission.planetId);
  const old=sector.planets.find(target=>target.id===previous?.planetId);
  const view=old?.id===planet.id?'briefing':old?.systemId===planet.systemId?'system':'sector';
  return {view,planetId:planet.id,systemId:planet.systemId};
}

function continueSectorCampaign() {
  const sector=campaign.sector;
  const next=sectorContinuation(sector);
  strategySystem=next.systemId;
  strategyPlanet=next.planetId;
  if(sector.liberated)campaign.liberatedSectors=[...new Set([...(campaign.liberatedSectors??[]),sector.id])];
  openSectorMap(next.view);
}
