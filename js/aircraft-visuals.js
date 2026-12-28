'use strict';

const combatAircraftImages = new Map(), aircraftDecodeStarted=new WeakSet();

function combatAircraftImage(name,priority=0) {
  if (!combatAircraftImages.has(name)) {
    combatAircraftImages.set(name,loadImage('./assets/images/aircraft/'+name+'.png?v='+gameBuild.version,priority).image);
  }
  return combatAircraftImages.get(name);
}

function preloadCombatAircraft(id,priority=0) {
  const layers=[id+'-body',id+'-wreck',id==='viper'?'viper-rotor':'engine-exhaust'];
  for(const layer of layers){
    const image=combatAircraftImage(layer,priority);
    if(typeof imageReady==='undefined'||typeof image.decode!=='function'||aircraftDecodeStarted.has(image))continue;
    aircraftDecodeStarted.add(image);
    imageReady.get(image)?.then(()=>image.decode()).catch(()=>{});
  }
  // The supplied debris PNGs are byte-identical to the ground vehicle layers.
  for(let i=0;i<8;i++)loadGroundImage('shared','debris-'+i,priority);
}

function paintAircraftLayer(image,x,y,width=image.naturalWidth,height=image.naturalHeight) {
  if(image.complete&&image.naturalWidth)g.drawImage(image,x,y,width,height);
}

function drawAircraftBody(id,x,y,pitch,facing,ticks=-1,turnYaw=1) {
  const spec=combatAircraft[id], [width,height]=spec.source;
  const scale=spec.width/width;
  const crash=ticks>=0;
  const progress=crash?ticks/spec.crash[0]:0;
  const reduced=windMotionReduced();
  const phase=reduced?0:hazardVisualTick;
  g.save();
  g.translate(x,y);
  g.rotate(pitch);
  // Viper’s original reference uses 2.5 yaw turns with horizontal foreshortening.
  const yaw=id==='viper'&&crash ? Math.cos(5*Math.PI*(.35*progress+.65*progress**2)) : turnYaw;
  g.scale(-facing*scale*Math.sign(yaw||1)*(.12+.88*Math.abs(yaw)),scale);
  g.translate(-width/2,-height/2);
  for (const [index,[ex,ey]] of (spec.engines??[]).entries()) {
    if(crash&&progress>=index/(spec.engines.length+1))continue;
    g.save();
    g.translate(ex,ey);
    g.rotate(148*Math.PI/180);
    g.scale(.61,.45);
    g.globalAlpha=.82+.16*Math.sin(phase*.16+index);
    paintAircraftLayer(combatAircraftImage('engine-exhaust'),-191,-40);
    g.restore();
  }
  const body=combatAircraftImage(id+'-body');
  if(body.complete&&body.naturalWidth)paintFactionLayer(g,body,id==='viper'?'helicopter':'wing',0,0);
  if(spec.rotor)drawViperRotors(spec.rotor,phase,crash?Math.exp(-progress*2.8):1,reduced);
  g.restore();
}

function drawViperRotors([x,y], phase, speed, reduced) {
  const rotor=combatAircraftImage('viper-rotor');
  const radius=viperRotorRadius, bladeHeight=viperRotorBladeHeight;
  // Paint the lower assembly first. Offset the phases so both blade profiles stay readable.
  for(const [index,offset] of [[1,viperRotorSeparation],[0,0]]){
    const direction=index?-1:1;
    const angle=index*.82+phase*.50*speed*direction;
    g.save();
    g.translate(x,y+offset);
    g.scale(1,.20);
    if(!reduced){
      g.strokeStyle='rgba(192,221,231,.42)';
      g.lineWidth=5;
      g.beginPath();
      g.arc(0,0,radius,angle-.65,angle+.04);
      g.moveTo(-radius*Math.cos(angle-.65),-radius*Math.sin(angle-.65));
      g.arc(0,0,radius,angle+Math.PI-.65,angle+Math.PI+.04);
      g.stroke();
      for(const [lag,alpha] of [[.30,.24],[.15,.41]]){
        g.save();
        g.rotate(angle-lag*direction);
        g.globalAlpha=alpha*speed;
        paintAircraftLayer(rotor,-radius,-bladeHeight/2,2*radius,bladeHeight);
        g.restore();
      }
    }
    g.rotate(angle);
    g.globalAlpha=.97;
    g.shadowColor='rgba(9,16,24,.95)';
    g.shadowBlur=1.2;
    paintAircraftLayer(rotor,-radius,-bladeHeight/2,2*radius,bladeHeight);
    g.restore();
  }
}

function aircraftVisualNoise(seed) {
  const value=Math.sin(seed*127.1+311.7)*43758.5453;
  return value-Math.floor(value);
}

const aircraftWreckProfiles=new WeakMap();
const aircraftWreckFootings=new WeakMap();

function aircraftWreckProfile(image) {
  if(aircraftWreckProfiles.has(image))return aircraftWreckProfiles.get(image);
  const canvas=document.createElement('canvas');
  canvas.width=64;
  canvas.height=32;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(image,0,0,64,32);
  const pixels=context.getImageData(0,0,64,32).data;
  const points=[];
  for(let x=5;x<60;x+=4){
    for(let y=30;y>3;y--){
      if(pixels[(y*64+x)*4+3]<155)continue;
      points.push([x/64-.5,(y+1)/32-1]);
      break;
    }
  }
  aircraftWreckProfiles.set(image,points);
  return points;
}

function aircraftWreckFooting(wreck,image, width,height) {
  const stored=aircraftWreckFootings.get(wreck);
  if(stored?.revision===terrainRevision&&stored.field===terrain&&stored.image===image)return stored;
  const half=width*.31;
  const angle=clamp(Math.atan2(ground(wreck.x+half)-ground(wreck.x-half),half*2),-.30,.30);
  const facing=wreck.aircraftId==='viper'?-wreck.facing:wreck.facing;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  const points=aircraftWreckProfile(image);
  const contacts=points.map(([u,v])=>{
    const x=u*width*facing,y=v*height;
    return ground(wreck.x+x*cos-y*sin)-(x*sin+y*cos);
  });
  // The solid bottom of the approved wreck sprite determines support on slopes and crater lips.
  const floor=contacts.length?Math.min(...contacts)+1:ground(wreck.x);
  const footing={revision:terrainRevision,field:terrain,image,angle,facing,floor};
  aircraftWreckFootings.set(wreck,footing);
  return footing;
}

function drawAircraftCombustion(x,y,size,flame,smoke,seed,reduced) {
  const atmosphere=hasAtmosphericWind(biome);
  const phase=(reduced?0:hazardVisualTick)+seed*19;
  if(atmosphere&&smoke>0){
    for(let i=0;i<(reduced?2:5);i++){
      const age=((phase+i*17)%84)/84;
      const spread=size*(.67+age*1.55);
      g.save();
      g.globalAlpha=smoke*(1-age)*.72;
      const drift=(wind*98+Math.sin(phase*.027+i)*2)*age*size*.15;
      g.drawImage(cinematicSmokeTexture((seed+i)%4),x-spread*.5+drift+i*size*.06,y-age*size*2.6-spread*.45,spread,spread);
      g.restore();
    }
  }
  if(flame<=0)return;
  if(atmosphere){
    const height=size*(.67+.28*Math.sin(phase*.22));
    g.save();g.globalAlpha=flame*.72;
    drawEffectLight('#d95524',x,y,size*1.03,height*.87);
    g.globalAlpha=flame*.92;g.translate(x,y);g.rotate(wind*22);
    const fill=g.createLinearGradient(0,0,0,-height);
    fill.addColorStop(0,'#fff5ba');fill.addColorStop(.42,'#ffb659');fill.addColorStop(1,'#ed521100');
    g.fillStyle=fill;g.beginPath();g.moveTo(-size*.26,1);
    g.bezierCurveTo(-size*.42,-height*.55,-size*.05,-height*.38,size*.17,-height);
    g.bezierCurveTo(size*.05,-height*.33,size*.52,-height*.26,size*.23,0);
    g.closePath();g.fill();g.restore();
  }else{
    g.save();g.globalAlpha=flame*.58;drawEffectLight('#ff7625',x,y,size*.68,size*.25);g.restore();
  }
  if(!reduced&&phase%43<9){
    g.strokeStyle='#c4e9ff';g.lineWidth=1;g.beginPath();
    const direction=Math.sin(phase*.70);
    g.moveTo(x,y);g.lineTo(x+direction*size*.31,y-size*.42);
    g.lineTo(x+direction*size*.6,y-size*.29);g.stroke();
  }
}

function aircraftCrashSource(wreck,spec,x,y,bank,ticks) {
  const [sourceW,sourceH]=spec.source;
  const mount=spec.engines?.[0]??[sourceW*.58,sourceH*.45];
  const scale=spec.width/sourceW;
  const progress=ticks/spec.crash[0];
  const yaw=wreck.aircraftId==='viper'?Math.cos(5*Math.PI*(.35*progress+.65*progress**2)):1;
  const dx=(mount[0]-sourceW*.5)*scale*-wreck.facing*Math.sign(yaw||1)*(.12+.88*Math.abs(yaw));
  const dy=(mount[1]-sourceH*.5)*scale;
  return [x+dx*Math.cos(bank)-dy*Math.sin(bank),y+dx*Math.sin(bank)+dy*Math.cos(bank)];
}

function drawAircraftWreck(wreck) {
  const spec=combatAircraft[wreck.aircraftId], [duration,,,blast]=spec.crash;
  const reduced=windMotionReduced();
  const seed=wreck.id??Math.floor(wreck.x);
  const landingY=ground(wreck.x)-aircraftHeight(spec)*.32;
  const atmospheric=hasAtmosphericWind(biome);
  if(wreck.ticks<duration&&!reduced){
    const [x,y,bank]=aircraftCrashPose(wreck,wreck.ticks,landingY);
    if(atmospheric)for(let i=1;i<=8;i++){
      const ticks=wreck.ticks-i*6;
      if(ticks<0)break;
      const [px,py,pitch]=aircraftCrashPose(wreck,ticks,landingY);
      const [sx,sy]=aircraftCrashSource(wreck,spec,px,py,pitch,ticks);
      const spread=9+i*3;
      g.save();g.globalAlpha=.73*(1-i/9);
      g.drawImage(cinematicSmokeTexture((seed+i)%4),sx-spread*.5+wind*i*160,sy-i*1.8-spread*.5,spread,spread);
      g.restore();
    }
    drawAircraftBody(wreck.aircraftId,x,y,bank,wreck.facing,wreck.ticks);
    drawAircraftCombustion(...aircraftCrashSource(wreck,spec,x,y,bank,wreck.ticks),15*blast,.9,.68,seed,false);
    return;
  }

  const picture=combatAircraftImage(wreck.aircraftId+'-wreck');
  if(!picture.complete||!picture.naturalWidth)return;
  const height=spec.width*picture.naturalHeight/picture.naturalWidth;
  const {floor,angle,facing}=aircraftWreckFooting(wreck,picture,spec.width,height);
  g.save();g.translate(wreck.x,floor);g.rotate(angle);g.scale(facing,1);
  paintFactionLayer(g,picture,'wreck',-spec.width/2,-height,spec.width,height);
  g.restore();

  const age=Math.max(0,wreck.ticks-duration)/60;
  if(!reduced&&age<3){
    const localGravity=Math.max(65,gravity*740);
    for(let i=0;i<12;i++){
      const noise=aircraftVisualNoise(i+43);
      const direction=(aircraftVisualNoise(i)-.5)*110*blast;
      const speed=32+noise*55;
      const airTime=(speed+Math.sqrt(speed*speed+2*localGravity*7))/localGravity;
      const flight=Math.min(age,airTime),slide=Math.min(.3,Math.max(0,age-airTime));
      const bx=clamp(wreck.x+direction*(flight+slide-slide**2/.6),0,W-1);
      const by=ground(bx)-Math.max(2,7+speed*flight-localGravity*flight**2*.5);
      const size=4+noise*7;
      if(age<.55&&i%2===0){
        g.strokeStyle='#ffbf65';g.lineWidth=1.2;
        g.beginPath();g.moveTo(bx,by);g.lineTo(bx-direction*.043,by+3);g.stroke();
      }
      g.save();g.translate(bx,by);g.rotate(i+flight*(noise-.5)*10+Math.sign(direction)*slide);
      paintAircraftLayer(loadGroundImage('shared','debris-'+i%8),-size/2,-size/4,size,size/2);
      g.restore();
    }
    if(age<.24)drawEffectLight('#ffb75f',wreck.x,floor-height*.42,blast*(24+age*38),12*(1-age));
  }
  const flame=Math.max(0,1-age*.38);
  for(const [index,offset] of [-.16,.13].entries()){
    const x=wreck.x+spec.width*facing*offset,y=floor-height*(index?.41:.63)+angle*(x-wreck.x);
    drawAircraftCombustion(x,y,13*blast*(index?.66:1),flame,.27+.48*(1-Math.min(1,age/4)),seed+index,reduced);
  }
}

function drawAircraftAttack(action) {
  if(action?.phase!=='attack') return;
  const {x,y,vx,vy,kind}=action.projectile;
  g.save();
  g.translate(x,y);
  g.rotate(Math.atan2(vy,vx));
  if(kind==='gun'){
    g.strokeStyle='#ffd483';g.lineWidth=1.75;
    for(let i=0;i<3;i++){
      g.beginPath();g.moveTo(-15-i*8,(i-1)*2);
      g.lineTo(-i*8,(i-1)*2);g.stroke();
    }
  } else {
    g.fillStyle='#c7ced0';g.fillRect(-6,-2,12,4);
    if(kind!=='bomb')drawEffectLight('#ff873c',-8,0,9,3);
  }
  g.restore();
}

function drawCombatAircraft() {
  for(const wreck of aircraftSupport.wrecks)
    withFactionLivery(wreck.factionId??'crimson-dominion',()=>drawAircraftWreck(wreck),wreck.aircraftId);
  const unit=aircraftSupport.active;
  if(unit){
    const {pitch,yaw}=aircraftBankPose(unit);
    withFactionLivery(unit.factionId,()=>drawAircraftBody(unit.aircraftId,unit.x,unit.y,pitch,unit.facing,-1,yaw),unit.aircraftId);
  }
  const retreat=fortressAircraftWithdrawal;
  if(retreat){
    const {unit}=retreat;
    const turn=windMotionReduced()?1:clamp(retreat.age/22,0,1);
    const yaw=retreat.yaw?Math.cos(Math.PI*turn):1;
    const facing=retreat.yaw?-retreat.direction:retreat.direction;
    withFactionLivery(unit.factionId,()=>drawAircraftBody(unit.aircraftId,unit.x,unit.y,unit.pitch,facing,-1,yaw),unit.aircraftId);
  }
  drawAircraftAttack(aircraftAction);
}

function aircraftPanelClearance() {
  const moving=[];
  let parked=null;
  const unit=aircraftSupport.active;
  if(unit){
    const box=aircraftVisualBounds(combatAircraft[unit.aircraftId],unit.x,unit.y,aircraftBankPose(unit).pitch);
    if(aircraftEvasion||(aircraftAction&&aircraftAction.phase!=='attack'))moving.push(box);
    else parked=box;
  }
  for(const wreck of aircraftSupport.wrecks){
    const spec=combatAircraft[wreck.aircraftId];
    if(wreck.ticks>=spec.crash[0])continue;
    const [x,y,bank]=aircraftCrashPose(wreck,wreck.ticks,ground(wreck.x)-aircraftHeight(spec)*.32);
    moving.push(aircraftVisualBounds(spec,x,y,bank));
  }
  return {moving,parked};
}

const aircraftLabelEdges=new WeakMap();

function aircraftLabelPlacement(unit,width,height) {
  const spec=combatAircraft[unit.aircraftId];
  const sprite=aircraftVisualBounds(spec,unit.x,unit.y,aircraftBankPose(unit).pitch);
  const floor=aircraftHudBottom()+4;
  const gap=8;
  const center=clamp(unit.x-width/2,4,W-width-4);
  const side=(x,edge)=>{
    let y=Math.min(unit.y-height/2,H-height-5);
    for(let sample=Math.floor(x);sample<=Math.ceil(x+width);sample++){
      y=Math.min(y,ground(sample)-height-3);
    }
    return {x,y,edge};
  };
  const rows=[
    {x:center,y:sprite.y-height-gap,edge:'bottom'},
    {x:center,y:sprite.y+sprite.height+gap,edge:'top'},
    side(sprite.x-width-gap,'right'),
    side(sprite.x+sprite.width+gap,'left')
  ];
  const valid=rows.filter(box=>{
    if(box.x<4||box.x+width>W-4||box.y-(box.edge==='top'?4:0)<floor||box.y+height>H-5)return false;
    if((box.edge==='left'||box.edge==='right')&&unit.y-box.y>height+8)return false;
    const bottom=box.y+height+(box.edge==='bottom'?4:0);
    for(let x=Math.floor(box.x);x<=Math.ceil(box.x+width);x++){
      if(bottom+3>ground(x))return false;
    }
    return true;
  });
  const previous=aircraftLabelEdges.get(unit);
  const clear=valid.filter(box=>!tacticalLabelBounds.some(other=>
    tacticalLabelOverlap({...box,width,height},other,4)));
  const choices=clear.length?clear:valid;
  const above=choices.find(box=>box.edge==='bottom');
  const preferred=above&&(!previous||previous.edge==='bottom'||above.y>=floor+8)?above:
    choices.find(box=>box.edge===previous?.edge)||choices[0];
  if(!preferred)return null;
  const now=typeof mechVisualTick==='number'?mechVisualTick:0;
  const change=previous?.edge!==preferred.edge;
  const since=change?now:previous.since;
  aircraftLabelEdges.set(unit,{edge:preferred.edge,since});
  return {...preferred,width,height,owner:unit,
    opacity:windMotionReduced()||!previous?1:.42+.58*clamp((now-since)/6,0,1)};
}

function drawCombatAircraftStatus() {
  const unit=aircraftSupport.active;
  if(!unit||unit.x<0||unit.x>=W||unit.hp<=0)return;
  drawTacticalLabel(unit,unit.x,unit.y,
    phase3Forces.enemyUnit(unit.aircraftId).name,unit.hp,unit.max,false,false,false,'HOSTILE');
}
