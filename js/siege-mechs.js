'use strict';

// Executor V6 approved preview registration and articulation.
// The small lower-torso port stays attached to the core in both directions.
const executorMortarMount=Object.freeze({x:1075,y:493,length:147});
function executorMortarPose(facing,elevation,bob,recoil=0){
  const angle=-elevation*Math.PI/180, dir={x:facing*Math.cos(angle),y:Math.sin(angle)};
  const pivot=[850+facing*(executorMortarMount.x-850)-dir.x*recoil,executorMortarMount.y+bob-dir.y*recoil];
  return {pivot,dir,tip:[pivot[0]+dir.x*executorMortarMount.length,pivot[1]+dir.y*executorMortarMount.length]};
}

function createExecutorRig(MANIFEST,imgs,scale){
  const baseX=850,baseY=1184;
  let state,g,ground,battleGround;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>t*t*(3-2*t),lerp=(a,b,t)=>a+(b-a)*t,rot=(v,a)=>[v[0]*Math.cos(a)-v[1]*Math.sin(a),v[0]*Math.sin(a)+v[1]*Math.cos(a)],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],angle=v=>Math.atan2(v[1],v[0]),dist=v=>Math.hypot(...v),sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const muzzleV=[-656,13];
// Reflected stance centering: feet sit slightly behind their old anchors to
// account for the large forward-pointing toe armor.
function stanceOffsets(face){const left=[-42,74];return face<0?left:[-left[1],-left[0]];}
const previewScale=.36;
function part(name,x,y,a=0,shade=1,stage=state.damage,flip=1){let p=MANIFEST.parts[name],i=imgs[name+'-'+stage];if(!i)return;g.save();g.translate(x,y);g.rotate(a);g.scale(flip,1);if(shade!==1)g.filter='brightness('+shade+')';paintFactionLayer(g,i,name==='core'?'hull':name==='head'?'upper':'limb',...p.origin,...p.size);g.restore();}
function joint(x,y,r,shade=1){g.save();g.translate(x,y);let gr=g.createRadialGradient(-r*.2,-r*.2,1,0,0,r);gr.addColorStop(0,'#8a8175');gr.addColorStop(.54,'#42403c');gr.addColorStop(.86,'#14181a');gr.addColorStop(1,'#6e6358');g.fillStyle=gr;g.strokeStyle='#141718';g.lineWidth=3;g.beginPath();g.arc(0,0,r,0,7);g.fill();g.stroke();g.restore();}
function solve(h,a,v1,v2,side){let L1=dist(v1),L2=dist(v2),v=sub(a,h),len=dist(v)||.001,d=clamp(len,Math.abs(L1-L2)+.01,L1+L2-.01),ux=v[0]/len,uy=v[1]/len,along=(L1*L1-L2*L2+d*d)/(2*d),height=Math.sqrt(Math.max(0,L1*L1-along*along));let target=[h[0]+ux*d,h[1]+uy*d],k=[h[0]+ux*along-uy*height*side,h[1]+uy*along+ux*height*side];return {h,k,a:target,r1:angle(sub(k,h))-angle(v1),r2:angle(sub(target,k))-angle(v2)};}
// Each screen-side leg keeps its anatomical identity. Both complete limb
// chains have a coherent directional projection (thigh, shin, foot, and IK).
function legPose(near,bob){
 const side=near?'L':'R',h0=MANIFEST.parts['thigh'+side].pivot,k0=MANIFEST.parts['shin'+side].pivot,a0=MANIFEST.parts['foot'+side].pivot;
 const facing=state.face,flip=near?-facing:facing,mirror=v=>[v[0]*flip,v[1]];
 const opposite=MANIFEST.parts['thigh'+(near?'R':'L')].pivot;
 const f=state.feet[near?0:1],h=[facing<0?h0[0]:2*baseX-opposite[0],(facing<0?h0[1]:opposite[1])+bob];
 const floor=baseY-MANIFEST.parts['foot'+side].hull.reduce((m,v)=>Math.max(m,v[1]),-Infinity);
 const ank=[baseX+(f.x-state.x)/scale,floor-f.lift/scale];
 const p=solve(h,ank,mirror(sub(k0,h0)),mirror(sub(a0,k0)),-facing);
 return {...p,flip,side,pole:-facing};
}
function paintLeg(p,near){
 if(state.lost.has(near?'near':'far'))return;
 const side=p.side,shade=1;
 joint(...p.k,34);joint(...p.a,30);
 part('foot'+side,...p.a,0,shade,state.damage,p.flip);
 part('shin'+side,...p.k,p.r2,shade,state.damage,p.flip);
 part('thigh'+side,...p.h,p.r1,shade,state.damage,p.flip);
}
function armPose(weapon,bob){
 const facing=state.face,flip=-facing;
 if(weapon){
 let ang=(state.mount==='mortar'?0:state.aim)*Math.PI/180+Math.atan2(13,656),r=-facing*ang,age=state.mount==='mortar'?Infinity:state.t-state.shot,recoil=age<.38?18*Math.sin(Math.PI*clamp(age/.38,0,1)):0;
 // Anatomical weapon arm always viewer-left. Right view uses the near
 // shoulder of the turned torso, not the mirrored weapon attachment.
 let h=[facing<0?722:2*baseX-1122,(facing<0?218:214)+bob],k=[h[0]+48*facing,h[1]+117];
 return {h,k,p:[k[0]-facing*recoil*Math.cos(ang),k[1]+recoil*Math.sin(ang)],r,age,flip,anatomy:'weapon-right-arm'};
 }
 let h=[facing<0?1122:2*baseX-722,(facing<0?214:218)+bob],r1=(facing>0?.25:0)+.09*state.blend*Math.sin(state.phase*Math.PI*2),v=rot([71,98],r1),k=add(h,v),r2=-r1*.4;
 return {h,k,r1,r2,flip:1,anatomy:'free-left-arm'};
}
function muzzle(p){return add(p.p,rot([muzzleV[0]*p.flip,muzzleV[1]],p.r));}
function paintArm(p,weapon,layer){if(state.lost.has(weapon?'weapon':'free'))return;
 if(weapon){if(layer==='upper'){part('gunUpper',...p.h,0,1,state.damage,p.flip);return;}joint(...p.k,39);part('cannon',...p.p,p.r,1,state.damage,p.flip);if(p.age<.13){const m=muzzle(p);g.save();g.translate(...m);g.rotate(p.r);g.scale(p.flip,1);let a=1-p.age/.13;g.globalAlpha=a;g.fillStyle='#ffb04e';g.beginPath();g.moveTo(5,-16);g.lineTo(-60-45*a,0);g.lineTo(5,16);g.closePath();g.fill();g.fillStyle='#fff5d0';g.fillRect(-26,-5,31,10);g.restore();}}
 else {if(layer==='upper'){part('freeUpper',...p.h,p.r1,1,state.damage,p.flip);return;}joint(...p.k,31);part('freeFore',...p.k,p.r2,1,state.damage,p.flip);}}

  function paintMortar(bob){
    const age=state.mount==='mortar'?state.t-state.shot:Infinity;
    const kick=age<.28?20*Math.sin(Math.PI*age/.28):0;
    const {pivot,tip}=executorMortarPose(state.face,state.mount==='mortar'?state.aim:0,bob,kick);
    g.save();
    g.lineCap='round';
    const stroke=(color,width,offset=0)=>{
      g.strokeStyle=color;g.lineWidth=width;g.beginPath();
      g.moveTo(pivot[0],pivot[1]+offset);g.lineTo(tip[0],tip[1]+offset);g.stroke();
    };
    joint(...pivot,38);
    stroke('#1b1b1a',43);stroke('#60584b',34,-2);stroke('#98917a',8,-11);
    if(state.mountColour){
      g.globalAlpha=.63;stroke(state.mountColour,5,8);g.globalAlpha=1;
    }
    joint(...tip,23);
    g.fillStyle='#171a1a';g.beginPath();g.arc(...tip,13,0,Math.PI*2);g.fill();
    if(age<.12){
      g.globalAlpha=1-age/.12;
      const light=g.createRadialGradient(...tip,2,...tip,74);
      light.addColorStop(0,'#fff8d5');light.addColorStop(.24,'#ffc86a');light.addColorStop(1,'#ff8d2400');
      g.fillStyle=light;g.fillRect(tip[0]-75,tip[1]-75,150,150);
    }
    g.restore();
  }
  function point(aim,facing,slot){
    if(siegeSpecs.executor.mounts[slot]==='mortar')return executorMortarPose(facing,aim,11).tip;
    state={face:facing,aim,t:0,shot:-100};
    return muzzle(armPose(true,11));
  }
  function pose(frame){
    state=frame;
    const neutral=stanceOffsets(state.face);
    state.feet=neutral.map((offset,index)=>{
      const first=state.face>0?1:0;
      const start=index===first?0:.5;
      const phase=clamp((state.phase-start)*2,0,1);
      const motion=state.motion;
      const anchor=motion?motion.from+(motion.to-motion.from)*smooth(phase):state.x;
      const foot=anchor+offset*scale/previewScale;
      return {x:foot,lift:ground-battleGround(foot)+
        (motion?16*Math.sin(Math.PI*phase)**2*scale/previewScale:0)};
    });
    const bob=11+state.blend*8*Math.sin(state.phase*Math.PI*4);
    return {bob,near:legPose(true,bob),far:legPose(false,bob),weapon:armPose(true,bob),free:armPose(false,bob)};
  }
  function draw(frame){
    const {bob,near,far,weapon,free}=pose(frame);
    if(state.wreckAt===null){g.save();g.translate(state.x,ground);g.scale(scale,scale);g.translate(-baseX,-baseY);if(state.face<0){
   // Screen-left is the far leg and weapon shoulder; screen-right is near.
   paintArm(weapon,true,'upper');paintLeg(near,true);
   paintArm(free,false,'upper');
   part('core',850,450+bob,0,1,state.damage,1);paintMortar(bob);part('head',914,118+bob);
   paintLeg(far,false);paintArm(free,false,'lower');paintArm(weapon,true,'lower');
 }else{
   // The free arm is the deepest object, not over the far thigh.
   paintArm(free,false,'upper');paintArm(free,false,'lower');paintLeg(far,false);
   paintArm(weapon,true,'upper');
   part('core',850,450+bob,0,1,state.damage,-1);paintMortar(bob);part('head',786,118+bob,0,1,state.damage,-1);
   paintLeg(near,true);paintArm(weapon,true,'lower');
 }g.restore();}
  }
  function fragments(floor,heightfield,frame){
    ground=floor;battleGround=heightfield;
    const {bob,near,far,weapon,free}=pose(frame);
    const face=frame.face, pieces=[];
    const add=(group,name,[x,y],from,drift,angle,flip)=>pieces.push({
      group,name,x:frame.x+(x-baseX)*scale,y:floor+(y-baseY)*scale,
      from,dx:drift*scale/previewScale,angle,flip,duration:66
    });
    add('weapon','gunUpper',weapon.h,0,-50,.8,weapon.flip);
    add('weapon','cannon',weapon.p,weapon.r,-105,-.13,weapon.flip);
    add('free','freeUpper',free.h,free.r1,50,-.8,free.flip);
    add('free','freeFore',free.k,free.r2,75,.85,free.flip);
    for(const [group,p,drift] of [['near',near,-50],['far',far,50]]){
      add(group,'thigh'+p.side,p.h,p.r1,drift,.85,p.flip);
      add(group,'shin'+p.side,p.k,p.r2,drift+25,-.85,p.flip);
      add(group,'foot'+p.side,p.a,0,drift+10,.1,p.flip);
    }
    add('core','core',[850,450+bob],0,0,1.12,-face);
    add('head','head',[face<0?914:786,118+bob],0,25,.8,-face);
    return pieces;
  }
  return {baseX,baseY,point,fragments,parts:MANIFEST.parts,
    draw(ctx,floor,heightfield,frame){g=ctx;ground=floor;battleGround=heightfield;draw(frame);},
    debrisImage:(name)=>[imgs[name+'-3'],...MANIFEST.parts[name].size,...MANIFEST.parts[name].origin],
    paintDebris(ctx,name,angle,flip){g=ctx;state={damage:3};part(name,0,0,angle,.68,3,flip);}
  };
}
// Leviathan V4 approved preview registration and articulation.
function createLeviathanRig(MANIFEST,imgs,scale){
  const baseX=430,baseY=632;
  let state,g,ground,battleGround;
const wp=['siege','missile','auto'], muzzle={siege:[697,58],missile:[333,115],auto:[697,163]},restAngle={siege:-.40,missile:-.05,auto:-.15};
const ports=[[283,97],[302,101],[323,105],[283,118],[302,122],[323,126]];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>t*t*(3-2*t), lerp=(a,b,t)=>a+(b-a)*t;
function shieldPoint(x,y){
  state.shieldPoints.push([state.x+state.face*(x-baseX)*scale,ground+(y-baseY)*scale]);
}
function part(name,x,y,angle=0,shade=1,stage=state.damage){
  const p=MANIFEST.parts[name],i=imgs[(name==='core'&&state.face<0?'core-left':name)+'-'+stage];
  if(!i)return;
  const left=p.origin[0]-p.pivot[0],top=p.origin[1]-p.pivot[1];
  if(state.shieldPoints){
    const cos=Math.cos(angle),sin=Math.sin(angle);
    for(const dx of [left,left+p.size[0]])for(const dy of [top,top+p.size[1]])
      shieldPoint(x+dx*cos-dy*sin,y+dx*sin+dy*cos);
  }
  g.save();g.translate(x,y);g.rotate(angle);
  if(shade!==1)g.filter='brightness('+shade+')';
  paintFactionLayer(g,i,name==='core'?'hull':name==='shield'?'plate':'limb',left,top);
  g.restore();
}
function joint(x,y,r){g.save();g.translate(x,y);let grad=g.createRadialGradient(-r*.25,-r*.3,1,0,0,r);grad.addColorStop(0,'#827c72');grad.addColorStop(.52,'#3e3c38');grad.addColorStop(.82,'#181d21');grad.addColorStop(1,'#686259');g.fillStyle=grad;g.strokeStyle='#16191c';g.lineWidth=2;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();g.stroke();g.strokeStyle='#9a8262';g.lineWidth=1.5;g.beginPath();g.arc(0,0,r*.67,0,Math.PI*2);g.stroke();g.restore();}
function bone(h,k,a,baseH,baseK,baseA){return [Math.atan2(k[1]-h[1],k[0]-h[0])-Math.atan2(baseK[1]-baseH[1],baseK[0]-baseH[0]),Math.atan2(a[1]-k[1],a[0]-k[0])-Math.atan2(baseA[1]-baseK[1],baseA[0]-baseK[0])]}
function solve(h,a,k0,baseH,baseA){let L1=Math.hypot(k0[0]-baseH[0],k0[1]-baseH[1]),L2=Math.hypot(baseA[0]-k0[0],baseA[1]-k0[1]);let dx=a[0]-h[0],dy=a[1]-h[1],d=clamp(Math.hypot(dx,dy),Math.abs(L1-L2)+.01,L1+L2-.01),ux=dx/Math.hypot(dx,dy),uy=dy/Math.hypot(dx,dy),along=(L1*L1-L2*L2+d*d)/(2*d),side=Math.sqrt(Math.max(0,L1*L1-along*along));let sign=Math.sign((baseA[0]-baseH[0])*(k0[1]-baseH[1])-(baseA[1]-baseH[1])*(k0[0]-baseH[0]));return [h[0]+ux*along-uy*side*sign,h[1]+uy*along+ux*side*sign];}
function legPose(which,bob){let near=which==='Near',h0=MANIFEST.parts['thigh'+which].pivot,k0=MANIFEST.parts['shin'+which].pivot,a0=MANIFEST.parts['foot'+which].pivot;let f=(state.phase+(near?0:.5))%1;let offset=f<.72?23-46*f/.72:-23+46*smooth((f-.72)/.28),lift=f<.72?0:18*Math.sin(Math.PI*(f-.72)/.28);offset*=state.blend;lift*=state.blend;let h=[h0[0],h0[1]+bob],a=[a0[0]+offset,a0[1]-lift+(near?0:4)];let k=solve(h,a,k0,h0,a0),angles=bone(h,k,a,h0,k0,a0);return {h,k,a,angles};}
function leg(which,p,shade){if(state.lost.has('thigh'+which)){joint(...p.h,20);return;}joint(...p.k,18);part('foot'+which,...p.a,0,shade);part('shin'+which,...p.k,p.angles[1],shade);joint(...p.h,23);part('thigh'+which,...p.h,p.angles[0],shade);}
function weaponTransform(name,bob){let p=MANIFEST.parts[name].pivot, r=-state.aim[name]*Math.PI/180-restAngle[name], age=state.t-(state.shots[name]??-100), recoil=age<.65?Math.exp(-age*7)*Math.sin(Math.min(1,age/.07)*Math.PI/2)*(name==='siege'?20:name==='auto'?7:0):0;return {p:[p[0]-recoil*Math.cos(r+restAngle[name]),p[1]+bob-recoil*Math.sin(r+restAngle[name])],r,age};}
// A box launcher pitches in depth. Its transverse (port-row) axis stays fixed;
// the face shortens as the muzzle plane points upward. Three continuous affine
// surface strips approximate the original concept's visible rear, side and face.
function missileProjection(x,y,angle=state.aim.missile){
 const theta=(angle-3)*Math.PI/180, sn=Math.sin(theta), cs=Math.cos(theta);
 const depth=clamp((x-18)/20,0,1);
 const base=x<=38?59-(x-18)*.1:57+(x-38)*.17;
 const h=base-y;
 return [x+33*(cs-1)*depth-.36*sn*h,y-43*sn*depth+(1-cs)*h+9*sn*h/53];
}
function missilePoint(x,y,bob){const o=MANIFEST.parts.missile.origin;const q=missileProjection(x-o[0],y-o[1]);return [o[0]+q[0],o[1]+q[1]+bob];}
function missileCradle(bob){
 g.save();g.translate(0,bob);
 // Short, angular recessed bearing integrated into the shoulder's armor.
 g.fillStyle='#242526';g.strokeStyle='#100f10';g.lineWidth=2;
 g.beginPath();g.moveTo(244,128);g.lineTo(264,125);g.lineTo(283,138);g.lineTo(305,143);g.lineTo(300,161);g.lineTo(272,158);g.lineTo(246,148);g.closePath();g.fill();g.stroke();
 g.fillStyle='#51483a';g.beginPath();g.moveTo(250,131);g.lineTo(264,129);g.lineTo(281,143);g.lineTo(298,146);g.lineTo(295,151);g.lineTo(270,146);g.closePath();g.fill();
 joint(250,133,10);g.restore();
}
function drawMissilePod(bob,shade){
 const p=MANIFEST.parts.missile,i=imgs['missile-'+state.damage];if(!i)return;
 const o=p.origin,H=p.size[1],W=p.size[0];
 if(state.shieldPoints){
   for(const x of [0,18,38,W])for(const y of [0,H]){
     const [px,py]=missileProjection(x,y);
     shieldPoint(o[0]+px,o[1]+bob+py);
   }
 }
 g.save();g.translate(o[0],o[1]+bob);if(shade!==1)g.filter='brightness('+shade+')';
 // At neutral elevation use the untouched approved image directly.
 if(Math.abs(state.aim.missile-3)<.0001){g.drawImage(i,0,0);g.restore();return;}
 // As the front is foreshortened, reveal the launcher casing underneath it.
 // Use the original artwork's dark armored underside as its surface texture.
 const theta=(state.aim.missile-3)*Math.PI/180;
 if(theta>0){
  const A=missileProjection(38,57),B=missileProjection(108,69),depth=[-22*Math.cos(theta),46*Math.sin(theta)],C=[A[0]+depth[0],A[1]+depth[1]],D=[B[0]+depth[0],B[1]+depth[1]];
  g.save();g.fillStyle='#242120';g.strokeStyle='#171618';g.lineWidth=1.5;
  g.beginPath();g.moveTo(...A);g.lineTo(...B);g.lineTo(...D);g.lineTo(...C);g.closePath();g.fill();g.stroke();g.clip();
  g.transform((B[0]-A[0])/60,(B[1]-A[1])/60,depth[0]/12,depth[1]/12,A[0],A[1]);
  g.drawImage(i,41,66,60,12,0,0,60,12);
  g.restore();
 }
 for(const [lo,hi] of [[0,18],[18,38],[38,W]]){
  const A=missileProjection(lo,0),B=missileProjection(hi,0),C=missileProjection(lo,H);
  const a=(B[0]-A[0])/(hi-lo),b=(B[1]-A[1])/(hi-lo),c=(C[0]-A[0])/H,d=(C[1]-A[1])/H;
  g.save();g.transform(a,b,c,d,A[0]-a*lo,A[1]-b*lo);
  // Tiny overlap avoids rasterization seams between adjacent surface strips.
  const x0=Math.max(0,lo-.35),x1=Math.min(W,hi+.35);
  g.drawImage(i,x0,0,x1-x0,H,x0,0,x1-x0,H);g.restore();
 }
 g.restore();
}
function weapon(name,bob,shade){let p=MANIFEST.parts[name].pivot;if(name==='missile')missileCradle(bob);if(state.lost.has(name)){joint(p[0],p[1]+bob,17);return;}let w=weaponTransform(name,bob);
 if(name==='missile'){drawMissilePod(bob,shade);}else{joint(p[0],p[1]+bob,19);part(name,...w.p,w.r,shade);}
 if(w.age<.16){const livePorts=name==='missile'?[ports[state.port??0]]:[muzzle[name]];for(const m of livePorts){let dx=m[0]-p[0],dy=m[1]-p[1];g.save();
 if(name==='missile'){g.translate(...missilePoint(m[0],m[1],bob));g.rotate(-state.aim.missile*Math.PI/180);}else{g.translate(...w.p);g.rotate(w.r);g.translate(dx,dy);g.rotate(restAngle[name]);}
 let a=1-w.age/.16,k=name==='missile'?.43:1;g.scale(k,k);g.globalAlpha=a;g.fillStyle='#ffc66d';g.beginPath();g.moveTo(-4,-8);g.lineTo(32+30*a,0);g.lineTo(-4,8);g.closePath();g.fill();g.fillStyle='#fff5ca';g.fillRect(-4,-3,23,6);g.restore();}}}

  function point(aim,facing,slot,member){
    const name=wp[slot];
    state={face:facing,aim:{[name]:aim},shots:{},t:0};
    if(name==='missile')return missilePoint(...ports[member%ports.length],0);
    const w=weaponTransform(name,0), pivot=MANIFEST.parts[name].pivot;
    const [dx,dy]=muzzle[name].map((value,index)=>value-pivot[index]);
    return [w.p[0]+dx*Math.cos(w.r)-dy*Math.sin(w.r),w.p[1]+dx*Math.sin(w.r)+dy*Math.cos(w.r)];
  }
  function draw(frame){
    state=frame;
    const bob=state.blend*(3+3*Math.cos(state.phase*Math.PI*4));
    const pn=legPose('Near',bob),pf=legPose('Far',bob);
    if(state.wreckAt===null){g.save();g.translate(state.x,ground);g.scale(state.face*scale,scale);g.translate(-baseX,-baseY);
leg('Far',pf,.78);part('back',610,187+bob,0,.83);weapon('auto',bob,.84);weapon('siege',bob,1);if(!state.lost.has('radar'))part('radar',389,110+bob,0,1);else joint(389,110+bob,12);part('antennae',460,116+bob);
part('core',430,284+bob);leg('Near',pn,1);weapon('missile',bob,1);if(!state.lost.has('shield')){joint(278,188+bob,18);part('shield',278,188+bob,Math.sin(state.phase*2*Math.PI)*.018*state.blend);}else joint(278,188+bob,19);
g.restore();}
  }
  const targets={footFar:[75,.08],shinFar:[100,1.15],thighFar:[65,-.65],
    footNear:[-85,-.08],shinNear:[-108,-1.05],thighNear:[-65,.55],back:[52,.85],
    siege:[115,.48],auto:[85,.42],radar:[-115,-1.4],antennae:[-35,-1.2],
    missile:[-105,-.5],shield:[-135,-.8],core:[5,.87]};
  function fragments(floor,heightfield,frame){
    state=frame;
    const bob=frame.blend*(3+3*Math.cos(frame.phase*Math.PI*4));
    const legs={Near:legPose('Near',bob),Far:legPose('Far',bob)};
    return Object.entries(targets).map(([name,[drift,angle]])=>{
      let group=name, [x,y]=MANIFEST.parts[name].pivot,from=0;
      y+=bob;
      if(wp.includes(name)){
        const weapon=weaponTransform(name,bob);
        [x,y]=weapon.p;from=weapon.r;
      }
      for(const side of ['Near','Far']){
        const index=['thigh','shin','foot'].findIndex(part=>part+side===name);
        if(index<0)continue;
        const pose=legs[side];
        [x,y]=[pose.h,pose.k,pose.a][index];from=pose.angles[index]??0;group='thigh'+side;
      }
      const face=frame.face;
      return {group,name,x:frame.x+face*(x-baseX)*scale,y:floor+(y-baseY)*scale,
        from:from*face,dx:face*drift*scale/.79,angle:angle*face,flip:face,
        duration:60*(name==='core'?1.25:.85+Math.abs(drift)/500)};
    });
  }
  return {baseX,baseY,point,fragments,parts:MANIFEST.parts,
    draw(ctx,floor,heightfield,frame){g=ctx;ground=floor;battleGround=heightfield;draw(frame);},
    debrisImage(name,flip){
      const image=imgs[(name==='core'&&flip<0?'core-left':name)+'-3'];
      const part=MANIFEST.parts[name];
      return [image,image?.naturalWidth,image?.naturalHeight,part.origin[0]-part.pivot[0],part.origin[1]-part.pivot[1]];
    },
    paintDebris(ctx,name,angle,flip){
      const p=MANIFEST.parts[name], image=imgs[(name==='core'&&flip<0?'core-left':name)+'-3'];
      ctx.transform(flip*Math.cos(angle),flip*Math.sin(angle),-Math.sin(angle),Math.cos(angle),0,0);
      ctx.filter=name==='core'?'brightness(.82)':'brightness(.68)';
      paintFactionLayer(ctx,image,name==='core'?'wreck':name==='shield'?'plate':'limb',p.origin[0]-p.pivot[0],p.origin[1]-p.pivot[1]);
    }
  };
}

const siegeSpecs={
  executor:{seat:0,directory:'executor-v6',scale:.105,width:154,height:129,
    armourMultiplier:1.08,stride:16,walkTicks:58,components:['weapon','free','near','far'],mounts:['weapon','mortar']},
  leviathan:{seat:2,directory:'leviathan-v4',scale:.255,width:184,height:153,
    armourMultiplier:1.25,stride:9,walkTicks:78,
    components:['siege','missile','auto','shield','radar','thighNear','thighFar'],mounts:['siege','missile','auto']}
};
const siegeRigs=new Map();
const siegeWrecks=new WeakMap(), siegeLastMount=new WeakMap(), siegeFrames=new WeakMap();
const siegeDetach=new WeakMap();
function siegeMech(unit){return Object.hasOwn(siegeSpecs,unit?.enemyUnitId)?siegeSpecs[unit.enemyUnitId]:undefined;}

async function preloadSiegeMechs(selected){
  const scope=typeof imageBattleScope==='number'?imageBattleScope:0;
  await Promise.all(Object.entries(siegeSpecs).filter(([id])=>!selected||selected===id).map(async ([id,spec])=>{
    const root='./assets/images/'+spec.directory+'/',version='?v='+gameBuild.version;
    const url=root+'rig.json'+version;
    const rig=typeof loadBattleRegistration==='function'?await loadBattleRegistration(url,scope):
      await fetch(url).then(response=>{
        if(!response.ok)throw Error('Missing sprite registration for '+id);
        return response.json();
      });
    if(scope&&scope!==imageBattleScope)return;
    const images={};
    const names=Object.keys(rig.parts);
    if(id==='leviathan')names.push('core-left');
    await Promise.all(names.flatMap(name=>Array.from({length:4},async (_,stage)=>{
      const suffix=stage?'-'+stage:'';
      const asset=loadImage(root+name+suffix+'.webp'+version);
      await asset.ready;
      images[name+'-'+stage]=asset.image;
    })));
    if(!scope||scope===imageBattleScope)
      siegeRigs.set(id,(id==='executor'?createExecutorRig:createLeviathanRig)(rig,images,spec.scale));
  }));
}

const executorWeapons=[loadouts[3][0],railMortar];
const leviathanWeapons=[[loadouts[3][0][0],90,...loadouts[3][0].slice(2)],
  [loadouts[1][3][0],11,...loadouts[1][3].slice(2)],
  [loadouts[0][0][0],42,...loadouts[0][0].slice(2)]];
function siegeArsenal(unit){
  return unit.enemyUnitId==='executor'?executorWeapons:leviathanWeapons;
}
function siegeLost(unit,key){
  const index=siegeMech(unit)?.components.indexOf(key)??-1;
  return index>=0&&Boolean((unit.heavyLost||0)&(1<<index));
}
function siegeSalvo(unit,slot){
  if(!heavyMounts(unit,slot).length)return [];
  const damage=siegeArsenal(unit)[slot][1];
  if(siegeMech(unit).mounts[slot]!=='missile')return [{mount:slot,delay:0,offset:0,damage}];
  return [-5,-3,-1,1,3,5].map((offset,port)=>({mount:slot,port,offset,delay:7*port,damage}));
}

function siegeMuzzle(unit,angle,facing,slot,barrelAngle=angle,port=0){
  const spec=siegeMech(unit), rig=siegeRigs.get(unit.enemyUnitId);
  const radians=angle*Math.PI/180;
  const elevation=facing===1?barrelAngle:180-barrelAngle;
  const mortar=spec.mounts[slot]==='mortar';
  const [x,y]=rig?rig.point(elevation,facing,slot,port):
    [unit.x+facing*(mortar?32:40),groundedMechSupport(unit,unit.x,facing)-(mortar?72:90)];
  return {x:rig?unit.x+(x-rig.baseX)*spec.scale*(unit.enemyUnitId==='leviathan'?facing:1):x,
    y:rig?groundedMechSupport(unit,unit.x,facing)+(y-rig.baseY)*spec.scale:y,dx:Math.cos(radians),dy:-Math.sin(radians)};
}

function siegeImpactComponent(unit,previous,x,y,direct){
  const spec=siegeMech(unit);
  if(!direct||unit.hp<=0)return;
  const prior=previous/unit.max, left=unit.hp/unit.max;
  if(![.72,.53,.34,.16].some(threshold=>prior>threshold&&left<=threshold))return;
  const side=(x-unit.x)*aimFacing(unit,unit.angle), altitude=groundedMechSupport(unit)-y;
  const choices=unit.enemyUnitId==='executor'?
    (altitude<49?[side>0?'near':'far']:side>0?['weapon','free']:['free','weapon']):
    (altitude<54?[side>0?'thighNear':'thighFar']:side<-27?['shield','missile','radar']:side>27?
      ['auto','siege','radar']:altitude>121?['radar','siege']:['siege','missile','shield']);
  const key=choices.find(name=>!siegeLost(unit,name));
  if(!key)return;
  const index=spec.components.indexOf(key), facing=aimFacing(unit,unit.angle);
  unit.heavyLost=(unit.heavyLost||0)|(1<<index);
  const entry={index,x:clamp(x,0,W-1),facing};
  const rig=siegeRigs.get(unit.enemyUnitId);
  const frame=siegeFrames.get(unit)??siegeNeutralFrame(unit,unit.x,facing);
  if(rig)entry.pieces=rig.fragments(frame.groundY??groundedMechSupport(unit),ground,frame).filter(piece=>piece.group===key);
  (unit.heavyDebris??=[]).push(entry);
  if(!siegeDetach.has(unit))siegeDetach.set(unit,new Map());
  siegeDetach.get(unit).set(index,mechVisualTick);
  if(spec.components.slice(-2).includes(key))applyMechHitPoints(unit,unit.hp);
}

function siegeNeutralFrame(unit,x,face){
  return {x,face,t:0,shot:-100,phase:0,blend:0,motion:null,
    aim:unit.enemyUnitId==='executor'?0:{siege:23,missile:3,auto:9},shots:{}};
}

function validSiegeDebris(unit,part){
  if(part.pieces===undefined)return true;
  const rig=siegeRigs.get(unit.enemyUnitId),group=siegeMech(unit)?.components[part.index];
  if(!rig||!group||!Array.isArray(part.pieces)||part.pieces.length<1||part.pieces.length>3)return false;
  const names=rig.fragments(0,()=>0,siegeNeutralFrame(unit,0,1))
    .filter(piece=>piece.group===group).map(piece=>piece.name);
  return part.pieces.length===names.length&&part.pieces.every((piece,index)=>piece&&piece.group===group&&
    piece.name===names[index]&&[1,-1].includes(piece.flip)&&
    ['x','y','from','dx','angle','duration'].every(key=>Number.isFinite(piece[key]))&&
    Math.abs(piece.x)<=W+256&&Math.abs(piece.y)<=H*3&&Math.abs(piece.dx)<=256&&
    Math.abs(piece.angle)<=Math.PI&&Math.abs(piece.from)<=Math.PI*2&&piece.duration>0&&piece.duration<=120);
}

function siegeFragmentFootprint(rig,piece,angle){
  const part=rig.parts[piece.name];
  const left=part.origin[0]-part.pivot[0],top=part.origin[1]-part.pivot[1];
  const [width,height]=part.size;
  const art=typeof spriteSupportOutline==='function'?rig.debrisImage?.(piece.name,piece.flip):null;
  const hull=art?.[0]?.naturalWidth?spriteSupportOutline(art[0],[0,0,art[0].naturalWidth,art[0].naturalHeight])
    .map(([x,y])=>[art[3]+x*art[1],art[4]+y*art[2]]):
    part.hull??[[left,top],[left+width,top],[left,top+height],[left+width,top+height]];
  const cos=Math.cos(angle),sin=Math.sin(angle);
  return hull.map(([x,y])=>[piece.flip*x*cos-y*sin,piece.flip*x*sin+y*cos]);
}

function siegeFragmentPose(rig,spec,piece,progress,heightfield){
  const ease=progress*progress*(3-2*progress);
  const angle=piece.from+(piece.angle-piece.from)*ease;
  const x=clamp(piece.x+piece.dx*ease,0,W-1);
  const support=Math.min(...siegeFragmentFootprint(rig,piece,angle).map(([dx,dy])=>
    heightfield(x+dx*spec.scale)-dy*spec.scale));
  const arc=16*spec.scale/(spec.directory==='executor-v6'?.36:.79);
  const y=Math.min(support,piece.y+(support-piece.y)*progress*progress-Math.sin(Math.PI*progress)*arc);
  return {x,y,angle};
}

const siegeRestingPoses=new WeakMap();
function drawSiegeDebris(rig,spec,pieces,age,detached=false){
  for(const [index,piece] of pieces.entries()){
    const progress=clamp(age/piece.duration,0,1);
    const cached=progress===1?siegeRestingPoses.get(piece):null;
    const pose=cached?.revision===terrainRevision?cached.pose:siegeFragmentPose(rig,spec,piece,progress,ground);
    if(progress===1&&cached?.revision!==terrainRevision)siegeRestingPoses.set(piece,{revision:terrainRevision,pose});
    const y=wreckSettleY(piece,pose.y,age===Infinity?pose.y:piece.y,1.8);
    g.save();g.translate(pose.x,y);
    g.scale(spec.scale,spec.scale);
    rig.paintDebris(g,piece.name,pose.angle,piece.flip);
    g.restore();
    if((detached&&index===0)||piece.group==='core')
      drawComponentCombustion(g,pose.x,y,detached?7:12,index*17+piece.name.length);
  }
}

function drawSiegeMech(unit,shieldPoints){
  const spec=siegeMech(unit),rig=siegeRigs.get(unit.enemyUnitId);
  if(!rig)return false;
  const facing=aimFacing(unit,unit.angle), reduced=windMotionReduced();
  const lost=new Set(spec.components.filter(key=>siegeLost(unit,key)));
  const movement=!reduced&&heavyMotion?.unit===unit?heavyMotion:null;
  const phase=movement?Math.min(1,movement.tick/(movement.duration||35)):0;
  const blend=movement?Math.sin(Math.PI*phase):0;
  const visual=firingVisual?.unit===unit?firingVisual:null;
  const angle=mechWeaponVisualAngle(unit,facing);
  let elevation=facing===1?angle:180-angle;
  const aiming=enemyAim?.unit===unit;
  const liveMount=visual?.heavyMount??(aiming?enemyAim.slot:undefined);
  if(liveMount!==undefined)siegeLastMount.set(unit,liveMount);
  const mount=siegeLastMount.get(unit)??0;
  const damage=unit.hp/unit.max>.75?0:unit.hp/unit.max>.50?1:unit.hp/unit.max>.25?2:3;
  const t=(visual?.age??1000)/60;
  const frame={t,x:unit.x,face:facing,damage,phase,blend,lost,wreckAt:null,
    motion:movement,aim:elevation,shot:visual?0:-100,mount:spec.mounts[mount],
    mountColour:typeof phase3Forces!=='undefined'?phase3Forces.faction(unit.factionId)?.palette.primary:undefined};
  if(unit.enemyUnitId==='leviathan'){
    const name=spec.mounts[mount];
    const rest={siege:23,missile:3,auto:9};
    const pose=mechWeaponPoses.get(unit);
    if(!aiming){
      if(pose?.kind==='salvo'){
        const time=reduced?1:clamp((mechWeaponClock()-pose.start)/mechWeaponReturnTicks,0,1);
        elevation+=rest[name]*time*time*(3-2*time);
      }else if(!visual)elevation=rest[name];
    }
    frame.aim={...rest,[name]:elevation};
    frame.port=visual?.member??0;
    frame.shots=visual?{[name]:0}:{};
  }
  const groundY=mechBaseY(unit);
  frame.groundY=groundY;
  for(const part of unit.heavyDebris??[]){
    const {index,x,facing:direction}=part;
    const tick=siegeDetach.get(unit)?.get(index);
    // Old checkpoints only recorded group and impact location. Reconstruct a
    // neutral pose once from that location, independent of the current chassis.
    const neutral=siegeNeutralFrame(unit,x,direction);
    const pieces=part.pieces??=rig.fragments(ground(x),ground,neutral)
      .filter(piece=>piece.group===spec.components[index]);
    drawSiegeDebris(rig,spec,pieces,reduced||tick===undefined?Infinity:mechVisualTick-tick,true);
  }
  if(unit.hp<=0||spec.components.slice(-2).some(key=>lost.has(key))){
    if(!siegeWrecks.has(unit)){
      const previous=siegeFrames.get(unit)??frame;
      const parts=rig.fragments(previous.groundY??ground(previous.x),ground,previous).filter(piece=>!lost.has(piece.group));
      siegeWrecks.set(unit,{parts,tick:mechVisualTick});
    }
    const wreck=siegeWrecks.get(unit);
    const base=ground(unit.x);
    return drawMechanicalCollapse(unit,1,unit.enemyUnitId==='leviathan'?2.25:1.85,()=>wreck.parts.map((piece,index)=>{
      const [image,w,h,left,top]=rig.debrisImage(piece.name,piece.flip);
      return wreckLayer(image,piece.x-unit.x,piece.y-base,w*spec.scale,h*spec.scale,-left/w,-top/h,
        piece.dx,piece.angle,piece.group==='core'?'hull':piece.group==='shield'?'plate':'limb',
        {from:piece.from,flip:piece.flip,delay:piece.group==='core'?12:index%5*2,paint:piece.group==='core'?'wreck':undefined});
    }));
  }
  siegeFrames.set(unit,frame);
  rig.draw(g,groundY,ground,shieldPoints?{...frame,shieldPoints}:frame);
  if(lost.size){
    const anchors=rig.fragments(groundY,ground,frame);
    for(const key of lost){
      const socket=anchors.find(piece=>piece.group===key);
      if(socket)drawComponentCombustion(g,socket.x,socket.y,7,key.length*19);
    }
  }
  return true;
}

function siegeHull(unit){
  const spec=siegeMech(unit), half=spec.width/2, high=spec.height;
  if(unit.heavyLost&&spec.components.slice(-2).some(key=>siegeLost(unit,key)))
    return [[[-half*.72,-high*.52],[half*.65,-high*.52],[half*.68,0],[-half*.76,0]]];
  return [
    [[-half*.62,-high*.91],[half*.53,-high*.91],[half*.82,-high*.39],[-half*.73,-high*.37]],
    [[-half*.52,-high*.44],[half*.50,-high*.44],[half*.65,0],[-half*.66,0]]
  ];
}
