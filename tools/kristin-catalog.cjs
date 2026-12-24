'use strict';

const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const worldPronunciation=require('./kristin-pronunciation.json');
const numerals={I:'one',II:'two',III:'three',IV:'four',V:'five',VI:'six',VII:'seven',VIII:'eight',IX:'nine',X:'ten'};
const normalize=text=>text.toLowerCase().trim().replace(/\s+/g,' ');

function voiceInventory({sectors,factions,phrases,briefings,callouts,number,key,briefingChoices,pronunciation=worldPronunciation}){
  const recordings=new Map(), destinations=new Map(), factionNames=new Map();
  function add(display,spoken,category,reference){
    const id=key(spoken);
    const existing=recordings.get(id);
    if(existing){
      if(normalize(existing.spoken)!==normalize(spoken))throw Error('Conflicting spoken text for '+id);
      if(!existing.sources.includes(reference))existing.sources.push(reference);
      return id;
    }
    recordings.set(id,{display,spoken,category,sources:[reference]});
    return id;
  }
  const authored=new Map(Object.entries(briefings).flatMap(([category,variants])=>variants.map(text=>[text,category])));
  const strategic=new Set(Object.values(callouts));
  const grammar=new Set(Array.from({length:101},(_,value)=>number(value)));
  for(const phrase of phrases){
    const category=authored.has(phrase)?'briefings':strategic.has(phrase)?'strategic':
      /^Planet /i.test(phrase)?'names':/^Wind |^Gravity |^Kilometers |Atmosphere detected|Vacuum detected|^Wind$|^Gravity$/i.test(phrase)?'environment':
      grammar.has(phrase)||
      /^(?:Point|Hundred|Percent\.|Gee\.)$/.test(phrase)?'grammar':
      /recover|restored|refit|capacity|repair kit|power cell/i.test(phrase)?'logistics':'core';
    add(phrase,phrase,category,authored.has(phrase)?'briefing:'+authored.get(phrase):'voice-clips.js');
  }
  for(const {id,name} of factions){
    const end=add(name+'.',name+'.','factions','faction:'+id);
    const lead=add(name+' and',name+' and','factions','faction:'+id);
    recordings.get(end).category='factions';
    factionNames.set(id,{end,lead});
  }
  for(const sector of sectors){
    for(const stage of sector.stages){
      for(const site of stage.sites){
        const id=[sector.id,stage.system,site.id].join('/');
        const noun=site.kind==='moon'?'Moon':'Planet';
        const expanded=site.name.replace(/\b([IVX]+)$/, (value,roman)=>numerals[roman]??value)
          .replace(/-?(\d+)\b/g,(_,n)=>' '+number(Number(n)));
        const spokenName=pronunciation[id]??expanded;
        const display=noun+' '+site.name+'.', spoken=noun+' '+spokenName+'.';
        const designation=add(display,spoken,'names',id);
        if(spokenName!==site.name){
          const record=recordings.get(designation);
          (record.pronunciation??={})[id]=spokenName;
        }
        const previous=destinations.get(id);
        if(previous&&(previous.key!==designation||previous.name!==site.name))throw Error('Conflicting designation for '+id);
        destinations.set(id,{name:site.name,key:designation});
        const choices=briefingChoices?.(site)??briefings[site.brief]?.map(text=>({text}));
        if(!choices?.length)throw Error('Missing briefing category '+site.brief+' for '+id);
        for(const {text} of choices)add(text,text,'briefings',sector.id+'/'+stage.id);
      }
    }
  }
  return {recordings:Object.fromEntries(recordings),destinations:Object.fromEntries(destinations),factions:Object.fromEntries(factionNames)};
}

function campaignVoiceInventory(){
  const scope=vm.createContext({location:{search:''},URLSearchParams});
  for(const file of ['config','campaign-content','force-registry','campaign-mission-art','campaign-objectives','voice-clips']){
    vm.runInContext(fs.readFileSync(path.join(root,'js',file+'.js'),'utf8'),scope,{filename:file});
  }
  const originals=vm.runInContext(`({
    sectors:campaignGalaxy.sectors,
    factions:phase3Forces.factions
      .map(({id,name})=>({id,name})),
    phrases:combatVoicePhrases(),briefings:sectorVoiceBriefings,callouts:sectorVoiceCallouts,
    number:combatVoiceNumber,key:combatVoiceKey,briefingChoices:missionVoiceChoices
  })`,scope);
  const library=require('../assets/campaign/sector-story-library-01.json');
  const sectors=[...originals.sectors,...library.sectors];
  scope.operations=sectors.flatMap(sector=>sector.stages.flatMap(stage=>stage.operation?[stage.operation]:[]));
  const requirements=vm.runInContext('operations.map(operation=>campaignObjectiveRequirement(campaignObjectiveRules(operation))).filter(Boolean)',scope);
  // Keep published masters and bank ranges addressable while the game uses the replacement lines.
  const retiredRescueLines=[
    'Protect at least one disabled mech and eliminate the attackers.',
    'At least one disabled friendly mech must survive.'
  ];
  return {...voiceInventory({...originals,sectors,phrases:[...originals.phrases,...new Set(requirements),...retiredRescueLines]}),
    missionBriefings:vm.runInContext('campaignBriefingVoiceManifest()',scope)};
}

if(require.main===module)console.log(JSON.stringify(campaignVoiceInventory()));
module.exports={voiceInventory,campaignVoiceInventory};
