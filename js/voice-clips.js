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

const sectorVoiceBriefings = Object.freeze({
  agricultural:[
    'Hostile forces have occupied a major agricultural colony. Food shipments to neighboring worlds have been disrupted. Eliminate the occupying forces and secure the colony. Keep the supply depots available for civilian relief teams.',
    'The occupation has stopped food shipments from this colony. Nearby settlements are running out of supplies. Clear the hostile forces and return the agricultural district to civilian control.',
    'This colony feeds the surrounding systems. Hostile units have seized its settlements and supply depots. Secure the harvest routes so civilian shipments can resume. The civilian convoys are holding until the settlements are clear.'
  ],
  mining:[
    'Enemy forces control a strategic mineral extraction facility. Neutralize their defenses and restore control of the operation. The relief fleet needs those materials to complete its repairs.',
    'The transport fleet needs materials from this mining colony before it can sail again. Clear the enemy garrison and return the extraction facilities to civilian control.',
    'Hostile units are holding the region’s principal mining installation. Secure the site and recover the minerals needed to repair the relief fleet. The transport crews are standing by for your signal.'
  ],
  technology:[
    'Enemy forces have seized control of a rare mineral extraction operation. Secure the facility and restore access to its strategic resources. The shipyards need those materials before relief vessels can sail.',
    'This settlement supplies the rare minerals needed to restore regional logistics. Neutralize the occupying force and recover access to the extraction site. Repair crews are ready to receive the next shipment.',
    'The enemy is holding the canyon mines. The relief fleet cannot complete repairs without their resources. Clear the defenses and return the settlement to civilian control.'
  ],
  fuel:[
    'Hostile forces have seized a major fuel production facility. Eliminate the occupying forces and restore fuel production. Civilian transports will remain grounded until fuel shipments resume.',
    'The regional transport fleet is standing by for fuel. Hostile forces control the refinery. Secure the production site and restore deliveries to the ports.',
    'Fuel production has stopped at the occupied refinery. Without it, civilian deliveries cannot resume. Neutralize the garrison and secure the refinery. Relief vessels are already waiting for those deliveries.'
  ],
  geothermal:[
    'Enemy occupation has disrupted power distribution throughout the region. Secure the generating station and restore energy production. The ports need reliable power before civilian traffic can return.',
    'The regional generating station is under hostile control. The port needs its power to reopen. Clear the occupation and restore the station to civilian control. The transport network depends on that power supply.',
    'Power supplied by this geothermal station has been cut. Secure the facility and restore energy to the regional supply network. That will let relief operations resume across the sector.'
  ],
  spaceport:[
    'Hostile forces have blockaded a major commercial spaceport. Eliminate their defenses and reopen interplanetary trade routes. Relief shipments are waiting for your signal to approach.',
    'Civilian ships are waiting outside the blockade. Clear the hostile defenses around the spaceport so trade and relief shipments can resume. Keep the port accessible for the relief crews.',
    'The reopened supply network depends on this spaceport. Hostile defenses are keeping civilian carriers away. Secure the port and clear the route for trade. This will restore deliveries to the surrounding colonies.'
  ],
  fortress:[
    'We have located the enemy command fortress. Destroy the command center to eliminate their remaining control of this sector. The garrison cannot coordinate the occupation without that command link.',
    'The remaining occupation forces are taking orders from this fortress. Break its defenses and destroy the command center to secure the sector. The civilian authorities will take over once hostile command is neutralized.',
    'Civilian routes are open. The enemy command fortress is the last obstacle to liberation. Neutralize the fortress defenses and destroy the command center.'
  ],
  liberation:[
    'All primary objectives are complete. Hostile command has been eliminated. The sector is secure. Excellent work, Commander.'
  ],
  research:['A remote research facility has fallen under hostile control. Secure the installation and protect its valuable research.'],
  supply:['Hostile forces have established a blockade along a critical supply corridor. Break their defenses and restore transport operations.']
});
const sectorVoiceCallouts = Object.freeze({
  enter:'Entering sector.', intelligence:'Sector intelligence received.', available:'New mission available.',
  confirmed:'Mission coordinates confirmed.', secured:'Planet secured.', objectives:'New objectives available.',
  fortress:'Enemy command fortress located.', complete:'Sector secured. All objectives complete.',
  awaiting:'Awaiting next assignment.'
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
  return [...phrases,...Object.values(sectorVoiceBriefings).flat(),...Object.values(sectorVoiceCallouts),...pendingKristinPhrases,...Object.values(reserveVoicePhrases),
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
