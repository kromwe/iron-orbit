'use strict';

const kristinVoiceRoot='./assets/audio/kristin/';

function combatVoiceQuantity(count,singular,plural) {
  return combatVoiceNumber(count)+' '+(count===1?singular:plural)+'.';
}

function combatVoiceHostileReport(hostiles,includeCount){
  const factions=new Set(hostiles.map(unit=>unit.factionId));
  const registry=typeof phase3Forces==='undefined'?Object.entries(combatVoiceFactionNames).map(([id,name])=>({id,name})):phase3Forces.factions;
  const names=registry.filter(({id})=>factions.has(id)).map(({name})=>name);
  const count=includeCount?combatVoiceQuantity(hostiles.length,'hostile unit detected','hostile units detected'):'';
  return [count,names.length?names.join(' and ')+'.':''].filter(Boolean).join(' ');
}

// A decoded bank and an announcement buffer have independent lifetimes.
// Evicting a bank never changes an announcement already prepared or playing.
function kristinBanks(asset, decode, maxBytes=8*1024*1024, maxEntries=8) {
  const cache=new Map(),pending=new Map(),waiting=[];
  let bytes=0,active=0;
  function evict(){
    for(const [key,buffer] of cache){
      if(bytes<=maxBytes&&cache.size<=maxEntries)break;
      cache.delete(key);
      bytes-=buffer.length*4;
    }
  }
  function get(key){
    const buffer=cache.get(key);
    if(buffer){
      cache.delete(key);
      cache.set(key,buffer);
    }
    return buffer;
  }
  function pump(){
    while(active<3&&waiting.length){
      waiting.sort((a,b)=>a.priority-b.priority);
      const job=waiting.shift();
      active++;
      asset(job.metadata.file).then(response=>response.arrayBuffer()).then(data=>decode(data,job.rate))
        .then(buffer=>{
          if(buffer.numberOfChannels!==1||buffer.sampleRate!==job.rate||buffer.length!==job.metadata.frames)
            throw Error('Invalid Kristin audio bank: '+job.key);
          cache.set(job.key,buffer);
          bytes+=buffer.length*4;
          evict();
          job.resolve(buffer);
        }).catch(job.reject).finally(()=>{
          active--;
          pending.delete(job.key);
          pump();
        });
    }
  }
  function load(key,metadata,rate,priority=0){
    const existing=get(key);
    if(existing)return Promise.resolve(existing);
    if(pending.has(key)){
      const job=pending.get(key);
      job.priority=Math.min(job.priority,priority);
      return job.promise;
    }
    if(priority>0&&pending.size>=6)return Promise.resolve();
    const job={key,metadata,rate,priority};
    job.promise=new Promise((resolve,reject)=>{job.resolve=resolve;job.reject=reject;});
    pending.set(key,job);
    waiting.push(job);
    pump();
    return job.promise;
  }
  return {load,get,usage:()=>({bytes,banks:cache.size,pending:pending.size})};
}

function kristinSequence(manifest,text,destination,separateRewards=false){
  const contains=key=>Object.hasOwn(manifest.clips,key)||Object.hasOwn(manifest.fragments??{},key);
  const key=combatVoiceKey(text);
  const sequence=contains(key)?[{key,gap:0}]:(text.match(/[^.!?]+[.!?]?/g)??[]).flatMap(sentence=>{
    const clips=combatVoiceSequence(sentence,contains);
    if(!separateRewards)return clips;
    // Numbers and reward suffixes are separate recordings. Leave a word
    // boundary between them and a full pause before the next reward.
    return clips.map((clip,index)=>({...clip,gap:index===clips.length-1?.23:Math.max(.085,clip.gap)}));
  });
  const name=destination&&manifest.destinations[destination.id];
  if(name&&name.name===destination.name&&contains(name.key)){
    if(sequence[0])sequence[0].gap=Math.max(sequence[0].gap,.13);
    sequence.splice(1,0,{key:name.key,gap:.13});
  }
  return sequence;
}

const combatComputer=(()=>{
  const preferenceKey='ironOrbitCombatVoice';
  const settings={enabled:true,volume:50};
  let volumeCustomized=false;
  try {
    const saved=JSON.parse(localStorage.getItem(preferenceKey));
    if(typeof saved?.enabled==='boolean')settings.enabled=saved.enabled;
    if(Number.isInteger(saved?.volume)&&saved.volume>=0&&saved.volume<=100){settings.volume=saved.volume;volumeCustomized=true;}
  } catch {}
  const queue=[], seen=new Map();
  const enabled=document.getElementById('combatVoiceEnabled');
  const volume=document.getElementById('combatVoiceVolume');
  const percent=document.getElementById('combatVoicePercent');
  let manifestRetryAt=0, completedKey, current=null, source=null, gain=null, offset=0, started=0, readyAt=0;
  let manifest, indexRequest, decoder;
  const asset=name=>fetch(kristinVoiceRoot+name+'?v='+gameBuild.version).then(response=>{
    if(!response.ok)throw Error('Unable to load Kristin '+name);
    return response;
  });
  const banks=kristinBanks(asset,(data,rate)=>{
    const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
    // Decode at the recording rate so source sample offsets stay exact even
    // when the output device runs at 44.1 or 48 kHz.
    decoder??=Offline?new Offline(1,1,rate):audio;
    return decoder.decodeAudioData(data);
  });

  function loadManifest(){
    return manifest?Promise.resolve(manifest):indexRequest??=(asset('manifest.json')
      .then(response=>response.json()).then(data=>{
        if(data.schema!==2)throw Error('Invalid Kristin voice index');
        return manifest=data;
      }).finally(()=>{indexRequest=null;}));
  }

  function recordingPlan(item){
    const clips=kristinSequence(manifest,item.text,item.destination,item.key.startsWith('salvage-')).map(({key,gap})=>{
      const range=manifest.clips[key]??manifest.fragments[key];
      if(!range)throw Error('Missing Kristin recording: '+key);
      return {start:range[0],length:range[1],bank:range[2],gap:Math.round(gap*manifest.sampleRate)};
    });
    return {clips,required:[...new Set(clips.map(clip=>clip.bank))]};
  }

  function assemble(plan,buffers){
    const {clips,required}=plan;
    if(!clips.length)return null;
    const frames=clips.reduce((sum,clip,i)=>sum+clip.length+(i===clips.length-1?0:clip.gap),0);
    const result=audio.createBuffer(1,frames,manifest.sampleRate);
    const pcm=result.getChannelData(0);
    let cursor=0;
    for(const {start,length,bank,gap} of clips){
      const samples=buffers[required.indexOf(bank)].getChannelData(0);
      if(start+length>samples.length)throw Error('Kristin recording range exceeds its bank: '+bank);
      pcm.set(samples.subarray(start,start+length),cursor);
      cursor+=length+gap;
    }
    return result;
  }

  function prepare(item){
    const plan=recordingPlan(item);
    const cached=plan.required.map(key=>banks.get(key));
    if(cached.every(Boolean)){
      item.buffer=assemble(plan,cached);
      return;
    }
    item.loading=true;
    Promise.all(plan.required.map(key=>banks.load(key,manifest.banks[key],manifest.sampleRate)))
      .then(buffers=>{if(queue.includes(item))item.buffer=assemble(plan,buffers);})
      .catch(error=>{item.error=error;})
      .finally(()=>{item.loading=false;});
  }

  function prefetch(text,destination){
    if(!settings.enabled||!settings.volume||!text)return;
    loadManifest().then(()=>{
      const name=destination&&manifest.destinations[destination.id];
      const keys=[combatVoiceKey(text)];
      if(name?.name===destination?.name&&name){
        keys.push(name.key,'computer online');
      }
      const needed=new Set(keys.map(key=>manifest.clips[key]?.[2]).filter(Boolean));
      return Promise.all([...needed].map(key=>banks.load(key,manifest.banks[key],manifest.sampleRate,1)));
    }).catch(()=>{}); // The queued announcement tries again if prefetch failed.
  }

  function stopSource(preserve) {
    if(source){
      if(preserve)offset+=Math.max(0,audio.currentTime-started);
      source.onended=null;
      source.stop();
      source.disconnect();
      source=null;
    }
    setCombatMusicDuck(false);
  }

  function clear() {
    stopSource(false);
    current=null;
    offset=0;
    readyAt=0;
    queue.length=0;
    seen.clear();
    completedKey=undefined;
  }

  function refreshSettings() {
    enabled.checked=settings.enabled;
    volume.value=settings.volume;
    percent.textContent=settings.volume+'%';
    if(gain)gain.gain.value=settings.volume/100*.46;
  }
  function saveSettings() {
    refreshSettings();
    try {localStorage.setItem(preferenceKey,JSON.stringify(volumeCustomized?settings:{enabled:settings.enabled}));} catch {}
  }
  enabled.addEventListener('change',()=>{
    settings.enabled=enabled.checked;
    if(!settings.enabled)clear();
    saveSettings();
  });
  volume.addEventListener('input',()=>{
    volumeCustomized=true;
    settings.volume=Number(volume.value);
    saveSettings();
    if(!settings.volume)clear();
  });
  refreshSettings();

  function announce(key,text,priority=1,replace=false,replay=false,destination=null) {
    if(!settings.enabled||!settings.volume||(!replay&&seen.get(key)===text))return;
    // Completion must survive queue pressure and precede the mission result.
    if(key.startsWith('orbital-complete-'))priority=6;
    seen.set(key,text);
    const existing=queue.findIndex(item=>item.key===key);
    if(replace&&existing>=0)queue.splice(existing,1);
    if(queue.length>=8){
      const lowest=queue.reduce((index,item,i)=>!item.key.startsWith('reserve-')&&
        (index<0||item.priority<queue[index].priority)?i:index,-1);
      if(lowest>=0&&queue[lowest].priority<=priority)queue.splice(lowest,1);
      else if(!key.startsWith('reserve-'))return;
    }
    queue.push({key,text,priority,destination});
    queue.sort((a,b)=>b.priority-a.priority);
  }

  function discardQueued(prefix) {
    for(let i=queue.length-1;i>=0;i--)if(queue[i].key.startsWith(prefix))queue.splice(i,1);
  }

  function discard(prefix) {
    discardQueued(prefix);
    if(current?.key.startsWith(prefix)){
      stopSource(false);
      current=null;
      offset=0;
    }
  }

  function shield(text,offline=false,step) {
    if(Number.isInteger(step)){
      const key=offline?'player-shield-offline':'player-shield-status:'+step;
      seen.delete(key);
      announce(key,text,3);
      return;
    }
    const key=offline?'player-shield-offline':'player-shield-status';
    discard('player-shield-');
    seen.delete(key);
    announce(key,text,offline?5:3);
  }

  function tactical(event,text,priority=3) {
    announce('tactical:'+event,text,priority);
  }

  function tick() {
    if(paused||document.hidden||audio?.state!=='running'){
      if(source)stopSource(true);
      return;
    }
    if(source||audio.currentTime<readyAt)return;
    if(!current){
      const next=queue[0];
      if(!next)return;
      if(!manifest){
        if(!indexRequest&&audio.currentTime>=manifestRetryAt)loadManifest().catch(error=>{
          manifestRetryAt=audio.currentTime+5;
          console.warn(error.message);
        });
        return;
      }
      if(next.loading||audio.currentTime<(next.retryAt??0))return;
      if(next.error){
        if(!next.retryAt){
          next.retryAt=audio.currentTime+.35;
          next.error=null;
          return;
        }
        queue.shift();
        seen.delete(next.key);
        console.warn(next.error.message);
        return;
      }
      try{
        if(next.buffer===undefined)prepare(next);
        if(next.loading)return;
      }catch(error){
        queue.shift();
        console.warn(error.message);
        return;
      }
      queue.shift();
      if(!next.buffer)return;
      current=next;
      offset=0;
    }
    if(offset>=current.buffer.duration){
      current=null;
      offset=0;
      return;
    }
    if(!gain){
      gain=audio.createGain();
      gain.connect(typeof masterAudioOutput==='function'?masterAudioOutput(audio):audio.destination);
      refreshSettings();
    }
    const playing=audio.createBufferSource();
    source=playing;
    source.buffer=current.buffer;
    source.connect(gain);
    started=audio.currentTime;
    playing.onended=()=>{
      if(source!==playing)return;
      playing.disconnect();
      completedKey=current?.key;
      source=null;
      current=null;
      offset=0;
      readyAt=audio.currentTime+.16;
      setCombatMusicDuck(false);
    };
    setCombatMusicDuck(true);
    playing.start(0,offset);
  }
  document.addEventListener('visibilitychange',tick);

  const number=combatVoiceNumber;
  function windText(reading) {
    if(reading.vacuum)return 'Vacuum detected.';
    if(!reading.speed)return 'Wind calm.';
    return 'Wind '+number(reading.speed)+' kilometers per hour, moving '+(reading.arrow==='←'?'left':'right')+'.';
  }

  function deploy() {
    clear();
    const environment=environmentDefinitions[biome];
    const sector=environment.sector.toLowerCase().replace(' iv',' four').replace(' ix',' nine').replace('-7',' seven');
    const hostiles=units.slice(1).filter(unit=>unit.hp>0&&
      (typeof combatHostile!=='function'||combatHostile(units[0],unit)));
    const hostileReport=combatVoiceHostileReport(hostiles,!isEmergencyResupplyBattle());
    const groups=typeof battleFactionStatus==='function'?new Set(units.slice(1).filter(unit=>unit.hp>0).map(battleFactionStatus)):new Set();
    const allied=groups.has('friendly')?' Friendly forces detected.':'';
    const neutral=groups.has('neutral')?' Neutral forces detected.':'';
    const confirmedName=typeof battlefieldPlanetName!=='function'||
      battlefieldPlanetName(biome).toUpperCase()===environment.sector.toUpperCase();
    const destination=typeof activeSectorPlanet==='function'&&mode==='campaign'?activeSectorPlanet():null;
    const designation=!destination&&confirmedName?'Planet '+sector+'. ':'';
    announce('deployment',('Computer online. '+designation+'Gravity '+number(environment.gravity)+' gee. '+
      (hasAtmosphericWind(biome)?'Atmosphere detected. ':'')+windText(battleWindConditions())+' '+hostileReport+allied+neutral).trim(),
      1,false,false,destination);
  }

  function hit(unit,previous) {
    if(unit.ai||unit.hp<=0||unit.hp/unit.max>.25||previous/unit.max<=.25)return;
    announce('armor-'+units.indexOf(unit),'Critical armor. '+number(Math.round(unit.hp/unit.max*100))+' percent.',4);
  }

  function failures(unit,names) {
    if(unit.ai)return;
    const spoken=names.map(name=>/target/i.test(name)?'Targeting offline.':/power/i.test(name)?'Weapon power reduced.':
      /comm/i.test(name)?'Communications offline.':'Weapon mount offline.');
    announce('failure-'+units.indexOf(unit),[...new Set(spoken)].join(' '),4);
  }

  function battleEnd(won, fortress) {
    discardQueued('orbital-ready-');
    discard('player-shield-status');
    if(won&&fortress)discard('tactical:');
    // Drop outdated conditions while leaving valid recovery updates available.
    for(let i=queue.length-1;i>=0;i--)if(queue[i].priority<3)queue.splice(i,1);
    announce('result',won?(fortress?'Enemy fortress neutralized.':'Mission victory.'):'Mission defeat.',5);
  }

  function cargo(unit,reward) {
    if(unit.ai)return;
    const details=[];
    if(reward.ammo)details.push(combatVoiceQuantity(reward.ammo,'round recovered','rounds recovered'));
    const armour=Math.round(reward.armour||0);
    if(armour)details.push(number(armour)+' armor recovered.');
    if(reward.systems)details.push(combatVoiceQuantity(reward.systems,'system recovered','systems recovered'));
    if(reward.beacon)details.push('Emergency refit beacon recovered.');
    if(reward.upgrade)details.push('Capacity upgrade recovered.');
    if(reward.shield)details.push('Energy shield recovered.');
    const equipmentLines={armour:'Armor repair kit recovered.',
      systems:'Systems recovery kit recovered.',orbital:'Orbital power cell recovered.'};
    for(const id of reward.equipment??[])details.push(equipmentLines[id]);
    announce('salvage-'+units.indexOf(unit),details.join(' ')||'No useful salvage recovered.',2);
    // Two distinct expeditions can deliver the same cargo.
    seen.delete('salvage-'+units.indexOf(unit));
  }

  return {
    upgradeAvailable:()=>announce('capacity-choice','Weapon capacity upgrade available. Select weapon.',4),
    upgradeAwarded:()=>{
      discard('capacity-choice');
      announce('capacity-awarded','Weapon capacity increased.',4);
    },
    equipment:(id,line)=>{
      const key='equipment:'+id;
      seen.delete(key);
      announce(key,line,5);
    },
    reserve:(stage,loss)=>{
      if(stage==='exhausted'){
        discard('player-shield-status');
        for(let i=queue.length-1;i>=0;i--)if(queue[i].priority<3)queue.splice(i,1);
      }
      announce('reserve-'+loss+'-'+stage,reserveVoicePhrases[stage],5);
    },
    rearmPowerFailure:unit=>{
      const key='failure-'+units.indexOf(unit);
      if(seen.get(key)?.includes('Weapon power reduced.'))seen.delete(key);
    },
    announcementIdle:()=>!current&&!source&&!queue.length,
    announcementState:key=>{
      if(source&&current?.key===key)return 'playing';
      if(current?.key===key||queue.some(item=>item.key===key))return 'queued';
      return completedKey===key?'complete':'unavailable';
    },
    prefetch,voiceCacheUsage:banks.usage,announce,discard,discardQueued,shield,tactical,clear,tick,deploy,hit,failures,battleEnd,cargo,
    orbitalSpent:unit=>{
      const index=units.indexOf(unit);
      seen.delete('orbital-'+index);
      seen.delete('orbital-ready-'+index);
      discardQueued('orbital-ready-'+index);
      seen.delete('orbital-complete-'+index);
      const stale=queue.findIndex(item=>item.key==='orbital-'+index);
      if(stale>=0)queue.splice(stale,1);
    },
    wind:reading=>announce('wind',windText(reading),1,true)};
})();
