'use strict';

const quadModels={spectre:{seat:0,scale:.24,width:115,height:108},
  scorpion:{seat:3,scale:.25,width:119,height:100}};
const quadImages=new Map(), quadDamageCache=new Map(), quadWreckClock=new WeakMap();
let quadRig;
const quadHull=[
  [[-48,-77],[48,-77],[50,-35],[-50,-35]],
  [[-45,-52],[45,-52],[55,0],[-55,0]]
];

function quadMech(unit){return quadModels[unit?.enemyUnitId];}
function quadArsenal(unit){return [unit.enemyUnitId==='spectre'?loadouts[4][1]:loadouts[3][0]];}

function preloadQuadrupeds(){
  const root='./assets/images/quadrupeds/',version='?v='+gameBuild.version;
  const loads=Object.keys(quadModels).map(id=>{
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
  if(texture)g.drawImage(texture,-w*px,-h*py,w,h);
  else g.drawImage(atlas,...rect.slice(0,4),-w*px,-h*py,w,h);
  g.restore();
}

function quadCollisionBody(unit){
  const {width,height}=quadMech(unit);
  return {unit,x:unit.x,y:ground(unit.x),width,height,facing:aimFacing(unit,unit.angle),pieces:quadHull};
}

function quadMuzzle(unit,angle,facing){
  const k=quadMech(unit).scale,r=angle*Math.PI/180;
  const artillery=unit.enemyUnitId==='scorpion';
  return {x:unit.x+(artillery?-22:142)*facing*k+(artillery?275*k*Math.cos(r):0),
    y:ground(unit.x)+(artillery?-293:-195)*k-(artillery?275*k*Math.sin(r):0),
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
  const side=(x-unit.x)*aimFacing(unit,unit.angle), height=ground(unit.x)-y;
  const index=height>61?4:(side>0?2:0)+(height<25?1:0);
  if((unit.quadLost||0)&(1<<index))return;
  unit.quadLost=(unit.quadLost||0)|(1<<index);
  (unit.quadDebris??=[]).push({index,x:clamp(unit.x+side,0,W-1),facing:aimFacing(unit,unit.angle)});
}

function validQuadCheckpoint(unit,index,operation){
  const model=quadMech(unit), mask=unit.quadLost??0, debris=unit.quadDebris??[];
  if(!model)return unit.quadLost===undefined&&unit.quadDebris===undefined;
  return index>0&&unit.ai===true&&unit.t===model.seat&&!unit.vehicleId&&
    ['campaign','arcade',unit.enemyUnitId+'-test'].includes(operation)&&
    Number.isInteger(mask)&&mask>=0&&mask<=31&&Array.isArray(debris)&&debris.length<=5&&
    new Set(debris.map(d=>d?.index)).size===debris.length&&
    debris.every(d=>d&&Number.isInteger(d.index)&&d.index>=0&&d.index<5&&(mask&(1<<d.index))&&
      Number.isFinite(d.x)&&d.x>=0&&d.x<W&&[1,-1].includes(d.facing));
}

function spectreLegParts(index,bob,stride=0,lift=0){
  const side=index<2?-1:1,far=index%2===0;
  const x=side*(far?92:137),y=-200+bob+(far?-15:12);
  const kx=x+side*48+stride*18,ky=y+72-lift*11;
  const fx=x+side*83+stride*40,fy=-(far?33:0)-lift*25;
  return [
    ['upper',x,y,104,132,Math.atan2(ky-y,kx-x)-Math.atan2(130,side*65),.72,.23,-side],
    ['lower',kx,ky,101,150,Math.atan2(fy-ky,fx-kx)-Math.atan2(245,side*125),.84,.13,-side]
  ];
}

const spectreCollapses=new WeakMap();

function spectreCollapseParts(mask){
  const parts=[];
  for(const index of [0,2,1,3]){
    if(mask&(1<<index))continue;
    const side=index<2?-1:1;
    const [upper,lower]=spectreLegParts(index,0);
    parts.push({sprite:upper,dx:side*(44+index*14),angle:side*.96,delay:index*3,duration:45});
    parts.push({sprite:lower,dx:side*(66+index*11),angle:-side*.72,delay:index*3+2,duration:41});
  }
  parts.push({sprite:['body',0,-235,420,200,0,.5,.5,1],dx:14,angle:.38,delay:8,duration:55});
  if(!(mask&16))parts.push({sprite:['dish',-30,-316,145,130,0,.5,.95,1],dx:-126,angle:-1.40,delay:6,duration:45});
  parts.push(
    {sprite:['antenna',-120,-290,19,105,0,.5,1,1],dx:-74,angle:-1.48,delay:11,duration:40},
    {sprite:['antenna',-90,-300,17,88,0,.5,1,1],dx:106,angle:1.48,delay:15,duration:39}
  );
  return parts;
}

function startSpectreCollapse(unit,live=true){
  if(spectreCollapses.has(unit))return spectreCollapses.get(unit);
  const pose={x:unit.x,y:ground(unit.x),facing:aimFacing(unit,unit.angle),
    tick:live?mechVisualTick:mechVisualTick-75,parts:spectreCollapseParts(unit.quadLost||0)};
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
  const scale=quadModels.spectre.scale,face=collapse.facing;
  const progress=clamp((age-part.delay)/part.duration,0,1),ease=progress*progress*(3-2*progress);
  const x=clamp(collapse.x+face*scale*(lx+part.dx*ease),0,W-1);
  const angle=initial+(part.angle-initial)*ease;
  const c=Math.cos(angle),s=Math.sin(angle);
  const left=-w*px,right=left+w,top=-h*py,bottom=top+h;
  const support=Math.min(...[[left,top],[left,bottom],[right,top],[right,bottom]].map(([dx,dy])=>
    ground(x+face*scale*(dx*flip*c-dy*s))-scale*(dx*flip*s+dy*c)));
  const from=collapse.y+ly*scale;
  return {x,y:Math.min(support,from+(support-from)*progress*progress),angle};
}

function drawSpectreWreck(unit,reduced,tick){
  const collapse=startSpectreCollapse(unit,false);
  for(const part of collapse.parts){
    const [key,,,w,h,,px,py,flip]=part.sprite;
    const pose=spectreFragmentPose(collapse,part,reduced?Infinity:tick-collapse.tick);
    g.save();g.translate(pose.x,pose.y);
    const scale=quadModels.spectre.scale;
    g.scale(collapse.facing*scale,scale);
    quadPart('spectre',key,3,0,0,w,h,pose.angle,px,py,flip);
    g.restore();
  }
}

function drawQuadLeg(id,unit,index,bob,phase,walking,stage){
  if((unit.quadLost||0)&(1<<index))return;
  const step=phase+(index===0||index===3?0:Math.PI);
  const stride=walking?Math.sin(step):0,lift=walking?Math.max(0,Math.cos(step)):0;
  const draw=(key,...args)=>quadPart(id,key,stage,...args);
  if(id==='spectre'){
    for(const part of spectreLegParts(index,bob,stride,lift))draw(...part);
    return;
  }
  const scale=index%2?.49:.43;
  const x=[-85,-145,145,65][index], y=[-198,-185,-198,-180][index]+bob;
  const w=146*scale,h=218*scale, dx=-.33*w,dy=.60*h;
  const upper=Math.hypot(dx,dy),lower=Math.hypot(20*scale,170*scale);
  const ax=x+dx+20*scale+stride*13,ay=y-bob+dy+170*scale-lift*10;
  const dist=clamp(Math.hypot(ax-x,ay-y),Math.abs(upper-lower)+.001,upper+lower-.001);
  const bend=Math.acos(clamp((upper*upper+dist*dist-lower*lower)/(2*upper*dist),-1,1));
  const knee=Math.atan2(ay-y,ax-x)+bend,kx=x+upper*Math.cos(knee),ky=y+upper*Math.sin(knee);
  draw('upper',x,y,w,h,knee-Math.atan2(dy,dx),.51,.31);
  const [, , , , sw,sh]=quadRig[id].lower;
  const lx=.32*sw,ly=.86*sh,factor=Math.hypot(ax-kx,ay-ky)/Math.hypot(lx,ly);
  draw('lower',kx,ky,sw*factor,sh*factor,Math.atan2(ay-ky,ax-kx)-Math.atan2(ly,lx),.40,.10);
  draw('foot',ax,ay,155*scale,91*scale,0,.46,.18);
}

function drawQuadMech(unit){
  if(!quadRig)return false;
  const id=unit.enemyUnitId,k=quadModels[id].scale, reduced=windMotionReduced(), tick=mechVisualTick;
  const facing=aimFacing(unit,unit.angle), aiming=typeof enemyAim!=='undefined'&&enemyAim?.unit===unit;
  const visual=firingVisual?.unit===unit?firingVisual:null;
  const walk=!reduced&&enforcerMotion?.unit===unit;
  const front=aiming?enemyAim.enforcerFacing??facing:facing;
  const yaw=front===facing||reduced?1:Math.cos(Math.PI*enemyAim.age/enemyAim.duration);
  const direction=reduced?facing:front*Math.sign(yaw||1);
  const brace=id==='scorpion'?(visual?1-clamp((visual.age-6)/14,0,1):aiming?clamp(enemyAim.age/enemyAim.duration,0,1):0):0;
  const phase=walk?enforcerMotion.age*.16:0, bob=(walk?Math.sin(phase*2)*4:0)+22*brace;
  const ratio=unit.hp/unit.max, stage=ratio>.75?0:ratio>.5?1:ratio>.25?2:3;
  const lost=unit.quadLost||0;
  for(const debris of unit.quadDebris??[]){
    const key=debris.index===4?(id==='spectre'?'dish':'gun'):'lower';
    quadPart(id,key,3,debris.x,ground(debris.x)-4,key==='gun'?54:22,12,.18,.5,.72,debris.facing);
  }
  if(id==='spectre'&&unit.hp<=0){drawSpectreWreck(unit,reduced,tick);return true;}
  if(unit.hp<=0&&!quadWreckClock.has(unit))quadWreckClock.set(unit,tick);
  const fall=unit.hp>0?0:reduced?1:clamp((tick-quadWreckClock.get(unit))/42,0,1);
  g.save();g.translate(unit.x,ground(unit.x));g.scale(direction*k*(.12+.88*Math.abs(yaw)),k);
  if(fall){g.translate(0,Math.sin(fall*Math.PI)*-8);g.scale(1,1-fall*.77);}
  const draw=(key,...args)=>quadPart(id,key,stage,...args);
  for(const index of [0,2])drawQuadLeg(id,unit,index,bob,phase,walk,stage);
  if(id==='spectre')for(const index of [1,3])drawQuadLeg(id,unit,index,bob,phase,walk,stage);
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
    for(const index of [1,3])drawQuadLeg(id,unit,index,bob,phase,walk,stage);
    draw('turret',-5,-268+bob,180,77,0,.5,1);
    if(!(lost&16)){
      const aim=mechWeaponVisualAngle(unit,facing);
      const angle=(facing>0?aim:180-aim)*Math.PI/180;
      g.save();g.translate(-22,-315+bob);g.rotate(-angle);
      draw('gun',visual&&!reduced?-15*Math.sin(Math.PI*clamp(visual.age/15,0,1)):0,0,345,120,.30,.17,.65);
      g.restore();
    }
  }
  g.restore();
  if(id==='scorpion'&&visual&&visual.age<14)drawWeaponDischarge(visual);
  return true;
}
