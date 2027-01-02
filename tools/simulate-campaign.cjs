'use strict';
const {startCampaign,worldFor,simulate}=require('./simulate-combat.cjs');
const tiers=['LOW','MODERATE','HIGH','SEVERE','EXTREME'];
const rank=x=>tiers.indexOf(x.threat);
const routes=['gradual','invasion','alternate'];

function start(seed,policy='gradual',error=2,commander='baseline'){
  if(!['baseline','tactical'].includes(commander))throw Error('Invalid commander');
  if(!routes.includes(policy)||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff||
    !Number.isInteger(error)||error<0||error>10)throw Error('Invalid seed, route or error');
  const {missions,plan}=worldFor({seed});
  const {run,sectors}=startCampaign({seed,plan});
  if(sectors.some(s=>rank(s)<0)||missions.some(m=>rank(m)<0))throw Error('Unknown campaign threat');
  if(policy!=='alternate')sectors.sort((a,b)=>(policy==='gradual'?1:-1)*(rank(a)-rank(b)));
  return {seed,policy,error,commander,run,sectors,missions,history:[],status:'running',lostAt:{}};
}

function step(state){
  if(state.status!=='running')throw Error('Route ended');
  const {run,sectors,missions,history,seed,error}=state;
  const sector=sectors.find(s=>s.available.length);
  if(!sector){state.status='blocked';return;}
  const choices=missions.filter(m=>m.sector===sector.index&&sector.available.includes(m.id));
  if(state.policy!=='alternate')choices.sort((a,b)=>rank(a)-rank(b));
  const item=choices[0];
  if(!item)throw Error('Unknown mission in '+sector.id);
  const chassis=run.progression.owned.find(t=>!run.lostChassis.includes(t));
  if(chassis===undefined)throw Error('Exhausted roster without terminal state');
  const index=history.length+1;
  const battleSeed=(seed+item.sector*100+item.index+100003*history.filter(h=>h.id===item.id).length)>>>0;
  const route={commander:state.commander,run:structuredClone(run)};
  const {row}=simulate({seed,item,route,plan:route.run.artworkPlan,chassis,battleSeed,error,limit:60,equipment:true});
  if(!route.summary){
    state.status=row.stop;
    // Keep the last completed checkpoint intact and expose partial losses separately.
    const pendingLosses=route.run.lostChassis.filter(t=>!run.lostChassis.includes(t));
    history.push({...row,pendingLosses});
    return;
  }
  const {available,terminal,lost,restored,run:next,...stats}=route.summary;
  const losses=lost.filter(t=>state.lostAt[t]===undefined);
  for(const t of losses)state.lostAt[t]=index;
  const recovery=restored.map(t=>({chassis:t,missions:index-state.lostAt[t]}));
  for(const t of restored)delete state.lostAt[t];
  sector.available=available;
  state.run=next;
  history.push({...row,...stats,losses,recovery,materials:next.progression.materials});
  if(!terminal && !available.length && !next.sector.liberated)state.status='blocked';
  else if(terminal)state.status=terminal;
  else if(index>=missions.length*3)state.status='mission cap';
}

function report(state){
  const {seed,policy,error,status,history,run}=state;
  const sum=key=>history.reduce((n,h)=>n+(h[key]??0),0);
  return {commander:state.commander??'baseline',seed,policy,error,status,battles:history.length,last:history.at(-1)?.id,
    failedObjectives:history.filter(h=>h.outcome==='defeat'&&h.hp>0).length,
    sectors:history.at(-1)?.completed??history.at(-2)?.completed??0,
    losses:run.progression.losses,pendingLosses:history.at(-1)?.pendingLosses?.length??0,owned:run.progression.owned,earned:sum('earned'),spent:sum('spent'),
    deliveries:sum('deliveries'),refits:sum('refit'),emptySlots:sum('depleted'),
    unlocks:history.flatMap((h,i)=>h.acquired?.map(t=>({chassis:t,battle:i+1}))??[]),
    recovery:history.flatMap(h=>h.recovery??[])};
}
module.exports={start,step,report};
if(require.main===module){
  const [seed='42',policy='gradual',error='2',count='1',format='summary',commander='baseline']=process.argv.slice(2);
  if(!Number.isSafeInteger(+count)||+count<1||!['summary','detail'].includes(format))throw Error('Invalid count or format');
  for(let i=0;i<Number(count);i++){
    const state=start(Number(seed)+i,policy,Number(error),commander);
    while(state.status==='running')step(state);
    console.log(JSON.stringify({...report(state),history:format==='detail'?state.history:undefined}));
  }
}
