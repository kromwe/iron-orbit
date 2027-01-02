'use strict';

function isFortressBattle() {
  return mode === 'fortress' || mode === 'fortress-test' || (mode === 'arcade' && arcadeCycle(round) === 5) ||
    (mode==='campaign'&&typeof missionState!=='undefined'&&missionState?.type==='fortress');
}

function hud(){$('planetHUD').textContent=battlefieldPlanetName(biome);$('gravHUD').textContent=gravityReadout();updateWindIndicator();$('roundHUD').textContent=String(combatRound).padStart(2,'0')}

function resultScreen(){let el=$('result'),wasHidden=el.hidden;el.hidden=!over||!!windWarning||battlePresentationActive();if (wasHidden !== el.hidden) {
  document.querySelector('#match .arena').inert = !el.hidden;
  $('combatConsole').inert = !el.hidden;
  $('missionPanel').inert = !el.hidden;
}
if(el.hidden)return;const campaignDefeated=terminalCampaignDefeat();let alive=units.filter(u=>u.hp>0),objective=typeof campaignObjective==='undefined'?null:campaignObjective,winner=objective?objective.state.outcome==='victory'?units[0]:null:strategicGroundVictory()?units[0]:alive.length===1?alive[0]:null,draw=alive.length===0,win=!campaignDefeated&&(isFortressBattle()?missionOutcome()==='victory':mode==='local'?!!winner:winner===units[0]),advance=win&&(mode==='arcade'||mode==='campaign'&&round<(campaign?.length||8));let title=campaignDefeated?'CAMPAIGN DEFEATED':mode==='arcade'&&!win?'ARCADE RUN COMPLETE':isFortressBattle()?(win?'MISSION VICTORY':'MISSION DEFEAT'):draw?'DRAW':mode==='local'?'PLAYER '+(units.indexOf(winner)+1)+' WINS':win?'YOU WON':'YOU LOST';$('resultTitle').textContent=title;$('resultPanel').style.setProperty('--accent',draw?'#e9bd75':win?'#75e5c4':'#ff8277');$('resultIcon').innerHTML=win?'<svg viewBox="0 0 100 90" fill="none" stroke="currentColor" stroke-width="4"><path d="M50 4 82 17 78 53 50 83 22 53 18 17Z"/><path d="m30 42 14 14 28-30"/><path d="M12 25 3 42 12 59M88 25 97 42 88 59"/></svg>':'<svg viewBox="0 0 100 90" fill="none" stroke="currentColor" stroke-width="4"><path d="M50 4 94 77H6Z"/><path d="M50 28v24m0 9v5"/></svg>';$('resultDetail').textContent=(campaignDefeated?'No reserves remaining · campaign lost':draw?'Mutual destruction':advance?(mode==='arcade'?'Battle secured · Arcade continues':'Mission secured · campaign continues'):win&&mode==='campaign'?'Campaign complete':win?(isFortressBattle()?'Command center destroyed':'Battlefield secured'):(typeof reservesExhausted==='function'&&reservesExhausted())?'No reserves remaining · mission lost':'Combat unit destroyed');$('resultAction').textContent=advance?'NEXT MISSION':'PLAY AGAIN';$('resultAction').onclick=()=>{if(mode==='arcade'){if(advance)advanceArcade();else startArcade()}else if(advance)advanceCampaign();else if(mode==='campaign')startCampaign();else if(mode==='fortress-test')deploy(false,mode);else if(isFortressBattle())fortressBriefing();else deploy(false,mode)};
const arcadeEnded=mode==='arcade'&&!win;
$('resultPanel').toggleAttribute('data-arcade-ended',arcadeEnded);
$('resultMenu').hidden = mode==='campaign'||win&&mode==='arcade';
$('resultMenu').textContent=arcadeEnded?'Ⓑ MAIN MENU':'MAIN MENU';
$('resultMenu').onclick=arcadeEnded?()=>leaveArcadeResults(false):showMenu;
if(arcadeEnded)$('resultAction').onclick=()=>leaveArcadeResults(true);
let campaignSettlement;
if(campaignDefeated){
  $('resultAction').textContent='Ⓐ RETURN TO MISSION CONTROL';
  $('resultAction').onclick=leaveMatch;
  if(!persistCampaignDefeat())$('resultDetail').textContent+=' · Campaign save unavailable';
}else if(mode==='campaign'&&typeof tutorialBattle!=='undefined'&&tutorialBattle){
  $('resultMenu').hidden=true;
}else if(mode==='campaign'&&campaign?.sector){
  const settled=campaignSettlement=settleSectorBattle(win);
  const mission=activeSectorMission();
  const consequence=planetaryConsequences[mission?.aftermath?.effect];
  const destination=settled.destination?.view;
  $('resultAction').textContent=({missions:'PLANETARY OPERATIONS',system:'SYSTEM MAP',sector:'SECTOR MAP',
    galaxy:'GALACTIC OPERATIONS','campaign-victory':'CAMPAIGN REPORT'})[destination]??'CONTINUE';
  $('resultAction').onclick=()=>continueSectorCampaign(win);
  $('resultTitle').textContent=win?'MISSION VICTORY':'MISSION DEFEAT';
  $('resultDetail').textContent=(!win?'Primary objective failed':
    consequence?.label??(campaign.sector.liberated?'Hostile command eliminated':'Objective secured'))+
    (objective?.rules.relay&&campaignObjectiveProgress().relay?' · Communications relay disabled':'')+
    (!settled.saved?' · Campaign save unavailable':'');
}else if(mode==='campaign'&&wasHidden){
  if(!writeCampaignCheckpoint(checkpoint()))$('resultDetail').textContent+=' · Campaign save unavailable';
}
if(wasHidden&&typeof renderUnitAcquisitions==='function')renderUnitAcquisitions([]);
const authored=typeof renderCommandReport==='function'&&['campaign','arcade'].includes(mode);
const summary=authored?renderCommandReport(win,campaignDefeated||mode==='arcade'&&!win,campaignSettlement,wasHidden):null;
if(!authored)delete $('resultPanel').dataset.outcome;
renderAfterAction(campaignDefeated?null:winner,summary);
if(campaignDefeated){
  $('ammoUpgradePanel').hidden=true;
  $('resultAction').disabled=false;
}else if($('ammoUpgradePanel'))renderAmmoUpgradeChoice(wasHidden);
if (wasHidden && !$('resultAction').disabled && !$('pauseMenu').open && !$('confirmDialog').open) $('resultAction').focus({preventScroll:true});
}
let ammoUpgradeFlash;
function renderAmmoUpgradeChoice(focus) {
  const pilot=units[0], panel=$('ammoUpgradePanel');
  const eligible=pilot?.pendingAmmoUpgrade ? ammoUpgradeSlots(pilot) : [];
  const pending=eligible.length>0;
  const award=ammoUpgradeFlash?.token===token ? ammoUpgradeFlash : null;
  const wasHidden=panel.hidden;
  panel.hidden=!pending&&!award;
  $('resultAction').disabled=pending;
  if(!pending&&!award)return;
  if(pending)$('resultMenu').hidden=true;
  const selected=eligible.includes(pilot.pendingAmmoSlot)?pilot.pendingAmmoSlot:eligible[0];
  const cards=chassisWeaponSlots[pilot.t].filter(Boolean).map(slot=>{
    const card=document.createElement('button');
    const [name]=gun(pilot,slot);
    const capacity=effectiveAmmoCapacity(pilot,slot);
    card.type='button';
    card.dataset.upgradeSlot=slot;
    card.disabled=!eligible.includes(slot);
    card.classList.toggle('capacity-awarded',award?.slot===slot);
    card.innerHTML='<img alt="" src="'+weaponArtURL(weaponProfiles[name].slug)+'"><strong>'+name+'</strong><span>'+
      (award?.slot===slot ? (capacity-1)+' → '+capacity : capacity+(card.disabled ? (pending?' · MAX':'') : ' → '+(capacity+1)))+'</span>';
    card.onfocus=()=>{if(pilot.pendingAmmoUpgrade)pilot.pendingAmmoSlot=slot;};
    card.onclick=()=>{
      if(!pilot.pendingAmmoUpgrade||!grantAmmoUpgrade(pilot,slot))return;
      pilot.pendingAmmoUpgrade=false;
      delete pilot.pendingAmmoSlot;
      const flash=ammoUpgradeFlash={token,slot};
      if(typeof combatComputer!=='undefined')combatComputer.upgradeAwarded();
      sync();
      $('resultAction').focus({preventScroll:true});
      setTimeout(()=>{if(ammoUpgradeFlash===flash){
        ammoUpgradeFlash=null;
        if(token===flash.token)panel.hidden=true;
      }},650);
    };
    return card;
  });
  $('ammoUpgradeCards').replaceChildren(...cards);
  if(pending){
    if((wasHidden||focus) && typeof combatComputer!=='undefined')combatComputer.upgradeAvailable();
    if(!$('pauseMenu').open && !$('confirmDialog').open)
      cards.find(card=>+card.dataset.upgradeSlot===selected)?.focus({preventScroll:true});
  }
}

let battleEnding = null;
const battleEndingTicks = 300;
const battleExplosionTicks = [1, 44, 92, 146];

function battlePresentationActive() {
  return !!battleEnding || (isFortressBattle() && typeof fortressVictoryAnimating === 'function' && fortressVictoryAnimating());
}

function tickBattleEnding() {
  if (!battleEnding || paused) return;
  if (battleEnding.recovering && !scavengerQueue.length && !recoveryReportsPending() &&
      !(typeof aircraftCrashesPending==='function'&&aircraftCrashesPending())&&
      !(typeof jackalCrashesPending==='function'&&jackalCrashesPending())) {
    battleEnding.recovering = false;
    $('status').textContent = notice;
  }
  const age = ++battleEnding.age;
  if (age >= battleEndingTicks) {
    if (battleEnding.recovering) return;
    const onComplete = battleEnding.onComplete;
    battleEnding = null;
    if (onComplete) onComplete();
    else resultScreen();
    return;
  }
  const wave = battleExplosionTicks.indexOf(age);
  if (wave < 0 || (windMotionReduced() && wave > 0)) return;
  const profile = weaponProfiles['Titan Breaker'];
  for (const unit of battleEnding.defeated) {
    const x = unit.x + (wave % 2 ? -1 : 1) * wave * 9;
    effects.push({x, y:ground(unit.x)-34-wave*3, profile, w:4, r:42+wave*6, age:0, life:64, cinematic:true});
  }
  if (battleEnding.defeated.length) {
    kickCombatShake(5 - wave);
    playWeaponSound(profile,'end-blast',battleEnding.defeated[0].x);
  }
}

function renderAfterAction(winner,custom) {
  const unit = mode === 'local' && winner ? winner : units[0];
  const destroyed = isFortressBattle() ? fortressStructures().filter(part => fortressHP(part.id) <= 0).length :
    units.filter(other => other !== unit && other.hp <= 0).length;
  const summary = custom??[
    ['Chassis', 'P' + (units.indexOf(unit)+1) + ' · ' + (typeof combatUnitName==='function'?combatUnitName(unit):types[unit.t][0])],
    ['Battlefield', battlefieldPlanetName(biome) + ' / ' + biome],
    ['Full rounds before outcome', combatRound - 1],
    ['Armour remaining', Math.max(0, Math.round(unit.hp)) + ' / ' + unit.max + ' ARMOUR'],
    [isFortressBattle() ? 'Structures destroyed' : 'Other combatants destroyed', destroyed],
    ['Orbital Strike', unit.orbitalUsed ? 'Used' : 'Unused']
  ];
  if (!custom&&mode === 'arcade') summary.push(
    ['Arcade battle', round + ' · ' + arcadeCycle(round) + ' / 5'],
    ['Battles won', arcade.wins], ['Fortresses destroyed', arcade.fortresses],
    ['Enemy combat chassis destroyed', arcade.enemies], ['Personal best', arcadeRecord(arcade.wins)]
  );
  $('resultStats').replaceChildren(...summary.flatMap(([label, value]) => {
    const term = document.createElement('dt'), detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    return [term, detail];
  }));
}

function defaultCombatWeapon(unit) {
  const weapons=arsenal(unit);
  if(weapons[0]?.[0]===railMortar[0]&&weaponAvailable(unit,0))return 0;
  return chassisWeaponSlots[unit.t].find(slot=>weapons[slot]&&weaponAvailable(unit,slot))??-1;
}

function resetCombatWeaponSelection() {
  closeEquipmentInventory();
  vanguardJumpSelected=false;
  sync(defaultCombatWeapon(controlUnit()));
  if(!busy)focusCombatSurface();
}

function sync(selected = +$('weapon').value){
  const [min, max] = selectedAimRange(controlUnit());
  $('angle').min = parkedAim(controlUnit()) ? 0 : min;
  $('angle').max = max;
  updateOrbitalControl();
  if (typeof updateMissionStatus === 'function') updateMissionStatus();
  if(typeof refreshCampaignObjectiveHUD==='function')refreshCampaignObjectiveHUD();
  hud();resultScreen();$('chassis').disabled=busy||over;let u=controlUnit();$('roster').innerHTML=units.map((v,i)=>`<div class=unit style="border-color:${types[v.t][2]}">${i===turn?'▶ ':''}P${i+1} ${v.ai?'CPU':''} · ${typeof combatUnitName==='function'?combatUnitName(v):types[v.t][0]}<br>${Math.max(0,Math.round(v.hp))}/${v.max} ARMOUR<div class=bar><i style="width:${Math.max(0,v.hp/v.max*100)}%;background:${v.hp/v.max>.6?'#75e5a8':v.hp/v.max>.3?'#ffd16b':'#ff716c'}"></i></div></div>`).join('');$('angle').value=u.angle;$('power').max=maxFiringPower(u);$('power').value=u.power;$('weapon').innerHTML='';arsenal(u).forEach((w,i)=>{let o=new Option(w[0]+' ['+(weaponConsumesAmmo(u,i)?u.ammo[i]:'∞')+']',i);$('weapon').add(o)});$('weapon').value=Number.isInteger(selected)&&selected>=0&&selected<arsenal(u).length&&weaponAvailable(u,selected)?selected:defaultCombatWeapon(u);let lock=busy||windWarning||over||(typeof battleAssetsPending!=='undefined'&&battleAssetsPending)||units[turn].ai||(typeof activeRotatingAirTurn==='function'&&activeRotatingAirTurn());for(let id of ['angle','power','weapon','fire'])$(id).disabled=lock;$('log').textContent=notice;readouts();renderCards()}
function initializeTurn() {
  if(typeof activeRotatingAirTurn==='function'&&activeRotatingAirTurn()){sync();return;}
  if(turn===0){
    if(typeof updatePlayerPowerRecovery==='function')updatePlayerPowerRecovery(units[0]);
    if(typeof startVanguardLanding==='function'&&startVanguardLanding(units[0]))return;
  }
  if (units[turn].ai) sync();
  else resetCombatWeaponSelection();
}

const consoleFactionIcons = new Map();

function combatConsoleIdentity(unit, airTurn, airAction) {
  const fortress = !airTurn && unit.ai && isFortressBattle();
  // The ground seat dispatches air support, but does not own the aircraft's action.
  const actor = airTurn ? airAction?.unit ?? aircraftSupport.active ?? (unit.ai ? unit : null) : unit;
  const defensiveShot = fortress && shots.find(shot => shot.defenseId);
  const installation = fortress && (fortressAiming?.part ?? (defensiveShot &&
    fortressStructures().find(part => part.id === (defensiveShot.sourceStructureId ?? defensiveShot.defenseId))));
  const id = installation?.factionId ?? actor?.factionId ??
    (!airTurn && !unit.ai && (mode !== 'local' || turn === 0) ? ironOrbitFactionId : null);
  const faction = phase3Forces.faction(id);
  const relationship = actor?.ai && battleFactionStatus(actor);
  const local = mode === 'local' && !airTurn && !fortress;
  const label = fortress ? 'FORTRESS TURN' :
    local ? (unit.ai ? 'LOCAL AI ' : 'COMMANDER ') + (turn + 1) + ' TURN' :
    !airTurn && !unit.ai ? 'YOUR TURN' :
    relationship === 'friendly' ? 'FRIENDLY TURN' :
    relationship === 'neutral' ? 'NEUTRAL TURN' : 'HOSTILE TURN';
  return {faction, label, fallback: local ? 'Local Command' : 'Unidentified Force'};
}

function combatFactionInsignia(faction, accent) {
  const icon = document.createElement('canvas');
  icon.className = 'strategy-insignia';
  icon.width = icon.height = 96;
  const context = icon.getContext('2d');
  const fit = source => {
    const bounds = chassisArtworkBounds(source);
    const left = Math.max(0,bounds.x-2), top = Math.max(0,bounds.y-2);
    const width = Math.min(source.naturalWidth ?? source.width,bounds.x+bounds.width+2)-left;
    const height = Math.min(source.naturalHeight ?? source.height,bounds.y+bounds.height+2)-top;
    const scale = 92/Math.max(width,height);
    context.drawImage(source,left,top,width,height,(96-width*scale)/2,(96-height*scale)/2,width*scale,height*scale);
    icon.dataset.artReady = '';
  };
  const asset = faction?.insignia?.tactical;
  if (asset) {
    const image = factionInsigniaImages.get(asset) ?? strategyInsignia(faction.id);
    factionInsigniaImages.set(asset,image);
    if (image.complete && image.naturalWidth) fit(image);
    else image.addEventListener('load',()=>fit(image),{once:true});
  } else {
    const symbol = document.createElement('canvas');
    // Leave room for strokes beyond the registry's 24-unit artwork square.
    symbol.width = symbol.height = 104;
    const drawing = symbol.getContext('2d');
    drawing.translate(4,4);
    drawing.scale(4,4);
    drawFactionInsignia(drawing,faction ?? {},faction?.palette.accent ?? accent);
    fit(symbol);
  }
  return icon;
}

function updateCombatConsoleIdentity(identity, standby) {
  const {faction, label, fallback} = identity;
  const console = $('combatConsole');
  const instrument = $('factionInstrument');
  const key = faction?.id ?? 'unidentified';
  if (console.dataset.faction !== key) {
    const accent = faction ? faction.palette[faction.commanded ? 'accent' : 'primary'] : strategicNeutral;
    const previous = console.dataset.faction;
    console.dataset.faction = key;
    console.style.setProperty('--console-faction', accent);
    if (!consoleFactionIcons.has(key)) consoleFactionIcons.set(key,combatFactionInsignia(faction,accent));
    instrument.replaceChildren(consoleFactionIcons.get(key));
    instrument.getAnimations().forEach(animation => animation.cancel());
    if (previous && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      instrument.animate([
        {boxShadow:'inset 0 0 0 1px transparent, inset 0 0 18px transparent'},
        {boxShadow:`inset 0 0 0 1px ${accent}, inset 0 0 18px color-mix(in srgb, ${accent} 45%, transparent)`,offset:.25},
        {boxShadow:'inset 0 0 0 1px transparent, inset 0 0 18px transparent'}
      ], {duration:500, easing:'ease-out'});
    }
  }
  const turnText = standby ? 'STANDBY' : label;
  const name = faction?.name ?? fallback;
  if ($('turnLabel').textContent !== turnText) $('turnLabel').textContent = turnText;
  if ($('turnFaction').textContent !== name) $('turnFaction').textContent = name;
}

function updateCombatStatus() {
  const unit = units[turn];
  const airAction=typeof aircraftAction!=='undefined'&&aircraftAction;
  const airTurn=airAction||(typeof activeRotatingAirTurn==='function'&&activeRotatingAirTurn());
  updateCombatConsoleIdentity(combatConsoleIdentity(unit,airTurn,airAction),
    over || windWarning || paused || (typeof reserveDeployment !== 'undefined' && reserveDeployment));
  const text = typeof reserveDeployment !== 'undefined' && reserveDeployment ? notice :
    over ? (battleEnding?.recovering ? 'RECOVERY IN PROGRESS' : notice) :
    paused ? 'PAUSED' : orbitalBeam ? (unit.ai ? 'INCOMING ORBITAL STRIKE' : 'ORBITAL STRIKE IN PROGRESS') :
    airAction ? (airAction.phase==='attack'?'AIR ATTACK':'AIRCRAFT MANEUVERING') : airTurn ? 'STANDBY' :
    shots.length ? 'PROJECTILE IN FLIGHT' : windWarning ? 'ENVIRONMENTAL SCAN' :
    orbitalAim ? 'ORBITAL TARGETING' : !unit.ai && canFireWeapon(unit,+$('weapon').value) ? 'WEAPONS AUTHORIZED' : 'STANDBY';
  $('status').dataset.phase = over || windWarning || paused ? 'idle' :
    shots.length || orbitalBeam || airTurn ? 'attack' : unit.ai ? 'enemy' : 'player';
  if ($('status').textContent !== text) $('status').textContent = text;
  const pilot = orbitalDisplayPilot() || controlUnit();
  updateSystemsStatus(pilot);
  const previous = pilot.previousAim;
  $('previousShot').textContent = previous ? `LAST SALVO · ${previous.angle}° / ${previous.power}%` : 'LAST SALVO · —';
}

function updateFireControl() {
  const unit = units[turn];
  const available = !!unit && !unit.ai && canFireWeapon(unit,+$('weapon').value);
  const fire = $('fire');
  fire.disabled = !available;
  const status = available ? 'Authorized' : !paused && !unit?.ai && busy && shots.length ? 'Firing' : 'Standby';
  fire.setAttribute('aria-label','Fire · ' + status);
}

function animateFireControl() {
  animateArmoredPress($('fireFace'));
}

function animateArmoredPress(face, colors = ['#c22237','#f13a49','#9b1629']) {
  if (windMotionReduced() || !face.animate) return null;
  face.getAnimations().forEach(animation => animation.cancel());
  return face.animate([
    {transform:'scale(1)',backgroundColor:colors[0],filter:'brightness(1)'},
    {transform:'scale(.93)',backgroundColor:colors[1],filter:'brightness(1.9)',offset:.16},
    {transform:'scale(.93)',backgroundColor:colors[2],filter:'brightness(1.25)',offset:.42},
    {transform:'scale(1)',filter:'brightness(1)'}
  ],{duration:400,easing:'ease-out'});
}

function readouts() {
  updateEmergencyResupplyControl();
  updateFireControl();
  updateCombatStatus();
  $('av').textContent = $('angle').value + '°';
  $('pv').textContent = $('power').value + '%';
  const angle = $('angle'), power = $('power'), unit = controlUnit();
  const elevation = $('angleInstrument'), output = $('powerInstrument');
  elevation.style.setProperty('--angle', angle.value);
  elevation.style.setProperty('--angle-min', angle.min);
  elevation.style.setProperty('--angle-max', angle.max);
  output.style.setProperty('--power', power.value);
  output.style.setProperty('--power-limit', power.max);
  const offline = systemOffline(unit,'targeting');
  $('angleInstrumentStatus').textContent = offline ? interferenceActive(unit,'targeting')?'MANUAL AIM · TARGETING JAMMED':'MANUAL AIM · TARGETING OFFLINE' : 'TARGETING ONLINE';
  $('powerInstrumentStatus').textContent = +power.max < 100 ? 'WEAPON POWER LIMITED · ' + power.max + '%' : 'FULL OUTPUT';
  elevation.dataset.fault = String(offline);
  output.dataset.fault = String(+power.max < 100);
}

function adjustAim(id, value) {
  if(jumpTargeting)return;
  if (!inMatch || paused || busy || windWarning || over || units[turn].ai || $(id).disabled) return;
  const unit = units[turn];
  const from=visualWeaponElevation(unit,aimFacing(unit,unit.angle));
  const before=id==='angle'?unit.angle:unit.power;
  if (id === 'angle') {
    setAimAngle(unit, value);
  } else {
    unit.power = value < minimumFiringPower && value <= unit.power ? 0 :
      clamp(value, minimumFiringPower, maxFiringPower(unit));
  }
  aimMechWeapon(unit,from);
  const [min,max] = selectedAimRange(unit);
  $('angle').min = parkedAim(unit) ? 0 : min;
  $('angle').max = max;
  $('angle').value = unit.angle;
  $('power').value = unit.power;
  readouts();
  if(typeof campaignGuideAction==='function'&&before!==(id==='angle'?unit.angle:unit.power)){
    if(['adjusted','risk',id].includes(activeCampaignGuide()?.action))trainingGuidanceProgress();
    if(!campaignGuideAction(unit,id)&&!campaignGuideAction(unit,'adjusted')&&
      activeCampaignGuide()?.action==='risk'&&friendlyTrajectoryRisk(unit,+$('weapon').value))
      campaignGuideAction(unit,'risk');
    updateFireControl();
  }
}

function cinematicDefeatedMechs(alive) {
  if (mode !== 'local' && units[0].hp <= 0) return [units[0]];
  if (mode === 'local' && !alive.some(unit => !unit.ai)) {
    return [...defeatedThisAttack].filter(unit => !unit.ai);
  }
  if ((mode === 'campaign' || mode === 'arcade') && !isEmergencyResupplyBattle()) {
    // Set insertion order records actual destruction order, including simultaneous salvos.
    return [...defeatedThisAttack].filter(unit => unit !== units[0] && unit.hp <= 0).slice(-1);
  }
  return units.filter(unit => unit.hp <= 0);
}

function strategicGroundVictory(){
  return mode==='campaign'&&Boolean(campaign?.sector)&&units[0]?.hp>0&&
    units.slice(1).every(unit=>unit.hp<=0||!combatHostile(units[0],unit));
}

function terminalCampaignDefeat(){
  return mode==='campaign'&&typeof reservesExhausted==='function'&&reservesExhausted();
}

function finish(resumeHazards = false, settledAttack = null) {
  if(typeof campaignObjectiveMotion!=='undefined'&&campaignObjectiveMotion?.turn)return;
  const fortressWon=isFortressBattle()&&missionOutcome()==='victory';
  if(fortressWon&&typeof cancelFortressAircraftAttacks==='function')cancelFortressAircraftAttacks();
  if ((typeof reserveDeployment !== 'undefined' && reserveDeployment) || over || paused || hazardPresentationTicks || shots.length || orbitalBeam || windWarning ||
      (typeof enemyAim !== 'undefined' && enemyAim) ||
      (typeof heavyMotion!=='undefined'&&heavyMotion) ||
      (typeof enforcerMotion!=='undefined'&&enforcerMotion) ||
      (typeof jackalMotion!=='undefined'&&jackalMotion) ||
      (typeof stalkerMotion!=='undefined'&&stalkerMotion) ||
      (typeof fortressAiming !== 'undefined' && fortressAiming) ||
      (typeof aircraftAction !== 'undefined' && aircraftAction) ||
      (typeof vanguardJumpMotion!=='undefined'&&vanguardJumpMotion)) return;
  if(typeof beginTrainingTargetRelocation==='function'&&beginTrainingTargetRelocation())return;
  busy = false;
  if(fortressWon&&typeof beginFortressAircraftWithdrawal==='function')beginFortressAircraftWithdrawal();
  const objective=typeof campaignObjective==='undefined'?null:campaignObjective;
  const rotation=typeof rotatingTurns!=='undefined'&&rotatingTurns;
  const attacker = settledAttack?.attacker ?? units[turn];
  if (!settledAttack && !resumeHazards) {
    settleEquipmentAttack();
    if (attacker.vehicleId) finishGroundGunSalvo(attacker);
  }
  if (!settledAttack && isFortressBattle()) settleFortressAttack();
  let salvageOwner = settledAttack ? settledAttack.salvageOwner : attacker;
  let alive, outcome, completedAction=!resumeHazards;
  do {
    if (typeof beginReserveDeployment === 'function' &&
        beginReserveDeployment(() => finish(resumeHazards,{attacker,salvageOwner,airAction:settledAttack?.airAction}))){
      if(rotation&&rotation.active!==0)rotation.forcePlayer=true;
      return;
    }
    alive = units.filter(unit => unit.hp > 0);
    outcome = terminalCampaignDefeat()?'defeat':isFortressBattle()?missionOutcome():objective?settleCampaignObjective():null;
    const airThreat=typeof activeAircraftThreat==='function'&&activeAircraftThreat();
    if (outcome === 'victory' || outcome === 'defeat') {
      if (outcome === 'victory' && !over) {
        if(isFortressBattle())startFortressVictory();
        else if(objective)campaignObjectiveWithdraw();
      }
      over = true;
      notice = objective ? outcome==='victory'?'Mission victory':'Primary objective failed':
        outcome === 'victory' ? 'Command center destroyed' : 'Combat unit destroyed';
    } else if (!objective&&strategicGroundVictory()&&!airThreat) {
      over=true;
      notice='Mission victory';
    } else if (!objective&&alive.length <= 1 && !airThreat) {
      over = true;
      const campaignComplete = mode === 'campaign' && !campaign?.sector && round === (campaign?.length || 8) && alive[0] === units[0];
      notice = !alive.length?'Mutual destruction':mode==='campaign'||mode==='arcade'?
        (alive[0]===units[0]?'Iron Orbit victorious':'Iron Orbit defeated')+(campaignComplete?' · Campaign complete':''):
        `P${units.indexOf(alive[0])+1} VICTORY`;
    } else if ((mode === 'campaign' || mode === 'arcade' || mode === 'ground-test' || mode === 'aircraft-test' || mode === 'stalker-test' || mode === 'jackal-test') && units[0].hp <= 0) {
      over = true;
      notice = mode === 'arcade' ? 'Arcade run ended' : 'Campaign defeated';
    }
    if (over) break;
    if(typeof continueFortressInstallations==='function'&&isFortressBattle()&&continueFortressInstallations())return;
    if (!resumeHazards) {
      resolveBattleSalvage(salvageOwner);
      const previous = turn;
      let newRound;
      if(rotation){
        if(completedAction)settleRotatingActor(settledAttack?.airAction!==false);
        newRound=rotatingRoundComplete();
        if(newRound){
          rotation.cycle=[];
          rotation.playerDone=false;
        }
      }else{
        do { turn = (turn + 1) % units.length; } while (units[turn].hp <= 0||
          units[turn].objectiveAsset&&units[turn].objectiveAsset!=='convoy');
        newRound=turn<=previous;
      }
      if(newRound){
        combatRound++;
        completeWindRound();
        advanceEmergencyResupplyRound();
        if(objective){
          advanceCampaignObjectiveRound();
          if(settleCampaignObjective()){
            finish(true,{attacker,salvageOwner});
            return;
          }
        }
      }
      if(rotation&&openNextRotatingTurn()===rotatingAirSeat){
        busy=true;
        initializeTurn();
        schedule();
        return;
      }
      if(typeof updateElectronicInterference==='function')updateElectronicInterference(units[turn]);
      if (deferGroundHazardsForImpact()) {
        busy=true;
        sync();
        return;
      }
    }
    if(!rotation&&typeof aircraftOnlyOpposition==='function'&&aircraftOnlyOpposition()&&
        beginAircraftTurn(Math.random,true))return;
    resumeHazards=false;
    completedAction=false;
    salvageOwner = applyGroundHazards();
    if (typeof beginReserveDeployment === 'function' && beginReserveDeployment(() => {
      resolveBattleSalvage(salvageOwner);
      flushSystemsWarning();
      initializeTurn();
      schedule();
    })) return;
  } while (units[turn].hp <= 0);
  if(typeof settleOrbitalReadiness==='function')settleOrbitalReadiness(over);
  if (over && units[0].hp>0 && isEmergencyResupplyBattle() &&
      (outcome==='victory'||(!outcome&&(strategicGroundVictory()||alive.length===1&&alive[0]===units[0])))) {
    units[0].pendingAmmoUpgrade=ammoUpgradeSlots(units[0]).length>0;
  }
  if (over && mode === 'arcade') recordArcadeOutcome(outcome === 'victory' || (!outcome && units[0].hp > 0), !!outcome);
  const crashPending=alive.some(unit=>!unit.ai)&&
    ((typeof aircraftCrashesPending==='function'&&aircraftCrashesPending())||
     (typeof jackalCrashesPending==='function'&&jackalCrashesPending()));
  const defeated=over&&(!isFortressBattle()||outcome!=='victory')?cinematicDefeatedMechs(alive):[];
  resolveBattleSalvage(salvageOwner);
  if(over&&(objective||outcome!=='victory'||crashPending||scavengerQueue.length||recoveryReportsPending()))
    battleEnding={age:0,defeated};
  flushSystemsWarning();
  if (over) {
    delete units[0].energyShield;
    if(typeof combatComputer!=='undefined' && !(typeof reservesExhausted==='function' && reservesExhausted()))
      combatComputer.battleEnd(outcome==='victory'||(!outcome&&(strategicGroundVictory()||alive.length===1&&alive[0]===units[0])),isFortressBattle());
    cancelEmergencyResupplyForBattleEnd();
    if(typeof aircraftSupport!=='undefined')aircraftSupport.active=null;
    orbitalAim = null;
    resetAtmosphere(true);
    if (battleEnding) battleEnding.recovering = crashPending || !!scavengerQueue.length || recoveryReportsPending();
    sync();
  } else initializeTurn();
  schedule();
}

function showMatch(restored = false){if(typeof closeSectorMap==='function')closeSectorMap();if(restored)selectBattleSoundtrack(biome,Boolean(missionState));try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}inMatch=true;if(restored&&typeof warmBattleSounds==='function')warmBattleSounds();$('menu').hidden=true;$('match').hidden=false;document.activeElement.blur();if(typeof refreshInputDiagnostics==='function')refreshInputDiagnostics();}function showMenu() {
  if (inMatch && (!over || battlePresentationActive()) && hasUnsavedProgress()) {
    confirmBattleAction('RETURN TO MISSION CONTROL', 'Unsaved progress will be lost.', 'MAIN MENU', leaveMatch);
  } else leaveMatch();
}

function confirmBattleAction(title, message, button, accept, cancelLabel='Cancel', beforeAccept=null) {
  const dialog = $('confirmDialog');
  if (dialog.open) return;
  const origin = document.activeElement;
  const freeze = !paused;
  if (freeze) {
    paused = true;
    pauseAI();
  }
  $('confirmTitle').textContent = title;
  $('confirmMessage').textContent = message;
  $('confirmMessage').hidden=!message;
  const cancel=dialog.querySelector('[value="cancel"]');
  cancel.textContent=cancelLabel;
  $('confirmAccept').textContent = button;
  const form = dialog.querySelector('form');
  const resolve = value => {
    if (!dialog.open) return;
    if (value === 'accept' && beforeAccept && !beforeAccept()) {
      $('confirmMessage').textContent = 'Campaign could not be saved. Retry or cancel to keep playing.';
      $('confirmMessage').hidden = false;
      return;
    }
    const accepted = value === 'accept';
    form.onsubmit = dialog.oncancel = null;
    dialog.close(value);
    if (freeze) {
      paused = false;
      last = performance.now();
      if (!accepted) resumeAI();
    }
    if (accepted) accept();
    else origin?.focus();
  };
  // Settle this submission before a new dialog can open on another input.
  form.onsubmit = event => {
    event.preventDefault();
    resolve(event.submitter?.value ?? 'cancel');
  };
  dialog.oncancel = event => {
    event.preventDefault();
    resolve('cancel');
  };
  dialog.showModal();
  cancel.focus({preventScroll:true});
}

function arcadeResultsActive(){
  return inMatch&&over&&mode==='arcade'&&!$('result').hidden&&$('resultPanel').hasAttribute('data-arcade-ended');
}

function leaveArcadeResults(restart){
  if(!arcadeResultsActive())return;
  // Invalidate both actions before changing screens, including synchronous input
  // from a second device. The battle was recorded by finish() before the report.
  $('resultPanel').removeAttribute('data-arcade-ended');
  arcade=null;
  leaveMatch();
  if(restart)startArcade();
}

function leaveMatch() {
  if(typeof resetBattleSounds==='function')resetBattleSounds();
  if(typeof jumpTargeting!=='undefined'&&jumpTargeting)cancelJumpTargeting();
  if(typeof tutorialBattle!=='undefined'){
    tutorialBattle=false;
    refreshCampaignGuideHighlight();
  }
  if(typeof cancelBattleAssetWait==='function')cancelBattleAssetWait();
  if(typeof closeSectorMap==='function')closeSectorMap();
  if(typeof releaseEnvironmentArt==='function')releaseEnvironmentArt();
  if(typeof releaseBattleArtwork==='function')releaseBattleArtwork();
  if(typeof labBattleBalance!=='undefined')labBattleBalance=null;
  if(typeof arcade!=='undefined'&&arcade?.lab)arcade=null;
  if(typeof vanguardJumpMotion!=='undefined')vanguardJumpMotion=null;
  if(typeof heavyMotion!=='undefined')heavyMotion=null;
  if(typeof enforcerMotion!=='undefined')enforcerMotion=null;
  if (typeof resetReserveDeployment === 'function') resetReserveDeployment();
  closeEquipmentInventory();
  if(typeof resetAircraftSupport==='function')resetAircraftSupport();
  if(typeof combatComputer!=='undefined')combatComputer.clear();
  cancelAI();
  resetOrbital();
  battleEnding = null;
  firingVisual = null;
  shots = [];
  particles = [];
  effects = [];
  resetDamageLabels();
  if (paused) closePause(false);
  token++;
  inMatch = false;
  selectBattleSoundtrack();
  resetAtmosphere();
  resetMission();
  if(typeof useBattlefieldLayout==='function')useBattlefieldLayout('standard');
  if(typeof resetCampaignObjective==='function')resetCampaignObjective();
  busy = false;
  resetMechVisuals();
  $('match').hidden = true;
  $('menu').hidden = false;
  if (typeof showCommandScreen === 'function') showCommandScreen('commandHome','newSetup');
  localConfig();
  $('story').hidden = true;
  $('chassis').disabled = false;
  $('menuStatus').textContent = '';
  refreshLoadButtons();
  preview();
}

let pauseFocus;

function openPause() {
  if(jumpTargeting)cancelJumpTargeting();
  if (!inMatch || terminalCampaignDefeat() || paused || (typeof reserveDeployment !== 'undefined' && reserveDeployment)) return;

  pauseFocus = document.activeElement;
  $('pauseMain').hidden=mode==='campaign'&&!!campaign?.sector&&over;
  paused = true;
  if(typeof suspendBattleLoops==='function')suspendBattleLoops();
  if(typeof combatComputer!=='undefined')combatComputer.tick();
  pauseAI();
  const movingAircraft=typeof aircraftEvasion!=='undefined'&&aircraftEvasion;
  $('pauseSave').disabled = (typeof arcade!=='undefined'&&arcade?.lab)||movingAircraft || mode === 'fortress-test' || (typeof groundDeploymentPending==='function'&&groundDeploymentPending()) || busy || (battlePresentationActive() && !canSavePendingSalvageUpgrade());
  const checkpoint = refreshLoadButtons();
  $('pauseStatus').textContent = battlePresentationActive() && !canSavePendingSalvageUpgrade() ? 'Wait for the combat report before saving.' : busy ? 'Finish the current shot before saving.' : movingAircraft ? 'Wait for the evasive maneuver before saving.' :
    (checkpoint.error || (hasUnsavedProgress() ? 'Unsaved progress.' : ''));
  updateOrbitalControl();
  updateCombatStatus();
  $('pauseMenu').showModal();
}

function closePause(resume = true) {
  if (!paused) return;
  paused = false;
  $('pauseMenu').close();
  if (inMatch) { updateOrbitalControl(); updateCombatStatus(); }
  if (resume && pauseFocus?.isConnected && !pauseFocus.disabled) pauseFocus.focus({preventScroll:true});
  pauseFocus = null;
  last = performance.now();
  if (resume) resumeAI();
}

function saveManualCheckpoint() {
  if (!paused || busy || (battlePresentationActive() && !canSavePendingSalvageUpgrade())) return;
  const result=mode==='campaign'&&over&&campaign?.sector&&settledSectorBattle?.token===token?settledSectorBattle:null;
  const saved = result?.destination?saveStrategicCampaign(result.destination):saveCheckpoint();
  $('pauseStatus').textContent = saved ? 'GAME SAVED' : 'Could not save the game. Check browser storage and try again.';
  refreshLoadButtons();
}

function refreshLoadButtons() {
  const resume = readCheckpoint('campaign');
  const current = inMatch?readCheckpoint(mode):resume;
  const ready = battleArtReady && !document.documentElement.hasAttribute('data-release-load-failed');
  $('resume').hidden = !resume.state;
  $('resume').disabled = !ready || !resume.state;
  $('pauseLoad').disabled = !current.state;
  if (!inMatch && ready) {
    $('menuStatus').textContent = resume.state || /^(No |$)/.test(resume.error??'') ? '' : resume.error;
  }
  return current;
}

function loadManualCheckpoint() {
  if (!paused) return;
  const result = refreshLoadButtons();
  if (!result.state) {
    $('pauseStatus').textContent = result.error;
    return;
  }
  confirmBattleAction('LOAD GAME', 'The current battle will be replaced by the manual save.', 'LOAD GAME', () => applyCheckpoint(result));
}

function localConfig(local = false){local=local===true;$('localSetup').hidden=!local;for(const id of ['count','map']){$(id).closest('label').hidden=!local;$(id).disabled=!local;}let el=$('localSetup');el.innerHTML='';for(let i=1;i<+$('count').value;i++){let row=document.createElement('section');row.innerHTML='<label>Player '+(i+1)+' chassis<select id="localCh'+i+'"></select></label><label>Computer opponent<input type="checkbox" id="localAI'+i+'"></label>';el.append(row);types.forEach((t,j)=>$('localCh'+i).add(new Option(t[0],j)));$('localCh'+i).value=i%6;}}

let controllerOrdnanceMode = false;

function setControllerOrdnanceMode(enabled) {
  if (controllerOrdnanceMode === enabled) return;
  const cards = $('weaponCards');
  const cardFocused = cards.contains(document.activeElement);
  controllerOrdnanceMode = enabled;
  document.documentElement.classList.toggle('controller-connected',enabled);
  for (const card of cards.querySelectorAll('.weaponCard')) card.tabIndex = enabled ? -1 : 0;
  $('menuBack').hidden = enabled;
  if (enabled && document.activeElement === $('menuBack')) focusCombatSurface();
  if (enabled && cardFocused) focusCombatSurface();
  if (typeof recordInputDiagnostic === 'function')
    recordInputDiagnostic('ordnance mode: ' + (enabled ? 'controller' : 'pointer'));
}

function focusCombatSurface() {
  if (inMatch && !paused && !over && !orbitalAim) C.focus({preventScroll:true});
}

function bindWeaponSelection(card, unit, slot) {
  card.oncontextmenu = event => event.preventDefault();
  card.onpointerdown = event => {
    if (controllerOrdnanceMode) event.preventDefault();
  };
  card.onclick = event => {
    if (controllerOrdnanceMode) {
      // Steam Deck touch may arrive as a primary mouse click.
      if (!event.isTrusted || event.button!==0 || event.detail<1 || gamepadActionHeld()) return;
      if (selectCombatWeapon(unit,slot)) focusCombatSurface();
      return;
    }
    if (selectCombatWeapon(unit,slot) && event.detail===0) combatWeaponCard(slot)?.focus();
  };
}

function selectCombatWeapon(unit, slot) {
  if (paused || busy || windWarning || over || !units[turn] || units[turn].ai ||
      !weaponAvailable(unit,slot)) return false;
  closeEquipmentInventory();
  vanguardJumpSelected=false;
  $('weapon').value = slot;
  if(typeof campaignGuideAction==='function')campaignGuideAction(unit,'weapon',slot);
  renderCards();
  const cards = $('weaponCards');
  updateFireControl();
  updateCombatStatus();
  return true;
}

function controlUnit() {
  return isFortressBattle() || units[turn]?.vehicleId ? units[0] : units[turn];
}

function combatWeaponCard(slot) {
  return $('weaponCards').querySelector(`[data-weapon-slot="${slot}"]`);
}

const weaponSlotEmblems = [
  '<path d="M6 4h12v3H6zM8 8h8v12H8zM5 12h3m8 0h3M5 16h3m8 0h3M11 10h2v7h-2"/>',
  '<path d="M12 2 21 6v6c0 4-4 8-9 10-5-2-9-6-9-10V6zM7 14l5-5 5 5m-9 3 4-4 4 4"/>',
  '<path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3m0-14-3 3m-8 8-3 3"/><circle cx="12" cy="12" r="3"/>',
  '<path d="M12 3 3 12l9 9 9-9zM3 12h5m8 0h5M12 3v5m0 8v5"/><circle cx="12" cy="12" r="2"/>',
  '<path d="m3 7 4 3 5-6 5 6 4-3-2 11H5zM7 21h10m-9-7 4 2 4-2"/>'
];

function weaponSlotEmblem(position) {
  return `<svg class="weaponCategory" viewBox="0 0 24 24" aria-hidden="true">${weaponSlotEmblems[position]}</svg>`;
}

const equipmentIcon = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 26 7v8c0 6-4 10-10 14C10 25 6 21 6 15V7Z"/><path d="m16 8 5 3v7l-5 3-5-3v-7Zm0 0v7l5 3m-5-3-5 3"/></svg>';
const equipmentGlyphs={
  armour:'M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7Z',
  systems:'M7 7h18v18H7Zm5 5h8v8h-8ZM11 3v4m10-4v4m-10 18v4m10-4v4M3 11h4m-4 10h4m18-10h4m-4 10h4',
  orbital:'M10 5h12v22H10Zm4-3h4v3m-1 4-4 8h6l-4 6'
};
function inventoryIcon(id) {
  return id==='shield'?equipmentIcon:'<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="none" d="'+equipmentGlyphs[id]+'"/></svg>';
}
function jumpCue(key,priority=2){
  if(typeof combatComputer!=='undefined'&&typeof sectorVoiceCallouts!=='undefined')
    combatComputer.announce('mobility:'+token+':'+combatRound+':'+key,sectorVoiceCallouts[key],priority);
}

function beginJumpTargeting(unit){
  if(!vanguardJumpAvailable(unit))return false;
  const step=typeof activeCampaignGuide==='function'?activeCampaignGuide():null;
  if(step&&!['jump','jump-open'].includes(step.action))return false;
  const choices=tacticalJumpChoices(unit);
  if(!choices.length)return false;
  closeEquipmentInventory();
  jumpTargeting={unit,choices,selected:Math.max(0,choices.findIndex(entry=>entry.hover)),round:combatRound,revision:terrainRevision};
  if(step?.action==='jump-open'){
    campaignGuideAction(unit,'jump-open');
    jumpCue('guideMobilityRidge');
  }else if(step?.id==='jump-hover')jumpCue('guideMobilityHover');
  else if(!step)jumpCue('mobilitySelect');
  renderJumpTargeting(true);
  updateFireControl();
  const focus=$('jumpExecute').disabled?$('jumpMarkers').querySelector('[data-training-destination]'):$('jumpExecute');
  focus?.focus({preventScroll:true});
  return true;
}

function drawJetPortrait(active){
  const canvas=$('jetPortrait'),ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const {t}=active.unit;
  $('jumpChassis').textContent=unitDisplayName(playerUnitIds[t]);
  const [body,weapon]=battleChassisAssets(t);
  const paint=()=>{
    if(active!==jumpTargeting)return;
    drawBriefingChassis(canvas,t,body.image,weapon.image,0,1);
    ctx.save();
    ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle='#00bcf677';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#00233766';
    for(let y=0;y<canvas.height;y+=5)ctx.fillRect(0,y,canvas.width,2);
    ctx.restore();
  };
  if(body.image.naturalWidth&&weapon.image.naturalWidth)paint();
  else Promise.all([body.ready,weapon.ready]).then(paint,()=>{});
}

function updateJumpContacts(active){
  const contacts=tacticalContacts();
  const key=JSON.stringify(contacts.mechs.map(u=>[u.x,contacts.contactY(u),u.factionId,u.hp]));
  if(active.contactKey===key)return;
  active.contactKey=key;
  $('jumpContacts').replaceChildren(...tacticalContactIcons(contacts,active.mapX,active.mapY,2.5,true));
}

function buildJumpMap(active,tutorial){
  const {unit,choices}=active;
  const map=$('jumpMap'), markers=$('jumpMarkers');
  const reach=W*tacticalJumpProfile(unit).range;
  const extent=Math.min(W,Math.min(reach,unit.x)+Math.min(reach,W-unit.x)+W*.08);
  const start=clamp(unit.x-reach-W*.04,0,W-extent);
  // Reserve physical marker clearance even in the short cockpit map.
  const padX=Math.max(24,800*20/Math.max(1,map.clientWidth));
  const padY=Math.max(24,420*20/Math.max(1,map.clientHeight));
  const mapWidth=Math.max(1,800-2*padX), mapHeight=Math.max(1,420-2*padY);
  const mx=x=>padX+(x-start)*mapWidth/extent;
  const my=y=>padY+y*mapHeight/H;
  active.mapX=mx;
  active.mapY=my;
  const point=(x,y)=>mx(x).toFixed(2)+','+my(y).toFixed(2);
  const contour=[];
  for(let x=Math.max(0,Math.floor(start-extent*.04));x<Math.min(W,start+extent*1.04);x++)
    contour.push(point(x,ground(x)));
  $('jumpGround').setAttribute('d','M'+contour.join('L')+'V425H'+mx(Math.max(0,Math.floor(start-extent*.04)))+'Z');
  const safe=[],unsafe=[];
  let last=-Infinity;
  for(const choice of choices){
    if(choice.hover)continue;
    safe.push((choice.x-last===1?'L':'M')+point(choice.x,choice.y)+'h0');
    last=choice.x;
  }
  for(let x=Math.ceil(start);x<Math.min(W-1,start+extent);x++){
    if(Math.abs(ground(x+1)-ground(x))>playerJumpRules.ledgeTolerance)
      unsafe.push('M'+point(x,ground(x))+'L'+point(x+1,ground(x+1)));
  }
  $('jumpSafe').setAttribute('d',safe.join(''));
  $('jumpUnsafe').setAttribute('d',unsafe.join(''));
  updateJumpContacts(active);
  drawJetPortrait(active);
  markers.replaceChildren();
  // Keep only a few large touch shortcuts. The whole green trace is selectable.
  const anchors=[], spacing=Math.max(90,800*48/map.clientWidth);
  const add=(entry)=>{
    if(!entry||anchors.some(other=>Math.abs(mx(entry.x)-mx(other.x))<spacing))return;
    anchors.push(entry);
    const index=choices.indexOf(entry),button=document.createElement('button');
    button.type='button';
    button.className='jump-marker';
    button.dataset.destination=String(index);
    button.style.left=mx(entry.x)/8+'%';
    button.style.top=my(entry.y)/4.2+'%';
    button.setAttribute('aria-label',entry.hover?'Hover here':'Land '+Math.round(Math.abs(entry.x-unit.x))+
      ' units '+(entry.x<unit.x?'left':'right'));
    if(tutorial===entry)button.dataset.trainingDestination='';
    if(entry.hover)button.classList.add('origin');
    button.innerHTML='<span aria-hidden="true"></span>';
    button.onclick=()=>selectJumpDestination(index,true);
    markers.append(button);
  };
  add(tutorial);
  add(choices.find(entry=>entry.hover));
  add(choices[0]);
  add(choices.at(-1));
  for(const entry of choices)add(entry);
  function pick(event){
    const rect=map.getBoundingClientRect();
    const x=start+((event.clientX-rect.left-map.clientLeft)*800/map.clientWidth-padX)*extent/mapWidth;
    const nearest=choices.reduce((best,entry)=>Math.abs(entry.x-x)<Math.abs(best.x-x)?entry:best);
    if(nearest!==choices[active.selected]||!active.chosen)selectJumpDestination(choices.indexOf(nearest),true);
  }
  map.onpointerdown=event=>{
    if(event.button!==0||event.target.closest('button')||!event.isPrimary)return;
    map.setPointerCapture(event.pointerId);
    pick(event);
  };
  map.onpointermove=event=>{if(map.hasPointerCapture(event.pointerId)&&!event.target.closest('button'))pick(event);};
}

function updateJumpMap(active,choice){
  const {mapX:mx,mapY:my,unit}=active;
  for(const marker of $('jumpMarkers').children)
    marker.setAttribute('aria-pressed',String(+marker.dataset.destination===active.selected));
  const path=[];
  for(let i=0;i<=48;i++){
    const p=choice.path?tacticalJumpPose(choice.path,i/48):{x:unit.x,y:choice.y-choice.hover*i/48};
    path.push(mx(p.x)+','+(my(p.y)-6));
  }
  $('jumpArc').setAttribute('d','M'+path.join('L'));
  const reticle=$('jumpReticle');
  reticle.style.left=mx(choice.x)/8+'%';
  reticle.style.top=my(choice.y-(choice.hover||0))/4.2+'%';
  const rise=Math.round(groundedMechSupport(unit)-choice.y+(choice.hover||0));
  $('jetElevation').textContent=(rise>0?'+':'')+rise;
  $('jetDistance').textContent=Math.round(Math.abs(choice.x-unit.x))+' UNITS';
  $('jetStatus').textContent=choice.hover?'HOVER':'CLEAR';
  $('jumpDestination').textContent=choice.hover?'HOVER · CURRENT POSITION':'LANDING ZONE · '+(choice.x<unit.x?'LEFT':'RIGHT');
  $('jumpExecute').textContent=choice.hover?'A  CONFIRM':'A  JUMP';
}

function renderJumpTargeting(rebuild=false){
  const active=jumpTargeting, markers=$('jumpMarkers');
  if(!markers)return;
  $('ballisticConsole').inert=Boolean(active||orbitalAim);
  $('combatConsole').classList.toggle('jump-targeting',Boolean(active));
  $('jumpConsole').hidden=!active;
  markers.hidden=!active;
  if(!active){markers.replaceChildren();$('jumpMap').onpointerdown=$('jumpMap').onpointermove=null;return;}
  const step=typeof activeCampaignGuide==='function'?activeCampaignGuide():null;
  const landings=active.choices.filter(entry=>entry.path);
  if(rebuild){
    if(step?.id==='jump-target'){
      const {center,radius,targetDistance}=trainingJumpTerrain;
      const beyond=landings.filter(entry=>entry.x>center+radius&&entry.x-active.unit.x>=playerJumpRules.spacing);
      const goal=active.unit.x+targetDistance;
      active.tutorial=beyond.reduce((best,entry)=>!best||Math.abs(entry.x-goal)<Math.abs(best.x-goal)?entry:best,null);
      active.chosen=false;
    }
    buildJumpMap(active,active.tutorial);
  }
  const choice=active.choices[active.selected];
  updateJumpMap(active,choice);
  $('jumpHover').disabled=!active.choices.some(entry=>entry.hover)||step?.id==='jump-target';
  const targeting=step?.id==='jump-target';
  const ready=targeting&&active.chosen&&choice.path&&active.tutorial&&
    choice.x>trainingJumpTerrain.center+trainingJumpTerrain.radius&&
    Math.abs(choice.x-active.tutorial.x)<=trainingJumpTerrain.zoneRadius;
  $('jumpExecute').disabled=Boolean(targeting&&!ready||step?.id==='jump-hover'&&!choice.hover);
  const guide=$('jetGuide');
  guide.hidden=!targeting&&step?.id!=='jump-hover';
  if(targeting){
    guide.textContent=ready?'Destination locked. Confirm Jump to cross the ridge.':
      'Select the green landing beyond the ridge, then confirm Jump.';
    $('jumpExecute').textContent='A  JUMP';
    $('jumpDestination').textContent=ready?'LANDING ZONE · SELECTED':'SELECT LANDING';
  }else if(step?.id==='jump-hover')guide.textContent='Select Hover to gain height. You can still fire this turn.';
  if(typeof refreshCampaignGuideHighlight==='function')refreshCampaignGuideHighlight();
}

function selectJumpDestination(index,focus=false){
  if(!jumpTargeting?.choices[index])return;
  jumpTargeting.selected=index;
  jumpTargeting.chosen=true;
  if(typeof trainingGuidanceProgress==='function')trainingGuidanceProgress();
  renderJumpTargeting();
  if(typeof activeCampaignGuide==='function'&&activeCampaignGuide()?.id==='jump-target'&&!$('jumpExecute').disabled)
    {
      combatComputer.discardQueued('mobility:'+token+':'+combatRound+':guideMobilityRidge');
      jumpCue('guideMobilityConfirm');
    }
  if(focus&&!$('jumpExecute').disabled)$('jumpExecute').focus({preventScroll:true});
}

function stepJumpDestination(direction,fine=false){
  const active=jumpTargeting;
  if(!active)return;
  const {choices,selected}=active;
  if(!fine&&active.tutorial&&direction===1&&choices[selected].x<active.tutorial.x-trainingJumpTerrain.zoneRadius){
    selectJumpDestination(choices.indexOf(active.tutorial),true);
    return;
  }
  let next=selected+direction;
  if(!choices[next])return;
  const start=choices[selected].x;
  while(!fine&&choices[next+direction]&&!choices[next].hover&&
      Math.abs(choices[next].x-start)<playerJumpRules.navigationStride&&
      Math.abs(choices[next+direction].x-choices[next].x)<=1)next+=direction;
  selectJumpDestination(next);
}

function executeJumpHover(){
  if(!jumpTargeting||$('jumpHover').disabled)return;
  selectJumpDestination(jumpTargeting.choices.findIndex(entry=>entry.hover));
  executeJumpTargeting();
}

function cancelJumpTargeting(){
  if(!jumpTargeting)return;
  jumpTargeting=null;
  if(typeof combatComputer!=='undefined')combatComputer.discardQueued('mobility:'+token+':'+combatRound+':');
  renderJumpTargeting();
  updateFireControl();
  focusCombatSurface();
  if(typeof refreshCampaignGuideHighlight==='function')refreshCampaignGuideHighlight();
}

function executeJumpTargeting(){
  const active=jumpTargeting;
  if(!active||!vanguardJumpAvailable(active.unit)||$('jumpExecute').disabled)return false;
  const requested=active.choices[active.selected];
  const valid=requested.hover?tacticalJumpChoices(active.unit,true)[0]:tacticalJumpLanding(active.unit,requested.x);
  if(!valid){
    const choices=tacticalJumpChoices(active.unit);
    if(!choices.length)cancelJumpTargeting();
    else {
      active.choices=choices;
      active.selected=Math.max(0,choices.findIndex(entry=>entry.hover));
      renderJumpTargeting(true);
    }
    $('jumpDestination').textContent='LANDING POSITION NO LONGER CLEAR';
    return false;
  }
  cancelJumpTargeting();
  return startVanguardJump(active.unit,valid);
}


let vanguardJumpSelected=false;

function selectVanguardJumpCard() {
  const card=$('vanguardJump');
  if(!card||card.disabled)return false;
  closeEquipmentInventory();
  vanguardJumpSelected=true;
  renderCards();
  return true;
}

function renderVanguardJumpCard(container,unit) {
  const row=document.createElement('div'),card=document.createElement('button');
  row.className='weaponChoice';
  card.id='vanguardJump';
  card.type='button';
  card.className='weaponCard vanguard-jump';
  card.tabIndex=controllerOrdnanceMode?-1:0;
  card.disabled=!vanguardJumpAvailable(unit);
  card.dataset.ready=String(!card.disabled);
  card.setAttribute('aria-pressed',String(vanguardJumpSelected));
  const remaining=vanguardJumpRemaining(unit);
  const label=unit.jetDamage===2?'OFFLINE':vanguardAltitude(unit)>0?'AIRBORNE':
    remaining?remaining+(remaining===1?' ROUND':' ROUNDS'):card.disabled?'STANDBY':'READY';
  card.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 5 16h7v10h8V16h7L16 3ZM10 27v3m12-3v3"/></svg><strong>JUMP</strong><b>'+label+'</b>';
  card.setAttribute('aria-label','Jump · '+label);
  card.onpointerdown=event=>{if(controllerOrdnanceMode)event.preventDefault();};
  card.onclick=event=>{
    if(controllerOrdnanceMode&&(!event.isTrusted||event.detail<1||gamepadActionHeld()))return;
    vanguardJumpSelected=false;
    beginJumpTargeting(unit);
  };
  row.append(card);
  container.append(row);
  if(!card.disabled)announceVanguardJumpReady(unit);
}

let inventoryItem = 'shield', equipmentSelected=false;

function equipmentInventoryOpen() {
  return $('equipmentInventory')?.hidden === false;
}

function equipmentInputAvailable() {
  return inMatch && units[turn]===units[0] && !units[0]?.ai && units[0]?.hp>0 &&
    !paused && !busy && !over && !windWarning && !orbitalAim && !jumpTargeting;
}

function equipmentStock(unit) {
  return Object.keys(equipmentConfig).reduce((sum,id)=>sum+equipmentQuantity(unit,id),0);
}

function selectEquipmentCard() {
  const card=$('equipmentCard');
  if(!card || card.disabled)return false;
  vanguardJumpSelected=false;
  equipmentSelected=true;
  renderCards();
  updateFireControl();
  return true;
}

function positionEquipmentInventory() {
  const card=$('equipmentCard');
  if(!card || !equipmentInventoryOpen())return;
  const bounds=card.getBoundingClientRect(), panel=$('equipmentInventory');
  panel.style.right=Math.max(8,innerWidth-bounds.right)+'px';
  panel.style.bottom=(innerHeight-bounds.top+4)+'px';
  panel.style.maxHeight=Math.max(0,bounds.top-12)+'px';
}

function selectEquipmentItem(direction = 0) {
  const ids=Object.keys(equipmentConfig).filter(id=>equipmentQuantity(units[0],id)>0);
  if(!ids.length)return;
  const guided=typeof activeCampaignGuide==='function'&&activeCampaignGuide()?.action==='equipment';
  if(guided)inventoryItem=ids.find(id=>campaignGuideAllows('equipment',id))??inventoryItem;
  else inventoryItem=ids[(ids.indexOf(inventoryItem)+direction+ids.length)%ids.length];
  const unit=units[0], list=$('equipmentItems');
  list.replaceChildren();
  for(const id of ids){
    const button=document.createElement('button');
    const count=equipmentQuantity(unit,id);
    button.type='button';
    button.className='equipment-item';
    button.dataset.equipmentItem=id;
    button.disabled=!equipmentUsable(unit,id)||typeof campaignGuideAllows==='function'&&!campaignGuideAllows('equipment',id);
    button.setAttribute('aria-pressed',String(id===inventoryItem));
    button.innerHTML=inventoryIcon(id)+'<strong>'+equipmentConfig[id].name+'</strong><b>'+count+'</b>';
    button.onclick=()=>{inventoryItem=id;confirmEquipment();};
    list.append(button);
    if(id===inventoryItem)(button.disabled ? $('equipmentInventory') : button).focus({preventScroll:true});
  }
  if(typeof refreshCampaignGuideHighlight==='function')refreshCampaignGuideHighlight();
  $('equipmentDescription').textContent = equipmentConfig[inventoryItem].description +
    (!equipmentQuantity(unit,inventoryItem) ? ' Out of stock.' : !equipmentUsable(unit,inventoryItem) ? ' Unavailable: no benefit in the current state.' : ' Ready to activate.');

}

function openEquipmentInventory() {
  if(typeof campaignGuideAllows==='function'&&!campaignGuideAllows('stores'))return false;
  if(!equipmentInputAvailable() || equipmentInventoryOpen() || !selectEquipmentCard())return false;
  if(typeof campaignGuideAction==='function')campaignGuideAction(units[0],'stores');
  $('equipmentInventory').hidden=false;
  inventoryItem=Object.keys(equipmentConfig).find(id=>equipmentUsable(units[0],id)&&
    (typeof campaignGuideAllows!=='function'||campaignGuideAllows('equipment',id))) ??
    Object.keys(equipmentConfig).find(id=>equipmentQuantity(units[0],id)>0);
  positionEquipmentInventory();
  selectEquipmentItem();
  updateFireControl();
  return true;
}

function closeEquipmentInventory(resetWeapon = false) {
  if(!$('equipmentInventory'))return;
  const selected=equipmentSelected || equipmentInventoryOpen();
  equipmentSelected=false;
  $('equipmentInventory').hidden=true;
  if(!selected)return;
  if(resetWeapon){
    resetCombatWeaponSelection();
    return;
  }
  $('equipmentCard')?.setAttribute('aria-pressed','false');
  $('equipmentCard')?.setAttribute('aria-expanded','false');
  document.querySelector('#weaponCards [data-weapon-slot="'+$('weapon').value+'"]')?.setAttribute('aria-pressed','true');
  updateFireControl();
  focusCombatSurface();
}

function confirmEquipment() {
  if(!equipmentInventoryOpen() || !equipmentInputAvailable() || !activateEquipment(units[0],inventoryItem))return;
  closeEquipmentInventory(true);
}

function renderCards() {
  const unit = controlUnit();
  if(!equipmentInputAvailable() || !equipmentStock(unit))closeEquipmentInventory();
  const hasJump=typeof vanguardJumpChassis==='function'&&vanguardJumpChassis(unit);
  if(!hasJump||!vanguardJumpAvailable(unit))vanguardJumpSelected=false;
  const selected = equipmentSelected||vanguardJumpSelected ? -1 : +$('weapon').value;
  const container = $('weaponCards');
  container.classList.toggle('with-vanguard-jump',hasJump);
  const weapons = arsenal(unit);
  container.replaceChildren();
  chassisWeaponSlots[unit.t].forEach((slot, position) => {
    // Enemy-only loadouts may use fewer slots than their legacy chassis seat.
    if (!weapons[slot]) return;
    const row = document.createElement('div');
    row.className = 'weaponChoice';
    const label = weaponSlotCategories[position];
    const [name, damage, radius, , category] = weapons[slot];
    const card = document.createElement('button');
    card.className = 'weaponCard';
    if (controllerOrdnanceMode) card.tabIndex = -1;
    card.type = 'button';
    card.dataset.weaponSlot = slot;
    card.setAttribute('aria-pressed', String(selected === slot));
    const status = weaponMountOffline(unit, slot) ? ['mount', 'MOUNT DESTROYED'] :
      slot && !unit.ammo[slot] ? ['empty', 'NO AMMO'] :
      !weaponAvailable(unit, slot) ? ['restricted', 'SYSTEM LOCKED'] :
      ['available', weaponConsumesAmmo(unit,slot) ? unit.ammo[slot] + '/' + effectiveAmmoCapacity(unit,slot) : '∞'];
    card.dataset.availability = status[0];
    card.setAttribute('aria-disabled', String(busy || windWarning || over || units[turn].ai || !weaponAvailable(unit, slot)));
    const salvo=typeof heavyMech==='function'&&heavyMech(unit)?heavySalvo(unit,slot):null;
    const count=salvo?.length??weaponProjectileCount(category);
    const damageText = (salvo?.[0]?.damage??damage) + ' DMG' + (count > 1 ? ' × ' + count : '');
    card.innerHTML = `<img alt="" src="${weaponArtURL(weaponProfiles[name].slug)}">
      <strong>${name}</strong>${weaponSlotEmblem(position)}
      <small>${damageText} · ${radius} px</small>
      <b>${status[1]}</b>`;
    card.setAttribute('aria-label', [name, label, damageText, 'Blast ' + radius + ' pixels', status[1]].join(', '));
    bindWeaponSelection(card, unit, slot);
    row.append(card);
    container.append(row);
  });
  if(hasJump)renderVanguardJumpCard(container,unit);
  const row=document.createElement('div'),card=document.createElement('button');
  row.className='weaponChoice';
  card.className='weaponCard equipment-card';
  card.type='button';
  if(controllerOrdnanceMode)card.tabIndex=-1;
  card.id='equipmentCard';
  const quantity=equipmentStock(unit);
  card.disabled=!equipmentInputAvailable()||!quantity;
  card.setAttribute('aria-controls','equipmentInventory');
  card.setAttribute('aria-expanded',String(equipmentInventoryOpen()));
  card.setAttribute('aria-pressed',String(equipmentSelected));
  card.innerHTML=equipmentIcon+'<strong>EQUIPMENT</strong><small>TACTICAL STORES</small><b>'+quantity+'</b>';
  card.onpointerdown=event=>{if(controllerOrdnanceMode)event.preventDefault();};
  card.onclick=event=>{
    if(controllerOrdnanceMode && (!event.isTrusted || event.detail<1 || gamepadActionHeld()))return;
    vanguardJumpSelected=false;
    openEquipmentInventory();
  };
  row.append(card);
  container.append(row);
  if(equipmentInventoryOpen()){
    positionEquipmentInventory();
    selectEquipmentItem();
  }
  if(typeof refreshCampaignGuideHighlight==='function')refreshCampaignGuideHighlight();
}

function bindControls() {
  window.addEventListener('resize',positionEquipmentInventory);
  $('equipmentInventory').tabIndex=-1;
  $('equipmentInventory').addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeEquipmentInventory(true);}
    if(event.key==='ArrowUp'||event.key==='ArrowDown'){
      event.preventDefault();selectEquipmentItem(event.key==='ArrowUp'?-1:1);
    }
  });
  $('chassis').onchange = preview;
  $('new').onclick = () => {
    const selected = $('mode').value;
    if (selected === 'campaign') startCampaign();
    else if (selected === 'arcade') startArcade();
    else if (['fortress-test','ground-test','aircraft-test','stalker-test','jackal-test','spectre-test','scorpion-test'].includes(selected) && menuCombatProfile() === 'development') deploy(false, selected);
    else startCampaign();
  };
  $('resume').onclick = () => applyCheckpoint(readCheckpoint('campaign'));
  $('confirmDialog').addEventListener('keydown',event=>{
    if(event.repeat&&(event.key==='Enter'||event.key===' '||event.key==='Escape'))event.preventDefault();
  });
  $('menuBack').onclick = openPause;
  $('result').addEventListener('keydown',event=>{
    if(arcadeResultsActive()){
      if(event.repeat&&(event.key==='Enter'||event.code==='Space'))event.preventDefault();
      if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
        event.preventDefault();
        $(event.key==='ArrowLeft'?'resultAction':'resultMenu').focus({preventScroll:true});
      }
      return;
    }
    if(!terminalCampaignDefeat())return;
    if(event.key==='Escape'||event.repeat&&(event.key==='Enter'||event.code==='Space'))event.preventDefault();
  });
  $('pauseMain').onclick = showMenu;
  $('pauseResume').onclick = () => closePause();
  $('pauseSave').onclick = saveManualCheckpoint;
  $('pauseLoad').onclick = loadManualCheckpoint;
  window.addEventListener('storage', event => {
    if (event.key === manualSaveKey || event.key === campaignSaveKey || event.key === null) refreshLoadButtons();
  });
  $('pauseMenu').addEventListener('cancel', event => {
    event.preventDefault();
    closePause();
  });
  $('fire').onclick = () => fire();
  bindOrbitalControls();
  bindEmergencyResupply();
  const dial = $('angle');
  const dialSurface = dial.parentElement;
  const setFromPointer = event => {
    const matrix = dialSurface.querySelector('svg').getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    const x = point.x - 66;
    const y = Math.max(0,62 - point.y);
    adjustAim('angle', Math.round(Math.atan2(y,-x)*180/Math.PI));
  };
  dialSurface.onpointerdown = event => {
    if (event.button !== 0 || dial.disabled) return;
    event.preventDefault();
    dial.focus({preventScroll:true});
    dialSurface.setPointerCapture(event.pointerId);
    setFromPointer(event);
  };
  dialSurface.onpointermove = event => {
    if (dialSurface.hasPointerCapture(event.pointerId)) setFromPointer(event);
  };
  for (const id of ['angle','power']) $(id).oninput = () => adjustAim(id,+$(id).value);
  C.addEventListener('pointerdown',focusCombatSurface);
  $('jumpExecute').onclick=executeJumpTargeting;
  $('jumpCancel').onclick=cancelJumpTargeting;
  $('jumpHover').onclick=executeJumpHover;
  document.addEventListener('keydown', event => {
    if(event.repeat&&(event.key==='Enter'||event.key===' ')&&inMatch&&!paused&&
        typeof activeCampaignGuide==='function'&&activeCampaignGuide()){
      event.preventDefault();
      return;
    }
    if(jumpTargeting){
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','x','X','Escape','Enter',' '].includes(event.key))return;
      event.preventDefault();
      if(event.key==='Escape')cancelJumpTargeting();
      else if(event.key==='ArrowUp'||event.key==='ArrowDown')stepJumpDestination(event.key==='ArrowUp'?1:-1,true);
      else if(event.key.toLowerCase()==='x'){if(!event.repeat)executeJumpHover();}
      else if(event.key==='ArrowLeft'||event.key==='ArrowRight')stepJumpDestination(event.key==='ArrowLeft'?-1:1);
      else if(!event.repeat&&!gamepadActionHeld()){
        if(document.activeElement===$('jumpCancel'))cancelJumpTargeting();
        else if(document.activeElement===$('jumpHover'))executeJumpHover();
        else executeJumpTargeting();
      }
      return;
    }
    if ($('confirmDialog').open || $('orbitalContactsDialog').open || equipmentInventoryOpen()) return;
    if (event.key === 'Escape' && inMatch) {
      event.preventDefault();
      if (paused) closePause();
      else if (arcadeResultsActive()){if(!event.repeat)leaveArcadeResults(false);}
      else if (orbitalAim) cancelOrbitalTargeting();
      else openPause();
      return;
    }
    if (!inMatch || paused || orbitalAim || $('angle').disabled ||
        ['INPUT', 'SELECT', 'BUTTON'].includes(document.activeElement.tagName)) return;
    const u = units[turn];
    if (event.code === 'Space' || (event.key === 'Enter' && document.activeElement === C)) {
      event.preventDefault();
      if (!event.repeat && !(controllerOrdnanceMode && gamepadActionHeld())) {
        if(typeof confirmCampaignGuideControl==='function'&&confirmCampaignGuideControl())return;
        fire();
      }
      return;
    }
    switch (event.key) {
      case 'ArrowLeft': adjustAim('angle', u.angle + 1); break;
      case 'ArrowRight': adjustAim('angle', u.angle - 1); break;
      case 'ArrowUp': adjustAim('power', Math.min(u.power,maxFiringPower(u)) + 1); break;
      case 'ArrowDown': adjustAim('power', Math.min(u.power,maxFiringPower(u)) - 1); break;
      default: return;
    }
    event.preventDefault();
  });
}

let orbitalMeterUnit;
let orbitalMeterCharge = 0;

function updateOrbitalControl() {
  const unit = orbitalDisplayPilot();
  const button = $('orbitalControl');
  const locked = trainingOrbitalLocked();
  const charge = locked ? 0 : unit?.orbitalCharge || 0;
  const available = !!unit && units[turn] === unit && orbitalAvailable(unit);
  const state = locked ? 'locked' : !unit || unit.hp <= 0 ? 'unavailable' : unit.orbitalUsed ? 'expended' : systemOffline(unit, 'comms') ? 'offline' :
    available ? 'ready' : units[turn] !== unit || orbitalReady(unit) ? 'standby' : 'charging';
  const label = state === 'offline' ? (interferenceActive(unit,'comms')?'COMMS JAMMED':'COMMS OFFLINE') : state === 'ready' ? 'STRIKE READY' : state.toUpperCase();
  const meter = $('orbitalMeter');
  if (orbitalMeterUnit !== unit || charge !== orbitalMeterCharge) {
    const animate = orbitalMeterUnit === unit && charge > orbitalMeterCharge;
    meter.style.setProperty('--charge-transition', animate ? '.26s' : '0s');
    Array.from(meter.children).forEach((segment, index) => {
      segment.style.setProperty('--fill', clamp((charge - index * 10) / 10, 0, 1));
    });
  }
  orbitalMeterUnit = unit;
  orbitalMeterCharge = charge;
  meter.setAttribute('aria-valuenow', charge);
  $('orbitalPercent').textContent = unit ? charge + '%' : '—';
  $('orbitalLabel').textContent = label;
  button.dataset.state = state;
  button.setAttribute('aria-label','Orbital Strike · ' + (unit ? charge + '% · ' : '') + label);
  button.disabled = !available;
  button.setAttribute('aria-pressed', String(!!orbitalAim));
  const targeting = !!orbitalAim && !units[turn].ai && !over;
  $('combatConsole').classList.toggle('targeting', targeting);
  $('ballisticConsole').inert = targeting||Boolean(jumpTargeting);
  $('orbitalConsole').hidden = !targeting;
  orbitalMapClock = null;
  if (targeting) {
    updateOrbitalIntelligence();
    positionOrbitalMapSatellite();
  }
  updateFireControl();
  updateCombatStatus();
}

// Tactical coordinates are a projection of the existing collision heightfield.
const orbitalMapX = x => 12 + 456 * x / (W - 1);
const orbitalMapY = y => 94 + 53 * y / H;
const orbitalMapSVG = 'http://www.w3.org/2000/svg';
let orbitalMapTerrain, orbitalMapRevision, orbitalMapContacts, orbitalVehicleRevision;
let orbitalMapClock = null, orbitalMapPhase = 0, orbitalPathLength, orbitalMapStatic;
const orbitalMotionPaths = typeof CSS !== 'undefined' && CSS.supports('offset-path','path("M0 0 L1 1")');

function tacticalContacts(){
  const fortress = typeof missionState !== 'undefined' && missionState;
  const mechs = (fortress ? units.filter((_,index)=>index!==1) : units).filter(unit => unit.hp > 0&&!unit.objectiveWithdrawn&&!unit.objectiveEscaped);
  const aircraft=typeof aircraftCollisionBody==='function'?aircraftCollisionBody()?.unit:null;
  if(aircraft)mechs.push(aircraft);
  const structures = fortress ? fortressStructures() : [];
  const affiliation=unit=>orbitalNeutral(units[turn],unit)?'neutral':orbitalFriendly(units[turn],unit)?'friendly':'hostile';
  const contactY=unit=>unit.aircraftId?unit.y:
    (unit.vehicleId||unit.objectiveAsset==='convoy')?mechBaseY(unit):ground(unit.x);
  return {mechs,structures,affiliation,contactY};
}

function tacticalContactIcons({mechs,structures,affiliation,contactY},mapX,mapY,scale=1,edges=false){
    const directions=new Set();
    function append(icon){
      const center=Number(icon.getAttribute('x'))+Number(icon.getAttribute('width'))/2;
      if(!edges||center>=0&&center<=800){icons.push(icon);return;}
      if(!icon.classList.contains('hostile'))return;
      const left=center<0;
      if(directions.has(left))return;
      directions.add(left);
      const arrow=document.createElementNS(orbitalMapSVG,'path');
      arrow.setAttribute('class','hostile edge');
      arrow.setAttribute('d',left?'M20 180l-14 10 14 10Z':'M780 180l14 10-14 10Z');
      icons.push(arrow);
    }
    const icons = [];
    for (const unit of mechs) {
      const size = scale*(unit.aircraftId?13:13*mechScale(unit));
      const icon = document.createElementNS(orbitalMapSVG,'use');
      const marker=unit.objectiveObject&&!unit.vehicleId&&unit.objectiveAsset!=='convoy'?'Structure':unit.aircraftId?(unit.aircraftId==='viper'?'Helicopter':'Fighter'):
        unit.vehicleId||unit.objectiveAsset==='convoy'?'Vehicle':'Mech';
      icon.setAttribute('href','#orbital'+marker+'Marker');
      icon.setAttribute('class',affiliation(unit));
      if(edges){
        if(unit===units[turn])icon.setAttribute('class','origin');
        else if(affiliation(unit)==='hostile'){
          const paint=factionHudStyle(unit.factionId)?.color;
          if(paint)icon.style.stroke=paint;
        }
      }
      icon.setAttribute('width',size);
      icon.setAttribute('height',size*19/16);
      icon.setAttribute('x',mapX(unit.x)-size/2);
      icon.setAttribute('y',mapY(contactY(unit))-size*19/(unit.aircraftId?32:16));
      append(icon);
    }
    for (const part of structures) {
      const frame = fortressFrame(part);
      const operational = fortressHP(part.id) > 0;
      if(operational&&part.attack){
        const icon=document.createElementNS(orbitalMapSVG,'use');
        icon.setAttribute('href','#orbitalTurretMarker');
        icon.setAttribute('class','hostile');
        icon.setAttribute('width',13*scale);
        icon.setAttribute('height',13*scale*19/16);
        icon.setAttribute('x',mapX(frame.x+frame.width/2)-6.5*scale);
        icon.setAttribute('y',mapY(frame.y+frame.height)-13*scale*19/16);
        append(icon);
        continue;
      }
      const icon = document.createElementNS(orbitalMapSVG,'rect');
      const left = mapX(frame.x), right = mapX(frame.x+frame.width);
      const top = mapY(frame.y), bottom = mapY(frame.y+frame.height);
      icon.setAttribute('class',operational ? 'hostile fortress' : 'wreck fortress');
      icon.setAttribute('x',left);
      icon.setAttribute('y',operational ? top : bottom-3);
      icon.setAttribute('width',right-left);
      icon.setAttribute('height',operational ? bottom-top : 3);
      append(icon);
    }
    return icons;
}

function syncOrbitalTacticalMap() {
  const {x} = orbitalAim;
  if(typeof vehicleTerrainRevision==='number')orbitalVehicleRevision=vehicleTerrainRevision;
  if (orbitalMapTerrain !== terrain || orbitalMapRevision !== terrainRevision) {
    const profile = [];
    // Two battlefield pixels are less than one display pixel in the map viewport.
    for (let column=0;column<W;column+=2) profile.push(orbitalMapX(column).toFixed(2)+','+orbitalMapY(terrain[column]).toFixed(2));
    profile.push('468,'+orbitalMapY(terrain[W-1]).toFixed(2));
    $('orbitalMapTerrain').setAttribute('d','M'+profile.join('L')+'V152H12Z');
    orbitalMapTerrain = terrain;
    orbitalMapContacts = null;
    orbitalMapRevision = terrainRevision;
  }

  const contacts=tacticalContacts();
  const {mechs,structures,affiliation,contactY}=contacts;
  const contactKey = JSON.stringify([
    mechs.map(unit => [unit.x,contactY(unit),unit.t,unit.aircraftId,unit.vehicleId,affiliation(unit)]),
    structures.map(part => [part.id,fortressHP(part.id) > 0])
  ]);
  if (orbitalMapContacts !== contactKey) {
    $('orbitalMapContacts').replaceChildren(...tacticalContactIcons(contacts,orbitalMapX,orbitalMapY));
    orbitalMapContacts = contactKey;
  }

  const pointX = orbitalMapX(x), pointY = orbitalMapY(ground(x));
  const left = orbitalMapX(clamp(x-orbital.radius,0,W-1));
  const right = orbitalMapX(clamp(x+orbital.radius,0,W-1));
  $('orbitalMapReticle').setAttribute('transform',`translate(${pointX} ${pointY})`);
  $('orbitalStrikeBand').setAttribute('x',left);
  $('orbitalStrikeBand').setAttribute('width',right-left);
  $('orbitalSignal').setAttribute('x2',pointX);
  $('orbitalSignal').setAttribute('y2',pointY);
}

function positionOrbitalMapSatellite() {
  const path = $('orbitalTrajectory');
  orbitalPathLength ??= path.getTotalLength();
  const staticMap = orbitalMapStatic = windMotionReduced() || !orbitalMotionPaths;
  const point = path.getPointAtLength(orbitalPathLength*(staticMap ? 0 : orbitalMapPhase));
  // The planet symbol is horizontally centered in its 240 × 112 viewport.
  const x = point.x+140, y = point.y-7;
  const depth = staticMap ? 1 : .83 + .17*Math.cos(orbitalMapPhase*Math.PI*2);
  const satellite = $('orbitalMapSatellite');
  satellite.setAttribute('transform',`translate(${x} ${y}) scale(${depth})`);
  satellite.setAttribute('opacity',depth);
  const beam = $('orbitalSignal');
  beam.setAttribute('x1',x);
  beam.setAttribute('y1',y+4);
}

function drawOrbitalTracking(now) {
  if (paused || document.hidden || $('orbitalConsole').hidden) {
    orbitalMapClock = null;
    return;
  }
  if (orbitalMapTerrain !== terrain || orbitalMapRevision !== terrainRevision ||
      typeof vehicleTerrainRevision==='number'&&orbitalVehicleRevision!==vehicleTerrainRevision) updateOrbitalIntelligence();
  if (windMotionReduced() || !orbitalMotionPaths) {
    if (!orbitalMapStatic) positionOrbitalMapSatellite();
    orbitalMapClock = null;
    return;
  }
  if (orbitalMapClock === null) orbitalMapClock = now-34;
  const elapsed = now-orbitalMapClock;
  if (elapsed < 32) return;
  orbitalMapClock = now;
  orbitalMapPhase = (orbitalMapPhase + Math.min(64,elapsed)/13000) % 1;
  positionOrbitalMapSatellite();
}

let orbitalContactDetails = [];

function updateOrbitalIntelligence() {
  if(typeof refreshCampaignGuideHighlight==='function')refreshCampaignGuideHighlight();
  const {x, acquired} = orbitalAim;
  const analysis = analyzeOrbitalTarget(x);
  const name = ({unit}) => (typeof combatUnitName==='function'?combatUnitName(unit):types[unit.t][0]).toUpperCase();
  const impact = contact => name(contact) + ' · ' + Math.round(contact.damage) + ' DMG';
  const contacts = analysis.hostile.map(contact => 'HOSTILE · ' + impact(contact));
  for (const {part, blocked, damage} of analysis.structures) {
    const protection = part.id === 'command' ? blocked ? ' · PROTECTED' : ' · VULNERABLE' : '';
    contacts.push(part.name + protection + ' · ' + Math.round(damage) + ' DMG');
  }
  const coordinate = value => String(Math.round(value)).padStart(4,'0');
  $('orbitalCoordinates').textContent = 'X-' + coordinate(x) + ' / Y-' + coordinate(ground(x));
  $('orbitalImpactRadius').textContent = ' · RADIUS ' + orbital.radius;
  $('orbitalLinkStatus').textContent = acquired ? 'LINK ONLINE · TARGET ACQUIRED' : 'LINK ONLINE · SEEKING TARGET';
  const console = $('orbitalConsole');
  console.dataset.acquired = String(!!acquired);
  const bystanders=analysis.friendly.concat(analysis.neutral);
  const riskLabel=analysis.neutral.length?(analysis.friendly.length?'FRIENDLY / NEUTRAL':'NEUTRAL'):'FRIENDLY';
  console.dataset.risk = bystanders.length ? 'friendly' : 'clear';
  $('orbitalCommandCharge').textContent = 'CHARGE ' + units[turn].orbitalCharge + '%';
  orbitalAim.color = orbitalCrosshairColor(analysis);
  $('orbitalMapReticle').style.stroke = orbitalAim.color;
  syncOrbitalTacticalMap();
  orbitalContactDetails = [...contacts,...analysis.friendly.map(contact => 'FRIENDLY DAMAGE · ' + impact(contact)),
    ...analysis.neutral.map(contact => 'NEUTRAL DAMAGE · ' + impact(contact))];
  const details = $('orbitalContacts');
  details.hidden = !orbitalContactDetails.length;
  details.textContent = 'CONTACTS ' + orbitalContactDetails.length;
  const targets = contacts[0] || (bystanders.length ? 'NO HOSTILE CONTACTS' : 'UNOCCUPIED TERRAIN');
  const friendly = $('orbitalFriendlyStatus');
  orbitalAim.friendlyRisk = bystanders.length > 0;
  const warning = orbitalAim.friendlyRisk ? riskLabel+' DAMAGE · ' +
    Math.round(bystanders.reduce((total,contact) => total + contact.damage,0)) + ' DMG' : 'FRIENDLY CLEAR';
  if ($('orbitalTargetStatus').textContent !== targets) $('orbitalTargetStatus').textContent = targets;
  if (friendly.textContent !== warning) friendly.textContent = warning;
  friendly.dataset.risk = String(orbitalAim.friendlyRisk);
  $('orbitalPosition').value = x;
  $('orbitalPositionReadout').textContent = x + ' / ' + (W - 1);
  const authorize = $('orbitalAuthorize');
  const hostile = analysis.hostile.length > 0 || analysis.structures.some(contact => contact.damage > 0);
  authorize.dataset.risk = orbitalAim.friendlyRisk ? 'friendly' : hostile ? 'hostile' : 'clear';
  authorize.disabled = !acquired || !orbitalAvailable(units[turn]);
  authorize.setAttribute('aria-label',orbitalAim.friendlyRisk ? 'Authorize Strike · Caution, '+riskLabel.toLowerCase()+' damage' : 'Authorize Strike');
}

function cancelOrbitalTargeting() {
  if(!orbitalAim)return;
  orbitalAim = null;
  resetCombatWeaponSelection();
}

function setOrbitalTarget(x) {
  if (!orbitalAim || !orbitalAvailable(units[turn]) || units[turn].ai || !Number.isFinite(x)) return;
  const target=clamp(Math.round(x),0,W-1);
  if(activeCampaignGuide()?.action==='orbital'&&(!orbitalAim.acquired||target!==orbitalAim.x))trainingGuidanceProgress();
  orbitalAim.x=target;
  orbitalAim.acquired = true;
  updateOrbitalIntelligence();
}

function bindOrbitalControls() {
  $('orbitalControl').onclick = () => {
    if(orbitalAim)return cancelOrbitalTargeting();
    if (!toggleOrbitalAim()) return;
      updateOrbitalControl();
    $('orbitalPosition').focus({preventScroll:true});
  };
  $('orbitalConsoleTitle').onclick = cancelOrbitalTargeting;
  $('orbitalAuthorize').onclick = authorizeOrbitalStrike;
  const contacts = $('orbitalContactsDialog');
  $('orbitalContacts').onclick = () => {
    if (!orbitalAim || !orbitalContactDetails.length) return;
    $('orbitalContactList').replaceChildren(...orbitalContactDetails.map(detail => {
      const row = document.createElement('li');
      row.textContent = detail;
      return row;
    }));
    contacts.showModal();
  };
  $('orbitalContactsClose').onclick = () => contacts.close();
  contacts.addEventListener('close', () => $('orbitalContacts').focus({preventScroll:true}));
  $('orbitalPosition').oninput = () => setOrbitalTarget(+$('orbitalPosition').value);
  function updateTarget(event) {
    if (!orbitalAim || !orbitalAvailable(units[turn]) || units[turn].ai) return;
    if (event.type === 'pointermove' &&
        (event.pointerType === 'touch' ? !event.buttons : orbitalAim.pointerPinned)) return;
    const rect = C.getBoundingClientRect();
    const x = (event.clientX - rect.left) * W / rect.width;
    const y = (event.clientY - rect.top) * H / rect.height;
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    setOrbitalTarget(x);
    // A click holds the chosen point while the pointer travels to Authorize.
    if (event.type === 'click') orbitalAim.pointerPinned = true;
  }
  C.addEventListener('pointermove', updateTarget);
  C.addEventListener('click', updateTarget);
}

function authorizeOrbitalStrike() {
  if (!orbitalAim?.acquired || !orbitalAvailable(units[turn])) return;
  if (launchOrbital(orbitalAim.x)) focusCombatSurface();
}

function updateSystemsStatus(unit) {
  const indicator = $('systemsStatus');
  const faults=unit.failedSystems??[];
  const offline=faults.filter(id=>id!=='power').map(id=>componentName(unit,id));
  const status=offline.length?['OFFLINE · '+offline.join(' / ')]:[];
  if(faults.includes('power'))status.push('WEAPON POWER LIMITED');
  indicator.textContent=status.join(' / ')||'SYSTEMS ONLINE';
  indicator.classList.toggle('fault',status.length>0);
}

