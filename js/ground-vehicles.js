'use strict';

const groundVehicleScale = .625;
const groundVehicleBlastScale = .3125;
const groundVehicleReturnTicks = 32;
const groundVehicleRecoilTicks = 12;
const groundVehicleAimTicks = 26;
const barrageRocketCount = 12;
const mediumMechReference = 1; // M-06 Marauder

// Coordinates are in the supplied ground preview's local drawing space.
const groundVehicles = Object.freeze({
  scouter:{seat:0, scale:.27*groundVehicleScale, armour:.10, attack:.08, weapon:'Rail Mortar', label:'Scouter autocannon', width:390, height:260, base:'chassis', hull:[-197.6,-180.12,.76,520,250],
    pivot:[53.2,-152.76], tip:[84.36,0], turret:[-101.08,-179.36,169.48,74.48],
    barrel:[-3.8,-12.92,116,34], wheels:[[77,202,24],[130,209,18],[178,210,18],[227,210,18],[277,209,18],[319,194,18]],
    wreckWidth:395, deathTicks:75, stages:[0,30], extra:['turret','barrel','radar']},
  rampart:{seat:2,scale:.25*groundVehicleScale, armour:.25, attack:.15, weapon:'Precision Shell', label:'Rampart cannon', width:465,height:242,base:'chassis',hull:[-221,-137.8,.65,680,225],
    pivot:[112.45,-157.3],tip:[205.4,0],turret:[-159.25,-238.55,281.45,136.5],
    barrel:[-13,-18.85,221,37.05],wheels:[120,173,225,277,335].map(x=>[x,175,19]),
    wreckWidth:480,deathTicks:69,stages:[0,25,61],extra:['turret','barrel','mantlet']},
  barrage:{seat:1,scale:.24*groundVehicleScale, armour:.15, attack:.20, weapon:'Missile Swarm', label:'Barrage rockets',width:425,height:228,base:'barrage',hull:[-205,-156,.65,630,240],
    pivot:[-107.5,-159],tip:[51,-16],barrel:[-43,-53,123,63],
    wheels:[[103,175,58],[232,183,57],[373,183,59]],
    legs:[[-175.75,-39,39], [97.25,-39,39]],
    wreckWidth:410,deathTicks:89,stages:[0,19,49,83],extra:['mount','pod','wreck-hull','wreck-pod0','wreck-pod1']},
  thunderbolt:{seat:5,scale:.25*groundVehicleScale, armour:.20, attack:.25, weapon:'Thunder Missile', get label(){return unitIdentities.thunderbolt.callSign+' cannon';}, width:460,height:250,base:'thunderbolt',hull:[-218,-157.45,.65,670,254],
    pivot:[-29.5,-194.35],tip:[281.4,-53.6],barrel:[-147.4,-67,435.5,152.75],angleOffset:15,
    wheels:[[93,168,24],[143,188,21],[198,188,20],[250,188,20],[312,188,21],[365,188,21],[419,168,24]],
    wheelScale:670/650, legs:[[-175.75,-35,35],[6.25,-35,35]],
    wreckWidth:490,deathTicks:93,stages:[0,33,75],extra:['mount','barrel']}
});

// Convex sections traced on the opaque production layers, in percent of each
// layer's drawn rectangle. Split tracks, gun receivers and barrels at their joints.
const groundVehicleHitProfiles={
  scouter:{
    hull:[[[12,51],[33,32],[51,32],[73,39],[91,58],[92,62],[10,62]],
      [[10,60],[92,60],[92,82],[86,93],[13,95],[7,85]]],
    turret:[[[6,52],[22,4],[40,4],[50,38],[72,39],[100,10],[100,50],[94,89],[83,97],[11,97],[1,87]]],
    barrel:[[[0,0],[22,0],[29,18],[29,79],[21,97],[0,97]],
      [[28,25],[74,25],[74,75],[28,75]],[[72,18],[91,18],[96,29],[96,65],[88,76],[72,76]]],
    radar:[[[9,21],[19,4],[34,3],[62,15],[89,44],[96,60],[96,89],[17,96],[2,76]]]
  },
  rampart:{
    hull:[[[9,17],[15,6],[21,5],[52,15],[52,62],[3,62]],
      [[50,20],[75,21],[88,29],[95,40],[97,62],[50,62]],
      [[3,60],[97,60],[88,92],[58,95],[14,94],[6,76]]],
    turret:[[[5,66],[9,50],[22,39],[31,15],[46,17],[55,41],[56,92],[11,86]],
      [[48,40],[60,29],[89,44],[100,50],[100,79],[92,86],[68,92],[48,91]]],
    barrel:[[[0,0],[28,23],[30,30],[29,88],[11,98],[0,98]],
      [[28,30],[74,28],[74,71],[28,75]],[[72,23],[79,11],[96,9],[98,14],[99,67],[96,81],[79,84],[72,77]]],
    mantlet:[[[2,38],[10,20],[25,7],[73,7],[88,20],[96,38],[96,61],[88,79],[65,95],[38,96],[10,79],[2,61]]]
  },
  barrage:{
    hull:[[[3,41],[6,28],[23,6],[50,16],[51,84],[10,85],[3,58]],
      [[48,15],[65,14],[87,20],[96,41],[97,50],[86,85],[48,85]]],
    barrel:[[[6,53],[11,40],[35,23],[57,15],[89,17],[93,26],[93,69],[90,77],[69,98],[30,99],[11,94],[6,81]]],
    mount:[[[9,0],[79,0],[64,53],[25,53],[11,12]],[[16,64],[26,50],[63,50],[78,64],[80,78],[63,83],[29,83],[14,77]]]
  },
  thunderbolt:{
    hull:[[[3,37],[13,7],[22,6],[35,21],[72,24],[89,32],[96,54],[95,61],[8,61],[4,54]],
      [[8,60],[95,60],[89,87],[69,90],[17,90],[8,75]]],
    barrel:[[[31,33],[97,3],[99,16],[97,23],[38,57],[32,49]]],
    mount:[[[6,48],[20,37],[44,29],[68,28],[69,94],[31,94],[9,83],[6,73]],
      [[67,56],[83,54],[85,90],[76,94],[67,94]],
      [[82,55],[94,55],[100,48],[99,69],[96,88],[83,89]]]
  }
};

// Footprints are normalized to the rendered hull width. The convoy's
// isolated axle patches must carry its weight independently of the body.
const vehicleTerrainSupport=Object.freeze({
  tracks:{scouter:[[-.36,.34]],rampart:[[-.45,.43]],barrage:[[-.36,.36]],thunderbolt:[[-.42,.41]]},
  axles:[[-.27,-.17],[.15,.43]],wreck:[[-.39,.39]],
  sampleStep:3,spikeRadius:2,contactDepth:2.25,minContacts:3,minSpan:.41,balanceMargin:.045,centreHeight:.21,centreOffset:.045,
  pitch:.46,searchStep:.14,searchRadius:1.65,uphillPenalty:3,downhillPreference:.34,minDescent:3,gravity:.27,maxFall:5.4,
  maxSlide:2.2,pitchStep:.046,damping:.78
});
const groundSupportStates=new WeakMap();
let vehicleTerrainRevision=0;

function mobileGroundVehicle(unit){
  return Boolean(groundVehicle(unit)||unit.objectiveAsset==='convoy');
}

function vehicleSupportProfile(unit){
  const data=groundVehicle(unit);
  const convoy=!data;
  const width=convoy?campaignMissionArt[unit.objectiveObject].worldWidth:
    (unit.hp>0?data.width:data.wreckWidth)*data.scale;
  const facing=convoy?-1:aimFacing(unit,unit.angle);
  const spans=unit.hp<=0?vehicleTerrainSupport.wreck:convoy?vehicleTerrainSupport.axles:
    vehicleTerrainSupport.tracks[unit.vehicleId];
  const offsets=spans.flatMap(([left,right])=>{
    const count=Math.max(2,Math.ceil(width*(right-left)/vehicleTerrainSupport.sampleStep));
    return Array.from({length:count+1},(_,i)=>(left+(right-left)*i/count)*width*facing);
  }).sort((a,b)=>a-b);
  return {width,offsets,facing,pitch:convoy?campaignConvoyBalance.terrain.maxPitch:vehicleTerrainSupport.pitch};
}

function vehicleBearingSamples(x,profile){
  const radius=vehicleTerrainSupport.spikeRadius;
  return profile.offsets.map(dx=>{
    const heights=[];
    for(let offset=-radius;offset<=radius;offset++)heights.push(ground(clamp(x+dx+offset,0,W-1)));
    return [dx,heights.sort((a,b)=>a-b)[radius]];
  });
}

function vehicleBearing(samples,slope,profile){
  let y=Infinity;
  for(const [dx,floor] of samples)y=Math.min(y,floor-dx*slope);
  let left=Infinity,right=-Infinity,contacts=0;
  for(const [dx,floor] of samples)if(floor-y-dx*slope<=vehicleTerrainSupport.contactDepth){
    left=Math.min(left,dx);right=Math.max(right,dx);contacts++;
  }
  // The centre of mass moves toward the downhill side when the hull tips.
  const mass=profile.width*(slope*vehicleTerrainSupport.centreHeight+vehicleTerrainSupport.centreOffset*profile.facing);
  const tolerance=profile.width*vehicleTerrainSupport.balanceMargin;
  return {y,slope,stable:contacts>=vehicleTerrainSupport.minContacts&&right-left>=profile.width*vehicleTerrainSupport.minSpan&&
    left<=mass+tolerance&&right>=mass-tolerance};
}

function vehicleSupportAt(x,profile){
  const samples=vehicleBearingSamples(x,profile);
  const limit=Math.tan(profile.pitch);
  const slopes=new Set([0,-limit,limit]);
  for(let i=0;i<samples.length;i++)for(let j=i+1;j<samples.length;j++){
    const [a,y]=samples[i],[b,floor]=samples[j];
    if(b-a<profile.width*vehicleTerrainSupport.minSpan)continue;
    slopes.add(clamp((floor-y)/(b-a),-limit,limit));
  }
  let best,partial;
  for(const slope of slopes){
    const bearing=vehicleBearing(samples,slope,profile);
    if(!partial||bearing.y>partial.y)partial=bearing;
    if(bearing.stable&&(!best||bearing.y>best.y+.08||
        Math.abs(bearing.y-best.y)<=.08&&Math.abs(slope)<Math.abs(best.slope)))best=bearing;
  }
  return {...(best??partial),x};
}

function findVehicleRest(unit,profile,local){
  if(local.stable)return local;
  const {width}=profile;
  const left=width*.52,right=W-1-left;
  const spacing=Math.max(2,width*vehicleTerrainSupport.searchStep);
  let best,score=Infinity,deeper=local;
  for(let distance=spacing;distance<=width*vehicleTerrainSupport.searchRadius;distance+=spacing){
    for(const side of [-1,1]){
      const x=clamp(local.x+side*distance,left,right);
      if(x===local.x)continue;
      const target=vehicleSupportAt(x,profile);
      if(target.y>deeper.y+vehicleTerrainSupport.minDescent)deeper=target;
      if(!target.stable)continue;
      // Prefer nearby support and downhill travel. Avoid lifting a hull
      // back onto a ledge when a stable floor is available below it.
      const cost=distance+Math.max(0,local.y-target.y)*vehicleTerrainSupport.uphillPenalty-
        Math.min(width,target.y-local.y)*vehicleTerrainSupport.downhillPreference;
      if(cost<score){score=cost;best=target;}
    }
  }
  return best??deeper;
}

function convoyIsDriving(unit){
  return unit.objectiveAsset==='convoy'&&typeof campaignObjectiveMotion!=='undefined'&&
    Boolean(campaignObjectiveMotion?.moving?.some(entry=>entry.unit===unit));
}

function vehicleTerrainPose(unit){
  const terrainKey=typeof terrainRevision==='number'?terrainRevision:0;
  const profileKey=unit.hp<=0?0:unit.objectiveAsset==='convoy'?-1:aimFacing(unit,unit.angle);
  let state=groundSupportStates.get(unit);
  if(!state||state.x!==unit.x||state.terrain!==terrain||state.terrain.length!==W){
    const profile=vehicleSupportProfile(unit);
    const local=vehicleSupportAt(unit.x,profile);
    const moving=convoyIsDriving(unit);
    const target=moving?local:findVehicleRest(unit,profile,local);
    state={...local,profile,profileKey,target,terrain,terrainKey,velocity:0,moving,planStart:unit.x};
    groundSupportStates.set(unit,state);
  }
  return state;
}

function tickVehicleTerrain(unit,reduced){
  const state=vehicleTerrainPose(unit);
  const revision=typeof terrainRevision==='number'?terrainRevision:0;
  const key=unit.hp<=0?0:unit.objectiveAsset==='convoy'?-1:aimFacing(unit,unit.angle);
  const moving=convoyIsDriving(unit);
  const reached=state.x===state.target.x&&state.y===state.target.y&&state.slope===state.target.slope;
  if(state.terrainKey!==revision||state.profileKey!==key||state.moving!==moving||
      reached&&!state.target.stable&&state.target.x!==state.planStart){
    state.terrainKey=revision;
    state.profileKey=key;
    state.profile=vehicleSupportProfile(unit);
    state.moving=moving;
    state.planStart=unit.x;
    const local=vehicleSupportAt(unit.x,state.profile);
    state.target=state.moving?local:findVehicleRest(unit,state.profile,local);
  }
  const {target,profile}=state;
  if(state.x===target.x&&state.y===target.y&&state.slope===target.slope)return;
  if(reduced){
    Object.assign(state,target,{velocity:0});
  }else{
    const policy=vehicleTerrainSupport;
    state.x+=clamp(target.x-state.x,-policy.maxSlide,policy.maxSlide);
    const falling=target.y>state.y;
    const localTip=target.x===state.x?target.slope:Math.sign(target.x-state.x)*Math.tan(profile.pitch);
    state.slope+=clamp(localTip-state.slope,-policy.pitchStep,policy.pitchStep);
    const floor=vehicleBearing(vehicleBearingSamples(state.x,profile),state.slope,profile).y;
    const force=policy.gravity*clamp(gravity/biomeGravity('Highlands'),.35,2);
    if(falling)state.velocity=Math.min(policy.maxFall,(state.velocity+force)*policy.damping+force);
    else state.velocity=0;
    state.y=Math.min(floor,falling?Math.min(target.y,state.y+state.velocity):target.y);
  }
  unit.x=state.x;
  vehicleTerrainRevision++;
}

const groundVehicleConvexProfiles=new Map();
const groundVehicleProjectileCache=new WeakMap();

const groundVehicleWheelOutline=Array.from({length:10},(_,index)=>{
  const angle=index*Math.PI/5;
  return [50+48*Math.cos(angle),50+48*Math.sin(angle)];
});
const groundVehicleLegOutline=[[[14,85],[49,11],[55,6],[83,7],[88,13],[88,86],[47,91],[14,90]]];
const groundVehicleRadarRect=[-60.8,-95.76,121.6,103.36];
const groundVehicleMantletRect=[-12.35,-18.2,31.2,36.4];

const groundVehicleIds = Object.keys(groundVehicles);
const groundImages = new Map();
const groundArrivalTravel = 135;
const groundStabilizerTicks=38;
const groundArrivalSeed=new Uint32Array(1);
if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(groundArrivalSeed);
else groundArrivalSeed[0]=Date.now();
let groundArrival=0, groundArrivalEnd=0;
let groundVehicleRoster = [];
let groundArrivals = new WeakMap();
let groundDeaths = new WeakMap();
let groundGunPoses = new WeakMap();

function groundVehicle(unit) {
  return unit && Object.hasOwn(groundVehicles,unit.vehicleId) ? groundVehicles[unit.vehicleId] : null;
}

function groundVehicleArmour(data, profile) {
  const rules=typeof arcadeEncounterBalance==='function'?arcadeEncounterBalance():null;
  const id=groundVehicleIds.find(key=>groundVehicles[key]===data);
  return Math.round(chassisMaxHealth(mediumMechReference,profile)*data.armour*(rules?.vehicles[id]?.armour??1));
}

function groundVehicleWeapon(data) {
  const signature = data.weapon === 'Missile Swarm';
  return [data.weapon, roundVehicleDamage(railMortar[1] * data.attack),
    (signature ? 24 : railMortar[2]) * groundVehicleBlastScale, 999,
    signature ? missileSwarm.category : data.weapon === 'Thunder Missile' ? 1 : 0];
}

function roundVehicleDamage(value) {
  return Math.round(value * 100) / 100;
}

function barrageRocketDamage(total, member) {
  // Cumulative rounding spreads the full budget across all twelve rockets.
  return roundVehicleDamage(roundVehicleDamage(total * (member + 1) / barrageRocketCount) -
    roundVehicleDamage(total * member / barrageRocketCount));
}

function restoreGroundVehicle(unit, profile) {
  const data = groundVehicle(unit);
  if (!data) return false;
  const max = groundVehicleArmour(data, profile);
  if (unit.max !== max) {
    unit.hp = unit.hp <= 0 ? 0 : Math.max(.01, Math.min(max, roundVehicleDamage(max * unit.hp / unit.max)));
    unit.max = max;
  }
  unit.ammo = [999];
  for (const field of ['failedSystems','systemBands','ammoUpgrades','orbitalCharge','orbitalUsed'])
    delete unit[field];
  return true;
}

function combatUnitName(unit) {
  if(unit.objectiveObject&&typeof campaignMissionArt!=='undefined')return missionObjectDefinition(unit.objectiveObject).name;
  const id=unit.vehicleId??unit.aircraftId??unit.enemyUnitId;
  return id ? phase3Forces.enemyUnit(id).name : types[unit.t][0];
}

function battleFactionRelation(one,two){
  if(typeof tutorialBattle!=='undefined'&&tutorialBattle&&typeof campaignTrainingMission==='function'){
    const scenario=campaignTrainingMission();
    const a=campaignFactionRelation(undefined,one.factionId,scenario);
    const b=campaignFactionRelation(undefined,two.factionId,scenario);
    if(a==='neutral'||b==='neutral')return 'neutral';
    if(a&&b)return a===b?'friendly':'hostile';
    return a??b;
  }
  const objective=typeof campaignObjectiveRelation==='function'&&campaignObjectiveRelation(one,two);
  if(objective)return objective;
  if(typeof mode!=='undefined'&&mode==='campaign'&&typeof activeSectorMission==='function'&&typeof campaignFactionRelation==='function')
    return campaignFactionRelation(one.factionId,two.factionId,activeSectorMission());
}

function battleFactionStatus(unit){
  if(unit?.objectiveAsset&&typeof missionObjectiveSide==='function')return missionObjectiveSide(unit)??'';
  if(!unit?.factionId)return '';
  return battleFactionRelation({factionId:undefined},unit)??'';
}

function combatHostile(one,two) {
  if(one===two)return false;
  const relation=battleFactionRelation(one,two);
  if(relation)return relation==='hostile';
  if(one.aircraftId)return aircraftTeamHostile(one,two);
  if(two.aircraftId)return aircraftTeamHostile(two,one);
  if(!one.factionId||!two.factionId)return true;
  return phase3Forces.relationship(one.factionId,two.factionId)==='hostile';
}

function configureGroundOpponent(unit,id) {
  const spec=groundVehicles[id];
  unit.vehicleId=id;
  unit.factionId='crimson-dominion';
  unit.t=spec.seat;
  unit.max=unit.hp=groundVehicleArmour(spec,battleProfile);
  restoreGroundVehicle(unit,battleProfile);
  return unit;
}

const groundEncounterPolicy=Object.freeze({
  campaignWeights:Object.freeze({barrage:Object.freeze([.24,.34,1.05,1.45,2.10])}),
  arcade:Object.freeze({barrage:Object.freeze({battle:2,weight:1.5})}),
  avoidRepeat:Object.freeze(['barrage'])
});

function groundSupportTier(battle) {
  if(battle>=8)return {minimum:2,maximum:4,types:4};
  if(battle>=6)return {minimum:2,maximum:3,types:4};
  if(battle>=3)return {minimum:1,maximum:3,types:3};
  return {minimum:1,maximum:2,types:2};
}

function selectGroundVehicle(eligible,selected,random,weight) {
  const available=eligible.filter(id=>!selected.has(id));
  const repeats=eligible.filter(id=>selected.has(id));
  const duplicate=repeats.length>0&&available.length>0&&random()<.10;
  const pool=!available.length?eligible:duplicate?repeats:available;
  return weight?weightedBalanceChoice(pool,weight,random):pool[Math.floor(random()*pool.length)];
}

function selectEncounterGroundVehicle(eligible,selected,random,weight) {
  const varied=eligible.filter(id=>!selected.has(id)||!groundEncounterPolicy.avoidRepeat.includes(id));
  return selectGroundVehicle(varied.length?varied:eligible,selected,random,weight);
}

function setupGroundOpponents(mode,round,roster,selection='scouter',random=Math.random,fortress=false,supportMaximum=Infinity,planned) {
  if(mode==='ground-test'){
    if(!groundVehicle({vehicleId:selection})||!roster[1])return false;
    configureGroundOpponent(roster[1],selection);
    return true;
  }
  if(fortress||(mode!=='campaign'&&mode!=='arcade'))return false;
  if(mode==='campaign'&&planned){
    for(const {id,faction} of planned)roster.push({...configureGroundOpponent({ai:true,angle:180,power:65,credits:100},id),
      factionId:faction});
    return planned.length>0;
  }
  const {minimum,maximum,types}=groundSupportTier(round);
  const limit=Math.max(minimum,Math.min(maximum,supportMaximum));
  const count=minimum+Math.floor(random()*(limit-minimum+1));
  for(const pilot of roster.slice(1))pilot.factionId??='crimson-dominion';
  const factions=[...new Set(roster.slice(1).filter(unit=>combatHostile(roster[0],unit)).map(unit=>unit.factionId))];
  const arcade=mode==='arcade'?groundEncounterPolicy.arcade:null;
  const eligible=groundVehicleIds.filter((id,index)=>index<types||arcade?.[id]?.battle<=round);
  const useDoctrine=typeof arcadeSupportWeight==='function'&&
    (typeof arcadeEncounterBalance==='function'&&arcadeEncounterBalance()||
      mode==='campaign'&&typeof campaign!=='undefined'&&campaign?.sector);
  const selected=new Set();
  for(let index=0;index<count;index++){
    const faction=factions[index%factions.length]??'crimson-dominion';
    const pool=eligible.filter(id=>phase3Forces.canField(faction,id));
    if(!pool.length)continue;
    const doctrine=id=>useDoctrine?arcadeSupportWeight(id,faction):1;
    const id=arcade?selectEncounterGroundVehicle(pool,selected,random,
      id=>doctrine(id)*(arcade[id]?.weight??1)):
      selectGroundVehicle(pool,selected,random,useDoctrine?doctrine:undefined);
    selected.add(id);
    const vehicle=configureGroundOpponent({ai:true,angle:180,power:65,credits:100},id);
    vehicle.factionId=faction;
    roster.push(vehicle);
  }
  return true;
}

function groundVehicleArrivalOrigin(unit,roster) {
  const direction=unit.x<roster[0].x?-1:1;
  let clearance=direction>0?(typeof missionState!=='undefined'&&missionState ?
    missionDefinition().layout.platformStart-2:W-1)-unit.x:unit.x;
  for(const neighbor of roster){
    if((neighbor.x-unit.x)*direction<=0||(typeof missionState!=='undefined'&&missionState&&neighbor===roster[1]))continue;
    clearance=Math.min(clearance,Math.abs(neighbor.x-unit.x)-deploymentFooting(neighbor)-2);
  }
  const travel=Math.max(0,Math.min(96,clearance-deploymentFooting(unit)));
  return unit.x+direction*travel;
}

function groundVehicleBody(unit) {
  const data=groundVehicle(unit), width=data.width*data.scale, height=data.height*data.scale;
  // The established hull footprint remains the reference for orbital strikes
  // and aircraft clearance. Shells clip the articulated sprite layers below.
  const polygon=[[-width*.51,-height*.04],[-width*.5,-height*.47],[-width*.21,-height*.54],
    [-width*.12,-height*.91],[width*.21,-height*.91],[width*.28,-height*.61],[width*.49,-height*.55],[width*.51,-height*.04]];
  const pose=groundVehicleRenderPose(unit,data,windMotionReduced());
  const tilt=Math.atan(pose.slope)*pose.facing,cos=Math.cos(tilt),sin=Math.sin(tilt);
  const pieces=[polygon.map(([x,y])=>[x*cos-y*sin,x*sin+y*cos])];
  let projectileGeometry;
  return {unit,x:pose.x,y:pose.y,facing:pose.facing,width,height,pieces,scale:1,
    get projectileGeometry(){return projectileGeometry??=groundVehicleProjectileGeometry(unit,data);}};
}

function groundVehicleRenderPose(unit,data,reduced) {
  const arrival=groundArrivals.get(unit);
  const drive=reduced||!arrival?1:clamp(groundArrival/arrival.travel,0,1);
  const origin=arrival?.origin??unit.x;
  const x=unit.x+(origin-unit.x)*(1-drive*drive*(3-2*drive));
  const {y,slope}=drive===1?vehicleTerrainPose(unit):vehicleSupportAt(x,vehicleSupportProfile(unit));
  const stabilizers=reduced||!arrival?1:clamp((groundArrival-arrival.travel)/groundStabilizerTicks,0,1);
  const approach=typeof campaignReinforcementGait==='function'?campaignReinforcementGait(unit):null;
  return {x,y,slope,stabilizers,origin:approach?.origin??origin,facing:aimFacing(unit,unit.angle)};
}

function groundVehicleRecoil(unit,reduced,pod){
  if(reduced||firingVisual?.unit!==unit||(unit.vehicleId==='barrage'&&firingVisual.member%2!==pod))return 0;
  return 17*Math.exp(-firingVisual.age*.2);
}

function groundVehicleMountRect(id,pose){
  return id==='barrage'?[pose.x-42,pose.y-17,100,34]:[pose.x-147.4,pose.y-67,435.5,152.75];
}

function groundVehicleRadarScale(reduced){
  const tick=typeof hazardVisualTick==='number'?hazardVisualTick:0;
  return reduced?1:.65+.35*Math.cos(tick*.047);
}

function groundVehicleLegRect(id) {
  return id==='barrage'?[-25,-65,60,65]:[-30,-75,65,75];
}

function groundVehicleProjectileGeometry(unit,data){
  const id=unit.vehicleId, reduced=windMotionReduced();
  if(!groundVehicleConvexProfiles.has(id))
    groundVehicleConvexProfiles.set(id,Object.fromEntries(Object.entries(groundVehicleHitProfiles[id])
      .map(([layer,sections])=>[layer,sections.map(convexHull)])));
  const profile=groundVehicleConvexProfiles.get(id);
  const {x,y,slope,stabilizers,facing}=groundVehicleRenderPose(unit,data,reduced);
  const scale=data.scale, angle=groundVehicleGunAngle(unit,reduced)+Math.atan(slope)*180/Math.PI;
  const radarScale=profile.radar?groundVehicleRadarScale(reduced):0;
  const recoil=Array.from({length:id==='barrage'?2:1},(_,pod)=>groundVehicleRecoil(unit,reduced,pod));
  const revision=[x,y,slope,facing,stabilizers,angle,radarScale,...recoil];
  const cached=groundVehicleProjectileCache.get(unit);
  if(cached&&revision.every((value,index)=>value===cached.revision[index]))return cached;
  const pieces=[];
  // Compose the same image rectangles, pivots and mirror transforms used by Canvas.
  const add=(sections,[left,top,w,h],dx=0,dy=0,angle=0,sx=1)=>{
    const cos=Math.cos(angle),sin=Math.sin(angle);
    for(const section of sections){
      const polygon=section.map(([u,v])=>{
        const px=(left+w*u/100)*sx,py=top+h*v/100;
        return [dx+px*cos-py*sin,dy+px*sin+py*cos];
      });
      pieces.push(sx<0?polygon.reverse():polygon);
    }
  };
  const [left,top,size,w,h]=data.hull;
  add(profile.hull,[left,top,w*size,h*size]);
  const wheelScale=size*(data.wheelScale||1);
  for(const [wx,wy,r] of data.wheels){
    // The wheel rotates about its centre, so circular collision stays stable.
    add([groundVehicleWheelOutline],[(wx-r)*wheelScale,(wy-r)*wheelScale,2*r*wheelScale,2*r*wheelScale],left,top);
  }
  if(data.turret)add(profile.turret,data.turret);
  if(profile.mantlet)add(profile.mantlet,groundVehicleMantletRect,...data.pivot);
  if(profile.radar)add(profile.radar,groundVehicleRadarRect,-49.4,-173.28,0,radarScale);
  for(let pod=0;pod<recoil.length;pod++){
    const pose=vehicleBarrelPose(unit,angle,facing,pod);
    if(profile.mount)add(profile.mount,groundVehicleMountRect(id,pose));
    const [bx,by,bw,bh]=data.barrel;
    add(profile.barrel,[bx-recoil[pod],by,bw,bh],pose.x,pose.y,pose.rotation);
  }
  data.legs?.forEach(([lx,ly,travel],i)=>{
    add(groundVehicleLegOutline,groundVehicleLegRect(id),lx,ly+stabilizers*travel,0,i?-1:1);
  });
  // Rotation is applied outside the sprite flip in the renderer during arrival.
  const rotation=facing*Math.atan(slope),cos=Math.cos(rotation),sin=Math.sin(rotation);
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const polygon of pieces)for(const vertex of polygon){
    const [px,py]=vertex;
    vertex[0]=px*cos-py*sin;
    vertex[1]=px*sin+py*cos;
    const wx=x+vertex[0]*facing*scale,wy=y+vertex[1]*scale;
    minX=Math.min(minX,wx);minY=Math.min(minY,wy);
    maxX=Math.max(maxX,wx);maxY=Math.max(maxY,wy);
  }
  const geometry={x,y,scale,facing,pieces,bounds:{minX,minY,maxX,maxY},revision};
  groundVehicleProjectileCache.set(unit,geometry);
  return geometry;
}

function vehicleBarrelPose(unit,angle,facing,member) {
  const data=groundVehicle(unit), elevation=facing>0?angle:180-angle;
  const rotation=((data.angleOffset||0)-elevation)*Math.PI/180;
  const x=data.pivot[0]+(unit.vehicleId==='barrage'&&member%2?91:0);
  return {x,y:data.pivot[1],rotation};
}

function groundVehicleMuzzle(unit,angle,facing,member = 0,barrelAngle = angle) {
  const data=groundVehicle(unit);
  const frame=groundVehicleRenderPose(unit,data,windMotionReduced());
  const tilt=Math.atan(frame.slope);
  const pose=vehicleBarrelPose(unit,barrelAngle+tilt*180/Math.PI,facing,member);
  const [tx,ty]=unit.vehicleId==='barrage'&&member>=0 ?
    [37+(Math.floor(member/2)%3)*14,-33+Math.floor(member/6)*17] : data.tip;
  const cos=Math.cos(pose.rotation),sin=Math.sin(pose.rotation);
  const radians=angle*Math.PI/180;
  const x=facing*data.scale*(pose.x+tx*cos-ty*sin);
  const y=data.scale*(pose.y+tx*sin+ty*cos);
  return {x:frame.x+x*Math.cos(tilt)-y*Math.sin(tilt),
    y:frame.y+x*Math.sin(tilt)+y*Math.cos(tilt),
    dx:angle===90?0:Math.cos(radians),dy:-Math.sin(radians)};
}

function loadGroundImage(id,part,priority=0) {
  const path=id+'/'+part;
  if(!groundImages.has(path)){
    const url='./assets/images/ground/'+path+'.png?v='+gameBuild.version;
    const image=typeof loadImage==='function'?loadImage(url,priority).image:Object.assign(new Image(),{src:url});
    groundImages.set(path,image);
  }
  return groundImages.get(path);
}

function groundArrivalRandom() {
  groundArrivalSeed[0]=Math.imul(1664525,groundArrivalSeed[0])+1013904223;
  return groundArrivalSeed[0]/2**32;
}

function groundVehicleVisibleParts(unit) {
  const data=groundVehicle(unit);
  return [data.base,...data.extra,...data.wheels.map((_,i)=>'wheel'+i)];
}

function groundVehicleDeploymentImages() {
  return groundVehicleRoster.flatMap(unit=>{
    const data=groundVehicle(unit);
    const images=groundVehicleVisibleParts(unit).map(part=>loadGroundImage(unit.vehicleId,part));
    if(data.legs)images.push(loadGroundImage('shared','leg'));
    if(unit.hp<=0&&unit.vehicleId!=='barrage')images.push(loadGroundImage(unit.vehicleId,'wreck'));
    return images;
  });
}

function prepareGroundVehicles(roster, restored=false, random=groundArrivalRandom) {
  groundDeaths=new WeakMap();
  groundGunPoses=new WeakMap();
  groundVehicleRoster=roster.filter(unit=>groundVehicle(unit));
  groundArrivals=new WeakMap();
  groundArrival=0;
  groundArrivalEnd=0;
  for(const unit of groundVehicleRoster){
    if(!restored){
      const origin=groundVehicleArrivalOrigin(unit,roster);
      const travel=groundArrivalTravel/(.75+.25*random());
      groundArrivals.set(unit,{origin,travel});
      groundArrivalEnd=Math.max(groundArrivalEnd,Math.ceil(travel+groundStabilizerTicks));
    }
  }
  groundVehicleDeploymentImages();
  for(const unit of groundVehicleRoster){
    if(unit.vehicleId!=='barrage')loadGroundImage(unit.vehicleId,'wreck',2);
  }
  if(groundVehicleRoster.length)for(let i=0;i<8;i++)loadGroundImage('shared','debris-'+i,2);
}

function groundDeploymentPending() {
  return groundArrival<groundArrivalEnd;
}

function tickGroundVehicles() {
  if(groundDeploymentPending())groundArrival=windMotionReduced()?groundArrivalEnd:groundArrival+1;
  const reduced=windMotionReduced();
  for(const unit of units){
    if(!mobileGroundVehicle(unit)||unit.objectiveEscaped)continue;
    const arrival=groundArrivals.get(unit);
    if(!arrival||groundArrival>=arrival.travel)tickVehicleTerrain(unit,reduced);
  }
  for(const unit of groundVehicleRoster){
    const pose=groundGunPoses.get(unit);
    if(pose){
      const elapsed=++pose.age;
      if((!pose.waiting&&elapsed>=groundVehicleReturnTicks+groundVehicleRecoilTicks)||unit.hp<=0)
        groundGunPoses.delete(unit);
    }
    const data=groundVehicle(unit), state=groundDeaths.get(unit);
    if(!data||!state)continue;
    state.age++;
    while(state.stage<data.stages.length&&state.age>=data.stages[state.stage]){
      const part=state.stage++;
      const muzzle=groundVehicleMuzzle(unit,unit.angle,aimFacing(unit,unit.angle),part%2);
      const frame=groundVehicleRenderPose(unit,data,reduced);
      const x=unit.vehicleId==='barrage'&&part>0?muzzle.x:frame.x+(part-1)*12*groundVehicleScale;
      const y=unit.vehicleId==='barrage'&&part>0?muzzle.y:frame.y-data.height*data.scale*.4;
      effects.push({x,y,w:0,r:(27+part*4)*groundVehicleScale,age:0,life:39,profile:weaponProfiles['Rail Mortar']});
      if(part===0&&unit.vehicleId==='scouter'&&!windMotionReduced())state.parts.push({
        part:'radar',x:frame.x-12*groundVehicleScale,y:frame.y-data.height*data.scale*.91,vx:-1.1*groundVehicleScale,vy:-3.1*groundVehicleScale,spin:.09,rotation:0
      });
      if(!windMotionReduced())for(let i=0;i<7;i++){
        const seed=(part*17+i*29)*2.399;
        state.parts.push({part:'debris-'+i,x,y,vx:Math.cos(seed)*1.6*groundVehicleScale,vy:(-1.5-Math.abs(Math.sin(seed))*2.4)*groundVehicleScale,
          spin:Math.sin(seed)*.13,rotation:seed});
      }
    }
    for(const bit of state.parts){
      const floor=ground(bit.x)-2*groundVehicleScale;
      if(bit.settled&&Math.abs(floor-bit.y)<1)continue;
      if(bit.settled){bit.settled=false;bit.vx=bit.vy=bit.spin=0;}
      bit.vy+=.1*groundVehicleScale;bit.x+=bit.vx;bit.y+=bit.vy;bit.rotation+=bit.spin;
      const contact=ground(bit.x)-2*groundVehicleScale;
      if(bit.y>=contact){bit.y=contact;if(bit.vy>.55*groundVehicleScale){bit.vy*=-.22;bit.vx*=.45;bit.spin*=.45;}else bit.settled=true;}
    }
  }
}

function recordGroundVehicleLoss(unit) {
  if(groundVehicle(unit))groundDeaths.set(unit,{age:0,stage:0,parts:[]});
}

function groundGunFired(unit) {
  groundGunPoses.set(unit,{angle:unit.angle,age:0,waiting:unit.vehicleId==='barrage'});
}

function finishGroundGunSalvo(unit) {
  const pose=groundGunPoses.get(unit);
  if(pose?.waiting){
    pose.waiting=false;
    pose.age=groundVehicleRecoilTicks;
  }
}

function easeGroundGun(from,to,t) {
  return from+(to-from)*t*t*(3-2*t);
}

function groundVehicleGunAngle(unit, reduced) {
  if(unit.hp<=0)return unit.angle;
  const rest=aimFacing(unit,unit.angle)>0?0:180;
  const aim=typeof enemyAim!=='undefined'&&enemyAim?.unit===unit?enemyAim:null;
  if(aim)return reduced?unit.angle:easeGroundGun(aim.from,unit.angle,clamp(aim.age/aim.duration,0,1));
  const pose=groundGunPoses.get(unit);
  if(!pose)return rest;
  if(pose.waiting||pose.age<groundVehicleRecoilTicks)return pose.angle;
  return reduced?rest:easeGroundGun(pose.angle,rest,clamp((pose.age-groundVehicleRecoilTicks)/groundVehicleReturnTicks,0,1));
}

function drawGroundVehicle(ctx,unit) {
  const id=unit.vehicleId, data=groundVehicles[id], death=groundDeaths.get(unit);
  const reduced=windMotionReduced();
  const {x,y,slope,stabilizers,origin,facing}=groundVehicleRenderPose(unit,data,reduced), scale=data.scale;
  const image=(part)=>loadGroundImage(id,part);
  const draw=(img,left,top,width,height,mask)=>{
    if(!img.complete||!img.naturalWidth)return;
    if(typeof paintFactionLayer==='function')paintFactionLayer(ctx,img,mask,left,top,width??img.naturalWidth,height??img.naturalHeight);
    else ctx.drawImage(img,left,top,width??img.naturalWidth,height??img.naturalHeight);
  };
  ctx.save();
  ctx.translate(x,y);
  if(slope)ctx.rotate(Math.atan(slope));
  ctx.scale(facing*scale,scale);
  if(unit.hp<=0&&(!death||death.age>=data.deathTicks||reduced)){
    const wreck=image(id==='barrage'?'wreck-hull':'wreck');
    if(wreck.naturalWidth){
      const height=data.wreckWidth*wreck.naturalHeight/wreck.naturalWidth;
      const sink=id==='barrage'?height*(1-268/313):0;
      draw(wreck,-data.wreckWidth/2,-height+sink,data.wreckWidth,height,'wreck');
    }
    if(id==='barrage')for(let i=0;i<2;i++){
      const pose=vehicleBarrelPose(unit,unit.angle,facing,i);
      ctx.save();ctx.translate(pose.x+(i?42:-42),pose.y+30);ctx.rotate(i?.74:.32);
      draw(image('wreck-pod'+i),...data.barrel,'plate');ctx.restore();
    }
  }else{
    if(death){const age=death.age/60;ctx.rotate(Math.sin(age*36)*.025*Math.exp(-age));}
    const [left,top,size,width,height]=data.hull;
    const base=image(data.base);
    if(base.complete&&!base.naturalWidth){
      ctx.strokeStyle='#efba72';ctx.lineWidth=4;
      ctx.strokeRect(-data.width/2,-data.height,data.width,data.height);
    }
    ctx.save();
    ctx.translate(left,top);ctx.scale(size,size);
    draw(base,0,0,width,height,'vehicle');
    const factor=data.wheelScale||1;
    data.wheels.forEach(([wx,wy,r],i)=>{
      ctx.save();ctx.translate(wx*factor,wy*factor);
      ctx.rotate(facing*(x-origin)/(r*factor*size*scale));
      draw(image('wheel'+i),-r*factor,-r*factor,2*r*factor,2*r*factor);ctx.restore();
    });
    ctx.restore();
    const lift=id==='rampart'&&death?Math.sin(Math.PI*clamp(death.age/data.deathTicks,0,1))*48:0;
    const tilt=id==='rampart'&&death?clamp(death.age/data.deathTicks,0,1)*.25:0;
    ctx.save();
    if(lift||tilt){
      const [tx,ty]=data.turret;
      ctx.translate(tx+110,ty+95-lift);ctx.rotate(tilt);ctx.translate(-tx-110,-ty-95);
    }
    const angle=groundVehicleGunAngle(unit,reduced)+Math.atan(slope)*180/Math.PI;
    for(let pod=0;pod<(id==='barrage'?2:1);pod++){
      const pose=vehicleBarrelPose(unit,angle,facing,pod);
      if(id==='barrage')draw(image('mount'),...groundVehicleMountRect(id,pose),'limb');
      ctx.save();ctx.translate(pose.x,pose.y);
      const detach=id==='barrage'&&death?clamp((death.age-(pod?49:19))/39,0,1):0;
      if(detach)ctx.translate((pod?42:-42)*detach,-48*Math.sin(Math.PI*detach)+30*detach);
      const slump=id==='thunderbolt'&&death?clamp(death.age/54,0,1)*.48:0;
      ctx.rotate(pose.rotation*(1-detach)+detach*(pod?.32:-.10)+slump);
      const barrel=data.barrel;
      const travel=groundVehicleRecoil(unit,reduced,pod);
      draw(image(id==='barrage'?'pod':'barrel'),barrel[0]-travel,barrel[1],barrel[2],barrel[3],id==='barrage'?'plate':'limb');
      ctx.restore();

      if(id==='thunderbolt')draw(image('mount'),...groundVehicleMountRect(id,pose),'limb');
    }
    if(data.turret)draw(image('turret'),...data.turret,'plate');
    if(id==='rampart')draw(image('mantlet'),data.pivot[0]+groundVehicleMantletRect[0],data.pivot[1]+groundVehicleMantletRect[1],
      ...groundVehicleMantletRect.slice(2));
    if(id==='scouter'&&!death){
      ctx.save();ctx.translate(-49.4,-173.28);ctx.scale(groundVehicleRadarScale(reduced),1);
      draw(image('radar'),...groundVehicleRadarRect);ctx.restore();
    }
    ctx.restore();
    data.legs?.forEach(([lx,ly,travel],i)=>{
      ctx.save();ctx.translate(lx,ly+stabilizers*travel);ctx.scale(i?-1:1,1);
      draw(loadGroundImage('shared','leg'),...groundVehicleLegRect(id));
      ctx.restore();
    });
  }
  ctx.restore();
  if(unit.hp<=0&&(!death||death.age>=data.deathTicks||reduced)&&typeof drawWreckCombustion==='function'){
    const width=data.wreckWidth*scale;
    drawWreckCombustion(ctx,x,y-data.height*scale*.42,width*.52);
    if(id==='rampart'||id==='barrage'||id==='thunderbolt')
      drawWreckCombustion(ctx,x-facing*width*.20,y-data.height*scale*.62,width*.30);
  }
  if(unit.hp>0&&firingVisual?.unit===unit&&firingVisual.age<16)drawWeaponDischarge(firingVisual);
  for(const bit of death?.parts??[]){
    ctx.save();ctx.translate(bit.x,bit.y);ctx.rotate(bit.rotation);
    ctx.scale(groundVehicleScale,groundVehicleScale);
    if(bit.part==='radar')draw(image('radar'),-15,-12,30,24);
    else draw(loadGroundImage('shared',bit.part),-4,-3,8,6);
    ctx.restore();
  }
}
