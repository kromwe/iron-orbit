'use strict';

const campaignProgressionRules=Object.freeze({
  startingUnits:['vanguard'],trainingReward:'phantom',
  opportunityMaterials:1,planetMaterials:3,sectorMaterials:6,
  recoveryCost:{light:7,medium:9,heavy:13,superheavy:16},
  acquisitions:[
    {unit:'marauder',securedSectors:1},
    {unit:'longbow',securedSectors:3},
    {unit:'titan',securedSectors:5},
    {unit:'behemoth',securedSectors:8}
  ],
  acquisitionIntel:{
    vanguard:{role:'Frontline artillery',description:'Versatile fire support with jump jets for a higher firing position.'},
    phantom:{role:'Electronic warfare',description:'Precision fire and electromagnetic weapons for disrupting hostile systems.'},
    marauder:{role:'Assault support',description:'Rocket salvos and area-denial ordnance for attacking fortified positions.'},
    longbow:{role:'Long-range artillery',description:'Precision strikes against distant targets.'},
    titan:{role:'Heavy siege',description:'Twin cannons and high-impact ordnance for taking on armoured targets.'},
    behemoth:{role:'Superheavy assault',description:'Heavy ordnance backed by the strongest armour in the roster.'}
  }
});

const campaignStartingSeats=()=>campaignProgressionRules.startingUnits.map(id=>playerUnitIds.indexOf(id));
const campaignTrainingReward=()=>playerUnitIds.indexOf(campaignProgressionRules.trainingReward);
const campaignRosterOrder=run=>run?.progression?.owned??types.map((_,index)=>index);

const campaignTraining=Object.freeze([
  {id:'engagement',title:'Colonial Distress Call',objective:'Open the supply route',
    briefing:'Drive off the hostile unit threatening a farming colony. XR-01 Vanguard is ready to deploy.',
    cues:['tutorialIntro','tutorialAim'],units:[{x:600,t:4,armour:95}],next:'stores',
    guidance:['SELECT A WEAPON · SET ELEVATION AND POWER','Follow the cyan reference. Local gravity and wind affect the shot.']},
  {id:'stores',title:'Recover Combat Systems',objective:'Rearm and defend the colony',
    briefing:'Restore armour and targeting in Tactical Stores, activate a shield, or call in emergency resupply while the control flashes. Vanguard can jump and still fire during the same turn.',
    cues:['trainingStores','tutorialSupport'],units:[{x:640,t:4,armour:75}],next:'combined-arms',
    setup:{armour:.55,systems:['targeting'],equipment:{shield:1,armour:1,systems:1,orbital:0},beacon:true},
    guidance:['TRY TACTICAL STORES OR RESUPPLY','Repair, recover targeting, or raise a shield. Jump to change your firing position.']},
  {id:'combined-arms',title:'Intercept the Raiding Force',objective:'Defeat the scout and incoming helicopter',
    briefing:'Knock out the armoured scout, then aim above the terrain to intercept a helicopter. The Scavenger can recover supplies from eligible wrecks.',
    cues:['trainingCombined'],units:[{x:670,t:0,vehicle:'scouter'}],reinforcement:'viper',next:'relations',
    guidance:['INTERCEPT THE RAIDERS','Defeat the scout. Watch for the incoming helicopter.']},
  {id:'relations',title:'Defend the Settlement',objective:'Defeat the raiders alongside local defenders',
    briefing:'Local Militia are defending the settlement. Protect their unit and avoid the neutral survey patrol. A yellow aiming reference warns of collateral damage.',
    cues:['trainingRelations'],units:[{x:765,t:4,armour:90},
      {x:380,t:3,armour:115,faction:'local-militia',relation:'friendly'},
      {x:535,t:4,armour:95,faction:'frontier-collective',relation:'neutral'}],next:'orbital',
    guidance:['PROTECT LOCAL FORCES','Green identifies friendlies. Avoid neutral casualties and heed yellow targeting warnings.']},
  {id:'orbital',title:'Orbital Fire Support',objective:'Clear the hostile firing position',
    briefing:'Orbital support is charged. Open the targeting map, choose a strike position clear of friendlies and neutrals, and authorize the strike.',
    cues:['trainingOrbital'],units:[{x:655,t:4,armour:65},
      {x:360,t:3,armour:115,faction:'local-militia',relation:'friendly'}],setup:{orbital:100},next:'refit',retain:true,
    guidance:['ORBITAL STRIKE READY','Use the tactical map to place and authorize a strike.']},
  {id:'refit',title:'Liberate the Colony',objective:'Remove the remaining threat and complete the operation',
    briefing:'Vanguard carries its armour, ammunition and supplies forward. Liberation refits operational chassis. Destroyed chassis require Salvage & Recommissioning.',
    cues:['trainingRefit'],units:[{x:640,t:4,armour:75}],reward:'intro',
    guidance:['SECURE THE COLONY','Finish the operation to refit Vanguard and earn a reserve chassis.']}
]);
const campaignTrainingById=new Map(campaignTraining.map(stage=>[stage.id,stage]));
function campaignTrainingStage(run){
  return campaignTrainingById.get(run?.progression?.training?.stage)??campaignTraining[0];
}

const campaignOpportunityPolicy=Object.freeze({
  convoy:'The transports escaped. This interception window has closed.',
  colony:'The colony lost essential facilities. This defense cannot be repeated.',
  rescue:'The required rescue units could not be saved. The rescue window has closed.',
  hold:'The position was lost before the relief window opened.',
  infrastructure:'Required infrastructure was lost. The original liberation objective is no longer possible.',
  escort:'The required transports did not reach safety. This escort cannot be repeated.'
});

function campaignOperationPolicy(mission){
  return campaignOpportunityPolicy[mission?.operation?.kind]??null;
}

function campaignRosterOwned(run,t){
  return !run?.progression||run.progression.owned.includes(t);
}

function campaignTutorialPending(run){
  return run?.progression?.tutorial==='briefing';
}

function createCampaignProgression(run,legacy=false){
  if(!legacy)run.inventoryVersion=1;
  run.progression={tutorial:legacy?'legacy':'briefing',
    owned:legacy?types.map((_,t)=>t):campaignStartingSeats(),
    acquired:[],recommissioned:[],materials:0,claims:[],losses:0,eliminations:0,
    partialHistory:legacy,terminal:null};
}

function migrateCampaignProgression(run){
  if(run&&!run.progression)createCampaignProgression(run,true);
}

function finishCampaignTutorial(run,outcome){
  if(!campaignTutorialPending(run)||!['completed','skipped'].includes(outcome))return false;
  const state=run.progression;
  state.tutorial=outcome;
  delete state.training;
  state.owned.push(campaignTrainingReward());
  state.acquired.push(campaignTrainingReward());
  return true;
}

function validCampaignProgression(run){
  const state=run?.progression;
  if(state===undefined)return true;
  const roster=list=>Array.isArray(list)&&new Set(list).size===list.length&&
    list.every(index=>Number.isInteger(index)&&types[index]);
  const nonnegative=value=>Number.isSafeInteger(value)&&value>=0;
  return Boolean(state&&['briefing','completed','skipped','legacy'].includes(state.tutorial)&&
    [null,'victory','defeat'].includes(state.terminal)&&typeof state.partialHistory==='boolean'&&
    roster(state.owned)&&roster(state.acquired)&&campaignStartingSeats().every(t=>state.owned.includes(t))&&
    state.acquired.every(t=>state.owned.includes(t))&&(run.lostChassis??[]).every(t=>state.owned.includes(t))&&
    (run.activeChassis===undefined||state.owned.includes(run.activeChassis))&&
    (state.tutorial!=='briefing'||state.owned.length===campaignStartingSeats().length)&&
    (state.training===undefined||state.tutorial==='briefing'&&campaignTrainingById.has(state.training?.stage)&&
      (!state.training.carry||state.training.stage==='refit'&&validCampaignRoster({...run,roster:{0:state.training.carry}})))&&
    Array.isArray(state.recommissioned)&&state.recommissioned.every(t=>state.owned.includes(t))&&
    Array.isArray(state.claims)&&new Set(state.claims).size===state.claims.length&&
    state.claims.every(key=>typeof key==='string'&&key.length<=160)&&
    [state.materials,state.losses,state.eliminations].every(nonnegative));
}

function campaignProgressTotals(run){
  const totals={sectors:0,systems:0,planets:0,missions:0};
  const sectors=[run.sector,...(run.sectorArchive??[])].filter(Boolean);
  for(const sector of sectors){
    const successful=new Set(sector.completed);
    const resolved=new Set(sector.resolved??sector.completed);
    const secured=missions=>missions.length&&missions.every(mission=>resolved.has(mission.id))&&
      missions.some(mission=>successful.has(mission.id));
    totals.missions+=successful.size;
    for(const system of sector.systems)if(secured(sectorSystemMissions(sector,system.id)))totals.systems++;
    for(const planet of sector.planets)if(secured(sector.missions.filter(mission=>mission.planetId===planet.id)))totals.planets++;
  }
  totals.sectors=new Set([...(run.liberatedSectors??[]),...sectors.filter(sector=>sector.liberated).map(sector=>sector.id)]).size;
  return totals;
}

function awardCampaignProgression(run,mission,won,refitted){
  const state=run.progression,rewards={materials:0,chassis:[]};
  if(!state||state.terminal||!won)return rewards;
  const award=(key,value)=>{
    if(state.claims.includes(key))return;
    state.claims.push(key);
    state.materials+=value;
    rewards.materials+=value;
  };
  if(campaignOperationPolicy(mission))award('operation:'+mission.id,campaignProgressionRules.opportunityMaterials);
  if(refitted){
    const sector=run.sector;
    const world=sector.planets.find(planet=>planet.id===mission.planetId);
    const scores=typeof campaignMissionThreat==='function'?sector.missions.flatMap((item,index)=>
      item.planetId===mission.planetId?[campaignMissionThreat(item,index+1,world.biome)]:[]):[];
    const tier=scores.length?campaignThreatRating(Math.max(...scores)).label:null;
    award('planet:'+mission.planetId,campaignProgressionRules.planetMaterials+({HIGH:1,SEVERE:2,EXTREME:2}[tier]??0));
  }
  if(run.sector.liberated)award('sector:'+run.sector.id,campaignProgressionRules.sectorMaterials);
  if(run.sector.liberated&&!campaignTutorialPending(run)){
    const {sectors}=campaignProgressTotals(run);
    for(const {unit,securedSectors} of campaignProgressionRules.acquisitions){
      const seat=playerUnitIds.indexOf(unit);
      if(state.owned.includes(seat)||sectors<securedSectors)continue;
      state.owned.push(seat);
      state.acquired.push(seat);
      rewards.chassis.push(seat);
    }
  }
  return rewards;
}

function campaignRecoveryCost(t){
  return campaignProgressionRules.recoveryCost[playerChassis[t]?.weightClass];
}

function canRecommission(run,t){
  const state=run?.progression,cost=campaignRecoveryCost(t);
  return Boolean(state&&!state.terminal&&!campaignTutorialPending(run)&&campaignRosterOwned(run,t)&&
    run.lostChassis.includes(t)&&run.lostChassis.length<state.owned.length&&cost&&state.materials>=cost);
}

function recommissionCampaignChassis(run,t){
  if(!canRecommission(run,t))return false;
  const state=run.progression;
  state.materials-=campaignRecoveryCost(t);
  state.recommissioned.push(t);
  discardDestroyedCampaignChassis(run);
  run.lostChassis=run.lostChassis.filter(id=>id!==t);
  if(run.destroyedInventory)delete run.destroyedInventory[t];
  return true;
}

const campaignTutorialArt='highlands-agricultural-valley-01';
let tutorialBattle=false;

function campaignTrainingMission(){
  const stage=campaignTrainingStage(campaign);
  return {factionStance:'hostile',participants:[
    {id:'crimson-dominion',relation:'hostile'},
    ...stage.units.filter(entry=>entry.relation).map(entry=>({id:entry.faction,relation:entry.relation}))
  ]};
}

function reinforceCampaignTraining(){
  if(!tutorialBattle||units[0]?.hp<=0)return false;
  const id=campaignTrainingStage(campaign).reinforcement;
  if(!id||aircraftSupport.active||aircraftSupport.trainingDispatched||
    units.slice(1).some(unit=>unit.hp>0&&combatHostile(units[0],unit)))return false;
  const unit=spawnCombatAircraft(id,battleProfile,W);
  aircraftSupport.trainingDispatched=true;
  aircraftSupport.active=unit;
  unit.sortieRound=combatRound;
  preloadCombatAircraft(id);
  return true;
}

function advanceCampaignTraining(){
  const stage=campaignTrainingStage(campaign);
  if(stage.reward==='intro')return continueCampaignTutorial('completed');
  const previous=campaign.progression.training;
  const unit=units[0];
  const carry=stage.retain?{hp:unit.hp,credits:unit.credits,angle:unit.angle,power:unit.power,
    ammo:[...unit.ammo],equipment:equipmentInventory(unit.equipment),ammoUpgrades:{...unit.ammoUpgrades},
    failedSystems:[...unit.failedSystems??[]],systemBands:unit.systemBands,jetDamage:unit.jetDamage}:undefined;
  campaign.progression.training={stage:stage.next,...(carry?{carry}:{})};
  if(!saveStrategicCampaign({view:'tutorial'})){
    if(previous)campaign.progression.training=previous;
    else delete campaign.progression.training;
    $('resultDetail').textContent='Campaign save unavailable. Try again.';
    return;
  }
  tutorialBattle=false;
  openSectorMap('tutorial');
}

function deployCampaignTutorial(){
  if(tutorialBattle||!campaignTutorialPending(campaign)||strategyView!=='tutorial'||$('strategyAction').disabled)return false;
  tutorialBattle=true;
  $('chassis').value=String(campaignStartingSeats()[0]);
  $('map').value='Highlands';
  $('diff').value='Easy';
  deploy(false,'campaign');
  return true;
}

function settleTutorialReward(outcome){
  if(!campaignTutorialPending(campaign))return true;
  const old=structuredClone(campaign.progression);
  const roster=campaign.roster;
  finishCampaignTutorial(campaign,outcome);
  if(outcome==='completed'){
    // Treat the introductory operation as its own planet. Its supplies never
    // enter the strategic roster and it never resolves a launch-campaign ID.
    campaign.roster={...roster,[campaignStartingSeats()[0]]:campaignInitialLoadout(campaign,campaignStartingSeats()[0])};
  }
  if(saveStrategicCampaign({view:'galaxy'}))return true;
  campaign.progression=old;
  if(roster===undefined)delete campaign.roster;
  else campaign.roster=roster;
  return false;
}

function continueCampaignTutorial(outcome){
  if(!settleTutorialReward(outcome)){
    $(tutorialBattle?'resultDetail':'strategySaveStatus').textContent='Campaign save unavailable. Try again.';
    return;
  }
  tutorialBattle=false;
  $('diff').value=normalDifficulty;
  openSectorMap('galaxy');
  const name=types[campaignTrainingReward()][0];
  $('strategySaveStatus').textContent=name+' acquired · Colonial assistance';
  combatComputer.announce('tutorial-reward',sectorVoiceCallouts.tutorialComplete,3);
  if(outcome==='skipped')combatComputer.announce('tutorial-acquired',sectorVoiceCallouts.newUnitAcquired,3);
}

function campaignTutorialReadout(){
  const training=campaignTrainingStage(campaign);
  if(training!==campaignTraining[0])return training.guidance;
  const stage=actorTurnClock(units[0]);
  const guidance=[
    ['SELECT A WEAPON · SET ELEVATION AND POWER','Follow the cyan reference. Local gravity and wind change the live shot. Fire when ready.'],
    ['CHECK ARMOUR · RESPOND TO HOSTILE FIRE','Use Tactical Stores for a shield or repair. Watch for openings after hostile turns.'],
    ['VANGUARD JUMP · FIRE FROM A HOVER','Jump without spending your shot. The Scavenger retrieves supplies from eligible wrecks.']
  ];
  return guidance[Math.min(guidance.length-1,Math.max(0,stage-1))];
}

function confirmCampaignRecommission(t){
  if(strategyView!=='recommission'||inMatch||!canRecommission(campaign,t))return;
  const cost=campaignRecoveryCost(t),name=types[t][0];
  confirmBattleAction('RECOMMISSION '+name.toUpperCase()+'?',
    'Spend '+cost+' recovery materials to return this chassis to operational service.',
    'Recommission',()=>{
      openSectorMap('recommission');
      $('strategySaveStatus').textContent=name+' recommissioned';
      combatComputer.announce('recommission:'+campaign.progression.recommissioned.length,sectorVoiceCallouts.recommissionComplete,3);
    },'Cancel',()=>{
      const old=structuredClone(campaign);
      if(recommissionCampaignChassis(campaign,t)&&saveStrategicCampaign({view:'recommission'}))return true;
      campaign=old;
      return false;
    });
}

function campaignBattleEliminations(){
  const player=units[0];
  const groundKills=units.slice(isFortressBattle()?2:1).filter(unit=>unit.hp<=0&&!unit.objectiveEscaped&&!unit.objectiveWithdrawn&&
    !unit.objectiveAsset&&!unit.fortress&&combatHostile(player,unit)).length;
  const airKills=(typeof aircraftSupport==='undefined'?[]:aircraftSupport.wrecks).filter(wreck=>
    combatHostile(player,{...wreck,ai:true})).length;
  return groundKills+airKills;
}

function campaignReportTotals(run){
  const totals=campaignProgressTotals(run),state=run.progression;
  const historical=state?.partialHistory;
  return [
    ['Sectors liberated',totals.sectors],['Systems secured',totals.systems],
    ['Planets liberated',totals.planets],['Missions completed',totals.missions],
    ['Hostile units eliminated',historical?(state.eliminations||'Unrecorded')+' since upgrade':state?.eliminations??'Unrecorded'],
    ['Iron Orbit units lost',historical?'At least '+Math.max(state.losses,run.lostChassis?.length??0):state?.losses??run.lostChassis?.length??0],
    ['Chassis acquired',historical?state.owned.length+' in roster':state?.acquired.length??'Unrecorded'],
    ['Units recommissioned',state?.recommissioned.length??0]
  ];
}

function operationReportStats(objective,won){
  if(!objective)return isFortressBattle()?(won?[['Command center','Destroyed']]:[]):[];
  const {rules}=objective,progress=campaignObjectiveProgress();
  if(rules.transports)return [['Transports intercepted',progress.intercepted+' / '+rules.required]];
  if(rules.survivors)return [[rules.rescueCount?'Friendly units surviving':'Assets surviving',
    progress.survivors+' / '+rules.survivors+' required'],
    ...(rules.rounds?[['Defensive rounds completed',Math.min(rules.rounds,Math.max(0,progress.round-1))+' / '+rules.rounds]]:[])];
  if(rules.designate)return [['Hostile commander',progress.commanderAlive?'Active':'Eliminated']];
  return won?[['Hostile forces','Eliminated']]:[];
}

function renderUnitAcquisitions(seats){
  const report=$('unitAcquisition');
  if(!report)return false;
  const key=seats.join('/');
  if(report.dataset.seats===key)return false;
  report.dataset.seats=key;
  const visible=seats.length>0;
  const panel=$('resultPanel');
  panel.toggleAttribute('data-acquisition',visible);
  $('resultReportBrand').textContent=visible?'IRON ORBIT // COMBAT REPORT':'IRON ORBIT // AFTER ACTION REPORT';
  $('resultObjectivesTitle').hidden=!visible;
  const transmission=$('resultTransmission');
  transmission.hidden=!visible;
  transmission.replaceChildren(...(visible?[kristinTransmission('Kristin ·','resultVoiceState')]:[]));
  report.hidden=!visible;
  report.replaceChildren(...seats.map(t=>{
    const card=strategyElement('div','','acquisition-unit');
    const art=strategyElement('div','','acquisition-art');
    const description=strategyElement('div','','acquisition-intel');
    const {role,description:capabilities}=campaignProgressionRules.acquisitionIntel[playerUnitIds[t]];
    const badge=strategyElement('small',role.toUpperCase(),'acquisition-role');
    badge.title=playerChassis[t].weightClass.toUpperCase()+' CLASS';
    badge.setAttribute('aria-label',role+' · '+badge.title);
    art.append(briefingChassisArtwork(t,0,'operational',true));
    description.append(strategyElement('strong',types[t][0],'acquisition-name'),badge,
      strategyElement('p',capabilities),strategyElement('span','AVAILABLE FOR DEPLOYMENT','acquisition-ready'));
    card.append(strategyElement('h3','NEW UNIT ACQUIRED'),art,description);
    return card;
  }));
  return true;
}

function watchAcquisitionTransmission(keys){
  const label=$('resultVoiceState');
  if(!label)return;
  let current=0;
  const monitor=()=>{
    if(label!==$('resultVoiceState')||$('result').hidden)return;
    const state=combatComputer.announcementState(keys[current]);
    if(state==='complete'&&current+1<keys.length){
      current++;
      setTimeout(monitor,80);
      return;
    }
    setKristinTransmissionState(label,state);
    if(state==='playing'||state==='queued')setTimeout(monitor,80);
  };
  monitor();
}

function acquisitionReportStats(run,training=false){
  const {count,total}=campaignLiberationProgress(run);
  const sector=run.sector;
  return [
    training?['Training waves',campaignTraining.length+' / '+campaignTraining.length]:
      ['Sector objectives',sector.completed.length+' / '+sector.missions.length],
    ['Campaign progress',count+' / '+total],
    ['Units lost',typeof reserveWrecks==='undefined'?0:reserveWrecks.length]
  ];
}

function renderCommandReport(win,terminal,settled,first){
  const isCampaign=mode==='campaign',pilot=units[0];
  const mission=isCampaign?activeSectorMission():null;
  const stats=[],detail=$('resultDetail'),action=$('resultAction');
  const reserves=remainingReserves().length-Number(pilot.hp>0);
  const insignia=commandedFaction(mode).insignia;
  const image=document.createElement('img');
  image.src=terminal?insignia.cinematic:insignia.tactical;
  image.alt='';
  $('resultIcon').replaceChildren(image);
  $('resultPanel').dataset.outcome=terminal?'terminal':settled?.consumed?'opportunity':win?'success':'failure';

  if(isCampaign&&tutorialBattle){
    // The final victory saves the completed outcome and clears the active wave.
    // The battlefield still owns this report until the commander continues.
    const pending=campaignTutorialPending(campaign);
    const stage=pending?campaignTrainingStage(campaign):null;
    if(win&&stage?.next){
      $('resultTitle').textContent='TRAINING WAVE COMPLETE';
      detail.textContent=campaignTrainingById.get(stage.next).title;
      action.textContent='NEXT TRAINING WAVE';
      action.onclick=advanceCampaignTraining;
      return stats;
    }
    $('resultTitle').textContent=win?'INTRODUCTORY OPERATION COMPLETE':'TRAINING RETRY AVAILABLE';
    detail.textContent=win?'The colony has offered '+types[campaignTrainingReward()][0]+' for reopening its supply route.':
      'You can retry this wave. You can also skip the tutorial from the briefing.';
    if(win){
      if(settleTutorialReward('completed')){
        const key='tutorial-acquired:'+token;
        if(pending)combatComputer.announce(key,sectorVoiceCallouts.newUnitAcquired,3);
        if(renderUnitAcquisitions([campaignTrainingReward()]))watchAcquisitionTransmission([key]);
        $('resultTitle').textContent='MISSION COMPLETE';
        detail.textContent='INTRODUCTORY OPERATION COMPLETE';
      }else detail.textContent+=' · Campaign save unavailable';
    }
    action.textContent=win?'GALACTIC OPERATIONS':'RETURN TO BRIEFING';
    action.onclick=()=>win?continueCampaignTutorial('completed'):(tutorialBattle=false,openSectorMap('tutorial'));
    if(win&&!campaignTutorialPending(campaign)){
      action.textContent='Ⓐ CONTINUE';
      return acquisitionReportStats(campaign,true);
    }
    return stats;
  }

  if(isCampaign&&terminal){
    $('resultTitle').textContent='CAMPAIGN LOST';
    detail.textContent='No reserves remaining. Iron Orbit can no longer continue this campaign.';
    if(first)combatComputer.announce('campaign-lost:'+token,sectorVoiceCallouts.campaignLost,5);
    return campaignReportTotals(campaign);
  }

  if(isCampaign){
    const planet=activeSectorPlanet();
    const objective=typeof campaignObjective==='undefined'?null:campaignObjective;
    $('resultTitle').textContent=win?'MISSION COMPLETE':'MISSION FAILED';
    detail.textContent=settled?.consumed?'OPPORTUNITY LOST · '+campaignOperationPolicy(mission):
      win?planetaryConsequences[mission?.aftermath?.effect]?.label??
        (isFortressBattle()?'Command center destroyed.':'Objective secured.'):
      'The objective remains active. Iron Orbit can attempt the operation again.';
    if(settled?.saved===false)detail.textContent+=' · Campaign save unavailable';
    if(mission)stats.push(['Operation',[mission.title,planet?.name].filter(Boolean).join(' · ')]);
    stats.push(...operationReportStats(objective,win));
    if(planet){
      const sector=campaign.sector;
      const operations=sector.missions.filter(item=>item.planetId===planet.id);
      stats.push(['Planetary objectives',operations.filter(item=>sectorResolution(sector).includes(item.id)).length+
        ' / '+operations.length+' resolved']);
    }
    if(typeof reserveWrecks!=='undefined'&&reserveWrecks.length)stats.push(['Iron Orbit units lost',reserveWrecks.length]);
    if(settled?.rewards?.materials)stats.push(['Recovery materials earned','+'+settled.rewards.materials]);
    const acquired=settled?.saved?settled.rewards?.chassis??[]:[];
    if(acquired.length){
      renderUnitAcquisitions(acquired);
      const {count,total}=campaignLiberationProgress(campaign);
      detail.textContent='SECTOR SECURED · '+count+' / '+total;
      action.textContent='Ⓐ CONTINUE';
    }
    if(settled?.refit)stats.push(['Planet liberated','Full combat refit complete']);
    if(settled?.saved&&!settled.rewardsAnnounced){
      settled.rewardsAnnounced=true;
      const lines=[settled.consumed&&sectorVoiceCallouts.opportunityLost,
        ...(settled.rewards?.chassis??[]).map(()=>sectorVoiceCallouts.newUnitAcquired),
        settled.rewards?.materials&&sectorVoiceCallouts.recommissionAvailable].filter(Boolean);
      const acquisitionKeys=[];
      lines.forEach((line,index)=>{
        const key='operation-reward:'+token+':'+index;
        combatComputer.announce(key,line,3);
        if(line===sectorVoiceCallouts.newUnitAcquired)acquisitionKeys.push(key);
      });
      if(acquisitionKeys.length)watchAcquisitionTransmission(acquisitionKeys);
    }
    if(acquired.length)return acquisitionReportStats(campaign);
    if(!settled?.consumed&&!win)action.textContent='PLANETARY OPERATIONS';
  }else if(win){
    $('resultTitle').textContent='BATTLE WON';
    action.textContent='NEXT BATTLE';
    const distance=5-arcadeCycle(round);
    detail.textContent=distance?'Fortress Assault in '+distance+' '+(distance===1?'battle':'battles')+'.':
      'Fortress destroyed. A new battle cycle begins.';
    stats.push(['Battles won',arcade.wins],['Hostile units eliminated',arcade.enemies]);
  }else{
    $('resultTitle').textContent='ARCADE GAME OVER';
    detail.textContent='No reserves remaining.'+
      (arcade.wins>(arcade.previousBest??arcade.wins)?' · NEW PERSONAL BEST':'');
    $('resultMenu').hidden=true;
    action.textContent='START NEW RUN';
    return [['Battles won',arcade.wins],['Fortresses destroyed',arcade.fortresses],
      ['Hostile units eliminated',arcade.enemies],['Combat units deployed',arcade.deployments??'Unrecorded'],
      ['Previous personal best',arcade.previousBest??'Unrecorded']];
  }
  if(pilot.hp>0)stats.push(['Armour remaining',Math.round(pilot.hp)+' / '+pilot.max]);
  stats.push(['Operational reserves',Math.max(0,reserves)]);
  return stats;
}
