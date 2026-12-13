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
const voiceNoiseBands={S:5200,Z:4900,SH:3150,F:4200,V:3250,TH:3650,H:1430,
  P:2600,B:1500,T:5100,D:3000,K:2250,G:1750,JH:3030};
const voiceSonorants=new Set(['L','R','W','Y','M','N','NG']);
const voiceStops=new Set(['P','B','T','D','K','G','JH']);
const voiceMixed=new Set(['Z','V','B','D','G','JH']);

function synthesizeCombatVoice(text) {
  const tokens=text.toLowerCase().match(/[a-z]+|[.!,]/g)??[];
  const phones=tokens.flatMap(word=>combatVoiceWords[word]?.split(' ').concat('|')??
    [word.length===1&&'.!,'.includes(word)?'.':'|']);
  const segments=phones.map(phone=>({
    phone,
    length:Math.round(combatVoiceRate*(phone==='.' ? .20 : phone==='|' ? .018 :
      voiceStops.has(phone) ? .068 : voiceSonorants.has(phone) ? .070 : voiceDiphthongs[phone] ? .145 :
      voiceFormants[phone] ? .112 : .078))
  }));
  const samples=new Float32Array(segments.reduce((sum,segment)=>sum+segment.length,0));
  let noise=7919, phase=0, clock=0, peak=.01;
  for(const {phone,length} of segments){
    if(phone==='|'||phone==='.'){clock+=length;continue;}
    const dip=voiceDiphthongs[phone], vowel=voiceFormants[dip?.[0]??phone];
    const end=voiceFormants[dip?.[1]]??vowel;
    const isStop=voiceStops.has(phone);
    const y1=[0,0,0], y2=[0,0,0];
    let filter=[], low=0;
    for(let i=0;i<length;i++,clock++){
      const t=i/length;
      if(i%32===0){
        const glide=dip?Math.max(0,Math.min(1,(t-.22)/.62)):0;
        const frequencies=vowel?vowel.map((f,j)=>f+(end[j]-f)*glide):[voiceNoiseBands[phone]??1800,3700,5400];
        filter=frequencies.map((f,j)=>{
          const r=Math.exp(-Math.PI*(vowel?[90,125,185][j]:[1150,1400,1650][j])/combatVoiceRate);
          return [2*r*Math.cos(2*Math.PI*f/combatVoiceRate),-r*r,1-r];
        });
      }
      noise=(Math.imul(noise,1664525)+1013904223)>>>0;
      const pitch=119+((Math.floor(clock/(combatVoiceRate*.12))%4)-1)*2;
      phase+=pitch/combatVoiceRate;
      const pulse=phase>=1?1:0;
      if(pulse)phase-=1;
      const noiseSample=noise/2**31-1;
      const source=vowel?pulse-(pitch/combatVoiceRate):
        (isStop&&t<.42?0:noiseSample*.14)+(voiceMixed.has(phone)?pulse*.19:0);
      let wave=0;
      for(let j=0;j<3;j++){
        const [a,b,gain]=filter[j];
        const y=source*gain+a*y1[j]+b*y2[j];
        y2[j]=y1[j];y1[j]=y;
        wave+=y*[1,.55,.33][j];
      }
      low+=(wave-low)*.13;
      const envelope=Math.min(1,i/60,(length-i)/95);
      const sample=(wave-low*.82)*envelope*(.84+.16*Math.cos(clock*2*Math.PI*32/combatVoiceRate));
      samples[clock]=sample;
      peak=Math.max(peak,Math.abs(sample));
    }
  }
  for(let i=0;i<samples.length;i++)samples[i]*=.82/peak;
  return samples;
}
