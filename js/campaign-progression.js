'use strict';

const campaignProgressionRules=Object.freeze({
  initial:0,introReward:4,opportunityMaterials:1,planetMaterials:3,sectorMaterials:6,
  recoveryCost:{light:7,medium:9,heavy:13,superheavy:16},
  acquisitions:[
    {seat:1,key:'missions',required:1},
    {seat:3,key:'planets',required:1},
    {seat:2,key:'planets',required:2},
    {seat:5,key:'sectors',required:1}
  ]
});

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
    owned:legacy?types.map((_,t)=>t):[campaignProgressionRules.initial],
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
  state.owned.push(campaignProgressionRules.introReward);
  state.acquired.push(campaignProgressionRules.introReward);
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
    roster(state.owned)&&roster(state.acquired)&&state.owned.includes(campaignProgressionRules.initial)&&
    state.acquired.every(t=>state.owned.includes(t))&&(run.lostChassis??[]).every(t=>state.owned.includes(t))&&
    (run.activeChassis===undefined||state.owned.includes(run.activeChassis))&&
    (state.tutorial!=='briefing'||state.owned.length===1)&&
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
  const totals=campaignProgressTotals(run);
  for(const entry of campaignProgressionRules.acquisitions){
    if(state.owned.includes(entry.seat)||totals[entry.key]<entry.required)continue;
    state.owned.push(entry.seat);
    state.acquired.push(entry.seat);
    rewards.chassis.push(entry.seat);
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

function deployCampaignTutorial(){
  if(!campaignTutorialPending(campaign)||strategyView!=='tutorial'||$('strategyAction').disabled)return false;
  tutorialBattle=true;
  $('chassis').value=String(campaignProgressionRules.initial);
  $('map').value='Highlands';
  $('diff').value='Easy';
  deploy(false,'campaign');
  return true;
}

function settleTutorialReward(outcome){
  if(!campaignTutorialPending(campaign))return true;
  const old=structuredClone(campaign.progression);
  finishCampaignTutorial(campaign,outcome);
  if(saveStrategicCampaign({view:'galaxy'}))return true;
  campaign.progression=old;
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
  const name=types[campaignProgressionRules.introReward][0];
  $('strategySaveStatus').textContent=name+' acquired · Colonial assistance';
  combatComputer.announce('tutorial-reward',sectorVoiceCallouts.tutorialComplete,3);
}

function campaignTutorialReadout(){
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
    $('resultTitle').textContent=win?'INTRODUCTORY OPERATION COMPLETE':'TRAINING RETRY AVAILABLE';
    detail.textContent=win?'The colony has offered '+types[campaignProgressionRules.introReward][0]+' for reopening its supply route.':
      'Vanguard will be restored for another attempt. You can also skip the tutorial from the briefing.';
    if(win&&!settleTutorialReward('completed'))detail.textContent+=' · Campaign save unavailable';
    action.textContent=win?'GALACTIC OPERATIONS':'RETURN TO BRIEFING';
    action.onclick=()=>win?continueCampaignTutorial('completed'):(tutorialBattle=false,openSectorMap('tutorial'));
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
    if(settled?.rewards?.chassis.length)stats.push(['Chassis acquired',settled.rewards.chassis.map(t=>types[t][0]).join(' · ')]);
    if(settled?.refit)stats.push(['Planet liberated','Full combat refit complete']);
    if(settled?.saved&&!settled.rewardsAnnounced){
      settled.rewardsAnnounced=true;
      const lines=[settled.consumed&&sectorVoiceCallouts.opportunityLost,
        settled.rewards?.chassis.length&&sectorVoiceCallouts.chassisAcquired,
        settled.rewards?.materials&&sectorVoiceCallouts.recommissionAvailable].filter(Boolean);
      lines.forEach((line,index)=>combatComputer.announce('operation-reward:'+token+':'+index,line,3));
    }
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
