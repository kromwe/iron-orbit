'use strict';

const heavyMechs={
  juggernaut:{seat:5,scale:.21,width:143,height:125,armour:155},
  hellfire:{seat:1,scale:.14,width:116,height:123,armour:145}
};
const heavyImages=new Map(), heavyFalls=new WeakMap();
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

function preloadHeavyMechs() {
  return ['juggernaut-parts','juggernaut-damage','hellfire0','hellfire1','hellfire2','hellfire3'].map(key=>{
    const asset=loadImage('./assets/images/heavy/'+key+'.png?v='+gameBuild.version);
    heavyImages.set(key,asset.image);
    return asset.ready;
  });
}

function heavyArsenal(unit) {
  if(typeof siegeMech==='function'&&siegeMech(unit))return siegeArsenal(unit);
  return unit.enemyUnitId==='hellfire' ? [railMortar,loadouts[1][3]] : [railMortar,loadouts[2][0]];
}

function heavyMounts(unit,slot) {
  const spec=typeof siegeMech==='function'&&siegeMech(unit);
  if(spec)return spec.mounts[slot]&&!siegeLost(unit,spec.mounts[slot])?[slot]:[];
  const first=unit.enemyUnitId==='hellfire'&&slot===0?2:0;
  return [first,first+1].filter(index=>!((unit.heavyLost||0)&(1<<index)));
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
  return {unit,x:unit.x,y:ground(unit.x),width,height,facing:aimFacing(unit,unit.angle),pieces:typeof siegeMech==='function'&&siegeMech(unit)?siegeHull(unit):heavyHull};
}

function heavyMuzzle(unit,angle,facing,mount,barrelAngle=angle,port=0) {
  if(typeof siegeMech==='function'&&siegeMech(unit))return siegeMuzzle(unit,angle,facing,mount,barrelAngle,port);
  const spec=heavyMech(unit), r=(facing===1?barrelAngle:180-barrelAngle)*Math.PI/180;
  const [px,py,dx,dy]=unit.enemyUnitId==='juggernaut' ?
    [jigMounts[mount][0],jigMounts[mount][1],jigMounts[mount][4],jigMounts[mount][5]] :
    [hellPivots[mount][0]-318,hellPivots[mount][1]-850,85,-50];
  return {x:unit.x+facing*spec.scale*(px+dx*Math.cos(r)+dy*Math.sin(r)),
    y:ground(unit.x)+spec.scale*(py-dx*Math.sin(r)+dy*Math.cos(r)),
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
function drawJuggernaut(unit,stage,stride,angle,visual,fall) {
  const cannon=index=>{
    if((unit.heavyLost||0)&(1<<index))return;
    const [x,y,px,py]=jigMounts[index];
    const recoil=visual?.heavyMount===index?14*Math.sin(Math.PI*clamp(visual.age/15,0,1)):0;
    g.save();g.translate(x,y);g.rotate(-angle);g.translate(-recoil,0);g.scale(.75,.75);
    jigPart('cannon'+(index+1),-px,-py);g.restore();
  };
  if(fall===1&&!unit.heavyLost){jigPart('wreck',-210,-216,420,216);return;}
  if(fall){g.translate(-18*fall,120*fall*fall);g.rotate(.48*fall*fall);}
  jigJoint('leg2',104+stride*14,-252+28*fall,101,28,1,-.07*stride-.65*fall);
  jigJoint('arm2',125,-434,39,87,.87,-stride*.045);
  cannon(1);
  jigPart(['core','minor','heavy','critical'][stage],stage?-193:-165,-555,stage?375:319,317);
  jigJoint('leg1',-46-stride*14,-258+32*fall,140,26,1,.07*stride+.70*fall);
  jigJoint('arm1',-108,-434,103,59,.87,stride*.045);
  cannon(0);
}

function drawHellfire(unit,stage,stride,angle,visual,fall) {
  const art=heavyImages.get('hellfire'+stage);
  if(fall){g.translate(-20*fall,185*fall*fall);g.rotate(.43*fall*fall);}
  g.translate(-318,-850);
  const part=(index,twist=0,dx=0,dy=0)=>{
    const [x,y]=hellPivots[index];
    g.save();g.translate(dx+x,dy+y);g.rotate(twist);g.translate(-x,-y);
    paintFactionLayer(g,art,index===6?'hull':'limb',index%4*319,Math.floor(index/4)*425,319,425,0,0,637,850);
    g.restore();
  };
  part(5,-stride*.075-.74*fall,-stride*15,Math.min(0,stride)*18);
  part(4,stride*.075+.75*fall,stride*15,-Math.max(0,stride)*18);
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

const hellfireWreckParts=new WeakMap();
function drawHellfireWreck(unit,spec,facing,reduced){
  const origin=wreckOrigins.get(unit), age=reduced||!origin?Infinity:mechVisualTick-origin.tick;
  let pieces=hellfireWreckParts.get(unit);
  if(!pieces){
    pieces=[5,1,3,6,4,0,2].filter(index=>!((unit.heavyLost??0)&(1<<index)))
      .map(index=>({index}));
    hellfireWreckParts.set(unit,pieces);
  }
  const image=heavyImages.get('hellfire3');
  for(const piece of pieces){
    const {index}=piece, [px,py]=hellPivots[index];
    const fraction=clamp((age-index*2)/62,0,1);
    const ease=fraction*fraction*(3-2*fraction);
    const drift=[-26,27,-27,22,-18,17,3][index];
    const x=clamp(unit.x+facing*((px-318)*spec.scale+drift*ease),0,W-1);
    const angle=[-.79,.9,-1.3,1.34,-.71,.65,.94][index]*ease;
    const rect=[index%4*319,Math.floor(index/4)*425,319,425];
    const support=fraction===1&&piece.revision===terrainRevision?piece.support:
      terrainSpriteSupport(ground,spriteSupportOutline(image,rect),x,
        637*spec.scale,850*spec.scale,angle,px/637,py/850,1,facing);
    if(fraction===1){piece.revision=terrainRevision;piece.support=support;}
    const start=age===Infinity?support:(origin?.y??ground(unit.x))+(py-850)*spec.scale;
    const y=wreckSettleY(piece,support,start,1.8);
    g.save();g.translate(x,y);g.scale(facing*spec.scale,spec.scale);g.rotate(angle);
    paintFactionLayer(g,image,index===6?'wreck':'limb',...rect,-px,-py,637,850);g.restore();
    if(index===6)drawWreckCombustion(g,x,y-7,18);
    else if(index===0||index===3)drawComponentCombustion(g,x,y,6,index+21);
  }
}

function drawHeavyMech(unit) {
  if(typeof siegeMech==='function'&&siegeMech(unit))return drawSiegeMech(unit);
  if(!heavyImages.size)return false;
  const spec=heavyMech(unit), reduced=windMotionReduced(), facing=aimFacing(unit,unit.angle);
  drawHeavyDebris(unit,spec,reduced);
  if(unit.hp<=0&&unit.enemyUnitId==='hellfire'){drawHellfireWreck(unit,spec,facing,reduced);return true;}
  if(unit.hp<=0&&!heavyFalls.has(unit))heavyFalls.set(unit,wreckOrigins.get(unit)?.tick??mechVisualTick-56);
  const fall=unit.hp<=0?(reduced?1:clamp((mechVisualTick-heavyFalls.get(unit))/56,0,1)):0;
  const ratio=unit.hp/unit.max, stage=ratio>.75?0:ratio>.5?1:ratio>.25?2:3;
  const stride=!reduced&&heavyMotion?.unit===unit?Math.sin(heavyMotion.tick/35*2*Math.PI):0;
  const visual=firingVisual?.unit===unit?firingVisual:null;
  const angle=mechWeaponVisualAngle(unit,facing);
  const aiming=typeof enemyAim!=='undefined'&&enemyAim?.unit===unit;
  const from=aiming?enemyAim.enforcerFacing:facing;
  const yaw=!reduced&&from!==facing ? Math.cos(Math.PI*enemyAim.age/enemyAim.duration) : 1;
  const direction=reduced?facing:from*Math.sign(yaw||1)*(.14+.86*Math.abs(yaw));
  const draw=unit.enemyUnitId==='juggernaut'?drawJuggernaut:drawHellfire;
  const paint=(standing,dy)=>{
    g.save();g.translate(0,dy);
    g.scale((standing?direction:facing)*spec.scale,spec.scale);
    draw(unit,stage,standing?stride:0,
      standing&&!fall?(facing===1?angle:180-angle)*Math.PI/180:0,
      standing?visual:null,standing?fall:1);
    g.restore();
  };
  const floor=ground(unit.x);
  if(fall){
    const footing=articulatedWreckGround(unit.x,unit.enemyUnitId+'/'+facing+'/'+(unit.heavyLost??0),
      ()=>paint(false,0),unit);
    const origin=wreckOrigins.get(unit);
    const fading=unit.enemyUnitId==='juggernaut'&&!unit.heavyLost;
    const blend=fading?clamp((fall-.72)/.28,0,1):fall===1?1:0;
    if(fall<1){
      g.save();g.globalAlpha=1-blend;g.translate(unit.x,Math.min(floor,origin?.y??floor));
      paint(true,0);g.restore();
    }
    if(blend){
      const y=wreckSettleY(unit,footing.y,origin?.y,1.9);
      g.save();g.globalAlpha=blend;g.translate(unit.x,y);g.rotate(footing.angle);
      paint(false,0);g.restore();
      drawWreckCombustion(g,unit.x,y-25,18);
    }
  }else{
    g.save();g.translate(unit.x,floor);paint(true,0);g.restore();
  }
  if(!fall){
    const sockets=unit.enemyUnitId==='juggernaut'?jigMounts:hellPivots.slice(0,4).map(([x,y])=>[x-318,y-850]);
    for(const [index,[x,y]] of sockets.entries())if((unit.heavyLost??0)&(1<<index))
      drawComponentCombustion(g,unit.x+direction*spec.scale*x,floor+spec.scale*y,7,index*23+11);
  }
  if(visual&&visual.age<12)drawWeaponDischarge(visual);
  return true;
}
