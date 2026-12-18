'use strict';

const kristinVoiceRoot='./assets/audio/kristin/';

function combatVoiceQuantity(count,singular,plural) {
  return combatVoiceNumber(count)+' '+(count===1?singular:plural)+'.';
}

function combatVoiceHostileReport(hostiles,includeCount){
  const factions=new Set(hostiles.map(unit=>unit.factionId));
  const names=Object.entries(combatVoiceFactionNames).filter(([id])=>factions.has(id)).map(([,name])=>name);
  const count=includeCount?combatVoiceQuantity(hostiles.length,'hostile unit detected','hostile units detected'):'';
  return [count,names.length?names.join(' and ')+'.':''].filter(Boolean).join(' ');
}

// Keep the approved mono PCM atlas in its compact source representation.
function kristinPCM(bytes,sampleRate) {
  const data=new DataView(bytes);
  if(data.byteLength<44||data.getUint32(0)!==0x52494646||data.getUint32(8)!==0x57415645)return null;
  let format=false;
  for(let offset=12;offset+8<=data.byteLength;){
    const type=data.getUint32(offset),size=data.getUint32(offset+4,true),start=offset+8;
    if(start+size>data.byteLength)return null;
    if(type===0x666d7420&&size>=16){
      format=data.getUint16(start,true)===1&&data.getUint16(start+2,true)===1&&
        data.getUint32(start+4,true)===sampleRate&&data.getUint16(start+14,true)===16;
    }else if(type===0x64617461&&format&&size%2===0){
      return {data:new DataView(bytes,start,size),sampleRate};
    }
    offset=start+size+size%2;
  }
  return null;
}

const combatComputer=(()=>{
  const preferenceKey='ironOrbitCombatVoice';
  const settings={enabled:true,volume:40};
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
  let completedKey, current=null, source=null, gain=null, offset=0, started=0, readyAt=0;
  let library=null, loading=null, retryAt=0;

  function loadLibrary() {
    if(loading||audio.currentTime<retryAt)return;
    const context=audio;
    const asset=name=>fetch(kristinVoiceRoot+name+'?v='+gameBuild.version).then(response=>{
      if(!response.ok)throw Error('Unable to load Kristin '+name);
      return response;
    });
    loading=Promise.all([
      asset('manifest.json').then(response=>response.json()),
      asset('announcements.wav').then(response=>response.arrayBuffer())
    ]).then(async ([manifest,bytes])=>{
      const pcm=kristinPCM(bytes,manifest.sampleRate);
      library=pcm?{manifest,pcm}:{manifest,buffer:await context.decodeAudioData(bytes)};
    })
      .catch(error=>{retryAt=context.currentTime+5;console.warn(error.message);})
      .finally(()=>{loading=null;});
  }

  function recordedAnnouncement(text) {
    const {manifest,buffer,pcm:packed}=library;
    const samples=buffer?.getChannelData(0), rate=packed?.sampleRate??buffer.sampleRate;
    const pending=new Set(pendingKristinPhrases.map(combatVoiceKey));
    const key=combatVoiceKey(text);
    // Some announcements are recorded as a single clip across sentence boundaries.
    const sentences=manifest.clips[key]||pending.has(key)?[text]:text.match(/[^.!?]+[.!?]?/g);
    const sequence=manifest.clips[key]?[{key,gap:0}]:sentences?.flatMap(sentence=>{
      const parts=combatVoiceSequence(sentence);
      // Missing production fragments must never interrupt a recorded sentence or use a substitute voice.
      if(!parts.some(({key})=>pending.has(key)&&!manifest.clips[key]))return parts;
      // Keep grammatical recordings already in the atlas while the new clips are in production.
      if(/ rounds recovered\.$/i.test(sentence))return combatVoiceSequence(sentence.replace(/ rounds recovered\.$/i,' ammunition rounds recovered.'));
      if(/ systems? recovered\.$/i.test(sentence))return combatVoiceSequence('Electronics recovered.');
      if(/ systems? restored\.$/i.test(sentence))return combatVoiceSequence('Electronics restored.');
      return [];
    }) ?? [];
    if(!sequence.length)return null;
    const clips=sequence.map(({key,gap})=>{
      const range=manifest.clips[key]??manifest.fragments?.[key];
      if(!range)throw Error('Missing Kristin recording: '+key);
      const [start,count]=range;
      return {from:Math.round(start*rate/manifest.sampleRate),
        to:Math.round((start+count)*rate/manifest.sampleRate),gap:Math.round(gap*rate)};
    });
    const length=clips.reduce((sum,clip,i)=>sum+clip.to-clip.from+(i===clips.length-1?0:clip.gap),0);
    const result=audio.createBuffer(1,length,rate);
    const pcm=result.getChannelData(0);
    let offset=0;
    for(const {from,to,gap} of clips){
      if(packed){
        if(to*2>packed.data.byteLength)throw Error('Kristin clip range exceeds the atlas');
        for(let i=from;i<to;i++)pcm[offset+i-from]=packed.data.getInt16(i*2,true)/32768;
      }else pcm.set(samples.subarray(from,to),offset);
      offset+=to-from+gap;
    }
    return result;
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

  function announce(key,text,priority=1,replace=false,replay=false) {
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
    queue.push({key,text,priority});
    queue.sort((a,b)=>b.priority-a.priority);
  }

  function discard(prefix) {
    for(let i=queue.length-1;i>=0;i--)if(queue[i].key.startsWith(prefix))queue.splice(i,1);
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
      if(!queue.length)return;
      if(!library){loadLibrary();return;}
      const next=queue.shift();
      try {const buffer=recordedAnnouncement(next.text);if(!buffer)return;current={...next,buffer};}
      catch(error){console.warn(error.message);return;}
      offset=0;
    }
    if(offset>=current.buffer.duration){
      current=null;
      offset=0;
      return;
    }
    if(!gain){
      gain=audio.createGain();
      gain.connect(audio.destination);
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
    const confirmedName=typeof battlefieldPlanetName!=='function'||
      battlefieldPlanetName(biome).toUpperCase()===environment.sector.toUpperCase();
    const designation=confirmedName?'Planet '+sector+'. ':'';
    announce('deployment',('Computer online. '+designation+'Gravity '+number(environment.gravity)+' gee. '+
      (hasAtmosphericWind(biome)?'Atmosphere detected. ':'')+windText(battleWindConditions())+' '+hostileReport).trim());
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
    if(reward.armour)details.push(number(reward.armour)+' armor recovered.');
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
    announcementState:key=>{
      if(source&&current?.key===key)return 'playing';
      if(current?.key===key||queue.some(item=>item.key===key))return 'queued';
      return completedKey===key?'complete':'unavailable';
    },
    announce,discard,shield,tactical,clear,tick,deploy,hit,failures,battleEnd,cargo,
    orbitalSpent:unit=>{
      const index=units.indexOf(unit);
      seen.delete('orbital-'+index);
      seen.delete('orbital-complete-'+index);
      const stale=queue.findIndex(item=>item.key==='orbital-'+index);
      if(stale>=0)queue.splice(stale,1);
    },
    wind:reading=>announce('wind',windText(reading),1,true)};
})();
