'use strict';
const assert=require('node:assert/strict');
const {decide,versionOf,classify}=require('../tools/validation-policy.cjs');

const stamp=(version,build,cache)=>versionOf(`const gameBuild = Object.freeze({
  version: '${version}',
  build: '${build}',
  commit: '${'a'.repeat(40)}',
  cache: '${cache}',
});`);
const stamps={base:stamp('2.23.0.4','0180','v179'),head:stamp('2.23.0.5','0181','v180')};
const change=(file,before,after,status='M')=>({file,before,after,status});
const tutorial=change('js/training-guidance.js','const height=20;','const height=24;');
const ai=change('js/ai.js','function attackUtility(unit) {\n  return 1;\n}\n',
  'function attackUtility(unit) {\n  return 2;\n}\n');
const terrain=change('js/terrain.js','function ground(){}','function ground(x){}');
const worker=stamp=>`const CACHE = '${stamp.worker}';
const PREVIOUS_CACHES = [
${stamp===stamps.head?"  '"+stamps.base.worker+"',\n":''}  'older',
];
const RELEASE = '${stamp.version}';
const BUILD = '${stamp.build}';
const CHECKED_FILES = {
  './index.html': 'sha256-${stamp.build}abcdef=',
};
fetch(event.request);
`;
const effects='js/sound-effects.js';
const defaults="  const preferences={master:read('master',100),effects:read('effects',50)};";
const balance=change(effects,defaults,defaults.replace('50','19'));
const ice=change('js/audio.js','const soundtrackTrimDb = {ice: 4};','const soundtrackTrimDb = {ice: 6.5};');
const slider='<span id="soundEffectsPercent">50%</span>\n<input id="soundEffectsVolume" type="range" min="0" max="100" value="50">';
const levels='  const levels={\n    weapons:[.75,5,3]\n  };';
const cues="  const cueGains={'damage.metal_impact':.48};";
const music="function readMusicVolume() {\n  try {\n    read();\n  } catch {}\n  return 30;\n}";
for(const edit of [
  balance,ice,change('index.html',slider,slider.replaceAll('50','19')),
  change(effects,levels,levels.replace('.75','0')),
  change(effects,cues,cues.replace('.48','1.2')),
  change('js/audio.js',music,music.replace('30','40'))
])assert.equal(decide([edit],stamps).tier,'fast',edit.after);
for(const edit of [
  {...balance,after:defaults.replace('50','101')},
  {...balance,after:balance.after+'\nstartPlayback();'},
  {...balance,status:'D'}, {...ice,after:ice.after.replace('6.5','13')},
  change('index.html',slider,slider.replace('max="100"','max="90"')),
  change(effects,levels,levels.replace('5,3','6,4')),
  change(effects,cues,cues.replace('metal_impact','new_sound')),
  change(effects,cues,cues.replace('.48','2.1')),
  change('js/audio.js','source.loop=true;','source.loop=false;'),
  change('js/command.js',"emitSound('interface.deployment_confirmation');",'')
])assert.equal(decide([balance,edit],stamps).tier,'full',edit.after);
assert.equal(decide([balance,ai],stamps).tier,'standard');
assert.equal(decide([balance],stamps,['full']).tier,'full');
assert.equal(decide([change('assets/audio/ice.wav','a','b')],stamps).tier,'standard');

assert.equal(decide([tutorial],stamps).tier,'fast');
assert.equal(decide([ai],stamps).tier,'standard');
assert.equal(decide([tutorial,ai],stamps,['fast']).tier,'standard');
assert.equal(decide([tutorial,ai,terrain],stamps).tier,'full');
assert.equal(decide([tutorial],stamps,['full']).tier,'full');
assert.equal(decide([change('tools/validation-policy.cjs','','new','A')],stamps).tier,'full');
assert.equal(decide([change('tests/sample.cjs','a','b')],stamps).tier,'full');
assert.equal(decide([change('new-feature.js','','code','A')],stamps).tier,'full');
assert.equal(decide([change('assets/images/example.webp','a','b')],stamps).tier,'full');
assert.equal(decide([change('sw.js',worker(stamps.base),worker(stamps.head))],stamps).tier,'fast');
assert.equal(decide([change('sw.js',worker(stamps.base),worker(stamps.head).replace('fetch(event.request)','fetch("other")'))],stamps).tier,'full');
assert.equal(decide([change('index.html','<i x="2.23.0.4"></i>','<i x="2.23.0.5"></i>')],stamps).tier,'full');
const presentation=change('js/campaign-progression.js','function campaignGuideControl(step){\n  return 1;\n}\n',
  'function campaignGuideControl(step){\n  return 2;\n}\n');
assert.equal(decide([presentation],stamps).tier,'fast');
assert.equal(decide([{...presentation,after:presentation.after+'advanceCampaignTraining();'}],stamps).tier,'full');
assert.equal(classify('missing-test-ref','HEAD').tier,'full');
console.log('Fast, Standard and Full risk selection, stamp normalization, mixed edits, escalation and fail-closed cases passed.');

const {gate}=require('../tools/validation-ci.cjs');
for(const tier of ['fast','standard','full']){
  const classify={result:'success',outputs:{risk:tier,tier,stamp:'v2.23.0.5 · BUILD 0181',started:String(Date.now())}};
  const result=(state='success')=>({result:state});
  const jobs={classify,training:result(),standard:result(tier==='standard'?'success':'skipped')};
  for(const job of ['regression','browser','campaign-artwork','viewport-layout','orbital-ui','modular-fortresses','linux-electron-smoke'])
    jobs[job]=result(tier==='full'?'success':'skipped');
  assert.equal(gate(jobs).passed,true);
  for(const status of ['skipped','failure','cancelled','missing']){
    assert.equal(gate({...jobs,training:result(status)}).passed,false);
  }
  assert.equal(gate({...jobs,classify:{result:'failure',outputs:classify.outputs}}).valid,false);
  assert.equal(gate({...jobs,classify:{...classify,outputs:{...classify.outputs,tier:'invalid'}}}).valid,false);
  if(tier==='full')assert.equal(gate({...jobs,browser:result('skipped')}).passed,false);
}

const {timingTable}=require('../tools/validation-timings.cjs');
const start='2026-01-01T12:00:00Z',early='2026-01-01T12:00:10Z',done='2026-01-01T12:00:30Z';
const step=(name,started_at=early,completed_at=done)=>({name,started_at,completed_at,conclusion:'success'});
const timings=timingTable({run_started_at:start},[
  {name:'classify',started_at:early,completed_at:done,conclusion:'success',steps:[
    step('Run actions/checkout@v5',early,'2026-01-01T12:00:15Z'),
    step('Classify complete diff','2026-01-01T12:00:15Z')
  ]},
  {name:'training',started_at:early,completed_at:done,conclusion:'success',steps:[
    {...step('Chromium browser cache hit'),conclusion:'skipped'},
    step('Chromium browser cache miss',early,early),
    step('Prepare Chromium'),
    step('Run focused training',early,done),
    step('Run actions/upload-artifact@v6',done,done)
  ]}
],done);
assert.match(timings,/Wall clock through gate evaluation: 30s\. Time before first job started: 10s/);
assert.match(timings,/classify \| success \| 5s \| 15s/);
assert.match(timings,/cache miss \| 20s \| 0s/);
