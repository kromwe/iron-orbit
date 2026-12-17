'use strict';

const enforcerScale=.116, enforcerWidth=126, enforcerHeight=110, enforcerShieldCapacity=45;
const enforcerLayers=new Map();
let enforcerRig, enforcerMotion=null;
const enforcerHulls=[
  [[-25,-102],[26,-102],[35,-57],[-29,-48]],
  [[-29,-57],[25,-57],[33,0],[-36,0]]
];
const enforcerGuard=[[15,-85],[53,-85],[54,-20],[17,-20]];

function isEnforcer(unit) { return unit?.enemyUnitId==='enforcer'; }

function preloadEnforcer() {
  const root='./assets/images/enforcer/',version='?v='+gameBuild.version;
  const ready=['parts','damage','shield'].map(key=>{
    const asset=loadImage(root+'ef04-enforcer-'+key+'.png'+version);
    enforcerLayers.set(key,asset.image);
    return asset.ready;
  });
  return Promise.all([...ready,fetch(root+'ef04-enforcer-rig.json'+version).then(response=>{
    if(!response.ok)throw Error('Could not load the Enforcer rig');
    return response.json();
  }).then(rig=>{enforcerRig=rig;})]);
}

function enforcerShield(unit) { return unit.enforcerShield ?? enforcerShieldCapacity; }

function validEnforcerCheckpoint(unit,index,operation) {
  if(!isEnforcer(unit))return unit.enforcerShield===undefined&&unit.enforcerDebris===undefined;
  if(index===0||unit.ai!==true||unit.t!==2||unit.vehicleId||!['campaign','arcade'].includes(operation))return false;
  const hp=enforcerShield(unit), debris=unit.enforcerDebris;
  return Number.isFinite(hp)&&hp>=0&&hp<=enforcerShieldCapacity&&
    (hp===0 ? debris&&Number.isFinite(debris.x)&&debris.x>=0&&debris.x<W&&[1,-1].includes(debris.dir)&&(debris.y===undefined||Number.isFinite(debris.y)) : debris===undefined);
}

function enforcerCollisionBody(unit) {
  const pieces=enforcerShield(unit)>0 ? [...enforcerHulls,enforcerGuard] : enforcerHulls;
  return {unit,x:unit.x,y:ground(unit.x),facing:aimFacing(unit,unit.angle),width:enforcerWidth,height:enforcerHeight,pieces};
}

function enforcerShieldDamage(unit,damage,x,y) {
  const hp=enforcerShield(unit);
  const side=(x-unit.x)*aimFacing(unit,unit.angle), height=ground(unit.x)-y;
  if(hp<=0||damage<=0||side<15||side>55||height<20||height>86)return damage;
  const absorbed=Math.min(hp,damage);
  unit.enforcerShield=hp-absorbed;
  if(unit.enforcerShield===0){
    const dir=aimFacing(unit,unit.angle);
    const x=clamp(unit.x+dir*52,0,W-1);
    unit.enforcerDebris={x,dir,y:ground(x-dir*30)-66};
    enforcerFalls.set(unit,typeof mechVisualTick==='number'?mechVisualTick:0);
    if(typeof playEnergyShieldCue==='function')playEnergyShieldCue('offline');
  }else if(typeof playEnergyShieldCue==='function')playEnergyShieldCue('impact');
  return damage-absorbed;
}

const enforcerFalls=new WeakMap();
function enforcerMuzzle(unit,angle,facing,barrelAngle=angle) {
  const r=(facing===1?barrelAngle:180-barrelAngle)*Math.PI/180;
  const ax=-150, ay=-663;
  const x=unit.x+facing*enforcerScale*(ax+275*Math.cos(r)+73*Math.sin(r));
  const y=ground(unit.x)+enforcerScale*(ay-275*Math.sin(r)+73*Math.cos(r));
  const heading=angle*Math.PI/180;
  return {x,y,dx:Math.cos(heading),dy:-Math.sin(heading)};
}

function beginEnforcerTurn(unit) {
  if(!isEnforcer(unit)||unit.hp<=0||busy||paused||over||units[turn]!==unit)return false;
  const stride=(systemOffline(unit,'power')?8:19)*(typeof mobilityMultiplier==='function'?mobilityMultiplier(unit):1);
  if(!stride)return false;
  const to=stalkerDestination(unit,stride,enforcerWidth);
  if(to===unit.x)return false;
  enforcerMotion={unit,from:unit.x,to,age:0};
  busy=true;
  sync();
  return true;
}

function tickEnforcerMotion() {
  const {unit,from,to}=enforcerMotion;
  const t=windMotionReduced()?1:Math.min(1,++enforcerMotion.age/32);
  unit.x=from+(to-from)*t*t*(3-2*t);
  if(t<1)return;
  enforcerMotion=null;
  busy=false;
  takeAITurn(unit,true,true);
}

function enforcerPart(key,x,y,w,h) {
  const {atlas,sourceRect:[sx,sy,sw,sh]}=enforcerRig.sprites[key];
  const image=enforcerLayers.get(atlas);
  const mask=['core','minor','heavy','critical'].includes(key)?'hull':
    key==='wreck'?'wreck':['shield','broken'].includes(key)?'plate':'limb';
  if(typeof paintFactionLayer==='function')paintFactionLayer(g,image,mask,sx,sy,sw,sh,x,y,w??sw,h??sh);
  else g.drawImage(image,sx,sy,sw,sh,x,y,w??sw,h??sh);
}

function enforcerJoint(key,x,y,px,py,scale,angle=0) {
  g.save();
  g.translate(x,y);g.rotate(angle);g.scale(scale,scale);
  enforcerPart(key,-px,-py);g.restore();
}

function drawEnforcerWreck(debris){
  if(!debris)enforcerPart('wreck',-365,-470);
  else {
    enforcerJoint('far',105,-270,94,50,.87,-.98);
    enforcerJoint('arm',165,-412,84,165,.57,.68);
    g.save();g.translate(-35,-344);g.rotate(.29);enforcerPart('critical',-221,-245,442,490);g.restore();
    enforcerJoint('near',-65,-265,203,50,.87,.88);
    enforcerJoint('cannon',-125,-300,190,124,.95,.2);
  }
}

function drawEnforcer(unit) {
  if(!enforcerRig)return false;
  const debris=unit.enforcerDebris, hp=enforcerShield(unit), reduced=windMotionReduced();
  const tick=mechVisualTick, facing=aimFacing(unit,unit.angle);
  if(debris){
    const t=reduced?1:clamp((tick-(enforcerFalls.get(unit)??tick-40))/40,0,1);
    const x=debris.x-debris.dir*30*(1-t);
    const angle=debris.dir*(.1+t*1.34);
    const {atlas,sourceRect}=enforcerRig.sprites.broken;
    const [, , width,height]=sourceRect, scale=.068;
    const outline=spriteSupportOutline(enforcerLayers.get(atlas),sourceRect);
    const floor=terrainSpriteSupport(ground,outline,x,width*scale,height*scale,angle,190/width,307/height,debris.dir);
    const start=debris.y??floor-55;
    const y=wreckSettleY(debris,Math.min(floor,start+(floor-start)*t-12*Math.sin(t*Math.PI)),t===1?floor:start);
    g.save();g.translate(x,y);g.rotate(angle);g.scale(debris.dir*scale,scale);
    enforcerPart('broken',-190,-307);g.restore();
    drawComponentCombustion(g,x,y,7,29);
  }
  if(unit.hp<=0){
    const paint=()=>{
      g.save();g.scale(facing*enforcerScale,enforcerScale);
      drawEnforcerWreck(debris);g.restore();
    };
    const footing=articulatedWreckGround(unit.x,'enforcer/'+facing+'/'+!!debris,paint,unit);
    const origin=wreckOrigins.get(unit);
    const age=windMotionReduced()||!origin?Infinity:mechVisualTick-origin.tick;
    const progress=clamp(age/39,0,1);
    if(progress<1){
      // The arm, turret and legs fold independently before the wreck pose takes over.
      const start=Math.min(ground(unit.x),origin.y+gravity*.20*age*age);
      g.save();g.translate(unit.x,start);g.scale(facing*enforcerScale,enforcerScale);
      g.globalAlpha=1-clamp((progress-.60)/.40,0,1);
      g.rotate(.23*progress*progress);g.translate(0,75*progress);
      enforcerJoint('far',139,-452+96*progress,94,50,1,-.8*progress);
      enforcerJoint('arm',153,-683,84,165,.57,.66*progress);
      if(!debris)enforcerJoint('broken',214,-511,42,251,.57,-.4*progress);
      enforcerPart('critical',-215,-902,442,490);
      enforcerJoint('near',-48,-452+105*progress,203,50,1,.93*progress);
      enforcerJoint('cannon',-150,-663,190,124,1,.22*progress);
      g.restore();
    }
    if(progress>.60){
      const y=wreckSettleY(unit,footing.y,origin?.y,1.25);
      g.save();g.globalAlpha=clamp((progress-.60)/.40,0,1);
      g.translate(unit.x,y);g.rotate(footing.angle);paint();g.restore();
      drawWreckCombustion(g,unit.x,y-16,16);
    }
    return true;
  }
  g.save();g.translate(unit.x,ground(unit.x));
  const aiming=typeof enemyAim!=='undefined'&&enemyAim?.unit===unit;
  const previous=aiming ? enemyAim.enforcerFacing : facing;
  const yaw=!reduced&&previous!==facing ? Math.cos(Math.PI*clamp(enemyAim.age/enemyAim.duration,0,1)) : -1;
  const direction=previous===facing?facing:previous*Math.sign(yaw||1)*(.12+.88*Math.abs(yaw));
  g.scale(enforcerScale*direction,enforcerScale);
  const stride=!reduced&&enforcerMotion?.unit===unit?Math.sin(enforcerMotion.age/32*Math.PI*2):0;
  g.translate(0,3*Math.abs(stride));
  enforcerJoint('far',139+18*stride,-452-Math.max(0,-stride)*16,94,50,1,-stride*.055);
  enforcerJoint('arm',153,-683,84,165,.57,-.025*stride);
  if(hp>0)enforcerJoint(hp>enforcerShieldCapacity/2?'shield':'broken',214,-511,42,251,.57,-.035*stride);
  const ratio=unit.hp/unit.max;
  enforcerPart(ratio>.75?'core':ratio>.5?'minor':ratio>.25?'heavy':'critical',-215,-902,442,490);
  enforcerJoint('near',-48-18*stride,-452-Math.max(0,stride)*16,203,50,1,stride*.055);
  const visual=firingVisual?.unit===unit?firingVisual:null;
  const angle=mechWeaponVisualAngle(unit,facing), elevation=(facing===1?angle:180-angle)*Math.PI/180;
  const recoil=visual&&!reduced ? 25*Math.max(0,1-visual.age/20) : 0;
  enforcerJoint('cannon',-150-recoil,-663,190,124,1,-elevation);
  g.restore();
  if(debris)drawComponentCombustion(g,unit.x+direction*153*enforcerScale,
    ground(unit.x)+(-625+3*Math.abs(stride))*enforcerScale,6,14);
  if(visual&&visual.age<16)drawWeaponDischarge(visual);
  return true;
}
