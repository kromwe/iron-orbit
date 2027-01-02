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
  supply:['Hostile forces have established a blockade along a critical supply corridor. Break their defenses and restore transport operations.'],
  "sector-mining-conflict-entry":["The mining crews have been forced out of the main extraction pits. Clear the occupying units so the crews can return."],
  "sector-mining-conflict-support":["Rival forces are fighting over rare minerals in the canyon. Secure the extraction district and restore civilian access."],
  "sector-mining-conflict-infrastructure":["The refinery processes shipments from both mining colonies. Clear the garrison so civilian operators can resume production."],
  "sector-mining-conflict-transit":["The export terminal is the last link in the supply chain. Clear the blockade so mineral carriers can depart."],
  "sector-mining-conflict-command":["The command fortress is enforcing the military monopoly. Destroy its command center to return the mineral concessions to civilian control."],
  "sector-trade-blockade-entry":["Merchant carriers are waiting outside the transit port. Clear the hostile garrison to reopen the first link in the corridor."],
  "sector-trade-blockade-support":["The stranded carriers cannot resume flight without fuel. Secure the refinery and restore deliveries."],
  "sector-trade-blockade-infrastructure":["The blockade has cut communications with approaching vessels. Secure the relay installation so dispatchers can restore route information."],
  "sector-trade-blockade-command":["The blockade is coordinated from a fortified command center. Destroy it to reopen the regional shipping corridor."],
  "sector-industrial-occupation-entry":["The occupation force controls the power supply for the industrial district. Clear its garrison to restore civilian power distribution."],
  "sector-industrial-occupation-support":["The factories need materials from this mining colony. Secure the extraction site and end the diversion of civilian shipments."],
  "sector-industrial-occupation-infrastructure":["The refinery is producing supplies for the occupiers. Clear the facility so its civilian crews can resume normal production."],
  "sector-industrial-occupation-transit":["The cargo terminal remains occupied. Secure it so civilian machinery and materials can move freely again."],
  "sector-industrial-occupation-command":["The command fortress controls requisitions across the industrial network. Destroy its command center to end the occupation."],
  "sector-frontier-defense-entry":["The frontier settlement has lost its outer defenses. Clear the enemy units threatening its farms."],
  "sector-frontier-defense-support":["The settlements rely on this relay to maintain communications. Clear its garrison and let the technicians reconnect it."],
  "sector-frontier-defense-infrastructure":["The frontier depots are running low on fuel. Clear the occupying units from the refinery so civilian deliveries can resume."],
  "sector-frontier-defense-command":["The advancing force is operating from a forward fortress. Destroy the command center to halt its control of the frontier."],
  "sector-corporate-exploitation-entry":["A military concession has seized the crystal mines. Secure the site so independent operators can regain access."],
  "sector-corporate-exploitation-support":["The occupation force is restricting supplies to the worker settlements. Clear the garrison and restore access to food production."],
  "sector-corporate-exploitation-infrastructure":["The military concession is blocking independent carriers at this port. Secure the terminal so civilian trade can resume."],
  "sector-corporate-exploitation-command":["The concession is enforced from a fortified command center. Destroy it to end armed control of the region."],
  "sector-civil-war-entry":["Rival garrisons have cut access to the farming district. Eliminate the hostile forces so the settlements can receive supplies."],
  "sector-civil-war-support":["Both sides depend on the regional power station. Clear the armed forces and restore civilian access to the network."],
  "sector-civil-war-infrastructure":["The port is caught between the rival forces. Secure the terminal so civilian ships can arrive without interference."],
  "sector-civil-war-command":["The occupying command is directing the remaining military control of this sector. Destroy its command center so local authorities can take over."],
  "sector-pirate-stronghold-entry":["Raider forces have seized the civilian port. Clear the garrison so stranded carriers can depart."],
  "sector-pirate-stronghold-support":["The raiders are drawing fuel from this refinery. Clear the occupying units and restore civilian deliveries."],
  "sector-pirate-stronghold-infrastructure":["The civilian fleet needs repair materials from this mining colony. Clear the garrison so shipments can restart."],
  "sector-pirate-stronghold-command":["The raider fortress is the center of their regional operations. Destroy its command center to break their control of shipping."],
  "sector-energy-crisis-entry":["The occupation has interrupted power across the sector. Secure the geothermal station so civilian distribution can resume."],
  "sector-energy-crisis-support":["The settlements need reserve fuel while the grid recovers. Clear the refinery garrison and restore deliveries."],
  "sector-energy-crisis-infrastructure":["The grid operators have lost contact with their monitoring installation. Clear the enemy units so the technicians can reconnect it."],
  "sector-energy-crisis-transit":["Emergency supplies are waiting at the occupied cargo terminal. Clear the garrison so deliveries can reach the settlements."],
  "sector-energy-crisis-command":["The command fortress is enforcing military control of energy distribution. Destroy its command center to end the occupation."],
  "sector-lost-colony-entry":["The relay has stopped transmitting. Reconnaissance confirms an enemy garrison at the installation. Clear the hostile units so contact can be restored."],
  "sector-lost-colony-support":["Contact has been restored with the isolated colony. Its agricultural district remains occupied. Clear the garrison so civilian supplies can move again."],
  "sector-lost-colony-infrastructure":["Relief crews are standing by outside the sector. Secure the spaceport to reopen the delivery route."],
  "sector-lost-colony-command":["The remaining occupation is directed from a remote fortress. Destroy its command center and secure the relief corridor."],
  "sector-strategic-territory-entry":["Navigation through this sector depends on the regional relay. Clear its garrison so civilian route controllers can resume operations."],
  "sector-strategic-territory-support":["Hostile units control the main transit port. Secure the terminal to reopen civilian passage."],
  "sector-strategic-territory-infrastructure":["The competing forces are restricting fuel supplies. Clear the refinery garrison so commercial carriers can resume normal service."],
  "sector-strategic-territory-command":["The command fortress is directing military control of the crossing. Destroy its command center to secure the transit corridor."],
  "sector-military-expansion-entry":["The expansion force has occupied the border colony. Clear its units and restore the settlements to civilian control."],
  "sector-military-expansion-support":["The advancing force is diverting mineral shipments to its garrisons. Clear the extraction site and end the diversion."],
  "sector-military-expansion-infrastructure":["The regional power station has been seized. Secure the installation to restore civilian power."],
  "sector-military-expansion-transit":["The border supply port remains in enemy hands. Secure it so civilian shipments can reach the liberated colonies."],
  "sector-military-expansion-command":["The enemy command fortress is coordinating the expansion. Destroy its command center to end military control of the sector."]
});
// Opt-in categories for sites with the same objectives. Bespoke briefings
// keep their exact text. A purpose can draw from several compatible groups
// only when the site explicitly permits those additional categories.
const missionBriefingCatalog=Object.freeze({
  'agricultural-liberation':['agricultural'],
  'mining-and-resource-recovery':['mining','technology'],
  'supply-line-restoration':['supply'],
  'industrial-liberation':['fuel','geothermal','sector-industrial-occupation-infrastructure'],
  'colony-rescue':['sector-frontier-defense-entry','sector-lost-colony-support'],
  'technology-recovery':['research'],
  'trade-blockade':['spaceport','sector-pirate-stronghold-entry'],
  'power-infrastructure':['geothermal','sector-energy-crisis-entry'],
  reconnaissance:['sector-lost-colony-entry'],
  'territorial-liberation':['sector-military-expansion-entry'],
  'fortress-assault':['fortress'],
  'sector-liberation':['liberation']
});

function missionVoiceChoices(site) {
  const allowed=missionBriefingCatalog[site.briefPurpose];
  if(site.briefPurpose&&!allowed)throw Error('Unknown Kristin briefing purpose: '+site.briefPurpose);
  if(allowed&&!allowed.includes(site.brief))throw Error('Incompatible default briefing for '+site.briefPurpose);
  const alternatives=site.compatibleBriefings??[];
  if(alternatives.some(category=>!allowed?.includes(category)))
    throw Error('Incompatible Kristin briefing alternative for '+site.briefPurpose);
  const pool=new Map();
  for(const category of [site.brief,...alternatives]){
    if(!sectorVoiceBriefings[category]?.length)throw Error('Missing Kristin briefing category: '+category);
    sectorVoiceBriefings[category].forEach((text,variant)=>{
      if(!pool.has(text))pool.set(text,{category,variant,text});
    });
  }
  return [...pool.values()];
}

function selectMissionVoiceBriefing(site,roll,previous) {
  const choices=missionVoiceChoices(site);
  const alternatives=site.briefPurpose&&choices.length>1?choices.filter(choice=>choice.text!==previous):choices;
  return alternatives[Math.floor(roll*alternatives.length)];
}

const fortressBriefingProtection='Command center protected. Neutralize enemy defenses first.';

const modularFortressBriefings = Object.freeze({
  communications:'The hostile communications station coordinates local defenses and electronic interference. Destroy its command center to secure the installation.',
  power:'The power complex supplies linked defenses and shielding. Destroy its command center to end hostile control.',
  airbase:'This airbase supports hostile aircraft. Disabling its hangar or fuel storage prevents further launches. Your objective is the command center.',
  manufacturing:'The manufacturing installation can repair and resupply selected defenses. Destroy its command center to secure the site.',
  orbital:'This orbital control facility can authorize a strike. Disable the uplink if necessary. Destroy the command center to secure the facility.',
  command:'The command center directs this hostile garrison. Destroy the command center to secure the fortress.'
});

const modularFortressWarnings = Object.freeze({
  orbital:'Orbital strike incoming.',
  silo:'Missile launch detected.',
  hangar:'Enemy aircraft hangar destroyed.',
  uplink:'Enemy orbital uplink destroyed.'
});


function campaignBriefingVoiceManifest(){
  return Object.fromEntries([
    ...Object.entries(campaignObjectiveProfiles).map(([kind,rules])=>[kind,{
      source:kind==='assault'?'authored-site':['hold','convoy'].includes(kind)?'objective-threshold':'objective-order',
      ...(!['assault','hold','convoy'].includes(kind)?{order:combatVoiceKey(rules.order)}:{})
    }]),
    ['fortress',{source:'authored-fortress',followup:combatVoiceKey(fortressBriefingProtection),
      modular:Object.fromEntries(Object.entries(modularFortressBriefings).map(([id,line])=>[id,combatVoiceKey(line)]))}]
  ]);
}

function campaignMissionBriefing(sector,mission,planet){
  const rules=mission.operation?campaignObjectiveRules(mission.operation):null;
  const kind=mission.fortress?'fortress':rules?.kind??'assault';
  const requirement=campaignObjectiveRequirement(rules);
  if(kind==='assault')return {kind,order:campaignObjectiveProfiles.assault.order,requirement:'',
    story:mission.briefing.text,lines:[mission.briefing.text]};
  if(kind==='fortress'){
    const recorded=mission.briefing.category==='fortress'?sectorVoiceBriefings.fortress[0]:mission.briefing.text;
    if (typeof sectorFortressPlan==='function' && sector?.missions?.some(item=>item.id===mission.id) && planet) {
      const plan=sectorFortressPlan(sector,mission,planet);
      const installation=fortressArchetypes[plan.archetype].name.toLowerCase();
      const effects={
        communications:'The station coordinates hostile defenses and electronic interference.',
        power:'Generators feed the linked weapons and shields.',
        airbase:'Strike the hangar or fuel storage to prevent further launches.',
        manufacturing:'A repair facility keeps some defenses in service.',
        orbital:'The uplink can authorize limited orbital strikes.',
        command:'The command center directs the local garrison.'
      };
      const threshold=fortressCommandUnlockPercent;
      return {kind,order:'Destroy the command center at the '+installation+'.',
        requirement:'Remove '+threshold+'% of the supporting structures’ armour to expose the command center. '+effects[plan.archetype],
        story:sector.synopsis?.match(/^[^.!?]+[.!?]/)?.[0]??'',
        lines:[modularFortressBriefings[plan.archetype],fortressBriefingProtection]};
    }
    return {kind,order:'Destroy the command center. Damage the supporting structures to remove its protection.',
      requirement:'',story:recorded,lines:[recorded,fortressBriefingProtection]};
  }
  const names=mission.participants?.filter(entry=>entry.relation==='hostile').map(entry=>entry.displayName||
    phase3Forces.faction(entry.id)?.name).filter(Boolean)??mission.factions.map(id=>phase3Forces.faction(id)?.name).filter(Boolean);
  const setting=sector.synopsis?.match(/^[^.!?]+[.!?]/)?.[0]??'';
  const story=[planet.name+'.',setting,names.length?'Opposing forces include '+[...new Set(names)].join(' and ')+'.':''].filter(Boolean).join(' ');
  // Convoy and hold thresholds carry the instruction as well as the count.
  const order=(kind==='convoy'||kind==='hold')?requirement:rules.order;
  return {kind,order,requirement:order===requirement?'':requirement,story,
    destination:{id:planet.id,name:planet.name},lines:[...new Set([order,requirement].filter(Boolean))]};
}

const sectorVoiceCallouts = Object.freeze({
  reinforcementInbound:'Hostile reinforcements inbound.',
  reinforcementLeft:'Hostile reinforcements approaching from the left.',
  reinforcementRight:'Hostile reinforcements approaching from the right.',
  reinforcementPod:'Hostile drop pods detected.',
  enter:'Entering sector.', intelligence:'Sector intelligence received.', available:'New mission available.',
  confirmed:'Mission coordinates confirmed.', secured:'Planet secured.', refit:'Full combat refit complete.', objectives:'New objectives available.',
  fortress:'Enemy command fortress located.', complete:'Sector secured. All objectives complete.',
  systemComplete:'System secured. All objectives complete.', awaiting:'Awaiting next assignment.',
  tutorialIntro:'Welcome, Commander. Iron Orbit has answered a distress call from a farming colony. Disable the hostile unit to reopen its supply route.',
  tutorialAim:'Select a weapon. Use the cyan reference to set elevation and weapon power.',
  tutorialBattle:'Hostile forces return fire. Watch your armor and adjust for local gravity and wind.',
  tutorialSupport:'Use equipment when available. The Scavenger recovers supplies from eligible wrecks. Vanguard can jump and fire during the same turn.',
  trainingStores:'Use Tactical Stores to repair armor, recover targeting, or activate a shield. Authorize emergency resupply when its control flashes.',
  trainingCombined:'Disable the scout vehicle. Then intercept the helicopter. Aim above the terrain and recover supplies from eligible wrecks.',
  trainingRelations:'Local defenders are marked friendly. Neutral units are not targets. A yellow aiming reference warns of collateral damage.',
  trainingOrbital:'Orbital support is charged. Open orbital targeting. Keep friendly and neutral units clear of the strike zone, then authorize.',
  trainingRefit:'Damage and supplies stay with your chassis between missions. Liberating a planet refits operational chassis. Recover destroyed chassis through salvage and recommissioning.',
  guideWelcome:'Commander, welcome to Iron Orbit. I will guide you through the operation.',
  trainingWelcome:'Welcome to Iron Orbit, Commander. I am your combat computer. I will guide you through your first operation.',
  trainingColonyBriefing:'Iron Orbit has answered a distress call from a farming colony. Disable the hostile unit to reopen its supply route.',
  guideCombatComputer:'The combat computer will guide you through basic combat operations.',
  guideMortar:'Select the Rail Mortar.',
  guideElevation:'Adjust your weapon elevation.',
  guidePower:'Adjust your weapon power. The targeting arc is a reference. Account for local gravity and wind.',
  guideFire:'Fire when ready.',
  guideCorrect:'Adjust your targeting solution and fire again.',
  guideSalvage:'Hostile unit destroyed. The Scavenger is recovering supplies for your combat inventory.',
  guideAlternative:'Select an alternative weapon. Specialized weapons have limited ammunition.',
  guideEquipment:'Open Tactical Stores.',
  guideRepair:'Use your armor repair kit.',
  guideShield:'Activate your defensive shield.',
  guideResupply:'Authorize emergency resupply. Continue firing while the transport approaches.',
  guideJump:'Jump to a higher firing position. You can fire after takeoff. Jump jets recharge after three turns.',
  mobilitySelect:'Select landing position.',
  mobilityJump:'Jump initiated.',
  mobilityHover:'Hover engaged.',
  mobilityLand:'Landing complete.',
  guideMobilityConsole:'Jump jets are online. Select Jump to open the mobility console.',
  guideMobilityMap:'Gold marks your position. Check the terrain and nearby units.',
  guideMobilityRidge:'Green terrain shows safe landings. Select the highlighted zone beyond the ridge.',
  guideMobilityShot:'Landing complete. You can still attack this turn. Engage the hostile unit.',
  guideMobilityWait:'Fire while the jump jets recharge.',
  guideMobilityReady:'Jump jets are ready. Open Jump and select Hover to gain height without moving forward.',
  guideMobilityIntro:'Jump jets allow you to reposition across the battlefield.',
  guideMobilityOpen:'Select Jump to begin.',
  guideMobilityMarkers:'Green markers indicate available landing positions.',
  guideMobilityDirection:'Use the directional controls to select a landing position.',
  guideMobilityTarget:'Select the highlighted position beyond the obstacle.',
  guideMobilityConfirm:'Confirm your destination to initiate the jump.',
  guideMobilityFire:'Landing complete. You may now adjust your aim and fire.',
  guideMobilityRecharge:'Jump jets require time to recharge.',
  guideMobilityHover:'Select Hover to gain temporary elevation without changing your position.',
  refitMaterials:'Recovery materials available. Allocate them among disabled units.',
  refitProgress:'Reconstruction in progress.',
  refitComplete:'Reconstruction complete. Unit returned to service.',
  refitIntro:'Each recovery material restores one reconstruction segment. You may allocate up to two materials per unit during each refit.',
  guideScout:'Hostile ground vehicle detected. Adjust your fire to engage the smaller target.',
  guideIdentify:'Identify friendly units by their green markers and hostiles by their faction insignia. Avoid neutral forces.',
  guideFinal:'Training assistance is complete. You are authorized to engage the remaining hostile forces.',
  tutorialComplete:'The colony has offered a combat chassis. Your Iron Orbit roster is ready.',
  chassisAcquired:'Combat chassis acquired.',
  newUnitAcquired:'New combat unit acquired. Available for deployment.',
  recommissionAvailable:'Strategic recovery materials available. Review salvage and recommissioning.',
  recommissionComplete:'Combat chassis recommissioned.',
  opportunityLost:'Opportunity lost. This operation cannot be repeated.',
  campaignVictory:'Commander, the sectors are secure. Iron Orbit has restored freedom to the worlds that called for our help. Outstanding work.',
  campaignLost:'Commander, all operational reserves have been lost. Iron Orbit can no longer continue this campaign. Operation terminated.' 
});

// Full recordings for common callouts; exact number segments fill the variable
// recovery and measurement fragments shared by generation and playback.
function combatVoicePhrases() {
  const phrases=[
    ...Object.values(modularFortressBriefings),...Object.values(modularFortressWarnings),
    'Computer online.', 'Deployment complete.', 'Friendly forces detected.', 'Neutral forces detected.', 'Atmosphere detected.', 'Vacuum detected.', 'Wind calm.',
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
  // Retain the six approved founding reports. Future faction combinations
  // need only the terminal and coordinating recordings for each new faction.
  const factions=Object.values(combatVoiceFactionNames);
  for(const name of factions)phrases.push(name+'.');
  phrases.push('Crimson Dominion and Obsidian Syndicate.','Crimson Dominion and Iron Marauders.',
    'Crimson Dominion and Helix Coalition.','Obsidian Syndicate and Iron Marauders.',
    'Obsidian Syndicate and Helix Coalition.','Iron Marauders and Helix Coalition.');
  for(let hp=0;hp<=25;hp++)phrases.push('Critical armor. '+combatVoiceNumber(hp)+' percent.');
  for(let speed=1;speed<=30;speed++)for(const direction of ['left','right'])
    phrases.push('Wind '+combatVoiceNumber(speed)+' kilometers per hour, moving '+direction+'.');
  for(let number=0;number<=100;number++)phrases.push(combatVoiceNumber(number));
  // Deployment environments and wind readings are currently bounded, but keep a
  // composable fallback for supported values beyond the full-phrase set.
  phrases.push('Gravity','Wind','Power','Kilometers per hour, moving left.','Kilometers per hour, moving right.');
  return [...phrases,...Object.values(sectorVoiceBriefings).flat(),...Object.values(sectorVoiceCallouts),...pendingKristinPhrases,...Object.values(reserveVoicePhrases),
    'Weapon power reduced.','Weapon power disrupted.','Weapon power restored.','Jump jets ready.',
    ...(typeof campaignObjectiveProfiles==='undefined'?[]:Object.values(campaignObjectiveProfiles)
      .slice(1).map(profile=>profile.order)),
    ...(typeof campaignObjectiveAlerts==='undefined'?[]:Object.values(campaignObjectiveAlerts))];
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
const combatVoiceSentences=new Set(combatVoicePhrases().filter(phrase=>phrase.endsWith('.')).map(combatVoiceKey));
const combatVoiceVocabulary=new Set(combatVoicePhrases().map(combatVoiceKey));

function combatVoiceSequence(text,available=key=>combatVoiceVocabulary.has(key)) {
  const words=combatVoiceKey(text).split(' ');
  const clips=[];
  for(let i=0;i<words.length;){
    let key, next;
    // Longest match preserves the phrasing of prerecorded sentences.
    for(let end=Math.min(words.length,i+12);end>i;end--){
      const phrase=words.slice(i,end).join(' ');
      if(available(phrase)){key=phrase;next=end;break;}
    }
    if(!key)throw Error('Missing Kristin phrase: '+words[i]);
    clips.push({key,gap:combatVoiceSentences.has(key) ? .13 : key.endsWith(' and') ? .075 : .035});
    i=next;
  }
  return clips;
}
