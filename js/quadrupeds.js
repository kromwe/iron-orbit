'use strict';

const quadModels={spectre:{seat:0,scale:.24,width:115,height:108},
  scorpion:{seat:3,scale:.25,width:119,height:100}};
const quadImages=new Map(), quadDamageCache=new Map(), quadDetachClock=new WeakMap(), quadLiveFrames=new WeakMap(), quadDetachedParts=new WeakMap(), quadGroundedParts=new WeakMap();
let quadRig, quadSupportMotion=new WeakMap();
const quadHull=[
  [[-48,-77],[48,-77],[50,-35],[-50,-35]],
  [[-45,-52],[45,-52],[55,0],[-55,0]]
];

function quadMech(unit){return quadModels[unit?.enemyUnitId];}
function quadArsenal(unit){return [unit.enemyUnitId==='spectre'?loadouts[4][1]:loadouts[3][0]];}

function preloadQuadrupeds(selected){
  const root='./assets/images/quadrupeds/',version='?v='+gameBuild.version;
  const loads=Object.keys(quadModels).filter(id=>!selected||selected===id).map(id=>{
    const asset=loadImage(root+id+'.png'+version);
    quadImages.set(id,asset.image);return asset.ready;
  });
  return Promise.all([...loads,fetch(root+'rig.json'+version).then(response=>{
    if(!response.ok)throw Error('Could not load quadruped sprite registrations');
    return response.json();
  }).then(rig=>{quadRig=rig;})]);
}

function quadDamageTexture(id,key,stage,atlas,rect){
  const cacheKey=id+'/'+key+'/'+stage;
  if(!stage)return null;
  if(quadDamageCache.has(cacheKey))return quadDamageCache.get(cacheKey);
  let texture=null;
  try{
    const [sx,sy,w,h]=rect;
    const tile=document.createElement('canvas');tile.width=w;tile.height=h;
    const ctx=tile.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(atlas,sx,sy,w,h,0,0,w,h);
    const frame=ctx.getImageData(0,0,w,h), pixels=frame.data;
    let seed=(key==='bodyLeft'?4:key.length)*731+1234;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
    const scars=[];
    const count=key.startsWith('body')?stage*4:stage*2;
    for(let i=0;i<count;i++){
      for(let attempt=0;attempt<64;attempt++){
        const x=Math.floor(w*(.12+.76*random())),y=Math.floor(h*(.12+.76*random()));
        if(pixels[(y*w+x)*4+3]<235)continue;
        const angle=random()*Math.PI*2;
        scars.push([x,y,Math.min(w,h)*(.035+random()*.052),Math.cos(angle),Math.sin(angle)]);
        break;
      }
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const p=(y*w+x)*4;
      if(!pixels[p+3])continue;
      const lum=(pixels[p]+pixels[p+1]+pixels[p+2])/3;
      let shade=1-stage*.045, metal=0;
      for(const [cx,cy,r,cos,sin] of scars){
        const dx=x-cx,dy=y-cy;
        if(Math.abs(dx)>r*2.5||Math.abs(dy)>r*2.5)continue;
        const u=dx*cos+dy*sin,v=-dx*sin+dy*cos;
        const d=(u*u+v*v*3)/(r*r);
        if(d<4)shade*=.62+.095*d;
        if(d>.55&&d<1.15)metal=Math.max(metal,.32);
      }
      for(let channel=0;channel<3;channel++)
        pixels[p+channel]=pixels[p+channel]*shade*(1-metal)+(85+lum*.4)*metal*(1-channel*.07);
    }
    ctx.putImageData(frame,0,0);
    texture=tile;
  }catch {
    // Drawing the original atlas crop keeps the layer visible if pixel access fails.
  }
  quadDamageCache.set(cacheKey,texture);
  return texture;
}

function quadPart(id,key,stage,x,y,w,h,angle=0,px=.5,py=.5,flip=1){
  const atlas=quadImages.get(id), rect=quadRig[id][key];
  const texture=quadDamageTexture(id,key,stage,atlas,rect);
  g.save();g.translate(x,y);g.rotate(angle);g.scale(flip,1);
  const mask=key.startsWith('body')?'quadruped':key==='turret'?'upper':'limb';
  if(texture)paintFactionLayer(g,texture,mask,-w*px,-h*py,w,h);
  else paintFactionLayer(g,atlas,mask,...rect.slice(0,4),-w*px,-h*py,w,h);
  g.restore();
}

function quadCollisionBody(unit){
  const {width,height}=quadMech(unit);
  return {unit,x:unit.x,y:groundedMechSupport(unit),width,height,facing:aimFacing(unit,unit.angle),pieces:quadHull};
}

function quadMuzzle(unit,angle,facing){
  const k=quadMech(unit).scale,r=angle*Math.PI/180;
  const artillery=unit.enemyUnitId==='scorpion';
  return {x:unit.x+(artillery?-22:142)*facing*k+(artillery?275*k*Math.cos(r):0),
    y:groundedMechSupport(unit,unit.x,facing)+(artillery?-293:-195)*k-(artillery?275*k*Math.sin(r):0),
    dx:Math.cos(r),dy:-Math.sin(r)};
}

function beginQuadTurn(unit){
  if(!quadMech(unit)||unit.hp<=0||busy||paused||over)return false;
  const damage=unit.quadLost||0;
  const mobility=typeof mobilityMultiplier==='function'?mobilityMultiplier(unit):1;
  const stride=(damage&15?8:unit.enemyUnitId==='scorpion'?15:23)*Math.max(.35,mobility);
  const to=stalkerDestination(unit,stride,quadMech(unit).width);
  if(to===unit.x)return false;
  enforcerMotion={unit,from:unit.x,to,age:0};busy=true;sync();return true;
}

function damageQuadComponent(unit,previous,x,y,direct){
  if(!direct||unit.hp<=0)return;
  const z=unit.hp/unit.max, prior=previous/unit.max;
  if(![.72,.5,.27,.14].some(t=>prior>t&&z<=t))return;
  const base=groundedMechSupport(unit);
  const side=(x-unit.x)*aimFacing(unit,unit.angle), height=base-y;
  const index=height>61?4:(side>0?2:0)+(height<25?1:0);
  if((unit.quadLost||0)&(1<<index))return;
  unit.quadLost=(unit.quadLost||0)|(1<<index);
  const frame=quadLiveFrames.get(unit);
  const debris={index,x:unit.x,facing:frame?.direction??aimFacing(unit,unit.angle),y:base,
    bob:frame?.bob??0,aim:frame?.aim??0};
  const pose=frame?.legs?.[index];
  if(pose)debris.joints=pose.map(([,x,y,,,angle])=>[x,y,angle]);
  (unit.quadDebris??=[]).push(debris);
  quadDetachClock.set(debris,typeof mechVisualTick==='number'?mechVisualTick:0);
}

function validQuadCheckpoint(unit,index,operation){
  const model=quadMech(unit), mask=unit.quadLost??0, debris=unit.quadDebris??[];
  if(!model)return unit.quadLost===undefined&&unit.quadDebris===undefined;
  return index>0&&unit.ai===true&&unit.t===model.seat&&!unit.vehicleId&&
    ['campaign','arcade',unit.enemyUnitId+'-test'].includes(operation)&&
    Number.isInteger(mask)&&mask>=0&&mask<=31&&Array.isArray(debris)&&debris.length<=5&&
    new Set(debris.map(d=>d?.index)).size===debris.length&&
    debris.every(d=>d&&Number.isInteger(d.index)&&d.index>=0&&d.index<5&&(mask&(1<<d.index))&&
      Number.isFinite(d.x)&&d.x>=0&&d.x<W&&[1,-1].includes(d.facing)&&
      (d.y===undefined||Number.isFinite(d.y)&&d.y>=0&&d.y<=1000)&&
      (d.bob===undefined||Number.isFinite(d.bob)&&Math.abs(d.bob)<=32)&&
      (d.aim===undefined||Number.isFinite(d.aim)&&Math.abs(d.aim)<=Math.PI)&&
      (d.joints===undefined||d.index<4&&Array.isArray(d.joints)&&
        d.joints.length===(unit.enemyUnitId==='spectre'?2:3)&&d.joints.every(joint=>
          Array.isArray(joint)&&joint.length===3&&joint.every(Number.isFinite)&&
          Math.abs(joint[0])<=500&&Math.abs(joint[1])<=500&&Math.abs(joint[2])<=Math.PI*2)));
}

// Normalized bearings match the visible joint centers in the two approved atlases.
const quadLegRigs={
  spectre:{soles:[-42,-53,42,53],hips:[[-92,-194],[-137,-182],[92,-194],[137,-182]],
    upper:[104,132,.73,.40,.32,.85],lower:[101,150,.83,.17,.15,.97]},
  scorpion:{soles:[-22,-37,35,15],hips:[[-85,-167],[-145,-172],[145,-167],[65,-172]],
    upper:[146,218,.50,.34,.26,.86],lower:[110,224,.43,.11,.65,.92],
    foot:[155,91,.46,.18]}
};

function quadSupportFloor(unit,x,facing){
  const soles=groundedMechSoles(unit,facing);
  const heights=soles.map(offset=>ground(x+offset)).sort((a,b)=>a-b);
  // A narrow lip under just one foot cannot hold the whole chassis over a crater.
  const floor=heights[Math.min(1,heights.length-1)]??ground(x)+30;
  return Math.min(floor,ground(x-15)+31,ground(x)+31,ground(x+15)+31);
}

function quadMechBase(unit,x,facing){
  const floor=quadSupportFloor(unit,x,facing);
  const state=quadSupportMotion.get(unit);
  return x===unit.x&&state?Math.min(floor,state.y):floor;
}

function tickQuadrupedSupport(){
  for(const unit of units){
    if(unit.hp<=0||!quadMech(unit))continue;
    const floor=quadSupportFloor(unit,unit.x,aimFacing(unit,unit.angle));
    const prior=quadSupportMotion.get(unit);
    // Normal gait follows terrain immediately. Stationary terrain loss settles under gravity.
    if(!prior||floor<=prior.y||Math.abs(prior.x-unit.x)>.001||windMotionReduced()){
      quadSupportMotion.set(unit,{x:unit.x,y:floor,speed:0});
      continue;
    }
    const speed=Math.min(6,prior.speed+Math.max(.16,gravity));
    quadSupportMotion.set(unit,{x:unit.x,y:Math.min(floor,prior.y+speed),speed});
  }
}

function quadLegGeometry(id,index,bob,groundX,groundY){
  const rig=quadLegRigs[id];
  const spectre=id==='spectre',side=index<2?-1:1,flip=spectre?-side:1;
  const [hx,hipY]=rig.hips[index], hy=hipY+bob;
  const scale=spectre?1:index%2?.50:.47;
  const [uw,uh,upx,upy,ukx,uky]=rig.upper;
  const [lw,lh,lpx,lpy,lfx,lfy]=rig.lower;
  const upperX=(ukx-upx)*uw*scale*flip,upperY=(uky-upy)*uh*scale;
  const lowerX=(lfx-lpx)*lw*scale*flip,lowerY=(lfy-lpy)*lh*scale;
  const upper=Math.hypot(upperX,upperY),lower=Math.hypot(lowerX,lowerY);
  const heading=Math.atan2(groundY-hy,groundX-hx);
  const range=clamp(Math.hypot(groundX-hx,groundY-hy),Math.abs(upper-lower)+2,upper+lower-2);
  const bend=Math.acos(clamp((upper*upper+range*range-lower*lower)/(2*upper*range),-1,1));
  const knee=heading+(spectre?-side:1)*bend;
  const kx=hx+upper*Math.cos(knee),ky=hy+upper*Math.sin(knee);
  const fx=hx+range*Math.cos(heading),fy=hy+range*Math.sin(heading);
  const parts=[
    ['upper',hx,hy,uw*scale,uh*scale,knee-Math.atan2(upperY,upperX),upx,upy,flip],
    ['lower',kx,ky,lw*scale,lh*scale,Math.atan2(fy-ky,fx-kx)-Math.atan2(lowerY,lowerX),lpx,lpy,flip]
  ];
  if(rig.foot){
    const [w,h,px,py]=rig.foot;
    parts.push(['foot',fx,fy,w*scale,h*scale,0,px,py,1]);
  }
  return {parts,joint:[fx,fy]};
}

function quadNeutralLeg(id,index,bob){
  const x=quadLegRigs[id].soles[index]/quadModels[id].scale;
  return quadLegGeometry(id,index,bob,x,id==='spectre'?0:-29).parts;
}

const spectreCollapses=new WeakMap();

function spectreCollapseParts(mask,frame){
  const parts=[];
  for(const index of [0,2,1,3]){
    if(mask&(1<<index))continue;
    const side=index<2?-1:1;
    const [upper,lower]=frame?.legs?.[index]??quadNeutralLeg('spectre',index,frame?.bob??0);
    parts.push({sprite:upper,dx:side*(44+index*14),angle:side*.96,delay:index*3,duration:45});
    parts.push({sprite:lower,dx:side*(66+index*11),angle:-side*.72,delay:index*3+2,duration:41});
  }
  const bob=frame?.bob??0;
  parts.push({sprite:['body',0,-235+bob,420,200,0,.5,.5,1],dx:14,angle:.38,delay:8,duration:55});
  if(!(mask&16))parts.push({sprite:['dish',-30,-316,145,130,0,.5,.95,1],dx:-126,angle:-1.40,delay:6,duration:45});
  parts.push(
    {sprite:['antenna',-120,-290,19,105,0,.5,1,1],dx:-74,angle:-1.48,delay:11,duration:40},
    {sprite:['antenna',-90,-300,17,88,0,.5,1,1],dx:106,angle:1.48,delay:15,duration:39}
  );
  return parts;
}

function startQuadCollapse(unit,live=true){
  if(spectreCollapses.has(unit))return spectreCollapses.get(unit);
  const id=unit.enemyUnitId, frame=quadLiveFrames.get(unit);
  const facing=frame?.direction??aimFacing(unit,unit.angle);
  const pose={id,x:unit.x,y:live?groundedMechSupport(unit):ground(unit.x),facing,
    tick:live?mechVisualTick:mechVisualTick-75,
    parts:id==='spectre'?spectreCollapseParts(unit.quadLost||0,frame):
      scorpionCollapseParts(unit.quadLost||0,facing,frame?.bob??0,frame?.aim??0,undefined,frame?.legs)};
  spectreCollapses.set(unit,pose);
  if(live){
    for(const [offset,height,radius] of [[-19,50,22],[20,30,31]]){
      effects.push({x:pose.x+offset,y:pose.y-height,w:0,profile:weaponProfiles['Rail Mortar'],
        r:radius,age:0,life:45,groundImpact:false});
    }
    for(let i=0;i<16;i++){
      const angle=i*2.399;
      particles.push({x:pose.x,y:pose.y-39,vx:Math.cos(angle)*(1+i%4),
        vy:-1.4-i%6*.58,life:26+i%8,size:3+i%4,w:0});
    }
  }
  return pose;
}

function spectreFragmentPose(collapse,part,age){
  const [,lx,ly,w,h,initial,px,py,flip]=part.sprite;
  const id=collapse.id??'spectre', scale=quadModels[id].scale,face=collapse.facing;
  const progress=clamp((age-part.delay)/part.duration,0,1),ease=progress*progress*(3-2*progress);
  const x=clamp(collapse.x+face*scale*(lx+part.dx*ease),0,W-1);
  let rest=part.angle;
  if(id==='scorpion'){
    const reach=Math.max(6,w*scale*.42);
    const slope=face*Math.atan2(ground(x+reach)-ground(x-reach),2*reach);
    rest=part.sprite[0]==='gun'?slope+.07:rest*.75+slope*.7;
  }
  const angle=initial+(rest-initial)*ease;
  const outline=quadRig&&typeof spriteSupportOutline==='function'?
    spriteSupportOutline(quadImages.get(id),quadRig[id][part.sprite[0]].slice(0,4)):
    [[0,0],[1,0],[0,1],[1,1]];
  const support=quadFragmentGround(x,w*scale,h*scale,angle,px,py,flip,face,outline);
  const from=collapse.y+ly*scale;
  return {x,y:progress===1?support:Math.min(support,from+(support-from)*progress*progress),angle};
}

function quadFragmentGround(x,w,h,angle,px,py,flip,face,outline){
  if(typeof terrainSpriteSupport==='function')return terrainSpriteSupport(ground,outline,x,w,h,angle,px,py,flip,face);
  const c=Math.cos(angle),s=Math.sin(angle);
  return Math.min(...outline.map(([u,v])=>{
    const dx=(u-px)*w*flip,dy=(v-py)*h;
    return ground(x+face*(dx*c-dy*s))-dx*s-dy*c;
  }));
}

function drawQuadFragment(collapse,part,age){
  const [key,,,w,h,,px,py,flip=1]=part.sprite;
  const resting=age>=part.delay+part.duration, cached=resting?quadGroundedParts.get(part):null;
  const pose=cached?.revision===terrainRevision?cached.pose:spectreFragmentPose(collapse,part,age);
  if(resting&&cached?.revision!==terrainRevision)quadGroundedParts.set(part,{revision:terrainRevision,pose});
  const scale=quadModels[collapse.id].scale;
  const y=wreckSettleY(part,pose.y,age===Infinity?pose.y:collapse.y+part.sprite[2]*scale);
  g.save();g.translate(pose.x,y);g.scale(collapse.facing*scale,scale);
  quadPart(collapse.id,key,3,0,0,w,h,pose.angle,px,py,flip);
  g.restore();
  return {...pose,y};
}

function drawQuadWreck(unit){
  const collapse=startQuadCollapse(unit,false),id=collapse.id,scale=quadModels[id].scale;
  const artillery=id==='scorpion';
  return drawMechanicalCollapse(unit,collapse.facing,artillery?1.7:1.08,()=>collapse.parts.map(part=>{
    const [key,x,y,w,h,angle,px,py,flip]=part.sprite;
    const rect=quadRig[id][key].slice(0,4);
    const atlas=quadDamageTexture(id,key,3,quadImages.get(id),rect);
    const core=key.startsWith('body');
    return wreckLayer(atlas??quadImages.get(id),x*scale,y*scale,w*scale,h*scale,px,py,
      part.dx*scale,core?(artillery?.69:-.58):part.angle,core?'hull':'limb',
      {rect:atlas?[0,0,atlas.width,atlas.height]:rect,from:angle,flip,delay:part.delay,paint:core?'quadruped':key==='turret'?'upper':'limb'});
  }));
}

function scorpionCollapseParts(mask,facing,bob,aim,only,legs){
  const parts=[];
  for(const index of [0,2,1,3]){
    if(mask&(1<<index)||only!==undefined&&only!==index)continue;
    const side=index<2?-1:1;
    (legs?.[index]??quadNeutralLeg('scorpion',index,bob)).forEach((sprite,j)=>parts.push({sprite,dx:side*(57+j*31+index*10),
      angle:side*(j===1?-.84:.72),delay:3*index+j,duration:42+j*5}));
  }
  if(only===undefined)parts.push(
    {sprite:[facing<0?'bodyLeft':'body',0,-235+bob,420,200,0,.5,.5,1],dx:10,angle:.26,delay:6,duration:58},
    {sprite:['turret',-5,-268+bob,180,77,0,.5,1,1],dx:-82,angle:-.67,delay:12,duration:53});
  if(!(mask&16)&&(only===undefined||only===4))parts.push({
    sprite:['gun',-22,-315+bob,345,120,-aim,.17,.65,1],dx:94,angle:.44,delay:5,duration:56
  });
  return parts;
}

function quadGroundedLeg(id,index,bob,footX,lift,base,x,scaleX,scaleY,points,groundAt=ground){
  const worldX=x+footX*scaleX;
  let target=(groundAt(worldX)-base-lift)/scaleY-(id==='spectre'?0:29);
  let pose;
  // Refine contact against the visible sole after changing the ankle angle.
  for(let pass=0;pass<3;pass++){
    pose=quadLegGeometry(id,index,bob,footX,target);
    const [,sx,sy,w,h,angle,px,py,flip]=pose.parts.at(-1);
    const cos=Math.cos(angle),sin=Math.sin(angle);
    let clearance=Infinity;
    for(const [u,v] of points){
      const dx=(u-px)*w*flip,dy=(v-py)*h;
      clearance=Math.min(clearance,groundAt(x+(sx+dx*cos-dy*sin)*scaleX)
        -base-(sy+dx*sin+dy*cos)*scaleY);
    }
    const error=clearance-lift;
    if(Math.abs(error)<.2||pass===2)break;
    target+=error/scaleY;
  }
  return pose.parts;
}

function quadFootStep(unit,index,motion,scaleX){
  const neutral=quadLegRigs[unit.enemyUnitId].soles[index]/quadModels[unit.enemyUnitId].scale;
  if(!motion||motion.to===motion.from)return [neutral,0];
  const travel=motion.to-motion.from,t=clamp((unit.x-motion.from)/travel,0,1);
  const progress=clamp(t*2-(index===0||index===3?0:1),0,1);
  const eased=progress*progress*(3-2*progress);
  return [neutral+(motion.from+travel*eased-unit.x)/scaleX,Math.sin(progress*Math.PI)*3.8];
}

function drawQuadLeg(id,unit,index,bob,motion,stage,base,scaleX,scaleY,frame){
  if((unit.quadLost||0)&(1<<index))return;
  const [footX,lift]=quadFootStep(unit,index,motion,scaleX);
  const outline=spriteSupportOutline(quadImages.get(id),quadRig[id][id==='spectre'?'lower':'foot'].slice(0,4));
  const interval=Math.max(2,2*Math.floor(outline.length/40));
  // Support outlines contain pairs of top and sole pixels across the atlas crop.
  const sole=outline.filter((_,sample)=>sample%interval===1||sample===outline.length-1);
  const parts=quadGroundedLeg(id,index,bob,footX,lift,base,unit.x,scaleX,scaleY,sole);
  frame.legs[index]=parts;
  for(const part of parts)quadPart(id,part[0],stage,...part.slice(1));
}

function drawQuadMech(unit){
  if(!quadRig||!quadImages.get(unit.enemyUnitId)?.naturalWidth)return false;
  const id=unit.enemyUnitId,k=quadModels[id].scale, reduced=windMotionReduced(), tick=mechVisualTick;
  const facing=aimFacing(unit,unit.angle), aiming=typeof enemyAim!=='undefined'&&enemyAim?.unit===unit;
  const visual=firingVisual?.unit===unit?firingVisual:null;
  const walk=!reduced&&enforcerMotion?.unit===unit?enforcerMotion:null;
  const front=aiming?enemyAim.enforcerFacing??facing:facing;
  const yaw=front===facing||reduced?1:Math.cos(Math.PI*enemyAim.age/enemyAim.duration);
  const direction=reduced?facing:front*Math.sign(yaw||1);
  const brace=id==='scorpion'?(visual?1-clamp((visual.age-6)/14,0,1):aiming?clamp(enemyAim.age/enemyAim.duration,0,1):0):0;
  const phase=walk?enforcerMotion.age*.16:0, bob=(walk?Math.sin(phase*2)*4:0)+22*brace;
  const ratio=unit.hp/unit.max, stage=ratio>.75?0:ratio>.5?1:ratio>.25?2:3;
  const lost=unit.quadLost||0;
  for(const debris of unit.quadDebris??[]){
    const collapse={id,x:debris.x,y:debris.y??Infinity,facing:debris.facing};
    const age=reduced||!quadDetachClock.has(debris)?Infinity:tick-quadDetachClock.get(debris);
    let parts=quadDetachedParts.get(debris);
    if(!parts){
      parts=id==='scorpion'?scorpionCollapseParts(0,debris.facing,debris.bob??0,debris.aim??0,debris.index):
        spectreCollapseParts(31&~(1<<debris.index)).filter(({sprite})=>['upper','lower','dish'].includes(sprite[0]));
      if(debris.joints)parts.forEach(({sprite},i)=>{
        const [x,y,angle]=debris.joints[i];
        sprite[1]=x;sprite[2]=y;sprite[5]=angle;
      });
      quadDetachedParts.set(debris,parts);
    }
    for(const [index,part] of parts.entries()){
      const pose=drawQuadFragment(collapse,part,age);
      if(index===0)drawComponentCombustion(g,pose.x,pose.y,6,debris.index*37);
    }
  }
  if(unit.hp<=0){drawQuadWreck(unit);return true;}
  const aim=mechWeaponVisualAngle(unit,facing);
  const elevation=(facing>0?aim:180-aim)*Math.PI/180;
  const frame={direction,bob,aim:elevation,legs:[]};
  quadLiveFrames.set(unit,frame);
  const base=groundedMechSupport(unit), scaleX=direction*k*(.65+.35*Math.abs(yaw));
  g.save();g.translate(unit.x,base);g.scale(scaleX,k);
  const draw=(key,...args)=>quadPart(id,key,stage,...args);
  for(const index of [0,2])drawQuadLeg(id,unit,index,bob,walk,stage,base,scaleX,k,frame);
  if(id==='spectre')for(const index of [1,3])drawQuadLeg(id,unit,index,bob,walk,stage,base,scaleX,k,frame);
  draw(id==='scorpion'&&direction<0?'bodyLeft':'body',0,-235+bob,420,200);
  if(id==='spectre'){
    draw('antenna',-120,-290+bob,19,105,0,.5,1);
    draw('antenna',-90,-300+bob,17,88,0,.5,1);
    if(!(lost&16)){
      const scan=reduced?1:Math.cos(tick/51);
      g.save();g.translate(-30,-316+bob);g.scale((.22+.78*Math.abs(scan))*Math.sign(scan||1),1);
      draw('dish',0,0,145,130,0,.5,.95);g.restore();
    }
    if(visual&&visual.age<16){
      g.globalAlpha=1-visual.age/16;g.strokeStyle='#59efff';g.lineWidth=5;
      for(let i=0;i<3;i++){
        g.beginPath();g.arc(142,-195,25+visual.age*11+i*20,-.8,.8);g.stroke();
      }
    }
  }else{
    for(const index of [1,3])drawQuadLeg(id,unit,index,bob,walk,stage,base,scaleX,k,frame);
    draw('turret',-5,-268+bob,180,77,0,.5,1);
    if(!(lost&16)){
      g.save();g.translate(-22,-315+bob);g.rotate(-elevation);
      draw('gun',visual&&!reduced?-15*Math.sin(Math.PI*clamp(visual.age/15,0,1)):0,0,345,120,.30,.17,.65);
      g.restore();
    }
  }
  g.restore();
  for(let index=0;index<5;index++)if(lost&(1<<index)){
    const socket=index===4?(id==='spectre'?[-30,-316+bob]:[-22,-315+bob]):
      [quadLegRigs[id].hips[index][0],quadLegRigs[id].hips[index][1]+bob];
    drawComponentCombustion(g,unit.x+scaleX*socket[0],
      base+k*socket[1],6,index*41);
  }
  if(id==='scorpion'&&visual&&visual.age<14)drawWeaponDischarge(visual);
  return true;
}
