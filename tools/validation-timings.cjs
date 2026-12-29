'use strict';

const {execFileSync}=require('node:child_process');

const classifyStep=/^Classify complete diff/;
const checkoutStep=/^Run actions\/checkout|^Check out BUILD/;
const dependencyStep=/^Run actions\/setup-node|^Restore Playwright npm cache|^Install Playwright npm/;
const browserStep=/^Initialize containers|^Restore Chromium browser cache|^Prepare Chromium/;
const uploadStep=/^Run actions\/upload-artifact/;
const testStep=/^(Run focused|Verify |Validate |Exercise |Recover from |Compare title|Compare runtime|Release integrity|Render )/;

function seconds(start,end){
  const duration=(Date.parse(end)-Date.parse(start))/1000;
  return Number.isFinite(duration)&&duration>=0?duration:null;
}

function stepDuration(steps,pattern){
  const values=steps.filter(step=>pattern.test(step.name)&&step.conclusion!=='skipped')
    .map(step=>seconds(step.started_at,step.completed_at)).filter(value=>value!==null);
  return values.length?values.reduce((sum,value)=>sum+value,0)+'s':'—';
}

function timingTable(run,jobs,now){
  const started=run.run_started_at;
  const first=jobs.map(job=>job.started_at).filter(value=>value&&Date.parse(value)>=Date.parse(started)).sort()[0];
  const wall=seconds(started,now),queue=seconds(started,first);
  return [
    '## CI timing',
    '',
    'Wall clock through gate evaluation: '+(wall===null?'unavailable':wall+'s')+
      '. Time before first job started: '+(queue===null?'unavailable':queue+'s')+'.',
    '',
    '| Job | Result | Checkout | Classification | Dependencies | Browser prep | Browser source | Tests | Upload | Runner elapsed |',
    '| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |',
    ...jobs.filter(job=>job.steps?.length).map(job=>{
      const steps=job.steps;
      const executed=name=>steps.some(step=>step.name===name&&step.conclusion==='success');
      const browser=executed('Chromium browser cache hit')?'cache hit':
        executed('Chromium browser cache miss')?'cache miss':
        executed('Install Playwright npm package for image')?'preinstalled image':'—';
      const elapsed=seconds(job.started_at,job.completed_at??now);
      return '| '+[job.name.replaceAll('|','\\|'),job.conclusion??job.status,stepDuration(steps,checkoutStep),
        stepDuration(steps,classifyStep),stepDuration(steps,dependencyStep),stepDuration(steps,browserStep),
        browser,stepDuration(steps,testStep),stepDuration(steps,uploadStep),elapsed===null?'—':elapsed+'s'].join(' | ')+' |';
    }),
    '',
    'Runner durations overlap. Browser image initialization includes image pull and container startup when GitHub exposes that step.'
  ].join('\n');
}

function writeTimings(summary,outcome){
  const env=process.env;
  if(!env.GH_TOKEN||!env.GITHUB_RUN_ID)return;
  const route='repos/'+env.GITHUB_REPOSITORY+'/actions/runs/'+env.GITHUB_RUN_ID;
  const get=(path,...args)=>JSON.parse(execFileSync('gh',['api',path,...args],{
    encoding:'utf8',timeout:8000,maxBuffer:4*1024*1024,stdio:['ignore','pipe','pipe']
  }));
  try{
    const attempt=route+'/attempts/'+env.GITHUB_RUN_ATTEMPT;
    const run=get(attempt);
    // A failed-job rerun can reuse successful jobs from an earlier attempt.
    const jobs=get(route+'/jobs?filter=latest&per_page=100','--paginate','--slurp').flatMap(page=>page.jobs);
    summary(timingTable(run,jobs,new Date().toISOString()));
  }catch{
    const fallback=outcome.started?' Time since classification: '+Math.round((Date.now()-Number(outcome.started))/1000)+'s.':'';
    summary('GitHub job timings were unavailable.'+fallback);
  }
}

module.exports={timingTable,writeTimings};
