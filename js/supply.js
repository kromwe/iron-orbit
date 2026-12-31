'use strict';

// Retain the old checkpoint field so v2.15.4 saves still load. The old
// shoot-to-resupply aircraft is inert; emergency operations use their own state.
let supply = null;
let emergencyResupply = null;
const emergencyResupplyStates = Object.freeze([
  'unavailable','available','en-route','transport-inbound','refit-in-progress','refit-complete'
]);

function makeSupply() { return {state:'waiting',delay:0,x:0,y:0,dir:1,passes:0}; }
function makeEmergencyResupply() {
  return {state:'unavailable',authorized:false,consumed:false,cancelled:false,
    landingRepairApplied:false,availabilityNoticeSeen:false,beaconAcquired:false,travelRounds:0,remainingRounds:0,transportTicks:0,serviceTicks:0,
    transportX:0,transportStartX:0,transportTargetX:0,transportDir:1,podX:0,podY:0,recovered:null};
}

function isEmergencyResupplyBattle() {
  return (typeof isFortressBattle === 'function' && isFortressBattle()) ||
    missionState?.type === 'boss' || missionDefinition()?.boss === true ||
    campaign?.bossEncounter === true || units.some(unit => unit?.boss === true);
}

function emergencyResupplyEligible() {
  const player = units[0];
  return (isEmergencyResupplyBattle() || emergencyResupply?.beaconAcquired === true) && player?.hp > 0 && player.max > 0 && player.hp / player.max <= .60;
}

function updateEmergencyResupplyAvailability() {
  if (!emergencyResupply) emergencyResupply = makeEmergencyResupply();
  if (emergencyResupply.authorized || emergencyResupply.consumed) return emergencyResupply.state;
  emergencyResupply.state = emergencyResupplyEligible() ? 'available' : 'unavailable';
  if (emergencyResupply.state === 'available' && !emergencyResupply.availabilityNoticeSeen && !over) {
    emergencyResupply.availabilityNoticeSeen = true;
    if(typeof combatComputer!=='undefined')combatComputer.announce('resupply-ready','Emergency resupply available.',3);
    queueTacticalInfo('EMERGENCY RESUPPLY AVAILABLE','ACTIVATE THE FLASHING RESUPPLY CONTROL',
      '#91e9a1','▣',true,null,'info',units[0],{duration:240});
  }
  return emergencyResupply.state;
}

function resetSupply() {
  supply = makeSupply();
  emergencyResupply = makeEmergencyResupply();
  updateEmergencyResupplyAvailability();
  updateEmergencyResupplyControl();
}

// Compatibility shims: ordinary battles no longer spawn or intercept supply aircraft.
function tickSupply() {}
function interceptableSupply() { return null; }
function collectSupply() { return false; }

function canAuthorizeEmergencyResupply() {
  updateEmergencyResupplyAvailability();
  return emergencyResupply.state === 'available' && emergencyResupplyEligible() &&
    !emergencyResupply.authorized && !emergencyResupply.consumed && !paused && !busy &&
    !windWarning && !over && !orbitalAim && !(typeof jumpTargeting!=='undefined'&&jumpTargeting) && units[turn] === units[0] && !units[0].ai;
}

function authorizeEmergencyResupply() {
  if (!canAuthorizeEmergencyResupply()||typeof campaignGuideAllows==='function'&&!campaignGuideAllows('resupply')) return false;
  const travelRounds = Math.floor(rnd(1,3));
  emergencyResupply = {...emergencyResupply,state:'en-route',authorized:true,travelRounds,
    remainingRounds:travelRounds,transportTicks:0,serviceTicks:0,cancelled:false,recovered:null};
  updateEmergencyResupplyControl();
  if(typeof effectWithFallback==='function')effectWithFallback('resupply.authorization',units[0]?.x,()=>beep(520,.18));
  else beep(520,.18);
  if(typeof campaignGuideAction==='function')campaignGuideAction(units[0],'resupply');
  return true;
}

function advanceEmergencyResupplyRound() {
  if (!emergencyResupply || over) return false;
  if (emergencyResupply.state === 'en-route') {
    emergencyResupply.remainingRounds = Math.max(0,emergencyResupply.remainingRounds - 1);
    if (emergencyResupply.remainingRounds === 0) {
      const player=units[0], dir=player.x < W/2 ? 1 : -1;
      const podX=clamp(player.x + dir*74,32,W-32);
      emergencyResupply={...emergencyResupply,state:'transport-inbound',transportTicks:0,
        transportStartX:dir>0?W+110:-110,transportX:dir>0?W+110:-110,
        transportDir:dir,transportTargetX:podX,podX,podY:-30};
    }
    updateEmergencyResupplyControl();
    return true;
  }
  if (emergencyResupply.state === 'refit-in-progress') {
    emergencyResupply.remainingRounds=Math.max(0,emergencyResupply.remainingRounds-1);
    if (emergencyResupply.remainingRounds===0) deliverEmergencyResupply();
    else updateEmergencyResupplyControl();
    return true;
  }
  return false;
}

function tickEmergencyResupply() {
  if (!emergencyResupply || paused || over) return;
  if (emergencyResupply.state === 'transport-inbound') {
    const ticks=emergencyResupply.transportTicks+1, duration=90, t=Math.min(1,ticks/duration);
    const state=emergencyResupply;
    state.transportTicks=ticks;
    Object.assign(state,refitFlightPose(state,t,false));
    if (ticks>=duration) {
      emergencyResupply={...state,state:'refit-in-progress',remainingRounds:1,serviceTicks:0};
      stabilizeRefitArmour(emergencyResupply);
      if(typeof effectWithFallback==='function')effectWithFallback('resupply.armour_stabilization',units[0]?.x,()=>beep(730,.24));
  else beep(730,.24);
    }
    updateEmergencyResupplyControl();
  } else if (emergencyResupply.state === 'refit-in-progress') {
    emergencyResupply.serviceTicks++;
  } else if (emergencyResupply.state === 'refit-complete' && emergencyResupply.transportTicks < 145) {
    emergencyResupply.transportTicks++;
  }
}

function stabilizeRefitArmour(state) {
  const player=units[0];
  if (state.landingRepairApplied || !player || player.hp<=0 || over) return;
  state.landingRepairApplied=true;
  const restored=Math.max(0,Math.min(player.max-player.hp,Math.round(player.max*.05)));
  player.hp+=restored;
  queueTacticalInfo('EMERGENCY ARMOUR STABILIZATION','+'+restored+' ARMOUR','#91e9a1','▣',true,null,'info',player);
  sync();
}

function deliverEmergencyResupply() {
  if (!emergencyResupply || emergencyResupply.state !== 'refit-in-progress' || emergencyResupply.consumed) return false;
  const player=units[0];
  if (!player || player.hp<=0 || over) return cancelEmergencyResupplyForBattleEnd();
  const percent=Math.floor(rnd(supplyTuning.minRepairPercent,supplyTuning.maxRepairPercent+1));
  const randomRepair=Math.round(player.max*percent/100);
  const minimumRepair=Math.ceil(player.max*.5)-player.hp;
  const armour=Math.max(0,Math.min(player.max-player.hp,Math.max(randomRepair,minimumRepair)));
  player.hp+=armour;
  const ammunition=[];
  arsenal(player).forEach((weapon,index)=>{
    if(!index)return;
    const capacity=effectiveAmmoCapacity(player,index);
    const rounds=Math.max(0,Math.min(capacity-player.ammo[index],Math.floor(rnd(1,weapon[3]+1))));
    player.ammo[index]+=rounds;
    if(rounds)ammunition.push({weapon:weapon[0],rounds});
  });
  const systems=repairElectronicSystems(player);
  emergencyResupply={...emergencyResupply,state:'refit-complete',consumed:true,remainingRounds:0,
    transportTicks:90,recovered:{armour,ammunition,systems}};
  const detail=[armour ? '+'+Math.round(armour)+' ARMOUR' : 'ARMOUR AT CAPACITY',
    ...ammunition.map(item=>'+'+item.rounds+' '+item.weapon),
    ...electronicSystems.filter(id=>systems.includes(componentName(player,id))).map(id=>systemRepairDetail(player,id))].join(' · ');
  if(typeof combatComputer!=='undefined'){
    const number=combatVoiceNumber;
    const rounds=ammunition.reduce((sum,item)=>sum+item.rounds,0);
    combatComputer.announce('refit','Refit complete. '+number(Math.round(armour))+' armor restored. '+
      combatVoiceQuantity(rounds,'round recovered','rounds recovered')+' '+
      (systems.length?combatVoiceQuantity(systems.length,'system restored','systems restored'):''),3);
  }
  queueTacticalInfo('REFIT COMPLETE',detail,'#91e9a1','▣',true,null,'info',player);
  if(typeof effectWithFallback==='function')effectWithFallback('resupply.refit_completion',units[0]?.x,()=>beep(660,.35));
  else beep(660,.35);
  if(ammunition.length&&typeof scheduleSoundEffect==='function')scheduleSoundEffect('equipment.ammunition_loading',player.x,240);
  if(typeof campaignGuideAction==='function')campaignGuideAction(player,'refit');
  updateEmergencyResupplyControl();
  if(typeof resetCombatWeaponSelection==='function'&&!equipmentSelected&&!vanguardJumpSelected&&!orbitalAim)
    resetCombatWeaponSelection();
  else sync();
  return true;
}

function cancelEmergencyResupplyForBattleEnd() {
  if (!emergencyResupply || ['unavailable','available','refit-complete'].includes(emergencyResupply.state)) return false;
  emergencyResupply={...emergencyResupply,state:'unavailable',consumed:true,cancelled:true,remainingRounds:0};
  updateEmergencyResupplyControl();
  return true;
}

function validEmergencyResupply(saved) {
  if (!saved || !emergencyResupplyStates.includes(saved.state) ||
      (saved.beaconAcquired !== undefined && typeof saved.beaconAcquired !== 'boolean') ||
      (saved.availabilityNoticeSeen !== undefined && typeof saved.availabilityNoticeSeen !== 'boolean') ||
      (saved.landingRepairApplied !== undefined && typeof saved.landingRepairApplied !== 'boolean') ||
      !['authorized','consumed','cancelled'].every(key=>typeof saved[key]==='boolean') ||
      ![saved.travelRounds,saved.remainingRounds,saved.transportTicks,saved.serviceTicks].every(Number.isInteger) ||
      saved.travelRounds<0 || saved.travelRounds>2 || saved.remainingRounds<0 || saved.remainingRounds>2 ||
      saved.transportTicks<0 || saved.transportTicks>100000 || saved.serviceTicks<0 || saved.serviceTicks>100000 ||
      ![saved.transportX,saved.transportStartX,saved.transportTargetX,saved.transportDir,saved.podX,saved.podY].every(Number.isFinite)) return false;
  if (['en-route','transport-inbound','refit-in-progress','refit-complete'].includes(saved.state) && !saved.authorized) return false;
  if (saved.consumed && saved.state !== 'unavailable' && saved.state !== 'refit-complete') return false;
  if (saved.recovered != null && (!Number.isFinite(saved.recovered.armour) || saved.recovered.armour<0 ||
      !Array.isArray(saved.recovered.ammunition) || saved.recovered.ammunition.length>12 ||
      !saved.recovered.ammunition.every(item=>item && typeof item.weapon==='string' && Number.isInteger(item.rounds) && item.rounds>=0) ||
      !Array.isArray(saved.recovered.systems) || saved.recovered.systems.length>3 || !saved.recovered.systems.every(name=>typeof name==='string'))) return false;
  return true;
}

function restoreEmergencyResupply(saved) {
  if (!saved) {
    emergencyResupply=makeEmergencyResupply();
    emergencyResupply.availabilityNoticeSeen = emergencyResupplyEligible();
    return emergencyResupply;
  }
  if (!validEmergencyResupply(saved)) return makeEmergencyResupply();
  return {...saved,availabilityNoticeSeen:saved.availabilityNoticeSeen ?? (saved.authorized || saved.state==='available' || emergencyResupplyEligible()),landingRepairApplied:saved.landingRepairApplied ?? ['refit-in-progress','refit-complete'].includes(saved.state),recovered:saved.recovered?{
    armour:saved.recovered.armour,
    ammunition:saved.recovered.ammunition.map(item=>({weapon:item.weapon,rounds:item.rounds})),
    systems:[...saved.recovered.systems]
  }:null};
}

function updateEmergencyResupplyControl() {
  if (typeof document==='undefined' || typeof $!=='function') return;
  const button=$('resupplyAction'),stateNode=$('resupplyState'),detailNode=$('resupplyDetail');
  if (!button || !stateNode || !detailNode) return;
  const state=updateEmergencyResupplyAvailability();
  const label={unavailable:'STANDBY',available:'READY','en-route':'EN ROUTE',
    'transport-inbound':'INBOUND','refit-in-progress':'REFIT','refit-complete':'COMPLETE'}[state];
  if(stateNode.textContent!==label)stateNode.textContent=label;
  if(button.dataset.state!==state)button.dataset.state=state;
  const canAuthorize=state==='available'&&canAuthorizeEmergencyResupply();
  button.disabled=!canAuthorize;
  const rounds=emergencyResupply.remainingRounds;
  const detail=['en-route','refit-in-progress'].includes(state) ? rounds+' '+(rounds===1?'ROUND':'ROUNDS') : '';
  if(detailNode.textContent!==detail)detailNode.textContent=detail;
  const aria='RESUPPLY '+label+(detail?' · '+detail:'');
  if(button.getAttribute('aria-label')!==aria)button.setAttribute('aria-label',aria);
}

function bindEmergencyResupply() {
  const button=$('resupplyAction');
  button.addEventListener('click',event=>{
    event.preventDefault();event.stopPropagation();
    if (authorizeEmergencyResupply()) {
      animateArmoredPress($('resupplyFace'), ['#187d42','#60ff9c','#125331']);
      focusCombatSurface();
    }
  });
  button.addEventListener('pointerdown',event=>event.stopPropagation());
}

function drawSupplyThruster(x,y,size,phase) {
  g.save();g.globalCompositeOperation='screen';
  const glow=g.createRadialGradient(x,y,1,x,y,size);
  glow.addColorStop(0,'#f4ffff');glow.addColorStop(.22,'#7beaffcc');glow.addColorStop(1,'#41b8ff00');
  g.fillStyle=glow;g.beginPath();g.ellipse(x,y+phase*2,size*.42,size,0,0,Math.PI*2);g.fill();
  g.restore();
}

function refitFlightPose(state,t,departing) {
  const site=state.podX;
  const approach=departing ? Math.max(0,(t-.25)/.75)**2 : (1-t)**3;
  const edge=state.transportDir>0 ? W+70 : -70;
  const x=site+(edge-site)*approach;
  const floor=Math.min(ground(x-19),ground(x),ground(x+19));
  const lift=departing ? Math.min(1,Math.max(0,(t-.15)/.55)) : 1-t**2;
  return {transportX:x,podY:floor-lift*Math.max(0,floor-82)};
}

function refitPlate(points, fill, edge='#193039') {
  g.beginPath();
  points.forEach(([x,y],i)=>i ? g.lineTo(x,y) : g.moveTo(x,y));
  g.closePath();
  g.fillStyle=fill;
  g.fill();
  g.strokeStyle=edge;
  g.lineWidth=.65;
  g.stroke();
}

function refitCraftScale(player) {
  return mechSpriteHeight * mechScale(player) * .46 / 31;
}

function drawRefitCraft(state,pose,gear,service,thrust,facing) {
  const scale=refitCraftScale(units[0]);
  const phase=windMotionReduced()?0:state.serviceTicks;
  g.save();
  g.translate(pose.transportX,pose.podY);
  g.scale(facing*scale,scale);
  if(thrust>.06) {
    g.save();
    g.globalAlpha=thrust;
    drawSupplyThruster(-15,-6,11,0);
    drawSupplyThruster(14,-6,10,0);
    if(!hasAtmosphericWind(biome)) {
      g.strokeStyle='#a1eaf2';
      g.lineWidth=.6;
      g.beginPath();g.moveTo(-15,-7);g.lineTo(-20,4);g.moveTo(14,-7);g.lineTo(18,4);g.stroke();
    }
    g.restore();
  }
  for(const x of [-18,15]) {
    g.strokeStyle='#738c90';g.lineWidth=2.4;
    g.beginPath();g.moveTo(x,-11);g.lineTo(x-2,-8+gear*6);g.lineTo(x+2,-7+gear*7);g.stroke();
    g.fillStyle='#2e4449';g.fillRect(x-3,-9+gear*7,10,2);
  }
  const steel=g.createLinearGradient(0,-30,0,-8);
  steel.addColorStop(0,'#b3c2bc');steel.addColorStop(.22,'#677f7b');
  steel.addColorStop(.5,'#435858');steel.addColorStop(1,'#15282d');
  refitPlate([[-29,-16],[-27,-24],[-19,-27],[6,-28],[17,-24],[28,-16],[31,-12],[20,-8],[-23,-8]],steel);
  refitPlate([[-25,-24],[-16,-30],[5,-31],[15,-27],[5,-23],[-20,-21]],'#718781','#a2b0a3');
  refitPlate([[3,-26],[11,-28],[20,-24],[25,-19],[13,-19],[8,-22]],'#183139','#8caaa8');
  refitPlate([[12,-26],[18,-23],[20,-21],[14,-21]],'#6ba6aa');
  refitPlate([[-27,-19],[-21,-21],[-8,-20],[-6,-13],[-11,-9],[-26,-10],[-31,-13]],steel,'#80968e');
  refitPlate([[3,-17],[10,-19],[24,-17],[30,-13],[23,-10],[8,-10]],steel,'#849991');
  for(let i=0;i<5;i++) {
    g.fillStyle='#263e40';g.fillRect(-24+i*2.4,-17,1.2,4.5);
    g.fillStyle='#9baea2';g.fillRect(-23+i*2.4,-17,1,.8);
  }
  g.fillStyle='#b79d5a';g.fillRect(-4,-19,5,1.7);
  g.fillStyle='#466262';g.fillRect(-3,-14,7,5);
  g.strokeStyle='#9bad9d';g.lineWidth=.7;g.strokeRect(-3,-14,7,5);
  g.fillStyle='#f1ad61';g.fillRect(-29,-14,3,1.6);
  g.fillStyle='#b8ffe2';g.fillRect(25,-14,3,1.6);
  g.fillStyle=service && Math.floor(phase/16)%2 ? '#fff3ae' : '#79dcb4';
  g.fillRect(-1,-27,3,1.7);
  if(service>.03) {
    const reach=service*(10+Math.sin(phase*.08)*2), elbow=24+reach*.45, tip=24+reach;
    g.beginPath();g.moveTo(19,-13);g.lineTo(elbow,-5);g.lineTo(tip,-12);
    g.strokeStyle='#17282a';g.lineWidth=4;g.stroke();
    g.strokeStyle='#a0af94';g.lineWidth=2;g.stroke();
    g.fillStyle='#e5bf65';g.fillRect(tip-1,-14,3,4);
    g.fillStyle='#aaffd0';g.fillRect(tip+2,-13,1.5,1.5);
    if (!windMotionReduced() && phase%23<5) drawSupplyThruster(tip+3,-12,5,0);
  }
  g.restore();
}

function drawSupply() {
  const state=emergencyResupply;
  if(!state) return;
  const inbound=state.state==='transport-inbound', landed=state.state==='refit-in-progress';
  const leaving=state.state==='refit-complete'&&state.transportTicks<145;
  if(!inbound&&!landed&&!leaving) return;
  const t=inbound?Math.min(1,state.transportTicks/90):leaving?(state.transportTicks-90)/55:1;
  const pose=refitFlightPose(state,t,leaving);
  const gear=inbound?clamp((t-.55)/.33,0,1):leaving?1-clamp((t-.25)/.35,0,1):1;
  const service=landed?clamp(state.serviceTicks/20,0,1):leaving?1-clamp(t/.2,0,1):0;
  const thrust=landed?0:inbound?1-t*.55:clamp(t*3,0,1);
  drawRefitCraft(state,pose,gear,service,thrust,-state.transportDir);
  if (!windMotionReduced() && hasAtmosphericWind(biome) &&
      (inbound&&t>.78 || leaving&&t<.5&&t>.15)) {
    const progress=inbound?(t-.78)/.22:(t-.15)/.35;
    g.save();
    for(let i=0;i<6;i++) {
      const x=state.podX+(i-2.5)*(5+progress*6)+wind*progress*25;
      g.globalAlpha=Math.sin(Math.PI*progress)*.19;
      g.fillStyle='#c3b297';
      g.beginPath();g.ellipse(x,ground(x)-2-progress*5,4+progress*5,1.6,0,0,Math.PI*2);g.fill();
    }
    g.restore();
  }
}
