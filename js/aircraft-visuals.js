'use strict';

const combatAircraftImages = new Map();

function combatAircraftImage(name) {
  if (!combatAircraftImages.has(name)) {
    const image = new Image();
    image.src='./assets/images/aircraft/'+name+'.png?v='+gameBuild.version;
    combatAircraftImages.set(name,image);
  }
  return combatAircraftImages.get(name);
}

function preloadCombatAircraft(id) {
  combatAircraftImage(id+'-body');
  combatAircraftImage(id+'-wreck');
  combatAircraftImage(id==='viper'?'viper-rotor':'engine-exhaust');
  // The supplied debris PNGs are byte-identical to the ground vehicle layers.
  for (let i=0;i<8;i++) loadGroundImage('shared','debris-'+i);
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

function drawAircraftSmoke(x,y,radius,alpha) {
  g.save();
  g.globalAlpha=alpha;
  drawEffectLight('#3c4041',x,y,radius,radius);
  g.restore();
}

function drawAircraftWreck(wreck) {
  const spec=combatAircraft[wreck.aircraftId], [duration,,,blast]=spec.crash;
  const reduced=windMotionReduced();
  const floor=ground(wreck.x);
  const [x,y,bank]=aircraftCrashPose(wreck,wreck.ticks,floor-aircraftHeight(spec)*.32);
  if(wreck.ticks<duration&&!reduced){
    for(let i=0;i<11;i++){
      const age=i*6;
      if(wreck.ticks<age)break;
      const [sx,sy]=aircraftCrashPose(wreck,wreck.ticks-age,floor-aircraftHeight(spec)*.32);
      drawAircraftSmoke(sx,sy-i*.9,5+i*1.1,.64*(1-i/11));
    }
    drawAircraftBody(wreck.aircraftId,x,y,bank,wreck.facing,wreck.ticks);
    drawEffectLight('#ff872c',x,y,12*blast,7*blast);
    return;
  }

  const picture=combatAircraftImage(wreck.aircraftId+'-wreck');
  const height=spec.width*picture.naturalHeight/Math.max(1,picture.naturalWidth);
  g.save();
  g.translate(wreck.x,floor);
  g.scale(wreck.aircraftId==='viper'?-wreck.facing:wreck.facing,1);
  if(picture.complete&&picture.naturalWidth)paintFactionLayer(g,picture,'wreck',-spec.width/2,-height,spec.width,height);
  g.restore();

  const age=Math.max(0,wreck.ticks-duration)/60;
  if(!reduced){
    for(let i=0;i<12;i++){
      const noise=aircraftVisualNoise(i+43);
      const direction=(aircraftVisualNoise(i)-.5)*110*blast;
      const speed=32+noise*55;
      const airTime=(speed+Math.sqrt(speed*speed+2*180*7))/180;
      const flight=Math.min(age,airTime), slide=Math.min(.3,Math.max(0,age-airTime));
      const dx=direction*(flight+slide-slide**2/.6);
      const bx=clamp(wreck.x+dx,0,W-1);
      const by=ground(bx)-Math.max(2,7+speed*flight-90*flight**2);
      const size=4+noise*7;
      g.save();g.translate(bx,by);g.rotate(i+flight*(noise-.5)*10+Math.sign(direction)*slide);
      paintAircraftLayer(loadGroundImage('shared','debris-'+i%8),-size/2,-size/4,size,size/2);
      g.restore();
    }
    for(let i=0;i<10;i++){
      const plume=(hazardVisualTick/60+i*.19)%2.3;
      const sx=wreck.x+(aircraftVisualNoise(i+32)-.5)*spec.width*.42+plume*6;
      drawAircraftSmoke(sx,floor-height*.65-plume*18,6+plume*8,.63*(1-plume/2.3));
    }
    if(age<.9)drawEffectLight('#ffad45',wreck.x,floor-height*.65,blast*(20+age*26),16*(1-age));
  }
  drawEffectLight('#ff7625',wreck.x-spec.width*.05,floor-height*.65,9*blast,4*blast);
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
  const above=valid.find(box=>box.edge==='bottom');
  const preferred=above&&(!previous||previous.edge==='bottom'||above.y>=floor+8)?above:
    valid.find(box=>box.edge===previous?.edge)||valid[0];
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
