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

function drawAircraftBody(id,x,y,pitch,facing,ticks=-1) {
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
  const yaw=id==='viper'&&crash ? Math.cos(5*Math.PI*(.35*progress+.65*progress**2)) : 1;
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
  paintAircraftLayer(combatAircraftImage(id+'-body'),0,0);
  if(spec.rotor){
    const speed=crash?Math.exp(-progress*2.8):1;
    for(const [i,offset] of [0,40].entries()){
      g.save();
      g.translate(spec.rotor[0],spec.rotor[1]+offset);
      g.fillStyle='rgba(183,204,214,'+(.12*speed)+')';
      g.beginPath();g.ellipse(0,0,320,48,0,0,Math.PI*2);g.fill();
      g.scale(1,.18);
      g.rotate(phase*.58*speed*(i?-1:1));
      g.globalAlpha=1-speed*.45;
      paintAircraftLayer(combatAircraftImage('viper-rotor'),-320,-24);
      g.restore();
    }
  }
  g.restore();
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
  paintAircraftLayer(picture,-spec.width/2,-height,spec.width,height);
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
  const [startX,startY]=action.origin,[endX,endY]=action.impact;
  const id=action.unit.aircraftId;
  const p=clamp(action.tick/action.duration,0,1);
  const x=startX+(endX-startX)*p;
  const y=startY+(endY-startY)*(id==='harbinger'?p*p:p);
  g.save();
  if(id==='talon'){
    g.strokeStyle='#ffd483';g.lineWidth=1.75;
    for(let i=0;i<3;i++){
      const offset=i*.14, progress=clamp(p-offset,0,1);
      const tracer=clamp(progress-.18,0,1);
      g.beginPath();g.moveTo(startX+(endX-startX)*tracer,startY+(endY-startY)*tracer);
      g.lineTo(startX+(endX-startX)*progress,startY+(endY-startY)*progress);g.stroke();
    }
  } else {
    g.translate(x,y);
    g.rotate(Math.atan2((endY-startY)*(id==='harbinger'?2*p:1),endX-startX));
    g.fillStyle='#c7ced0';g.fillRect(-6,-2,12,4);
    if(id!=='harbinger')drawEffectLight('#ff873c',-8,0,9,3);
  }
  g.restore();
}

function drawCombatAircraft() {
  for(const wreck of aircraftSupport.wrecks)drawAircraftWreck(wreck);
  const unit=aircraftSupport.active;
  if(unit)drawAircraftBody(unit.aircraftId,unit.x,unit.y,unit.pitch,unit.facing);
  drawAircraftAttack(aircraftAction);
}

function drawCombatAircraftStatus() {
  const unit=aircraftSupport.active;
  if(!unit||unit.x<0||unit.x>=W||aircraftAction) return;
  const spec=combatAircraft[unit.aircraftId];
  drawTacticalLabel(unit,unit.x,unit.y-aircraftHeight(spec)*.52-5,
    phase3Forces.enemyUnit(unit.aircraftId).name,unit.hp,unit.max,false,false,false,'HOSTILE');
}
