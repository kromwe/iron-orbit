'use strict';
const fs=require('node:fs');
const readline=require('node:readline');

// Stream the histories so a large experiment need not fit in memory.
async function summarize(paths){
  const groups=new Map(),seen=new Set();
  const add=(bucket,id,n=1)=>{bucket[id]=(bucket[id]??0)+n;};
  for(const path of paths){
    const lines=readline.createInterface({input:fs.createReadStream(path),crlfDelay:Infinity});
    for await(const line of lines){
      if(!line.trim())continue;
      const r=JSON.parse(line);
      const commander=r.commander??'baseline';
      if(!['baseline','tactical'].includes(commander))throw Error('Unknown commander');
      const id=[commander,r.policy,r.error,r.seed].join('/');
      if(seen.has(id))throw Error('Duplicate route '+id);
      seen.add(id);
      if(!Array.isArray(r.history)||r.history.length!==r.battles)throw Error('Expected detail rows for '+id);
      const key=(commander==='baseline'?'':'tactical / ')+r.policy+' / '+r.error;
      if(!groups.has(key))groups.set(key,{commander,starts:{},
        ...(commander==='tactical'?{reserves:{},shotsByWeapon:{},jumps:0,hovers:0,requests:0,resupplied:0,orbitalKits:0}:{}),
        trials:0,status:{},losses:0,pendingLosses:0,earned:0,spent:0,
        restored:0,repairMissions:0,emptySlots:0,failedObjectives:0,refits:0,deliveries:0,
        unlocks:[],stops:new Map(),missions:new Map()});
      const g=groups.get(key);
      g.trials++;
      g.status[r.status]=(g.status[r.status]??0)+1;
      for(const field of ['losses','pendingLosses','earned','spent','emptySlots','failedObjectives','refits','deliveries']){
        if(!Number.isSafeInteger(r[field])||r[field]<0)throw Error('Bad '+field+' in '+id);
        g[field]+=r[field];
      }
      for(const event of r.recovery){g.restored++;g.repairMissions+=event.missions;}
      let previous=0;
      for(const {chassis,battle} of r.unlocks){
        const stats=g.unlocks[chassis]??={chassis,count:0,battles:0,gap:0};
        stats.count++;stats.battles+=battle;stats.gap+=battle-previous;previous=battle;
      }
      if(r.status!=='victory'){
        const stop=r.status+' / '+(r.last??'start');
        const sample=g.stops.get(stop)??{count:0,seed:r.seed};
        sample.count++;g.stops.set(stop,sample);
      }
      for(const h of r.history){
        add(g.starts,h.chassis);
        if(commander==='tactical'){
          const d=h.decisions;
          for(const name of ['jumps','hovers','requests','resupplied','orbitalKits']){
            if(!Number.isSafeInteger(d[name])||d[name]<0)throw Error('Bad '+name+' in '+id);
            g[name]+=d[name];
          }
          for(const t of d.reserves)add(g.reserves,t);
          for(const [weapon,n] of Object.entries(d.shotsByWeapon))add(g.shotsByWeapon,weapon,n);
        }
        const m=g.missions.get(h.id)??{mission:h.id,attempts:0,losses:0,caps:0,destroyed:0,pendingLosses:0};
        m.attempts++;
        m.losses+=Number(h.outcome==='defeat');
        m.caps+=Number(h.outcome==='unresolved');
        m.destroyed+=h.losses?.length??0;
        m.pendingLosses+=h.pendingLosses?.length??0;
        g.missions.set(h.id,m);
      }
    }
  }
  if(!seen.size)throw Error('No campaigns supplied');
  return Object.fromEntries([...groups].map(([key,g])=>[key,{...g,
    victoryShare:(g.status.victory??0)/g.trials,
    meanMissionsToRestore:g.restored?g.repairMissions/g.restored:null,
    unlocks:g.unlocks.filter(Boolean).map(u=>({chassis:u.chassis,count:u.count,
      meanBattle:u.battles/u.count,meanGap:u.gap/u.count})),
    stops:Object.fromEntries(g.stops),
    missions:[...g.missions.values()].sort((a,b)=>b.destroyed-a.destroyed||b.losses-a.losses)
  }]));
}
module.exports={summarize};
if(require.main===module)summarize(process.argv.slice(2)).then(result=>console.log(JSON.stringify(result,null,2)));
