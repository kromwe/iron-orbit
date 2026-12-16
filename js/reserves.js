'use strict';

let reserveDeployment = null;
let reserveWrecks = [];

function reserveRun() {
  if (mode === 'campaign') return campaign;
  if (mode === 'arcade') return arcade;
  return null;
}

function reservesExhausted() {
  return reserveRun()?.lostChassis?.length === types.length;
}

function remainingReserves(run = reserveRun()) {
  return types.map((_, index) => index).filter(index => !run?.lostChassis?.includes(index));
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
  if (typeof combatComputer !== 'undefined') combatComputer.reserve(stage, loss);
}

function beginReserveDeployment(resume) {
  const run = reserveRun();
  if (!run || units[0].hp > 0) return false;
  const dead = units[0];
  run.lostChassis ??= [];
  if (!run.lostChassis.includes(dead.t)) {
    run.lostChassis.push(dead.t);
    reservePrompt('lost',run.lostChassis.length);
  }
  const available = remainingReserves(run);
  const loss = run.lostChassis.length;
  if (!available.length) {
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
  reservePrompt('select',state.loss);
  $('reserveCount').textContent = state.available.length + (state.available.length === 1 ? ' UNIT AVAILABLE' : ' UNITS AVAILABLE');
  $('reserveCards').replaceChildren(...types.map(([name],t) => {
    const card = document.createElement('button');
    const image = document.createElement('img');
    const title = document.createElement('strong');
    const detail = document.createElement('span');
    const weapons = document.createElement('small');
    card.type = 'button';
    card.dataset.reserveChassis = t;
    card.disabled = !state.available.includes(t);
    image.alt = '';
    image.src = chassisArt[t].body;
    title.textContent = name;
    detail.textContent = card.disabled ? 'DESTROYED' : chassisMaxHealth(t,battleProfile) + ' ARMOUR';
    weapons.textContent = chassisWeaponSlots[t].filter(Boolean).map(slot => gun({t},slot)[0]).join(' · ');
    card.append(image,title,detail,weapons);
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
  state.selected = t;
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
  const width = 2*half+28*scale;
  const height = (mechSpriteHeight+24)*scale;
  let y = ground(x);
  for (let offset = -width*.45; offset <= width*.45; offset += 3) y = Math.min(y,ground(x+offset));
  return {x,y,width,height};
}

function authorizeReserve() {
  const state = reserveDeployment;
  if (state?.phase !== 'selection') return;
  const {dead,selected:t} = state;
  if (!state.available.includes(t)) return;
  const max = chassisMaxHealth(t,battleProfile);
  const footing = reserveFooting(dead,t);
  const next = {t,x:footing.x,ai:false,hp:max,max,credits:dead.credits,
    angle:5,power:5,ammo:arsenal({t}).map(weapon => weapon[3]),ammoUpgrades:{},equipment:equipmentInventory(),
    orbitalCharge:dead.orbitalCharge ?? 0,orbitalUsed:dead.orbitalUsed === true};
  Object.assign(state,{phase:'drop',age:0,next,footing});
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
  const reduced = windMotionReduced();
  const fade = reduced ? 1 : 14, land = reduced ? 24 : 82, reveal = land+18, done = reveal+32;
  if (age === fade) $('reserveOverlay').hidden = true;
  if (age === land) {
    const {x,y,width} = state.footing;
    const vacuum = !hasAtmosphericWind(biome);
    if (!reduced) {
      kickCombatShake(3);
      for (let i=0;i<(vacuum?8:18) && particles.length<240;i++) {
        const direction = i%2 ? 1 : -1;
        particles.push({x:x+direction*width*.35,y:y-2,vx:direction*(.8+(i%7)*.42),
          vy:-1-i%4*.32,life:16+i%11,color:vacuum?'#c3d5df':'#b7a493',size:3});
      }
    }
    beep(98,.32);
  }
  if (age === reveal) {
    reserveWrecks.push({t:state.dead.t,x:state.dead.x,facing:aimFacing(state.dead,state.dead.angle)});
    units[0] = state.next;
    $('chassis').value = String(state.next.t);
    notice = 'SYSTEMS ONLINE';
    updateCombatStatus();
  }
  if (age >= done) {
    resetReserveDeployment(reserveWrecks);
    busy = false;
    reservePrompt('online',state.loss);
    state.resume();
    focusCombatSurface();
  }
}

function drawReserveWrecks() {
  for (const wreck of reserveWrecks) {
    const image = chassisAssets[wreck.t][2].image;
    if (!image.complete || !image.naturalWidth) continue;
    const scale = missionState ? fortressMechScale : 1;
    const height = (50+chassisArt[wreck.t].intensity*8)*scale;
    const width = height*image.naturalWidth/image.naturalHeight;
    g.save();
    g.translate(wreck.x,ground(wreck.x));
    g.scale(wreck.facing,1);
    g.drawImage(image,-width/2,-height,width,height);
    g.restore();
  }
}

function drawReservePod() {
  const state = reserveDeployment;
  if (state?.phase !== 'drop') return;
  const {x,y,width,height} = state.footing;
  const reduced = windMotionReduced();
  const fade = reduced ? 1 : 14, land = reduced ? 24 : 82;
  if (state.age < fade) return;
  const descent = clamp((state.age-fade)/(land-fade),0,1);
  const open = clamp((state.age-land-4)/24,0,1);
  const offset = reduced ? 0 : (y+height)*(1-descent)**1.65;
  g.save();
  g.translate(x,y-offset);
  g.scale(width/120,height/136);
  g.globalAlpha = 1-clamp((state.age-land-23)/25,0,1);
  if (!reduced && state.age >= land && hasAtmosphericWind(biome)) {
    const dust = clamp((state.age-land)/40,0,1);
    for (const side of [-1,1]) for (let puff=0;puff<3;puff++) {
      const cx = side*(26+dust*(45+puff*16));
      const cy = -5-dust*(11+puff*5);
      const radius = 7+dust*(16+puff*4);
      const cloud = g.createRadialGradient(cx,cy,0,cx,cy,radius);
      cloud.addColorStop(0,'#ab947b'+Math.round(118*(1-dust)).toString(16).padStart(2,'0'));
      cloud.addColorStop(1,'#ab947b00');
      g.fillStyle = cloud;
      g.fillRect(cx-radius,cy-radius,2*radius,2*radius);
    }
  }
  if (descent<1 && !reduced) {
    const length = 18+Math.sin(state.age*.8)*5;
    for (const sign of [-1,1]) {
      const nozzle = sign*48;
      const glow = g.createLinearGradient(0,-8,0,length);
      glow.addColorStop(0,'#e8faff');
      glow.addColorStop(.35,'#63b9ff');
      glow.addColorStop(1,'#226cff00');
      poly([[nozzle-6,-8],[nozzle+6,-8],[nozzle+2,length],[nozzle-2,length]],glow);
    }
  }
  const hull = g.createLinearGradient(0,-135,0,0);
  hull.addColorStop(0,'#768891');
  hull.addColorStop(.35,'#354955');
  hull.addColorStop(1,'#121c24');
  for (const side of [-1,1]) {
    g.save();
    g.scale(side,1);
    g.translate(open*45,0);
    poly([[-1,-136],[31,-131],[48,-112],[59,-87],[59,-23],[47,-6],[16,-2],[-1,-13]],hull,'#9caeb0');
    poly([[8,-123],[32,-121],[48,-94],[43,-30],[21,-13],[8,-17]],'#263640','#607682');
    poly([[43,-83],[57,-75],[57,-34],[49,-29]],'#121a1e','#87969a');
    poly([[12,-108],[34,-103],[38,-94],[12,-98]],'#b18849');
    g.fillStyle = '#b7ecdd';
    g.fillRect(12,-115,16,2);
    g.fillStyle = '#101a22';
    for (const y of [-76,-68,-60,-52]) g.fillRect(15,y,21,3);
    poly([[44,-16],[54,-19],[61,-4],[55,0],[42,-2]],'#39474d','#8a9d9e');
    g.restore();
  }
  g.restore();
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
