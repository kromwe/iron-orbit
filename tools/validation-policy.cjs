'use strict';

const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const levels=['fast','standard','full'];
const workflow=/^(?:\.github\/|tools\/|tests\/)/;
const metadata=new Set(['index.html','sw.js','manifest.webmanifest','js/config.js','js/audio.js',
  'js/rendering.js','css/command.css','steam-deck/build-linux.sh','steam-deck/smoke-linux.cjs']);
const presentation={
  'js/campaign-progression.js':['refreshCampaignGuideHighlight','campaignGuideControl','campaignTutorialReadout'],
  'js/field-manual.js':null
};
const gameplay={
  'js/ai.js':['attackUtility','aiDifficulty','weaponArcPreference'],
  'js/combat.js':['weaponAvailable','weaponMountOffline','weaponConsumesAmmo','fireBlockReason'],
  'js/ground-vehicles.js':['groundVehicleWeapon','groundVehicleArmour'],
  'js/campaign-objectives.js':['campaignObjectiveReadout','campaignConvoyRoundsRemaining'],
  'js/supply.js':['resupplyAvailable','resupplyEligibility','emergencyResupplyAvailable']
};

function versionOf(source){
  const config=/const gameBuild = Object\.freeze\(\{([\s\S]*?)\}\);/.exec(source)?.[1]??'';
  const read=(key,pattern)=>new RegExp(key+": '("+pattern+")'").exec(config)?.[1];
  const version=read('version','[0-9.]+'),build=read('build','[0-9]{4}'),cache=read('cache','v[0-9]+');
  return {version,build,cache,worker:version&&cache?'iron-orbit-'+version.replaceAll('.','')+'-ipad-'+cache:''};
}

function normalizeStamp(file,text,stamp,previous){
  if(!stamp.version)return text;
  const v=stamp.version.replaceAll('.','\\.');
  const remove=(pattern,value)=>{text=text.replace(pattern,value);};
  if(file==='js/config.js'){
    remove(/(const gameBuild = Object\.freeze\(\{)([\s\S]*?)(\}\);)/,(_,start,body,end)=>
      start+body.replace(/^(  (?:version|build|commit|cache): )'[^']+'(,)$/gm,'$1\'<stamp>\'$2')+end);
    remove(new RegExp("(environmentAssetVersion = ')"+v+"(';)"),'$1<version>$2');
  }
  if(file==='sw.js'){
    remove(new RegExp("(const RELEASE = ')"+v+"(';)"),'$1<version>$2');
    if(stamp.build)remove(new RegExp("(const BUILD = ')"+stamp.build+"(';)"),'$1<build>$2');
    if(stamp.worker)text=text.replace("const CACHE = '"+stamp.worker+"';","const CACHE = '<cache>';");
    if(previous?.worker)text=text.replace("const PREVIOUS_CACHES = [\n  '"+previous.worker+"',","const PREVIOUS_CACHES = [");
    remove(/(const CHECKED_FILES = \{)([\s\S]*?)(\n\};)/,(_,start,body,end)=>
      start+body.replace(/^  ('\.\/[^']+': )'sha256-[A-Za-z0-9+/=]+'(,)$/gm,"  $1'<digest>'$2")+end);
  }
  if(['index.html','js/config.js','js/audio.js','js/rendering.js','css/command.css'].includes(file))
    remove(new RegExp("([?&]v=)"+v+"(?=[\"')&])","g"),'$1<version>');
  if(file==='index.html'){
    remove(/ integrity="sha256-[A-Za-z0-9+/=]+"/g,' integrity="<digest>"');
    remove(new RegExp("(IRON ORBIT // )"+v),"\$1<version>");
  }
  if(file==='manifest.webmanifest')remove(new RegExp('("name"\\s*:\\s*"IRON ORBIT )'+v+'(")'),'$1<version>$2');
  if(file.startsWith('steam-deck/')){
    remove(new RegExp(v+"(?=\\+build\\.|-SteamDeck|')",'g'),'<version>');
    if(stamp.build)remove(new RegExp('(build\\.)'+stamp.build+'(?=")','g'),'$1<build>');
  }
  return text;
}

function omitFunctions(body,names){
  for(const name of names){
    const pattern=new RegExp('^(?:async )?function '+name+'\\([^\\n]*\\) \\{[\\s\\S]*?^\\}', 'm');
    const compact=new RegExp('^(?:async )?function '+name+'\\([^\\n]*\\)\\{[\\s\\S]*?^\\}', 'm');
    body=body.replace(pattern,'FUNCTION '+name).replace(compact,'FUNCTION '+name);
  }
  return body;
}

// Compare the whole source after masking only bounded numeric mix values.
// Preserve cue names, routing, voice priorities, concurrency and all handlers.
const mixFiles=new Set(['js/audio.js','js/sound-effects.js','index.html']);
function normalizeMix(file,source){
  const mask=(pattern,min,max)=>source=source.replace(pattern,(match,prefix,value)=>
    Number(value)>=min&&Number(value)<=max ? prefix+'<mix>' : match);
  if(file==='index.html'){
    mask(/(<span id="(?:masterAudio|soundEffects|menuMusic|pauseMusic)Percent">)(0|[1-9]\d{0,2})(?=%<\/span>)/g,0,100);
    mask(/(<input id="(?:masterAudio|soundEffects|menuMusic|pauseMusic)Volume" type="range" min="0" max="100" value=")(0|[1-9]\d{0,2})(?=">)/g,0,100);
  }else if(file==='js/audio.js'){
    mask(/^(const soundtrackTrimDb = \{ice: )(-?(?:0|[1-9]\d?)(?:\.\d+)?)(?=\};$)/m,-12,12);
    mask(/(^function readMusicVolume\(\) \{\n(?:  .*\n)*?  return )(0|[1-9]\d{0,2})(?=;\n\})/m,0,100);
  }else if(file==='js/sound-effects.js'){
    mask(/(\b(?:master|effects):read\('(?:master|effects)',)(0|[1-9]\d{0,2})(?=\))/g,0,100);
    source=source.replace(/^  const levels=\{[^{}]*\};/m,block=>
      block.replace(/(:\[)(\d*\.\d+|\d+)(?=,\d+,\d+\])/g,
        (match,prefix,value)=>Number(value)<=2?prefix+'<gain>':match));
    source=source.replace(/^  const cueGains=\{[^{}]*\};/m,block=>
      block.replace(/('[a-z_]+\.[a-z0-9_]+':)(\d*\.\d+|\d+)(?=[,}])/g,
        (match,prefix,value)=>Number(value)<=2?prefix+'<gain>':match));
  }
  return source;
}

function compareFile(file,before,after,{base,head}){
  if(workflow.test(file))return ['full','validation or test infrastructure'];
  if(/\.md$/.test(file))return ['fast','documentation'];
  if(metadata.has(file)&&normalizeStamp(file,before,base)===normalizeStamp(file,after,head,base))
    return ['fast','routine version or integrity metadata'];
  if(mixFiles.has(file)&&before&&after){
    const left=normalizeStamp(file,before,base),right=normalizeStamp(file,after,head,base);
    if(left!==right&&normalizeMix(file,left)===normalizeMix(file,right))
      return ['fast','audio mix values only'];
  }
  if(file==='js/training-guidance.js')return ['fast','dedicated tutorial presentation'];
  if(file==='js/field-manual.js'){
    const prose=value=>value.replace(/(['"])(?:(?!\1)[^\\\n]|\\.)*\1/g,'<text>');
    if(prose(before)===prose(after))return ['fast','Field Manual wording only'];
  }
  if(file==='css/game.css'){
    const presentationOnly=value=>value.replace(/\/\* Only combat inputs dim\.[\s\S]*?(?=#match \.ballistic-console #combatReadouts:has)/,'<tutorial styling>');
    if(presentationOnly(before)===presentationOnly(after))return ['fast','isolated tutorial styling'];
  }
  if(presentation[file]&&omitFunctions(before,presentation[file])===omitFunctions(after,presentation[file]))
    return ['fast','presentation-only functions in a shared script'];
  if(gameplay[file]&&omitFunctions(before,gameplay[file])===omitFunctions(after,gameplay[file]))
    return ['standard','bounded gameplay functions'];
  if(/^assets\/audio\//.test(file)||/^voice-masters\//.test(file))
    return ['standard','voice or audio content'];
  return ['full','unclassified or shared behavior'];
}

function decide(changes,stamps,requested=[]){
  let tier='fast';
  const reasons=[];
  for(const {file,before,after,status} of changes){
    const [risk,reason]=status==='M'||status==='A'&&file==='js/training-guidance.js'||
      status==='A'&&/\.md$/.test(file)?compareFile(file,before,after,stamps):['full','deleted, moved or unrecognized file'];
    if(levels.indexOf(risk)>levels.indexOf(tier))tier=risk;
    if(!reasons.some(entry=>entry.risk===risk&&entry.reason===reason))reasons.push({risk,reason,file});
  }
  for(const level of requested)
    if(levels.indexOf(level)>levels.indexOf(tier)){
      tier=level;reasons.push({risk:level,reason:'explicit escalation'});
    }
  return {tier,reasons:reasons.length?reasons:[{risk:tier,reason:'no changed files'}]};
}

// A sparse CI checkout still inventories every changed path. Only load blobs
// when the policy actually compares source or generated release metadata.
function comparesSource(file,status){
  return status==='M'&&(metadata.has(file)||mixFiles.has(file)||Object.hasOwn(presentation,file)||
    Object.hasOwn(gameplay,file)||file==='css/game.css');
}

const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:24*1024*1024,
  stdio:['ignore','pipe','pipe']});
function readSnapshot(ref,file){return ref==='worktree'?fs.readFileSync(file,'utf8'):git('show',ref+':'+file);}
function classify(base,head,requested=[]){
  try{
    if(!base||!head)throw Error('missing full diff endpoints');
    git('rev-parse','--verify',base+'^{commit}');
    if(head!=='worktree')git('rev-parse','--verify',head+'^{commit}');
    const fields=git('diff','--no-renames','--name-status','-z',base,...(head==='worktree'?[]:[head]),'--').split('\0');
    fields.pop();
    if(fields.length%2)throw Error('incomplete diff');
    const changes=[];
    for(let i=0;i<fields.length;i+=2){
      const [status,file]=fields.slice(i,i+2);
      if(!file)throw Error('missing diff path');
      const compare=comparesSource(file,status);
      changes.push({status,file,before:compare?readSnapshot(base,file):'',
        after:compare?readSnapshot(head,file):''});
    }
    if(head==='worktree')for(const file of git('ls-files','--others','--exclude-standard','-z').split('\0').filter(Boolean))
      changes.push({file,status:'A',before:'',after:''});
    const stamps={base:versionOf(readSnapshot(base,'js/config.js')),head:versionOf(readSnapshot(head,'js/config.js'))};
    if(!stamps.base.version||!stamps.head.version)throw Error('unreadable release metadata');
    return {...decide(changes,stamps,requested),stamp:stamps.head};
  }catch(error){
    return {tier:'full',reasons:[{risk:'full',reason:'Full diff unavailable: '+error.message}]};
  }
}

if(require.main===module){
  const [base,head,...requested]=process.argv.slice(2);
  console.log(JSON.stringify(classify(base,head,requested)));
}
module.exports={classify,decide,versionOf,levels};
