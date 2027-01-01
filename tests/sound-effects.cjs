'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const manifest=require('../assets/audio/sfx/manifest.json');
const engine=fs.readFileSync('js/sound-effects.js','utf8');
const files=new Set();
assert.equal(Object.keys(manifest).length,118);
for(const {takes} of Object.values(manifest)){
  for(const {file,seconds} of takes){
    assert.match(file,/^wav\/[a-z]+\/[a-z0-9_]+\.wav$/);
    assert(!files.has(file),file);
    files.add(file);
    const wave=fs.readFileSync('assets/audio/sfx/'+file);
    assert.equal(wave.toString('ascii',0,4),'RIFF');
    assert.equal(wave.toString('ascii',8,12),'WAVE');
    const chunks=new Map();
    for(let i=12;i+8<=wave.length;){
      const length=wave.readUInt32LE(i+4);
      assert(i+8+length<=wave.length,file);
      chunks.set(wave.toString('ascii',i,i+4),wave.subarray(i+8,i+8+length));
      i+=8+length+(length%2);
    }
    const format=chunks.get('fmt '), samples=chunks.get('data');
    assert.equal(format.readUInt16LE(0),1,file);
    assert.equal(format.readUInt16LE(2),1,file);
    assert.equal(format.readUInt32LE(4),32000,file);
    assert.equal(format.readUInt16LE(14),16,file);
    assert(Math.abs(samples.length/64000-seconds)<.01,file);
    assert(samples.some(value=>value!==0),file);
  }
}
assert.equal(files.size,168);

function parameter(){
  return {value:0,setTargetAtTime(value){this.value=value;}};
}
function node(){
  return {connect(){},disconnect(){},gain:parameter(),pan:parameter()};
}
const started=[], stopped=[], stored=new Map();
let nextFailure=false, concurrent=0, peak=0;
const context={
  state:'running',currentTime:1,destination:node(),createGain:node,createStereoPanner:node,
  createDynamicsCompressor:()=>Object.assign(node(),Object.fromEntries(
    ['threshold','knee','ratio','attack','release'].map(name=>[name,parameter()]))),
  createBufferSource:()=>Object.assign(node(),{
    start(){started.push(this);},stop(){stopped.push(this);this.onended?.();}
  }),
  async decodeAudioData(data){
    concurrent++;peak=Math.max(peak,concurrent);
    await new Promise(resolve=>setImmediate(resolve));
    concurrent--;
    return {data,duration:2,length:64000,numberOfChannels:1};
  }
};
const sandbox=vm.createContext({
  audio:context,W:1000,units:[{x:100}],performance,AbortController,setTimeout,clearTimeout,
  gameBuild:{version:'test'},
  localStorage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)},
  async fetch(url){
    const file=url.split('/sfx/')[1].split('?')[0];
    if(nextFailure){nextFailure=false;return {ok:false};}
    return {ok:true,json:async()=>manifest,arrayBuffer:async()=>file};
  }
});
const api=vm.runInContext(engine+'\n({soundEffects,weaponSoundCue})',sandbox);
const {soundEffects:mix,weaponSoundCue}=api;
assert.equal(mix.value('effects'),19);
for(const file of ['js/command.js','js/sector-campaign.js','js/sound-effects.js']){
  assert.doesNotMatch(fs.readFileSync(file,'utf8'),/interface\.deployment_confirmation|beep\(175,\.34\)/);
}
const weaponSource=fs.readFileSync('js/config.js','utf8').split('const weaponProfiles = ')[1]
  .split('const arsenalMechanics')[0].trim().replace(/;$/,'');
const profiles=Object.values(vm.runInNewContext(weaponSource));
assert.equal(profiles.length,25);
for(const weapon of profiles){
  for(const event of ['fire','impact'])assert(manifest[weaponSoundCue(weapon,event)],weapon.name);
}
const flush=async()=>{
  for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));
};
(async()=>{
  await mix.catalogue();
  const cue='weapons.rail_mortar_fire';
  mix.play(cue,{x:200});await flush();
  mix.play(cue,{x:650});await flush();
  assert.equal(started.length,2);
  assert.equal(started[0].buffer.data,manifest[cue].takes[0].file);
  assert.equal(started[1].buffer.data,manifest[cue].takes[1].file);
  mix.follow('jet','aircraft.jet_engines',700);await flush();
  const jet=started.at(-1);
  assert.equal(jet.loop,true);
  mix.follow('jet','aircraft.jet_engines',800);await flush();
  assert.equal(started.at(-1),jet);
  mix.release('jet');assert(stopped.includes(jet));
  const master=mix.output(context);
  mix.volume('master',42);assert.equal(master.gain.value,.42);
  mix.volume('effects',0);
  const count=started.length;
  mix.play(cue);await flush();assert.equal(started.length,count);
  assert.equal(stored.get('ironOrbitAudio.effects'),'0');
  mix.volume('effects',50);
  nextFailure=true;
  let fallback=0;
  mix.play('weapons.pulse_rifle_impact',{fallback:()=>fallback++});
  await flush();assert.equal(fallback,1);
  mix.follow('late','vehicles.vehicle_movement',300);
  mix.clear();await flush();assert.equal(started.length,count);
  await mix.warm(Object.keys(manifest).slice(0,12));await flush();
  assert(peak<=3&&peak>=2,peak);
  console.log('118 definitions and 168 audible PCM takes validated. All 25 weapon pairs, alternates, loop lifecycle, gain, fallback and bounded loading passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
