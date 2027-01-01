'use strict';

const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {classify,levels}=require('./validation-policy.cjs');
const {runStandard}=require('./validation-ci.cjs');

const node=(file,args=[],env={})=>execFileSync(process.execPath,[file,...args],{
  stdio:'inherit',env:{...process.env,...env}
});
const checkFiles=()=>['sw.js',...fs.readdirSync('js').filter(file=>file.endsWith('.js')).map(file=>'js/'+file)];

function validate(level){
  if(level==='auto'){
    const base=process.env.IRON_ORBIT_VALIDATION_BASE??'origin/main';
    console.log(JSON.stringify(classify(base,'worktree'),null,2));
    return;
  }
  if(!levels.includes(level))throw Error('Expected fast, standard, full or auto');
  const started=Date.now();
  for(const file of checkFiles())execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
  node('tools/dev.cjs',['integrity']);
  if(level==='full'){
    node('tools/dev.cjs',['campaign-content']);
    node('tools/dev.cjs',['test','all']);
    // The hosted full lane retains the Linux Electron and complete browser
    // matrix. Use workflow dispatch when those runners are required.
    console.log('Local full regressions complete. Dispatch Full CI for the hosted browser matrix and Linux Electron.');
  }else{
    // Standard already runs these in its gameplay suite.
    if(level==='fast'){
      node('tests/adaptive-soundtrack.cjs');
      node('tests/sound-effects.cjs');
    }
    node('tests/command-interface.cjs');
    node('tests/campaign-reserves.cjs');
    node('tests/combat-profiles.cjs');
    const browser='tests/emergency-resupply-browser.cjs';
    node(browser,[],{IRON_ORBIT_TRAINING_GUIDANCE:'1',IRON_ORBIT_BROWSER:'chromium'});
    if(level==='standard'){
      runStandard();
      for(const engine of ['chromium','webkit'])node(browser,[],{IRON_ORBIT_CAMPAIGN_STARTUP:'1',IRON_ORBIT_BROWSER:engine});
    }
  }
  console.log(level+' finished in '+((Date.now()-started)/1000).toFixed(1)+' seconds');
}

if(require.main===module)validate(process.argv[2]);
module.exports={validate};
