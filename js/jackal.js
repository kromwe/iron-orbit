'use strict';

const jackalScale=.119;
const jackalWidth=96, jackalHeight=105, jackalHoverHeight=145;
const jackalAnchors=[{x:295,y:175,mount:'port'},{x:555,y:165,mount:'starboard'}];
const jackalLayers={
  body:[790,465],near:[445,550],far:[350,525],arm:[450,420],wreck:[910,435],
  bodyDamage1:[790,465],bodyDamage2:[790,465],bodyDamage3:[790,465],armDamage:[450,420],nearDamage:[445,550]
};
const jackalImages=new Map();
let jackalMotion=null, jackalVisuals=new WeakMap();

function isJackal(unit) { return unit?.enemyUnitId==='jackal'; }
function jackalBase(unit) { return ground(unit.x)-(unit.jackalAltitude||0); }

function preloadJackal() {
  return Object.keys(jackalLayers).map(layer=>new Promise(resolve=>{
    const image=new Image();
    jackalImages.set(layer,image);
    image.onload=resolve;
    image.onerror=resolve;
    image.src='./assets/images/jackal/'+layer+'.png?v='+gameBuild.version;
  }));
}

function resetJackalVisuals() {
  jackalMotion=null;
  jackalVisuals=new WeakMap();
}

function jackalVisual(unit) {
  if(!jackalVisuals.has(unit))jackalVisuals.set(unit,{});
  return jackalVisuals.get(unit);
}

function jackalArmAngle(angle,facing,index) {
  const elevation=facing>0?angle:180-angle;
  return -clamp(elevation+(index?Math.min(7,elevation):0),0,90)*Math.PI/180;
}

function jackalArmIndex(unit,member=0) {
  const preferred=(combatRound+member)%2;
  for(const index of [preferred,1-preferred]){
    if(!unit.jackalArms?.[index]&&!systemOffline(unit,jackalAnchors[index].mount))return index;
  }
  return -1;
}

function jackalMuzzle(unit,angle,facing,member=0,barrelAngle=angle) {
  const index=jackalArmIndex(unit,member);
  let x=602,y=171;
  if(index>=0){
    const pivot=jackalAnchors[index], r=jackalArmAngle(barrelAngle,facing,0);
    x=pivot.x+270*Math.cos(r)-265*Math.sin(r);
    y=pivot.y+270*Math.sin(r)+265*Math.cos(r);
  }
  const radians=angle*Math.PI/180;
  return {x:unit.x+facing*(x-395)*jackalScale,y:jackalBase(unit)+(y-850)*jackalScale,
    dx:angle===90?0:Math.cos(radians),dy:-Math.sin(radians)};
}

function jackalPose(unit) {
  const motion=jackalMotion?.unit===unit?jackalMotion:null, visual=jackalVisual(unit);
  const q=motion?clamp(motion.age/motion.duration,0,1):1;
  const walking=motion?.phase==='walk'&&!windMotionReduced();
  const stride=walking?Math.sin(motion.age*.17)*36*Math.sin(Math.PI*q):0;
  const prep=motion?.phase==='jump'&&q<.22?Math.sin(Math.PI*q/.22)*65:0;
  const landing=mechVisualTick-(visual.landing??-100);
  const impact=landing<25?55*Math.sin(Math.PI*landing/25)*(1-landing/28):0;
  const limp=systemOffline(unit,'power');
  const altitude=unit.jackalCrash?jackalFallHeight(unit.jackalCrash):unit.jackalAltitude||0;
  return {stride,bend:windMotionReduced()?0:prep+impact,landing,limp,tuck:clamp(altitude/18,0,1)};
}

function jackalLegPose(pose,index) {
  const step=index?-pose.stride:pose.stride*(pose.limp ? .2 : 1);
  return {x:(index?440:0)+step,y:(index?335:310)+pose.bend,
    rotation:(index?-1:1)*pose.tuck*.19+step*.002,scale:1-pose.bend/540-pose.tuck*.10};
}

// Traced solid body and leg panels in the V3.2 registration space.
const jackalBodyPoints=[[172,207],[199,127],[281,85],[368,92],[472,75],[596,115],[625,164],[605,262],[563,344],[493,439],[384,442],[286,327],[215,260]];
const jackalLegPoints=[
  [[246,46],[339,12],[424,62],[428,164],[366,259],[281,283],[248,341],[222,431],[310,533],[164,536],[97,507],[28,525],[30,481],[83,424],[126,354],[115,250],[197,177]],
  [[8,25],[42,1],[153,51],[228,124],[247,198],[194,248],[155,279],[188,348],[261,448],[344,490],[326,514],[186,486],[100,473],[36,505],[55,441],[78,405],[41,326],[11,277],[30,227],[77,181],[28,120]]
];
function jackalCollisionBody(unit) {
  const pose=jackalPose(unit);
  const key=[pose.bend,pose.tuck,pose.stride,pose.limp].join();
  const visual=jackalVisual(unit);
  if(visual.collision?.key!==key){
    const hull=jackalBodyPoints.map(([x,y])=>[x,y+pose.bend]);
    const polygons=[hull,...jackalLegPoints.map((points,index)=>{
      const leg=jackalLegPose(pose,index);
      const cos=Math.cos(leg.rotation),sin=Math.sin(leg.rotation);
      return points.map(([x,y])=>[leg.x+x*cos-y*leg.scale*sin,leg.y+x*sin+y*leg.scale*cos]);
    })];
    visual.collision={key,pieces:polygons.map(points=>
      convexHull(points.map(([x,y])=>[(x-395)*jackalScale,(y-850)*jackalScale])))};
  }
  return {unit,x:unit.x,y:jackalBase(unit),width:jackalWidth+12,height:jackalHeight+8,
    facing:aimFacing(unit,unit.angle),pieces:visual.collision.pieces};
}

function jackalJump(unit,random) {
  return planTacticalJump(unit,random,{width:jackalWidth,height:jackalHeight,
    altitude:jackalHoverHeight*jetMultiplier(unit)},chooseStalkerManeuver(random()));
}

function beginJackalTurn(unit,random=Math.random) {
  if(!isJackal(unit)||unit.hp<=0||jackalMotion||paused||busy||over||units[turn]!==unit)return false;
  const airborne=!!unit.jackalAltitude, limp=systemOffline(unit,'power');
  const capabilities=phase3Forces.enemyUnit('jackal').capabilities.movement;
  const eligible=capabilities.jumpJets&&jetMultiplier(unit)>0&&mobilityMultiplier(unit)>0&&!airborne&&!limp&&combatRound>=(unit.jackalNextJump??3);
  const jump=eligible&&random()<.55?jackalJump(unit,random):null;
  const phase=airborne?'land':jump?'jump':'walk';
  const to=airborne?unit.x:jump?.to??stalkerDestination(unit,(limp?14:32)*mobilityMultiplier(unit),jackalWidth);
  if(phase==='walk'&&(!mobilityMultiplier(unit)||to===unit.x))return false;
  if(jump)unit.jackalNextJump=combatRound+capabilities.jumpCooldownTurns;
  jackalMotion={unit,phase,jump,from:unit.x,to,feet:jackalBase(unit),age:0,
    duration:airborne?46:jump?.hover?79:jump?100:limp?46:39};
  busy=true;
  sync();
  return true;
}

function tickJackalMotion() {
  if(!jackalMotion||paused)return;
  const {unit,phase,jump,from,to,feet,duration}=jackalMotion;
  if(unit.hp<=0||units[turn]!==unit){jackalMotion=null;return;}
  const q=windMotionReduced()?1:Math.min(1,++jackalMotion.age/duration);
  const lands=phase==='land'||(jump&&!jump.hover);
  if(jump){
    const rise=clamp((q-.22)/.24,0,1);
    const stride=clamp((q-.46)/(lands ? .27 : .54),0,1);
    const down=lands?clamp((q-.73)/.27,0,1):0;
    unit.x=from+(to-from)*stride*stride*(3-2*stride);
    const base=feet+(jump.peak-feet)*(1-(1-rise)**2.5)+(ground(to)-jump.peak)*down**1.55;
    unit.jackalAltitude=clamp(ground(unit.x)-base,0,jackalHoverHeight);
  }else if(phase==='land')unit.jackalAltitude=(ground(unit.x)-feet)*(1-q**1.5);
  else unit.x=from+(to-from)*q*q*(3-2*q);
  if(q===1){
    if(lands){
      delete unit.jackalAltitude;
      jackalVisual(unit).landing=mechVisualTick;
    }
    jackalMotion=null;
    busy=false;
    takeAITurn(unit,true,true);
  }
}

function updateJackalDamage(unit) {
  if(!isJackal(unit)||unit.hp>unit.max*.25)return;
  for(const [index,arm] of jackalAnchors.entries()){
    if(!systemOffline(unit,arm.mount)||unit.jackalArms?.[index])continue;
    const facing=aimFacing(unit,unit.angle);
    const detached=unit.jackalArms??={};
    detached[index]={x:unit.x,facing,angle:unit.angle,altitude:unit.jackalAltitude||0,y:ground(unit.x+facing*(index?27:-13))-52-(unit.jackalAltitude||0)};
    const fallen=jackalVisual(unit).fallen??={};
    fallen[index]=mechVisualTick;
  }
}

function destroyJackal(unit) {
  if(!isJackal(unit))return;
  if(unit.jackalAltitude>0)unit.jackalCrash={altitude:unit.jackalAltitude,ticks:0};
  delete unit.jackalAltitude;
}

function jackalCrashesPending() { return units.some(unit=>unit.jackalCrash); }
function jackalFallHeight(crash) { return Math.max(0,crash.altitude-.045*crash.ticks**2); }

function tickJackalWrecks() {
  for(const unit of units){
    const crash=unit.jackalCrash;
    if(!crash)continue;
    crash.ticks++;
    if(jackalFallHeight(crash)>0&&!windMotionReduced())continue;
    jackalVisual(unit).landing=mechVisualTick;
    delete unit.jackalCrash;
    const pilot=units[crash.pilot];
    if(pilot?.hp>0)queueScavengerExpedition(pilot,[unit]);
  }
}

function paintJackal(layer,x,y,width=jackalLayers[layer][0],height=jackalLayers[layer][1]) {
  const image=jackalImages.get(layer);
  if(!image?.complete||!image.naturalWidth)return;
  const mask=layer.startsWith('body')?'hull':layer==='wreck'?'wreck':'limb';
  if(typeof paintFactionLayer==='function')paintFactionLayer(g,image,mask,x,y,width,height);
  else g.drawImage(image,x,y,width,height);
}

function drawJackalArm(unit,index,angle,facing,firing,aligned) {
  const pivot=jackalAnchors[index];
  if(unit.jackalArms?.[index])return;
  const recoil=firing&&!windMotionReduced()?18*Math.max(0,1-firing.age/11):0;
  g.save();g.translate(pivot.x,pivot.y);g.rotate(jackalArmAngle(angle,facing,aligned?0:index));
  g.translate(-recoil,0);
  if(index)g.filter='brightness(.68)';
  paintJackal(systemOffline(unit,pivot.mount)?'armDamage':'arm',-160,-85);
  g.filter='none';
  if(firing&&firing.age<6){
    g.fillStyle='#ffd285';g.beginPath();g.moveTo(270,245);g.lineTo(380,265);g.lineTo(270,290);
    g.closePath();g.fill();
  }
  g.restore();
}

function drawJackal(unit) {
  if(!jackalImages.get('body')?.naturalWidth)return false;
  const visual=jackalVisual(unit), facing=aimFacing(unit,unit.angle);
  const reduced=windMotionReduced(), groundedWreck=unit.hp<=0&&!unit.jackalCrash;
  const altitude=unit.jackalCrash?jackalFallHeight(unit.jackalCrash):unit.jackalAltitude||0;
  const pose=jackalPose(unit);
  for(const [index,arm] of Object.entries(unit.jackalArms??{})){
    const age=reduced||visual.fallen?.[index]===undefined?1:clamp((mechVisualTick-visual.fallen[index])/60,0,1);
    const x=arm.x+arm.facing*((+index?27:-13)-age*(+index?-16:22));
    const angle=jackalArmAngle(arm.angle,arm.facing,+index)*(1-age)+age*1.25;
    const art=jackalImages.get('armDamage'), scale=jackalScale*.57;
    const outline=spriteSupportOutline(art,[0,0,art.naturalWidth,art.naturalHeight]);
    const floor=terrainSpriteSupport(ground,outline,x,450*scale,420*scale,angle,160/450,85/420,1,arm.facing);
    const start=arm.y??floor-arm.altitude-46;
    const y=wreckSettleY(arm,Math.min(floor,start+(floor-start)*age*age),age===1?floor:start);
    g.save();g.translate(x,y);g.scale(arm.facing*scale,scale);g.rotate(angle);
    paintJackal('armDamage',-160,-85);g.restore();
    drawComponentCombustion(g,x,y,6,+index*37+5);
  }
  if(pose.landing<25&&!reduced&&hasAtmosphericWind(biome)){
    g.save();g.globalAlpha=(1-pose.landing/25)*.4;
    drawEffectLight('#b6a38c',unit.x,ground(unit.x)-3,22+pose.landing,8);g.restore();
  }
  if(altitude>0&&unit.hp>0)drawJumpExhaust(unit,ground(unit.x)-altitude,facing,jackalScale,
    [[-65,-440],[115,-440]],jackalMotion?.unit===unit?jackalMotion:null);
  let feet=ground(unit.x)-altitude;
  const origin=unit.hp<=0?wreckOrigins.get(unit):null;
  const collapse=groundedWreck?clamp((reduced?Infinity:mechVisualTick-(visual.landing??origin?.tick??-Infinity))/40,0,1):0;
  if(groundedWreck&&collapse>.60){
    const wreck=jackalImages.get('wreck');
    g.save();g.globalAlpha=clamp((collapse-.60)/.40,0,1);
    const lost=(unit.jackalArms?.[0]?1:0)|(unit.jackalArms?.[1]?2:0);
    if(lost){
      // The composed wreck uses the approved layers without bringing back a lost arm.
      const paint=()=>{
        g.save();g.scale(facing*jackalScale,jackalScale);g.rotate(.91);g.translate(-395,-720);
        drawJackalArm(unit,1,facing>0?20:160,facing,null,false);
        paintJackal('bodyDamage3',0,0);
        for(const index of [1,0]){
          const leg=jackalLegPose({stride:0,bend:70,tuck:0,limp:true},index);
          g.save();g.translate(leg.x,leg.y);g.rotate(index?.9:-.7);
          paintJackal(index?'far':'nearDamage',0,0);g.restore();
        }
        drawJackalArm(unit,0,facing>0?20:160,facing,null,false);
        g.restore();
      };
      const footing=articulatedWreckGround(unit.x,'jackal/'+facing+'/'+lost,paint,unit);
      const y=wreckSettleY(unit,footing.y,origin?.y);
      g.save();g.translate(unit.x,y);g.rotate(footing.angle);paint();g.restore();
      drawWreckCombustion(g,unit.x,y-18,16);
    }else drawSettlingWreck(unit,wreck,[0,0,wreck.naturalWidth,wreck.naturalHeight],
      910*jackalScale,415*jackalScale,.5,1,facing);
    g.restore();
    if(collapse===1)return true;
  }
  if(unit.hp<=0&&origin)feet=Math.min(feet,origin.y+gravity*.25*(mechVisualTick-origin.tick)**2);
  g.save();g.translate(unit.x,feet);g.scale(facing*jackalScale,jackalScale);
  if(collapse){
    g.rotate(.62*collapse*collapse);
    g.globalAlpha=1-clamp((collapse-.60)/.40,0,1);
  }
  g.translate(-395,-850);
  const aiming=typeof enemyAim!=='undefined'&&enemyAim?.unit===unit&&!reduced?enemyAim:null;
  const angle=mechWeaponVisualAngle(unit,facing);
  const firing=firingVisual?.unit===unit?firingVisual:null;
  const activeArm=jackalArmIndex(unit);
  const spread=firing?unit.previousSalvo?.length>1:aiming&&gun(unit,aiming.slot)[4]===2;
  const aligned=index=>activeArm===index||spread&&jackalArmIndex(unit,1)===index;
  const flash=index=>aligned(index)?firing:null;
  g.save();g.translate(0,pose.bend);drawJackalArm(unit,1,angle,facing,flash(1),aligned(1));g.restore();
  for(const index of [1,0]){
    const leg=jackalLegPose(pose,index);
    g.save();g.translate(leg.x,leg.y);g.rotate(leg.rotation);g.scale(1,leg.scale);
    paintJackal(index?'far':pose.limp?'nearDamage':'near',0,0);g.restore();
  }
  g.translate(0,pose.bend+(pose.limp?Math.abs(pose.stride)*.42:0));
  const stage=Math.min(3,damageLevel(unit));
  paintJackal(stage?'bodyDamage'+stage:'body',0,0);
  drawJackalArm(unit,0,angle,facing,flash(0),aligned(0));
  g.restore();
  for(const [index,socket] of jackalAnchors.entries())if(unit.jackalArms?.[index])
    drawComponentCombustion(g,unit.x+facing*(socket.x-395)*jackalScale,
      feet+(socket.y-850+pose.bend)*jackalScale,6,index*37+17);
  if(stage>=3)drawMechWear(unit,3,unit.x,ground(unit.x)-altitude,facing,96,105,-48,-105);
  if(firing&&activeArm<0&&firing.age<12)drawWeaponDischarge(firing);
  return true;
}

function validJackalCheckpoint(unit,rosterLength) {
  const altitude=value=>Number.isFinite(value)&&value>=0&&value<=jackalHoverHeight;
  if(unit.jackalAltitude!==undefined&&(!altitude(unit.jackalAltitude)||unit.hp<=0))return false;
  if(unit.jackalNextJump!==undefined&&(!Number.isSafeInteger(unit.jackalNextJump)||unit.jackalNextJump<3))return false;
  if(unit.jackalCrash!==undefined){
    const crash=unit.jackalCrash;
    if(!crash||unit.hp!==0||!altitude(crash.altitude)||crash.altitude===0||
        !Number.isInteger(crash.ticks)||crash.ticks<0||jackalFallHeight(crash)<=0||
        (crash.pilot!==undefined&&(!Number.isInteger(crash.pilot)||crash.pilot<0||crash.pilot>=rosterLength)))return false;
  }
  if(unit.jackalArms===undefined)return true;
  if(!unit.jackalArms||typeof unit.jackalArms!=='object'||Array.isArray(unit.jackalArms))return false;
  return Object.entries(unit.jackalArms).every(([index,arm])=>
    ['0','1'].includes(index)&&arm&&Number.isFinite(arm.x)&&arm.x>=0&&arm.x<W&&
    [-1,1].includes(arm.facing)&&Number.isFinite(arm.angle)&&altitude(arm.altitude)&&
    (arm.y===undefined||Number.isFinite(arm.y)));
}
