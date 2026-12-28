'use strict';

// Requests needed by the current screen outrank warm-up work. The browser
// still owns decoded image lifetime once the last active consumer drops it.
const imageLoadPolicy=Object.freeze({concurrent:5,decodedBytes:64*1024*1024,entries:90});
const imageLoads=new Map(), imageQueue=[], imageReady=new WeakMap();
let imageRequestsActive=0, imageCacheBytes=0;

function trimImageAssets() {
  for(const [url,asset] of imageLoads){
    if(imageCacheBytes<=imageLoadPolicy.decodedBytes&&imageLoads.size<=imageLoadPolicy.entries)break;
    if(!asset.settled)continue;
    imageLoads.delete(url);
    imageCacheBytes-=asset.bytes;
  }
}

function pumpImageLoads(){
  while(imageRequestsActive<imageLoadPolicy.concurrent&&imageQueue.length){
    imageQueue.sort((a,b)=>a.priority-b.priority);
    const {image,url,complete}=imageQueue.shift();
    imageRequestsActive++;
    image.onload=()=>complete();
    image.onerror=()=>complete(Error('Could not load '+url));
    image.src=url;
  }
}

function requestImageAsset(url,priority=0,image){
  const existing=imageLoads.get(url);
  if(existing){
    imageLoads.delete(url);
    imageLoads.set(url,existing);
    existing.priority=Math.min(existing.priority,priority);
    return existing;
  }

  image??=new Image();
  let resolve,reject;
  const ready=new Promise((success,error)=>{resolve=success;reject=error;});
  // Some consumers retain image handles and use their existing render fallback.
  ready.catch(()=>{});
  const asset={image,ready,url,priority,bytes:0,settled:false,complete(error){
    image.onload=image.onerror=null;
    asset.settled=true;
    imageRequestsActive--;
    if(error){imageLoads.delete(url);reject(error);}
    else{
      asset.bytes=image.naturalWidth*image.naturalHeight*4;
      imageCacheBytes+=asset.bytes;
      resolve(image);
    }
    trimImageAssets();
    pumpImageLoads();
  }};
  imageLoads.set(url,asset);
  imageReady.set(image,ready);
  imageQueue.push(asset);
  pumpImageLoads();
  return asset;
}

let battleAssetsPending=false, battleAssetTicket=0, combatTexturesWarmed=false;
const battleAssetGroups=new Map(), failedBattleGroups=new Set();

function loadBattleAssetGroup(key,load){
  if(!battleAssetGroups.has(key)){
    const ready=Promise.resolve().then(load).then(result=>Array.isArray(result)?Promise.all(result):result)
      .catch(error=>{failedBattleGroups.add(key);console.warn(error.message);});
    battleAssetGroups.set(key,ready);
  }
  return battleAssetGroups.get(key);
}

function loadEnemyArt(id){
  if(!id)return;
  if(battleAssetGroups.has(id))return battleAssetGroups.get(id);
  const load={stalker:preloadStalker,jackal:preloadJackal,enforcer:preloadEnforcer,
    juggernaut:()=>preloadHeavyMechs(id),hellfire:()=>preloadHeavyMechs(id),
    spectre:()=>preloadQuadrupeds(id),scorpion:()=>preloadQuadrupeds(id),
    executor:()=>preloadSiegeMechs(id),leviathan:()=>preloadSiegeMechs(id)}[id];
  if(load)return loadBattleAssetGroup(id,load);
}

function retainBattleEnemyArt(roster){
  const needed=new Set(roster.map(unit=>unit.enemyUnitId));
  for(const [id,clear] of Object.entries({
    stalker:()=>stalkerImages.clear(),jackal:()=>jackalImages.clear(),
    enforcer:()=>enforcerLayers.clear(),
    juggernaut:()=>[...heavyImages.keys()].filter(key=>key.startsWith('juggernaut')).forEach(key=>heavyImages.delete(key)),
    hellfire:()=>[...heavyImages.keys()].filter(key=>key.startsWith('hellfire')).forEach(key=>heavyImages.delete(key)),
    spectre:()=>{quadImages.delete('spectre');quadDamageCache.clear();},
    scorpion:()=>{quadImages.delete('scorpion');quadDamageCache.clear();},
    executor:()=>siegeRigs.delete('executor'),leviathan:()=>siegeRigs.delete('leviathan')
  })){
    const task=battleAssetGroups.get(id);
    if(needed.has(id)||!task)continue;
    // Avoid removing parts while an earlier load still publishes its rig.
    task.then(()=>{
      if(battleAssetGroups.get(id)===task&&(!inMatch||!units.some(unit=>unit.enemyUnitId===id))){
        clear();
        battleAssetGroups.delete(id);
      }
    });
  }
}

function warmMissionAssets(mission,world){
  battleChassisAssets(+$('chassis').value);
  requestEnvironmentMaterials(world,mission.artwork,1);
  if(mission.fortress){
    loadBattleAssetGroup('fortress-scenery',()=>loadMissionArt(true));
    if (typeof sectorFortressPlan==='function' && campaign?.sector) {
      const planet=campaign.sector.planets.find(body=>body.id===mission.planetId);
      if (planet) {
        loadFortressInstallationArt(sectorFortressPlan(campaign.sector,mission,planet)).forEach(task=>task.catch(()=>{}));
        requestEnvironmentMaterials(world,fortressEnvironmentForMission(campaign.sector,mission,planet,campaign.artworkPlan),1);
      }
    }
  }
}

function prepareCurrentBattleAssets(){
  for(const key of failedBattleGroups)battleAssetGroups.delete(key);
  failedBattleGroups.clear();
  retainBattleEnemyArt(units);
  const ticket=++battleAssetTicket;
  battleAssetsPending=true;
  $('match').dataset.assetsLoading='true';
  const ready=typeof loadCampaignMissionArt==='function'?loadCampaignMissionArt(units):[];
  for(const unit of units){
    if(unit.objectiveObject)continue;
    const assets=battleChassisAssets(unit.t);
    ready.push(assets[0].ready,assets[1].ready);
    if(unit.hp<=0)ready.push(assets[2].ready);
    if(unit.enemyUnitId)ready.push(loadEnemyArt(unit.enemyUnitId));
  }
  ready.push(environmentArt[biome]?.readyForBattle,...groundVehicleDeploymentImages().map(image=>imageReady.get(image)));
  if(missionState){
    ready.push(missionState.plan?loadBattleAssetGroup('fortress-scenery',()=>loadMissionArt(true)):
      loadBattleAssetGroup('fortress',loadMissionArt));
    if(missionState.plan)ready.push(...loadFortressInstallationArt(missionState.plan));
  } else if(typeof modularFortressArt!=='undefined'&&!units.some(unit=>unit.structureType)) modularFortressArt.clear();
  if(mode==='aircraft-test'||aircraftSupport.active) {
    preloadCombatAircraft(aircraftSupport.active?.aircraftId??$('aircraftSelect').value);
    ready.push(...[...combatAircraftImages.values()].map(image=>imageReady.get(image)));
  }
  Promise.allSettled(ready).then(()=>{
    if(ticket!==battleAssetTicket)return;
    battleAssetsPending=false;
    delete $('match').dataset.assetsLoading;
    if(!combatTexturesWarmed){
      combatTexturesWarmed=true;
      // Early impacts can also bake individual textures on demand.
      const warm=()=>{if(!inMatch||windWarning)prepareCombatTextures();};
      window.requestIdleCallback?requestIdleCallback(warm):setTimeout(warm,120);
    }
    if(inMatch){
      sync();
      if(!windWarning&&units[turn]?.ai)schedule();
    }
  });
  // These units cannot appear until after a combat action. Warm them behind
  // the visible battlefield, without extending the environmental scan.
  queueMicrotask(()=>{
    if(ticket!==battleAssetTicket)return;
    if(mode==='campaign'||mode==='arcade'){
      loadBattleAssetGroup('reserve',()=>loadReservePodArt(2));
      for(const t of remainingReserves())battleChassisAssets(t,2);
      if(hasAtmosphericWind(biome)){
        for(const id of encounterAircraftPool(round)){
          if(units.some(unit=>unit.ai&&phase3Forces.canField(unit.factionId,id)))preloadCombatAircraft(id,2);
        }
      }
    }
    loadBattleAssetGroup('scavenger',()=>loadScavengerArt(2));
  });
}

function cancelBattleAssetWait(){
  battleAssetTicket++;
  battleAssetsPending=false;
  delete $('match').dataset.assetsLoading;
  retainBattleEnemyArt([]);
}
