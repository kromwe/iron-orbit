'use strict';

function campaignFortressChapter(length=8) {
  // Use the existing Siege chapter when the route reaches it. Keep the final ace encounter.
  return Math.min(10,length-1);
}

let campaign=null;const pick=a=>a[Math.floor(Math.random()*a.length)];
function newCampaign(){$('diff').value=normalDifficulty;campaign={lostChassis:[],combatProfile:menuCombatProfile(),startingDifficulty:normalDifficulty,openingBalance:true,length:8+Math.floor(Math.random()*5),ally:pick(['Commander Vale','Captain Imani','Major Sato']),enemy:pick(['Ash Directorate','Helix Dominion','Obsidian Compact']),rival:pick(['Wraith','Cinder','Rook']),route:[],environments:[],environmentSeed:Math.floor(Math.random()*4294967296),choices:[],opening:pick(['A distress signal interrupts your patrol.','A convoy vanishes beyond the frontier.','An allied station broadcasts a coded warning.'])};}
function campaignMissionWorld(index) {
  const existing = campaign.route[index - 1];
  if (existing) return existing;
  if(index===campaignFortressChapter(campaign.length)){
    campaign.route[index-1]='Desert';
    return campaign.route[index-1];
  }
  const past = campaign.route.slice(0, index - 1);
  const family=name=>environmentDefinitions[name]?.visualFamily??name;
  const eligible=arcadeBiomes.filter(name=>family(name)!==family(past.at(-1)));
  const visited=new Set(past.map(family));
  const unvisited=eligible.filter(name=>!visited.has(family(name)));
  const world = pick(unvisited.length ? unvisited : eligible);
  campaign.route[index - 1] = world;
  return world;
}

function chooseCampaignEnvironment(world, purpose, previous, roll, compatible, previousComposition, skyOf, previousSky) {
  const fallback = environmentDefinitions[world];
  const candidates = [
    ...(campaignArtByBiome.get(world) ?? []).filter(entry=>compatible||!entry.allocationOnly),
    {id:fallback.id, visualFamily:fallback.visualFamily ?? fallback.id, purpose:[], weight:1}
  ].filter(art=>compatible?compatible.includes(art.id):!art.portrait);
  const unused = candidates.filter(art => !previous.has(art.visualFamily));
  const fresh = unused.length ? unused : candidates;
  const varied=previousComposition?fresh.filter(art=>art.composition!==previousComposition):fresh;
  const eligible=varied.length?varied:fresh;
  const weight = art => art.weight * (art.purpose.some(tag => purpose.includes(tag)) ? 2 : 1) *
    (previousSky&&skyOf&&previousSky!==skyOf(art.id)?1.35:1);
  let draw = roll * eligible.reduce((total, art) => total + weight(art), 0);
  for (const art of eligible) {
    draw -= weight(art);
    if (draw < 0) return art.id;
  }
  return eligible.at(-1).id;
}

function assignCampaignEnvironment(world, chapter) {
  if (!campaign || (campaign.sector ? campaign.sector.missions[chapter-1]?.fortress :
      chapter === campaignFortressChapter(campaign.length))) return;
  if (!Array.isArray(campaign.environments)) campaign.environments = [];
  if (campaign.environments[chapter - 1] != null) return campaign.environments[chapter - 1];

  const purpose = campaign.choices[chapter - 2] === 'strike'
    ? ['industrial','mining','supply-lines','fuel-production','military-logistics']
    : ['civilian','logistics','resource-liberation','communications'];
  const previous = new Set(campaign.route.slice(0, chapter - 1).map((name, i) => {
    if (!environmentDefinitions[name]) return null;
    const art = environmentArtwork(name, campaign.environments[i]);
    return art.visualFamily ?? art.id;
  }));
  // An independent chapter draw keeps artwork out of the combat random stream.
  const value = Math.imul((campaign.environmentSeed ?? 0) ^ chapter, 0x45d9f3b);
  const roll = ((value ^ (value >>> 16)) >>> 0) / 4294967296;
  return campaign.environments[chapter - 1] = chooseCampaignEnvironment(world, purpose, previous, roll);
}

function selectCampaignSector(definition) {
  const previous=campaign.sector;
  if(previous?.id===definition.id)return;
  campaign.sectorArchive??=[];
  const saved=campaign.sectorArchive.find(sector=>sector.id===definition.id);
  campaign.sectorArchive=campaign.sectorArchive.filter(sector=>sector.id!==definition.id);
  if(previous)campaign.sectorArchive.push(previous);
  campaign.sector=saved??generateSector(campaign.environmentSeed,definition,phase3Forces,Boolean(campaign.territorialRules),campaign.artworkPlan);
  campaign.length=campaign.sector.missions.length;
  const planets=new Map(campaign.sector.planets.map(planet=>[planet.id,planet]));
  campaign.route=campaign.sector.missions.map(mission=>planets.get(mission.planetId).biome);
  campaign.environments=campaign.sector.missions.map(mission=>mission.artwork);
  strategySystem=undefined;
  strategyPlanet=undefined;
}

const campaignRefitNotice='Full refits follow planetary liberation. Destroyed chassis require strategic recommissioning.';

function campaignChassisAvailable(run,t){
  return (!run?.progression||run.progression.owned.includes(t))&&!run?.lostChassis?.includes(t);
}

function campaignRosterExhausted(run){
  return Boolean(run&&!(run.progression?.tutorial==='briefing')&&
    (run.progression?.owned??types.map((_,t)=>t)).every(t=>run.lostChassis?.includes(t)));
}

function discardDestroyedCampaignChassis(run) {
  for(const id of run.lostChassis??[]){
    if(run.roster)delete run.roster[id];
    if(run.capacityRewards)delete run.capacityRewards[id];
    if(run.combatStores)delete run.combatStores[id];
  }
}

function validOperationalRoster(run){
  const ids=run.lostChassis;
  return Array.isArray(ids)&&new Set(ids).size===ids.length&&ids.every(t=>Number.isInteger(t)&&types[t])&&validCampaignRoster(run);
}

function validPlanetaryOperations(run){
  if(run.operationPlanet===undefined&&run.operations===undefined&&run.refittedPlanets===undefined)return true;
  const sectors=[run.sector,...(run.sectorArchive??[])];
  const worlds=new Set(sectors.flatMap(sector=>sector.planets.map(planet=>planet.id)));
  const operations=run.operations??{};
  const stores=run.combatStores??{};
  if(typeof stores!=='object'||Array.isArray(stores))return false;
  if(!Object.entries(stores).every(([id,store])=>String(+id)===id&&types[+id]&&store&&
    Array.isArray(store.ammo)&&store.ammo.length===arsenal({t:+id}).length&&
    store.ammo.every((count,slot)=>Number.isInteger(count)&&count>=0&&count<=(slot?
      arsenal({t:+id})[slot][3]+3:999))&&validStoredCampaignShield(store.shield)))return false;
  if(!operations||typeof operations!=='object'||Array.isArray(operations)||
    (run.operationPlanet!==undefined&&!worlds.has(run.operationPlanet))||
    (run.operationEquipment!==undefined&&!validEquipmentInventory(run.operationEquipment)))return false;
  const refitted=run.refittedPlanets??[];
  if(!Array.isArray(refitted)||new Set(refitted).size!==refitted.length||
    refitted.some(id=>!sectors.some(sector=>{
      const missions=sector.missions.filter(mission=>mission.planetId===id);
      return missions.some(mission=>sector.completed.includes(mission.id))&&missions.every(mission=>(sector.resolved??sector.completed).includes(mission.id));
    })))return false;
  return Object.entries(operations).every(([id,record])=>worlds.has(id)&&record&&
    validOperationalRoster({...record,combatProfile:run.combatProfile}))&&
    Object.entries(run.capacityRewards??{}).every(([id,ammoUpgrades])=>String(+id)===id&&
      types[+id]&&validAmmoUpgrades({t:+id,ammoUpgrades}));
}

function validCampaignRoster(run){
  if(run.activeChassis!==undefined&&(!Number.isInteger(run.activeChassis)||!types[run.activeChassis]))return false;
  if(run.roster===undefined)return true;
  if(!run.roster||Array.isArray(run.roster)||typeof run.roster!=='object')return false;
  return Object.entries(run.roster).every(([id,record])=>{
    const type=Number(id);
    if(String(type)!==id||!types[type]||!record||!Number.isFinite(record.hp)||record.hp<=0||
      record.hp>chassisMaxHealth(type,checkpointCombatProfile(run.combatProfile))||
      !Number.isFinite(record.credits)||record.credits<0||!Number.isFinite(record.angle)||record.angle<0||record.angle>180||
      !Number.isFinite(record.power)||record.power<0||record.power>100)return false;
    const unit={t:type,ammoUpgrades:record.ammoUpgrades};
    if(!Array.isArray(record.ammo)||record.ammo.length!==arsenal(unit).length||
      !validAmmoUpgrades(unit))return false;
    return record.ammo.every((ammo,slot)=>Number.isInteger(ammo)&&ammo>=0&&
      ammo<=(slot===0?999:effectiveAmmoCapacity(unit,slot)))&&validEquipmentInventory(record.equipment)&&
      (record.failedSystems===undefined||(Array.isArray(record.failedSystems)&&record.failedSystems.length<=electronicSystems.length+mountSystems.length&&
        new Set(record.failedSystems).size===record.failedSystems.length&&
        record.failedSystems.every(id=>[...electronicSystems,...mountSystems].includes(id))))&&
      (record.systemBands===undefined||(Number.isInteger(record.systemBands)&&record.systemBands>=0&&record.systemBands<=7))&&
      (record.jetDamage===undefined||[0,1,2].includes(record.jetDamage))&&
      validStoredCampaignShield(record.energyShield);
  });
}

function validStoredCampaignShield(shield) {
  return shield==null||(shield.version===2&&Number.isInteger(shield.step)&&
    shield.step>=0&&shield.step<equipmentConfig.shield.absorption.length);
}

const planetaryConsequences=Object.freeze({
  'communications-restored':{label:'Communications restored',supportDelay:1},
  'civilian-control':{label:'Civilian authority restored'},
  'grid-restored':{label:'Civilian infrastructure restored'},
  'food-access':{label:'Food supply reopened'},
  'fuel-access':{label:'Fuel supply reopened',credits:25},
  'material-access':{label:'Materiel supply reopened',credits:25},
  'transit-access':{label:'Supply corridor reopened',credits:25}
});

function migratePlanetaryRoster(run) {
  const operations=Object.values(run.operations??{});
  if(!operations.length)return;
  // Older saves kept a second physical roster per planet. Their archives
  // have no refit generation, so a confirmed refit takes precedence over
  // potentially pre-refit losses.
  if(!run.refittedPlanets?.length){
    const lost=new Set(run.lostChassis??[]);
    const roster=run.roster??={};
    for(const old of operations){
      for(const t of old.lostChassis)lost.add(t);
      for(const [t,record] of Object.entries(old.roster??{})){
        const current=roster[t];
        if(!current){roster[t]={...record};continue;}
        current.hp=Math.min(current.hp,record.hp);
        current.failedSystems=[...new Set([...(current.failedSystems??[]),...(record.failedSystems??[])])];
        current.systemBands=(current.systemBands??0)|(record.systemBands??0);
        current.jetDamage=Math.max(current.jetDamage??0,record.jetDamage??0);
      }
    }
    // A legacy archive may contain a newer loss of the currently deployed
    // chassis than its active snapshot. Keep that deployed unit playable.
    if(run.activeChassis!==undefined&&!run.lostChassis?.includes(run.activeChassis))lost.delete(run.activeChassis);
    run.lostChassis=[...lost];
    discardDestroyedCampaignChassis(run);
  }
  delete run.operations;
}

function enterPlanetaryOperation(run,planetId) {
  migratePlanetaryRoster(run);
  discardDestroyedCampaignChassis(run);
  const roster=run.roster??={};
  if(!run.operationEquipment)run.operationEquipment=equipmentInventory(roster[run.activeChassis]?.equipment);
  run.capacityRewards??=Object.fromEntries(Object.entries(roster).map(([t,record])=>[t,{...record.ammoUpgrades}]));
  run.combatStores??=Object.fromEntries(Object.entries(roster).map(([t,record])=>
    [t,{ammo:[...record.ammo],shield:record.energyShield??null}]));
  run.operationPlanet=planetId;
}

function campaignChassisCarry(run,t) {
  if(!campaignChassisAvailable(run,t))return;
  const record=run.roster?.[t],store=run.combatStores?.[t];
  const upgrades=run.capacityRewards?run.capacityRewards[t]:record?.ammoUpgrades;
  if (!record&&!upgrades&&!store) return;
  const ammoUpgrades={...upgrades};
  const unit={t,ammoUpgrades};
  return {...(record??{hp:chassisMaxHealth(t,checkpointCombatProfile(run.combatProfile)),credits:100,angle:5,power:20}),
    ammoUpgrades,energyShield:(store?store.shield:record?.energyShield)??undefined,
    ammo:arsenal(unit).map((weapon,slot)=>slot?
      Math.min(store?.ammo[slot]??record?.ammo[slot]??effectiveAmmoCapacity(unit,slot),effectiveAmmoCapacity(unit,slot)):weapon[3])};
}

function rememberCampaignStores(run,unit) {
  if(!run.operationPlanet)return;
  run.operationEquipment=equipmentInventory(unit.equipment);
  if(unit.hp<=0||run.lostChassis?.includes(unit.t))return;
  (run.combatStores??={})[unit.t]={ammo:[...unit.ammo],shield:unit.energyShield?{...unit.energyShield}:null};
}

function rememberCampaignChassis(unit){
  if(!campaign?.sector||!unit||unit.ai||unit.hp<=0)return;
  campaign.activeChassis=unit.t;
  campaign.capacityRewards??={};
  discardDestroyedCampaignChassis(campaign);
  campaign.capacityRewards[unit.t]={...unit.ammoUpgrades};
  rememberCampaignStores(campaign,unit);
  (campaign.roster??={})[unit.t]={hp:unit.hp,ammo:[...unit.ammo],ammoUpgrades:{...unit.ammoUpgrades},
    equipment:equipmentInventory(unit.equipment),credits:unit.credits,angle:unit.angle,power:unit.power,
    failedSystems:(unit.failedSystems??[]).filter(id=>id!=='power'||!unit.powerRecoveryRound),
    systemBands:unit.systemBands,jetDamage:unit.jetDamage,
    energyShield:unit.energyShield&&{...unit.energyShield}};
}

function applyPlanetaryRefit(run,sector,mission) {
  if(campaignRosterExhausted(run)||!mission)return false;
  const objectives=sector.missions.filter(item=>item.planetId===mission.planetId);
  const resolved=new Set(sector.resolved??sector.completed);
  if(!objectives.some(item=>sector.completed.includes(item.id))||objectives.some(item=>!resolved.has(item.id)))return false;
  run.refittedPlanets??=[];
  if(run.refittedPlanets.includes(mission.planetId))return false;
  run.refittedPlanets.push(mission.planetId);
  const previous=run.roster??{};
  const profile=checkpointCombatProfile(run.combatProfile);
  discardDestroyedCampaignChassis(run);
  run.operationEquipment=equipmentInventory();
  run.roster=Object.fromEntries(types.flatMap((_,t)=>{
    if(!campaignChassisAvailable(run,t))return [];
    const old=previous[t];
    const ammoUpgrades={...run.capacityRewards?.[t]};
    const unit={t,ammoUpgrades};
    return [[t,{hp:chassisMaxHealth(t,profile),ammoUpgrades,
      ammo:arsenal(unit).map((weapon,slot)=>slot?effectiveAmmoCapacity(unit,slot):weapon[3]),
      equipment:equipmentInventory(),credits:old?.credits??100,angle:old?.angle??5,power:old?.power??20}]];
  }));
  run.combatStores=Object.fromEntries(Object.entries(run.roster).map(([t,record])=>
    [t,{ammo:[...record.ammo],shield:null}]));
  return true;
}

function campaignPlanetSupportDelay(sector,mission) {
  if(!mission)return 0;
  return Math.max(0,...sector.missions.filter(item=>item.planetId===mission.planetId&&sector.completed.includes(item.id))
    .map(item=>planetaryConsequences[item.aftermath?.effect]?.supportDelay??0));
}

let campaignStartPending=false;
function startCampaign() {
  const {state:previous,defeated,completed}=readCheckpoint('campaign');
  const introduction=typeof createCampaignProgression==='function'?'tutorial':'galaxy';
  const create=async()=>{
    if(campaignStartPending)return;
    if(!campaignLibraryLoaded){
      campaignStartPending=true;
      try{await loadCampaignSectorLibrary();}
      finally{campaignStartPending=false;}
      if(!campaignLibraryLoaded){
        $('menuStatus').textContent='Campaign library unavailable. Prepare the offline assets or try again.';
        return;
      }
      if(commandScreen!=='commandMode'||$('menu').hidden)return;
    }
    const existing=campaign;
    const previousSelections=[...strategySelections];
    const lastRoute=[strategySystem,strategyPlanet,strategyMission];
    strategySelections.clear();
    newCampaign();
    if(introduction==='tutorial')createCampaignProgression(campaign);
    if(typeof campaignTerritoryVersion!=='undefined')campaign.territorialRules=campaignTerritoryVersion;
    campaign.artworkPlan=planCampaignArtwork(campaign.environmentSeed,campaignGalaxy.sectors,phase3Forces);
    selectCampaignSector(campaignGalaxy.sectors[0]);
    if((previous||defeated||completed)&&!saveStrategicCampaign({view:introduction},Boolean(defeated||completed))){
      campaign=existing;
      [strategySystem,strategyPlanet,strategyMission]=lastRoute;
      for(const entry of previousSelections)strategySelections.set(...entry);
      const message='Campaign could not be saved. The previous checkpoint is intact.';
      $('menuStatus').textContent=message;
      $('strategySaveStatus').textContent=message;
      return;
    }
    strategySystem=strategyPlanet=strategyMission=undefined;
    mode='campaign';
    combatComputer.clear();
    openSectorMap(introduction);
    if(!previous&&!defeated&&!completed&&!saveStrategicCampaign())$('strategySaveStatus').textContent='Campaign save unavailable. Keep this session open.';
  };
  if(previous)confirmBattleAction('START NEW CAMPAIGN?', 'This replaces the saved campaign.',
    'START NEW CAMPAIGN',create);
  else create();
}

let arcade = null;
const arcadeCycle = battle => (battle - 1) % 5 + 1;

function createArcadeRun(){
  return {combatProfile:menuCombatProfile(),startingDifficulty:normalDifficulty,recent:[],
    wins:0,fortresses:0,enemies:0,lostChassis:[],deployments:0};
}

function startArcade() {
  if(typeof labBattleBalance!=='undefined')labBattleBalance=null;
  $('diff').value = normalDifficulty;
  campaign = null;
  arcade = createArcadeRun();
  arcade.previousBest=arcadeRecord(0,arcade.combatProfile);
  deploy();
}

function advanceArcade() {
  round++;
  deploy(true);
}

function selectArcadeBiome() {
  if (arcadeCycle(round) === 1) arcade.recent = [];
  const requested=arcade.lab&&typeof balanceLabEncounter!=='undefined'&&balanceLabEncounter?.battle===round?balanceLabEncounter.biome:null;
  const chosen = requested||pick(arcadeBiomes.filter(name => !arcade.recent.includes(name) &&
    (round!==1 || environmentDefinitions[name].id!=='lunar')));
  arcade.recent.push(chosen);
  return chosen;
}

function arcadeRecord(wins,profile=battleProfile) {
  if(arcade?.lab)return wins;
  const key = 'ironOrbitArcadeBest.' + profile;
  try {
    const saved = Number(localStorage.getItem(key)) || 0;
    if (wins > saved) localStorage.setItem(key, String(wins));
    return Math.max(wins,saved);
  } catch {
    return wins;
  }
}

function recordArcadeOutcome(won, fortress) {
  arcade.enemies += typeof campaignBattleEliminations==='function'?campaignBattleEliminations():
    !fortress?units.slice(1).filter(unit=>unit.hp<=0).length:0;
  if (won) {
    arcade.wins++;
    if (fortress) arcade.fortresses++;
  }
  arcadeRecord(arcade.wins);
}

function validArcadeCheckpoint(state) {
  const run = state.arcade;
  if (!run || run.lab || !['development','standard'].includes(run.combatProfile) ||
      run.combatProfile !== state.combatProfile ||
      ![run.wins,run.fortresses,run.enemies].every(n => Number.isSafeInteger(n) && n >= 0) ||
      run.wins > state.round || run.fortresses > Math.floor(run.wins / 5) ||
      !Array.isArray(run.recent) || run.recent.length !== Math.min(4,arcadeCycle(state.round))) return false;
  const encounter=run.encounter;
  if(encounter!==undefined&&(!encounter||!Array.isArray(encounter.roster)||encounter.roster.length<1||
      encounter.roster.length>4||encounter.roster.some(id=>typeof id!=='string'||!(/^[a-z]{1,20}$/).test(id))||
      encounter.formation!==encounter.roster.slice().sort().join(',')||
      !Number.isInteger(encounter.intensity)||encounter.intensity<0||encounter.intensity>4||
      (encounter.ai!==null&&!['Easy','Medium','Hard'].includes(encounter.ai))))return false;
  return new Set(run.recent).size === run.recent.length && run.recent.every(name => arcadeBiomes.includes(name)) &&
    (arcadeCycle(state.round) === 5 || run.recent.at(-1) === state.biome);
}

function advanceCampaign() {
  if(campaign?.lostChassis?.length===types.length)return;
  if (!campaign) newCampaign();
  round++;
  $('map').value = campaignMissionWorld(round);
  deploy(true);
}

function briefing(advance=false){if(!advance)newCampaign();let c=campaign,idx=advance?round:1;let titles=['The Warning','Broken Lines','Silent Outpost','The Pursuit','Hidden Orders','Fault Lines','The Last Convoy','Dark Horizon','Counterstrike','The Siege','Reckoning','Final Orbit'];let world=campaignMissionWorld(idx);let prior=c.choices[idx-2];let text=idx===1?c.opening+' '+c.ally+' orders you to investigate '+worlds[world][0]+'.':c.ally+': “'+(prior==='rescue'?'The survivors gave us coordinates.':'Our intercepted orders reveal a new target.')+' '+c.enemy+' is moving through '+worlds[world][0]+'. '+(idx===c.length?'Their ace '+c.rival+' is waiting. End this war.':pick(['We must secure the corridor.','Their commander is hiding something.','Hold the line until our convoy escapes.']))+'”';$('menu').hidden=true;$('match').hidden=true;$('story').hidden=false;inMatch=false;cancelAI();token++;$('chapter').textContent='CAMPAIGN / CHAPTER '+idx+' OF '+c.length;$('storyTitle').textContent=idx===c.length?'Final Orbit':titles[idx-1];$('storyText').textContent=text;scene(world,idx,assignCampaignEnvironment(world,idx));for(let [id,choice,label] of [['storyA','rescue','Protect the convoy'],['storyB','strike','Intercept enemy forces']]){$(id).hidden=false;$(id).textContent=label;$(id).onclick=()=>{c.choices[idx-1]=choice;$('map').value=world;$('story').hidden=true;deploy(advance)}}}

