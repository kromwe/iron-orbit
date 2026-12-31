'use strict';

// Layer registration and crash profiles come from the approved aircraft previews.
const combatAircraft = Object.freeze({
  talon:{evade:.25,width:108,source:[619,384],stride:[180,215],speed:[2.35,2.85],cruiseY:[132,156],health:30,damage:6,
    engines:[[407,131],[542,186]],weapon:[12,370],crash:[129,167,.42,1],profile:'Precision Shell'},
  wraith:{evade:.20,width:125,source:[780,362],stride:[155,190],speed:[2.10,2.60],cruiseY:[136,161],health:38,damage:9,
    engines:[[511,61],[605,92]],weapon:[25,345],crash:[159,147,.85,1.1],profile:'Thunder Missile'},
  harbinger:{evade:.05,width:149,source:[886,355],stride:[132,157],speed:[1.85,2.30],cruiseY:[141,165],health:48,damage:12,
    engines:[[358,45],[453,71],[599,108],[699,144]],weapon:[165,325],crash:[213,105,.22,1.6],profile:'Rail Mortar'},
  viper:{evade:.15,width:112,source:[732,425],stride:[72,124],speed:[1.10,1.60],cruiseY:[180,211],health:34,damage:8,
    rotor:[365,43],weapon:[99,371],crash:[123,69,.20,1],profile:'Thunder Missile'}
});
const combatAircraftIds = Object.keys(combatAircraft);
const aircraftSupportWeights = Object.freeze({viper:50,talon:25,wraith:15,harbinger:10});
const aircraftSupportRules = Object.freeze({firstRound:2,chance:.35,minimumCooldown:3,maximumCooldown:5});
// Logical battlefield distances measured from the aircraft center.
const fixedWingRun = Object.freeze({
  talon:{turnDistance:110,minFire:105,maxFire:1000},
  wraith:{turnDistance:122,minFire:115,maxFire:1000},
  harbinger:{turnDistance:145,minFire:135,maxFire:1000}
});
const aircraftBankTicks=24;
const aircraftCrashLimit = 4;
let aircraftSupport = {active:null, wrecks:[], checkedRound:0, nextRound:aircraftSupportRules.firstRound};
let aircraftAction = null;
let aircraftEvasion = null;
let fortressAircraftWithdrawal = null;
let fortressWithdrawalDirection = null;

function resetAircraftSupport(saved) {
  aircraftAction = null;
  aircraftEvasion = null;
  fortressAircraftWithdrawal = null;
  fortressWithdrawalDirection = null;
  aircraftSupport = saved ?? {active:null, wrecks:[], checkedRound:0, nextRound:aircraftSupportRules.firstRound};
}

function validAircraftSupport(saved, world, profile, round, operation) {
  if (saved === undefined) return true;
  const integer = value => Number.isInteger(value) && value >= 0;
  const point = (x,y) => Number.isFinite(x) && x >= -180 && x <= W+180 &&
    Number.isFinite(y) && y >= 0 && y <= H;
  if (!Number.isInteger(round)||round<1||!saved || !Number.isInteger(saved.checkedRound) || saved.checkedRound<0 || saved.checkedRound>round ||
      !integer(saved.nextRound) || saved.nextRound>round+aircraftSupportRules.maximumCooldown ||
      !Array.isArray(saved.wrecks) || saved.wrecks.length>aircraftCrashLimit) return false;
  const unit = saved.active;
  if (unit !== null) {
    const spec = Object.hasOwn(combatAircraft,unit?.aircraftId) && combatAircraft[unit.aircraftId];
    const scale=unit?.armourScale??1;
    if(!Number.isFinite(scale)||scale<.25||scale>3||(scale!==1&&operation!=='arcade'))return false;
    if (!spec || !hasAtmosphericWind(world) || !point(unit.x,unit.y) ||
        ![-1,1].includes(unit.facing) || (unit.travelDirection!==undefined&&![-1,1].includes(unit.travelDirection)) || !phase3Forces.faction(unit.factionId) ||
        unit.ai !== true || !Number.isFinite(unit.pitch) || Math.abs(unit.pitch)>.5 ||
        !integer(unit.legs) || unit.legs>round ||
        (unit.runPhase!==undefined&&(!fixedWingRun[unit.aircraftId]||!['approach','departure'].includes(unit.runPhase))) ||
        (unit.runTarget!==undefined&&(!fixedWingRun[unit.aircraftId]||!Number.isInteger(unit.runTarget)||unit.runTarget<0||unit.runTarget>=9)) ||
        (unit.sortieRound!==undefined&&(!integer(unit.sortieRound)||unit.sortieRound>round)) ||
        (typeof validTacticalThreat==='function'&&!validTacticalThreat(unit,9,round)) ||
        unit.max !== Math.round(spec.health*combatProfiles[profile].healthMultiplier*scale) ||
        !Number.isFinite(unit.hp) || unit.hp<=0 || unit.hp>unit.max) return false;
  }
  return saved.wrecks.every(wreck => {
    const spec = Object.hasOwn(combatAircraft,wreck?.aircraftId) && combatAircraft[wreck.aircraftId];
    return spec && point(wreck.fromX,wreck.fromY) && Number.isFinite(wreck.x) && wreck.x>=0 && wreck.x<W &&
      (wreck.factionId===undefined || Boolean(phase3Forces.faction(wreck.factionId))) &&
      [1,-1].includes(wreck.facing) && integer(wreck.ticks) && wreck.ticks<=spec.crash[0]+240 &&
      (wreck.id===undefined || (integer(wreck.id)&&wreck.id>0)) &&
      (wreck.salvagePilot===undefined || (integer(wreck.salvagePilot)&&wreck.salvagePilot<8&&integer(wreck.id)));
  });
}

function aircraftHeight(spec) { return spec.width * spec.source[1] / spec.source[0]; }

function aircraftBankPose(unit) {
  const action=aircraftAction;
  const progress=action?.unit===unit&&action.phase==='turn'?clamp(action.tick/aircraftBankTicks,0,1):0;
  return {yaw:Math.cos(Math.PI*progress*progress*(3-2*progress)),
    pitch:unit.pitch+.09*Math.sin(Math.PI*progress)};
}

function aircraftMuzzle(unit, facing = unit.facing) {
  const spec = combatAircraft[unit.aircraftId];
  const scale = spec.width / spec.source[0];
  // The supplied jet and rotor bodies point left at the source orientation.
  const ux = (spec.weapon[0]-spec.source[0]/2)*scale*-facing;
  const uy = (spec.weapon[1]-spec.source[1]/2)*scale;
  const cos = Math.cos(unit.pitch), sin = Math.sin(unit.pitch);
  return [unit.x+ux*cos-uy*sin,unit.y+ux*sin+uy*cos];
}

function aircraftCollisionBody() {
  const unit = aircraftSupport.active;
  if (!unit || unit.x<0 || unit.x>=W) return null;
  const spec = combatAircraft[unit.aircraftId], height = aircraftHeight(spec), width = spec.width;
  // Fuselage and wing/rotor roots, excluding exhaust and the translucent rotor tips.
  const outline = unit.aircraftId==='viper' ?
    [[-.48,.62],[-.29,.45],[.06,.34],[.24,.42],[.44,.50],[.47,.61],[.10,.80],[-.22,.83]] :
    [[-.47,.57],[-.28,.44],[-.1,.25],[.25,.24],[.48,.39],[.46,.62],[.12,.80],[-.21,.86]];
  // Register the collision outline to the same bank and mirror as the drawing.
  const {yaw,pitch}=aircraftBankPose(unit),cos=Math.cos(pitch),sin=Math.sin(pitch);
  const rotated=outline.map(([u,v])=>{
    const x=u*width*-unit.facing*Math.sign(yaw||1)*(.12+.88*Math.abs(yaw)),y=(v-.5)*height;
    return [x*cos-y*sin,x*sin+y*cos];
  });
  const halfHeight=Math.max(...rotated.map(([,y])=>Math.abs(y)))+1;
  return {unit,x:unit.x,y:unit.y+halfHeight,facing:1,width:width+height*.3,height:2*halfHeight,
    pieces:[convexHull(rotated.map(([x,y])=>[x,y-halfHeight]))]};
}

function aircraftTeamHostile(unit, target) {
  if (unit===target) return false;
  const relation=typeof battleFactionRelation==='function'?battleFactionRelation(unit,target):undefined;
  if(relation)return relation==='hostile';
  if (target.factionId) return phase3Forces.relationship(unit.factionId,target.factionId)==='hostile';
  return !target.ai;
}

function aircraftHudBottom() {
  return (typeof tacticalHUD==='undefined'?49:tacticalHUD.top+tacticalHUD.height)/battlefieldProjection();
}

const viperRotorRadius=480;
const viperRotorBladeHeight=66;
const viperRotorSeparation=55;

function aircraftVisualHalfWidth(spec) {
  return spec.rotor ? Math.max(spec.width/2,
    (viperRotorRadius+Math.abs(spec.rotor[0]-spec.source[0]/2))*spec.width/spec.source[0]) : spec.width/2;
}

function aircraftVisualTop(spec) {
  return spec.rotor ? Math.max(aircraftHeight(spec)/2,
    (spec.source[1]/2-spec.rotor[1]+(viperRotorRadius+viperRotorBladeHeight/2)*.20)*spec.width/spec.source[0]) :
    aircraftHeight(spec)/2;
}

function aircraftVisualBounds(spec,x,y,pitch=0) {
  const half=aircraftVisualHalfWidth(spec), top=aircraftVisualTop(spec), bottom=aircraftHeight(spec)/2;
  const sin=Math.sin(pitch), cos=Math.cos(pitch);
  const corners=[[-half,-top],[half,-top],[half,bottom],[-half,bottom]];
  const xs=corners.map(([dx,dy])=>dx*cos-dy*sin), ys=corners.map(([dx,dy])=>dx*sin+dy*cos);
  const left=Math.min(...xs), upper=Math.min(...ys);
  return {x:x+left,y:y+upper,width:Math.max(...xs)-left,height:Math.max(...ys)-upper};
}

function aircraftVisualOverlap(box,other,pad=0) {
  return box.x<other.x+other.width+pad&&box.x+box.width+pad>other.x&&
    box.y<other.y+other.height+pad&&box.y+box.height+pad>other.y;
}

function aircraftMinimumCenter(spec) {
  return aircraftHudBottom()+6+aircraftVisualTop(spec);
}

function aircraftStopObstacles(unit,bodies) {
  return bodies.filter(body=>body.unit!==unit).map(body=>{
    const scale=body.scale||1;
    const width=(body.width||mechSpriteWidths[body.type])*scale;
    const height=(body.height||mechSpriteHeight)*scale;
    return {x:body.x-width/2,y:body.y-height,width,height};
  });
}

function aircraftCanStop(spec,x,y,obstacles) {
  const box=aircraftVisualBounds(spec,x,y);
  return box.x>=6&&box.x+box.width<=W-6&&box.y>=aircraftHudBottom()+6&&
    box.y+box.height<=H-5&&!obstacles.some(other=>aircraftVisualOverlap(box,other,5));
}

function aircraftClearanceCeiling(x, spec, bodies) {
  const half = aircraftVisualHalfWidth(spec);
  const clearance=aircraftHeight(spec)*.51+16;
  let ceiling = Math.min(ground(x-half),ground(x),ground(x+half))-clearance;
  for (const body of bodies) {
    const scale=body.scale||1;
    const width=(body.width||mechSpriteWidths[body.type])*scale;
    if (Math.abs(body.x-x)>half+width/2+14) continue;
    const obstacle=body.y-(body.height||mechSpriteHeight)*scale;
    ceiling=Math.min(ceiling,obstacle-aircraftHeight(spec)*.51-7);
  }
  return ceiling-4;
}

function planAircraftRoute(fromX, toX, fromY, spec, cruiseY, bodies, departing=false) {
  // Two passes make a slope-limited local envelope: ascend before obstacles and descend afterward.
  const segments=Math.max(1,Math.ceil(Math.abs(toX-fromX)/3));
  const step=(toX-fromX)/segments;
  const lookAhead=48;
  const lead=Math.ceil(lookAhead/Math.max(1,Math.abs(step)));
  const gradient=.48*Math.max(1,Math.abs(step));
  const points=Array.from({length:segments+1+2*lead},(_,i)=>{
    const x=fromX+(i-lead)*step;
    return Math.min(cruiseY,aircraftClearanceCeiling(x,spec,bodies));
  });
  if (Number.isFinite(fromY)) points[lead]=Math.min(fromY,points[lead]);
  for(let i=1;i<points.length;i++)points[i]=Math.min(points[i],points[i-1]+gradient);
  for(let i=points.length-2;i>=0;i--)points[i]=Math.min(points[i],points[i+1]+gradient);
  const route=points.slice(lead,lead+segments+1);
  const upperLimit=departing?-H:aircraftMinimumCenter(spec);
  return route.every(y=>y>=upperLimit) ? route : null;
}

function aircraftRoutePose(action, progress) {
  const position=progress*(action.route.length-1);
  const index=Math.min(action.route.length-2,Math.floor(position));
  const y=action.route[index]+(action.route[index+1]-action.route[index])*(position-index);
  const x=action.from+(action.to-action.from)*progress;
  const tangent=action.route[Math.min(action.route.length-1,index+4)]-action.route[Math.max(0,index-3)];
  const spec=combatAircraft[action.unit.aircraftId];
  const limit=aircraftBankLimit(x,y,spec,action.bodies);
  return {x,y,pitch:clamp(tangent*.021,-limit,limit)*Math.sign(action.to-action.from)};
}

function aircraftBankLimit(x,y,spec,bodies) {
  const headroom=y-aircraftMinimumCenter(spec);
  const groundRoom=aircraftClearanceCeiling(x,spec,bodies)-y;
  return clamp(Math.min(headroom,groundRoom)/aircraftVisualHalfWidth(spec),0,.24);
}

function spawnCombatAircraft(id, profile, width, factionId='crimson-dominion', travelDirection=-1) {
  const spec=combatAircraft[id];
  const rules=typeof arcadeEncounterBalance==='function'?arcadeEncounterBalance():null;
  const base=spec.health*combatProfiles[profile].healthMultiplier;
  const scale=rules?.aircraft[id]?.armour??1;
  const max=Math.round(base*scale);
  return {aircraftId:id,hp:max,max,factionId,ai:true,facing:travelDirection,travelDirection,
    ...(scale!==1?{armourScale:scale}:{}),
    x:travelDirection<0?width+spec.width*.55:-spec.width*.55,y:spec.cruiseY[0],pitch:0,legs:0};
}

function aircraftBetween([min,max], random) {
  return min+random()*(max-min);
}

function reachableCruiseY(x, preferred) {
  // Estimate the highest possible shot from the neutral left deployment lane.
  // Only altitude is adjusted, independent of combatants or the flight destination.
  const range=Math.max(0,clamp(x,0,W-25)-100);
  const speed=100*projectileTuning.speedPerPower;
  const startY=ground(65)-75;
  let highest=Infinity;
  for(let ticks=20;ticks<=150;ticks+=2){
    const horizontal=range/ticks+Math.abs(wind)*(ticks+1)/2;
    if(horizontal>=speed)continue;
    const height=startY-Math.sqrt(speed**2-horizontal**2)*ticks+gravity*ticks*(ticks+1)/2;
    highest=Math.min(highest,height);
  }
  return Number.isFinite(highest)?Math.max(preferred,highest+12):preferred;
}

function fixedWingEntryDirection(targetX,width,random){
  if(targetX<width/3)return -1;
  if(targetX>width*2/3)return 1;
  return random()<.5?-1:1;
}

function fixedWingTarget(unit){
  if(unit.runTarget!==undefined){
    const target=units[unit.runTarget];
    return target?.hp>0&&aircraftTeamHostile(unit,target)?target:null;
  }
  const targets=units.filter(target=>target.hp>0&&aircraftTeamHostile(unit,target));
  if(typeof factionTargetScore==='function'&&unit.factionId)
    targets.sort((a,b)=>factionTargetScore(unit,b)-factionTargetScore(unit,a));
  return targets[0]??null;
}

function fixedWingDeparture(unit,spec,random){
  const to=unit.travelDirection<0?W+spec.width*.55:-spec.width*.55;
  const bodies=collisionBodies().filter(body=>!body.unit?.aircraftId);
  const cruise=aircraftBetween(spec.cruiseY,random);
  const altitude=reachableCruiseY(to,cruise);
  // A blocked retreat may climb above the combat band. The same terrain and
  // hull clearance constraints still apply while it leaves the battlefield.
  const route=planAircraftRoute(unit.x,to,unit.y,spec,altitude,bodies)??
    planAircraftRoute(unit.x,to,unit.y,spec,altitude,bodies,true);
  if(!route)return null;
  return {unit,from:unit.x,to,route,bodies,departing:true,tick:0,phase:'flight',
    duration:Math.max(36,Math.ceil(Math.abs(to-unit.x)/aircraftBetween(spec.speed,random)))};
}

function nextAircraftAction(unit, spec, random) {
  const airborne=unit.legs>0;
  const viper=unit.aircraftId==='viper';
  const direction=unit.travelDirection??-1;
  const run=unit.runPhase&&fixedWingRun[unit.aircraftId];
  const target=run?fixedWingTarget(unit):null;
  const distanceAhead=target?(target.x-unit.x)*direction:0;
  if(run&&(unit.runPhase==='departure'||!target||airborne&&distanceAhead<=run.turnDistance+8)){
    unit.runPhase='departure';
    return fixedWingDeparture(unit,spec,random);
  }
  const exit=direction<0?-spec.width*.55:W+spec.width*.55;
  const distance=aircraftBetween(spec.stride,random);
  const margin=aircraftVisualHalfWidth(spec)+7;
  let to;
  if(!airborne){
    const inset=margin+aircraftBetween([15,32],random);
    to=direction<0?W-inset:inset;
  }
  else if(viper){
    // Choose a loiter position independently of combat contacts, then take one bounded step.
    const waypoint=aircraftBetween([82,W-82],random);
    to=clamp(waypoint,unit.x-distance,unit.x+distance);
  }else {
    to=unit.x+direction*distance;
    // Finish crossing the screen at cruising speed, then clear the hull past the edge.
    if(run)to=unit.x+direction*Math.min(distance,distanceAhead-run.turnDistance);
    else if(direction<0?to<=margin:to>=W-margin)to=exit;
  }
  const departing=!viper&&to===exit;
  const preferredY=aircraftBetween(spec.cruiseY,random);
  const bodies=collisionBodies().filter(body=>!body.unit?.aircraftId);
  const from=unit.x, fromY=airborne?unit.y:undefined;
  const planned=(target,route,leaving=false)=>({unit,from,to:target,route,bodies,departing:leaving,tick:0,
    duration:Math.max(36,Math.ceil(Math.abs(target-from)/aircraftBetween(spec.speed,random))),phase:'flight'});
  if(departing){
    const route=planAircraftRoute(from,to,fromY,spec,reachableCruiseY(to,preferredY),bodies);
    if(route)return planned(to,route,true);
  }

  const obstacles=aircraftStopObstacles(unit,bodies);
  const found=new Set();
  const travel=Math.sign(to-from)||direction;
  const shifts=airborne?[0,-18,18,-36,36,-54,54,-72,72,-96,-120,-144,-168,-192]:[0,-18,18,-36,36,-54,54,-72,72];
  const left=!airborne&&direction<0?W-149:margin;
  const right=!airborne&&direction>0?149:W-margin;
  const candidates=shifts.map(shift=>({x:to+shift*travel}));
  if(airborne){
    const forward=viper?travel:direction;
    candidates.push({x:from+18*forward},{x:from+9*forward});
    if(viper)candidates.push({x:from});
    // A genuine terrain or hull obstruction can require backing out of the
    // lane before the next pass. Try the alternate lane in this action.
    else for(const distance of [24,45,72,102])candidates.push({x:from-direction*distance,retreat:true});
  }
  for(const candidate of candidates){
    const x=clamp(candidate.x,left,right),advance=(x-from)*direction;
    if(run&&airborne&&candidate.retreat)continue;
    if(run&&airborne&&advance>distanceAhead-run.turnDistance)continue;
    if(found.has(x)||(airborne&&(Math.abs(x-from)>spec.stride[1]||
        (!viper&&(candidate.retreat?advance>-8:advance<8)))))continue;
    found.add(x);
    const reachable=reachableCruiseY(x,0);
    const high=Math.max(reachable,aircraftMinimumCenter(spec));
    const low=Math.max(reachable,spec.cruiseY[1]);
    const altitudes=new Set();
    for(const rise of [0,-16,16,-32,32,-48,48,-64,64]){
      const request=clamp(preferredY+rise,high,low);
      if(altitudes.has(request))continue;
      altitudes.add(request);
      const route=planAircraftRoute(from,x,fromY,spec,request,bodies);
      if(route&&aircraftCanStop(spec,x,route.at(-1),obstacles))return planned(x,route);
    }
  }
  return null;
}

function cancelFortressAircraftAttacks(){
  if(aircraftAction?.departing)
    fortressWithdrawalDirection=Math.sign(aircraftAction.to-aircraftAction.unit.x)||aircraftAction.unit.facing;
  aircraftAction=null;
  aircraftEvasion=null;
}

function beginFortressAircraftWithdrawal(){
  const unit=aircraftSupport.active;
  if(unit){
    const spec=combatAircraft[unit.aircraftId];
    const nearest=unit.x<W/2?-1:1;
    const direction=fortressWithdrawalDirection??(unit.aircraftId==='viper'||!unit.legs?nearest:
      (unit.runPhase?-unit.travelDirection:(unit.travelDirection??unit.facing)));
    const edge=direction<0?-spec.width:W+spec.width;
    const distance=Math.max(0,direction*(edge-unit.x));
    if(unit.x>=-spec.width&&unit.x<=W+spec.width){
      const bodies=collisionBodies().filter(body=>body.unit!==unit);
      const route=planAircraftRoute(unit.x,edge,unit.y,spec,Math.min(unit.y,130),bodies);
      fortressAircraftWithdrawal={unit,from:unit.x,to:edge,y:unit.y,route,bodies,direction,age:0,
        climb:route?Math.ceil(Math.max(0,unit.y-route[0])/2.6):26,
        duration:clamp(Math.ceil(distance/8)+36,48,185),yaw:unit.facing===direction?0:1,pitch:unit.pitch};
    }
    if(typeof invalidateTacticalTarget==='function')invalidateTacticalTarget(unit);
  }
  aircraftSupport.active=null;
  cancelFortressAircraftAttacks();
}

function tickFortressAircraftWithdrawal(){
  const retreat=fortressAircraftWithdrawal;
  if(!retreat||paused)return;
  retreat.age++;
  const {unit}=retreat;
  if(retreat.age<=retreat.climb){
    const t=retreat.age/retreat.climb;
    const ceiling=retreat.route?.[0]??Math.min(retreat.y,96);
    unit.y=retreat.y+(ceiling-retreat.y)*t*t*(3-2*t);
    return;
  }
  const progress=Math.min(1,(retreat.age-retreat.climb)/retreat.duration);
  const ease=progress**1.35;
  if(retreat.route)Object.assign(unit,aircraftRoutePose(retreat,ease));
  else {unit.x=retreat.from+(retreat.to-retreat.from)*ease;unit.pitch=0;}
  unit.pitch=windMotionReduced()?0:unit.pitch+retreat.pitch*(1-progress)*.25-
    retreat.direction*Math.sin(Math.PI*progress)*.05;
  if(progress===1)fortressAircraftWithdrawal=null;
}

function activeAircraftThreat() {
  const aircraft=aircraftSupport.active;
  return Boolean(aircraft&&units.some(unit=>unit.hp>0&&!unit.ai&&aircraftTeamHostile(aircraft,unit)));
}

function aircraftOnlyOpposition() {
  return activeAircraftThreat()&&!units.some(unit=>unit.ai&&unit.hp>0&&(typeof combatHostile!=='function'||combatHostile(units[0],unit)));
}

function encounterAircraftPool(battle) {
  if(battle<3)return [];
  if(battle<6)return ['viper','talon'];
  if(battle<8)return ['viper','talon','wraith'];
  return combatAircraftIds;
}

function selectAircraftSupport(pool, factionId, random) {
  const eligible=Object.entries(aircraftSupportWeights).filter(([id])=>
    pool.includes(id)&&phase3Forces.canField(factionId,id));
  if(!eligible.length)return null;
  if(typeof arcadeSupportWeight==='function'&&(typeof arcadeEncounterBalance==='function'&&arcadeEncounterBalance()||
    typeof mode==='string'&&mode==='campaign'&&typeof campaign!=='undefined'&&campaign?.sector)){
    return weightedBalanceChoice(eligible,([id,weight])=>weight*arcadeSupportWeight(id,factionId),random)?.[0];
  }
  let ticket=random()*eligible.reduce((total,[,weight])=>total+weight,0);
  for(const [id,weight] of eligible){
    ticket-=weight;
    if(ticket<0)return id;
  }
}

function aircraftDispatchPolicy(test=false,seat=turn){
  if(typeof tutorialBattle!=='undefined'&&tutorialBattle)return null;
  if(typeof campaignObjective!=='undefined'&&campaignObjective?.rules.relay&&campaignObjectiveProgress().relay)return null;
  const eligible=units.filter(pilot=>pilot.ai&&pilot.hp>0&&!pilot.objectiveAsset&&(mode!=='campaign'||
    typeof combatHostile!=='function'||combatHostile(units[0],pilot)));
  if(!eligible.length)return null;
  const weighted=mode==='campaign'||mode==='arcade';
  const delay=mode==='campaign'&&typeof campaignPlanetSupportDelay==='function'&&campaign?.sector?
    campaignPlanetSupportDelay(campaign.sector,activeSectorMission()):0;
  const firstRound=Math.max(aircraftSupportRules.firstRound+delay,aircraftSupport.nextRound);
  const dispatcher=!eligible.includes(units[seat])?eligible[0]:units[seat];
  const influence=typeof factionCombatBehavior==='function'?factionCombatBehavior(dispatcher)?.air??1:1;
  const factionId=dispatcher?.factionId ?? 'crimson-dominion';
  const regional=mode==='campaign'&&typeof activeSectorMission==='function'&&campaign?.sector?
    activeSectorMission()?.regional:null;
  const policy=regional?.air[factionId];
  const pool=regional?(policy?.pool??[]):weighted?encounterAircraftPool(round):combatAircraftIds;
  const chance=regional?(policy?.chance??0):aircraftSupportRules.chance*influence;
  if(test?combatRound!==1:!pool.length||combatRound<firstRound)return null;
  return {factionId,weighted,pool,chance};
}

function beginAircraftTurn(random=Math.random, standalone=false) {
  if (over || (typeof missionOutcome==='function'&&typeof missionState!=='undefined'&&missionState&&missionOutcome()==='victory') ||
      aircraftAction || (mode==='ground-test'||mode==='stalker-test'||mode==='jackal-test') || !hasAtmosphericWind(biome) ||
      aircraftSupport.checkedRound===combatRound) return false;
  aircraftSupport.checkedRound=combatRound;
  const test=mode==='aircraft-test';
  let unit=aircraftSupport.active;
  let fortressHangar;
  if(!unit){
    if(typeof missionState!=='undefined' && missionState?.plan){
      const hangar=fortressStructures().find(part=>part.rule.role==='hangar' && fortressPartOperational(part));
      if(!hangar)return false;
      const fuel=fortressLinkedParts(missionState.plan,fortressStructures(),hangar,true)
        .find(part=>part.rule.role==='fuel');
      if(fuel&&!fortressPartOperational(fuel))return false;
      fortressHangar=missionState.modules.nodes[hangar.id];
      if(!fortressHangar.reserves)return false;
    }
    const policy=aircraftDispatchPolicy(test);
    if(!policy||(!test&&random()>=policy.chance))return false;
    const {factionId,weighted,pool}=policy;
    const selected=test ? $('aircraftSelect').value : null;
    const id=weighted ? selectAircraftSupport(pool,factionId,random) :
      Object.hasOwn(combatAircraft,selected) ? selected : pool[Math.floor(random()*pool.length)];
    if(!id||!phase3Forces.canField(factionId,id))return false;
    unit=spawnCombatAircraft(id,battleProfile,W,factionId);
    if(fixedWingRun[id]){
      const target=fixedWingTarget(unit);
      if(!target)return false;
      const direction=fixedWingEntryDirection(target.x,W,random);
      unit=spawnCombatAircraft(id,battleProfile,W,factionId,direction);
      unit.runTarget=units.indexOf(target);
      unit.runPhase='approach';
    }
    unit.sortieRound=combatRound;
    preloadCombatAircraft(id);
  }
  const spec=combatAircraft[unit.aircraftId];
  const hostiles=units.filter(pilot=>pilot.hp>0&&aircraftTeamHostile(unit,pilot));
  if(!hostiles.length&&!fixedWingRun[unit.aircraftId])return false;
  if(fixedWingRun[unit.aircraftId]&&!unit.runPhase){
    // Pre-run checkpoints retain position and facing, then adopt the new route.
    unit.travelDirection??=unit.facing;
    const target=fixedWingTarget(unit);
    unit.runPhase='approach';
    if(target)unit.runTarget=units.indexOf(target);
  }
  let action=nextAircraftAction(unit,spec,random);
  if(!action&&!unit.legs&&!fixedWingRun[unit.aircraftId]){
    // An obstructed arrival can use the other edge without crossing unsafe terrain.
    const previous=unit;
    unit=spawnCombatAircraft(unit.aircraftId,battleProfile,W,unit.factionId,-unit.travelDirection);
    unit.sortieRound=previous.sortieRound??combatRound;
    unit.tacticalThreat=previous.tacticalThreat;
    unit.tacticalTarget=previous.tacticalTarget;
    action=nextAircraftAction(unit,spec,random);
  }
  if(!action&&fixedWingRun[unit.aircraftId]&&unit.legs&&unit.runPhase!=='departure'){
    unit.runPhase='departure';
    action=fixedWingDeparture(unit,spec,random);
  }
  if(!action)return false;
  if(fortressHangar)fortressHangar.reserves--;
  aircraftSupport.active=unit;
  aircraftAction=action;
  action.standalone=standalone;
  const heading=Math.sign(action.to-action.from)||unit.facing;
  if(unit.legs&&Math.abs(unit.y-action.route[0])>1e-3){
    action.phase='climb';
    action.startY=unit.y;
    action.climbTicks=Math.ceil(Math.abs(unit.y-action.route[0])/1.6);
  } else unit.y=action.route[0];
  if(unit.legs&&!spec.rotor&&heading!==unit.facing&&!windMotionReduced()){
    action.routeHeading=heading;
    action.afterTurn=action.phase;
    action.phase='turn';
  }else unit.facing=heading;
  busy=true;
  notice=phase3Forces.enemyUnit(unit.aircraftId).name+' · Inbound';
  sync();
  return true;
}

function imminentAircraftContact(shooter, salvo, aircraft, bodies) {
  const terrainTop=Math.min(...terrain);
  let contact=null;
  for(const shot of salvo){
    const preview={...shot};
    const delay=shot.launchDelay||0;
    while(!projectileExpired(preview)){
      const {x,y}=preview;
      advanceProjectile(preview);
      if(contact&&delay+preview.age>=contact.tick)break;
      const hit=traceProjectile(preview,x,y,shooter,bodies,terrainTop);
      if(!hit)continue;
      if(hit.unit===aircraft)contact={tick:delay+preview.age,vx:preview.vx};
      break;
    }
  }
  return contact;
}

function safeAircraftEvasion(unit, spec, direction, bodies) {
  const distance=unit.aircraftId==='harbinger'?36:unit.aircraftId==='viper'?46:57;
  const margin=aircraftVisualHalfWidth(spec)+7;
  const minimum=aircraftMinimumCenter(spec);
  const obstacles=aircraftStopObstacles(unit,bodies);
  for(const turn of [direction,-direction]){
    for(const stride of [distance,distance*.7]){
      const x=clamp(unit.x+turn*stride,margin,W-margin);
      if(Math.abs(x-unit.x)<18)continue;
      for(const vertical of [-24,17,0,-38,32]){
        const y=Math.max(minimum,unit.y+vertical);
        if(!aircraftCanStop(spec,x,y,obstacles))continue;
        let safe=true;
        for(let i=0;i<=16;i++){
          const t=i/16;
          const px=unit.x+(x-unit.x)*t, py=unit.y+(y-unit.y)*t;
          if(py>aircraftClearanceCeiling(px,spec,bodies)){safe=false;break;}
        }
        if(safe)return {x,y};
      }
    }
  }
  return null;
}

function planAircraftEvasion(shooter, salvo, random=Math.random) {
  const unit=aircraftSupport.active;
  if(!unit||shooter.ai||aircraftEvasion||aircraftAction||over||unit.x<0||unit.x>=W)return false;
  const spec=combatAircraft[unit.aircraftId], bodies=collisionBodies();
  const contact=imminentAircraftContact(shooter,salvo,unit,bodies);
  // One roll against the first predicted contact across the complete salvo.
  if(!contact||random()>=spec.evade)return false;
  const obstacles=bodies.filter(body=>body.unit!==unit);
  const end=safeAircraftEvasion(unit,spec,contact.vx<0?1:-1,obstacles);
  if(!end)return false;
  aircraftEvasion={unit,x:unit.x,y:unit.y,end,obstacles,wait:Math.max(0,contact.tick-22),age:0,ticks:22};
  return true;
}

function tickAircraftEvasion(projectilesPresent) {
  const dodge=aircraftEvasion;
  if(!dodge||paused)return;
  const {unit,end}=dodge;
  if(unit!==aircraftSupport.active||(!projectilesPresent&&!dodge.age)){
    aircraftEvasion=null;
    return;
  }
  if(dodge.wait>0){dodge.wait--;return;}
  if(!dodge.age&&typeof queueTacticalInfo==='function'){
    queueTacticalInfo('EVASIVE MANEUVER',phase3Forces.enemyUnit(unit.aircraftId).name,'#ffbc76','↷',
      false,null,'enemy',null,{duration:105});
  }
  const t=windMotionReduced()?1:Math.min(1,++dodge.age/dodge.ticks);
  const progress=t*t*(3-2*t);
  unit.x=dodge.x+(end.x-dodge.x)*progress;
  unit.y=dodge.y+(end.y-dodge.y)*progress;
  const limit=aircraftBankLimit(unit.x,unit.y,combatAircraft[unit.aircraftId],dodge.obstacles);
  unit.pitch=Math.sign(end.x-dodge.x)*Math.sin(t*Math.PI)*limit;
  if(t===1)aircraftEvasion=null;
}

function cooldownAircraftSupport(random=Math.random) {
  const {minimumCooldown,maximumCooldown}=aircraftSupportRules;
  aircraftSupport.nextRound=combatRound+minimumCooldown+Math.floor(random()*(maximumCooldown-minimumCooldown+1));
}

function damageCombatAircraft(attacker,x,y,amount,direct,radius,splash) {
  const unit=aircraftSupport.active;
  if (!unit || unit===attacker) return 0;
  const reach=splashReach(radius), distance=Math.hypot(unit.x-x,unit.y-y);
  const damage=direct ? amount : Math.round(amount*splash*Math.max(0,1-distance/reach));
  return applyAircraftDamage(attacker,unit,damage,direct);
}

function applyAircraftDamage(attacker,unit,amount,direct) {
  const damage=Math.min(unit.hp,amount);
  if (damage<=0) return 0;
  const prior=unit.hp;
  unit.hp=Math.max(0,Math.round((unit.hp-damage)*100)/100);
  if(typeof recordHostileThreat==='function')recordHostileThreat(unit,attacker,damage,prior);
  chargeOrbital(attacker,unit,direct,damage);
  if(!attacker.ai)attacker.credits+=damage;
  showDamageLabel(unit,{x:unit.x,y:Math.max(90,unit.y),hit:damage,life:75,color:playerDamageColor});
  if(!unit.hp){
    if(typeof invalidateTacticalTarget==='function')invalidateTacticalTarget(unit);
    const spec=combatAircraft[unit.aircraftId];
    const salvagePilot=attacker.ai&&typeof battleFactionStatus==='function'&&battleFactionStatus(attacker)==='friendly'?units[0]:attacker;
    const pilot=units.indexOf(salvagePilot);
    const id=(aircraftSupport.wrecks.at(-1)?.id??0)+1;
    aircraftSupport.wrecks.push({id,aircraftId:unit.aircraftId,factionId:unit.factionId,fromX:unit.x,fromY:unit.y,
      x:clamp(unit.x+unit.facing*spec.crash[1],spec.width*.5,W-1-spec.width*.5),facing:unit.facing,ticks:0,
      ...(!salvagePilot.ai&&pilot>=0&&aircraftTeamHostile(unit,salvagePilot)?{salvagePilot:pilot}:{})});
    if(aircraftSupport.wrecks.length>aircraftCrashLimit)aircraftSupport.wrecks.shift();
    aircraftSupport.active=null;
    aircraftEvasion=null;
    cooldownAircraftSupport();
  }
  return damage;
}

function aircraftCrashPose(wreck,ticks,landingY) {
  const [duration,,bank]=combatAircraft[wreck.aircraftId].crash;
  const p=clamp(ticks/duration,0,1), helicopter=wreck.aircraftId==='viper';
  const descent=p*p;
  // Fighters roll into a dive. The Viper loses lift into a tightening yaw and roll.
  const roll=helicopter?bank*Math.sin(p*(7+7*p))-.13*p:
    bank*Math.sin(p*(4+2*p))*(1-.42*p)-.30*p;
  return [wreck.fromX+(wreck.x-wreck.fromX)*p,
    wreck.fromY+(landingY-wreck.fromY)*descent,p*roll*-wreck.facing];
}

function aircraftCrashesPending() {
  return aircraftSupport.wrecks.some(wreck=>wreck.ticks<combatAircraft[wreck.aircraftId].crash[0]);
}

function tickAircraftWrecks() {
  for (const wreck of aircraftSupport.wrecks) {
    const spec=combatAircraft[wreck.aircraftId], landing=spec.crash[0];
    if(wreck.ticks>=landing+240)continue;
    wreck.ticks=windMotionReduced()?Math.min(landing+240,Math.max(landing,wreck.ticks+1)):wreck.ticks+1;
    if(wreck.ticks<landing){
      const [x,y]=aircraftCrashPose(wreck,wreck.ticks,ground(wreck.x)-aircraftHeight(spec)*.32);
      if(y+aircraftHeight(spec)*.29>=ground(x)){
        wreck.x=clamp(x,spec.width*.5,W-1-spec.width*.5);
        wreck.ticks=landing;
      }
    }
    if(wreck.ticks===landing) {
      effects.push({x:wreck.x,y:ground(wreck.x)-8,w:1,r:spec.width*.20,age:0,life:46,profile:weaponProfiles[spec.profile]});
      playWeaponSound(weaponProfiles[spec.profile],'air-crash',wreck.x);
    }
    if(wreck.ticks>=landing&&wreck.salvagePilot!==undefined){
      const pilot=units[wreck.salvagePilot];
      delete wreck.salvagePilot;
      if(pilot?.hp>0&&!pilot.ai)queueScavengerExpedition(pilot,[wreck]);
    }
  }
}

function finishAircraftAction(action) {
  if(action.phase==='impact')settleEquipmentAttack();
  aircraftAction=null;
  if(action.departing&&aircraftSupport.active===action.unit){
    if(typeof invalidateTacticalTarget==='function')invalidateTacticalTarget(action.unit);
    aircraftSupport.active=null;
    cooldownAircraftSupport();
  } else if(action.unit.hp!==0) {
    action.unit.pitch=0;
    action.unit.legs++;
  }
  busy=false;
  if(action.standalone){
    if(typeof activeRotatingAirTurn==='function'&&activeRotatingAirTurn())
      return finish(false,{attacker:action.unit,salvageOwner:action.unit});
    return finish(true);
  }
  // An air-support attack runs before the current ground unit's scheduled attack.
  if (units[0].hp<=0 && units[turn]?.hp>0 && typeof beginReserveDeployment==='function' &&
      beginReserveDeployment(() => takeAITurn(units[turn],true))) return;
  if (units[0].hp<=0||mode==='aircraft-test'||!units[turn]?.hp) finish();
  else takeAITurn(units[turn],true);
}

const aircraftProjectileProfiles = {
  gun:{drop:.12,speed:46},
  missile:{drop:.40,speed:38},
  rocket:{drop:.58,speed:38,longest:true},
  bomb:{drop:1.25,speed:43,longest:true}
};

function aircraftAttackSolution(unit) {

  const bodies=collisionBodies();
  const terrainTop=Math.min(...terrain);
  const targets=bodies.filter(({unit:pilot})=>pilot&&pilot.hp>0&&aircraftTeamHostile(unit,pilot))
    .sort((a,b)=>typeof factionTargetScore==='function'&&unit.factionId?
      factionTargetScore(unit,b.unit)-factionTargetScore(unit,a.unit):Math.abs(a.x-unit.x)-Math.abs(b.x-unit.x));
  const envelope=fixedWingRun[unit.aircraftId];
  const intended=unit.runPhase?fixedWingTarget(unit):undefined;
  if(unit.runPhase==='departure'||unit.runPhase&&!intended)return null;
  for(const target of targets){
    if(intended&&target.unit!==intended)continue;
    const forward=(target.x-unit.x)*unit.facing;
    if(envelope&&(forward<=Math.max(envelope.minFire,envelope.turnDistance)||forward>envelope.maxFire))continue;
    const facing=unit.aircraftId==='viper' ? Math.sign(target.x-unit.x)||unit.facing : unit.facing;
    const [x,y]=aircraftMuzzle(unit,facing);
    if(y>=ground(x))continue;
    const kind=unit.aircraftId==='harbinger'?'bomb':unit.aircraftId==='wraith'?'missile':
      unit.aircraftId==='viper'&&Math.abs(target.x-x)>360?'rocket':'gun';
    // Aircraft ordnance uses the shared integrator with its own drop rate.
    const {drop,speed,longest}=aircraftProjectileProfiles[kind];
    const airGravity=gravity*drop;
    const scale=target.scale||1;
    const targetY=target.y-(target.height||mechSpriteHeight)*scale*.48;
    const descent=targetY-y;
    if(descent<=0)continue;
    const maximum=airGravity>0?Math.min(145,Math.floor((Math.sqrt(1+8*descent/airGravity)-1)/2)):145;
    for(let offset=0;offset<maximum;offset++){
      const ticks=longest?maximum-offset:offset+1;
      const vx=(target.x-x)/ticks-wind*(ticks+1)/2;
      const vy=descent/ticks-airGravity*(ticks+1)/2;
      if(vy<0||envelope&&vx*facing<=0||Math.hypot(vx,vy)>speed)continue;
      const shot={x,y,vx,vy,age:0,aircraft:unit,airGravity,kind,facing};
      const preview={...shot};
      while(!projectileExpired(preview)){
        const {x:fromX,y:fromY}=preview;
        advanceProjectile(preview,wind,airGravity);
        const hit=traceProjectile(preview,fromX,fromY,unit,bodies,terrainTop);
        if(hit){
          if(hit.unit===target.unit)return {...shot,targetKey:typeof tacticalUnitKey==='function'?tacticalUnitKey(target.unit):undefined};
          break;
        }
      }
    }
  }
  return null;
}

function applyAircraftImpact(shot, contact) {
  const unit=shot.aircraft, spec=combatAircraft[unit.aircraftId];
  const {x,y}=contact;
  const radius=unit.aircraftId==='harbinger'?24:15;
  const profile=weaponProfiles[spec.profile];
  const direct=contact.unit;
  if(direct?.hp>0&&aircraftTeamHostile(unit,direct)){
    const rules=typeof arcadeEncounterBalance==='function'?arcadeEncounterBalance():null;
    const damage=rules?Math.round(spec.damage*rules.aircraft[unit.aircraftId].damage*rules.damage):spec.damage;
    const actual=Math.min(direct.hp,shieldAdjustedDamage(direct,damage,x,y,unit));
    if(actual>0){
      const prior=direct.hp;
      applyMechHitPoints(direct,actual);
      if(typeof recordHostileThreat==='function')recordHostileThreat(direct,unit,actual,prior);
      applyComponentDamage(direct,prior,x,y,true);
      recordMechHit(direct,x,actual);
      showDamageLabel(direct,{unit:direct,x,y,hit:actual,life:80,color:playerDamageColor},true);
      if(typeof flushSystemsWarning==='function')flushSystemsWarning();
    }
  }
  effects.push({x,y,w:1,r:radius,age:0,life:34,profile});
  playWeaponSound(profile,'air-impact',x);
}

function startAircraftAttack(action,spec) {
  action.unit.facing=action.projectile.facing;
  if(action.projectile.targetKey)action.unit.tacticalTarget=action.projectile.targetKey;
  action.phase='attack';
  action.tick=0;
  notice=phase3Forces.enemyUnit(action.unit.aircraftId).name+' · Attack run';
  if(typeof updateCombatStatus==='function')updateCombatStatus();
  playWeaponSound(weaponProfiles[spec.profile],'air-fire',action.unit.x);
}

function tickAircraftAction() {
  const action=aircraftAction;
  if (!action || paused) return;
  const {unit}=action, spec=combatAircraft[unit.aircraftId], reduced=windMotionReduced();
  if(unit.hp<=0&&['climb','flight','turn'].includes(action.phase))return finishAircraftAction(action);
  action.tick++;
  if(action.phase==='climb'){
    const t=reduced?1:Math.min(1,action.tick/action.climbTicks);
    unit.y=action.startY+(action.route[0]-action.startY)*t*t*(3-2*t);
    if(t>=1){action.phase='flight';action.tick=0;}
    return;
  }
  if(action.phase==='flight'){
    const progress=reduced?1:Math.min(1,action.tick/action.duration);
    const p=progress**2*(3-2*progress);
    Object.assign(unit,aircraftRoutePose(action,p));
    if(progress<1) return;
    unit.pitch=0;
    if(action.departing)return finishAircraftAction(action);
    const projectile=aircraftAttackSolution(unit);
    if(!projectile)return finishAircraftAction(action);
    action.projectile=projectile;
    if(unit.aircraftId==='viper' && projectile.facing!==unit.facing && !reduced){
      action.phase='turn';
      action.tick=0;
      return;
    }
    startAircraftAttack(action,spec);
    return;
  }
  if(action.phase==='turn'){
    if(reduced||action.tick>=aircraftBankTicks){
      if(action.afterTurn){
        unit.facing=action.routeHeading;
        action.phase=action.afterTurn;
        action.tick=0;
      }else startAircraftAttack(action,spec);
    }
    return;
  }
  if(action.phase==='attack'&&!step(action.projectile)){
    action.phase='impact';
    action.tick=0;
  } else if(action.phase==='impact'&&(action.tick>=14||reduced))finishAircraftAction(action);
}
