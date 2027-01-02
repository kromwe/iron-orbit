'use strict';

// Split by galaxy. Same battle seed across chassis. Rotate the three binary
// conditions so each chassis experiences all eight combinations exactly once.
const {worldFor,simulate}=require('./simulate-combat.cjs');
const galaxies=[42,317,902,1381,2179,3457,5101,6977];
const correctionProfiles={
  MODERATE:{steps:2,margin:46}, HIGH:{steps:3,margin:34}, SEVERE:{steps:3,margin:28}
};
// Test the combined changes only in diagnostics. Do not apply them to gameplay.
const combinedProfiles={
  MODERATE:{steps:3,margin:24,damage:2.2,missiles:2,accuracy:1},
  HIGH:{steps:3,margin:22,damage:2.2,missiles:2,accuracy:1},
  SEVERE:correctionProfiles.SEVERE
};
function run(index, write, mode='--control'){
  const pressure=mode==='--pressure';
  const candidate=pressure||mode==='--candidate';
  const correct=['--combined','--correct','--perfect','--no-shield'].includes(mode);
  const diagnostics=correct||mode==='--trace';
  if(!candidate&&!diagnostics&&mode!=='--control')throw Error('Unknown experiment '+mode);
  const profiles=require(pressure?'./fortress-pressure.json':'./combat-candidate.json');
  const seed=galaxies[index];
  if(seed===undefined)throw Error('Unknown campaign index');
  const {missions,plan}=worldFor({seed});
  const bases=new Set(missions.filter(m=>m.group==='fortress').map(m=>m.planet));
  for(let chassis=0;chassis<6;chassis++){
    const profile=(index+chassis)%8;
    const error=profile&1?5:2;
    const equipment=Boolean(profile&2);
    const carry=Boolean(profile&4);
    // Compare independent deployments only. Carry would change starting state.
    if(candidate&&carry)continue;
    const records=new Map();
    for(const item of missions){
      const correction=correct&&(mode==='--combined'?combinedProfiles:correctionProfiles)[item.threat];
      if(correct&&(carry||item.group!=='fortress'||!correction))continue;
      if(diagnostics&&!(carry?bases.has(item.planet):item.group==='fortress'))continue;
      if(candidate&&!['fortress','protection'].includes(item.group))continue;
      if(pressure&&(item.group!=='fortress'||!profiles[item.threat]))continue;
      if(mode==='--no-shield'&&!equipment)continue;
      const previous=carry?records.get(item.planet):null;
      const battleSeed=seed+item.sector*100+item.index;
      try{
        const {row,record}=simulate({
          seed,item,plan:structuredClone(plan),chassis,battleSeed,error,limit:30,previous,equipment,
          diagnostics,correction:mode==='--perfect'?{perfect:true}:correction,
          noShield:mode==='--no-shield',
          candidate:candidate?profiles[item.threat]:correction?.damage?correction:null
        });
        if(!['victory','defeat','unresolved'].includes(row.outcome))throw Error(row.outcome);
        records.set(item.planet,record);
        if(!diagnostics||row.events)write({...row,...(diagnostics?{mode}:{}),candidate,pressure,equipment,carry,carried:Boolean(previous)});
      }catch(cause){
        throw new Error(JSON.stringify({seed,chassis,id:item.id,battleSeed}),{cause});
      }
    }
  }
}
if(require.main===module)run(Number(process.argv[2]),row=>console.log(JSON.stringify(row)),process.argv[3]);
module.exports={run,galaxies};
