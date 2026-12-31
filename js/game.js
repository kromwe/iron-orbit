'use strict';const $=id=>document.getElementById(id), C=$('c');let {width:W,height:H}=battlefieldLayouts.standard;let g=C.getContext('2d');let inMatch=false, paused=false;

let battleCanvasDirty = true;
let battleCanvasDPR = 0;
function useBattlefieldLayout(id) {
  battlefieldLayout=id;
  ({width:W,height:H}=battlefieldLayouts[id]);
  invalidateBattleCanvas();
}
function invalidateBattleCanvas() { battleCanvasDirty = true; }
if (typeof ResizeObserver === 'function') new ResizeObserver(invalidateBattleCanvas).observe(C);
window.addEventListener('resize', invalidateBattleCanvas);

function syncBattleCanvas() {
  const dpr = window.devicePixelRatio || 1;
  if (!battleCanvasDirty && dpr === battleCanvasDPR) return;
  if (!C.clientWidth || !C.clientHeight) return;
  battleCanvasDirty = false;
  battleCanvasDPR = dpr;
  // Keep the exact 110:51 aspect ratio and round up in 0.1 steps.
  const {width:viewportWidth,height:viewportHeight}=battlefieldLayouts.standard;
  const fitted = Math.min(C.clientWidth / viewportWidth,C.clientHeight / viewportHeight);
  const steps = clamp(Math.ceil(fitted * dpr * 10), 10, 20);
  const width=viewportWidth/10*steps,height=viewportHeight/10*steps;
  if (C.width !== width || C.height !== height) {
    C.width = width;
    C.height = height;
  }
  const projection=steps/10*battlefieldProjection();
  g.setTransform(projection,0,0,projection,0,0);
}

for(let i=2;i<=8;i++)$('count').add(new Option(i,i));types.forEach((t,i)=>$('chassis').add(new Option(t[0],i)));

$('map').replaceChildren(...Object.keys(environmentDefinitions).map(name => new Option(name, name)));

let combatRound=1;
let terrain=[],units=[],turn=0,wind=0,gravity=biomeGravity('Highlands'),shots=[],particles=[],effects=[],damageLabels=[],busy=false,over=false,round=1,mode='campaign',biome='Highlands',token=0,notice='';

function randomEnemyChassis(operation,level=1,faction,budget=Infinity,heavyAllowed=true) {
  const pool = operation === 'campaign' || operation === 'arcade' ? [4,3,2,...(level>=4?[5]:[]),...(level>=6?[1]:[]),...(level>=3?[6]:[]),...(level>=5?[7]:[]),...(level>=7?[8]:[])] : [0,1,2,3,4,5];
  const allowed=npcChassisOptions(faction,heavyAllowed?undefined:['light','medium']);
  const available=operation==='campaign'||operation==='arcade'?
    pool.filter(seat=>allowed.some(model=>model.seat===seat)):pool;
  const affordable=available.filter(seat=>formationMechCost[seat]<=budget);
  const options=affordable.length?affordable:available;
  const doctrine=faction?phase3Forces.faction(faction)?.doctrine:null;
  const preferred=doctrine?.seats&&options.filter(seat=>doctrine.seats.includes(seat));
  const eligible=preferred?.length&&Math.random()<.67?preferred:options;
  return eligible[Math.floor(rnd(0,eligible.length))];
}

// A light scout costs one point. Extra points represent stronger armour,
// multiple mounts, electronic warfare or higher sustained attack pressure.
const formationMechCost=[1,1.6,1.35,1.1,1,1.7,1.25,1.5,1.9,2.2];

function encounterMechCount(operation,level,strike=false){
  const early=level<=2?1:level<=5?2:level<=9?3:4;
  if(operation==='arcade')return early;
  return Math.min(4,early+(strike&&level>=3?1:0));
}

function encounterFormationBudget(operation,level,mechs){
  if(level<=2)return 2;
  if(level<=5)return mechs+1.15;
  if(level<=9)return mechs+1.95;
  return operation==='arcade'?mechs+2.55:Infinity;
}

function start(advance = false, selectedMode = $('mode').value) {
  if(typeof resetBattleSounds==='function')resetBattleSounds();
  if(typeof startBattleAssetScope==='function')startBattleAssetScope();
  resetReserveDeployment();
  vanguardJumpMotion=null;
  jumpTargeting=null;
  playerTurnOpenedRound=0;
  enforcerMotion=null;
  heavyMotion=null;
  if ((selectedMode === 'campaign' || selectedMode === 'arcade') && advance && units[0]?.hp > 0 && !(selectedMode==='campaign'&&campaign?.sector)) $('chassis').value = String(units[0].t);
  resetOrbital();
  resetAircraftSupport();
  battleEnding = null;
  firingVisual = null;
  cancelAI();
  token++;
  mode = selectedMode;
  useBattlefieldLayout('standard');
  if (!advance) round=selectedMode==='arcade'&&arcade?.lab?balanceLabEncounter.battle:1;
  const isArcade = mode === 'arcade';
  battleProfile = isArcade ? arcade.combatProfile :
    mode === 'campaign' && campaign ? checkpointCombatProfile(campaign.combatProfile) : menuCombatProfile();
  const campaignBattle=mode==='campaign'&&campaign;
  const training=campaignBattle&&typeof tutorialBattle!=='undefined'&&tutorialBattle;
  if(isArcade&&Number.isSafeInteger(arcade.deployments))arcade.deployments++;
  const trainingStage=training?campaignTrainingStage(campaign):null;
  const sectorMission=!training&&campaignBattle?.sector ? activeSectorMission() : null;
  const fortress=training?false:mode==='campaign'?Boolean(campaignBattle&&
    (sectorMission?sectorMission.fortress:round===campaignFortressChapter(campaign.length))):isFortressBattle();
  const regional=sectorMission?.regional;
  const fortressPlanet=fortress&&sectorMission ? activeSectorPlanet() : null;
  const siege=fortress&&isArcade ? nextArcadeFortress(arcade,round) : null;
  const installationPlan=fortress&&mode!=='fortress-test' ? (fortressPlanet ?
    sectorFortressPlan(campaign.sector,sectorMission,fortressPlanet) :
    siege ? buildFortressPlan(siege.archetype,siege.threat,siege.planSeed,siege.planVersion??1) :
      fortressPlanForMission(null,round,fortressSeed(mode+':'+round))) : null;
  const fortressBiome=fortressPlanet?.biome??fortressEnvironmentArt.get(siege?.artwork)?.biome??missionDefinitions.fortress.biome;
  const fortressEnvironment=fortressPlanet ? fortressEnvironmentForMission(campaign.sector,sectorMission,fortressPlanet,campaign.artworkPlan) :
    siege?.artwork??arcadeFortressEnvironment(installationPlan,fortressBiome);
  if(fortress)useBattlefieldLayout('fortress');
  resetMission(fortress?'fortress':'skirmish',null,true,regional?.fortification,installationPlan,fortressBiome,fortressEnvironment);
  const forceTest = mode==='ground-test'||mode==='aircraft-test'||mode==='stalker-test'||mode==='jackal-test'||['juggernaut-test','hellfire-test','spectre-test','scorpion-test','executor-test','leviathan-test'].includes(mode);
  if ((missionState && !campaignBattle) || forceTest) campaign = null;
  if (forceTest) arcade=null;
  biome = missionState ? missionDefinition().biome : isArcade ? selectArcadeBiome() : $('map').value;
  if(mode==='aircraft-test'&&!hasAtmosphericWind(biome))biome='Highlands';
  selectBattleSoundtrack(biome, Boolean(missionState));
  requestEnvironmentMaterials(biome,missionState?.background??(training?campaignTutorialArt:campaignBattle&&!missionState ? assignCampaignEnvironment(biome,round) : undefined));
  gravity = biomeGravity(biome);
  combatRound = 1;
  resetEnvironmentWeather();
  const old = units[0];
  const strategic=Boolean(sectorMission);
  const carry=training?campaign.progression.training?.carry:strategic?campaignChassisCarry(campaign,+$('chassis').value):advance?old:undefined;
  terrain = missionState ? fortressTerrain() : Array.from({length: W}, (_, x) =>
    clamp(345 + 65 * Math.sin(x / 125 + rndPhase) + 36 * Math.sin(x / 53 + phase2) + 15 * Math.sin(x / 23), 175, 455));
  units = [];
  let count = +$('count').value;
  if (training) count=1+trainingStage.units.length;
  else if (forceTest) count=2;
  else if (missionState) count = 1;
  else if (sectorMission) count=1+sectorMission.mechs;
  else if (mode === 'campaign' || isArcade) count = 1+encounterMechCount(mode,round,campaign?.choices[round-1]==='strike');
  const aid=sectorMission?.participants?.find(participant=>participant.relation==='friendly'||
    participant.relation==='neutral'&&sectorMission.factionStance==='hostile');
  const hostileCount=count-1;
  if(aid)count++;
  const budgeted=mode==='campaign'||isArcade;
  const boss=mode==='campaign'&&!sectorMission&&round===campaign?.length||isArcade&&round>=9&&round%5===4;
  let formationBudget=budgeted?encounterFormationBudget(mode,round,count-1):Infinity;
  if(boss)formationBudget=Math.max(formationBudget,formationMechCost[9]+count-2);
  let formationCost=0, heavyInFormation=false;
  const missionFactions=sectorMission?.participants?.filter(faction=>faction.relation==='hostile').map(faction=>faction.id)??sectorMission?.factions;
  const factions=regional?missionFactions:mode==='campaign'||isArcade?
    (sectorMission?sectorMission.operation?.kind==='contested'&&hostileCount>1?missionFactions:
      encounterFactions(round,hostileCount,Math.random,phase3Forces,missionFactions):
      encounterFactions(round,count-1)):[];
  const encounter=isArcade&&!missionState&&typeof selectArcadeFormation==='function'?
    selectArcadeFormation({level:round,factions,count:count-1,boss,history:arcade.encounter,
      forced:arcade.lab?balanceLabEncounter?.formation:null}):null;
  if(encounter)arcade.encounter={...encounter,ai:arcadeEncounterBalance()?arcadeAILevel(round):null};
  // Mission IDs and force ownership are already saved. Select the new
  // formation only when deploying a battle, using the authored mech count.
  const campaignEncounter=!regional&&sectorMission&&!missionState&&typeof selectArcadeFormation==='function'?
    selectArcadeFormation({level:round,factions,count:hostileCount,
      history:campaign.formationHistory,formationBudget,unitCost:id=>formationMechCost[combatBalanceRules().arcade.mechs[id].seat]}):null;
  if(campaignEncounter)campaign.formationHistory={intensity:campaignEncounter.intensity,formation:campaignEncounter.formation};
  const testFaction=forceTest&&mode!=='aircraft-test'?'crimson-dominion':undefined;
  for (let i = 0; i < count; i++) {
    const trainingUnit=trainingStage?.units[i-1];
    const regionalUnit=regional?.roster[i-1];
    const planned=regionalUnit?.id??(encounter??campaignEncounter)?.roster[i-1];
    const support=aid&&i===count-1;
    const faction=i===0?undefined:support?aid.id:trainingUnit?.faction??(trainingUnit?'crimson-dominion':undefined)??regionalUnit?.faction??testFaction??factions[(i-1)%factions.length];
    const leviathanBoss=i===1&&boss;
    const plannedChassis=planned&&npcCanDeployChassis(faction,planned)?combatBalanceRules().arcade.mechs[planned].seat:undefined;
    const chassis = i === 0 ? +$('chassis').value : training?trainingUnit.t:support ? randomEnemyChassis(mode,round,aid.id,2,false) : mode === 'local' ? +$('localCh' + i).value : mode==='stalker-test'?4:mode==='jackal-test'?3:mode==='juggernaut-test'?5:mode==='hellfire-test'?1:mode==='spectre-test'?6:mode==='scorpion-test'?7:mode==='executor-test'?8:mode==='leviathan-test'||leviathanBoss?9:plannedChassis??randomEnemyChassis(mode,round,faction,formationBudget-(count-i-1),boss||!heavyInFormation);
    if(i>0&&budgeted&&[1,5,8,9].includes(chassis))heavyInFormation=true;
    if(i>0&&budgeted&&!support){
      formationBudget-=formationMechCost[chassis];
      formationCost+=formationMechCost[chassis];
    }
    const quad=chassis===6?'spectre':chassis===7?'scorpion':null;
    const siege=chassis===8?'executor':chassis===9?'leviathan':null;
    const t=siege?siegeSpecs[siege].seat:quad?quadModels[quad].seat:chassis;
    const x = missionState ? missionDefinition().layout.player : 65 + i * (W - 130) / (count - 1);
    const enforcer=i>0&&!siege&&t===2&&['campaign','arcade'].includes(mode);
    const heavy=i>0&&(t===5||t===1)&&['campaign','arcade','juggernaut-test','hellfire-test'].includes(mode)
      ? (t===5?'juggernaut':'hellfire') : null;
    const baseHealth = (siege?siegeSpecs[siege].armourMultiplier:1)*chassisMaxHealth(enforcer?0:quad==='scorpion'||heavy==='hellfire'?2:siege?5:t, battleProfile);
    const armour=plannedChassis!==undefined?(arcadeEncounterBalance()?.mechs[planned]?.armour??1):1;
    const max = trainingUnit?.armour??Math.round(baseHealth * armour * (i>0&&!support?(regional?.armour??1):1) * (support ? .72 : 1) * (1 - (i > 0 ? .15 * campaignOpeningRelief() : 0)));
    const ai = (mode === 'campaign' || isArcade || forceTest) && i > 0 || mode === 'local' && i > 0 && $('localAI' + i).checked;
    units.push({
      x, t, hp:i===0&&(strategic||training)&&carry?Math.min(max,carry.hp):max, max,
      credits:i===0&&carry ? carry.credits + (strategic||training ? 0 : campaign?.choices[round - 2] === 'rescue' ? 150 : 100) : 100,
      ammo:i===0&&carry ? carry.ammo.slice() : arsenal({t}).map(w => w[3]),
      ...(i===0 ? {equipment:equipmentInventory(carry?.equipment)} : {}),
      ammoUpgrades:i===0&&carry ? {...carry.ammoUpgrades} : {},
      ...(i===0&&(strategic||training)&&carry?{failedSystems:[...carry.failedSystems??[]],systemBands:carry.systemBands,
        jetDamage:carry.jetDamage,energyShield:carry.energyShield&&{...carry.energyShield}}:{}),
      ...(ai&&t===4&&['campaign','arcade','stalker-test'].includes(mode)?{enemyUnitId:'stalker'}:{}),
      ...(quad?{enemyUnitId:quad,ammo:[999]}:{}),
      ...(siege?{enemyUnitId:siege,ammo:siegeArsenal({enemyUnitId:siege}).map((weapon,slot)=>slot?weapon[3]:999)}:{}),
      ...(heavy?{enemyUnitId:heavy,ammo:heavyArsenal({enemyUnitId:heavy}).map(w=>w[3])}:{}),
      ...(enforcer?{enemyUnitId:'enforcer',ammo:[railMortar[3],loadouts[3][0][3]]}:{}),
      ...(ai&&!quad&&t===3&&['campaign','arcade','jackal-test'].includes(mode)?{enemyUnitId:'jackal'}:{}),
      ...(faction?{factionId:faction}:{}),
      ai,...(ai?{angle:180,power:65}:startingPlayerAim)
    });
  }
  if(missionState)units.push({...fortressTurnSlot(),factionId:sectorMission?.factions[0]??siege?.factionId??'crimson-dominion'});
  if(campaignBattle&&fortress)campaign.route[round-1]=biome;
  const supportMaximum=!budgeted?Infinity:round<=2?1:
    round<=5||formationCost>=4.5?2:3;
  if(!training)setupGroundOpponents(mode,round,units,$('groundVehicleSelect').value,Math.random,Boolean(missionState),Math.min(aid?Math.min(supportMaximum,9-units.length):supportMaximum,
      typeof missionObjectiveSupportLimit==='function'?missionObjectiveSupportLimit(sectorMission):Infinity),regional?.vehicles);
  if(!missionState&&!training&&(strategic||isArcade)){
    useBattlefieldLayout(selectBattlefieldLayout(sectorMission,units,biome));
    if(battlefieldProjection()!==1){
      const {width,height}=battlefieldLayouts.standard;
      terrain=Array.from({length:W},(_,x)=>clamp(345+65*Math.sin(x/125+rndPhase)+
        36*Math.sin(x/53+phase2)+15*Math.sin(x/23),175,455)+(H-height)*.78);
      for(const unit of units)unit.x=Math.round(unit.x*W/width);
    }
  }
  const missionDeploys=sectorMission&&!missionState&&campaignObjectiveRules(sectorMission.operation);
  const randomDeployment=forceTest||supportsRandomDeployment(mode,Boolean(missionState)||training||missionDeploys);
  if(!randomDeployment&&!missionState&&!missionDeploys){
    for(const unit of units){
      const x=Math.floor(unit.x);
      for(let column=x-24;column<=x+24;column++)terrain[column]=terrain[x];
    }
  }
  turn = 0;
  resetTurnRotation();
  restoreGroundHazards();
  shots = [];
  particles = [];
  effects = [];
  resetDamageLabels();
  busy = false;
  over = false;
  initializeWind();
  if(randomDeployment)placeStandardDeployment(battlefieldRandom);
  if(training){
    units[0].x=160;
    trainingStage.units.forEach((entry,index)=>{
      const unit=units[index+1];
      unit.x=entry.x;
      if(entry.vehicle)configureGroundOpponent(unit,entry.vehicle);
    });
    terrain=terrain.map((_,x)=>{
      const {center,radius,rise}=trainingJumpTerrain;
      const ridge=trainingStage.id==='stores'?Math.max(0,1-Math.abs(x-center)/radius):0;
      return 400+12*Math.sin(x/130)-rise*ridge*ridge*(3-2*ridge);
    });
    const setup=trainingStage.setup;
    if(setup?.armour)units[0].hp=Math.round(units[0].max*setup.armour);
    if(setup?.systems)units[0].failedSystems=[...setup.systems];
    if(setup?.equipment)units[0].equipment=equipmentInventory(setup.equipment);
    if(setup?.ammoSlot)units[0].ammo[setup.ammoSlot]=Math.max(0,units[0].ammo[setup.ammoSlot]-1);
    if(setup?.orbital)units[0].orbitalCharge=setup.orbital;
  }
  if(typeof resetCampaignObjective==='function')resetCampaignObjective(sectorMission,null,battlefieldRandom);
  for(const unit of units)if(!unit.objectiveAsset)initializeEnemyWeaponOrientation(unit,units[0]);
  prepareGroundVehicles(units,false,battlefieldRandom);
  if(typeof prepareCurrentBattleAssets==='function')prepareCurrentBattleAssets();
  resetSupply();
  resetMechVisuals();
  notice = 'Deployment complete';
  if(typeof combatComputer!=='undefined'){
    if(!trainingStage?.practice)combatComputer.deploy();
    const requirement=typeof campaignObjective!=='undefined'&&campaignObjective&&campaignObjectiveRequirement(campaignObjective.rules);
    if(requirement&&!strategic)combatComputer.announce('objective-briefing',requirement,1);
  }
  if(trainingStage?.setup?.beacon){
    emergencyResupply.beaconAcquired=true;
    updateEmergencyResupplyAvailability();
  }
  initializeTurn();
}
// Sample only unattended combat. This is diagnostic and never advances a turn.
let stalledCombatSample, stalledCombatRepeats=0;
function combatStallSnapshot(){
  return {
    battle:round, round:combatRound, turn, busy, over, scan:windWarning,
    units:units.map(unit=>[unit.enemyUnitId??unit.vehicleId??unit.t,unit.hp,unit.x,unit.tacticalTarget]),
    projectiles:shots.map(shot=>[shot.age,shot.x,shot.y]),
    motion:[enemyAim,stalkerMotion,jackalMotion,enforcerMotion,heavyMotion,fortressAiming,
      aircraftAction,orbitalBeam,reserveDeployment,battleEnding,scavengerQueue[0]].map(
      state=>state?[state.phase,state.age??state.ticks,state.unit?.enemyUnitId]:null),
    aircraft:aircraftSupport?.active?.aircraftId, pendingAI:pendingAI?.remaining??null,
    hazards:hazardPresentationTicks, deployment:groundDeploymentPending()
  };
}
function sampleCombatStall(){
  if((!busy&&!units[turn]?.ai&&!over)||windWarning||paused){
    stalledCombatSample=null;stalledCombatRepeats=0;
    return;
  }
  const state=combatStallSnapshot(), serial=JSON.stringify([token,state]);
  stalledCombatRepeats=serial===stalledCombatSample?stalledCombatRepeats+1:0;
  stalledCombatSample=serial;
  if(stalledCombatRepeats===6)console.warn('[Iron Orbit] Combat state unchanged for 12 seconds',state);
}

function tickCombatAction(){
  if(typeof reinforcementArrivalPending==='function'&&reinforcementArrivalPending())return;
  // The objective tick owns movement and settlement, including the final frame.
  if(typeof campaignObjectiveMotion!=='undefined'&&campaignObjectiveMotion)
    return tickCampaignObjectiveMotion();
  if(vanguardJumpMotion)return tickVanguardJump();
  if(!busy||reserveDeployment)return;
  if(typeof aircraftAction!=='undefined'&&aircraftAction)return tickAircraftAction();
  if(typeof activeRotatingAirTurn==='function'&&activeRotatingAirTurn())return;
  const activeTurn=turn, activeRound=combatRound, battle=token, activeSerial=typeof rotatingTurns==='undefined'?undefined:rotatingTurns?.serial;
  if(stalkerMotion)tickStalkerMotion();
  else if(jackalMotion)tickJackalMotion();
  else if(enforcerMotion)tickEnforcerMotion();
  else if(heavyMotion)tickHeavyMotion();
  else if(fortressAiming)tickFortressAim();
  else if(enemyAim)tickEnemyAim();
  else if(orbitalBeam)tickOrbital();
  else {tickSupply();shots=shots.filter(step);}
  // A movement callback can settle a turn when its pilot no longer has a usable weapon.
  if(turn!==activeTurn||combatRound!==activeRound||token!==battle||typeof rotatingTurns!=='undefined'&&rotatingTurns?.serial!==activeSerial)return;
  if(!shots.length&&!orbitalBeam&&!fortressAiming&&!enemyAim&&
     !stalkerMotion&&!jackalMotion&&!enforcerMotion&&!heavyMotion)finish();
}

let rndPhase=0,phase2=0,battlefieldSeed=null,battlefieldRandom=Math.random;
function deploy(advance=false,selectedMode){
  showMatch();
  battlefieldSeed=Math.floor(Math.random()*2**32);
  battlefieldRandom=sectorRandom(battlefieldSeed);
  rndPhase=battlefieldRandom()*6;
  phase2=battlefieldRandom()*6;
  start(advance,selectedMode);
  if(typeof warmBattleSounds==='function')warmBattleSounds();
}
let last=0,acc=0;function loop(now=0){if(typeof tickBattleSounds==='function')tickBattleSounds(now);if(typeof combatComputer!=='undefined')combatComputer.tick();if(typeof tickTrainingGuidance==='function')tickTrainingGuidance(now);if(!inMatch){last=now;acc=0;requestAnimationFrame(loop);return;}if(typeof sampleBattleDeployment==='function')sampleBattleDeployment(now);if(paused){last=now;requestAnimationFrame(loop);return;}const loading=typeof battleAssetsPending!=='undefined'&&battleAssetsPending;acc+=Math.min(100,Math.max(0,now-last));last=now;while(acc>=1000/60){acc-=1000/60;if(loading){tickAtmosphere();continue;}if(firingVisual&&++firingVisual.age>=20)firingVisual=null;if(typeof tickGroundVehicles==='function')tickGroundVehicles();if(!reserveDeployment&&typeof tickAircraftWrecks==='function')tickAircraftWrecks();if(typeof tickAircraftEvasion==='function')tickAircraftEvasion(shots.length>0);if(typeof tickFortressAircraftWithdrawal==='function')tickFortressAircraftWithdrawal();tickAtmosphere();tickHazardPresentation();tickEnvironmentWeather();hazardVisualTick++;if(hazardVisualTick%120===0&&(!over||battleEnding))sampleCombatStall();tickMechVisuals();if(!reserveDeployment&&typeof tickGroundedJumpJets==='function')tickGroundedJumpJets();if(!reserveDeployment){tickJackalWrecks();tickScavenger();tickEmergencyResupply();}if(battleEnding)tickBattleEnding();tickReserveDeployment();if(missionState)tickFortressVisuals();tickCombatAction();if(typeof tickCampaignReinforcements==='function')tickCampaignReinforcements();if(typeof tickCampaignObjectiveStatus==='function')tickCampaignObjectiveStatus();tickDamageLabels();effects=effects.filter(e=>++e.age<e.life);particles=particles.filter(p=>p.life-->0);for(let p of particles){p.x+=p.vx;p.y+=p.vy;p.vy+=.12}}syncBattleCanvas();if(!loading)draw();if(orbitalAim) drawOrbitalTracking(now);drawAtmosphere();drawCombatNotice();requestAnimationFrame(loop)}

window.addEventListener('error',event=>{
  if(inMatch&&event.error)console.warn('[Iron Orbit] Combat interrupted',combatStallSnapshot());
});

// The title and menu require only the application shell.
const battleArtReady = true;
// These handlers can run as soon as the title accepts input. Campaign and
// resume both depend on the audio and voice scripts that follow this file.
document.addEventListener('DOMContentLoaded',()=>{
  if(document.documentElement.hasAttribute('data-release-load-failed'))return;
  bindControls();
  bindReserveDeployment();
  bindCommandInterface();
  animateTitleBattles();
  bindGamepad();
  bindFieldManual();
  bindDevMode();
  $('mode').onchange=localConfig;
  $('count').onchange=localConfig;
  localConfig();
  for(const id of ['chassis','new','newSetup'])$(id).disabled=false;
  refreshLoadButtons();
  loop();
  if(typeof bindBalanceLab==='function')bindBalanceLab();
},{once:true});
