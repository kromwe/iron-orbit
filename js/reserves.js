'use strict';

let reserveDeployment = null;
let reserveWrecks = [];

function reserveRun() {
  if (mode === 'campaign') return campaign;
  if (mode === 'arcade') return arcade;
  return null;
}

function reservesExhausted() {
  const run=reserveRun();
  return Boolean(run&&run.progression?.tutorial!=='briefing'&&!remainingReserves(run).length);
}

function remainingReserves(run = reserveRun()) {
  const roster=run?.progression?.owned??types.map((_,index)=>index);
  return roster.filter(index=>!run?.lostChassis?.includes(index));
}

function validReserveCheckpoint(state) {
  const run = state.mode === 'campaign' ? state.campaign : state.mode === 'arcade' ? state.arcade : null;
  const lost = run?.lostChassis;
  if (lost !== undefined && (!Array.isArray(lost) ||
      lost.length > types.length || new Set(lost).size !== lost.length ||
      lost.some(index => !Number.isInteger(index) || index < 0 || index >= types.length) ||
      (!state.over && lost.includes(state.units[0]?.t)))) return false;
  const wrecks = state.reserveWrecks;
  return wrecks === undefined || (Boolean(run) && Array.isArray(wrecks) &&
    wrecks.length <= types.length - 1 && new Set(wrecks.map(wreck => wreck?.t)).size === wrecks.length &&
    wrecks.every(wreck => wreck && lost?.includes(wreck.t) && Number.isFinite(wreck.x) &&
      wreck.x >= 0 && wreck.x < W && [1,-1].includes(wreck.facing)));
}

function reservePrompt(stage, loss) {
  if(stage==='exhausted'&&mode==='campaign'&&typeof campaignReportTotals==='function')return;
  if (typeof combatComputer !== 'undefined') combatComputer.reserve(stage, loss);
}

function beginReserveDeployment(resume) {
  const run = reserveRun();
  if (!run || units[0].hp > 0||run.progression?.tutorial==='briefing') return false;
  const dead = units[0];
  run.lostChassis ??= [];
  if (!run.lostChassis.includes(dead.t)) {
    run.lostChassis.push(dead.t);
    if(mode==='campaign'&&typeof archiveDestroyedCampaignChassis==='function')archiveDestroyedCampaignChassis(run,dead);
    if(run.progression)run.progression.losses++;
    if(mode==='campaign'&&typeof discardDestroyedCampaignChassis==='function')discardDestroyedCampaignChassis(run);
    reservePrompt('lost',run.lostChassis.length);
  }
  const available = remainingReserves(run);
  const loss = run.lostChassis.length;
  if (!available.length) {
    if(mode==='campaign'&&typeof persistCampaignDefeat==='function')persistCampaignDefeat();
    reservePrompt('exhausted',loss);
    notice = 'NO RESERVES REMAINING';
    return false;
  }
  closeEquipmentInventory();
  cancelAI();
  reserveDeployment = {phase:'loss',dead,available,selected:available[0],resume,loss};
  busy = true;
  notice = 'UNIT LOST';
  $('combatConsole').inert = true;
  $('missionPanel').inert = true;
  battleEnding = {age:0,defeated:[dead],onComplete:showReserveSelection};
  sync();
  return true;
}

function showReserveSelection() {
  const state = reserveDeployment;
  state.phase = 'selection';
  $('reserveMode').textContent = mode.toUpperCase();
  const mark=$('reserveInsignia');
  if(mark&&typeof commandedFaction==='function'){
    mark.src=commandedFaction(mode).insignia.tactical;
    mark.hidden=false;
  }
  const refit=$('reserveRefitNotice');
  refit.hidden=mode!=='campaign'||!campaign?.sector;
  if(!refit.hidden)refit.textContent=campaignRefitNotice;
  reservePrompt('select',state.loss);
  $('reserveCount').textContent = state.available.length + (state.available.length === 1 ? ' UNIT AVAILABLE' : ' UNITS AVAILABLE');
  const cards=$('reserveCards'),campaignCards=mode==='campaign';
  const roster=campaignCards&&typeof campaignRosterOrder==='function'?campaignRosterOrder(campaign):types.map((_,index)=>index);
  if(campaignCards&&typeof setCampaignRosterLayout==='function')setCampaignRosterLayout(cards,roster.length);
  else cards.classList.remove('campaign-roster');
  cards.replaceChildren(...roster.map(t=>{
    const [name]=types[t];
    const max=chassisMaxHealth(t,battleProfile);
    const condition=campaignCards?campaign?.roster?.[t]:undefined;
    const card=holographicChassisCard(name,t,max,condition?.hp??max,!state.available.includes(t),campaignCards,condition);
    card.dataset.reserveChassis=t;
    if(campaignCards&&typeof renderCampaignReconstructionCard==='function')
      renderCampaignReconstructionCard(card,campaign,t);
    card.onclick = () => selectReserveChassis(t);
    card.onfocus = () => selectReserveChassis(t,false);
    return card;
  }));
  document.querySelector('#match .arena').inert = true;
  $('reserveOverlay').hidden = false;
  selectReserveChassis(state.selected);
}

function selectReserveChassis(t, focus = true) {
  const state = reserveDeployment;
  if (state?.phase !== 'selection' || !state.available.includes(t)) return;
  if(t!==state.selected&&typeof emitSound==='function')emitSound('interface.mech_selection',undefined,{cooldown:80});
  state.selected = t;
  const stores=$('reserveEquipment');
  if(stores&&mode==='campaign'&&typeof campaignEquipmentSummary==='function'){
    stores.textContent=campaignEquipmentSummary(campaign,t);
    stores.hidden=false;
  }else if(stores)stores.hidden=true;
  for (const card of $('reserveCards').children) {
    const selected = +card.dataset.reserveChassis === t;
    card.setAttribute('aria-pressed',String(selected));
    if (selected && focus) card.focus({preventScroll:true});
  }
}

function cycleReserveChassis(direction) {
  const state = reserveDeployment;
  if (state?.phase !== 'selection') return;
  const index = state.available.indexOf(state.selected);
  selectReserveChassis(state.available[(index+direction+state.available.length)%state.available.length]);
}

function reserveFooting(dead, t) {
  const scale = mechScale(dead);
  const half = mechSpriteWidths[t]*scale/2;
  const x = clamp(dead.x,half,W-1-half);
  const atlasScale = reservePodScale(half,scale);
  let y = ground(x);
  for (let offset = -300*atlasScale; offset <= 300*atlasScale; offset += 3) y = Math.min(y,ground(x+offset));
  return {x,y,atlasScale};
}

function runPlanetaryReserve() { return typeof campaignChassisCarry==='function'&&campaign?.sector; }

function authorizeReserve() {
  const state = reserveDeployment;
  if (state?.phase !== 'selection') return;
  const {dead,selected:t} = state;
  if (!state.available.includes(t)) return;
  const max = chassisMaxHealth(t,battleProfile);
  const footing = reserveFooting(dead,t);
  const next = {t,x:footing.x,ai:false,hp:max,max,credits:dead.credits,
    ...startingPlayerAim,ammo:arsenal({t}).map(weapon => weapon[3]),ammoUpgrades:{},equipment:equipmentInventory(),
    orbitalCharge:dead.orbitalCharge ?? 0,orbitalUsed:dead.orbitalUsed === true};
  if(mode==='campaign'&&runPlanetaryReserve()){
    const saved=campaignChassisCarry(campaign,t);
    next.equipment=equipmentInventory(saved?.equipment);
    if(saved)Object.assign(next,{hp:saved.hp,ammo:saved.ammo,ammoUpgrades:saved.ammoUpgrades,
      failedSystems:[...saved.failedSystems??[]],systemBands:saved.systemBands,jetDamage:saved.jetDamage,
      energyShield:saved.energyShield&&{...saved.energyShield}});
  }
  const reduced = windMotionReduced();
  const timing = reduced ? reducedReservePodTiming : reservePodTiming;
  Object.assign(state,{phase:'drop',age:0,next,footing,timing,reduced});
  notice = 'DROP POD INBOUND';
  updateCombatStatus();
  $('reserveDeploy').disabled = true;
  $('reserveOverlay').classList.add('reserve-dismiss');
  reservePrompt('inbound',state.loss);
}

function resetReserveDeployment(wrecks = []) {
  if (reserveDeployment) {
    const overlay = $('reserveOverlay');
    overlay.hidden = true;
    overlay.classList.remove('reserve-dismiss');
    $('reserveDeploy').disabled = false;
    document.querySelector('#match .arena').inert = false;
    $('combatConsole').inert = false;
    $('missionPanel').inert = false;
  }
  reserveDeployment = null;
  reserveWrecks = wrecks;
}

function tickReserveDeployment() {
  const state = reserveDeployment;
  if (state?.phase !== 'drop') return;
  const age = ++state.age;
  const {fade,enter,land,unlock,done} = state.timing;
  if (age === fade) $('reserveOverlay').hidden = true;
  if (age === enter && typeof playReservePodCue === 'function') playReservePodCue('thrusters',(land-enter+8)/60,state.next.x);
  if (age === land) {
    if (!state.reduced) kickCombatShake(3);
    if (typeof playReservePodCue === 'function') playReservePodCue('touchdown',1,state.next.x);
  }
  if (age === unlock) {
    if (typeof playReservePodCue === 'function') playReservePodCue('doors',1,state.next.x);
    const wreck={t:state.dead.t,x:state.dead.x,facing:aimFacing(state.dead,state.dead.angle)};
    const collapse=typeof mechanicalWrecks!=='undefined'&&mechanicalWrecks.get(state.dead);
    if(collapse)mechanicalWrecks.set(wreck,collapse);
    reserveWrecks.push(wreck);
    units[0] = state.next;
    if(typeof warmBattleSounds==='function')warmBattleSounds();
    if(mode==='arcade'&&Number.isSafeInteger(arcade.deployments))arcade.deployments++;
    $('chassis').value = String(state.next.t);
    notice = 'RESERVE DEPLOYING';
    updateCombatStatus();
  }
  if (age >= done) {
    resetReserveDeployment(reserveWrecks);
    busy = false;
    notice = 'SYSTEMS ONLINE';
    reservePrompt('online',state.loss);
    state.resume();
    if(typeof resetCombatWeaponSelection==='function')resetCombatWeaponSelection();
    else focusCombatSurface();
  }
}

function drawReserveWrecks() {
  for (const wreck of reserveWrecks) {
    const scale=missionState?fortressMechScale:1;
    if(typeof drawPlayerChassisWreck==='function'&&drawPlayerChassisWreck(wreck,scale))continue;
    const image = chassisAssets[wreck.t][2].image;
    if (!image.complete || !image.naturalWidth) continue;
    const height = (50+chassisArt[wreck.t].intensity*8)*scale;
    const width = height*image.naturalWidth/image.naturalHeight;
    drawSettlingWreck(wreck,image,[0,0,image.naturalWidth,image.naturalHeight],width,height,.5,1,wreck.facing);
  }
}

function bindReserveDeployment() {
  $('reserveDeploy').onclick = authorizeReserve;
  $('reserveOverlay').addEventListener('keydown',event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      cycleReserveChassis(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
}
