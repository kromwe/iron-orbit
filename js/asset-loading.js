'use strict';

// Visible artwork outranks warm-up work. Bound both each transfer and the
// time a request may occupy the queue, including time spent waiting its turn.
const imageLoadPolicy=Object.freeze({concurrent:5,decodedBytes:64*1024*1024,entries:90,
  attemptMs:6500, lifetimeMs:35000, attempts:2});
const imageLoads=new Map(), imageQueue=[], imageReady=new WeakMap(), imageOwners=new WeakMap();
let imageRequestsActive=0, imageCacheBytes=0, imagePumpActive=false;
let battlefieldLoad, imageBattleScope=0;
const imageLoadEvents=[];

function recordImageLoad(asset,event,reason) {
  const {url,scope,attempts}=asset;
  imageLoadEvents.push({scope,url,event,attempt:attempts,reason});
  if(imageLoadEvents.length>40)imageLoadEvents.shift();
}

function trimImageAssets() {
  for(const [url,asset] of imageLoads){
    if(imageCacheBytes<=imageLoadPolicy.decodedBytes&&imageLoads.size<=imageLoadPolicy.entries)break;
    if(!asset.settled)continue;
    imageLoads.delete(url);
    imageCacheBytes-=asset.bytes;
  }
}

function stopImageAttempt(asset,abort) {
  const attempt=asset.active;
  if(!attempt)return;
  asset.active=null;
  clearTimeout(attempt.timer);
  asset.image.onload=asset.image.onerror=null;
  imageRequestsActive--;
  if(abort)asset.image.removeAttribute?.('src');
}

function settleImageAsset(asset,error) {
  if(asset.settled)return;
  stopImageAttempt(asset,Boolean(error));
  clearTimeout(asset.deadline);
  const queued=imageQueue.indexOf(asset);
  if(queued>=0)imageQueue.splice(queued,1);
  asset.settled=true;
  asset.error=error;
  const {url,image}=asset;
  if(error){
    if(imageLoads.get(url)===asset)imageLoads.delete(url);
    recordImageLoad(asset,'failed',error.message);
    asset.reject(error);
  }else{
    asset.bytes=image.naturalWidth*image.naturalHeight*4;
    imageCacheBytes+=asset.bytes;
    asset.resolve(image);
  }
  delete asset.reject;
  delete asset.resolve;
  trimImageAssets();
  pumpImageLoads();
}

function pumpImageLoads(){
  if(imagePumpActive)return;
  imagePumpActive=true;
  try{
    while(imageRequestsActive<imageLoadPolicy.concurrent&&imageQueue.length){
      imageQueue.sort((a,b)=>a.priority-b.priority||a.attempts-b.attempts);
      const asset=imageQueue.shift(),{image,url}=asset;
      const attempt={};
      asset.active=attempt;
      asset.attempts++;
      imageRequestsActive++;
      function finish(reason){
        if(asset.active!==attempt)return;
        if(!reason&&image.naturalWidth&&image.naturalHeight){settleImageAsset(asset);return;}
        reason??='Invalid image';
        stopImageAttempt(asset,true);
        if(asset.attempts<imageLoadPolicy.attempts){
          recordImageLoad(asset,'retry',reason);
          imageQueue.push(asset);
          pumpImageLoads();
        }else settleImageAsset(asset,Error(reason+' · '+url));
      }
      attempt.timer=setTimeout(()=>finish('Image request stalled'),imageLoadPolicy.attemptMs);
      image.onload=()=>finish();
      image.onerror=()=>finish('Could not load image');
      try{image.src=url;}catch(error){finish(error.message);}
    }
  }finally{imagePumpActive=false;}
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
  const previous=imageOwners.get(image);
  if(previous){
    if(!previous.settled)settleImageAsset(previous,Error('Artwork request replaced'));
    else if(imageLoads.get(previous.url)===previous){
      imageLoads.delete(previous.url);
      imageCacheBytes-=previous.bytes;
    }
  }
  let resolve,reject;
  const ready=new Promise((success,error)=>{resolve=success;reject=error;});
  // Long-lived render handles can show their procedural fallback after a failure.
  ready.catch(()=>{});
  const asset={image,ready,url,priority,scope:imageBattleScope,attempts:0,bytes:0,settled:false,resolve,reject};
  asset.deadline=setTimeout(()=>settleImageAsset(asset,Error('Artwork queue deadline · '+url)),imageLoadPolicy.lifetimeMs);
  imageLoads.set(url,asset);
  imageOwners.set(image,asset);
  imageReady.set(image,ready);
  imageQueue.push(asset);
  pumpImageLoads();
  return asset;
}

function restartFailedImage(asset,priority=0){
  return asset?.error?requestImageAsset(asset.url,priority,asset.image):asset;
}

function startBattleAssetScope(){
  cancelBattleAssetWait();
  imageBattleScope=battleAssetTicket;
}

let battleAssetsPending=false, battleAssetTicket=0, combatTexturesWarmed=false;
const battleAssetGroups=new Map(), failedBattleGroups=new Set();

function loadBattleAssetGroup(key,load){
  if(!battleAssetGroups.has(key)){
    const scope=imageBattleScope;
    const ready=Promise.resolve().then(()=>{
      if(scope&&scope!==imageBattleScope)return;
      return load();
    }).then(async result=>{
      if(Array.isArray(result))await Promise.all(result);
      else await result;
      // Groups remember readiness only. Render handles and the bounded image
      // cache own decoded images, so a settled group cannot pin them.
    })
      .catch(error=>{
        if(battleAssetGroups.get(key)===ready)failedBattleGroups.add(key);
        console.warn(error.message);
      });
    ready.scope=scope;
    ready.then(()=>{ready.settled=true;});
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

function prepareCurrentBattleAssets(retry=false){
  if(retry&&(!battlefieldLoad?.failed||!inMatch))return;
  if(retry){
    $('deploymentIssue')?.close();
    requestEnvironmentMaterials(biome,environmentArt[biome]?.definition.id,0,true);
  }
  for(const key of failedBattleGroups)battleAssetGroups.delete(key);
  const vehicles=new Set(units.map(unit=>unit.vehicleId).filter(Boolean));
  for(const [key,image] of groundImages){
    const id=key.split('/')[0];
    if(imageOwners.get(image)?.error||id!=='shared'&&!vehicles.has(id))groundImages.delete(key);
  }
  for(const [key,image] of combatAircraftImages)
    if(imageOwners.get(image)?.error||!aircraftSupport.active&&!aircraftSupport.wrecks.length&&mode!=='aircraft-test')
      combatAircraftImages.delete(key);
  failedBattleGroups.clear();
  retainBattleEnemyArt(units);
  const ticket=++battleAssetTicket;
  const scope=imageBattleScope;
  const nativeMission=typeof activeSectorMission==='function'&&mode==='campaign'?activeSectorMission():null;
  battlefieldLoad={ticket,scope,failed:false,started:performance.now(),
    mission:nativeMission?.id??(typeof tutorialBattle!=='undefined'&&tutorialBattle?campaignTrainingStage(campaign).id:mode),
    planet:nativeMission?.planetId??battlefieldPlanetName(biome),seed:typeof battlefieldSeed==='number'?battlefieldSeed:null,
    phase:'Loading artwork'};
  battleAssetsPending=true;
  $('match').dataset.assetsLoading='true';
  if($('deploymentDetails'))$('deploymentDetails').hidden=false;
  const ready=typeof loadCampaignMissionArt==='function'?loadCampaignMissionArt(units):[];
  const essential=[];
  for(const [index,unit] of units.entries()){
    if(unit.objectiveObject)continue;
    const assets=battleChassisAssets(unit.t);
    for(const slot of unit.hp<=0?[0,1,2]:[0,1]){
      const asset=assets[slot]=restartFailedImage(assets[slot]);
      ready.push(asset.ready);
      if(index===0&&unit.hp>0&&slot<2)essential.push(asset);
    }
    if(unit.enemyUnitId)ready.push(loadEnemyArt(unit.enemyUnitId));
  }
  ready.push(environmentArt[biome]?.readyForBattle,...groundVehicleDeploymentImages().map(image=>imageReady.get(image)));
  if(missionState){
    ready.push(missionState.plan?loadBattleAssetGroup('fortress-scenery',()=>loadMissionArt(true)):
      loadBattleAssetGroup('fortress',loadMissionArt));
    if(missionState.plan){
      ready.push(...loadFortressInstallationArt(missionState.plan));
      const command=modularFortressArt.get('command_center')?.operational;
      if(command&&fortressHP('command')>0)essential.push(command);
    }
  } else if(typeof modularFortressArt!=='undefined'&&!units.some(unit=>unit.structureType)) modularFortressArt.clear();
  if(mode==='aircraft-test'||aircraftSupport.active) {
    preloadCombatAircraft(aircraftSupport.active?.aircraftId??$('aircraftSelect').value);
    ready.push(...[...combatAircraftImages.values()].map(image=>imageReady.get(image)));
  }
  Promise.allSettled(ready).then(()=>{
    if(ticket!==battleAssetTicket||!inMatch)return;
    const blocked=essential.filter(asset=>asset.error||!asset.image.naturalWidth);
    if(blocked.length){
      battlefieldLoad.failed=true;
      battlefieldLoad.phase='Deployment interrupted';
      battlefieldLoad.blocked=blocked.map(asset=>asset.url);
      showDeploymentIssue();
      return;
    }
    battlefieldLoad.phase='Environmental scan';
    battleAssetsPending=false;
    delete $('match').dataset.assetsLoading;
    if($('deploymentIssue')?.open)$('deploymentIssue').close();
    if(!combatTexturesWarmed){
      // Early impacts can still bake textures on demand.
      const warm=()=>{
        if(ticket!==battleAssetTicket||!inMatch||combatTexturesWarmed)return;
        combatTexturesWarmed=true;
        if(windWarning)prepareCombatTextures();
      };
      window.requestIdleCallback?requestIdleCallback(warm,{timeout:700}):setTimeout(warm,120);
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
  battlefieldLoad=null;
  const scope=imageBattleScope;
  imageBattleScope=0;
  for(const operation of battleRegistrations.values())if(scope&&operation.scope===scope)operation.abort?.();
  if(scope){
    for(const [key,request] of battleAssetGroups)if(request.scope===scope&&!request.settled)battleAssetGroups.delete(key);
    // No queued warm-up from a departed battle should retain a flight slot.
    const wasPumping=imagePumpActive;
    imagePumpActive=true;
    for(const asset of imageLoads.values())if(!asset.settled&&asset.scope===scope)
      settleImageAsset(asset,Error('Deployment left'));
    imagePumpActive=wasPumping;
    pumpImageLoads();
  }
  if($('deploymentIssue')?.open)$('deploymentIssue').close();
  if($('deploymentDetails'))$('deploymentDetails').hidden=true;
  delete $('match').dataset.assetsLoading;
  retainBattleEnemyArt([]);
}

const battleRegistrations=new Map();

async function loadBattleRegistration(url,scope) {
  const operation={url,scope,attempts:0};
  battleRegistrations.set(url,operation);
  try{
    while(operation.attempts<imageLoadPolicy.attempts){
      if(scope&&scope!==imageBattleScope)throw Error('Deployment left');
      operation.attempts++;
      const controller=new AbortController();
      operation.abort=()=>controller.abort();
      let timer;
      try{
        const response=fetch(url,{signal:controller.signal}).then(result=>{
          if(!result.ok)throw Error('Could not load sprite registration');
          return result.json();
        });
        return await Promise.race([response,new Promise((_,reject)=>{
          timer=setTimeout(()=>{
            controller.abort();
            reject(Error('Sprite registration stalled'));
          },imageLoadPolicy.attemptMs);
        })]);
      }catch(error){
        const retry=scope===imageBattleScope&&operation.attempts<imageLoadPolicy.attempts;
        recordImageLoad(operation,retry?'retry':'failed',error.message);
        if(!retry)throw error;
      }finally{clearTimeout(timer);}
    }
  }finally{
    if(battleRegistrations.get(url)===operation)battleRegistrations.delete(url);
  }
}

let latestDeploymentStall;
let deploymentSampleTime=0;

function battlefieldLoadingSnapshot() {
  if(!battlefieldLoad)return latestDeploymentStall;
  const {ticket,scope,mission,planet,seed,phase,started,blocked}=battlefieldLoad;
  const images=[...imageLoads.values()].filter(asset=>!asset.settled);
  const pending=[...images,...battleRegistrations.values()].map(({url,attempts,priority,active})=>
    ({path:url,attempts,priority,state:active?'active':priority===undefined?'registration':'queued'}));
  const heap=performance.memory;
  return {release:gameBuild.version,build:gameBuild.build,mission,planet,seed,phase,ticket,
    elapsedMs:Math.round(performance.now()-started),blocked,pending,
    queueDepth:imageQueue.length,activeRequests:imageRequestsActive,
    assetEvents:imageLoadEvents.filter(event=>event.scope===scope||event.scope===0),
    operations:{groundVehicleArrival:groundDeploymentPending(),scan:windWarning,paused,
      pendingAI:pendingAI?.remaining??null},
    memory:{imageCacheEntries:imageLoads.size,estimatedDecodedBytes:imageCacheBytes,
      ...(heap?{usedJSHeapSize:heap.usedJSHeapSize,totalJSHeapSize:heap.totalJSHeapSize,
        jsHeapSizeLimit:heap.jsHeapSizeLimit}:{})}};
}

function sampleBattleDeployment(now) {
  if(!battlefieldLoad||now-deploymentSampleTime<1000)return;
  deploymentSampleTime=now;
  if(!battleAssetsPending){
    const landing=groundDeploymentPending();
    battlefieldLoad.phase=landing?'Ground vehicle arrival':windWarning?'Environmental scan':'Ready';
    if(!landing&&!windWarning){
      latestDeploymentStall=battlefieldLoadingSnapshot();
      battlefieldLoad=null;
      if($('deploymentDetails'))$('deploymentDetails').hidden=true;
      return;
    }
    if(landing){
      const arrival=groundArrival;
      if(battlefieldLoad.arrival!==arrival){
        battlefieldLoad.arrival=arrival;
        battlefieldLoad.arrivalTime=now;
      }
      if(now-(battlefieldLoad.arrivalTime??now)<12000||paused)return;
    }else return;
  }
  if(!battlefieldLoad.reported&&now-battlefieldLoad.started>=12000){
    battlefieldLoad.reported=true;
    latestDeploymentStall=battlefieldLoadingSnapshot();
    console.warn('[Iron Orbit] Battlefield initialization is taking longer than expected',latestDeploymentStall);
  }
  if($('deploymentIssue')?.open)refreshDeploymentIssue();
}

function releaseBattleArtwork(){
  groundVehicleRoster=[];
  groundImages.clear();
  combatAircraftImages.clear();
  missionSpriteHandles.clear();
  modularFortressArt.clear();
}

function refreshDeploymentIssue() {
  const state=battlefieldLoadingSnapshot();
  if(!state)return;
  const failed=battlefieldLoad?.failed;
  $('deploymentIssueTitle').textContent=failed?'DEPLOYMENT INTERRUPTED':'BATTLEFIELD LOADING';
  $('deploymentIssueCopy').textContent=failed?
    'Required chassis artwork did not load. Retry this deployment or return to Mission Control.':
    'The environmental scan is waiting for battlefield artwork.';
  $('deploymentIssueStatus').textContent=state.phase+' · '+state.activeRequests+' active · '+state.queueDepth+' queued';
  $('deploymentRetry').hidden=!failed;
  $('deploymentDetailsClose').hidden=Boolean(failed);
}

function showDeploymentIssue() {
  const dialog=$('deploymentIssue');
  if(!dialog||!battlefieldLoad)return;
  refreshDeploymentIssue();
  if(!dialog.open)dialog.showModal();
  $(battlefieldLoad.failed?'deploymentRetry':'deploymentDetailsClose').focus({preventScroll:true});
}

function exportDeploymentDiagnostics() {
  const report=battlefieldLoadingSnapshot();
  if(!report)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='iron-orbit-deployment-build-'+gameBuild.build+'.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

if(typeof document!=='undefined'){
  document.getElementById('deploymentDetails').onclick=showDeploymentIssue;
  document.getElementById('deploymentDetailsClose').onclick=()=>$('deploymentIssue').close();
  document.getElementById('deploymentRetry').onclick=()=>prepareCurrentBattleAssets(true);
  document.getElementById('deploymentReturn').onclick=()=>leaveMatch();
  document.getElementById('deploymentExport').onclick=exportDeploymentDiagnostics;
  document.getElementById('deploymentIssue').addEventListener('cancel',event=>{
    if(battlefieldLoad?.failed)event.preventDefault();
  });
}
