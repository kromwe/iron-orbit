'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/audio/kristin/manifest.json')));
const nodes=new Map(), sources=[], duck=[], preferences=new Map(), requests=[];
const unit={};
const context=vm.createContext({
  console, assert, setImmediate, units:[unit], battleProfile:"standard", effects:[],
  resetFortressVisuals(){}, playWeaponSound(){}, queueTacticalInfo(){},
  clamp:(n,min,max)=>Math.min(max,Math.max(min,n)), gameBuild:{version:'2.20.10'},
  document:{hidden:false,addEventListener(){},getElementById(id){
    if(!nodes.has(id))nodes.set(id,{addEventListener(type,fn){this[type]=fn;}});
    return nodes.get(id);
  }},
  localStorage:{getItem:key=>preferences.get(key)??null,setItem:(key,value)=>preferences.set(key,value)},
  paused:false,setCombatMusicDuck:value=>duck.push(value),
  fetch:async url=>{
    requests.push(url);
    return {ok:true,json:async()=>manifest,arrayBuffer:async()=>({file:url.split('/').at(-1).split('?')[0]})};
  },
  audio:{state:'running',currentTime:0,createGain:()=>({gain:{},connect(){}}),
    decodeAudioData:async({file})=>{
      const frames=manifest.banks[file.slice(0,-5)].frames;
      const samples=new Float32Array(frames).fill(.1);
      return {numberOfChannels:1,sampleRate:22050,length:frames,getChannelData:()=>samples};
    },
    createBuffer:(channels,length,rate)=>({duration:length/rate,getChannelData:()=>new Float32Array(length)}),
    createBufferSource(){const source={connect(){},disconnect(){},stop(){this.stopped=true;},
      start(_,offset){this.offset=offset;}};sources.push(source);return source;}
  }
});
const run=source=>vm.runInContext(source,context);
for(const file of ['voice-clips','combat-computer','missions'])
  run(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'));

const settle=async()=>{
  for(let step=0;step<3;step++){
    await new Promise(resolve=>setImmediate(resolve));
    run('combatComputer.tick()');
  }
};

(async()=>{
  const eviction=await run(`(async()=>{
    const loaded=[];
    let concurrent=0,peak=0;
    const library=kristinBanks(async name=>{
      loaded.push(name);peak=Math.max(peak,++concurrent);
      await new Promise(resolve=>setImmediate(resolve));concurrent--;
      return {arrayBuffer:async()=>name};
    },async name=>({sampleRate:22050,numberOfChannels:1,length:8,name}),64,2);
    const meta=key=>({file:key,frames:8});
    const first=library.load('first',meta('first'),22050);
    const same=library.load('first',meta('first'),22050);
    assert.equal(first,same);
    const retained=await first;
    await Promise.all(Array.from({length:12},(_,i)=>library.load(String(i),meta(String(i)),22050)));
    return JSON.stringify({usage:library.usage(),loaded,peak,retained:retained.name,evicted:!library.get('first')});
  })()`);
  const observed=JSON.parse(eviction);
  assert.equal(observed.peak,3);
  assert.equal(observed.usage.bytes,64);
  assert.equal(observed.usage.banks,2);
  assert.equal(observed.loaded.length,13);
  assert.ok(observed.evicted&&observed.retained==='first');
  assert.equal(run('combatVoiceNumber(26.05)'),'twenty six point zero five');
  assert.equal(run('combatVoiceNumber(105)'),'one hundred five');
  for(const [count,singular,plural] of [[1,'hostile unit detected','hostile units detected'],
    [1,'round recovered','rounds recovered'],
    [2,'system restored','systems restored']]){
    const line=run('combatVoiceQuantity('+[count,singular,plural].map(JSON.stringify).join(',')+')');
    assert.equal(line,(count===1?'one '+singular:'two '+plural)+'.');
  }
  assert.equal(run("combatVoiceSequence('Wind twenty six kilometers per hour, moving left.').length"),1);
  const report = (factions,includeCount=true)=>run(
    'combatVoiceHostileReport('+JSON.stringify(factions.map(factionId=>({factionId})))+','+includeCount+')');
  assert.equal(report(['iron-marauders']),'one hostile unit detected. Iron Marauders.');
  assert.equal(report(['crimson-dominion','crimson-dominion']),'two hostile units detected. Crimson Dominion.');
  assert.equal(report(['obsidian-syndicate','crimson-dominion','obsidian-syndicate','crimson-dominion']),
    'four hostile units detected. Crimson Dominion and Obsidian Syndicate.');
  assert.equal(report(['helix-coalition'],false),'Helix Coalition.');
  assert.equal(report(Array(8).fill('iron-marauders')),'eight hostile units detected. Iron Marauders.');
  context.index=manifest;
  const keys=(line,world)=>JSON.parse(run('JSON.stringify(kristinSequence(index,'+
    JSON.stringify(line)+','+JSON.stringify(world??null)+').map(part=>part.key))'));
  for(const [id,{name,key}] of Object.entries(manifest.destinations))
    assert.deepEqual(keys('Computer online.',{id,name}),['computer online',key]);
  assert.deepEqual(keys('Computer online.',{id:'breadbasket/meridian/veridian',name:'Other'}),['computer online']);
  assert.deepEqual(keys('Obsidian Syndicate and Crimson Dominion.'),['obsidian syndicate and','crimson dominion']);
  const paths=run(`[
    'Computer online. Planet Khepri nine. Gravity zero point eight two gee. Atmosphere detected. Wind calm. Three hostile units detected.',
    'Planet Selene seven. Vacuum detected. Zero hostile units detected.',
    'Refit complete. One hundred five armor restored. Twelve ammunition rounds recovered. Electronics restored.',
    'Critical armor. Twenty five percent. Targeting offline. Emergency refit beacon recovered. Capacity upgrade recovered.',
    'Mission victory. Mission defeat. Orbital strike ready. Orbital strike complete. No useful salvage recovered.'
  ].flatMap(text=>combatVoiceSequence(text))`);
  for(const {key} of paths)assert.ok(manifest.clips[key]??manifest.fragments?.[key],key);
  for(const key of run('combatVoicePhrases().map(combatVoiceKey)'))assert.ok(manifest.clips[key]??manifest.fragments?.[key],key);

  run("combatComputer.announce('discard','Mission victory.'); combatComputer.tick(); combatComputer.clear();");
  await new Promise(resolve=>setImmediate(resolve));
  run('combatComputer.tick();');
  await settle();
  assert.equal(sources.length,0,'clearing during load never plays the stale announcement');
  run(`combatComputer.wind({speed:26,arrow:'←'}); combatComputer.wind({speed:26,arrow:'←'});
  combatComputer.announce('orbital-0','Orbital strike ready.',3); combatComputer.tick(); combatComputer.tick();`);
  await settle();
  assert.equal(requests.filter(url=>url.includes('manifest.json')).length,1,'One shared voice index');
  assert.equal(requests.filter(url=>url.endsWith('core-01.flac?v=2.20.10')).length,1,'The prioritized bank is fetched once');
  assert.ok(requests.length<8,'A brief announcement never loads unrelated banks');
  assert.equal(sources.length,1);
  const rewardPlan=run(`kristinSequence(${JSON.stringify(manifest)},
    'One round recovered. Twenty three armor recovered. Two systems recovered.',null,true)`);
  assert.equal(rewardPlan.find(clip=>clip.key==='round recovered').gap,.23);
  assert.ok(rewardPlan.filter(clip=>['one','twenty','three'].includes(clip.key)).every(clip=>clip.gap>=.085));
  const duration=manifest.clips['orbital strike ready'][1]/22050;
  assert.equal(sources[0].buffer.duration,duration,'priority recording starts first');
  assert.equal(duck.at(-1),true);
  run('audio.currentTime=.25; paused=true; combatComputer.tick();');
  await settle();
  assert.equal(sources[0].stopped,true);
  assert.equal(duck.at(-1),false);
  run('paused=false; combatComputer.tick();');
  await settle();
  assert.equal(sources[1].offset,.25);
  sources[1].onended();
  run('audio.currentTime=1; combatComputer.tick();');
  await settle();
  assert.equal(sources.length,3);
  sources[2].onended();
  run('audio.currentTime=2; combatComputer.tick();');
  await settle();
  assert.equal(sources.length,3,'unchanged wind is only announced once');
  context.unit=unit;
  run("combatComputer.orbitalSpent(unit); combatComputer.announce('orbital-0','Orbital strike ready.',3);combatComputer.tick();");
  await settle();
  assert.equal(sources.length,4,'orbital readiness can be announced again after spending');

  run(`combatComputer.clear(); audio.currentTime=3;
    combatComputer.shield('Shield strength at seventy-five percent.');
    combatComputer.shield('Shield strength at fifty percent.');
    combatComputer.shield('Shield offline.',true);
    combatComputer.tick();`);
  await settle();
  assert.equal(sources.at(-1).buffer.duration,manifest.clips['shield offline'][1]/22050);
  run(`combatComputer.clear(); audio.currentTime+=1;
    combatComputer.shield('Shield strength at seventy-five percent.',false,1);
    combatComputer.shield('Shield strength at seventy-five percent.',false,2);
    combatComputer.shield('Shield offline.',true,6);
    combatComputer.tick();`);
  await settle();
  const stagedRecording=manifest.clips['shield strength at seventy five percent'][1]/22050;
  for(const expected of [stagedRecording,stagedRecording,manifest.clips['shield offline'][1]/22050]){
    assert.equal(sources.at(-1).buffer.duration,expected);
    sources.at(-1).onended();
    run('audio.currentTime+=2;combatComputer.tick();');
    await settle();
  }
  for(const [id,line] of [['armour','Twenty percent armor restored.'],['systems','Targeting system repaired.'],['systems','Weapon power restored.'],['systems','Communications system repaired.'],['orbital','Orbital power restored.']]){
    run('combatComputer.clear(); audio.currentTime+=1; combatComputer.equipment('+JSON.stringify(id)+','+JSON.stringify(line)+'); combatComputer.tick();');
    await settle();
    const parts=run('combatVoiceSequence('+JSON.stringify(line)+')');
    const expected=parts.reduce((sum,p,i)=>sum+manifest.clips[p.key][1]+(i===parts.length-1?0:Math.round(p.gap*22050)),0)/22050;
    assert.equal(sources.at(-1).buffer.duration,expected,line);
    assert.equal(duck.at(-1),true,line);
  }
  const protectedRecording=manifest.clips['command center protected neutralize enemy defenses first'][1]/22050;
  run(`combatComputer.clear(); audio.currentTime+=1; resetMission('fortress');
    const command=fortressStructures().find(part=>part.id==='command');
    const protectedHit=()=>{
      const health=fortressHP('command');
      damageFortress(units[0],command.x,360,part=>({amount:part===command?40:0,direct:part===command}));
      return fortressHP('command')===health;
    };`);
  const beforeProtection=sources.length;
  assert.equal(run('protectedHit()'),true);
  run('settleFortressAttack(); combatComputer.tick();');
  await settle();
  assert.equal(sources.length,beforeProtection+1,'the first resolved protected hit starts one recording');
  assert.equal(sources.at(-1).buffer.duration,protectedRecording,'play the complete original recording');
  sources.at(-1).onended();
  assert.equal(run('protectedHit()'),true);
  run('settleFortressAttack(); audio.currentTime+=1; combatComputer.tick();');
  await settle();
  assert.equal(sources.length,beforeProtection+1,'subsequent blocked hits stay silent');
  run(`for(const part of fortressStructures())if(part.id!=='command')missionState.health[part.id]=0;
    settleFortressAttack(); combatComputer.tick();`);
    await settle();
  assert.equal(sources.at(-1).buffer.duration,manifest.clips['enemy command center vulnerable'][1]/22050);
  const beforeThreshold=sources.length;
  run(`combatComputer.clear(); audio.currentTime+=1; resetMission('fortress'); protectedHit();
    for(const part of fortressStructures())if(part.id!=='command')missionState.health[part.id]=0;
    settleFortressAttack(); combatComputer.tick();`);
  assert.equal(sources.length,beforeThreshold+1);
  assert.equal(sources.at(-1).buffer.duration,manifest.clips['enemy command center vulnerable'][1]/22050);
  sources.at(-1).onended();
  run('audio.currentTime+=1; combatComputer.tick();');
  await settle();
  assert.equal(sources.length,beforeThreshold+1,'threshold attack never queues the protected recording');
  assert.ok(!requests.some(url=>url.includes('announcements.wav')),'No legacy atlas transfer');
  assert.ok(run('combatComputer.voiceCacheUsage().bytes')<=8*1024*1024);

  for(const fortress of [false,true]){
    run("combatComputer.clear(); audio.currentTime+=1; combatComputer.announce('orbital-complete-0','Orbital strike complete.',3,true); combatComputer.battleEnd(true,"+fortress+"); combatComputer.tick();");
    await settle();
    const completion=sources.at(-1);
    assert.equal(completion.buffer.duration,manifest.clips['orbital strike complete'][1]/22050);
    const count=sources.length;
    run('combatComputer.tick();');
    await settle();
    assert.equal(sources.length,count,'result must wait for completion');
    completion.onended();
    run('audio.currentTime+=1; combatComputer.tick();');
    await settle();
    assert.equal(sources.at(-1).buffer.duration,manifest.clips[fortress?'enemy fortress neutralized':'mission victory'][1]/22050);
  }
  const slider=nodes.get('combatVoiceVolume'), toggle=nodes.get('combatVoiceEnabled');
  run("combatComputer.clear(); audio.currentTime=50;");
  for(const stage of ['lost','select','inbound','online'])run("combatComputer.reserve('"+stage+"',1);");
  const firstReserveClip=sources.length;
  for(const [index,key] of ['unit lost','select a reserve','drop pod inbound','systems online'].entries()){
    run('combatComputer.tick(); combatComputer.tick();');
    await settle();
    assert.equal(sources.length,firstReserveClip+index+1,'reserve recordings must not overlap');
    assert.equal(sources.at(-1).buffer.duration,manifest.clips[key][1]/22050);
    sources.at(-1).onended();
    run('audio.currentTime+=10;');
  }
  run("combatComputer.reserve('exhausted',6);combatComputer.tick();");
  await settle();
  assert.equal(sources.at(-1).buffer.duration,manifest.clips['no reserves remaining mission lost'][1]/22050);

  run(`combatComputer.clear(); audio.currentTime+=1;
    combatComputer.announce('strategy:briefing',sectorVoiceBriefings.agricultural[0],2);
    combatComputer.battleEnd(true,false); combatComputer.tick();`);
  await settle();
  assert.equal(sources.at(-1).buffer.duration,manifest.clips['mission victory'][1]/22050);
  // New strategic speech waits behind an already scheduled tactical result.
  run(`combatComputer.announce('strategy:briefing',sectorVoiceBriefings.agricultural[0],2,false,true);
    combatComputer.tick();`);
  await settle();
  const beforeBriefing=sources.length;
  sources.at(-1).onended();
  run('audio.currentTime+=1; combatComputer.tick();');
  await settle();
  assert.equal(sources.length,beforeBriefing+1);
  const briefingKey=run('combatVoiceKey(sectorVoiceBriefings.agricultural[0])');
  assert.equal(sources.at(-1).buffer.duration,manifest.clips[briefingKey][1]/22050);
  run("combatComputer.discard('strategy:'); combatComputer.tick();");
  await settle();
  assert.ok(sources.at(-1).stopped);
  run(`combatComputer.announce('strategy:briefing',sectorVoiceBriefings.agricultural[0],2);combatComputer.tick();`);
  await settle();
  assert.equal(sources.length,beforeBriefing+1,'a redraw does not restart the cancelled recording');
  run(`combatComputer.announce('strategy:briefing',sectorVoiceBriefings.agricultural[0],2,false,true);combatComputer.tick();`);
  await settle();
  assert.equal(sources.length,beforeBriefing+2,'explicit replay may repeat a recording');

  assert.equal(slider.value,50);
  slider.value='42';slider.input();
  assert.deepEqual(JSON.parse(preferences.get('ironOrbitCombatVoice')),{enabled:true,volume:42});
  toggle.checked=false;toggle.change();
  assert.ok(sources.at(-1).stopped);
  assert.equal(duck.at(-1),false);
  console.log('Kristin phrase coverage, asynchronous cancellation, priority, deduplication, pause offsets and voice settings passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
