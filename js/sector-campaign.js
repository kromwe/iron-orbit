'use strict';

// Stable content IDs and a versioned generation snapshot keep existing campaigns independent
// of later additions to the catalog. Biomes and factions resolve against the shared registries.
const sectorGenerationVersion = 1;
const campaignGalaxy = {
  id:'frontier', name:'Frontier Command',
  sectors:[{
    id:'breadbasket', names:['Meridian Reach','Harrow Reach','Cinder Vale'],
    synopsis:'An occupation has cut the agricultural shipments that keep neighboring colonies supplied. Restore the supply chain and break the occupying command.',
    factions:['crimson-dominion','obsidian-syndicate','iron-marauders','helix-coalition'],
    systems:[{id:'meridian',name:'Meridian',x:24,y:64},{id:'relay',name:'Far Relay',x:74,y:34}],
    stages:[
      {id:'harvest',system:'meridian',title:'Liberate the colony',objective:'Secure the agricultural settlements and restore food shipments.',mechs:[1],
        sites:[{id:'veridian',name:'Veridian IV',biome:'Highlands',kind:'planet',brief:'agricultural',tags:['agricultural','civilian']}]},
      {id:'ore',system:'meridian',title:'Reclaim the mines',objective:'Recover the mineral supply needed to repair the regional transport fleet.',mechs:[1,2],
        sites:[{id:'selene',name:'Selene-7',biome:'Lunar frontier',kind:'moon',brief:'mining',tags:['mining']},
          {id:'vesper',name:'Vesper',biome:'Alien',kind:'planet',brief:'technology',tags:['rare-minerals','mining']}]},
      {id:'power',system:'relay',title:'Restore production',objective:'Restart the energy supply that powers civilian logistics.',mechs:[1,2],
        sites:[{id:'khepri',name:'Khepri IX',biome:'Desert',kind:'planet',brief:'fuel',tags:['fuel-production']},
          {id:'pyra',name:'Pyra',biome:'Volcanic',kind:'planet',brief:'geothermal',tags:['energy-production','industrial']}]},
      {id:'port',system:'relay',title:'Reopen the spaceport',objective:'Remove the blockade and reopen interplanetary trade routes.',mechs:[2,3],
        sites:[{id:'nexus',name:'Nexus Prime',biome:'Ruined city',kind:'planet',brief:'spaceport',tags:['trade','transportation']}]},
      {id:'command',system:'relay',title:'Break the occupation',objective:'Destroy the enemy command center to liberate the sector.',mechs:[0],fortress:true,
        sites:[{id:'khepri',name:'Khepri IX',biome:'Desert',kind:'planet',brief:'fortress',tags:[]}]}
    ]
  }]
};

function sectorRandom(seed) {
  let value=seed>>>0;
  return ()=>{
    value=(value+0x6d2b79f5)>>>0;
    let mixed=Math.imul(value^(value>>>15),value|1);
    mixed^=mixed+Math.imul(mixed^(mixed>>>7),mixed|61);
    return ((mixed^(mixed>>>14))>>>0)/4294967296;
  };
}

function generateSector(seed, definition, registry) {
  const random=sectorRandom(seed);
  const pickOne=list=>list[Math.floor(random()*list.length)];
  const available=[...new Set(definition.factions)].filter(id=>registry.faction(id));
  const occupier=pickOne(available);
  const rival=pickOne(available.filter(id=>id!==occupier));
  const presence=[occupier,rival].filter(Boolean);
  const visualFamilies=new Set();
  const systems=definition.systems.map(system=>({...system,id:definition.id+'/'+system.id}));
  const planets=new Map(), missions=[];
  for (const [index,stage] of definition.stages.entries()) {
    const site=pickOne(stage.sites);
    const systemId=definition.id+'/'+stage.system;
    const planetId=systemId+'/'+site.id;
    const artwork=stage.fortress?null:chooseCampaignEnvironment(site.biome,site.tags,visualFamilies,random());
    const environment=environmentArtwork(site.biome,artwork);
    if (!stage.fortress) visualFamilies.add(environment.visualFamily??environment.id);
    const options=sectorVoiceBriefings[site.brief];
    const briefing=Math.floor(random()*options.length);
    const opposition=index>=2&&!stage.fortress&&rival?[occupier,rival]:[occupier];
    if (!planets.has(planetId)) planets.set(planetId,{id:planetId,systemId,name:site.name,kind:site.kind,
      biome:site.biome,owner:occupier,contested:false});
    if (opposition.length>1) planets.get(planetId).contested=true;
    missions.push({id:definition.id+'/'+stage.id,planetId,title:stage.title,objective:stage.objective,
      fortress:Boolean(stage.fortress),factions:opposition,mechs:pickOne(stage.mechs),artwork,
      briefing:{category:site.brief,variant:briefing,text:options[briefing]}});
  }
  return {version:sectorGenerationVersion,seed:seed>>>0,galaxyId:campaignGalaxy.id,id:definition.id,name:pickOne(definition.names),
    synopsis:definition.synopsis,systems,planets:[...planets.values()],missions,presence,completed:[],liberated:false};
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
      mission.artwork===state.campaign.environments[index]&&factionIds(mission.factions)&&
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
const strategyPrevious={sector:'galaxy',system:'sector',planet:'system',briefing:'planet',liberated:'sector'};

function strategyElement(tag,text,className) {
  const element=document.createElement(tag);
  if (text) element.textContent=text;
  if (className)element.className=className;
  return element;
}

function strategyCard(title,detail,action,{recommended=false,x,y,planet,status='available',color}={}) {
  const card=strategyElement('button','','strategy-card');
  card.type='button';
  card.dataset.status=status;
  if (x!=null) {
    card.classList.add('strategy-node');
    card.style.setProperty('--point-x',x+'%');
    card.style.setProperty('--point-y',y+'%');
    if(color)card.style.setProperty('--point-faction',color);
    if(planet){
      const globe=document.createElement('canvas');
      globe.width=globe.height=84;
      globe.setAttribute('aria-hidden','true');
      globe.className='strategy-globe'+(planet.kind==='moon'?' moon':'');
      strategicPlanetSurface(globe,planet.biome,Array.from(planet.id).reduce((seed,char)=>seed+char.charCodeAt(0),0));
      card.append(globe);
    }else card.append(strategyElement('i','','strategy-beacon'));
  }
  card.append(strategyElement('strong',title),strategyElement('span',detail));
  if (recommended)card.classList.add('recommended');
  card.onclick=action;
  return card;
}

function strategyFactions(ids) {
  return ids.map(id=>{
    const faction=phase3Forces.faction(id);
    const label=strategyElement('span',faction.name,'strategy-faction');
    const icon=document.createElement('canvas');
    icon.width=24;
    icon.height=24;
    const ctx=icon.getContext('2d');
    ctx.scale(1.45,1.45);
    drawFactionInsignia(ctx,faction,faction.palette.accent);
    label.prepend(icon);
    label.style.setProperty('--faction',faction.palette.accent);
    return label;
  });
}

function strategyVoice(id,text) {
  combatComputer.announce('strategy:'+id,text,2);
}

function closeSectorMap() {
  const panel=$('strategy');
  if (!panel.hidden) {
    $('strategyScene').onerror=null;
    $('strategyScene').removeAttribute('src');
  }
  panel.hidden=true;
  if (typeof combatComputer!=='undefined')combatComputer.discard('strategy:');
}

function returnFromStrategy() {
  if(strategyView==='galaxy')leaveMatch();
  else openSectorMap(strategyPrevious[strategyView]);
}

function strategyBreadcrumbs(view,sector,system,planet) {
  const trail=$('strategyLocation');
  trail.replaceChildren();
  const path=[['Mission Control',()=>leaveMatch()]];
  if(view!=='galaxy')path.push(['Galaxy',()=>openSectorMap('galaxy')]);
  if(['system','planet','briefing','liberated'].includes(view))path.push([sector.name,()=>openSectorMap('sector')]);
  if(['planet','briefing'].includes(view))path.push([system.name,()=>openSectorMap('system')]);
  if(view==='briefing')path.push([planet.name,()=>openSectorMap('planet')]);
  for(const [label,open] of path){
    const crumb=strategyElement('button',label,'strategy-crumb');
    crumb.type='button';
    crumb.onclick=open;
    trail.append(crumb);
  }
}

function strategyStatus(planet,available) {
  if(planet.owner==='player')return ['liberated','Liberated'];
  if(available)return [planet.contested?'contested':'occupied',planet.contested?'Contested · Available':'Occupied · Available'];
  return ['locked',planet.contested?'Contested · Locked':'Occupied · Locked'];
}

if(typeof document!=='undefined')document.getElementById('strategy').addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  event.preventDefault();
  event.stopPropagation();
  returnFromStrategy();
});

function openSectorMap(view='galaxy') {
  const sector=campaign.sector;
  if (!sector) return;
  if (strategyView!==view) combatComputer.discard('strategy:');
  strategyView=view;
  strategyVisit++;
  cancelAI();
  releaseEnvironmentArt();
  inMatch=false;
  selectBattleSoundtrack();
  $('match').hidden=true;
  $('menu').hidden=true;
  $('story').hidden=true;
  const panel=$('strategy');
  panel.hidden=false;
  panel.dataset.view=view;
  const sceneImage=$('strategyScene');
  sceneImage.onerror=null;
  sceneImage.removeAttribute('src');
  const next=sector.missions[sector.completed.length];
  const system=sector.systems.find(item=>item.id===strategySystem);
  const planet=sector.planets.find(item=>item.id===strategyPlanet);
  const objectives=sector.missions.filter(item=>item.planetId===planet?.id);
  const mission=objectives.includes(next)?next:objectives.find(item=>!sector.completed.includes(item.id))??objectives[0];
  const cards=$('strategyCards');
  cards.replaceChildren();
  cards.dataset.view=view;
  $('strategyProgress').max=sector.missions.length;
  $('strategyProgress').value=sector.completed.length;
  $('strategyProgressLabel').textContent=sector.completed.length+' / '+sector.missions.length+' objectives secured';
  $('strategyFactionList').replaceChildren(...strategyFactions(planet&&['planet','briefing'].includes(view)?
    mission.factions:sector.presence));
  strategyBreadcrumbs(view,sector,system,planet);
  const chartPlanets=view==='system'?strategySystemPositions(sector.planets.filter(body=>body.systemId===system.id)):[];
  strategicChart(view,sector,system,planet,chartPlanets);
  const stage=panel.querySelector('.strategy-stage');
  stage.getAnimations().forEach(animation=>animation.cancel());
  if(!windMotionReduced())stage.animate([{opacity:.55,transform:'scale(.985)'},{opacity:1,transform:'scale(1)'}],
    {duration:310,easing:'cubic-bezier(.18,.82,.35,1)'});
  const heading={galaxy:'Galactic operations',sector:sector.name,system:system?.name,
    planet:planet?.name,briefing:mission?.title,liberated:'Sector liberated'};
  const intelligence={galaxy:sector.synopsis,sector:sector.synopsis,system:'Select a destination.',
    planet:mission?.objective,briefing:mission?.briefing.text,liberated:sectorVoiceBriefings.liberation[0]};
  $('strategyTitle').textContent=heading[view];
  $('strategyIntel').textContent=intelligence[view];
  $('strategyObjective').textContent=view==='briefing'?mission.objective:
    next?'Recommended · '+next.title:sector.name+' · All objectives secured';
  const add=(...args)=>cards.append(strategyCard(...args));
  const choosePlanet=target=>{strategyPlanet=target.id;openSectorMap('planet');};
  if(view==='galaxy'){
    const destinations=sector.started?[campaignGalaxy.sectors.find(definition=>definition.id===sector.id)]:
      campaignGalaxy.sectors;
    if(destinations.length>1)cards.dataset.view='catalog';
    for(const definition of destinations.filter(Boolean)){
      const active=definition.id===sector.id;
      add(active?sector.name:definition.names[0],active&&sector.liberated?'Liberated':'Active operation',()=>{
        if(!active)selectCampaignSector(definition);
        openSectorMap('sector');
        strategyVoice('enter:'+definition.id,sectorVoiceCallouts.enter);
      },{recommended:active,status:sector.liberated?'liberated':'occupied',...(destinations.length===1?{x:53,y:48}:{})});
    }
  }
  if(view==='sector')for(const destination of sector.systems) {
    const recommended=sector.planets.some(target=>target.systemId===destination.id&&target.id===next?.planetId);
    const local=sector.planets.filter(body=>body.systemId===destination.id);
    const owner=local.find(body=>body.owner!=='player')?.owner;
    const status=!owner?'liberated':local.some(body=>body.contested)?'contested':'occupied';
    add(destination.name,(recommended?'Available · ':'')+status,
      ()=>{strategySystem=destination.id;openSectorMap('system');},{recommended,status,x:destination.x,y:destination.y,
        color:owner?phase3Forces.faction(owner).palette.accent:'#74e6c5'});
  }
  if(view==='system')for(const {planet:target,x,y} of chartPlanets){
    const available=target.id===next?.planetId;
    const [status,description]=strategyStatus(target,available);
    add(target.name,target.kind+' · '+description,()=>choosePlanet(target),
      {recommended:available,planet:target,status,x,y,
        color:target.owner==='player'?'#74e6c5':phase3Forces.faction(target.owner).palette.accent});
  }
  if(view==='planet'){
    const [,status]=strategyStatus(planet,mission===next);
    $('strategyIntel').textContent=planet.biome+' · '+status+'. '+mission.objective;
    strategyPanorama(planet.biome,mission.artwork,false,true);
    for(const objective of objectives){
      if(objective===next)add('Mission briefing',objective.title,()=>enterSectorBriefing(objective),{recommended:true});
      else cards.append(strategyElement('div',objective.title+' · '+(sector.completed.includes(objective.id)?'Completed':'Locked'),'strategy-card'));
    }
  }
  if(view==='briefing'){
    strategyPanorama(planet.biome,mission.artwork,mission.fortress);
    add('Ⓐ DEPLOY',planet.name+' · '+planet.biome,()=>deploySectorMission(mission),{recommended:true});
  }
  if(view==='liberated')add('MISSION CONTROL','Awaiting next assignment',()=>leaveMatch(),{recommended:true});
  (cards.querySelector('.recommended')??cards.querySelector('button')??$('strategyLocation').lastElementChild).focus({preventScroll:true});
}

function enterSectorBriefing(mission) {
  openSectorMap('briefing');
  const planet=campaign.sector.planets.find(candidate=>candidate.id===mission.planetId);
  if(typeof warmMissionAssets==='function')warmMissionAssets(mission,planet.biome);
  try {
    audio??=new (window.AudioContext||window.webkitAudioContext)();
    audio.resume().catch(()=>{});
  } catch {}
  strategyVoice('briefing:'+mission.id+':'+strategyVisit,mission.briefing.text);
}

function deploySectorMission(mission) {
  const sector=campaign.sector;
  if (sector.missions[sector.completed.length]!==mission||$('strategy').hidden) return;
  closeSectorMap();
  sector.started=true;
  round=sector.completed.length+1;
  $('map').value=campaign.route[round-1];
  deploy(round>1,'campaign');
}

function continueSectorCampaign() {
  const sector=campaign.sector;
  if (sector.liberated) {
    openSectorMap('liberated');
    strategyVoice('liberation',sectorVoiceBriefings.liberation[0]);
    return;
  }
  const planet=sector.planets.find(target=>target.id===sector.missions[sector.completed.length].planetId);
  strategySystem=planet.systemId;
  openSectorMap('sector');
  strategyVoice('available:'+sector.completed.length,sectorVoiceCallouts.available);
}
