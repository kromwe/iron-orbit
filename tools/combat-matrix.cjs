'use strict';

// Split by galaxy. Same battle seed across chassis. Rotate the three binary
// conditions so each chassis experiences all eight combinations exactly once.
const {worldFor,simulate}=require('./simulate-combat.cjs');
const galaxies=[42,317,902,1381,2179,3457,5101,6977];
function run(index, write, candidate=false, pressure=false){
  const profiles=require(pressure?'./fortress-pressure.json':'./combat-candidate.json');
  const seed=galaxies[index];
  if(seed===undefined)throw Error('Unknown campaign index');
  const {missions,plan}=worldFor({seed});
  for(let chassis=0;chassis<6;chassis++){
    const profile=(index+chassis)%8;
    const error=profile&1?5:2;
    const equipment=Boolean(profile&2);
    const carry=Boolean(profile&4);
    // Compare independent deployments only. Carry would change starting state.
    if(candidate&&carry)continue;
    const records=new Map();
    for(const item of missions){
      if(candidate&&!['fortress','protection'].includes(item.group))continue;
      if(pressure&&(item.group!=='fortress'||!profiles[item.threat]))continue;
      const previous=carry?records.get(item.planet):null;
      const battleSeed=seed+item.sector*100+item.index;
      try{
        const {row,record}=simulate({candidate:candidate?profiles[item.threat]:null,seed,item,plan:structuredClone(plan),chassis,battleSeed,error,limit:30,previous,equipment});
        if(!['victory','defeat','unresolved'].includes(row.outcome))throw Error(row.outcome);
        records.set(item.planet,record);
        write({...row,candidate,pressure,equipment,carry,carried:Boolean(previous)});
      }catch(cause){
        throw new Error(JSON.stringify({seed,chassis,id:item.id,battleSeed}),{cause});
      }
    }
  }
}
if(require.main===module)run(Number(process.argv[2]),row=>console.log(JSON.stringify(row)),['--candidate','--pressure'].includes(process.argv[3]),process.argv[3]==='--pressure');
module.exports={run,galaxies};
