'use strict';

const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {versionOf}=require('./validation-policy.cjs');

const issueTitle='[Nightly Regression] Iron Orbit validation failure';

function reportText(sha,release,jobs,run){
  const failures=jobs.filter(job=>!['success','skipped',null].includes(job.conclusion));
  const detail=failures.flatMap(job=>{
    const steps=job.steps.filter(step=>step.conclusion==='failure').map(step=>step.name);
    return ['- ['+job.name+']('+job.html_url+') — '+(steps.join(', ')||job.conclusion)];
  });
  return 'Main: '+(sha?'`'+sha+'` · v'+release.version+' · BUILD '+release.build:'revision could not be resolved')+
    '\n\n'+(detail.length?detail.join('\n'):'- Full validation did not complete. See the run for diagnostics.')+
    '\n\n[Workflow run, logs and retained screenshots]('+run+'). Simulation logs include reproduction seeds where the test reports them.';
}

function run(){
  const env=process.env;
  const repository='repos/'+env.GITHUB_REPOSITORY;
  const request=(route,...args)=>execFileSync('gh',['api',repository+'/'+route,...args],{encoding:'utf8'});
  const pages=route=>JSON.parse(request(route,'--paginate','--slurp'));
  const write=(route,method,data)=>execFileSync('gh',['api',repository+'/'+route,'--method',method,'--input','-'],
    {input:JSON.stringify(data),encoding:'utf8'});
  const issues=pages('issues?state=open&per_page=100').flat();
  const active=issues.find(issue=>issue.title===issueTitle&&!issue.pull_request);
  const url=env.GITHUB_SERVER_URL+'/'+env.GITHUB_REPOSITORY+'/actions/runs/'+env.GITHUB_RUN_ID;
  const release=versionOf(fs.readFileSync('js/config.js','utf8'));
  if(env.TEST_RESULT==='success'){
    const body='The complete Full suite passed for `'+env.TESTED_SHA+'` · v'+release.version+
      ' · BUILD '+release.build+'. [Recovery run]('+url+').';
    fs.appendFileSync(env.GITHUB_STEP_SUMMARY,body+'\n');
    if(active){
      write('issues/'+active.number+'/comments','POST',{body});
      write('issues/'+active.number,'PATCH',{state:'closed',state_reason:'completed'});
    }
    return;
  }
  const jobs=pages('actions/runs/'+env.GITHUB_RUN_ID+'/jobs?filter=latest&per_page=100').flatMap(page=>page.jobs);
  const body=reportText(env.TESTED_SHA,release,jobs,url);
  fs.appendFileSync(env.GITHUB_STEP_SUMMARY,'## Nightly Full failed\n\n'+body+'\n');
  if(active)write('issues/'+active.number+'/comments','POST',{body});
  else{
    const labels=pages('labels?per_page=100').flat().map(label=>label.name);
    const available=['nightly-regression','regression','bug'].find(label=>labels.includes(label));
    write('issues','POST',{title:issueTitle,body,labels:available?[available]:[]});
  }
  process.exitCode=1;
}

if(require.main===module)run();
module.exports={reportText};
