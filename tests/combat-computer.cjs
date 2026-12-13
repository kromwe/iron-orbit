'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const nodes=new Map(), spoken=[], sources=[], duck=[], preferences=new Map();
const context=vm.createContext({
  document:{hidden:false,addEventListener(){},getElementById(id){
    if(!nodes.has(id))nodes.set(id,{addEventListener(type,fn){this[type]=fn;}});
    return nodes.get(id);
  }},
  localStorage:{getItem:key=>preferences.get(key)??null,setItem:(key,value)=>preferences.set(key,value)},
  paused:false,setCombatMusicDuck:value=>duck.push(value),
  audio:{state:'running',currentTime:0,createGain:()=>({gain:{},connect(){}}),
    createBuffer:(channels,length,rate)=>({duration:length/rate,getChannelData:()=>new Float32Array(length)}),
    createBufferSource(){const source={connect(){},disconnect(){},stop(){this.stopped=true;},
      start(_,offset){this.offset=offset;}};sources.push(source);return source;}
  }
});
const run=source=>vm.runInContext(source,context);
for(const file of ['voice-synth','combat-computer'])
  run(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'));
assert.equal(run('combatVoiceNumber(26.05)'),'twenty six point zero five');
assert.equal(run('combatVoiceNumber(105)'),'one hundred five');
assert.ok(run("planCombatSpeech('Critical armor.',true).reduce((a,b)=>a+b.length,0)<planCombatSpeech('Critical armor.').reduce((a,b)=>a+b.length,0)"));
const pcm=run("synthesizeCombatVoice('Computer online. Wind twenty six kilometers per hour.')");
assert.ok(pcm.length>32000&&pcm.every(Number.isFinite)&&pcm.some(x=>Math.abs(x)>.5));
assert.deepEqual(pcm,run("synthesizeCombatVoice('Computer online. Wind twenty six kilometers per hour.')"));
context.spoken=spoken;
run('const originalSynth=synthesizeCombatVoice; synthesizeCombatVoice=text=>{spoken.push(text);return originalSynth(text);};');
run(`combatComputer.wind({speed:26,arrow:'←'}); combatComputer.wind({speed:26,arrow:'←'});
combatComputer.announce('ready','Orbital strike ready.',3); combatComputer.tick(); combatComputer.tick();`);
assert.deepEqual(spoken,['Orbital strike ready.']);
assert.equal(sources.length,1);
assert.equal(duck.at(-1),true);
run('audio.currentTime=.25; paused=true; combatComputer.tick();');
assert.equal(sources[0].stopped,true);
assert.equal(duck.at(-1),false);
run('paused=false; combatComputer.tick();');
assert.equal(sources[1].offset,.25);
sources[1].onended();
run('audio.currentTime=1; combatComputer.tick();');
assert.deepEqual(spoken,['Orbital strike ready.','Wind twenty six kilometers per hour, moving left.']);
assert.equal(sources.length,3);
const slider=nodes.get('combatVoiceVolume'), toggle=nodes.get('combatVoiceEnabled');
assert.equal(slider.value,50);
slider.value='42';slider.input();
assert.deepEqual(JSON.parse(preferences.get('ironOrbitCombatVoice')),{enabled:true,volume:42});
toggle.checked=false;toggle.change();
assert.equal(sources.at(-1).stopped,true);
assert.equal(duck.at(-1),false);
run("combatComputer.announce('disabled','Mission victory.'); combatComputer.tick();");
assert.equal(sources.length,3);
console.log('Offline PCM synthesis, numeric speech, priority, deduplication, pause offsets, ducking and saved settings passed.');

const script=fs.readFileSync(path.join(__dirname,'../js/combat-computer.js'),'utf8');
for (const [saved,expected] of [[{enabled:false},50],[{enabled:true,volume:70},70],[{enabled:true,volume:33},33]]) {
  preferences.set('ironOrbitCombatVoice',JSON.stringify(saved));
  run('{'+script+'\n}');
  assert.equal(slider.value,expected);
  assert.equal(toggle.checked,saved.enabled);
}
