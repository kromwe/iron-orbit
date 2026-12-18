'use strict';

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

const combatVoiceFactionNames = Object.freeze({
  'crimson-dominion':'Crimson Dominion',
  'obsidian-syndicate':'Obsidian Syndicate',
  'iron-marauders':'Iron Marauders',
  'helix-coalition':'Helix Coalition'
});

// Full recordings for common callouts; exact number segments fill the variable
// recovery and measurement fragments shared by generation and playback.
function combatVoicePhrases() {
  const phrases=[
    'Computer online.', 'Deployment complete.', 'Atmosphere detected.', 'Vacuum detected.', 'Wind calm.',
    'Targeting offline.', 'Power offline.', 'Communications offline.', 'Weapon mount offline.',
    'Orbital strike ready.', 'Orbital strike complete.', 'Emergency resupply available.', 'Refit complete.',
    'Ammunition rounds recovered.', 'Armor recovered.', 'Armor restored.', 'Electronics recovered.',
    'Electronics restored.', 'Emergency refit beacon recovered.', 'Capacity upgrade recovered.',
     'Shield strength at eighty-three percent.', 'Shield strength at sixty-seven percent.',
    'Shield strength at thirty-three percent.', 'Shield strength at seventeen percent.',
    'Energy shield active.', 'Shield strength at seventy-five percent.', 'Shield strength at fifty percent.',
    'Shield strength at twenty-five percent.', 'Shield offline.', 'Energy shield recovered.',
    'Targeting system jammed.', 'Targeting system online.', 'Communications jammed.', 'Communications online.',
    'Power fluctuation detected.', 'Full power restored.', 'Shield interference detected.', 'Shield strength restored.',
    'Jump jets offline.', 'Mobility compromised.',
    'Crimson Dominion forces detected.', 'Obsidian Syndicate forces detected.', 'Iron Marauder forces detected.',
    'Helix Coalition forces detected.', 'Multiple hostile factions detected.',
    'Enemy shields offline.', 'Enemy firepower reduced.', 'Enemy targeting accuracy reduced.',
    'Enemy firepower weakened.', 'Enemy weapons offline.',
    'Command center protected. Neutralize enemy defenses first.', 'Enemy command center vulnerable.',
    'Enemy fortress neutralized.',
    'No useful salvage recovered.', 'Mission victory.', 'Mission defeat.', 'Percent.', 'Gee.', 'Point', 'Hundred'
  ];
  for(const planet of ['Veridian four','Khepri nine','Nexus Prime','Selene seven','Borealis','Pyra','Vesper'])
    phrases.push('Planet '+planet+'.');
  for(const gravity of [.5,.82,1,1.15])phrases.push('Gravity '+combatVoiceNumber(gravity)+' gee.');
  for(let count=0;count<=8;count++)phrases.push(combatVoiceNumber(count)+' hostile units detected.');
  // Record each pair as a phrase so Kristin speaks the conjunction naturally.
  const factions=Object.values(combatVoiceFactionNames);
  for(const [index,name] of factions.entries()){
    phrases.push(name+'.');
    for(const partner of factions.slice(index+1))phrases.push(name+' and '+partner+'.');
  }
  for(let hp=0;hp<=25;hp++)phrases.push('Critical armor. '+combatVoiceNumber(hp)+' percent.');
  for(let speed=1;speed<=30;speed++)for(const direction of ['left','right'])
    phrases.push('Wind '+combatVoiceNumber(speed)+' kilometers per hour, moving '+direction+'.');
  for(let number=0;number<=100;number++)phrases.push(combatVoiceNumber(number));
  // Deployment environments and wind readings are currently bounded, but keep a
  // composable fallback for supported values beyond the full-phrase set.
  phrases.push('Gravity','Wind','Power','Kilometers per hour, moving left.','Kilometers per hour, moving right.');
  return [...phrases,...pendingKristinPhrases,...Object.values(reserveVoicePhrases),
    'Weapon power reduced.','Weapon power disrupted.','Weapon power restored.','Jump jets ready.'];
}

const combatVoiceKey=text=>text.toLowerCase().replace(/[^a-z ]/g,' ').trim().replace(/ +/g,' ');
const reserveVoicePhrases = Object.freeze({
  lost:'Unit lost.', select:'Select a reserve.', inbound:'Drop pod inbound.',
  online:'Systems online.', exhausted:'No reserves remaining. Mission lost.'
});
const pendingKristinPhrases=[

  'Armor repair kit recovered.', 'Systems recovery kit recovered.',
  'Orbital power cell recovered.', 'Weapon capacity upgrade available. Select weapon.', 'Weapon capacity increased.',
  'One hostile unit detected.', 'Round recovered.', 'Rounds recovered.',
  'System recovered.', 'Systems recovered.', 'System restored.', 'Systems restored.',
  'Percent armor restored.', 'Targeting system repaired.', 'Power system repaired.',
  'Communications system repaired.', 'Orbital power restored.'
];
const combatVoiceSentences=combatVoicePhrases().filter(phrase=>phrase.endsWith('.')).map(combatVoiceKey);
const combatVoiceVocabulary=new Set(combatVoicePhrases().map(combatVoiceKey));

function combatVoiceSequence(text) {
  const words=combatVoiceKey(text).split(' ');
  const clips=[];
  for(let i=0;i<words.length;){
    let key, next;
    // Longest match preserves the phrasing of prerecorded sentences.
    for(let end=Math.min(words.length,i+12);end>i;end--){
      const phrase=words.slice(i,end).join(' ');
      if(combatVoiceVocabulary.has(phrase)){key=phrase;next=end;break;}
    }
    if(!key)throw Error('Missing Kristin phrase: '+words[i]);
    clips.push({key,gap:combatVoiceSentences.includes(key) ? .13 : .035});
    i=next;
  }
  return clips;
}
