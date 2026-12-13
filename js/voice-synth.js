'use strict';

// Original English command-vocabulary formant synthesizer. No voice recordings,
// external dictionaries, models, system voice APIs, or runtime network access.
const combatVoiceRate = 16000;
const combatVoiceWords = Object.freeze({
  onboard:'AA N B AO R D', computer:'K AX M P Y UW T ER', online:'AA N L AY N',
  deployment:'D IH P L OY M AX N T', complete:'K AX M P L IY T', planet:'P L AE N IH T',
  veridian:'V ER IH D IY AX N', four:'F AO R', khepri:'K EH P R IY', nine:'N AY N',
  nexus:'N EH K S AX S', prime:'P R AY M', selene:'S AX L IY N', borealis:'B AO R IY AE L IH S',
  pyra:'P AY R AX', vesper:'V EH S P ER', gravity:'G R AE V IH T IY', gee:'JH IY',
  vacuum:'V AE K Y UW M', atmosphere:'AE T M AX S F IH R', detected:'D IH T EH K T IH D',
  wind:'W IH N D', calm:'K AA M', now:'N AW', kilometers:'K IH L AA M AX T ER Z',
  per:'P ER', hour:'AW ER', moving:'M UW V IH NG', left:'L EH F T', right:'R AY T',
  hostile:'H AA S T AX L', units:'Y UW N IH T S', critical:'K R IH T IH K AX L',
  armor:'AA R M ER', percent:'P ER S EH N T', targeting:'T AA R G IH T IH NG',
  power:'P AW ER', communications:'K AX M Y UW N IH K EY SH AX N Z', mount:'M AW N T',
  weapon:'W EH P AX N', offline:'AO F L AY N', orbital:'AO R B IH T AX L',
  strike:'S T R AY K', ready:'R EH D IY', emergency:'IH M ER JH AX N S IY',
  resupply:'R IY S AX P L AY', available:'AX V EY L AX B AX L', refit:'R IY F IH T',
  ammunition:'AE M Y UH N IH SH AX N', rounds:'R AW N D Z', recovered:'R IH K AX V ER D',
  salvage:'S AE L V IH JH', no:'N OW', useful:'Y UW S F AX L',
  electronics:'IH L EH K T R AA N IH K S', restored:'R IH S T AO R D',
  beacon:'B IY K AX N', capacity:'K AX P AE S IH T IY', upgrade:'AX P G R EY D',
  mission:'M IH SH AX N', victory:'V IH K T ER IY', defeat:'D IH F IY T',
  zero:'Z IH R OW', one:'W AX N', two:'T UW', three:'TH R IY', five:'F AY V',
  six:'S IH K S', seven:'S EH V AX N', eight:'EY T', ten:'T EH N',
  eleven:'IH L EH V AX N', twelve:'T W EH L V', thirteen:'TH ER T IY N',
  fourteen:'F AO R T IY N', fifteen:'F IH F T IY N', sixteen:'S IH K S T IY N',
  seventeen:'S EH V AX N T IY N', eighteen:'EY T IY N', nineteen:'N AY N T IY N',
  twenty:'T W EH N T IY', thirty:'TH ER T IY', forty:'F AO R T IY', fifty:'F IH F T IY',
  sixty:'S IH K S T IY', seventy:'S EH V AX N T IY', eighty:'EY T IY',
  ninety:'N AY N T IY', hundred:'H AX N D R IH D', point:'P OY N T'
});
const voiceDigits='zero one two three four five six seven eight nine'.split(' ');
const voiceTeens='ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const voiceTens='zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

function combatVoiceNumber(value) {
  const number=Number(value);
  if(!Number.isFinite(number)||number<0||number>=1000)return 'zero';
  const [integer,fraction]=String(Math.round(number*100)/100).split('.');
  let remaining=Number(integer);
  const words=[];
  if(remaining>=100){
    words.push(voiceDigits[Math.floor(remaining/100)],'hundred');
    remaining%=100;
  }
  if(remaining>=20){
    words.push(voiceTens[Math.floor(remaining/10)]);
    if(remaining%10)words.push(voiceDigits[remaining%10]);
  }else if(remaining>=10)words.push(voiceTeens[remaining-10]);
  else if(remaining||!words.length)words.push(voiceDigits[remaining]);
  if(fraction)words.push('point',...Array.from(fraction,digit=>voiceDigits[Number(digit)]));
  return words.join(' ');
}

const voiceFormants={
  IY:[270,2260,3000], IH:[420,1930,2550], EH:[570,1760,2490], AE:[730,1680,2490],
  AA:[760,1120,2440], AO:[530,840,2510], UH:[450,1050,2250], UW:[310,810,2230],
  AX:[500,1450,2500], ER:[480,1340,1690],
  L:[370,1090,2610], R:[320,1250,1640], W:[300,690,2200], Y:[280,2240,3060],
  M:[240,1200,2130], N:[270,1640,2300], NG:[300,1850,2490]
};
const voiceDiphthongs={AY:['AA','IH'],EY:['EH','IY'],OY:['AO','IH'],OW:['AO','UW'],AW:['AA','UH']};
const voiceNoiseBands={S:4350,Z:4150,SH:2850,F:3500,V:2900,TH:3100,H:1430,
  P:2600,B:1500,T:4350,D:3000,K:2250,G:1750,JH:3030};
const voiceSonorants=new Set(['L','R','W','Y','M','N','NG']);
const voiceStops=new Set(['P','B','T','D','K','G','JH']);
const voiceMixed=new Set(['Z','V','B','D','G','JH']);

// Stress indexes refer to vowel nuclei, keeping the pronunciation dictionary intact.
const voiceStress={computer:1,deployment:1,detected:1,kilometers:1,moving:0,
  emergency:1,resupply:2,available:1,ammunition:2,communications:3,
  electronics:2,recovered:1,restored:1,upgrade:0};

function planCombatSpeech(text, urgent=false) {
  const tokens=text.toLowerCase().match(/[a-z]+|[.!,]/g)??[];
  const segments=[];
  for(const word of tokens){
    if(/[.!,]/.test(word)){
      if(segments.at(-1)?.phone==='|')segments.pop();
      segments.push({phone:word,length:Math.round(combatVoiceRate*(word===',' ? .135:.28))});
      continue;
    }
    const phones=combatVoiceWords[word]?.split(' ')??[];
    let nucleus=0;
    for(const phone of phones){
      const vowel=(voiceFormants[phone]&&!voiceSonorants.has(phone))||voiceDiphthongs[phone];
      const stress=!!vowel && nucleus++===(voiceStress[word]??0);
      const time=voiceStops.has(phone) ? .058:voiceSonorants.has(phone) ? .067:
        voiceDiphthongs[phone]?(stress ? .151:.121):vowel?(stress ? .121:phone==='AX' ? .067:.093):.074;
      segments.push({phone,stress,length:Math.round(combatVoiceRate*time*(urgent ? .94:1))});
    }
    const final=segments.at(-1);
    if(final && !/[.!,|]/.test(final.phone))final.length=Math.round(final.length*1.11);
    segments.push({phone:'|',length:Math.round(combatVoiceRate*.012)});
  }
  let start=0;
  for(let i=0;i<=segments.length;i++){
    if(i<segments.length&&!/[.!]/.test(segments[i].phone))continue;
    let duration=0, elapsed=0;
    for(let j=start;j<i;j++)duration+=segments[j].length;
    for(let j=start;j<i;j++){
      segments[j].phraseStart=elapsed;
      segments[j].phraseLength=duration||1;
      elapsed+=segments[j].length;
    }
    start=i+1;
  }
  return segments;
}

function synthesizeCombatVoice(text, urgent=false) {
  const segments=planCombatSpeech(text,urgent);
  const samples=new Float32Array(segments.reduce((sum,segment)=>sum+segment.length,0));
  let noise=7919, phase=0, clock=0, peak=.01;
  let previousFormants=null;
  for(const {phone,length,stress,phraseStart,phraseLength} of segments){
    if(/[.|,!]/.test(phone)){
      if(phone!=='|')previousFormants=null;
      clock+=length;
      continue;
    }
    const dip=voiceDiphthongs[phone], vowel=voiceFormants[dip?.[0]??phone];
    const end=voiceFormants[dip?.[1]]??vowel;
    const isStop=voiceStops.has(phone);
    const y1=[0,0,0], y2=[0,0,0];
    let filter=[], low=0, softened=0, pitch=108;
    for(let i=0;i<length;i++,clock++){
      const t=i/length;
      if(i%32===0){
        const glide=dip?Math.max(0,Math.min(1,(t-.22)/.62)):0;
        const transition=Math.min(1,i/(combatVoiceRate*.023));
        const frequencies=vowel?vowel.map((f,j)=>{
          const target=f+(end[j]-f)*glide;
          return previousFormants?previousFormants[j]+(target-previousFormants[j])*transition:target;
        }):[voiceNoiseBands[phone]??1800,3350,4540];
        const phrase=Math.min(1,(phraseStart+i)/phraseLength);
        pitch=108+(urgent?6:0)+10*Math.sin(Math.PI*phrase)-10*phrase+
          (stress?8:0)*Math.sin(Math.PI*t);
        filter=frequencies.map((f,j)=>{
          const r=Math.exp(-Math.PI*(vowel?[90,125,185][j]:[1150,1400,1650][j])/combatVoiceRate);
          return [2*r*Math.cos(2*Math.PI*f/combatVoiceRate),-r*r,1-r];
        });
      }
      noise=(Math.imul(noise,1664525)+1013904223)>>>0;
      phase+=pitch/combatVoiceRate;
      if(phase>=1)phase-=1;
      // A rounded glottal closure keeps useful harmonics with fewer sharp transients.
      const pulse=phase<.24 ? .5-.5*Math.cos(2*Math.PI*phase/.24):0;
      const noiseSample=noise/2**31-1;
      const source=vowel?pulse-.12:
        (isStop&&t<.42?0:noiseSample*.09)+(voiceMixed.has(phone)?pulse*.19:0);
      let wave=0;
      for(let j=0;j<3;j++){
        const [a,b,gain]=filter[j];
        const y=source*gain+a*y1[j]+b*y2[j];
        y2[j]=y1[j];y1[j]=y;
        wave+=y*[1,.55,.33][j];
      }
      low+=(wave-low)*.13;
      softened+=(wave-low*.76-softened)*.67;
      const fade=Math.min(1,i/145,(length-i)/195);
      const envelope=fade*fade*(3-2*fade);
      const sample=softened*envelope*(stress?1:.84)*(.978+.022*Math.cos(clock*2*Math.PI*32/combatVoiceRate));
      samples[clock]=sample;
      peak=Math.max(peak,Math.abs(sample));
    }
    previousFormants=end??null;
  }
  for(let i=0;i<samples.length;i++)samples[i]*=.82/peak;
  return samples;
}
