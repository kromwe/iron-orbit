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
  campaign.sector=saved??generateSector(campaign.environmentSeed,definition,phase3Forces,Boolean(campaign.territorialRules),campaign.artworkPlan,undefined,campaign.generationPolicy);
  campaign.length=campaign.sector.missions.length;
  const planets=new Map(campaign.sector.planets.map(planet=>[planet.id,planet]));
  campaign.route=campaign.sector.missions.map(mission=>planets.get(mission.planetId).biome);
  campaign.environments=campaign.sector.missions.map(mission=>mission.artwork);
  strategySystem=undefined;
  strategyPlanet=undefined;
}

const campaignRefitNotice='Surviving units refit when all planetary objectives are complete.';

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
  if(run.inventoryVersion!==undefined&&(run.inventoryVersion!==1||
    run.operationEquipment!==undefined||run.combatStores!==undefined||run.capacityRewards!==undefined))return false;
  if(run.destroyedInventory!==undefined&&(!run.destroyedInventory||Array.isArray(run.destroyedInventory)||
    typeof run.destroyedInventory!=='object'||!Object.entries(run.destroyedInventory).every(([id,record])=>
      String(+id)===id&&run.lostChassis?.includes(+id)&&record&&validEquipmentInventory(record.equipment)&&
      validAmmoUpgrades({t:+id,ammoUpgrades:record.ammoUpgrades})&&
      (record.ammo===null||Array.isArray(record.ammo)&&record.ammo.length===arsenal({t:+id}).length&&
        record.ammo.every((count,slot)=>Number.isInteger(count)&&count>=0&&count<=(slot?
          effectiveAmmoCapacity({t:+id,ammoUpgrades:record.ammoUpgrades},slot):999))))))return false;
  if(run.activeChassis!==undefined&&(!Number.isInteger(run.activeChassis)||!types[run.activeChassis]))return false;
  if(run.roster===undefined)return true;
  if(!run.roster||Array.isArray(run.roster)||typeof run.roster!=='object')return false;
  return Object.entries(run.roster).every(([id,record])=>{
    const type=Number(id);
    if(String(type)!==id||!types[type]||run.inventoryVersion===1&&run.lostChassis?.includes(type)||!record||!Number.isFinite(record.hp)||record.hp<=0||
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

function campaignInitialLoadout(run,t) {
  const unit={t,ammoUpgrades:{}};
  return {hp:chassisMaxHealth(t,checkpointCombatProfile(run.combatProfile)),
    ammo:arsenal(unit).map(weapon=>weapon[3]),ammoUpgrades:{},equipment:equipmentInventory(),
    credits:100,angle:5,power:20};
}

function campaignEquipmentInventory(run,t) {
  const record=run.roster?.[t];
  if(!run.inventoryVersion&&run.operationEquipment){
    if(t===run.activeChassis)return equipmentInventory(run.operationEquipment);
    if(record)return Object.fromEntries(Object.keys(equipmentConfig).map(id=>[id,0]));
  }
  return equipmentInventory(record?.equipment);
}

function campaignEquipmentSummary(run,t) {
  if(!campaignChassisAvailable(run,t))return '';
  const quantities=Object.entries(campaignEquipmentInventory(run,t)).flatMap(([id,count])=>
    count?[equipmentConfig[id].name+' ×'+count]:[]);
  return quantities.join(' · ')||'No tactical equipment';
}

function migrateCampaignInventories(run,activeUnit) {
  if(!run||run.inventoryVersion===1)return;
  const roster=run.roster??={};
  const carrier=activeUnit?.t??run.activeChassis;
  const hasShared=run.operationEquipment!==undefined;
  const recorded=new Set([...Object.keys(roster),...Object.keys(run.combatStores??{}),
    ...Object.keys(run.capacityRewards??{})].map(Number));
  if(hasShared&&Number.isInteger(carrier)&&types[carrier])recorded.add(carrier);
  for(const t of recorded){
    if(!types[t])continue;
    const legacy=roster[t],store=run.combatStores?.[t];
    const equipment=hasShared&&t===carrier?equipmentInventory(activeUnit?.equipment??run.operationEquipment):
      hasShared?Object.fromEntries(Object.keys(equipmentConfig).map(id=>[id,0])):equipmentInventory(legacy?.equipment);
    if(run.lostChassis?.includes(t)){
      (run.destroyedInventory??={})[t]={equipment,ammo:store?.ammo??legacy?.ammo??null,
        ammoUpgrades:{...run.capacityRewards?.[t]??legacy?.ammoUpgrades}};
      continue;
    }
    roster[t]={...(legacy??campaignInitialLoadout(run,t)),equipment,
      ammo:[...(store?.ammo??legacy?.ammo??arsenal({t}).map(weapon=>weapon[3]))],
      ammoUpgrades:{...run.capacityRewards?.[t]??legacy?.ammoUpgrades},
      energyShield:(store?store.shield:legacy?.energyShield)??undefined};
  }
  delete run.operationEquipment;
  delete run.capacityRewards;
  delete run.combatStores;
  run.inventoryVersion=1;
  discardDestroyedCampaignChassis(run);
}

function enterPlanetaryOperation(run,planetId) {
  migratePlanetaryRoster(run);
  migrateCampaignInventories(run);
  discardDestroyedCampaignChassis(run);
  run.roster??={};
  run.operationPlanet=planetId;
}

function campaignChassisCarry(run,t) {
  if(!campaignChassisAvailable(run,t))return;
  const record=run.roster?.[t]??campaignInitialLoadout(run,t);
  const ammoUpgrades={...record.ammoUpgrades};
  const unit={t,ammoUpgrades};
  return {...record,ammoUpgrades,equipment:campaignEquipmentInventory(run,t),
    energyShield:record.energyShield&&{...record.energyShield},
    ammo:arsenal(unit).map((weapon,slot)=>slot?
      Math.min(record.ammo[slot]??effectiveAmmoCapacity(unit,slot),effectiveAmmoCapacity(unit,slot)):weapon[3])};
}

function archiveDestroyedCampaignChassis(run,unit) {
  if(!run.sector)return;
  migrateCampaignInventories(run,unit);
  (run.destroyedInventory??={})[unit.t]={equipment:equipmentInventory(unit.equipment),ammo:[...unit.ammo],
    ammoUpgrades:{...unit.ammoUpgrades}};
  const seat=units.indexOf(unit);
  // An expedition contracted by the destroyed unit cannot unload into its
  // replacement, even though both units occupy the same battlefield seat.
  if(typeof scavengerQueue!=='undefined')
    for(let i=scavengerQueue.length-1;i>=0;i--)if(scavengerQueue[i].pilot===seat)scavengerQueue.splice(i,1);
  if(typeof aircraftSupport!=='undefined')
    for(const wreck of aircraftSupport.wrecks)if(wreck.salvagePilot===seat)delete wreck.salvagePilot;
  for(const other of units)if(other.jackalCrash?.pilot===seat)delete other.jackalCrash.pilot;
}

function rememberCampaignChassis(unit){
  if(!campaign?.sector||!unit||unit.ai||unit.hp<=0||campaign.lostChassis?.includes(unit.t))return;
  migrateCampaignInventories(campaign,unit);
  campaign.activeChassis=unit.t;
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
  migrateCampaignInventories(run);
  run.refittedPlanets.push(mission.planetId);
  discardDestroyedCampaignChassis(run);
  const previous=run.roster??{};
  run.roster=Object.fromEntries(types.flatMap((_,t)=>{
    if(!campaignChassisAvailable(run,t))return [];
    const old=previous[t];
    const fresh=campaignInitialLoadout(run,t);
    for(const field of ['credits','angle','power'])fresh[field]=old?.[field]??fresh[field];
    fresh.ammoUpgrades={...old?.ammoUpgrades};
    const unit={t,ammoUpgrades:fresh.ammoUpgrades};
    fresh.ammo=arsenal(unit).map((weapon,slot)=>slot?effectiveAmmoCapacity(unit,slot):weapon[3]);
    return [[t,fresh]];
  }));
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
    campaign.generationPolicy=campaignFortressRedistribution.version;
    if(introduction==='tutorial')createCampaignProgression(campaign);
    if(typeof campaignTerritoryVersion!=='undefined')campaign.territorialRules=campaignTerritoryVersion;
    campaign.artworkPlan=planCampaignArtwork(campaign.environmentSeed,campaignGalaxy.sectors,phase3Forces,campaign.generationPolicy);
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
    openSectorMap(introduction,{welcomeTraining:true});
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
  deploy(false,'arcade');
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

const recordedArcadeBattle=new WeakMap();
function recordArcadeOutcome(won, fortress) {
  if(!arcade||recordedArcadeBattle.get(arcade)===round)return;
  recordedArcadeBattle.set(arcade,round);
  arcade.enemies += typeof campaignBattleEliminations==='function'?campaignBattleEliminations():
    !fortress?units.slice(1).filter(unit=>unit.hp<=0).length:0;
  if (won) {
    arcade.wins++;
    if (fortress) arcade.fortresses++;
  }
  const best=arcadeRecord(arcade.wins,arcade.combatProfile);
  if(!won&&!arcade.lab){
    const {wins,fortresses,enemies,deployments,previousBest}=arcade;
    try{
      localStorage.setItem('ironOrbitArcadeLast.'+arcade.combatProfile,
        JSON.stringify({wins,fortresses,enemies,deployments,previousBest,best}));
    }catch{}
  }
}

function validArcadeCheckpoint(state) {
  const run = state.arcade;
  if (!run || run.lab || !['development','standard'].includes(run.combatProfile) ||
      run.combatProfile !== state.combatProfile ||
      ![run.wins,run.fortresses,run.enemies].every(n => Number.isSafeInteger(n) && n >= 0) ||
      run.wins > state.round || run.fortresses > Math.floor(run.wins / 5) ||
      !Array.isArray(run.recent) || run.recent.length !== Math.min(4,arcadeCycle(state.round))) return false;
  if(run.fortressRotation!==undefined&&
    (typeof validArcadeFortressRotation!=='function'||!validArcadeFortressRotation(state)))return false;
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

