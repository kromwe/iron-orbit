'use strict';

const heavyMechs={
  juggernaut:{seat:5,scale:.21,width:143,height:125,armour:155},
  hellfire:{seat:1,scale:.14,width:116,height:123,armour:145}
};
const heavyImages=new Map();
let heavyMotion=null;
const jigParts={
  core:[103,10,319,317],cannon1:[546,39,454,220],cannon2:[1052,105,437,155],
  arm1:[147,348,189,301],arm2:[689,329,159,324],leg1:[139,678,239,290],leg2:[632,681,270,283],
  broken1:[1036,437,471,171],broken2:[1032,737,452,204]
};
const jigDamage={minor:[128,11,527,462],heavy:[876,12,525,461],critical:[130,521,526,475],wreck:[762,571,762,395]};
const jigMounts=[[-103,-529,106,167,257,-49],[65,-544,42,105,292,-37]];
const hellKeys=['leftBank','rightBank','leftArm','rightArm','leftLeg','rightLeg','body'];
const hellBounds=[[44,7,332,185],[340,30,595,202],[7,312,201,530],[500,342,630,536]];
const heavyDetachTimes=new WeakMap();
const hellPivots=[[191,166],[470,181],[116,332],[550,361],[270,425],[425,438],[318,310]];
const heavyHull=[
  [[-39,-110],[34,-110],[45,-47],[-48,-47]],
  [[-38,-50],[34,-50],[43,0],[-43,0]]
];

function heavyMech(unit) { return heavyMechs[unit?.enemyUnitId] ?? (typeof siegeMech==='function'?siegeMech(unit):undefined); }

function preloadHeavyMechs(id) {
  return ['juggernaut-parts','juggernaut-damage','hellfire0','hellfire1','hellfire2','hellfire3'].filter(key=>!id||key.startsWith(id)).map(key=>{
    const asset=loadImage('./assets/images/heavy/'+key+'.png?v='+gameBuild.version);
    heavyImages.set(key,asset.image);
    return asset.ready;
  });
}

function heavyArsenal(unit) {
  if(typeof siegeMech==='function'&&siegeMech(unit))return siegeArsenal(unit);
  return unit.enemyUnitId==='hellfire' ? [railMortar,loadouts[1][3]] : [railMortar,loadouts[2][0]];
}

function heavyMountOperational(unit,mount){
  const spec=typeof siegeMech==='function'&&siegeMech(unit);
  return spec?Boolean(spec.mounts[mount]&&!siegeLost(unit,spec.mounts[mount])):
    !((unit.heavyLost||0)&(1<<mount));
}
function heavyMounts(unit,slot) {
  const spec=typeof siegeMech==='function'&&siegeMech(unit);
  if(spec)return heavyMountOperational(unit,slot)?[slot]:[];
  const first=unit.enemyUnitId==='hellfire'&&slot===0?2:0;
  return [first,first+1].filter(index=>heavyMountOperational(unit,index));
}

function heavySalvo(unit,slot) {
  if(typeof siegeMech==='function'&&siegeMech(unit))return siegeSalvo(unit,slot);
  const mounts=heavyMounts(unit,slot);
  const barrage=unit.enemyUnitId==='hellfire'&&slot===1;
  return Array.from({length:mounts.length*(barrage?8:1)},(_,i)=>({
    mount:mounts[i%mounts.length],delay:i*(barrage?7:4),
    offset:barrage?[-4,0,4,1,-2,3,-3,2][Math.floor(i/mounts.length)]:0,
    damage:barrage?5:unit.enemyUnitId==='juggernaut'?32:20
  }));
}

function damageHeavyMounts(unit,previous,x,y,direct) {
  if(typeof siegeMech==='function'&&siegeMech(unit))return siegeImpactComponent(unit,previous,x,y,direct);
  if(unit.hp<=0||!direct)return;
  const side=(x-unit.x)*aimFacing(unit,unit.angle)>0?1:0;
  const top=ground(unit.x)-y>74;
  const bit=1<<(side+(unit.enemyUnitId==='hellfire'&&!top?2:0));
  const threshold=bit&3 ? .60 : .34;
  const crossed=value=>previous/unit.max>value&&unit.hp/unit.max<=value;
  if(((unit.heavyLost||0)&bit)||!(crossed(threshold)||crossed(.18)))return;
  unit.heavyLost=(unit.heavyLost||0)|bit;
  const index=Math.log2(bit), facing=aimFacing(unit,unit.angle);
  const x0=clamp(unit.x+facing*(side?47:-47),0,W-1);
  (unit.heavyDebris??=[]).push({index,x:x0,facing,y:ground(x0)-61});
  if(!heavyDetachTimes.has(unit))heavyDetachTimes.set(unit,new Map());
  heavyDetachTimes.get(unit).set(index,mechVisualTick);
}

function validHeavyCheckpoint(unit,index,operation) {
  const spec=heavyMech(unit);
  if(!spec)return unit.heavyLost===undefined&&unit.heavyDebris===undefined;
  const lost=unit.heavyLost??0;
  const parts=spec.components?.length??(unit.enemyUnitId==='hellfire'?4:2);
  return index>0&&unit.ai===true&&!unit.vehicleId&&unit.t===spec.seat&&
    ['campaign','arcade',unit.enemyUnitId+'-test'].includes(operation)&&Number.isInteger(lost)&&
    lost>=0&&lost<(1<<parts)&&
    (unit.heavyDebris===undefined||Array.isArray(unit.heavyDebris)&&unit.heavyDebris.length<=parts&&
      new Set(unit.heavyDebris.map(part=>part?.index)).size===unit.heavyDebris.length&&
      unit.heavyDebris.every(part=>part&&Number.isInteger(part.index)&&part.index>=0&&part.index<parts&&
        (lost&(1<<part.index))&&Number.isFinite(part.x)&&part.x>=0&&part.x<W&&[1,-1].includes(part.facing)&&
        (part.y===undefined||Number.isFinite(part.y))&&
        (part.pieces===undefined||typeof validSiegeDebris==='function'&&validSiegeDebris(unit,part))));
}

function heavyCollisionBody(unit) {
  const {width,height}=heavyMech(unit);
  return {unit,x:unit.x,y:groundedMechSupport(unit),width,height,facing:aimFacing(unit,unit.angle),pieces:typeof siegeMech==='function'&&siegeMech(unit)?siegeHull(unit):heavyHull};
}

function heavyMuzzle(unit,angle,facing,mount,barrelAngle=angle,port=0) {
  if(typeof siegeMech==='function'&&siegeMech(unit))return siegeMuzzle(unit,angle,facing,mount,barrelAngle,port);
  const spec=heavyMech(unit), r=(facing===1?barrelAngle:180-barrelAngle)*Math.PI/180;
  const [px,py,dx,dy]=unit.enemyUnitId==='juggernaut' ?
    [jigMounts[mount][0],jigMounts[mount][1],jigMounts[mount][4],jigMounts[mount][5]] :
    [hellPivots[mount][0]-318,hellPivots[mount][1]-850,85,-50];
  return {x:unit.x+facing*spec.scale*(px+dx*Math.cos(r)+dy*Math.sin(r)),
    y:groundedMechSupport(unit,unit.x,facing)+spec.scale*(py-dx*Math.sin(r)+dy*Math.cos(r)),
    dx:Math.cos(angle*Math.PI/180),dy:-Math.sin(angle*Math.PI/180)};
}

function beginHeavyTurn(unit) {
  if(!heavyMech(unit)||unit.hp<=0||busy||paused||over||units[turn]!==unit)return false;
  const spec=heavyMech(unit);
  if(spec.components?.slice(-2).some(key=>siegeLost(unit,key)))return false;
  const stride=(spec.stride??17)*(typeof mobilityMultiplier==='function'?mobilityMultiplier(unit):1);
  if(!stride)return false;
  const to=stalkerDestination(unit,systemOffline(unit,'power')?Math.floor(stride/2):stride,spec.width);
  if(to===unit.x)return false;
  heavyMotion={unit,from:unit.x,to,tick:0,duration:spec.walkTicks??35};busy=true;sync();
  return true;
}

function tickHeavyMotion() {
  const {unit,from,to,duration=35}=heavyMotion;
  const t=windMotionReduced()?1:Math.min(1,++heavyMotion.tick/duration);
  unit.x=from+(to-from)*t*t*(3-2*t);
  if(t<1)return;
  heavyMotion=null;busy=false;takeAITurn(unit,true,true);
}

function jigPart(key,x,y,w,h) {
  const [sx,sy,sw,sh]=jigParts[key]??jigDamage[key];
  const image=heavyImages.get(jigParts[key]?'juggernaut-parts':'juggernaut-damage');
  const mask=['core','minor','heavy','critical'].includes(key)?'hull':key==='wreck'?'wreck':'limb';
  paintFactionLayer(g,image,mask,sx/2,sy/2,sw/2,sh/2,x,y,w??sw,h??sh);
}
function jigJoint(key,x,y,px,py,scale,angle=0) {
  g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale);
  jigPart(key,-px,-py);g.restore();
}
function drawJuggernaut(unit,stage,stride,angle,visual) {
  const cannon=index=>{
    if((unit.heavyLost||0)&(1<<index))return;
    const [x,y,px,py]=jigMounts[index];
    const recoil=visual?.heavyMount===index?14*Math.sin(Math.PI*clamp(visual.age/15,0,1)):0;
    g.save();g.translate(x,y);g.rotate(-angle);g.translate(-recoil,0);g.scale(.75,.75);
    jigPart('cannon'+(index+1),-px,-py);g.restore();
  };
  jigJoint('leg2',104+stride*14,-252,101,28,1,-.07*stride);
  jigJoint('arm2',125,-434,39,87,.87,-stride*.045);
  cannon(1);
  jigPart(['core','minor','heavy','critical'][stage],stage?-193:-165,-555,stage?375:319,317);
  jigJoint('leg1',-46-stride*14,-258,140,26,1,.07*stride);
  jigJoint('arm1',-108,-434,103,59,.87,stride*.045);
  cannon(0);
}

function drawHellfire(unit,stage,stride,angle,visual) {
  const art=heavyImages.get('hellfire'+stage);
  g.translate(-318,-850);
  const part=(index,twist=0,dx=0,dy=0)=>{
    const [x,y]=hellPivots[index];
    g.save();g.translate(dx+x,dy+y);g.rotate(twist);g.translate(-x,-y);
    paintFactionLayer(g,art,index===6?'hull':'limb',index%4*319,Math.floor(index/4)*425,319,425,0,0,637,850);
    g.restore();
  };
  part(5,-stride*.075,-stride*15,Math.min(0,stride)*18);
  part(4,stride*.075,stride*15,-Math.max(0,stride)*18);
  // The banks and brackets sit behind the upper chassis.
  for(const index of [0,1])if(!((unit.heavyLost||0)&(1<<index))){
    const [x,y]=hellPivots[index];
    g.fillStyle='#35383a';g.strokeStyle='#77716a';g.lineWidth=3;
    g.beginPath();g.roundRect(x-20,y-7,40,32,7);g.fill();g.stroke();
    part(index,-angle,0,visual?.heavyMount===index?-9*Math.max(0,1-visual.age/12):0);
  }
  if(!((unit.heavyLost||0)&8))part(3,visual?.heavyMount===3?-angle:-stride*.035);
  part(6);
  if(!((unit.heavyLost||0)&4))part(2,visual?.heavyMount===2?-angle:stride*.035);
}

function drawHeavyDebris(unit,spec,reduced) {
  for(const {index,x,facing,y:start} of unit.heavyDebris??[]){
    const since=heavyDetachTimes.get(unit)?.get(index);
    const t=reduced||since===undefined?1:clamp((mechVisualTick-since)/40,0,1);
    const juggernaut=unit.enemyUnitId==='juggernaut', scale=spec.scale*(juggernaut?1:.78);
    const art=heavyImages.get(juggernaut?'juggernaut-parts':'hellfire3');
    const [a,b,c,d]=juggernaut?jigParts['broken'+(index+1)]:hellBounds[index];
    const w=juggernaut?170:c-a,h=juggernaut?56:d-b;
    const rect=juggernaut?[a/2,b/2,c/2,d/2]:[index%4*319+Math.round(a/2),
      Math.floor(index/4)*425+Math.round(b/2),Math.floor(w/2),Math.floor(h/2)];
    const floor=terrainSpriteSupport(ground,spriteSupportOutline(art,rect),x,w*scale,h*scale,0,.5,1,1,facing);
    const origin=start??floor-61;
    const y=wreckSettleY(unit.heavyDebris.find(part=>part.index===index),
      Math.min(floor,origin+(floor-origin)*t)-14*Math.sin(t*Math.PI),t===1?floor:origin,1.4);
    g.save();g.translate(x,y);g.scale(scale*facing,scale);
    paintFactionLayer(g,art,'limb',...rect,-w/2,-h,w,h);
    g.restore();
    drawComponentCombustion(g,x,y-4,7,index*23);
  }
}

function drawJuggernautCollapse(unit,spec,facing){
  return drawMechanicalCollapse(unit,facing,1.95,()=>{
    const part=(name,key,x,y,px,py,k,drift,angle,role,delay=0,dimensions=key)=>{
      const [sx,sy,w,h]=key, [,,dw,dh]=dimensions;
      return wreckLayer(heavyImages.get(name),x*spec.scale,y*spec.scale,dw*k*spec.scale,dh*k*spec.scale,
        px/dw,py/dh,drift,angle,role,{rect:[sx/2,sy/2,w/2,h/2],delay,knee:role==='limb'&&y>=-260?.58:undefined});
    };
    const pieces=[
      part('juggernaut-parts',jigParts.leg2,104,-252,101,28,1,19,-1.08,'limb'),
      part('juggernaut-parts',jigParts.arm2,125,-434,39,87,.87,34,.84,'limb',8),
      part('juggernaut-damage',jigDamage.critical,-5,-401,188,154,1,-15,.97,'hull',9,[0,0,375,317]),
      part('juggernaut-parts',jigParts.leg1,-46,-258,140,26,1,-23,1.21,'limb',3),
      part('juggernaut-parts',jigParts.arm1,-108,-434,103,59,.87,-32,-.89,'limb',6)
    ];
    for(const [i,[x,y,px,py]] of jigMounts.entries())if(!((unit.heavyLost??0)&(1<<i)))
      pieces.push(part('juggernaut-parts',jigParts['cannon'+(i+1)],x,y,px,py,.75,
        i?44:-39,i?.34:-.47,'limb',11+i*4));
    return pieces;
  });
}

function drawHellfireWreck(unit,spec,facing){
  return drawMechanicalCollapse(unit,facing,1.7,()=>{
    const image=heavyImages.get('hellfire3');
    return [5,1,3,6,4,0,2].filter(index=>!((unit.heavyLost??0)&(1<<index))).map(index=>{
      const [px,py]=hellPivots[index];
      return wreckLayer(image,(px-318)*spec.scale,(py-850)*spec.scale,637*spec.scale,850*spec.scale,
        px/637,py/850,[-30,33,-28,28,-26,27,10][index],[-.63,.83,-1.22,1.20,-1.41,1.28,-1.1][index],
        index===6?'hull':'limb',{rect:[index%4*319,Math.floor(index/4)*425,319,425],delay:index===6?10:index*2,knee:index===4||index===5?.56:undefined});
    });
  });
}

function drawHeavyMech(unit,shieldPoints) {
  if(typeof siegeMech==='function'&&siegeMech(unit))return drawSiegeMech(unit,shieldPoints);
  if(!heavyImages.size)return false;
  const spec=heavyMech(unit), reduced=windMotionReduced(), facing=aimFacing(unit,unit.angle);
  drawHeavyDebris(unit,spec,reduced);
  if(unit.hp<=0)return unit.enemyUnitId==='hellfire'?drawHellfireWreck(unit,spec,facing):drawJuggernautCollapse(unit,spec,facing);
  const ratio=unit.hp/unit.max, stage=ratio>.75?0:ratio>.5?1:ratio>.25?2:3;
  const stride=!reduced&&heavyMotion?.unit===unit?Math.sin(heavyMotion.tick/35*2*Math.PI):0;
  const visual=firingVisual?.unit===unit?firingVisual:null;
  const angle=mechWeaponVisualAngle(unit,facing);
  const aiming=typeof enemyAim!=='undefined'&&enemyAim?.unit===unit;
  const from=aiming?enemyAim.enforcerFacing:facing;
  const yaw=!reduced&&from!==facing ? Math.cos(Math.PI*enemyAim.age/enemyAim.duration) : 1;
  const direction=reduced?facing:from*Math.sign(yaw||1)*(.14+.86*Math.abs(yaw));
  const draw=unit.enemyUnitId==='juggernaut'?drawJuggernaut:drawHellfire;
  const floor=groundedMechSupport(unit);
  g.save();g.translate(unit.x,floor);g.scale(direction*spec.scale,spec.scale);
  draw(unit,stage,stride,(facing===1?angle:180-angle)*Math.PI/180,visual);
  g.restore();
  {
    const sockets=unit.enemyUnitId==='juggernaut'?jigMounts:hellPivots.slice(0,4).map(([x,y])=>[x-318,y-850]);
    for(const [index,[x,y]] of sockets.entries())if((unit.heavyLost??0)&(1<<index))
      drawComponentCombustion(g,unit.x+direction*spec.scale*x,floor+spec.scale*y,7,index*23+11);
  }
  if(visual&&visual.age<12)drawWeaponDischarge(visual);
  return true;
}
