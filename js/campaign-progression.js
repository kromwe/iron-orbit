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

// Steps advance only from completed gameplay actions. The same definitions
// select the instruction, recorded cue, input gate and highlighted control.
const campaignTraining=Object.freeze([
  {id:'engagement',title:'Colonial Distress Call',objective:'Reopen the supply route',
    briefing:'Defend the colony. The combat computer will guide you through basic combat operations.',
    cues:['guideCombatComputer'],units:[{x:590,t:4,armour:95}],next:'stores',practice:true,
    setup:{ammoSlot:1},steps:[
      {id:'elevation',cue:'guideElevation',action:'angle',control:'#angleInstrument'},
      {id:'power',cue:'guidePower',text:'Adjust weapon power. Use the cyan arc as a reference for gravity and wind.',
        action:'power',control:'#powerInstrument'},
      {id:'fire',cue:'guideFire',action:'fire',test:slot=>slot===0,control:'#fire',fire:0},
      {id:'reposition',text:'The hostile unit is moving. Hold fire.',action:'relocated'},
      {id:'correct',cue:'guideCorrect',text:'Hostile unit has repositioned. Adjust your elevation and weapon power to acquire the target.',
        alternative:'Adjust your elevation and weapon power, then fire again.',
        action:'adjusted',test:trainingRetargeted,control:'#angleInstrument,#powerInstrument'},
      {id:'target',cue:'guideFire',text:'Use the Rail Mortar to destroy the hostile unit.',action:'salvage-start',control:'#fire',fire:0},
      {id:'salvage',cue:'guideSalvage',text:'Watch the Scavenger recover supplies. It delivers them when it docks.',
        action:'salvage',test:cargo=>cargo.ammo>0,control:'#campaignObjectiveHUD'}
    ]},
  {id:'stores',title:'Recover Combat Systems',objective:'Rearm and defend the settlement',
    briefing:'Defend the colony with specialized weapons, Tactical Stores and jump jets.',
    cues:[],units:[{x:620,t:4,armour:115}],next:'combined-arms',practice:true,
    setup:{armour:.36,equipment:{shield:1,armour:1,systems:0,orbital:0},beacon:true},steps:[
      {id:'alternative',cue:'guideAlternative',action:'weapon',test:slot=>slot>0,control:'[data-weapon-slot]:not([data-weapon-slot="0"]):not(:disabled)'},
      {id:'specialized',cue:'guideFire',text:'Fire the selected weapon. Compare its flight and remaining ammunition.',
        action:'fire',test:slot=>slot>0,control:'#fire',fire:'limited'},
      {id:'equipment',cue:'guideEquipment',action:'stores',control:'#equipmentCard'},
      {id:'repair',cue:'guideRepair',action:'equipment',test:item=>item==='armour',control:'#equipmentCard',menuControl:'[data-equipment-item="armour"]'},
      {id:'shield',cue:'guideShield',action:'equipment',test:item=>item==='shield',control:'#equipmentCard',menuControl:'[data-equipment-item="shield"]'},
      {id:'resupply',cue:'guideResupply',action:'resupply',control:'#resupplyAction'},
      {id:'await-refit',text:'Fire while the transport approaches. Its refit restores armour and supplies.',
        action:'refit',control:'#fire',fire:'any'},
      {id:'jump',cue:'guideJump',action:'jump',control:'#vanguardJump'},
      {id:'jump-fire',cue:'guideFire',text:'Fire from the new position. A jump leaves your shot available.',
        action:'fire',control:'#fire',fire:'any'},
      {id:'defend',text:'Destroy the remaining hostile unit. The incoming refit will replenish your supplies.',
        action:'enemy-destroyed',control:'#fire',fire:'any'}
    ]},
  {id:'combined-arms',title:'Intercept the Scout',objective:'Destroy the hostile ground vehicle',
    briefing:'A light reconnaissance vehicle is approaching the colony.',
    cues:[],units:[{x:660,t:0,vehicle:'scouter'}],next:'relations',practice:true,steps:[
      {id:'scout',cue:'guideScout',action:'enemy-destroyed',control:'#fire',fire:'any'}
    ]},
  {id:'relations',title:'Defend the Settlement',objective:'Defeat the raiders alongside local defenders',
    briefing:'Local Militia are defending the settlement. Protect the defenders and the neutral patrol.',
    cues:[],units:[{x:765,t:4,armour:90},
      {x:395,t:3,armour:115,faction:'local-militia',relation:'friendly'},
      {x:535,t:4,armour:95,faction:'frontier-collective',relation:'neutral'}],next:'orbital',practice:true,
    setup:{ammoSlot:1},steps:[
      {id:'identify',cue:'guideIdentify',text:'Adjust aim until you see a yellow friendly or neutral fire warning. Hold your fire.',
        action:'risk',control:'#angleInstrument,#powerInstrument'},
      {id:'protect',cue:'trainingRelations',text:'Choose a clear shot at the raider. The Scavenger can also recover eligible wrecks from allied kills.',
        action:'enemy-destroyed',control:'#fire',fire:'any'}
    ]},
  {id:'orbital',title:'Orbital Fire Support',objective:'Clear the hostile firing position',
    briefing:'The colony has released orbital fire support.',
    cues:[],units:[{x:655,t:4,armour:35},
      {x:360,t:3,armour:115,faction:'local-militia',relation:'friendly'}],setup:{orbital:100},next:'refit',retain:true,practice:true,
    steps:[{id:'orbital',cue:'trainingOrbital',text:'Direct hits charge orbital support. This strike is charged. Target the raider and authorize.',
      action:'orbital',control:'#orbitalControl',targetControl:'#orbitalPosition',confirmControl:'#orbitalAuthorize'}]},
  {id:'refit',title:'Liberate the Colony',objective:'Remove the remaining threat',
    briefing:'Apply your training. Hostile forces return fire and all combat controls are available.',
    cues:['guideFinal'],units:[{x:535,t:0,vehicle:'scouter'},{x:785,t:4,armour:85}],reward:'intro',steps:[]}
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
  const training=run?.progression?.training;
  if(training?.stage==='engagement'&&training.step==='mortar')training.step='elevation';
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

function validCampaignRecovery(run,state){
  const invested=state.reconstruction;
  if(invested!==undefined&&(!invested||typeof invested!=='object'||Array.isArray(invested)||
    Object.entries(invested).some(([key,value])=>{
      const t=Number(key);
      return String(t)!==key||!run.lostChassis?.includes(t)||!state.owned.includes(t)||
        !Number.isSafeInteger(value)||value<=0||value>=campaignRecoveryCost(t);
    })))return false;
  const recovery=state.recovery;
  if(recovery===undefined)return true;
  const target=recovery?.destination;
  return Boolean(!state.terminal&&target&&['galaxy','sector','system','missions'].includes(target.view)&&
    (!target.systemId||run.sector.systems.some(system=>system.id===target.systemId))&&
    (!target.planetId||run.sector.planets.some(planet=>planet.id===target.planetId))&&
    (!target.missionId||run.sector.missions.some(mission=>mission.id===target.missionId))&&
    [recovery.earned,recovery.banked].every(value=>Number.isSafeInteger(value)&&value>=0)&&
    Array.isArray(recovery.completed)&&new Set(recovery.completed).size===recovery.completed.length&&
    recovery.completed.every(t=>state.owned.includes(t)&&!run.lostChassis.includes(t)));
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
      (state.training.step===undefined||state.training.step==='done'||
        (campaignTrainingById.get(state.training.stage).steps.some(step=>step.id===state.training.step)||
          state.training.stage==='engagement'&&state.training.step==='mortar'))&&
      (!state.training.carry||state.training.stage==='refit'&&validCampaignRoster({...run,roster:{0:state.training.carry}})))&&
    (state.training?.retarget===undefined||state.training.stage==='engagement'&&
      Number.isFinite(state.training.retarget.angle)&&state.training.retarget.angle>=0&&state.training.retarget.angle<=180&&
      Number.isFinite(state.training.retarget.power)&&state.training.retarget.power>=0&&state.training.retarget.power<=100)&&
    Array.isArray(state.recommissioned)&&state.recommissioned.every(t=>state.owned.includes(t))&&
    Array.isArray(state.claims)&&new Set(state.claims).size===state.claims.length&&
    state.claims.every(key=>typeof key==='string'&&key.length<=160)&&
    [state.materials,state.losses,state.eliminations].every(nonnegative)&&validCampaignRecovery(run,state));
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

function campaignRecoveryInvestment(run,t){
  return run?.progression?.reconstruction?.[t]??0;
}

function campaignRecoveryEligible(run,t){
  const state=run?.progression;
  return Boolean(state&&!state.terminal&&!campaignTutorialPending(run)&&campaignRosterOwned(run,t)&&
    run.lostChassis.includes(t)&&run.lostChassis.length<state.owned.length&&campaignRecoveryCost(t));
}

function canRecommission(run,t){
  return campaignRecoveryEligible(run,t)&&
    run.progression.materials>=campaignRecoveryCost(t)-campaignRecoveryInvestment(run,t);
}

function applyCampaignRecoveryMaterials(run,t){
  if(!campaignRecoveryEligible(run,t))return null;
  const state=run.progression;
  const invested=campaignRecoveryInvestment(run,t),cost=campaignRecoveryCost(t);
  const amount=Math.min(state.materials,cost-invested);
  if(amount<=0)return null;
  state.materials-=amount;
  const reconstruction=state.reconstruction??={};
  if(invested+amount<cost){
    reconstruction[t]=invested+amount;
    return {amount,completed:false};
  }
  delete reconstruction[t];
  state.recommissioned.push(t);
  discardDestroyedCampaignChassis(run);
  run.lostChassis=run.lostChassis.filter(id=>id!==t);
  if(run.destroyedInventory)delete run.destroyedInventory[t];
  (run.roster??={})[t]=campaignInitialLoadout(run,t);
  state.recovery?.completed.push(t);
  return {amount,completed:true};
}

function recommissionCampaignChassis(run,t){
  return canRecommission(run,t)&&Boolean(applyCampaignRecoveryMaterials(run,t)?.completed);
}

function campaignCanAllocateRecovery(run){
  return Boolean(run?.progression?.materials>0&&run.lostChassis.some(t=>campaignRecoveryEligible(run,t)));
}

function queueCampaignRecovery(run,destination,earned,arrival){
  const state=run.progression;
  if(!campaignCanAllocateRecovery(run))return false;
  state.recovery={destination,earned,banked:state.materials-earned,completed:[],arrival};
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

function activeCampaignGuide(){
  if(!tutorialBattle||!campaignTutorialPending(campaign))return null;
  const state=campaign.progression.training;
  return campaignTrainingStage(campaign).steps.find(step=>step.id===state?.step)??null;
}

function prepareCampaignGuide(){
  const stage=campaignTrainingStage(campaign);
  const state=campaign.progression.training??={stage:stage.id};
  state.step=stage.steps[0]?.id??'done';
}

function trainingAimDistance(pilot,target,angle,power) {
  const facing=aimFacing(pilot,angle);
  const shot=launch(pilot,angle,power,0,facing);
  const {contact,points}=aimPrediction(shot,pilot,collisionBodies(),true);
  if(contact?.unit===target)return 0;
  const y=mechBaseY(target)-mechSpriteHeight*.6;
  return Math.min(...points.map(([x,py])=>Math.hypot(x-target.x,py-y)));
}

function trainingRetargeted() {
  const saved=campaign.progression.training.retarget;
  const [pilot,target]=units;
  if(!saved||!target)return true; // Checkpoints from before the moving-target exercise.
  const previous=trainingAimDistance(pilot,target,saved.angle,saved.power);
  const current=trainingAimDistance(pilot,target,pilot.angle,pilot.power);
  return current<Math.min(90,previous-20);
}

function beginTrainingTargetRelocation() {
  if (activeCampaignGuide()?.id!=='reposition') return false;
  const [pilot,target]=units;
  const previous=campaign.progression.training.retarget;
  const from=target.x;
  const obstacles=stalkerJumpObstacles(target);
  for (const fraction of [.25,.22,.28,.20,.30,.17]) {
    for (const direction of [1,-1]) {
      const to=Math.round(from+W*fraction*direction);
      const jump=jetMultiplier(target)>0&&planStalkerJump(target,to,obstacles);
      const walk=!jump&&to>=stalkerWidth&&to<W-stalkerWidth&&
        obstacles.every(box=>box.x>Math.max(from,to)+stalkerWidth/2||
          box.x+box.width<Math.min(from,to)-stalkerWidth/2)&&
        supportedMechStep(target,from,to,stalkerWidth)===to;
      if ((!jump&&!walk) || stanceTerrainRisk(to,stalkerWidth*.37)>4) continue;
      target.x=to;
      const missed=trainingAimDistance(pilot,target,previous.angle,previous.power)>95;
      const reachable=missed&&deploymentCanEngage(pilot,target,collisionBodies(),Math.min(...terrain));
      target.x=from;
      if (!reachable) continue;
      stalkerMotion={unit:target,phase:jump?'jump':'walk',from,to,feet:stalkerBase(target),
        jump:jump?{...jump,maneuver:'lateral-land'}:null,ticks:0,duration:jump?96:Math.round(96+Math.abs(to-from)*.4),training:true};
      busy=true;
      sync();
      return true;
    }
  }
  // Old or heavily excavated battlefields may have no safe landing.
  delete campaign.progression.training.retarget;
  campaignGuideAction(pilot,'relocated');
  return false;
}

function campaignGuideAction(unit,action,value){
  if(unit!==units[0])return false;
  const step=activeCampaignGuide();
  if(!step||step.action!==action||step.test&&!step.test(value))return false;
  const {steps}=campaignTrainingStage(campaign);
  const next=steps[steps.indexOf(step)+1];
  if(next?.id==='reposition')campaign.progression.training.retarget={angle:unit.angle,power:unit.power};
  campaign.progression.training.step=next?.id??'done';
  refreshCampaignObjectiveHUD();
  refreshCampaignGuideHighlight();
  updateFireControl();
  return true;
}

function campaignGuidedFire(unit,slot){
  if(unit!==units[0])return true;
  const step=activeCampaignGuide();
  return !step||step.fire==='any'||step.fire===slot||step.fire==='limited'&&slot>0;
}

function campaignGuideAllows(action,value){
  const step=activeCampaignGuide();
  if(!step)return true;
  if(action==='stores')return ['stores','equipment'].includes(step.action);
  return step.action===action&&(!step.test||step.test(value));
}

function campaignGuideProtects(unit){
  const step=activeCampaignGuide();
  if(!step||!campaignTrainingStage(campaign).practice)return false;
  if(unit===units[0]||['friendly','neutral'].includes(battleFactionStatus(unit)))return true;
  const stage=campaignTrainingStage(campaign).id;
  return stage==='engagement'&&['fire','reposition'].includes(step.id)||
    stage==='stores'&&step.id!=='defend'||stage==='orbital'&&!orbitalBeam;
}

function campaignGuideHoldAI(unit){
  const step=activeCampaignGuide();
  if(!step||!campaignTrainingStage(campaign).practice)return false;
  // Let allied defenders engage the raider during the protection exercise.
  return step.id!=='protect'||battleFactionStatus(unit)!=='friendly';
}

function campaignGuideRecovery(pilot){
  if(pilot!==units[0]||!tutorialBattle||!campaignTutorialPending(campaign))return false;
  const stage=campaignTrainingStage(campaign).id;
  if(stage==='engagement'){
    if(['fire','reposition'].includes(activeCampaignGuide()?.id))return false;
    const steps=campaignTrainingStage(campaign).steps;
    campaign.progression.training.step=steps.find(step=>step.action==='salvage').id;
    refreshCampaignObjectiveHUD();
    refreshCampaignGuideHighlight();
    return true;
  }
  return stage==='relations';
}

let campaignGuidePresentation;
function campaignTutorialReadout(){
  const step=activeCampaignGuide();
  if(!step)return [];
  const text=(step.alternative&&!campaign.progression.training.retarget?step.alternative:step.text)??sectorVoiceCallouts[step.cue];
  const controller=typeof document!=='undefined'&&document.documentElement.classList.contains('controller-active');
  const hints={weapon:'LB / RB',angle:'LEFT STICK',power:'RIGHT STICK',fire:'A',
    stores:'LB / RB · A',equipment:'A',resupply:'X',jump:'LB / RB · A',orbital:'Y · A'};
  const hint=controller?hints[step.action]:null;
  return hint?[text,hint]:[text];
}

function campaignGuideControl(step){
  if(!step)return '';
  if(step.menuControl&&equipmentInventoryOpen())return step.menuControl;
  if(step.targetControl&&orbitalAim)return orbitalAim.acquired?step.confirmControl:step.targetControl;
  return step.control??'';
}

function refreshCampaignGuideHighlight(){
  if(typeof document==='undefined'||typeof tutorialBattle==='undefined')return;
  const step=activeCampaignGuide();
  const previous=campaignGuidePresentation;
  const battle=tutorialBattle?token:null;
  if(!step&&!previous)return;
  if(previous?.step!==step||previous.battle!==battle){
    campaignGuidePresentation=step?{step,battle}:undefined;
    combatComputer.discardQueued?.('guided-training:');
    if(step?.cue)combatComputer.announce('guided-training:'+battle+':'+step.id,sectorVoiceCallouts[step.cue],2);
  }
  const match=document.getElementById('match');
  const inventory=document.getElementById('equipmentInventory');
  const selector=campaignGuideControl(step);
  const relevant=new Set(selector?document.querySelectorAll(selector):[]);
  match.toggleAttribute('data-training-guided',relevant.size>0);
  inventory.toggleAttribute('data-training-guided',!inventory.hidden&&[...relevant].some(control=>inventory.contains(control)));
  for(const control of document.querySelectorAll('[data-training-highlight]')){
    if(!relevant.has(control))control.removeAttribute('data-training-highlight');
  }
  for(const control of relevant)if(!control.hasAttribute('data-training-highlight'))
    control.setAttribute('data-training-highlight','');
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
  refreshCampaignGuideHighlight();
  combatComputer.discard('guided-training:');
  openSectorMap('tutorial');
}

function deployCampaignTutorial(){
  if(tutorialBattle||!campaignTutorialPending(campaign)||strategyView!=='tutorial'||$('strategyAction').disabled)return false;
  prepareCampaignGuide();
  tutorialBattle=true;
  $('chassis').value=String(campaignStartingSeats()[0]);
  $('map').value='Highlands';
  $('diff').value=campaignTrainingStage(campaign).practice?'Easy':normalDifficulty;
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
  refreshCampaignGuideHighlight();
  combatComputer.discard('guided-training:');
  $('diff').value=normalDifficulty;
  openSectorMap('galaxy');
  const name=types[campaignTrainingReward()][0];
  $('strategySaveStatus').textContent=name+' acquired · Colonial assistance';
  combatComputer.announce('tutorial-reward',sectorVoiceCallouts.tutorialComplete,3);
  if(outcome==='skipped')combatComputer.announce('tutorial-acquired',sectorVoiceCallouts.newUnitAcquired,3);
}

let recoverySelection;

const campaignReconstructionStages=[
  {minimum:1,status:'operational'},
  {minimum:.5,image:'stage-50'},
  {minimum:.25,image:'stage-25'},
  {minimum:0,status:'destroyed'}
];

function campaignReconstructionStage(ratio){
  return campaignReconstructionStages.find(stage=>ratio>=stage.minimum);
}

function campaignReconstructionArt(t,ratio){
  const stage=campaignReconstructionStage(ratio);
  return briefingChassisArtwork(t,0,stage.status??stage.image,false,'recovery');
}

function renderCampaignRecovery(lineup,action){
  const {progression:state}=campaign;
  const roster=campaignRosterOrder(campaign).filter(t=>campaignRecoveryEligible(campaign,t)||state.recovery.completed.includes(t));
  const allocating=campaignCanAllocateRecovery(campaign);
  if(allocating&&!campaignRecoveryEligible(campaign,recoverySelection))
    recoverySelection=roster.find(t=>campaignRecoveryEligible(campaign,t));
  else if(!roster.includes(recoverySelection))recoverySelection=roster[0];
  lineup.hidden=!roster.length;
  setCampaignRosterLayout(lineup,roster.length);
  const cards=roster.map(t=>{
    const cost=campaignRecoveryCost(t),complete=state.recovery.completed.includes(t);
    const invested=complete?cost:campaignRecoveryInvestment(campaign,t);
    const ratio=invested/cost, percent=Math.floor(ratio*100);
    const card=strategyElement('button','','briefing-chassis');
    card.type='button';
    card.dataset.chassis=t;
    card.dataset.rosterStatus=complete?'operational':'reconstructing';
    card.disabled=allocating&&complete;
    card.setAttribute('aria-pressed',String(t===recoverySelection));
    const gauge=strategyElement('meter','','briefing-armour');
    gauge.max=cost;
    gauge.value=invested;
    gauge.setAttribute('aria-label','Reconstruction progress');
    const figure=strategyElement('div','','recovery-figure');
    figure.append(campaignReconstructionArt(t,ratio));
    card.dataset.recoveryLevel=campaignReconstructionStage(ratio).minimum;
    card.append(figure,strategyElement('strong',types[t][0],'briefing-chassis-name'),
      strategyElement('small',complete?'OPERATIONAL · 100%':'OUT OF COMMISSION · '+percent+'%','briefing-chassis-state'),
      strategyElement('small',invested+' / '+cost+' invested · '+(cost-invested)+' remaining','recovery-cost'),gauge);
    const select=()=>{
      if(card.disabled)return;
      recoverySelection=t;
      for(const peer of lineup.children)peer.setAttribute('aria-pressed',String(peer===card));
    };
    card.onfocus=select;
    card.onclick=()=>{select();action.focus({preventScroll:true});};
    return card;
  });
  lineup.replaceChildren(...cards);
  const highest=Math.max(0,...cards.map(card=>Number(card.dataset.recoveryLevel)));
  lineup.style.setProperty('--recovery-frame-height',String(highest===1?320:highest===.5?258:highest===.25?226:192));
  action.textContent=allocating?'Ⓐ APPLY SALVAGE':'Ⓐ CONTINUE';
  action.onclick=allocating?event=>{if(event.detail<2)spendCampaignRecovery();}:finishCampaignRecovery;
  action.disabled=false;
}

function navigateCampaignRecovery(direction) {
  const cards=[...$('briefingChassis').querySelectorAll('button:not(:disabled)')];
  const selected=cards.findIndex(card=>card.getAttribute('aria-pressed')==='true');
  const next=cards[selected+direction];
  if(next&&campaignCanAllocateRecovery(campaign))next.click();
  else $('strategyAction').focus({preventScroll:true});
}

function spendCampaignRecovery(){
  if(strategyView!=='recommission'||inMatch||!campaign.progression?.recovery)return;
  const selected=recoverySelection;
  if(!campaignCanAllocateRecovery(campaign)||!campaignRecoveryEligible(campaign,selected))return;
  const old=structuredClone(campaign);
  const before=campaignRecoveryInvestment(campaign,selected)/campaignRecoveryCost(selected);
  const applied=applyCampaignRecoveryMaterials(campaign,selected);
  if(!applied)return;
  if(!saveStrategicCampaign({view:'recommission'})){
    campaign=old;
    $('strategySaveStatus').textContent='Campaign save unavailable. Try again.';
    return;
  }
  const after=applied.completed?1:campaignRecoveryInvestment(campaign,selected)/campaignRecoveryCost(selected);
  openSectorMap('recommission');
  const changed=campaignReconstructionStage(before)!==campaignReconstructionStage(after);
  if(changed&&!windMotionReduced()){
    const artwork=$('briefingChassis').querySelector('[data-chassis="'+selected+'"] .briefing-chassis-art');
    artwork?.animate([{opacity:.35,filter:'brightness(1.8)'},{opacity:1,filter:'none'}],260);
  }
  $('strategySaveStatus').textContent=applied.completed?
    types[selected][0]+' returned to service':applied.amount+' materials applied';
  if(applied.completed)combatComputer.announce('recommission:'+campaign.progression.recommissioned.length,
    sectorVoiceCallouts.recommissionComplete,3);
}

function finishCampaignRecovery(){
  const state=campaign.progression;
  const recovery=state?.recovery;
  if(strategyView!=='recommission'||!recovery||campaignCanAllocateRecovery(campaign))return false;
  delete state.recovery;
  if(!saveStrategicCampaign(recovery.destination)){
    state.recovery=recovery;
    $('strategySaveStatus').textContent='Campaign save unavailable. Try again.';
    return;
  }
  recoverySelection=undefined;
  const next=recovery.destination;
  strategySystem=next.systemId;
  strategyPlanet=next.planetId;
  strategyMission=next.missionId;
  openSectorMap(next.view);
  $('strategySaveStatus').textContent=state.materials?'Recovery materials secured':'Recovery report complete';
  if(recovery.arrival)announceCampaignArrival(next,recovery.arrival);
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
  if($('trainingCampaignNotes'))$('trainingCampaignNotes').hidden=true;
  const transmission=$('resultTransmission');
  transmission.hidden=!visible;
  transmission.replaceChildren(...(visible?[kristinTransmission('Combat computer ·','resultVoiceState')]:[]));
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
        if(pending){
          combatComputer.announce(key,sectorVoiceCallouts.newUnitAcquired,3);
          combatComputer.announce('training-campaign:'+token,sectorVoiceCallouts.trainingRefit,2);
        }
        if(renderUnitAcquisitions([campaignTrainingReward()]))watchAcquisitionTransmission([key]);
        const notes=$('trainingCampaignNotes');
        notes.textContent='Damage carries between missions. Ammunition and equipment belong to each chassis. Liberate a planet to refit survivors, or allocate recovery materials after a mission to restore lost units. Earn new units as you secure sectors. Choose your next operation in Galactic Operations.';
        notes.hidden=false;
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
        settled.recovery&&sectorVoiceCallouts.recommissionAvailable].filter(Boolean);
      const acquisitionKeys=[];
      lines.forEach((line,index)=>{
        const key='operation-reward:'+token+':'+index;
        combatComputer.announce(key,line,3);
        if(line===sectorVoiceCallouts.newUnitAcquired)acquisitionKeys.push(key);
      });
      if(acquisitionKeys.length)watchAcquisitionTransmission(acquisitionKeys);
    }
    if(settled?.recovery)action.textContent='Ⓐ CONTINUE';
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
