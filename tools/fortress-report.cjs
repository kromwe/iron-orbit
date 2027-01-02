'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {galaxies}=require('./combat-matrix.cjs');

function load(dir){
  const rows=galaxies.flatMap((seed,index)=>{
    const text=fs.readFileSync(path.join(dir,index+'.rows'),'utf8').trim();
    return text?text.split('\n').map(line=>{
      const row=JSON.parse(line);
      assert.equal(row.seed,seed);
      assert.equal(row.group,'fortress');
      assert.equal(row.events.length,Object.values(row.launches).reduce((a,b)=>a+b,0));
      return row;
    }):[];
  });
  assert.ok(rows.length,'No fortress trials');
  assert.equal(new Set(rows.map(key)).size,rows.length,'Duplicate trial');
  return rows;
}
const key=r=>[r.seed,r.chassis,r.id].join('/');
const count=(rows,fn)=>rows.filter(fn).length;
const sum=(rows,fn)=>rows.reduce((s,r)=>s+fn(r),0);
const table=row=>console.log('| '+row.join(' | ')+' |');

function impacts(rows){
  const events=rows.flatMap(r=>r.events);
  table(['Weapon','Salvos','Planned direct','Final aim direct','Shots','Direct hits','Terrain','Foundation','Expired','Other','Blocked HP','HP lost']);
  table(['---',...Array(11).fill('---:')]);
  for(const weapon of ['gun','missile','installation']){
    const salvos=events.filter(e=>e.weapon===weapon);
    const shots=salvos.flatMap(e=>e.projectiles);
    const contacts=['direct','terrain','foundation','expired'].map(k=>count(shots,p=>p.contact===k));
    assert.ok(shots.every(p=>p.contact!=='pending'&&p.raw>=p.blocked+p.hp));
    table([weapon,salvos.length,count(salvos,e=>e.planned==='direct'),count(salvos,e=>e.fired==='direct'),
      shots.length,...contacts,shots.length-sum(contacts,x=>x),sum(shots,p=>p.blocked),sum(shots,p=>p.hp)]);
  }
}

function compare(control,trial,label){
  const expected=control.filter(r=>!r.carry&&['MODERATE','HIGH','SEVERE'].includes(r.threat)&&
    (label!=='--no-shield'||r.equipment));
  assert.deepEqual(trial.map(key),expected.map(key));
  trial.forEach((r,i)=>{
    for(const field of ['battleSeed','startingHp','error','equipment','threat','initialWind']){
      assert.equal(r[field],expected[i][field],key(r)+' '+field);
    }
  });
  const wins=rows=>count(rows,r=>r.outcome==='victory');
  const caps=rows=>count(rows,r=>r.outcome==='unresolved');
  const damage=rows=>Math.round(sum(rows,r=>r.damageTaken)/rows.length);
  for(const tier of ['MODERATE','HIGH','SEVERE']){
    const a=expected.filter(r=>r.threat===tier), b=trial.filter(r=>r.threat===tier);
    const pair=fn=>fn(a)+' → '+fn(b);
    if(a.length)table([label,tier,a.length,pair(wins),pair(caps),pair(damage)]);
  }
}
if(require.main===module){
  const [controlDir,...experiments]=process.argv.slice(2);
  const control=load(controlDir);
  impacts(control);
  console.log();
  table(['Mode','Threat','Trials','Wins','Capped','Mean damage taken']);
  table(['---','---','---:','---:','---:','---:']);
  const samples=new Map();
  for(const folder of experiments){
    const sample=load(folder);
    const mode=sample[0].mode;
    assert.ok(mode&&!samples.has(mode)&&sample.every(r=>r.mode===mode),'Expected one folder per experiment');
    samples.set(mode,sample);
  }
  for(const [mode,sample] of samples){
    const comparison=mode==='--no-shield'?samples.get('--correct'):control;
    assert.ok(comparison,'Include --correct results for the shield comparison');
    compare(comparison,sample,mode);
  }
}
