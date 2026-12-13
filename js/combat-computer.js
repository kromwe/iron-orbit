'use strict';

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
  let current=null, source=null, gain=null, offset=0, started=0, readyAt=0;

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

  function announce(key,text,priority=1,replace=false) {
    if(!settings.enabled||!settings.volume||seen.get(key)===text)return;
    seen.set(key,text);
    const existing=queue.findIndex(item=>item.key===key);
    if(replace&&existing>=0)queue.splice(existing,1);
    if(queue.length>=8){
      const lowest=queue.reduce((index,item,i)=>item.priority<queue[index].priority?i:index,0);
      if(queue[lowest].priority>priority)return;
      queue.splice(lowest,1);
    }
    queue.push({key,text,priority});
    queue.sort((a,b)=>b.priority-a.priority);
  }

  function tick() {
    if(paused||document.hidden||audio?.state!=='running'){
      if(source)stopSource(true);
      return;
    }
    if(source||audio.currentTime<readyAt)return;
    if(!current){
      if(!queue.length)return;
      current=queue.shift();
      const samples=synthesizeCombatVoice(current.text,current.priority>=4);
      const buffer=audio.createBuffer(1,samples.length,combatVoiceRate);
      buffer.getChannelData(0).set(samples);
      current.buffer=buffer;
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
    const hostiles=missionState?.type==='fortress'
      ? fortressStructures().filter(part=>part.attack&&fortressHP(part.id)>0).length
      : units.slice(1).filter(unit=>unit.hp>0).length;
    announce('deployment','Onboard computer online. Planet '+sector+'. Gravity '+number(environment.gravity)+' gee. '+
      (hasAtmosphericWind(biome)?'Atmosphere detected. ':'')+windText(battleWindConditions())+' '+number(hostiles)+' hostile units detected.');
  }

  function hit(unit,previous) {
    if(unit.ai||unit.hp<=0||unit.hp/unit.max>.25||previous/unit.max<=.25)return;
    announce('armor-'+units.indexOf(unit),'Critical armor. '+number(Math.round(unit.hp/unit.max*100))+' percent.',4);
  }

  function failures(unit,names) {
    if(unit.ai)return;
    const spoken=names.map(name=>/target/i.test(name)?'Targeting':/power/i.test(name)?'Power':
      /comm/i.test(name)?'Communications':'Weapon mount');
    announce('failure-'+units.indexOf(unit),[...new Set(spoken)].map(name=>name+' offline.').join(' '),4);
  }

  function battleEnd(won) {
    // Drop outdated conditions while leaving valid recovery updates available.
    for(let i=queue.length-1;i>=0;i--)if(queue[i].priority<3)queue.splice(i,1);
    announce('result',won?'Mission victory.':'Mission defeat.',5);
  }

  function cargo(unit,reward) {
    if(unit.ai)return;
    const details=[];
    if(reward.ammo)details.push(number(reward.ammo)+' ammunition rounds recovered.');
    if(reward.armour)details.push(number(reward.armour)+' armor recovered.');
    if(reward.systems)details.push('Electronics recovered.');
    if(reward.beacon)details.push('Emergency refit beacon recovered.');
    if(reward.upgrade)details.push('Capacity upgrade recovered.');
    announce('salvage-'+units.indexOf(unit),details.join(' ')||'No useful salvage recovered.',2);
    // Two distinct expeditions can deliver the same cargo.
    seen.delete('salvage-'+units.indexOf(unit));
  }

  return {announce,clear,tick,deploy,hit,failures,battleEnd,cargo,
    wind:reading=>announce('wind',windText(reading),1,true)};
})();
