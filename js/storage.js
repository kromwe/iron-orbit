'use strict';

const manualSaveKey = 'ironOrbit2Manual';
const campaignSaveKey = 'ironOrbitCampaign';
let savedBattle = null;

function persistCampaignDefeat() {
  try {
    const run=typeof campaign!=='undefined'?campaign:null;
    if(run?.progression&&run.progression.terminal!=='defeat'){
      run.progression.terminal='defeat';
      run.progression.eliminations+=campaignBattleEliminations();
    }
    const terminal=JSON.stringify({mode:'campaign',defeated:true,...(run?.progression?{campaign:run}:{})});
    if(localStorage.getItem(campaignSaveKey)!==terminal)localStorage.setItem(campaignSaveKey,terminal);
    return true;
  } catch {
    return false;
  }
}

function defeatedCampaignCheckpoint(state) {
  return state?.mode==='campaign'&&(state.campaign?.lostChassis?.length===types.length||state.campaign?.progression?.terminal==='defeat');
}


function checkpoint() {
  const legacyFortress=typeof restoredLegacyFortressMission==='function'&&mode==='campaign'&&missionState?.type==='fortress'?
    restoredLegacyFortressMission(campaign,activeSectorMission()):undefined;
  const vegetation=typeof terrainVegetationLoss==='function'?terrainVegetationLoss(terrain):[];
  return {
    ...(vegetation.length?{vegetation}:{}),
    ...(legacyFortress?{legacyFortressSettlement:legacyFortress}:{}),
    ...(typeof useBattlefieldLayout==='function'&&battlefieldProjection()!==1?
      {battlefield:{version:battlefieldLayoutVersion,profile:battlefieldLayout}}:{}),
    ...(typeof battlefieldSeed==='number'?{battlefieldSeed}:{}),
    terrain, terrainScars: terrainScarsFor(terrain),
    ...(groundHazards.length ? {groundHazards} : {}), units, turn, wind, gravity, round, mode, biome, over,
    combatRound, ...(typeof tutorialBattle!=='undefined'&&tutorialBattle?{tutorialBattle:true}:{}), ...(typeof rotatingTurns!=='undefined'&&rotatingTurns?{rotation:rotatingTurns}:{}), combatProfile: battleProfile, combatProfileVersion, windDuration, windRounds, campaign, supply, emergencyResupply, difficulty: $('diff').value,
    ...(typeof aircraftSupport!=='undefined' ? {aircraftSupport} : {}),
    ...(mode==='aircraft-test' ? {testAircraft:$('aircraftSelect').value} : {}),
    ...(canSavePendingSalvageUpgrade() ? {upgradeRecoveryAge:battleEnding.age} : {}),
    ...(scavengerQueue.length ? {scavengers:scavengerQueue.map(({pilot,age,route,flight,final})=>({pilot,age,flight,final,route:route.map(stop=>({...stop}))}))} : {}),
    ...(typeof reserveWrecks !== 'undefined' && reserveWrecks.length ? {reserveWrecks} : {}),
    weapon: +$('weapon').value,
    ...(mode === 'arcade' ? {arcade} : {}),
    ...(typeof campaignObjective!=='undefined'&&campaignObjective?{campaignObjective:campaignObjective.state}:{}),
    ...(typeof missionState !== 'undefined' && missionState ? {mission: missionState} : {}),
  };
}

function rememberCheckpoint(raw) {
  savedBattle = {raw, token, snapshot: JSON.stringify(checkpoint())};
}

function hasUnsavedProgress() {
  return busy || !savedBattle || savedBattle.token !== token ||
    savedBattle.snapshot !== JSON.stringify(checkpoint()) || readCheckpoint(mode).raw !== savedBattle.raw;
}

function canSavePendingSalvageUpgrade() {
  return over && battleEnding?.recovering && scavengerQueue.some(expedition=>
    expedition.route.some(stop=>stop.upgradeSlot));
}

function saveCheckpoint() {
  if(typeof vanguardJumpMotion!=='undefined'&&(vanguardJumpMotion||jumpTargeting))return false;
  if(typeof battlefieldLoad!=='undefined'&&battlefieldLoad?.failed)return false;
  if(typeof arcade!=='undefined'&&arcade?.lab)return false;
  if(typeof activeRotatingAirTurn==='function'&&activeRotatingAirTurn())return false;
  if(typeof campaignObjectiveMotion!=='undefined'&&campaignObjectiveMotion)return false;
  if(typeof heavyMotion!=='undefined'&&heavyMotion)return false;
  if(typeof enforcerMotion!=='undefined'&&enforcerMotion)return false;
  if (typeof reserveDeployment !== 'undefined' && reserveDeployment) return false;
  if(typeof jackalMotion!=='undefined'&&jackalMotion)return false;
  if(typeof stalkerMotion!=='undefined'&&stalkerMotion)return false;
  if ((typeof aircraftAction!=='undefined' && (aircraftAction||aircraftEvasion)) || mode === 'fortress-test' || (typeof groundDeploymentPending==='function'&&groundDeploymentPending()) || (typeof hazardPresentationTicks!=='undefined' && hazardPresentationTicks) || (battlePresentationActive() && !canSavePendingSalvageUpgrade())) return false;
  try {
    const state = checkpoint();
    const raw = JSON.stringify(state);
    if(mode==='campaign'){
      if(!writeCampaignCheckpoint(state))return false;
    }else{
      // A pre-upgrade campaign can still occupy the shared legacy slot.
      const legacy=readStoredCheckpoint(manualSaveKey);
      const current=readStoredCheckpoint(campaignSaveKey);
      if(legacy.defeated&&!current.state&&!current.defeated&&!persistCampaignDefeat())return false;
      if(legacy.state?.mode==='campaign'&&!current.defeated&&current.state?.mode!=='campaign'&&
         !writeCampaignCheckpoint(legacy.state))return false;
      localStorage.setItem(manualSaveKey,raw);
    }
    rememberCheckpoint(raw);
    return true;
  } catch {
    return false;
  }
}

function readStoredCheckpoint(key) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return {error:'No save available.', missing:true};
    const state = JSON.parse(raw);
    const defeated={defeated:true,error:'No campaign save available.'};
    if(key===campaignSaveKey&&state?.mode==='campaign'&&state.defeated===true)return defeated;
    // Recognize terminal campaign markers before checking the old payload.
    // A later schema change must not fall back to an older playable save.
    if(state?.mode==='campaign'&&(state.campaign?.progression?.terminal==='victory'||
       state.strategic===true&&state.view==='campaign-victory'))
      return {completed:true,error:'Campaign complete.'};
    if(key===campaignSaveKey&&state?.mode==='campaign'&&state.campaign?.progression?.terminal==='defeat')
      return defeated;
    if (!validCheckpoint(state)) return {error:'The saved checkpoint is invalid.'};
    return defeatedCampaignCheckpoint(state)?defeated:{state,raw};
  } catch(error) {
    return {error:error instanceof SyntaxError?'The saved checkpoint is invalid.':'Save storage is unavailable.'};
  }
}

function readCheckpoint(saveMode=typeof mode==='undefined'?'campaign':mode) {
  if(saveMode==='campaign'){
    const current=readStoredCheckpoint(campaignSaveKey);
    if(current.defeated||current.completed||current.state?.mode==='campaign')return current;
    const legacy=readStoredCheckpoint(manualSaveKey);
    if(legacy.defeated||legacy.completed||legacy.state?.mode==='campaign')return legacy;
    return {error:current.missing?(legacy.state?'No campaign save available.':legacy.error):current.error??'The campaign save is invalid.'};
  }
  const legacy=readStoredCheckpoint(manualSaveKey);
  return legacy.state?.mode==='campaign'?{error:'No manual save available for this operation.'}:legacy;
}

function hasUnsavedCampaignProgress(){
  if(!campaign?.sector)return false;
  const signature=run=>JSON.stringify(run,(key,value)=>key==='strategyFocus'?undefined:value);
  const saved=readCheckpoint('campaign').state?.campaign;
  if(typeof migrateCampaignOperations==='function')migrateCampaignOperations(saved);
  return signature(campaign)!==signature(saved);
}

function writeCampaignCheckpoint(state,replacingDefeat=false){
  try{
    if(state.mode!=='campaign'||defeatedCampaignCheckpoint(state)||!validCheckpoint(state))return false;
    const previous=readCheckpoint('campaign');
    if(!replacingDefeat&&(previous.defeated||previous.completed))return false;
    localStorage.setItem(campaignSaveKey,JSON.stringify(state));
    return true;
  }catch{return false;}
}

function saveStrategicCampaign(destination={view:strategyView,systemId:strategySystem,planetId:strategyPlanet,missionId:strategyMission},
  replacingDefeat=false){
  return writeCampaignCheckpoint({strategic:true,mode:'campaign',campaign,view:destination.view,
    system:destination.systemId,planet:destination.planetId,missionId:destination.missionId},replacingDefeat);
}

function validStrategicCheckpoint(state){
  const run=state.campaign,sector=run?.sector;
  if(state.mode!=='campaign'||!sector||!Array.isArray(sector.missions)||!Array.isArray(sector.planets)||
    !Array.isArray(sector.systems)||!Array.isArray(sector.completed)||!Array.isArray(run.route)||
    !validCampaignRoster(run)||!Array.isArray(run.lostChassis)||
    new Set(run.lostChassis).size!==run.lostChassis.length||
    run.lostChassis.some(id=>!Number.isInteger(id)||id<0||id>=types.length)||
    !['galaxy','sector','system','missions','briefing','system-report','liberated','campaign-victory','campaign-defeat','tutorial','recommission'].includes(state.view))return false;
  const mission=sector.missions.find(item=>!(sector.resolved??sector.completed).includes(item.id))??sector.missions.at(-1);
  if(!mission)return false;
  const index=sector.missions.indexOf(mission);
  return validSectorCheckpoint({mode:'campaign',campaign:run,round:index+1,biome:run.route[index],
    mission:mission.fortress?{}:null});
}

function validCheckpoint(state) {
  const layout=state?.battlefield;
  const seed=state?.battlefieldSeed;
  if(seed!==undefined&&(!Number.isSafeInteger(seed)||seed<0||seed>=2**32))return false;
  if(layout!==undefined&&(!layout||layout.version!==battlefieldLayoutVersion||
      !['expanded','wide'].includes(layout.profile)||!['campaign','arcade'].includes(state.mode)||
      state.strategic||state.mission||state.tutorialBattle))return false;
  if(typeof useBattlefieldLayout!=='function')return layout===undefined&&validCheckpointGeometry(state);
  const previous=battlefieldLayout;
  const profile=layout?.profile??(state?.mission?'fortress':'standard');
  // Checkpoint validators share coordinate bounds with live combat. Scope the
  // extent to this record even when the active battle uses a different profile.
  ({width:W,height:H}=battlefieldLayouts[profile]);
  try{return validCheckpointGeometry(state);}
  finally{({width:W,height:H}=battlefieldLayouts[previous]);}
}

function validCheckpointGeometry(state) {
  if(state?.strategic===true)return state.legacyFortressSettlement===undefined&&validStrategicCheckpoint(state);
  if(state?.vegetation!==undefined&&(!environmentArtwork(state.biome,state.mode==='campaign' ? savedCampaignEnvironment(state.campaign,state.round) : undefined)?.materials?.grass||
     !validTerrainVegetation(state.vegetation)))return false;
  if (!state || !Object.prototype.hasOwnProperty.call(worlds, state.biome) ||
      !['local', 'campaign', 'fortress', 'arcade','ground-test','aircraft-test','stalker-test','jackal-test','juggernaut-test','hellfire-test','spectre-test','scorpion-test','executor-test','leviathan-test'].includes(state.mode) ||
      !Number.isInteger(state.round) || state.round < 1 ||
      !Array.isArray(state.terrain) || state.terrain.length !== W ||
      !state.terrain.every(Number.isFinite) ||
      !Array.isArray(state.units) || state.units.length < 2 || state.units.length > (['campaign','arcade'].includes(state.mode)?9:8) ||
      !Number.isInteger(state.turn) || !state.units[state.turn] ||
      typeof state.over !== 'boolean' ||
      (state.upgradeRecoveryAge !== undefined && (!state.over || !Number.isInteger(state.upgradeRecoveryAge) ||
        state.upgradeRecoveryAge<0 || state.upgradeRecoveryAge>10000 || !Array.isArray(state.scavengers))) ||
      (state.campaign != null && (!Array.isArray(state.campaign.route) || !Array.isArray(state.campaign.choices))) ||
      (state.supply != null && !['waiting', 'active', 'departed', 'hit'].includes(state.supply.state)) ||
      (state.emergencyResupply != null && !validEmergencyResupply(state.emergencyResupply))) return false;

  if (state.campaign?.sector && !validSectorCheckpoint(state)) return false;
  if (state.legacyFortressSettlement!==undefined&&(typeof legacyFortressCheckpointMission!=='function'||
      legacyFortressCheckpointMission(state)!==state.legacyFortressSettlement))return false;
  if(typeof validTurnRotation==='function'&&!validTurnRotation(state))return false;
  if(typeof validCampaignObjectiveCheckpoint==='function'&&!validCampaignObjectiveCheckpoint(state))return false;
  if (typeof validReserveCheckpoint === 'function' && !validReserveCheckpoint(state)) return false;
  if (state.mode === 'arcade' && !validArcadeCheckpoint(state)) return false;
  if ((state.mode === 'fortress' || state.mode === 'arcade' || state.mission != null) && !validMissionCheckpoint(state)) return false;

  if (state.aircraftSupport!==undefined && (typeof validAircraftSupport!=='function' ||
      !validAircraftSupport(state.aircraftSupport,state.biome,checkpointCombatProfile(state.combatProfile),state.combatRound||1,state.mode))) return false;
  if (state.mode==='aircraft-test' && (typeof combatAircraft==='undefined'||!Object.hasOwn(combatAircraft,state.testAircraft))) return false;
  if(state.mode==='stalker-test'&&(state.units.length!==2||state.units[1]?.enemyUnitId!=='stalker'))return false;
  if(['executor-test','leviathan-test'].includes(state.mode)&&
    (state.units.length!==2||state.units[1]?.enemyUnitId!==state.mode.slice(0,-5)))return false;
  if(state.mode==='jackal-test'&&(state.units.length!==2||state.units[1]?.enemyUnitId!=='jackal'))return false;
  // Passive structures and disabled rescue units do not add a combatant faction.
  const factions=new Set(state.units.filter(unit=>!unit?.structureType&&unit?.objectiveAsset!=='rescue').map(unit=>unit?.factionId).filter(Boolean));
  if(state.aircraftSupport?.active?.factionId)factions.add(state.aircraftSupport.active.factionId);
  const trainingFactions=state.tutorialBattle&&typeof campaignTrainingStage==='function'&&
    campaignTrainingStage(state.campaign).id==='relations';
  if(trainingFactions){
    const approved=new Set(['crimson-dominion',...campaignTrainingStage(state.campaign).units
      .map(entry=>entry.faction).filter(Boolean)]);
    if([...factions].some(faction=>!approved.has(faction)))return false;
  }else if(factions.size>2)return false;
  const clock=index=>state.rotation?.clocks[index]??state.combatRound??1;
  return state.units.every((unit,index) => unit &&
    (typeof validTacticalThreat!=='function'||validTacticalThreat(unit,state.units.length,state.combatRound||1)) &&
    (typeof validStalkerArmDebris!=='function'||validStalkerArmDebris(unit)) &&
    (typeof validQuadCheckpoint!=='function'||validQuadCheckpoint(unit,index,state.mode)) &&
    (typeof validVanguardJump!=='function'||validVanguardJump(unit,index,state.mode,clock(index),state.combatRound)) &&
    (typeof validPlayerPowerRecovery!=='function'||validPlayerPowerRecovery(unit,index,state.mode,clock(index))) &&
    (typeof validElectronicInterference!=='function'||validElectronicInterference(unit.electronicJam,clock(index))) &&
    (typeof validMobilityDamage!=='function'||validMobilityDamage(unit)) &&
    (unit.spectreUntil===undefined||Number.isSafeInteger(unit.spectreUntil)&&unit.spectreUntil>=2) &&
    (typeof validHeavyCheckpoint!=='function'||validHeavyCheckpoint(unit,index,state.mode)) &&
    (typeof validEnforcerCheckpoint==='function' ? validEnforcerCheckpoint(unit,index,state.mode) : unit.enemyUnitId!=='enforcer') &&
    (unit.enemyUnitId==='jackal' ? index>0&&unit.ai===true&&unit.t===3&&!unit.vehicleId&&
      ['campaign','arcade','jackal-test'].includes(state.mode)&&validJackalCheckpoint(unit,state.units.length) :
      ['jackalAltitude','jackalNextJump','jackalArms','jackalCrash'].every(key=>unit[key]===undefined)) &&
    (unit.enemyUnitId===undefined||unit.enemyUnitId==='jackal'||unit.enemyUnitId==='enforcer'||((typeof heavyMech==='function'&&heavyMech(unit))||(typeof quadMech==='function'&&quadMech(unit))) ? unit.stalkerAltitude===undefined&&unit.stalkerNextJump===undefined&&unit.stalkerArmDetached===undefined :
      index>0&&unit.ai===true&&unit.t===4&&unit.enemyUnitId==='stalker'&&!unit.vehicleId&&
      ['campaign','arcade','stalker-test'].includes(state.mode)&&
      (unit.stalkerAltitude===undefined||unit.hp>0&&Number.isFinite(unit.stalkerAltitude)&&unit.stalkerAltitude>=0&&
        typeof stalkerHoverHeight==='number'&&unit.stalkerAltitude<=stalkerHoverHeight)&&
      (unit.stalkerArmDetached===undefined||unit.stalkerArmDetached===true)&&
      (unit.stalkerNextJump===undefined||Number.isSafeInteger(unit.stalkerNextJump)&&unit.stalkerNextJump>=2)) &&
    (unit.vehicleId===undefined || (typeof groundVehicle==='function' &&
      index>0 && unit.ai===true && groundVehicle(unit)?.seat===unit.t &&
      typeof phase3Forces!=='undefined'&&!!phase3Forces.faction(unit.factionId) && ['arcade','ground-test','campaign','fortress'].includes(state.mode))) &&
    (unit.factionId===undefined || (index>0 && unit.ai===true && typeof phase3Forces!=='undefined'&&!!phase3Forces.faction(unit.factionId) &&
      (['arcade','ground-test','campaign','fortress'].includes(state.mode) ||
        (typeof unit.enemyUnitId==='string'&&state.mode===unit.enemyUnitId+'-test')))) &&
    Number.isInteger(unit.t) && unit.t >= 0 && unit.t < types.length &&
    [unit.x, unit.hp, unit.max, unit.angle, unit.power, unit.credits].every(Number.isFinite) &&
    validAmmoUpgrades(unit) &&
    (unit.weaponReadyRounds===undefined || (state.mode==='arcade'&&unit.ai&&
      unit.weaponReadyRounds&&typeof unit.weaponReadyRounds==='object'&&!Array.isArray(unit.weaponReadyRounds)&&
      Object.entries(unit.weaponReadyRounds).every(([slot,ready])=>/^[0-4]$/.test(slot)&&
        Number.isSafeInteger(ready)&&ready>0&&ready<=clock(index)+12))) &&
    (unit.equipment===undefined || (unit===state.units[0] && validEquipmentInventory(unit.equipment))) &&
    (unit.targetingBoost===undefined || (unit===state.units[0] && typeof unit.targetingBoost==='boolean')) &&
    (unit.energyShield===undefined || (unit===state.units[0] && !unit.ai && unit.hp>0 && unit.equipment &&
      Number.isInteger(unit.energyShield?.step) && unit.energyShield.step>=0 &&
      (unit.energyShield.version===undefined&&unit.energyShield.step<4||
        unit.energyShield.version===2&&unit.energyShield.step<equipmentConfig.shield.absorption.length))) &&
    (unit.pendingAmmoSlot===undefined || (unit.pendingAmmoUpgrade===true && ammoUpgradeSlots(unit).includes(unit.pendingAmmoSlot))) &&
    (unit.pendingAmmoUpgrade===undefined || (typeof unit.pendingAmmoUpgrade==='boolean' && (!unit.pendingAmmoUpgrade || (state.over && unit===state.units[0] && unit.hp>0)))) &&
    Array.isArray(unit.ammo) && unit.ammo.every(Number.isFinite) &&
    (unit.enemyUnitId==='enforcer'||((typeof heavyMech==='function'&&heavyMech(unit))||(typeof quadMech==='function'&&quadMech(unit))) ? (unit.ammo.length === arsenal(unit).length||unit.enemyUnitId==='executor'&&unit.ammo.length===1) :
      (unit.vehicleId && unit.ammo.length === 1) || unit.ammo.length === 4 || unit.ammo.length === loadouts[unit.t].length + 1));
}

function restore() {
  return applyCheckpoint(readCheckpoint());
}

function applyCheckpoint({state, raw, error}) {
  if(state?.mode==='campaign'&&(defeatedCampaignCheckpoint(state)||readCheckpoint('campaign').defeated||readCheckpoint('campaign').completed)){
    return false;
  }
  if (!state) {
    $(paused ? 'pauseStatus' : 'menuStatus').textContent = error;
    return false;
  }

  // BUILD 0175 training combat had different wave setups, including an
  // aircraft wave. Preserve progress and let that wave redeploy under the guide.
  const legacyTraining=state.tutorialBattle&&!state.campaign?.progression?.training?.step;
  if(state.strategic||legacyTraining){
    if(inMatch)leaveMatch();
    campaign=state.campaign;
    if(typeof tutorialBattle!=='undefined')tutorialBattle=false;
    migrateCampaignOperations(campaign);
    round=1;
    mode='campaign';
    briefingChassisSelection=undefined;
    strategySystem=state.system;
    strategyPlanet=state.planet;
    strategyMission=state.missionId;
    const legacyDestination=campaign.legacyRecoveryDestination;
    if(legacyDestination){
      delete campaign.legacyRecoveryDestination;
      strategySystem=legacyDestination.systemId;
      strategyPlanet=legacyDestination.planetId;
      strategyMission=legacyDestination.missionId;
    }
    restoreStrategySelections(campaign);
    if(state.view==='campaign-victory'&&!campaignLibraryLoaded){
      const restored=campaign;
      loadCampaignSectorLibrary().then(()=>{if(campaign===restored&&!inMatch)openSectorMap(state.view);});
    }else openSectorMap(legacyTraining?'tutorial':legacyDestination?.view??state.view);
    if(state.view==='recommission'&&(legacyDestination||campaign.progression?.recovery)){
      saveStrategicCampaign(legacyDestination??{view:'recommission'});
      if(campaign.progression?.recovery)announceCampaignRecoveryOpening();
    }
    return true;
  }
  if(typeof labBattleBalance!=='undefined')labBattleBalance=null;
  if(typeof balanceLabEncounter!=='undefined')balanceLabEncounter=null;
  if(typeof startBattleAssetScope==='function')startBattleAssetScope();
  if(typeof battlefieldSeed!=='undefined')battlefieldSeed=state.battlefieldSeed??null;
  cancelAI();
  if(typeof heavyMotion!=='undefined')heavyMotion=null;
  if(typeof enforcerMotion!=='undefined')enforcerMotion=null;
  if(typeof combatComputer!=='undefined')combatComputer.clear();
  if (paused) closePause(false);
  token++;
  if (typeof resetReserveDeployment === 'function') resetReserveDeployment(state.reserveWrecks);
  const legacyFortress=typeof legacyFortressCheckpointMission==='function'?legacyFortressCheckpointMission(state):undefined;
  if(typeof useBattlefieldLayout==='function')
    useBattlefieldLayout(state.battlefield?.profile??(state.mission?'fortress':'standard'));
  ({terrain, units, turn, round, mode, biome, over, campaign, supply} = state);
  if(typeof legacyFortressCheckpointMission==='function')
    restoredLegacyFortress=legacyFortress&&validCheckpoint(state)?{token,run:campaign,missionId:legacyFortress}:undefined;
  if(typeof tutorialBattle!=='undefined')tutorialBattle=state.tutorialBattle===true;
  if(typeof migrateCampaignOperations==='function')migrateCampaignOperations(campaign,units[0]);
  if(typeof restoreStrategySelections==='function')restoreStrategySelections(campaign);
  if (typeof arcade !== 'undefined') arcade = mode === 'arcade' ? state.arcade : null;
  battleProfile = checkpointCombatProfile(state.combatProfile);
  if(typeof resetCampaignObjective==='function')resetCampaignObjective(
    state.campaignObjective?activeSectorMission():null,state.campaignObjective);
  if (typeof resetMission === 'function') {
    resetMission(state.mission?.type, state.mission);
    if (state.mission) {
      missionState.health = {...state.mission.health};
      missionState.commandUnlocked = state.mission.commandUnlocked ?? commandThresholdReached();
      missionState.armorNoticeSeen = state.mission.armorNoticeSeen === true;
      restoreFoundationMarks(state.mission.marks);
      const defense=fortressTurnSlot();
      defense.factionId=units[1].factionId;
      defense.angle=units[1].angle;
      defense.facing=units[1].facing??-1;
      if(missionState.health.command===0&&units[1].hp===0)defense.hp=0;
      units = [units[0],defense,...units.slice(2)];
      if(mode!=='campaign')campaign=null;
    }
  }
  if(typeof phase3Forces!=='undefined'&&['campaign','arcade','fortress'].includes(mode)){
    const inherited=units.find(unit=>unit.factionId)?.factionId??'crimson-dominion';
    for(const unit of units)if(unit.ai&&!unit.objectiveAsset)unit.factionId??=inherited;
  }
  units[0].equipment = equipmentInventory(units[0].equipment);
  delete units[0].targetingBoost;
  const shield=units[0].energyShield;
  if(shield&&shield.version===undefined)units[0].energyShield={step:[0,1,3,5][shield.step],version:2};
  if (campaign) campaign.combatProfile = battleProfile;
  // Older checkpoints may lack the fifth slot. Use its current starting capacity.
  for (const unit of units) {
    if (typeof restoreGroundVehicle==='function' && restoreGroundVehicle(unit,battleProfile)) continue;
    const weapons = arsenal(unit);
    for (let slot = unit.ammo.length; slot < weapons.length; slot++) unit.ammo.push(weapons[slot][3]);
    for(let slot=1;slot<weapons.length;slot++)unit.ammo[slot]=clamp(Math.trunc(unit.ammo[slot]),0,effectiveAmmoCapacity(unit,slot));
  }
  restoreTerrainScars(terrain, state.terrainScars);
  if(typeof restoreTerrainVegetation==='function')restoreTerrainVegetation(terrain,state.vegetation);
  requestEnvironmentMaterials(biome,missionState?.background??(mode==='campaign'&&!missionState ? (typeof tutorialBattle!=='undefined'&&tutorialBattle?campaignTutorialArt:savedCampaignEnvironment(campaign,round)) : undefined));
  gravity = biomeGravity(biome);
  wind = restoreWind(state.wind, state.gravity, biome);
  resetAtmosphere();
  resetEnvironmentWeather();
  restoreWindDuration(state);
  supply ||= makeSupply();
  // Old checkpoints stored the banner alongside the aircraft state.
  delete supply.ttl;
  delete supply.message;
  delete supply.detail;
  if (supply.state === 'active' && !units.some(u => !u.ai && u.hp > 0 && u.hp / u.max <= supplyTuning.eligibleFraction)) supply = makeSupply();
  if (state.difficulty) $('diff').value = state.difficulty;
  combatRound = state.combatRound || 1;
  if(typeof resetTurnRotation==='function')resetTurnRotation(state.rotation);
  if(typeof playerTurnOpenedRound!=='undefined')playerTurnOpenedRound=
    typeof actorTurnClock==='function'?actorTurnClock(units[0]):combatRound;
  if(typeof vanguardJumpMotion!=='undefined')vanguardJumpMotion=null;
  if(typeof jumpTargeting!=='undefined')jumpTargeting=null;
  $('mode').value = ['arcade','ground-test','aircraft-test','stalker-test','jackal-test','juggernaut-test','hellfire-test','spectre-test','scorpion-test','executor-test','leviathan-test'].includes(mode) ? mode : 'campaign';
  if (mode === 'ground-test') $('groundVehicleSelect').value = units[1].vehicleId;
  if (mode === 'aircraft-test') $('aircraftSelect').value = state.testAircraft;
  $('count').value = Math.min(8,units.length);
  if (typeof localConfig === 'function') {
    localConfig(mode === 'local');
    if (mode === 'local') for (let i=1;i<units.length;i++) {
      $('localCh'+i).value = units[i].t;
      $('localAI'+i).checked = units[i].ai;
    }
  }
  $('map').value = biome;
  $('chassis').value = units[0].t;
  shots = [];
  particles = [];
  effects = [];
  firingVisual = null;
  resetOrbital();
  restoreGroundHazards(state.groundHazards);
  battleEnding = null;
  if(typeof resetAircraftSupport==='function')resetAircraftSupport(typeof tutorialBattle!=='undefined'&&tutorialBattle?undefined:state.aircraftSupport);
  emergencyResupply = restoreEmergencyResupply(state.emergencyResupply);
  restoreScavengerQueue(state);
  if (state.upgradeRecoveryAge!==undefined && scavengerQueue.length) {
    battleEnding={age:state.upgradeRecoveryAge,recovering:true,
      defeated:cinematicDefeatedMechs(units.filter(unit=>unit.hp>0))};
  }
  for (const unit of units) {
    restoreComponentState(unit);
    unit.orbitalUsed = unit.orbitalUsed === true;
    unit.orbitalCharge = unit.orbitalUsed ? 0 : clamp(Number.isFinite(unit.orbitalCharge) ? unit.orbitalCharge : 0, 0, 100);
  }
  resetDamageLabels();
  resetMechVisuals();
  if(typeof restoreStalkerVisuals==='function')restoreStalkerVisuals(units);
  if(typeof prepareGroundVehicles==='function')prepareGroundVehicles(units,true);
  busy = false;
  acc = 0;
  last = performance.now();
  notice = 'Saved battle restored';
  showMatch(true);
  if(typeof prepareCurrentBattleAssets==='function')prepareCurrentBattleAssets();
  sync(state.weapon);
  rememberCheckpoint(raw);
  schedule();
  return true;
}

// The saved gravity identifies the v2.8 scale without changing the save keys.
function restoreWind(savedWind, savedGravity, name) {
  if (!hasAtmosphericWind(name) || !Number.isFinite(savedWind)) return 0;
  const legacyGravity = 0.19 * environmentDefinitions[name].gravity;
  const {maxWindSteps, windStep} = projectileTuning;
  const maxWind = maxWindSteps * windStep;
  const windOnCurrentScale = savedGravity === legacyGravity ? savedWind * (maxWind / 0.055) : savedWind;
  const boundedWind = clamp(windOnCurrentScale, -maxWind, maxWind);
  return Math.round(boundedWind / windStep) * windStep;
}

