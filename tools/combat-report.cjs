'use strict';

const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {galaxies}=require('./combat-matrix.cjs');
const tiers=['LOW','MODERATE','HIGH','SEVERE','EXTREME'];
const count=(rows,predicate)=>rows.filter(predicate).length;
const won=row=>row.outcome==='victory';
const early=row=>row.outcome==='defeat'&&row.rounds===1;
const key=row=>[row.seed,row.chassis,row.id].join(':');

function load(dir,candidate){
  const seen=new Set();
  return galaxies.flatMap((seed,index)=>{
    const file=path.join(dir,index+'.rows');
    const rows=fs.readFileSync(file,'utf8').trim().split('\n').map(line=>JSON.parse(line));
    for(const row of rows){
      assert.equal(row.seed,seed,file);
      assert.equal(Boolean(row.candidate),candidate,file);
      assert.ok(!seen.has(key(row)),key(row));
      assert.ok(tiers.includes(row.threat),row.threat);
      assert.ok(['victory','defeat','unresolved'].includes(row.outcome),row.outcome);
      seen.add(key(row));
    }
    if(!candidate){
      const reference=rows.filter(r=>r.chassis===0).map(r=>r.id);
      assert.ok(reference.length>0);
      for(let t=1;t<6;t++)assert.deepEqual(rows.filter(r=>r.chassis===t).map(r=>r.id),reference);
      assert.equal(rows.length,6*reference.length);
    }
    return rows;
  });
}

function summarize(rows){
  const result={};
  for(const group of [...new Set(rows.map(r=>r.group))].sort()){
    const groupRows=rows.filter(r=>r.group===group);
    for(const tier of [...tiers,'ALL']){
      const sample=groupRows.filter(r=>tier==='ALL'||r.threat===tier);
      if(!sample.length)continue;
      const durations=sample.filter(won).map(r=>r.rounds).sort((a,b)=>a-b);
      const n=durations.length;
      result[group+' / '+tier]={
        trials:sample.length,wins:n,losses:count(sample,r=>r.outcome==='defeat'),
        capped:count(sample,r=>r.outcome==='unresolved'),early:count(sample,early),
        alive:count(sample,r=>r.outcome==='defeat'&&r.hp>0),
        median:n?(durations[Math.floor(n/2)]+durations[Math.floor((n-1)/2)])/2:null
      };
    }
  }
  return result;
}

function report(dir,candidateDir,pressureDir){
  const rows=load(dir,false);
  const stats=summarize(rows);
  fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify(stats,null,2)+'\n');
  const reference=path.resolve(__dirname,'../docs/combat-reference-0190.json');
  const baseline=fs.existsSync(reference)?JSON.parse(fs.readFileSync(reference,'utf8')):{};
  console.log('## Campaign combat sample\n');
  console.log(rows.length+' trials across '+galaxies.length+' seeds. Win share includes capped trials in the denominator. Delta is in percentage points relative to build 0190.\n');
  console.log('| Group / threat | Wins | Losses | Capped | Round 1 losses | Lost alive | Median win round | Win share | Delta |');
  console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for(const [name,s] of Object.entries(stats)){
    const prior=baseline[name];
    const share=100*s.wins/s.trials;
    const delta=prior?(share-100*prior.wins/prior.trials).toFixed(1):'—';
    console.log('| '+[name,s.wins,s.losses,s.capped,s.early,s.alive,s.median??'—',share.toFixed(1)+'%',delta].join(' | ')+' |');
  }
  const forts=rows.filter(r=>r.group==='fortress');
  const sum=(group,fn)=>group.reduce((total,r)=>total+fn(r),0);
  console.log('\n### Fortress fire by threat\n');
  console.log('| Tier | Command gun salvos | Command missile salvos | Other launches | Mean HP damage taken |');
  console.log('|---|---:|---:|---:|---:|');
  for(const tier of tiers){
    const sample=forts.filter(r=>r.threat===tier);
    if(!sample.length)continue;
    const totals=['gun','missile','installation'].map(k=>sum(sample,r=>r.launches[k]));
    console.log('| '+[tier,...totals,(sum(sample,r=>r.damageTaken)/sample.length).toFixed(1)].join(' | ')+' |');
  }
  console.log('\n### Defense missions lost in round one\n');
  for(const [id,missions] of Object.entries(Object.groupBy(rows.filter(r=>r.group==='protection'),r=>r.id))){
    const losses=count(missions,early);
    if(losses)console.log('- '+id+' — '+losses+' / '+missions.length);
  }
  for(const experiment of [candidateDir,pressureDir].filter(Boolean)){
    const pressure=experiment===pressureDir;
    const candidates=load(experiment,true);
    const controls=rows.filter(r=>!r.carry&&(pressure?
      r.group==='fortress'&&Object.hasOwn(require('./fortress-pressure.json'),r.threat):
      ['protection','fortress'].includes(r.group)));
    assert.deepEqual(candidates.map(key),controls.map(key));
    candidates.forEach((r,i)=>{
      for(const field of ['battleSeed','startingHp','error','equipment','threat','initialWind']){
        assert.equal(r[field],controls[i][field],key(r)+' '+field);
      }
    });
    console.log(pressure?'\n### Second fortress experiment\n':'\n### Paired experiment on fresh deployments\n');
    console.log('| Group / threat | Trials | Wins before → after | Round 1 losses before → after | Capped before → after |');
    console.log('|---|---:|---:|---:|---:|');
    const before=summarize(controls);
    for(const [name,after] of Object.entries(summarize(candidates))){
      const pair=k=>before[name][k]+' → '+after[k];
      console.log('| '+[name,after.trials,pair('wins'),pair('early'),pair('capped')].join(' | ')+' |');
    }
  }
  for(const [name,prior] of Object.entries(baseline)){
    if(stats[name]?.trials!==prior.trials)console.warn('::warning::Coverage changed in '+name);
    else if(prior.trials>=30&&Math.abs(stats[name].wins-prior.wins)>=prior.trials*.1){
      console.warn('::warning::Win share moved at least 10 percentage points in '+name);
    }
  }
  assert.equal(count(rows,r=>r.stop==='tick cap'),0,'Investigate stalled simulation');
}
if(require.main===module)report(...process.argv.slice(2));
module.exports={summarize,load};
