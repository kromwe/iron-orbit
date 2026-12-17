'use strict';

const stalkerScale=.22; // World pixels per pixel of the approved V7 stage.
const stalkerWidth=70, stalkerHeight=100, stalkerHoverHeight=155;
const stalkerImages=new Map();
const stalkerLayers=['chassis','upper-arm','cannon','torso','near-leg','far-leg','wreck'];
let stalkerMotion=null, stalkerVisuals=new WeakMap();

function isStalker(unit) { return unit?.enemyUnitId==='stalker'; }

function preloadStalker() {
  if(stalkerImages.size)return [];
  const ready=[];
  for(const layer of stalkerLayers){
    const image=new Image();
    ready.push(new Promise(resolve=>{image.onload=resolve;image.onerror=resolve;}));
    image.src='./assets/images/stalker/'+layer+'.png?v='+gameBuild.version;
    stalkerImages.set(layer,image);
  }
  return ready;
}

function resetStalkerVisuals() {
  stalkerMotion=null;
  stalkerVisuals=new WeakMap();
}

function stalkerBase(unit) { return ground(unit.x)-(unit.stalkerAltitude||0); }

function stalkerAimPose(angle,facing) {
  const barrel=-(facing>0?angle:180-angle)*Math.PI/180;
  const shoulder=.65+barrel*.58;
  return {barrel,shoulder,elbowX:405+57*Math.cos(shoulder),elbowY:202+57*Math.sin(shoulder)};
}

function stalkerArmLost(unit) {
  return unit.stalkerArmDetached===true;
}

function stalkerArmRecord(unit) {
  const facing=aimFacing(unit,unit.angle);
  return {x:unit.x,facing,rotation:stalkerAimPose(mechWeaponVisualAngle(unit,facing),facing).barrel,
    y:ground(unit.x)-62-(unit.stalkerAltitude||0)};
}

function updateStalkerDamage(unit) {
  if(!isStalker(unit)||stalkerArmLost(unit)||unit.hp<=0||unit.hp>unit.max*.25||!systemOffline(unit,'starboard'))return;
  unit.stalkerArmDebris=stalkerArmRecord(unit);
  unit.stalkerArmDetached=true;
  stalkerVisual(unit).arm=mechVisualTick;
}

function restoreStalkerVisuals(roster) {
  for(const unit of roster)if(isStalker(unit)&&stalkerArmLost(unit)){
    unit.stalkerArmDebris??=stalkerArmRecord(unit);
    delete stalkerVisual(unit).arm;
  }
}

function validStalkerArmDebris(unit) {
  const part=unit.stalkerArmDebris;
  return part===undefined||isStalker(unit)&&stalkerArmLost(unit)&&part&&
    Number.isFinite(part.x)&&part.x>=0&&part.x<W&&[1,-1].includes(part.facing)&&
    Number.isFinite(part.y)&&Math.abs(part.y)<H*3&&Number.isFinite(part.rotation)&&Math.abs(part.rotation)<=Math.PI;
}

function stalkerArmDebrisPose(part,t) {
  const x=clamp(part.x+part.facing*(9+11*t),0,W-1);
  const floor=ground(x)-8;
  return {x,y:Math.min(floor,part.y+(floor-part.y)*t*t),
    rotation:part.rotation+(1.1-part.rotation)*t};
}

function stalkerMuzzle(unit,angle,facing,barrelAngle=angle) {
  const {barrel,elbowX,elbowY}=stalkerAimPose(barrelAngle,facing);
  // The recessed hull port carries the unlimited standard weapon after arm loss.
  const lost=stalkerArmLost(unit);
  const x=lost?466:elbowX+137*Math.cos(barrel);
  const y=lost?155:elbowY+137*Math.sin(barrel);
  const radians=angle*Math.PI/180;
  return {x:unit.x+facing*(x-365)*stalkerScale,y:stalkerBase(unit)+(y-483)*stalkerScale,
    dx:angle===90?0:Math.cos(radians),dy:-Math.sin(radians)};
}

// Solid armour traced from the registered V7 sprite. The weapons and antennae are decorative.
const stalkerHitPieces=[
  [[269,107],[318,77],[446,73],[478,106],[506,128],[499,157],[451,179],[366,193],[281,163]],
  [[299,165],[364,177],[368,248],[319,311],[316,361],[282,421],[296,465],[271,480],[231,477],[239,439],[261,397],[253,345],[264,307],[289,258],[270,218]],
  [[371,182],[429,185],[466,235],[454,286],[421,331],[432,373],[472,417],[518,463],[517,480],[469,478],[432,448],[396,409],[384,375],[371,329],[393,275],[376,226]],
].map(points=>convexHull(points.map(([x,y])=>[(x-365)*stalkerScale,(y-483)*stalkerScale])));

function stalkerCollisionBody(unit) {
  return {unit,x:unit.x,y:stalkerBase(unit),width:stalkerWidth,height:stalkerHeight,
    facing:aimFacing(unit,unit.angle),pieces:stalkerHitPieces};
}

function stalkerDestination(unit, distance, width=stalkerWidth) {
  const clearance=collisionBodies().filter(body=>body.unit!==unit);
  const target=unit.tacticalTarget&&typeof tacticalUnitKey==='function'?
    units.find(enemy=>enemy.hp>0&&combatHostile(unit,enemy)&&tacticalUnitKey(enemy)===unit.tacticalTarget):null;
  const direction=Math.sign((target??units[0]).x-unit.x)||1;
  for(const side of [direction,-direction]){
    const end=unit.x+side*distance;
    if(end<width||end>W-width)continue;
    const left=Math.min(end,unit.x),right=Math.max(end,unit.x);
    if(clearance.some(body=>{
      const half=(body.width??mechSpriteWidths[body.type])*(body.scale||1)/2;
      return left-width/2-7<body.x+half&&right+width/2+7>body.x-half;
    }))continue;
    const samples=Array.from({length:9},(_,i)=>ground(left+(right-left)*i/8));
    if(Math.max(...samples)-Math.min(...samples)<=13)return end;
  }
  return unit.x;
}

function mobilityMultiplier(unit){
  return unit.legDamage===2?0:unit.legDamage===1?.55:1;
}

function jetMultiplier(unit){
  return unit.jetDamage===2?0:unit.jetDamage===1?.65:1;
}

function validMobilityDamage(unit){
  const damage=value=>value===undefined||value===1||value===2;
  return damage(unit.legDamage)&&(!unit.vehicleId||unit.legDamage===undefined)&&
    damage(unit.jetDamage)&&(unit.jetDamage===undefined||['stalker','jackal'].includes(unit.enemyUnitId));
}

function damageMobility(unit,previous,y){
  const base=mechBaseY(unit),height=base-y;
  const jets=['stalker','jackal'].includes(unit.enemyUnitId);
  const field=height<=32?'legDamage':jets&&height>=47&&height<=69?'jetDamage':null;
  if(!field)return;
  const fraction=unit.hp/unit.max,prior=previous/unit.max;
  const stage=fraction<=.30&&prior>.30?2:fraction<=.65&&prior>.65?1:0;
  if(stage<=(unit[field]||0))return;
  unit[field]=stage;
  if(field==='jetDamage'&&stage===2)
    announceInterference(unit,'mobility-jetDamage-2','Jump jets offline.');
}

function tickGroundedJumpJets(){
  for(const unit of units){
    if(unit.hp<=0||unit.jetDamage!==2)continue;
    const key=unit.enemyUnitId==='jackal'?'jackalAltitude':'stalkerAltitude';
    if(!unit[key])continue;
    unit[key]=Math.max(0,unit[key]-(windMotionReduced()?unit[key]:4));
    if(!unit[key])delete unit[key];
  }
}

function planTacticalJump(unit,random,shape,maneuver){
  const obstacles=stalkerJumpObstacles(unit);
  const capabilities=phase3Forces.enemyUnit(unit.enemyUnitId);
  const range=capabilities.weightClass==='medium'?[165,385]:[220,550];
  const scale=W/1100*jetMultiplier(unit);
  if(maneuver!=='vertical-hover'){
    const side=random()<.5?-1:1;
    const distance=range[0]+(range[1]-range[0])*random();
    for(const stride of [distance,range[1],(range[0]+range[1])/2,range[0]]){
      for(const direction of [side,-side]){
        const plan=planStalkerJump(unit,unit.x+stride*scale*direction,obstacles,shape);
        if(plan)return {...plan,maneuver,hover:maneuver==='lateral-hover'};
      }
    }
  }
  const plan=planStalkerJump(unit,unit.x,obstacles,shape);
  return plan?{...plan,maneuver:'vertical-hover',hover:true}:null;
}

function chooseStalkerManeuver(roll) {
  if(roll<.4)return 'vertical-hover';
  return roll<.8?'lateral-land':'lateral-hover';
}

function stalkerJumpObstacles(unit) {
  return collisionBodies().filter(body=>body.unit!==unit).map(body=>{
    if(body.unit?.aircraftId){
      const aircraft=body.unit;
      return aircraftVisualBounds(combatAircraft[aircraft.aircraftId],aircraft.x,aircraft.y,aircraft.pitch);
    }
    const scale=body.scale||1;
    const width=(body.width??mechSpriteWidths[body.type])*scale;
    const height=(body.height??mechSpriteHeight)*scale;
    return {x:body.x-width/2,y:body.y-height,width,height};
  });
}

function planStalkerJump(unit,to,obstacles,{width=stalkerWidth,height=stalkerHeight,altitude=stalkerHoverHeight}={}) {
  const edge=width/2+5;
  if(!Number.isFinite(to)||to<edge||to>W-edge)return null;
  const fromFeet=stalkerBase(unit), toGround=ground(to);
  const hud=typeof tacticalHUD==='undefined'?50:tacticalHUD.top+tacticalHUD.height;
  const left=Math.floor(Math.min(unit.x,to)-edge),right=Math.ceil(Math.max(unit.x,to)+edge);
  let highestTerrain=Infinity,lowestTerrain=-Infinity;
  for(let column=left;column<=right;column++){
    const floor=ground(column);
    highestTerrain=Math.min(highestTerrain,floor);
    lowestTerrain=Math.max(lowestTerrain,floor);
  }
  const peak=Math.max(hud+height+8,lowestTerrain-altitude);
  if(highestTerrain<peak+6)return null;
  if(Math.min(fromFeet,toGround)-peak<24)return null;
  const clear=(left,right,top,bottom)=>obstacles.every(box=>
    left>=box.x+box.width+3||right+3<=box.x||top>=box.y+box.height+3||bottom+3<=box.y);
  if(!clear(unit.x-edge,unit.x+edge,peak-height,fromFeet)||
     !clear(to-edge,to+edge,peak-height,toGround))return null;
  if(!clear(Math.min(unit.x,to)-edge,Math.max(unit.x,to)+edge,peak-height,peak))return null;
  // A landing takes the local grade across the hull into account.
  if(to!==unit.x&&Math.max(...[ground(to-edge),toGround,ground(to+edge)])-
     Math.min(...[ground(to-edge),toGround,ground(to+edge)])>19)return null;
  return {to,peak};
}

function selectStalkerJump(unit,random) {
  const maneuver=chooseStalkerManeuver(random());
  return planTacticalJump(unit,random,{width:stalkerWidth,height:stalkerHeight,
    altitude:stalkerHoverHeight*jetMultiplier(unit)},maneuver);
}

function beginStalkerTurn(unit,random=Math.random) {
  if(!isStalker(unit)||unit.hp<=0||stalkerMotion||paused||busy||over||units[turn]!==unit)return false;
  const mobility=phase3Forces.enemyUnit('stalker').capabilities.movement;
  const limp=systemOffline(unit,'power');
  const airborne=!!unit.stalkerAltitude;
  const ready=mobility.jumpJets&&jetMultiplier(unit)>0&&mobilityMultiplier(unit)>0&&!limp&&!airborne&&combatRound>=2&&combatRound>=(unit.stalkerNextJump||2);
  const jump=ready?selectStalkerJump(unit,random):null;
  const phase=airborne?'land':jump?'jump':'walk';
  const to=airborne?unit.x:jump?.to??stalkerDestination(unit,(limp?9:19)*mobilityMultiplier(unit));
  if(phase==='walk'&&(!mobilityMultiplier(unit)||to===unit.x))return false;
  if(jump)unit.stalkerNextJump=combatRound+mobility.jumpCooldownTurns;
  stalkerMotion={unit,phase,from:unit.x,to,feet:stalkerBase(unit),jump,ticks:0,
    duration:airborne?46:jump?.maneuver==='lateral-land'?96:jump?68:limp?44:34};
  busy=true;
  sync();
  return true;
}

function tickStalkerMotion() {
  const motion=stalkerMotion;
  if(!motion||paused)return;
  const {unit,phase,from,to,feet,jump,duration}=motion;
  if(unit.hp<=0||units[turn]!==unit){
    stalkerMotion=null;
    return;
  }
  const q=windMotionReduced()?1:Math.min(1,++motion.ticks/duration);
  const touchdown=phase==='land'||jump?.maneuver==='lateral-land';
  if(phase==='jump'){
    const rise=clamp((q-.12)/.33,0,1);
    const stride=clamp((q-.45)/(touchdown ? .28 : .55),0,1);
    const down=touchdown?clamp((q-.73)/.27,0,1):0;
    unit.x=from+(to-from)*stride*stride*(3-2*stride);
    const height=feet+(jump.peak-feet)*(1-(1-rise)**2.5)+(ground(to)-jump.peak)*down**1.55;
    unit.stalkerAltitude=clamp(ground(unit.x)-height,0,stalkerHoverHeight);
  }else if(phase==='land'){
    unit.stalkerAltitude=(ground(unit.x)-feet)*(1-q**1.55);
  }else{
    unit.x=from+(to-from)*q*q*(3-2*q);
  }
  if(q===1){
    if(touchdown){
      delete unit.stalkerAltitude;
      stalkerVisual(unit).landing=mechVisualTick;
    }
    stalkerMotion=null;
    busy=false;
    takeAITurn(unit,true,true);
  }
}

function stalkerVisual(unit) {
  if(!stalkerVisuals.has(unit))stalkerVisuals.set(unit,{});
  return stalkerVisuals.get(unit);
}

function destroyStalker(unit) {
  if(!isStalker(unit))return;
  const visual=stalkerVisual(unit);
  visual.death={tick:mechVisualTick,altitude:unit.stalkerAltitude||0,
    detached:stalkerArmLost(unit)};
  delete unit.stalkerAltitude;
}

function paintStalker(layer,x,y,width,height) {
  const image=stalkerImages.get(layer);
  if(!image?.complete||!image.naturalWidth)return;
  const mask=['chassis','torso'].includes(layer)?'hull':layer==='wreck'?'wreck':'limb';
  if(typeof paintFactionLayer==='function')paintFactionLayer(g,image,mask,x,y,width,height);
  else g.drawImage(image,x,y,width,height);
}

function stalkerLeg(layer,phase,blend,crouch,limp) {
  const image=stalkerImages.get(layer);
  if(!image?.complete||!image.naturalWidth)return;
  const knee=limp ? .18 : 1;
  const stride=-Math.cos(phase)*24*blend*knee;
  const lift=Math.max(0,Math.sin(phase))*16*blend*(limp ? .12 : 1);
  // Sample the supplied full-canvas layer in bands, like the approved articulated gait.
  const bands=26;
  for(let i=0;i<bands;i++){
    const top=i*image.naturalHeight/bands,end=(i+1)*image.naturalHeight/bands;
    const bend=clamp((i/bands-.39)/.58,0,1);
    g.drawImage(image,0,top,image.naturalWidth,end-top,
      220+stride*bend+Math.sin(phase)*9*Math.sin(bend*Math.PI)*blend*knee,
      28+i*454.72/bands-lift*bend+crouch*(1-bend),311.36,454.72/bands+.34);
  }
}

function stalkerScar(x,y,size,open) {
  g.save();
  g.translate(x,y);
  poly([[-size*.75,-size*.25],[-size*.45,-size*.60],[size*.54,-size*.55],
    [size*.74,size*.2],[size*.21,size*.62],[-size*.52,size*.43]],
    open?'#15191b':'#352721','#b3a28c');
  g.strokeStyle=open?'#726c5d':'#d2bea1';
  g.beginPath();g.moveTo(-size*.48,0);g.lineTo(size*.44,-size*.32);g.stroke();
  if(open){
    g.strokeStyle='#b3783d';g.beginPath();g.moveTo(-size*.5,size*.18);
    g.quadraticCurveTo(0,-size*.18,size*.56,size*.25);g.stroke();
  }
  g.restore();
}

function stalkerArm(pose,recoil=0,damaged=false) {
  g.save();
  g.translate(405,202);g.rotate(pose.shoulder);
  paintStalker('upper-arm',-12,-25,82,51);g.restore();
  g.save();
  g.translate(pose.elbowX,pose.elbowY);g.rotate(pose.barrel);
  paintStalker('cannon',-18-recoil,-25,160,50);
  if(damaged)stalkerScar(74,-5,15,true);
  g.restore();
}

function drawStalkerWreck(unit,visual,facing) {
  const death=visual.death;
  const ticks=death&&!windMotionReduced()?mechVisualTick-death.tick:Infinity;
  const drop=gravity*.19;
  const fall=death?Math.ceil(Math.sqrt(death.altitude/Math.max(.001,drop))):0;
  const collapse=clamp((ticks-fall)/52,0,1);
  g.save();
  const origin=wreckOrigins.get(unit);
  const base=Math.min(ground(unit.x),(origin?.y??ground(unit.x))+ticks*ticks*drop);
  g.translate(unit.x,base);
  g.scale(facing*stalkerScale,stalkerScale);
  if(collapse<1){
    g.save();g.rotate(-.98*collapse*collapse);
    g.translate(-365,-483);
    paintStalker('chassis',220,28,311.36,454.72);
    stalkerScar(330,151,29,true);stalkerScar(397,177,19,true);
    g.restore();
  }
  if(death&&ticks<fall+62&&!death.detached){
    const q=clamp(ticks/(fall+52),0,1);
    g.save();g.translate(40+70*q,-(279+(death.altitude/stalkerScale))*(1-q*q)-24);
    g.rotate(1.1*q);paintStalker('upper-arm',-12,-25,82,51);
    paintStalker('cannon',40,-25,160,50);g.restore();
  }
  if(death&&ticks<fall+42){
    const t=ticks/60;
    g.globalAlpha=1-clamp((ticks-fall)/42,0,1);
    for(let i=0;i<14;i++){
      const spin=i*2.399, dx=Math.cos(spin)*(45+i*7)*t;
      const dy=Math.min(-8,-(170+death.altitude/stalkerScale)-(65+i%5*19)*t+300*t*t);
      g.save();g.translate(dx,dy);g.rotate(spin+t*(i%3-1)*3);
      g.fillStyle=i%3?'#787d7c':'#d19451';
      g.fillRect(-3-i%4,-2,6+i%4*2,4+i%3);g.restore();
    }
  }
  g.restore();
  if(collapse>.65){
    const image=stalkerImages.get('wreck');
    g.save();g.globalAlpha=clamp((collapse-.65)/.35,0,1);
    if(stalkerArmLost(unit)){
      const paint=()=>{
        g.save();g.scale(facing*stalkerScale,stalkerScale);g.rotate(-1.08);g.translate(-365,-431);
        paintStalker('chassis',220,28,311.36,454.72);
        stalkerScar(405,202,17,true);stalkerScar(330,151,29,true);
        g.restore();
      };
      const footing=articulatedWreckGround(unit.x,'stalker/'+facing,paint,unit);
      const y=wreckSettleY(unit,footing.y,origin?.y);
      g.save();g.translate(unit.x,y);g.rotate(footing.angle);paint();g.restore();
      drawWreckCombustion(g,unit.x,y-17,15);
    }else drawSettlingWreck(unit,image,[0,0,image.naturalWidth,image.naturalHeight],
      353*stalkerScale,316*stalkerScale,160/353,1,facing);
    g.restore();
  }
}

function drawStalker(unit) {
  if(!stalkerImages.get('chassis')?.naturalWidth)return false;
  const visual=stalkerVisual(unit), reduced=windMotionReduced();
  const facing=aimFacing(unit,unit.angle);
  if(stalkerArmLost(unit)){
    const part=unit.stalkerArmDebris??=stalkerArmRecord(unit);
    const falling=reduced||visual.arm===undefined?1:clamp((mechVisualTick-visual.arm)/49,0,1);
    const pose=stalkerArmDebrisPose(part,falling);
    const support=Math.min(...[['upper-arm',-12,82,51],['cannon',40,160,50]].map(([key,left,w,h])=>{
      const art=stalkerImages.get(key);
      return terrainSpriteSupport(ground,spriteSupportOutline(art,[0,0,art.naturalWidth,art.naturalHeight]),
        pose.x,w*stalkerScale,h*stalkerScale,pose.rotation,-left/w,25/h,1,part.facing);
    }));
    const y=wreckSettleY(part,Math.min(support,part.y+(support-part.y)*falling*falling),falling===1?support:part.y);
    g.save();g.translate(pose.x,y);
    g.scale(part.facing*stalkerScale,stalkerScale);g.rotate(pose.rotation);
    paintStalker('upper-arm',-12,-25,82,51);paintStalker('cannon',40,-25,160,50);g.restore();
    drawComponentCombustion(g,pose.x,y,7,17);
  }
  if(unit.hp<=0){drawStalkerWreck(unit,visual,facing);return true;}
  const motion=stalkerMotion?.unit===unit?stalkerMotion:null;
  const q=motion?clamp(motion.ticks/motion.duration,0,1):1;
  const walking=motion?.phase==='walk'&&!reduced;
  const hovering=(unit.stalkerAltitude||0)>.1;
  const limp=systemOffline(unit,'power');
  const lost=stalkerArmLost(unit);
  const recoil=firingVisual?.unit===unit&&!reduced?8*Math.sin(Math.PI*clamp(firingVisual.age/14,0,1)):0;
  const angle=mechWeaponVisualAngle(unit,facing);
  const pose=stalkerAimPose(angle,facing);
  const landing=mechVisualTick-(visual.landing??-100);
  const crouch=reduced?0:motion?.phase==='jump'&&q<.18?16*Math.sin(Math.PI*q/.18):
    landing<26?19*Math.sin(Math.PI*landing/26)*(1-landing/28):0;
  const stage=damageLevel(unit);
  const feet=stalkerBase(unit);

  if(landing<24&&!reduced&&hasAtmosphericWind(biome)){
    g.save();g.globalAlpha=(1-landing/24)*.35;
    drawEffectLight('#b8a48b',unit.x,ground(unit.x)-4,24+landing,8);
    g.restore();
  }
  if(hovering)drawJumpExhaust(unit,feet,facing,stalkerScale,[[-45,-237],[40,-235]],motion);
  g.save();
  g.translate(unit.x,feet);g.scale(facing*stalkerScale,stalkerScale);g.translate(-365,-483);
  const layered=walking||hovering||crouch>0||limp;
  if(layered&&['torso','near-leg','far-leg'].every(key=>stalkerImages.get(key)?.naturalWidth)){
    const gait=motion?motion.ticks*(limp ? .30 : .48):0;
    const blend=walking?Math.sin(Math.PI*q)*.9:hovering ? .45 : 0;
    stalkerLeg('far-leg',hovering?1.1:gait+Math.PI,blend,crouch,false);
    stalkerLeg('near-leg',hovering?2.1:gait,blend,crouch,limp);
    g.translate(0,crouch);
    paintStalker('torso',220,28,311.36,454.72);
  }else paintStalker('chassis',220,28,311.36,454.72);
  if(stage>=1){stalkerScar(310,147,14,false);stalkerScar(438,139,12,false);}
  if(stage>=2){stalkerScar(330,151,29,true);stalkerScar(424,137,19,true);}
  if(stage>=4){stalkerScar(365,119,21,true);stalkerScar(397,177,19,true);}
  if(limp){stalkerScar(334,263,14,true);stalkerScar(291,356,12,true);}
  if(systemOffline(unit,'targeting')||stage>=4){
    g.fillStyle='#241c1c';
    for(const [x,y,r] of [[406,81,5],[427,84,5],[450,173,6],[474,176,9],[491,176,4]]){
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
  }
  if(lost)stalkerScar(405,202,17,true);
  else stalkerArm(pose,recoil,systemOffline(unit,'starboard'));
  g.restore();
  if(lost)drawComponentCombustion(g,unit.x+facing*40*stalkerScale,feet+(202-483+(layered?crouch:0))*stalkerScale,6,23);
  if(stage>=3)drawMechWear(unit,stage,unit.x,feet,facing,70,100,-35,-100);
  if(firingVisual?.unit===unit&&firingVisual.age<16)drawWeaponDischarge(firingVisual);
  return true;
}
