'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const [baseline,output]=process.argv.slice(2);
if(!baseline||!output)throw Error('Usage: node tools/voice-comparison.cjs BASELINE_JS OUTPUT_DIRECTORY');
fs.mkdirSync(output,{recursive:true});
const phrases={
  deployment:['Onboard computer online. Planet Khepri nine. Gravity zero point eight two gee.',false],
  wind:['Wind twenty six kilometers per hour, moving left.',false],
  critical:['Critical armor. Twenty five percent. Targeting offline.',true]
};
function render(file,level,tag){
  const context=vm.createContext({});
  vm.runInContext(fs.readFileSync(file,'utf8'),context);
  const rate=vm.runInContext('combatVoiceRate',context);
  for(const [name,[text,urgent]] of Object.entries(phrases)){
    context.phrase=text;context.urgent=urgent;
    const pcm=vm.runInContext('synthesizeCombatVoice(phrase,urgent)',context);
    assert.ok(pcm.every(Number.isFinite)&&pcm.some(x=>Math.abs(x)>.5));
    const wav=Buffer.alloc(44+pcm.length*2);
    wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
    wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
    wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);
    wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(pcm.length*2,40);
    pcm.forEach((value,i)=>wav.writeInt16LE(Math.round(value*level*32767),44+i*2));
    fs.writeFileSync(path.join(output,name+'-'+tag+'.wav'),wav);
  }
}
render(baseline,.70*.46,'before');
render(path.resolve(__dirname,'../js/voice-synth.js'),.50*.46,'after');
fs.writeFileSync(path.join(output,'phrases.txt'),Object.entries(phrases).map(([name,[text]])=>name+'\n'+text).join('\n\n')+'\n');
console.log('Generated six matched 16 kHz PCM WAV comparisons at the original and revised default voice levels.');
