'use strict';

const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const {classify,levels,versionOf}=require('./validation-policy.cjs');
const {writeTimings}=require('./validation-timings.cjs');

const full=['regression','browser','campaign-artwork','viewport-layout','orbital-ui','modular-fortresses','linux-electron-smoke'];
const lanes={fast:[],standard:['standard'],full};
const standardTests=['asset-loading','tactical-ai','ground-vehicles','campaign-objectives',
  'sector-campaign','turn-rotation','adaptive-soundtrack','sound-effects'];
const coverage={
  fast:'Syntax, release integrity, asset references, soundtrack and effects, controller, reserve, Field Manual and focused Chromium training.',
  standard:'Fast plus gameplay, campaign, collisions, audio and Campaign save/resume in Chromium and WebKit.',
  full:'Complete configured unit and campaign suite, voice bank validation, Chromium and WebKit browser and viewport matrices, fortress scenarios and Linux Electron.'
};

function summary(text){
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,text+'\n');
  console.log(text);
}

function gate(results){
  const {risk,tier,stamp,started}=results.classify?.outputs??{};
  const valid=results.classify?.result==='success'&&levels.includes(tier)&&levels.includes(risk)&&
    levels.indexOf(tier)>=levels.indexOf(risk)&&/^v[\d.]+ · BUILD \d{4}$/.test(stamp)&&
    /^\d{10,}$/.test(started)&&Number(started)<=Date.now();
  if(!valid)return {valid:false,passed:false,failures:['Invalid or missing classification']};
  const chosen=new Set(['training',...lanes[tier]]);
  const failures=['training','standard',...full].flatMap(job=>{
    const expected=chosen.has(job)?'success':'skipped';
    const actual=results[job]?.result??'missing';
    return actual===expected?[]:[job+' expected '+expected+' and reported '+actual];
  });
  return {valid,passed:failures.length===0,failures,tier,stamp,started};
}

function select(base){
  const labels=process.env.GITHUB_EVENT_PATH?
    (JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH,'utf8')).pull_request?.labels??[]):[];
  const risk=classify(base,'HEAD',[process.env.REQUESTED,...labels.map(label=>
    /^validation:(fast|standard|full)$/.exec(label.name)?.[1])]);
  const rollout=process.env.TIERED_GATE!=='enabled'&&risk.tier!=='full';
  const tier=rollout?'full':risk.tier;
  const release=risk.stamp??versionOf(fs.readFileSync('js/config.js','utf8'));
  const stamp='v'+release.version+' · BUILD '+release.build;
  fs.appendFileSync(process.env.GITHUB_OUTPUT,
    'risk='+risk.tier+'\ntier='+tier+'\nstamp='+stamp+'\nstarted='+Date.now()+'\n');
  summary('## '+stamp+' · '+tier.toUpperCase()+
    '\n\n'+risk.reasons.map(item=>'- '+item.reason+(item.file?' ('+JSON.stringify(item.file)+')':'')).join('\n')+
    (rollout?'\n- Full remains active until the existing required checks are mapped to the aggregate gate.':'')+
    '\n\n'+coverage[tier]);
}

function runStandard(){
  for(const test of standardTests){
    const result=spawnSync(process.execPath,['tests/'+test+'.cjs'],{stdio:'inherit'});
    if(result.status!==0)throw result.error??Error(test+' failed');
  }
}

if(require.main===module){
  const [command,base]=process.argv.slice(2);
  if(command==='classify')select(base);
  else if(command==='standard-unit')runStandard();
  else if(command==='gate'){
    const results=JSON.parse(process.env.RUN_RESULTS);
    const outcome=gate(results);
    const {tier,stamp,started,passed,failures}=outcome;
    const url=process.env.GITHUB_SERVER_URL+'/'+process.env.GITHUB_REPOSITORY+'/actions/runs/'+process.env.GITHUB_RUN_ID;
    summary('## '+(stamp??'Iron Orbit validation')+' · '+(passed?'PASSED':'FAILED')+
      '\n\n'+(coverage[tier]??'Tier could not be verified.')+
      '\n\n'+(tier==='full'?'Deferred coverage: none.':
        'Deferred to nightly Full: '+coverage.full)+
      '\n\n'+(started?'Elapsed '+((Date.now()-Number(started))/60000).toFixed(1)+' minutes.\n\n':'')+
      Object.entries(results).map(([job,value])=>'- '+job+' — '+value.result).join('\n')+
      (failures.length?'\n\n'+failures.map(failure=>'- '+failure).join('\n'):'')+
      '\n\n[Workflow logs and artifacts]('+url+')');
    writeTimings(summary,outcome);
    process.exitCode=passed?0:1;
  }else throw Error('Expected classify, standard-unit or gate');
}

module.exports={gate,runStandard};
