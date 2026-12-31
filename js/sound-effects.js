'use strict';

const soundEffects=(()=>{
  const root='./assets/audio/sfx/';
  const levels={
    weapons:[.75,5,3],battle:[.80,5,4],orbital:[1,10,3],shields:[.63,6,2],
    damage:[.65,3,3],destruction:[.85,7,3],jump:[.60,4,3],vehicles:[.30,1,2],
    aircraft:[.35,2,3],projectiles:[.31,1,2],fortress:[.85,7,3],resupply:[.50,4,2],
    equipment:[.50,4,2],salvage:[.50,3,2],pod:[.65,6,2],tactical:[.45,7,2],
    interface:[.30,3,2],maps:[.30,3,2],recommission:[.50,5,2]
  };
  const cueGains={'orbital.authorization_confirmation':.55,'orbital.beam_activation':.8,
    'aircraft.aircraft_crash':1.6,'battle.end_of_battle_explosions':.72,
    'damage.metal_impact':.48,'damage.armour_penetration':.60,
    'projectiles.ricochet':.7,'battle.multiple_projectile_launches':.58};
  const read=(name,fallback)=>{
    try{const value=localStorage.getItem('ironOrbitAudio.'+name);
      return value!==null&&/^\d{1,3}$/.test(value)&&+value<=100?+value:fallback;
    }catch{return fallback;}
  };
  const preferences={master:read('master',100),effects:read('effects',50)};
  const groupPreferences=new Map(Object.keys(levels).map(id=>[id,read(id,100)]));
  const groups=new Map(), active=new Set(), loops=new Map(), cache=new Map(), requests=new Map(), failures=new Map(), recent=new Map(), takes=new Map();
  const pending=[];
  let manifest, manifestRequest, manifestFailedUntil=0, master, limiter, effects, worldMix, context;
  let runningLoads=0, decodedBytes=0, generation=0, speaking=false, orbital=false;
  const time=()=>performance.now();
  const smoothing=(parameter,value)=>{
    if(context.state==='running')parameter.setTargetAtTime(value,context.currentTime,.04);
    else parameter.value=value;
  };
  function graph(ctx){
    if(context===ctx&&master)return;
    if(context&&context!==ctx){clear();groups.clear();cache.clear();decodedBytes=0;}
    context=ctx;
    master=ctx.createGain();limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-8;limiter.knee.value=4;limiter.ratio.value=18;
    limiter.attack.value=.003;limiter.release.value=.16;
    effects=ctx.createGain();worldMix=ctx.createGain();
    master.connect(limiter);limiter.connect(ctx.destination);
    effects.connect(master);worldMix.connect(effects);
    updateMix();
  }
  function output(ctx){graph(ctx);return master;}
  function updateMix(){
    if(!master)return;
    smoothing(master.gain,preferences.master/100);
    smoothing(effects.gain,preferences.effects/100*(speaking ? .77 : 1));
    smoothing(worldMix.gain,orbital ? .65 : 1);
    for(const [id,node] of groups)smoothing(node.gain,groupPreferences.get(id)/100);
  }
  function group(id){
    if(!groups.has(id)){
      const node=context.createGain();
      node.gain.value=groupPreferences.get(id)/100;
      node.connect(id==='orbital'||id==='interface'||id==='maps'||id==='tactical'?effects:worldMix);
      groups.set(id,node);
    }
    return groups.get(id);
  }
  function volume(id,value){
    if(!Number.isFinite(value))return;
    const level=Math.round(Math.max(0,Math.min(value,100)));
    if(Object.hasOwn(preferences,id))preferences[id]=level;
    else if(groupPreferences.has(id))groupPreferences.set(id,level);
    else return;
    try{localStorage.setItem('ironOrbitAudio.'+id,String(level));}catch{}
    updateMix();
  }
  function bounded(job){
    const abort=new AbortController();
    let timer;
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{
      abort.abort();reject(Error('Sound request expired'));
    },4500);});
    return Promise.race([Promise.resolve().then(()=>job(abort.signal)),timeout])
      .finally(()=>clearTimeout(timer));
  }
  async function fetchAsset(path,signal){
    const response=await fetch(root+path+'?v='+gameBuild.version,{signal});
    if(!response.ok)throw Error('Sound asset unavailable');
    return response;
  }
  function catalogue(){
    if(manifest)return Promise.resolve(manifest);
    if(time()<manifestFailedUntil)return Promise.resolve(null);
    return manifestRequest??=bounded(async signal=>(await fetchAsset('manifest.json',signal)).json())
      .then(data=>manifest=data,()=>{manifestFailedUntil=time()+15000;return null;})
      .finally(()=>{manifestRequest=null;});
  }
  function remember(file,buffer){
    const bytes=buffer.length*buffer.numberOfChannels*4;
    while(cache.size&&(decodedBytes+bytes>22*1024*1024||cache.size>=56)){
      const oldest=cache.keys().next().value;
      decodedBytes-=cache.get(oldest).bytes;cache.delete(oldest);
    }
    cache.set(file,{buffer,bytes});decodedBytes+=bytes;
  }
  function pump(){
    while(runningLoads<3&&pending.length){
      const {file,ctx,done}=pending.shift();
      runningLoads++;
      bounded(async signal=>ctx.decodeAudioData(await (await fetchAsset(file,signal)).arrayBuffer()))
        .then(buffer=>{if(context===ctx){remember(file,buffer);return buffer;}return null;},
          ()=>{failures.set(file,time()+15000);return null;})
        .then(done).finally(()=>{runningLoads--;requests.delete(file);pump();});
    }
  }
  function load(file,ctx,urgent=false){
    if(cache.has(file)){
      const entry=cache.get(file);cache.delete(file);cache.set(file,entry);
      return Promise.resolve(entry.buffer);
    }
    if(time()<(failures.get(file)??0))return Promise.resolve(null);
    if(requests.has(file)){
      if(urgent){
        const index=pending.findIndex(item=>item.file===file);
        if(index>0)pending.unshift(...pending.splice(index,1));
      }
      return requests.get(file);
    }
    if(pending.length>=36)return Promise.resolve(null);
    let done;
    const promise=new Promise(resolve=>{done=resolve;});
    requests.set(file,promise);
    const request={file,ctx,done};
    if(urgent)pending.unshift(request);else pending.push(request);
    pump();
    return promise;
  }
  function spatial(voice,x,fade=.04){
    const width=typeof W==='number'?W:1100;
    const listener=typeof units!=='undefined'?units[0]?.x??width/2:width/2;
    const location=Number.isFinite(x);
    if(voice.pan)voice.pan.pan.setTargetAtTime(location?Math.max(-.76,Math.min(.76,(x/width-.5)*1.52)):0,context.currentTime,fade);
    voice.distance.gain.setTargetAtTime(voice.gain*(location?1-.40*Math.min(1,Math.abs(listener-x)/width):1),
      context.currentTime,fade);
  }
  function stop(voice,immediate=false){
    if(!active.delete(voice))return;
    if(immediate){try{voice.source.stop();}catch{}return;}
    voice.distance.gain.setTargetAtTime(0,context.currentTime,.012);
    try{voice.source.stop(context.currentTime+.04);}catch{}
  }
  function begin(id,entry,buffer,x,priority,amount,loop=false,offset=0){
    const [level,defaultPriority,cap]=levels[entry.group]??[.5,3,2];
    priority??=defaultPriority;
    const within=[...active].filter(voice=>voice.group===entry.group);
    const pool=within.length>=cap?within:active.size>=16?[...active]:null;
    if(pool){
      const weakest=pool.reduce((a,b)=>a.priority<=b.priority?a:b);
      if(weakest.priority>priority)return;
      stop(weakest,true);
    }
    const source=context.createBufferSource(),distance=context.createGain();
    const pan=context.createStereoPanner?.();
    source.buffer=buffer;source.loop=loop;
    if(pan){source.connect(pan);pan.connect(distance);}else source.connect(distance);
    distance.gain.value=0;distance.connect(group(entry.group));
    const voice={source,distance,pan,priority,group:entry.group,gain:(cueGains[id]??1)*level*amount};
    source.onended=()=>{active.delete(voice);source.disconnect();pan?.disconnect();distance.disconnect();};
    spatial(voice,x,loop ? .012 : .007);
    source.start(0,offset);
    active.add(voice);
    return voice;
  }
  function play(id,{x,priority,gain=1,cooldown=0,fallback,variation,offset=0}={}){
    if(typeof audio==='undefined'||!audio||audio.state!=='running'||!preferences.master||!preferences.effects)return;
    graph(audio);
    const now=time(),scope=generation;
    if((recent.get(id)??-Infinity)+cooldown>now)return;
    if(cooldown)recent.set(id,now);
    let settled=false;
    const failed=()=>{if(!settled&&generation===scope){settled=true;fallback?.();}};
    const late=setTimeout(failed,250);
    Promise.resolve(manifest??catalogue()).then(entrySet=>{
      const entry=entrySet?.[id];
      if(settled||generation!==scope||!entry||entry.loop){failed();return;}
      const index=variation??((takes.get(id)??-1)+1)%entry.takes.length;
      takes.set(id,index);
      const take=entry.takes[index];
      if(!take){failed();return;}
      return load(take.file,context,true).then(buffer=>{
        if(settled||generation!==scope||context.state!=='running')return;
        if(!buffer){failed();return;}
        settled=true;
        if(preferences.master&&preferences.effects)
          begin(id,entry,buffer,x,priority,gain,false,Math.min(offset,Math.max(0,buffer.duration-.01)));
      });
    }).catch(failed).finally(()=>clearTimeout(late));
  }
  function follow(key,id,x,amount=1){
    if(typeof audio==='undefined'||!audio||audio.state!=='running'||!preferences.master||!preferences.effects)return;
    graph(audio);
    let record=loops.get(key);
    if(record?.voice&&!active.has(record.voice)){loops.delete(key);record=null;}
    if(record){
      record.x=x;record.amount=amount;
      if(record.voice){record.voice.gain=levels[record.voice.group][0]*amount;spatial(record.voice,x);}
      return;
    }
    if(loops.size>=8)return;
    record={x,amount};loops.set(key,record);
    catalogue().then(data=>{
      const entry=data?.[id];
      if(!entry?.loop||loops.get(key)!==record)return;
      return load(entry.takes[0].file,context,true).then(buffer=>{
        if(buffer&&loops.get(key)===record&&context.state==='running')
          record.voice=begin(id,entry,buffer,record.x,undefined,record.amount,true);
      });
    }).catch(()=>{}).finally(()=>{if(!record.voice&&loops.get(key)===record)loops.delete(key);});
  }
  function release(key,immediate=false){
    const record=loops.get(key);
    loops.delete(key);
    if(record?.voice)stop(record.voice,immediate);
  }
  function clear(){
    generation++;recent.clear();orbital=false;
    for(const voice of active)stop(voice,true);
    loops.clear();
    for(const {file,done} of pending.splice(0)){requests.delete(file);done(null);}
    updateMix();
  }
  async function warm(ids){
    if(typeof audio==='undefined'||!audio)return;
    graph(audio);
    const scope=generation,data=await catalogue();
    if(!data||scope!==generation)return;
    await Promise.all([...new Set(ids)].flatMap(id=>
      (data[id]?.takes??[]).map(({file})=>load(file,context))));
  }
  return {play,follow,release,clear,warm,catalogue,output,
    auditionLoop(id){follow('audition',id);},stopAudition(){release('audition');},
    value:id=>preferences[id]??groupPreferences.get(id),volume,
    fallbackOutput(ctx){graph(ctx);return worldMix;},
    speech(playing){speaking=playing;updateMix();},
    orbital(playing){orbital=playing;updateMix();}
  };
})();

function emitSound(id,x,options){soundEffects.play(id,{x,...options});}

const soundWeaponId=profile=>profile?.name?.toLowerCase().replaceAll(' ','_');
function weaponSoundCue(profile,event){
  const id=soundWeaponId(profile);
  return id&&'weapons.'+id+'_'+event;
}

const battleSoundLoops=new Set();
const heardBallisticShots=new WeakSet();
const jumpThrustGain={relocate:1.10,land:.72,jump:1.14,hover:.78};
const audibleJumps=new Set();
const scheduledSoundEffects=new Set();
let lastBattleSoundTick=-Infinity, audibleAircraft=null;

function scheduleSoundEffect(id,x,delay){
  const timer=setTimeout(()=>{
    scheduledSoundEffects.delete(timer);
    emitSound(id,x);
  },delay);
  scheduledSoundEffects.add(timer);
}

function playRecommissionSequence(){
  emitSound('recommission.mechanical_assembly');
  scheduleSoundEffect('recommission.power_up',undefined,850);
  scheduleSoundEffect('recommission.restoration_complete',undefined,1950);
}

function suspendBattleLoops(immediately=false){
  for(const key of battleSoundLoops)soundEffects.release(key,immediately);
  battleSoundLoops.clear();
}

function resetBattleSounds(){
  suspendBattleLoops(true);
  audibleJumps.clear();
  audibleAircraft=null;
  lastBattleSoundTick=-Infinity;
  for(const timer of scheduledSoundEffects)clearTimeout(timer);
  scheduledSoundEffects.clear();
  soundEffects.clear();
  if(typeof setOrbitalAudioDuck==='function')setOrbitalAudioDuck(false);
}

function tickBattleSounds(now){
  if(!inMatch||paused||over||battleAssetsPending){
    suspendBattleLoops(over||!inMatch);
    if(over||!inMatch)audibleJumps.clear();
    return;
  }
  if(now-lastBattleSoundTick<45)return;
  lastBattleSoundTick=now;
  const playing=new Set();
  const follow=(key,id,x,gain)=>{
    playing.add(key);
    soundEffects.follow(key,id,x,gain);
  };

  for(const unit of units){
    const motion=[stalkerMotion,jackalMotion,vanguardJumpMotion].find(item=>item?.unit===unit);
    const altitude=unit.stalkerAltitude||unit.jackalAltitude||unit.vanguardJump?.altitude;
    const flying=unit.hp>0&&(typeof jetMultiplier!=='function'||jetMultiplier(unit)>0)&&
      (altitude>0||unit.vanguardJump?.airborne||motion?.phase==='jump'||motion?.phase==='relocate');
    if(flying){
      if(!audibleJumps.has(unit))emitSound('jump.ignition',unit.x);
      audibleJumps.add(unit);
      follow(unit,'jump.directional_thrust',unit.x,jumpThrustGain[motion?.phase??'hover']);
    }else if(audibleJumps.delete(unit)){
      if(unit.hp>0&&unit.jetDamage!==2&&(!altitude||altitude<=0))emitSound('jump.landing',unit.x);
      else soundEffects.release(unit,true);
    }
  }

  const vehicles=units.filter(unit=>{
    const arrival=groundArrivals.get(unit);
    return unit.hp>0&&arrival&&groundArrival<arrival.travel;
  }).slice(0,2);
  for(const unit of vehicles)
    follow(unit,'vehicles.vehicle_movement',groundVehicleRenderPose(unit,groundVehicle(unit)).x);

  const aircraft=aircraftSupport?.active;
  if(aircraft?.hp>0&&!aircraft.objectiveEscaped){
    const helicopter=aircraft.aircraftId==='viper';
    if(!helicopter&&aircraft!==audibleAircraft)emitSound('aircraft.flyover',aircraft.x);
    follow(aircraft,helicopter?'aircraft.helicopter_rotors':'aircraft.jet_engines',aircraft.x);
    audibleAircraft=aircraft;
  }else audibleAircraft=null;

  let missileLeads=0;
  for(const shot of shots){
    if(shot.launchDelay>0||!shot.age)continue;
    const visual=shotVisuals.get(shot);
    if(!visual||visual.member>0)continue;
    if(visual.profile?.style==='rocket'&&missileLeads<2){
      follow(shot,'projectiles.missile_flight',shot.x);
      missileLeads++;
    }else if(['siege','shell'].includes(visual.profile?.style)&&shot.age>20&&shot.vy>4&&
        !heardBallisticShots.has(shot)){
      heardBallisticShots.add(shot);
      emitSound(units[turn]?.ai?'projectiles.incoming_artillery':'projectiles.shell_whistle',
        shot.x,{cooldown:300});
    }
  }
  for(const key of battleSoundLoops){
    if(!playing.has(key))soundEffects.release(key,key?.hp<=0);
  }
  battleSoundLoops.clear();
  for(const key of playing)battleSoundLoops.add(key);
}

function warmBattleSounds(){
  const equipped=units[0]?Object.values(arsenal(units[0])).flatMap(row=>{
    const profile=weaponProfiles[row[0]];
    return profile?[weaponSoundCue(profile,'fire'),weaponSoundCue(profile,'impact')]:[];
  }):[];
  const common=['interface.deployment_confirmation','tactical.atmospheric_wind_warning',
    'damage.metal_impact','destruction.mech_collapse','shields.impact'];
  if(units.some(unit=>unit.vehicleId))common.push('vehicles.vehicle_movement');
  if(units.some(unit=>unit.enemyUnitId==='stalker'||unit.enemyUnitId==='jackal')||units[0]?.t===0)
    common.push('jump.ignition','jump.directional_thrust','jump.landing');
  soundEffects.warm([...common,...equipped]);
}

function initSoundEffectsControls(){
  for(const [id,sliderId,labelId] of [
    ['master','masterAudioVolume','masterAudioPercent'],
    ['effects','soundEffectsVolume','soundEffectsPercent']
  ]){
    const slider=document.getElementById(sliderId), label=document.getElementById(labelId);
    if(!slider||!label)continue;
    const update=()=>{label.textContent=soundEffects.value(id)+'%';};
    slider.value=soundEffects.value(id);
    update();
    slider.addEventListener('input',()=>{soundEffects.volume(id,Number(slider.value));update();});
  }
}
