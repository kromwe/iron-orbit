'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
// Compile once, then give each deployment fresh lexical state and mock DOM nodes.
// Keep script order from the game. No rendering, audio, network, saves or timers.
const scripts=Array.from(read('index.html').matchAll(/src="\.\/(js\/[\w-]+\.js)/g),m=>m[1])
 .filter(f=>!/^js\/(audio|command|controller|field-manual|asset-loading|register-sw|combat-computer|sound-effects|training-guidance|balance-lab)\.js$/.test(f))
 .map(read).join('\n;\n');
const libraries=['01','02'].map(i=>read('assets/campaign/sector-story-library-'+i+'.json'));
function context(){
 const nodes=new Map(),noop=()=>{};
 const element=()=>({
   focus:noop,replaceChildren:noop,add:noop,value:'0',hidden:true,style:{},dataset:{},
   classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
   getContext:()=>({}),addEventListener:noop,querySelectorAll:()=>[],append:noop,setAttribute:noop
 });
 const document={...element(),createElement:element,getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)}};
 return {
   console,document,window:{...element()},location:{search:''},URLSearchParams,
   Option:class{},Image:class{},libraries,requestAnimationFrame:noop,
   setTimeout:noop,clearTimeout:noop,performance:{now:()=>0},noop
 };
}
// Timers normally dispatch AI and presentation. The synchronous driver below
// dispatches turns after physics settles. Independent trials use one chassis. Campaign routes can deploy reserves.
const init=`
refreshCampaignObjectiveHUD=noop;updateCombatStatus=noop;updateEmergencyResupplyControl=noop;resetMechVisuals=noop;
showWindInstrument=noop;showWindWarning=noop;windMotionReduced=()=>true;
showMatch=()=>{inMatch=true};sync=noop;schedule=noop;resetCombatWeaponSelection=noop;
if(!route){resolveBattleSalvage=noop;beginReserveDeployment=()=>false;}
Object.assign(globalThis,{selectBattleSoundtrack:noop,requestEnvironmentMaterials:noop,playWindWarning:noop,playTacticalCue:noop,playWeaponSound:noop,beep:noop,emitSound:noop,playOrbitalSound:noop});
campaignGalaxy.sectors.push(...libraries.flatMap(s=>JSON.parse(s).sectors));
campaignLibraryLoaded=true;
Math.random=sectorRandom(seed);
groundArrivalSeed[0]=seed;
newCampaign();
campaign.environmentSeed=seed;
campaign.generationPolicy=campaignFortressRedistribution.version;
campaign.territorialRules=campaignTerritoryVersion;
campaign.artworkPlan=plan??planCampaignArtwork(seed,campaignGalaxy.sectors,phase3Forces,campaign.generationPolicy);
`;
const catalogue=`
return campaignGalaxy.sectors.flatMap((def,sector)=>{
 selectCampaignSector(def);
 return campaign.sector.missions.flatMap((m,i)=>{
   const kind=m.operation?.kind??'assault';
   const group=m.fortress?'fortress':['colony','hold','infrastructure'].includes(kind)?'protection':kind==='assault'?'normal':kind;

   const threat=campaignRemainingThreat(campaign.sector,[m]).label;
   return [{planet:m.planetId,id:m.id,sector,index:i+1,group,kind:m.fortress?'fortress':kind,threat}];
 });
});
`;
// Fixed benchmark policy. Search five elevations using the engine's ballistic
// predictor. Prefer exposed command, then armed structures, then roster order.
// The independent aim stream keeps accuracy noise separate from combat rolls.
const battle=`
const commander=route?.commander==='tactical'?(${require('./tactical-commander.cjs').toString()})(item):null;
const driver=route?(${require('./campaign-driver.cjs').toString()})(route,battleSeed,commander):null;
selectCampaignSector(campaignGalaxy.sectors[item.sector]);
round=item.index;
if(activeSectorMission().id!==item.id)throw Error('Campaign seed mismatch');
Math.random=sectorRandom(battleSeed);
if(commander)chassis=commander.choose(campaign.progression.owned.filter(t=>campaignChassisAvailable(campaign,t)));
$('chassis').value=String(chassis);
$('map').value=campaign.route[round-1];
// Optional counterfactual only. Mutations are local to this battle's scope.
if(candidate&&item.group==='fortress'){
 if(candidate.aimErrorScale){
   const baseAI=aiDifficulty;
   aiDifficulty=()=>{
     const profile=baseAI();
     return {...profile,error:profile.error*candidate.aimErrorScale};
   };
 }
 const baseBalance=fortressCommandBalance;
 fortressCommandBalance=plan=>{
   const base=baseBalance(plan);
   return {...base,accuracy:base.accuracy*candidate.accuracy,missiles:base.missiles+candidate.missiles,
     damage:base.damage*candidate.damage};
 };
}
if(driver)driver.deploy(chassis);
if(previous)campaign.roster={[chassis]:previous};
deploy(true,'campaign');
if(battleProfile!=='standard'||units[0].t!==chassis)throw Error('Unexpected deployment profile');
if(candidate&&item.group==='protection'){
 for(const unit of units.filter(unit=>unit.objectiveAsset==='protected')){
   unit.hp=unit.max=Math.round(unit.max*candidate.armour);
 }
 campaignObjective.rules.targetPriority*=candidate.priority;
}
let actions=0,lossAt=null,orbitalUses=0,equipmentUses=0;
const launches={gun:0,missile:0,installation:0};
const launchDefense=launchFortressAttack;
launchFortressAttack=()=>{
 const part=fortressAiming.part;
 launches[!part.donor?'installation':part===fortressCommandWeapons.gun?'gun':'missile']++;
 return launchDefense();
};
let damageTaken=0;
const hitPoints=applyMechHitPoints;
applyMechHitPoints=(unit,damage)=>{
 const before=unit.hp;
 const result=hitPoints(unit,damage);
 if(unit===units[0])damageTaken+=before-Math.max(0,unit.hp);
 return result;
};
const events=diagnostics&&missionState?(${require('./fortress-trace.cjs').toString()})(correction):undefined;
const startingHp=units[0].hp;
const initial=campaignObjective?.rules.survivors?campaignObjectiveProgress().survivors:null;
const initialWind=wind;
const aimRoll=sectorRandom(battleSeed^0x837ce);
function shoot(){
 const u=units[0], [min,max]=aimRange(u);
 if(commander?.service(u))equipmentUses++;
 if(equipment){
   const id=['systems','shield','armour'].find(id=>(!noShield||id!=='shield')&&equipmentUsable(u,id)&&(id!=='armour'||u.hp<=u.max*.8));
   if(id&&activateEquipment(u,id))equipmentUses++;
 }
 const state={unit:u,min,max,bodies:collisionBodies(),terrainTop:Math.min(...terrain)};
 const goals=state.bodies.filter(b=>b.structure?fortressHP(b.structure.id)>0&&!fortressPartProtected(b.structure):b.unit&&combatHostile(u,b.unit));
 if(!goals.length)return finish();
 const planShot=commander?.plan(u,goals,state.bodies);
 const target=planShot?.target??goals.find(b=>b.unit?.objectiveCommander||b.unit?.objectiveAsset==='convoy')??goals.find(b=>b.structure?.id==='command')??goals.find(b=>b.structure?.attack)??goals[0];
 if((!commander||planShot.orbital)&&launchOrbital(target.x)){orbitalUses++;actions++;return;}
 if(commander?.move(u,target))return;
 const slot=commander?planShot.slot:arsenal(u).map((w,i)=>i).filter(i=>weaponAvailable(u,i)).sort((a,b)=>gun(u,b)[1]-gun(u,a)[1])[0];
 if(slot===undefined)return finish();
 state.ballisticSlot=slot;
 const x=target.x,y=target.y-(target.height??72)*.5;
 let best;
 const candidates=[];
 for(const elevation of [24,40,55,68,78]){
   const angle=commander?clamp(x>u.x?elevation:180-elevation,min,max):x>u.x?elevation:180-elevation;
   let closest;
   let lo=minimumFiringPower,hi=maxFiringPower(u);
   for(let i=0;i<7;i++){
     const power=Math.round((lo+hi)/2),hit=predictAIContact(state,angle,power);
     const score=Math.hypot(hit.x-x,hit.y-y)+(commander?.penalty(hit,target)??0);
     if(!closest||score<closest.score)closest={score,angle,power};
     if(!best||score<best.score)best={score,angle,power};
     if((hit.x<x)===(x>u.x))lo=power;else hi=power;
   }
   candidates.push(closest);
 }
 if(commander&&error)best=commander.robustAim(state,target,candidates,error);
 u.power=clamp(best.power+Math.round((aimRoll()*2-1)*error),minimumFiringPower,maxFiringPower(u));
 u.angle=clamp(best.angle+Math.round((aimRoll()*2-1)*error),min,max);
 if(fireBlockReason(u,slot))throw Error(fireBlockReason(u,slot));
 if(commander){
   const name=gun(u,slot)[0],shots=commander.stats.shotsByWeapon;
   shots[name]=(shots[name]??0)+1;
 }
 actions++;fire(slot);
}
for(let tick=0;tick<(driver?40000:20000)&&!over&&combatRound<=limit;tick++){
 if(driver?.tick())continue;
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
const outcome=!over?'unresolved':driver&&reservesExhausted()?'defeat':missionState?missionOutcome():campaignObjective?campaignObjective.state.outcome:hp>0?'victory':'defeat';
if(commander)commander.stats.resupplied=Number(Boolean(emergencyResupply.recovered));
if(driver)route.summary=driver.settle(outcome);
else if(hp>0&&over)rememberCampaignChassis(units[0]);
return {record:hp>0&&over?campaign.roster[chassis]:null,row:{...item,...(commander?{decisions:commander.stats}:{}),events,launches,damageTaken,equipmentUses,orbitalUses,seed,battleSeed,chassis,error,startingHp,biome,gravity,initialWind,actions,rounds:Math.min(limit,combatRound),hp,initial,lossAt,
 survivors:initial?campaignObjectiveProgress().survivors:null,outcome:outcome??'unresolved',
 stop:over?'terminal':combatRound>limit?'round cap':'tick cap',notice }};
`;

// Compile once per worker. Each invocation creates fresh lexical game state.
// Run only trusted local repository scripts. No browser or host filesystem API.
function compile(body){
 const source = '"use strict";(function({document,window,location,URLSearchParams,Option,Image,libraries,requestAnimationFrame,setTimeout,clearTimeout,performance,noop,console},' +
   '{seed,item,plan,chassis,battleSeed,error,limit,previous,equipment,candidate,diagnostics,correction,noShield,route}){;\n' +
   scripts + '\n' + init + '\n' + body + '\n})';
 const sandbox = vm.createContext(vm.constants.DONT_CONTEXTIFY);
 sandbox.invoke = vm.runInContext(source,sandbox);
 const execute = new vm.Script('invoke(browser,options)');
 return options=>{
   sandbox.browser=context();
   sandbox.options=options;
   try{return execute.runInContext(sandbox,{timeout:40000});}
   finally{delete sandbox.browser;delete sandbox.options;}
 };
}
const worldFor = compile('const missions=(()=>{'+catalogue+'})();return {missions,plan:campaign.artworkPlan};');
const simulate = compile(battle);

const startCampaign=compile(`
createCampaignProgression(campaign);
if(!finishCampaignTutorial(campaign,'completed'))throw Error('Tutorial setup failed');
const sectors=campaignGalaxy.sectors.map((definition,index)=>{
 selectCampaignSector(definition);
 const sector=campaign.sector;
 return {index,id:sector.id,threat:campaignRemainingThreat(sector).label,
   available:sectorOperations(sector).available.map(m=>m.id)};
});
return {run:campaign,sectors};
`);

function summarize(rows) {
  const summary = [];
  for (const group of new Set(rows.map(row=>row.group))) {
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
    chassis:{type:'string',default:'0'}, equipment:{type:'boolean'}, carry:{type:'boolean'}, group:{type:'string'}, mission:{type:'string'}, json:{type:'boolean'}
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
  const chassis=number('chassis',0,5);
  const world = worldFor({seed});
  const plan = world.plan;
  const records=new Map();
  const missions = world.missions.filter(item =>
    (!values.group || item.group === values.group) && (!values.mission || item.id === values.mission));
  if (!missions.length) throw Error('No matching campaign missions');
  const rows = [];
  for (const item of missions) {
    for (let trial = 0; trial < trials; trial++) {
      const battleSeed = (seed + item.sector * 100 + item.index + trial * 100003) >>> 0;
      const key = [item.sector,item.planet,trial].join('/');
      const previous=values.carry?records.get(key):null;
      try {
        const {row,record} = simulate({seed,item,plan:structuredClone(plan),chassis,battleSeed,error,limit,previous,equipment:values.equipment});
        records.set(key,record);
        row.carried=Boolean(previous);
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

module.exports={worldFor,simulate,summarize,startCampaign};
if (require.main === module) main();
