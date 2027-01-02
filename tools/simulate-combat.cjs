'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
// Compile once, then isolate every deployment in a fresh browser-like global scope.
// Keep script order from the game. No rendering, audio, network, saves or timers.
const scripts=Array.from(read('index.html').matchAll(/src="\.\/(js\/[\w-]+\.js)/g),m=>m[1])
 .filter(f=>!/^js\/(audio|command|controller|field-manual|asset-loading|register-sw|combat-computer|sound-effects|training-guidance|balance-lab)\.js$/.test(f))
 .map(file=>new vm.Script(read(file),{filename:file}));
const libraries=['01','02'].map(i=>read('assets/campaign/sector-story-library-'+i+'.json'));
function context(){
 const nodes=new Map(),noop=()=>{};
 const element=()=>({
   replaceChildren:noop,add:noop,value:'0',hidden:true,style:{},dataset:{},
   classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
   getContext:()=>({}),addEventListener:noop,querySelectorAll:()=>[],append:noop,setAttribute:noop
 });
 const document={...element(),createElement:element,getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)}};
 const ctx=vm.createContext({
   console,document,window:{...element()},location:{search:''},URLSearchParams,
   Option:class{},Image:class{},libraries,requestAnimationFrame:noop,
   setTimeout:noop,clearTimeout:noop,performance:{now:()=>0},noop
 });
 for(const script of scripts)script.runInContext(ctx);
 return ctx;
}
// Timers normally dispatch AI and presentation. The synchronous driver below
// dispatches turns after physics settles. Each trial has only one chassis.
const init=new vm.Script(`
refreshCampaignObjectiveHUD=noop;updateCombatStatus=noop;updateEmergencyResupplyControl=noop;resetMechVisuals=noop;
showWindInstrument=noop;showWindWarning=noop;windMotionReduced=()=>true;
showMatch=()=>{inMatch=true};sync=noop;schedule=noop;resetCombatWeaponSelection=noop;resolveBattleSalvage=noop;beginReserveDeployment=()=>false;
Object.assign(globalThis,{selectBattleSoundtrack:noop,requestEnvironmentMaterials:noop,playWindWarning:noop,playTacticalCue:noop,playWeaponSound:noop,beep:noop,emitSound:noop,playOrbitalSound:noop});
campaignGalaxy.sectors.push(...libraries.flatMap(s=>JSON.parse(s).sectors));
campaignLibraryLoaded=true;
Math.random=sectorRandom(seed);
newCampaign();
campaign.environmentSeed=seed;
campaign.generationPolicy=campaignFortressRedistribution.version;
campaign.territorialRules=campaignTerritoryVersion;
campaign.artworkPlan=plan??planCampaignArtwork(seed,campaignGalaxy.sectors,phase3Forces,campaign.generationPolicy);
`);
const catalogue=new vm.Script(`
campaignGalaxy.sectors.flatMap((def,sector)=>{
 selectCampaignSector(def);
 return campaign.sector.missions.flatMap((m,i)=>{
   const kind=m.operation?.kind??'assault';
   const group=m.fortress?'fortress':['colony','hold','infrastructure'].includes(kind)?'protection':kind==='assault'?'normal':null;
   if(!group)return [];
   const threat=campaignRemainingThreat(campaign.sector,[m]).label;
   return [{id:m.id,sector,index:i+1,group,kind:m.fortress?'fortress':kind,threat}];
 });
});
`);
// Fixed benchmark policy. Search five elevations using the engine's ballistic
// predictor. Prefer exposed command, then armed structures, then roster order.
// The independent aim stream keeps accuracy noise separate from combat rolls.
const battle=new vm.Script(`
selectCampaignSector(campaignGalaxy.sectors[item.sector]);
round=item.index;
if(activeSectorMission().id!==item.id)throw Error('Campaign seed mismatch');
Math.random=sectorRandom(battleSeed);
$('chassis').value=String(chassis);
$('map').value=campaign.route[round-1];
deploy(true,'campaign');
if(battleProfile!=='standard'||units[0].t!==0)throw Error('Unexpected deployment profile');
let actions=0,lossAt=null;
const startingHp=units[0].hp;
const initial=campaignObjective?.rules.survivors?campaignObjectiveProgress().survivors:null;
const initialWind=wind;
const aimRoll=sectorRandom(battleSeed^0x837ce);
function shoot(){
 const u=units[0], [min,max]=aimRange(u);
 const state={unit:u,min,max,bodies:collisionBodies(),terrainTop:Math.min(...terrain)};
 const goals=state.bodies.filter(b=>b.structure?fortressHP(b.structure.id)>0&&!fortressPartProtected(b.structure):b.unit&&combatHostile(u,b.unit));
 if(!goals.length)return finish();
 const target=goals.find(b=>b.structure?.id==='command')??goals.find(b=>b.structure?.attack)??goals[0];
 if(launchOrbital(target.x)){actions++;return;}
 const slot=arsenal(u).map((w,i)=>i).filter(i=>weaponAvailable(u,i)).sort((a,b)=>gun(u,b)[1]-gun(u,a)[1])[0];
 if(slot===undefined)return finish();
 state.ballisticSlot=slot;
 const x=target.x,y=target.y-(target.height??72)*.5;
 let best;
 for(const elevation of [24,40,55,68,78]){
   const angle=x>u.x?elevation:180-elevation;
   let lo=minimumFiringPower,hi=maxFiringPower(u);
   for(let i=0;i<7;i++){
     const power=Math.round((lo+hi)/2),hit=predictAIContact(state,angle,power);
     const score=Math.hypot(hit.x-x,hit.y-y);
     if(!best||score<best.score)best={score,angle,power};
     if((hit.x<x)===(x>u.x))lo=power;else hi=power;
   }
 }
 u.power=clamp(best.power+Math.round((aimRoll()*2-1)*error),minimumFiringPower,maxFiringPower(u));
 u.angle=clamp(best.angle+Math.round((aimRoll()*2-1)*error),min,max);
 if(fireBlockReason(u,slot))throw Error(fireBlockReason(u,slot));
 actions++;fire(slot);
}
for(let tick=0;tick<20000&&!over&&combatRound<=limit;tick++){
 tickGroundVehicles();tickAircraftWrecks();tickAircraftEvasion(shots.length>0);tickAtmosphere();tickHazardPresentation();tickEnvironmentWeather();tickJackalWrecks();
 tickCombatAction();tickCampaignReinforcements();tickCampaignObjectiveStatus();tickDamageLabels();
 if(initial&&lossAt===null&&campaignObjectiveProgress().survivors<initial)lossAt=actions;
 if(over||combatRound>limit||reinforcementArrivalPending()||windWarning||hazardPresentationTicks)continue;
 if(activeRotatingAirTurn()&&!aircraftAction){if(!beginAircraftTurn(Math.random,true)){busy=false;finish(false,{airAction:false});}}
 else if(!busy){
   if(turn===0)shoot();else if(rotatingTurns||!beginAircraftTurn())takeAITurn(units[turn]);
 }
}
const hp=units[0].hp;
const outcome=!over?'unresolved':missionState?missionOutcome():campaignObjective?campaignObjective.state.outcome:hp>0?'victory':'defeat';
({ ...item,seed,battleSeed,chassis,error,startingHp,biome,gravity,initialWind,actions,rounds:Math.min(limit,combatRound),hp,initial,lossAt,
 survivors:initial?campaignObjectiveProgress().survivors:null,outcome:outcome??'unresolved',
 stop:over?'terminal':combatRound>limit?'round cap':'tick cap',notice });
`);
function setup(seed,plan){
 const ctx=context();
 ctx.seed=seed;
 ctx.plan=plan;
 init.runInContext(ctx);
 return ctx;
}

function summarize(rows) {
  const summary = [];
  for (const group of ['normal', 'protection', 'fortress']) {
    const cases = rows.filter(row => row.group === group);
    for (const tier of ['LOW', 'MODERATE', 'HIGH', 'SEVERE', 'EXTREME', 'ALL']) {
      const sample = cases.filter(row => tier === 'ALL' || row.threat === tier);
      if (!sample.length) continue;
      const wins = sample.filter(row => row.outcome === 'victory');
      const losses = sample.filter(row => row.outcome === 'defeat');
      const durations = wins.map(row => row.rounds).sort((a,b) => a-b);
      const n = wins.length;
      summary.push({
        group, tier, trials:sample.length, wins:n, losses:losses.length,
        unresolved:sample.length - n - losses.length,
        lostAlive:losses.filter(row => row.hp > 0).length,
        medianWinRound:n ? (durations[Math.floor(n/2)] + durations[Math.floor((n-1)/2)])/2 : null
      });
    }
  }
  return summary;
}

function main() {
  const {values} = require('node:util').parseArgs({options:{
    seed:{type:'string',default:'42'}, trials:{type:'string',default:'1'},
    error:{type:'string',default:'2'}, rounds:{type:'string',default:'30'},
    group:{type:'string'}, mission:{type:'string'}, json:{type:'boolean'}
  }});
  function number(key, min, max) {
    const value = Number(values[key]);
    if (!Number.isInteger(value) || value < min || value > max) {
      throw Error('Invalid --' + key + ' (expected integer ' + min + ' to ' + max + ')');
    }
    return value;
  }
  const seed = number('seed',0,0xffffffff);
  const trials = number('trials',1,1000);
  const limit = number('rounds',1,100);
  const error = number('error',0,20);
  const world = setup(seed);
  const plan = vm.runInContext("campaign.artworkPlan",world);
  const missions = catalogue.runInContext(world).filter(item =>
    (!values.group || item.group === values.group) && (!values.mission || item.id === values.mission));
  if (!missions.length) throw Error('No matching campaign missions');
  const rows = [];
  for (const item of missions) {
    for (let trial = 0; trial < trials; trial++) {
      const battleSeed = (seed + item.sector * 100 + item.index + trial * 100003) >>> 0;
      const ctx = Object.assign(setup(seed,structuredClone(plan)), {item, chassis:0, battleSeed, error, limit});
      try {
        const row = battle.runInContext(ctx,{timeout:40000});
        if (!['victory','defeat','unresolved'].includes(row.outcome)) throw Error(row.outcome);
        rows.push(row);
      } catch (cause) {
        throw new Error(item.id + ' battle seed ' + battleSeed, {cause});
      }
    }
  }
  const summary = summarize(rows);
  if (values.json) console.log(JSON.stringify({seed,trials,limit,error,summary,rows},null,2));
  else console.table(summary);
}

if (require.main === module) main();
