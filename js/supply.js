'use strict';

let supplyAsset, supplyArt;
function loadSupplyArt() {
  supplyAsset = loadImage('./assets/images/supply-aircraft.png');
  supplyArt = supplyAsset.image;
}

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
    travelRounds:0,remainingRounds:0,transportTicks:0,serviceTicks:0,
    transportX:0,transportStartX:0,transportTargetX:0,transportDir:1,podX:0,podY:0,recovered:null};
}

function isEmergencyResupplyBattle() {
  return (typeof isFortressBattle === 'function' && isFortressBattle()) ||
    missionState?.type === 'boss' || missionDefinition()?.boss === true ||
    campaign?.bossEncounter === true || units.some(unit => unit?.boss === true);
}

function emergencyResupplyEligible() {
  const player = units[0];
  return isEmergencyResupplyBattle() && player?.hp > 0 && player.max > 0 && player.hp / player.max <= .60;
}

function updateEmergencyResupplyAvailability() {
  if (!emergencyResupply) emergencyResupply = makeEmergencyResupply();
  if (emergencyResupply.authorized || emergencyResupply.consumed) return emergencyResupply.state;
  emergencyResupply.state = emergencyResupplyEligible() ? 'available' : 'unavailable';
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
    !windWarning && !over && !orbitalAim && units[turn]?.hp > 0 && !units[turn]?.ai;
}

function authorizeEmergencyResupply() {
  if (!canAuthorizeEmergencyResupply()) return false;
  const travelRounds = Math.floor(rnd(1,3));
  emergencyResupply = {...emergencyResupply,state:'en-route',authorized:true,travelRounds,
    remainingRounds:travelRounds,transportTicks:0,serviceTicks:0,cancelled:false,recovered:null};
  updateEmergencyResupplyControl();
  beep(520,.18);
  return true;
}

function cancelEmergencyResupply() {
  if (!emergencyResupply || emergencyResupply.state !== 'en-route' || paused || busy || over) return false;
  emergencyResupply = {...emergencyResupply,state:'unavailable',consumed:true,cancelled:true,remainingRounds:0};
  updateEmergencyResupplyControl();
  beep(330,.12);
  return true;
}

function advanceEmergencyResupplyRound() {
  if (!emergencyResupply || over) return false;
  if (emergencyResupply.state === 'en-route') {
    emergencyResupply.remainingRounds = Math.max(0,emergencyResupply.remainingRounds - 1);
    if (emergencyResupply.remainingRounds === 0) {
      const player=units[0], dir=player.x < W/2 ? 1 : -1;
      const podX=clamp(player.x + dir*68,52,W-52);
      emergencyResupply={...emergencyResupply,state:'transport-inbound',transportTicks:0,
        transportStartX:dir>0?W+110:-110,transportX:dir>0?W+110:-110,
        transportDir:dir,transportTargetX:podX+dir*108,podX,podY:-30};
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
    const eased=1-(1-t)**2;
    emergencyResupply.transportTicks=ticks;
    emergencyResupply.transportX=emergencyResupply.transportStartX+
      (emergencyResupply.transportTargetX-emergencyResupply.transportStartX)*eased;
    emergencyResupply.podY=-32+(ground(emergencyResupply.podX)-22+32)*Math.min(1,t**1.65);
    if (ticks>=duration) {
      emergencyResupply={...emergencyResupply,state:'refit-in-progress',remainingRounds:1,
        serviceTicks:0,podY:ground(emergencyResupply.podX)-22};
      const x=emergencyResupply.podX;
      for(let i=0;i<5;i++)effects.push({x:x+(i-2)*13,y:ground(x),w:3,r:10+i,age:0,life:22+i*2});
      beep(730,.24);
    }
    updateEmergencyResupplyControl();
  } else if (emergencyResupply.state === 'refit-in-progress') {
    emergencyResupply.serviceTicks++;
  } else if (emergencyResupply.state === 'refit-complete' && emergencyResupply.transportTicks < 145) {
    emergencyResupply.transportTicks++;
  }
}

function deliverEmergencyResupply() {
  if (!emergencyResupply || emergencyResupply.state !== 'refit-in-progress' || emergencyResupply.consumed) return false;
  const player=units[0];
  if (!player || player.hp<=0 || over) return cancelEmergencyResupplyForBattleEnd();
  const percent=Math.floor(rnd(supplyTuning.minRepairPercent,supplyTuning.maxRepairPercent+1));
  const armour=Math.min(player.max-player.hp,Math.round(player.max*percent/100));
  player.hp+=armour;
  const ammunition=[];
  arsenal(player).forEach((weapon,index)=>{
    if(!index)return;
    const rounds=Math.max(0,Math.min(weapon[3]-player.ammo[index],Math.floor(rnd(1,weapon[3]+1))));
    player.ammo[index]+=rounds;
    if(rounds)ammunition.push({weapon:weapon[0],rounds});
  });
  const systems=repairElectronicSystems(player);
  emergencyResupply={...emergencyResupply,state:'refit-complete',consumed:true,remainingRounds:0,
    transportTicks:90,recovered:{armour,ammunition,systems}};
  const detail=[armour ? '+'+armour+' ARMOUR' : 'ARMOUR AT CAPACITY',
    ...ammunition.map(item=>'+'+item.rounds+' '+item.weapon),
    ...systems.map(name=>name+' ONLINE')].join(' · ');
  queueTacticalInfo('REFIT COMPLETE',detail,'#91e9a1','▣',true,player,'info');
  beep(660,.35);
  updateEmergencyResupplyControl();
  sync();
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
    updateEmergencyResupplyAvailability();
    return emergencyResupply;
  }
  if (!validEmergencyResupply(saved)) return makeEmergencyResupply();
  return {...saved,recovered:saved.recovered?{
    armour:saved.recovered.armour,
    ammunition:saved.recovered.ammunition.map(item=>({weapon:item.weapon,rounds:item.rounds})),
    systems:[...saved.recovered.systems]
  }:null};
}

function updateEmergencyResupplyControl() {
  if (typeof document==='undefined' || typeof $!=='function') return;
  const button=$('resupplyAction'),stateNode=$('resupplyState'),detailNode=$('resupplyDetail'),actionNode=$('resupplyActionLabel');
  if (!button || !stateNode || !detailNode || !actionNode) return;
  const state=updateEmergencyResupplyAvailability();
  const label={unavailable:'RESUPPLY UNAVAILABLE',available:'RESUPPLY AVAILABLE','en-route':'RESUPPLY EN ROUTE',
    'transport-inbound':'TRANSPORT INBOUND','refit-in-progress':'REFIT IN PROGRESS','refit-complete':'REFIT COMPLETE'}[state];
  if(stateNode.textContent!==label)stateNode.textContent=label;
  if(button.dataset.state!==state)button.dataset.state=state;
  const canCancel=state==='en-route'&&!paused&&!busy&&!over;
  const canAuthorize=state==='available'&&canAuthorizeEmergencyResupply();
  button.disabled=!(canCancel||canAuthorize);
  const action=canCancel?'CANCEL REQUEST':canAuthorize?'AUTHORIZE':'LOGISTICS LINK';
  if(actionNode.textContent!==action)actionNode.textContent=action;
  let detail='';
  if(state==='unavailable') detail=emergencyResupply.cancelled?'REQUEST CANCELLED · ONE REQUEST PER BATTLE':
    isEmergencyResupplyBattle()?'ARMOUR THRESHOLD · 60%':'FORTRESS / BOSS OPERATIONS ONLY';
  else if(state==='available') detail='ARMOUR ≤60% · ONE AUTHORIZED REQUEST';
  else if(state==='en-route') detail='ARRIVAL IN '+emergencyResupply.remainingRounds+' '+(emergencyResupply.remainingRounds===1?'ROUND':'ROUNDS');
  else if(state==='transport-inbound') detail='SUPPLY POD DESCENDING';
  else if(state==='refit-in-progress') detail='REFIT COMPLETES IN '+emergencyResupply.remainingRounds+' '+(emergencyResupply.remainingRounds===1?'ROUND':'ROUNDS');
  else if(state==='refit-complete') {
    const recovered=emergencyResupply.recovered||{armour:0,ammunition:[],systems:[]};
    detail=(recovered.armour?'+'+recovered.armour+' ARMOUR':'ARMOUR AT CAPACITY')+
      (recovered.ammunition.length?' · '+recovered.ammunition.map(item=>'+'+item.rounds+' '+item.weapon).join(', '):'')+
      (recovered.systems.length?' · '+recovered.systems.join(', ')+' ONLINE':'');
  }
  if(detailNode.textContent!==detail)detailNode.textContent=detail;
  const aria=label+(detail?' · '+detail:'');
  if(button.getAttribute('aria-label')!==aria)button.setAttribute('aria-label',aria);
}

function bindEmergencyResupply() {
  const button=$('resupplyAction');
  button.addEventListener('click',event=>{
    event.preventDefault();event.stopPropagation();
    if(emergencyResupply?.state==='en-route')cancelEmergencyResupply();
    else authorizeEmergencyResupply();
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

function drawResupplyPod(state) {
  const {podX:x,podY:y,serviceTicks=0,transportTicks=0}=state;
  const landed=state.state!=='transport-inbound'||state.transportTicks>=48;
  const motion=windMotionReduced()?0:serviceTicks;
  g.save();g.translate(x,y);
  if(!landed) {
    drawSupplyThruster(-18,19,10,Math.sin(transportTicks*.32));
    drawSupplyThruster(18,19,10,Math.sin(transportTicks*.32+1));
  }
  // Armored field pod: chamfered shell, structural rails, hazard banding and powered legs.
  g.fillStyle='#111d25';g.strokeStyle='#b1cbd2';g.lineWidth=1.5;
  g.beginPath();g.moveTo(-31,-13);g.lineTo(-23,-22);g.lineTo(22,-22);g.lineTo(31,-13);g.lineTo(28,15);g.lineTo(18,21);g.lineTo(-22,21);g.lineTo(-30,14);g.closePath();g.fill();g.stroke();
  const panel=g.createLinearGradient(0,-20,0,18);panel.addColorStop(0,'#708892');panel.addColorStop(.32,'#314852');panel.addColorStop(1,'#172832');
  g.fillStyle=panel;g.beginPath();g.moveTo(-24,-12);g.lineTo(-18,-18);g.lineTo(18,-18);g.lineTo(25,-12);g.lineTo(22,11);g.lineTo(17,15);g.lineTo(-17,15);g.lineTo(-23,10);g.closePath();g.fill();
  g.fillStyle='#e2b65e';g.beginPath();g.moveTo(-19,-18);g.lineTo(-12,-18);g.lineTo(-24,8);g.lineTo(-24,-3);g.closePath();g.fill();
  g.beginPath();g.moveTo(19,-18);g.lineTo(12,-18);g.lineTo(24,8);g.lineTo(24,-3);g.closePath();g.fill();
  g.strokeStyle='#a5c2cb';g.lineWidth=1;g.beginPath();g.moveTo(-18,-6);g.lineTo(18,-6);g.moveTo(-17,9);g.lineTo(17,9);g.stroke();
  g.fillStyle='#09151e';g.fillRect(-11,-3,22,10);g.strokeStyle='#81dbe7';g.strokeRect(-11,-3,22,10);
  g.fillStyle='#bdeeff';g.font='bold 5px monospace';g.textAlign='center';g.fillText('ER-81 / FIELD REFIT',0,1);
  for(let i=0;i<4;i++) {
    const light=i<3?['#9affc7','#86edff','#ffc66e'][i]:'#ff6f64';
    g.fillStyle=state.state==='refit-in-progress'&&Math.floor(motion/8)%4===i?light:'#37525a';
    g.fillRect(-16+i*9,5,4,2);
  }
  const sway=windMotionReduced()?0:Math.sin(serviceTicks*.09)*2;
  for(const side of [-1,1]) {
    const rootX=side*26, rootY=-3;
    g.strokeStyle='#d8e8ed';g.lineWidth=3;g.beginPath();g.moveTo(rootX,rootY);g.lineTo(side*35,rootY+5+sway);g.lineTo(side*38,rootY+13+sway);g.stroke();
    g.strokeStyle='#6c9ca9';g.lineWidth=1;g.beginPath();g.moveTo(side*35,rootY+5+sway);g.lineTo(side*39,rootY+5+sway);g.stroke();
    g.fillStyle='#d2ab58';g.fillRect(side*35-2,rootY+13+sway,7,3);
    g.fillStyle='#14242c';g.fillRect(side*18,18,4,8);g.fillRect(side*25,18,4,8);
    g.fillStyle='#bdccd0';g.fillRect(side*17,24,7,2);g.fillRect(side*24,24,7,2);
  }
  if(state.state==='refit-in-progress') {
    g.strokeStyle='#77e9ff88';g.lineWidth=1;g.beginPath();g.moveTo(-39,14);g.lineTo(-31,10);g.lineTo(-39,6);g.stroke();
    g.beginPath();g.moveTo(39,14);g.lineTo(31,10);g.lineTo(39,6);g.stroke();
    if(!windMotionReduced()&&Math.floor(serviceTicks/18)%2===0){g.strokeStyle='#81f2ff';g.beginPath();g.arc(0,-1,37,Math.PI,Math.PI*2);g.stroke();}
  }
  g.restore();
}

function drawSupply() {
  const state=emergencyResupply;
  if(!state)return;
  g.save();
  if(state.state==='transport-inbound') {
    const ticks=state.transportTicks;
    if(ticks<82&&supplyArt?.complete&&supplyArt.naturalWidth) {
      g.save();g.translate(state.transportX,118);g.scale(-state.transportDir,1);
      g.drawImage(supplyArt,-82,-27,164,54);g.restore();
      const wake=windMotionReduced()?0:Math.sin(ticks*.35);
      drawSupplyThruster(state.transportX-state.transportDir*72,128,16,wake);
      drawSupplyThruster(state.transportX-state.transportDir*72,108,9,wake);
    }
    drawResupplyPod(state);
    if(!windMotionReduced()&&hasAtmosphericWind(biome)&&ticks>45&&ticks<90) {
      for(let i=0;i<7;i++) {
        const spread=(ticks-45)*.75,px=state.podX+(i-3)*spread*.18+wind*ticks*2;
        g.globalAlpha=Math.max(0,1-(ticks-45)/50)*.24;g.fillStyle='#d4c5ab';
        g.fillRect(px,ground(state.podX)-3-i%2*3,3,2);
      }
    }
  } else if(state.state==='refit-in-progress') drawResupplyPod(state);
  else if(state.state==='refit-complete'&&state.transportTicks<145) {
    drawResupplyPod({...state,state:'refit-in-progress'});
    if(supplyArt?.complete&&supplyArt.naturalWidth) {
      const t=Math.min(1,(state.transportTicks-90)/55),x=state.podX+state.transportDir*(state.transportTicks-90)*3.2;
      g.save();g.globalAlpha=Math.max(0,1-t);g.translate(x,Math.max(65,state.podY-t*190));g.scale(-state.transportDir,1);
      g.drawImage(supplyArt,-82,-27,164,54);g.restore();
    }
  }
  g.restore();
}
