'use strict';

let balanceLabEncounter=null;
let lastBalanceLabEncounter=null;
let balanceLabDraft=officialCombatBalance;
const balancePresetKey='ironOrbit.dev.balancePresets.1';

function validateBalanceConfig(input) {
  function read(source,defaultValue,path){
    if(path==='factions'){
      if(!source||typeof source!=='object'||Array.isArray(source))throw Error('Faction profiles must be an object.');
      return Object.fromEntries(Object.entries(source).map(([id,value])=>{
        if(!Object.hasOwn(officialCombatBalance.factions,id)&&
           (typeof phase3Forces==='undefined'||!phase3Forces.faction(id)))throw Error('Unknown faction '+id);
        return [id,read(value,'irregular','factions.'+id)];
      }));
    }
    if(path==='arcade.weapons'){
      if(!source||typeof source!=='object'||Array.isArray(source))throw Error('Weapon multipliers must be an object.');
      const values={};
      for(const [key,value] of Object.entries(source)){
        const [id,slot]=key.split('/');
        if(!/^[a-z]+\/[0-4]$/.test(key)||!Object.hasOwn(officialCombatBalance.arcade.mechs,id)||
          +slot>=officialCombatBalance.arcade.mechs[id].cooldown.length||!Number.isFinite(value)||value<0||value>3)
          throw Error('Invalid weapon multiplier '+key);
        values[key]=value;
      }
      return values;
    }
    if(typeof defaultValue==='number'){
      const behavior=path.startsWith('behavior.');
      const limits=behavior?(path.endsWith('.variation')?[0,12]:
        path.endsWith('.coordination')||path.endsWith('.aggression')?[0,12]:
        path.endsWith('.range')||path.endsWith('.ew')?[0,1]:[0,1.5]):
        path.includes('.cooldown')?[1,12]:path.endsWith('.armour')&&!path.includes('equipment')?[.25,3]:
        path.endsWith('.attack')?[1,250]:path.endsWith('.candidates')?[8,80]:
        /weights/i.test(path)||path.includes('intensity')||path.includes('.profiles.')?[0,100]:
        path.includes('orbital')||path.includes('refitBeacon')||path.includes('equipment')||path.includes('salvageChance')||
        path.includes('lowArmour')||['arcade.formation.variety','arcade.formation.duplicates'].includes(path)||path.includes('salvage.armour')?[0,1]:
        path.includes('.error.')?[0,30]:path.endsWith('targetMemory')?[0,250]:
        path.startsWith('boss.')||path.includes('.battle')||path.includes('.seat')?[defaultValue,defaultValue]:
        path==='arcade.formation.heavy'||path.endsWith('.electronicWarfare')?[0,1]:[0,5];
      const integral=/cooldown|candidates|formation\.heavy|electronicWarfare/.test(path);
      if(!Number.isFinite(source)||source<limits[0]||source>limits[1]||(integral&&!Number.isInteger(source)))
        throw Error('Invalid value for '+path);
      if(path.startsWith('arcade.salvage.armour.')&&source>.30)throw Error('Armour salvage may not exceed 30%.');
      if(path.startsWith('arcade.intensity.strength.')&&source>1)throw Error('Intensity strength must be between zero and one.');
      return source;
    }
    if(typeof defaultValue==='string'){
      if(path.startsWith('factions.')?Object.hasOwn(officialCombatBalance.doctrines,source):source===defaultValue)return source;
      throw Error('Invalid value for '+path);
    }
    if(Array.isArray(defaultValue)){
      if(!Array.isArray(source)||source.length!==defaultValue.length)throw Error('Invalid array at '+path);
      return defaultValue.map((value,index)=>read(source[index],value,path+'.'+index));
    }
    if(!source||typeof source!=='object'||Array.isArray(source)||Object.keys(source).length!==Object.keys(defaultValue).length)
      throw Error('Invalid settings at '+(path||'the root'));
    return Object.fromEntries(Object.entries(defaultValue).map(([key,value])=>
      [key,read(source[key],value,path?path+'.'+key:key)]));
  }
  const settings=read({...input,
    doctrines:{militia:officialCombatBalance.doctrines.militia,...input?.doctrines},
    behavior:input?.behavior??officialCombatBalance.behavior},officialCombatBalance,'');
  const {shared,arcade:rules}=settings;
  const weighted=[...rules.ai.profiles,rules.intensity.opening,rules.intensity.early,
    rules.intensity.established,rules.intensity.postFortress,rules.salvage.weights,rules.salvage.emergencyWeights];
  if(weighted.some(weights=>weights.reduce((total,weight)=>total+weight,0)<=0)||
      Object.values(rules.salvage.armour).some(([min,max])=>min>max)||
      Object.values(shared.equipment).reduce((total,chance)=>total+chance,0)>1||
      shared.salvageChance[0]>shared.salvageChance[2]||
      Object.values(rules.intensity).slice(0,4).some(weights=>weights.slice(0,4).every(weight=>weight===0))||
      Object.values(settings.doctrines).some(doctrine=>doctrine.weights.slice(0,2).some(weight=>weight<=0)))
    throw Error('Invalid ranges or probability weights.');
  return freezeCombatBalance(settings);
}

function balanceConfigDiff(settings,path='',defaults=officialCombatBalance,result=[]){
  for(const [key,value] of Object.entries(settings)){
    const field=path?path+'.'+key:key;
    if(value&&typeof value==='object')balanceConfigDiff(value,field,defaults?.[key],result);
    else if(value!==defaults?.[key])result.push(field+': '+String(defaults?.[key]??'default')+' → '+value);
  }
  return result;
}

function parseLabEncounter(){
  const battle=+$('balanceBattle').value,seed=+$('balanceSeed').value,biome=$('balanceBiome').value;
  const formation=$('balanceFormation').value.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const settings=validateBalanceConfig(JSON.parse($('balanceJSON').value));
  if(!Number.isInteger(battle)||battle<1||battle>999||!Number.isInteger(seed)||seed<0||seed>0xffffffff||
    (biome&&!arcadeBiomes.includes(biome)))throw Error('Enter a valid battle, seed and biome.');
  if(formation.length){
    const eligible=formation.every(id=>Object.hasOwn(settings.arcade.mechs,id));
    const boss=battle>=9&&battle%5===4;
    const required=encounterMechCount('arcade',battle);
    const compatible=eligible&&selectArcadeFormation({level:battle,count:required,
      factions:[phase3Forces.factions[0].id],boss,forced:formation,balance:settings,random:()=>.5})?.intensity===null;
    if(battle%5===0||!compatible)throw Error('The formation must match the battle count, unlocks and weight limits.');
  }
  return {battle,seed,biome,formation,settings,chassis:+$('balanceChassis').value};
}

function runBalanceLabEncounter(encounter){
  if(inMatch||menuCombatProfile()!=='development')return false;
  const random=Math.random;
  let seed=encounter.seed;
  try{
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
    labBattleBalance=encounter.settings;
    balanceLabEncounter=lastBalanceLabEncounter=encounter;
    arcade=createArcadeRun();
    arcade.lab=true;
    campaign=null;round=encounter.battle;
    arcade.recent=arcadeBiomes.filter(world=>world!==encounter.biome).slice(0,Math.min(4,arcadeCycle(round)-1));
    $('mode').value='arcade';$('chassis').value=String(encounter.chassis);
    deploy(false,'arcade');
    return true;
  }finally{Math.random=random;}
}

let balanceDiffPage=0,balanceDiffLines=[];
function showBalanceDiffPage(){
  const perPage=4,pages=Math.max(1,Math.ceil(balanceDiffLines.length/perPage));
  $('balanceDiff').textContent=balanceDiffLines.slice(balanceDiffPage*perPage,(balanceDiffPage+1)*perPage).join('\n');
  $('balanceDiffNext').hidden=pages===1;
  $('balanceDiffNext').textContent='NEXT CHANGES · '+(balanceDiffPage+1)+' / '+pages;
  $('balanceDiffNext').onclick=()=>{
    balanceDiffPage=(balanceDiffPage+1)%pages;
    showBalanceDiffPage();
  };
}

function showBalanceDraft(settings){
  balanceLabDraft=settings;
  $('balanceJSON').value=JSON.stringify(settings,null,2);
  const changes=balanceConfigDiff(settings);
  balanceDiffLines=changes.length?changes:['Official defaults'];
  balanceDiffPage=0;
  showBalanceDiffPage();
}

function balancePresetList(){
  try{
    const entries=JSON.parse(localStorage.getItem(balancePresetKey)??'[]');
    return new Map(Array.isArray(entries)?entries.slice(0,20).filter(entry=>
      Array.isArray(entry)&&typeof entry[0]==='string'&&entry.length===2):[]);
  }catch{return new Map();}
}

function bindBalanceLab(){
  const status=$('balanceStatus');
  $('balanceFormation').title=Object.keys(officialCombatBalance.arcade.mechs)
    .map(id=>unitDisplayName(id)+' ('+id+')').join(', ');
  const attempt=callback=>()=>{try{callback();}catch(error){status.textContent=error.message;}};
  $('openBalanceLab').onclick=()=>{
    if(menuCombatProfile()!=='development')return;
    showBalanceDraft(balanceLabDraft);
    $('balanceRepeat').disabled=!lastBalanceLabEncounter;
    showCommandScreen('commandBalanceLab','balanceBattle');
  };
  for(const biome of arcadeBiomes)$('balanceBiome').add(new Option(biome,biome));
  types.forEach(([name],index)=>$('balanceChassis').add(new Option(name,index)));
  $('balanceValidate').onclick=attempt(()=>{
    showBalanceDraft(validateBalanceConfig(JSON.parse($('balanceJSON').value)));
    status.textContent='Configuration validated.';
  });
  $('balanceDefaults').onclick=()=>{showBalanceDraft(officialCombatBalance);status.textContent='Official defaults restored.';};
  $('balanceStart').onclick=attempt(()=>{const encounter=parseLabEncounter();showBalanceDraft(encounter.settings);runBalanceLabEncounter(encounter);});
  $('balanceRepeat').onclick=attempt(()=>{if(lastBalanceLabEncounter)runBalanceLabEncounter(lastBalanceLabEncounter);});
  $('balanceSave').onclick=attempt(()=>{
    const name=$('balancePreset').value.trim();
    const presets=balancePresetList();
    if(!name||name.length>40||presets.size>=20&&!presets.has(name))throw Error('Enter a preset name or replace an existing preset.');
    presets.set(name,validateBalanceConfig(JSON.parse($('balanceJSON').value)));
    localStorage.setItem(balancePresetKey,JSON.stringify([...presets]));
    status.textContent='Preset saved.';
  });
  $('balanceLoad').onclick=attempt(()=>{
    const preset=balancePresetList().get($('balancePreset').value.trim());
    if(!preset)throw Error('No preset with that name.');
    showBalanceDraft(validateBalanceConfig(preset));status.textContent='Preset loaded.';
  });
  $('balanceExport').onclick=attempt(()=>{
    const settings=validateBalanceConfig(JSON.parse($('balanceJSON').value));
    const link=document.createElement('a');
    const url=URL.createObjectURL(new Blob([JSON.stringify(settings,null,2)],{type:'application/json'}));
    link.href=url;link.download='iron-orbit-balance.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),5000);
    status.textContent='Configuration exported.';
  });
  $('balanceImport').onchange=async ()=>{
    const file=$('balanceImport').files[0];
    if(!file)return;
    try {
      if(file.size>65536)throw Error('Configuration exceeds 64 KiB.');
      showBalanceDraft(validateBalanceConfig(JSON.parse(await file.text())));
      status.textContent='Configuration imported.';
    }catch(error){status.textContent=error.message;}
    finally{$('balanceImport').value='';}
  };
}
