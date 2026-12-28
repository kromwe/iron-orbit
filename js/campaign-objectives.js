'use strict';

const campaignConvoyBalance=Object.freeze({
  travel:33, authoredTravelScale:.5, graceRounds:1, required:3,
  startRange:[583,599], spacing:105, escapeOffset:50,
  armour:{convoy_cargo_truck:59,convoy_fuel_tanker:64,convoy_mining_truck:70},
  terrain:{start:530,transition:72,smoothingRadius:38,maxGradient:.21,maxPitch:.33}
});

// Ordinary encounters use the same units, swept collision and turn scheduler.
// An objective profile specifies the units that drive mission resolution.
const campaignObjectiveProfiles=Object.freeze({
  assault:{label:'Standard Assault',order:'Eliminate all hostile combat units.'},
  rescue:{label:'Rescue Operation',order:'Protect the disabled units and eliminate the attackers.',
    survivors:1,rescueCount:[2,3],rescueSeats:[0,1,3,4],rescueArmour:[.42,.64],targetPriority:32},
  colony:{label:'Colony Defense',order:'Protect the civilian facilities and eliminate the attackers.',
    survivors:2,props:['colony_greenhouse','colony_habitat','colony_grain_storage'],targetPriority:32},
  convoy:{label:'Convoy Interception',order:'Destroy every transport before it escapes to the right.',
    transports:['convoy_cargo_truck','convoy_fuel_tanker','convoy_mining_truck'],
    required:campaignConvoyBalance.required,travel:campaignConvoyBalance.travel,
    graceRounds:campaignConvoyBalance.graceRounds,targetPriority:0},
  commander:{label:'Commander Elimination',order:'Destroy the marked hostile commander. Surviving forces will withdraw.',
    designate:true},
  infrastructure:{label:'Infrastructure Liberation',order:'Eliminate the occupying forces and preserve the designated facilities.',
    survivors:2,props:['industrial_ore_processor','industrial_fuel_refinery'],targetPriority:14},
  hold:{label:'Hold the Line',order:'Protect the relay until the defensive rounds are complete.',
    survivors:1,props:['industrial_comms_relay'],rounds:4,reinforcements:[2,3],targetPriority:30},
  joint:{label:'Joint Offensive',order:'Fight alongside the friendly force and eliminate the shared enemy.',relation:'friendly'},
  ambush:{label:'Ambush',order:'Eliminate the attackers on both sides of your position.'},
  contested:{label:'Contested Battlefield',order:'Eliminate forces hostile to Command. Respect neutral forces.',relation:'neutral'}
});

let campaignObjective=null, campaignObjectiveMotion=null, campaignObjectiveDirty=false;

function validScenarioInstallation(entry){
  return Boolean(entry&&Object.keys(entry).every(key=>['type','x','relation','faction','foundation','biomes'].includes(key))&&
    typeof entry.type==='string'&&missionStructureType(entry.type)===entry.type&&Number.isInteger(entry.x)&&entry.x>=80&&entry.x<=1020&&
    ['friendly','hostile','neutral'].includes(entry.relation)&&
    (entry.faction===undefined||phase3Forces.faction(entry.faction))&&
    (entry.foundation===undefined||['none','terrain'].includes(entry.foundation))&&
    (entry.biomes===undefined||Array.isArray(entry.biomes)&&entry.biomes.length>0&&
      new Set(entry.biomes).size===entry.biomes.length&&entry.biomes.every(world=>Object.hasOwn(environmentDefinitions,world))));
}

function validObjectiveAssignment(assignment){
  if(!assignment||typeof assignment!=='object'||!Object.hasOwn(campaignObjectiveProfiles,assignment.kind))return false;
  const profile=campaignObjectiveProfiles[assignment.kind];
  return Object.keys(assignment).every(key=>['kind','survivors','rounds','reinforcements','props','transports','required','travel','relay','targetPriority','rescueCount','rescueSeats','rescueArmour','graceRounds','installations','battlefieldLayout','deploymentProfile'].includes(key))&&
    (assignment.deploymentProfile===undefined||Object.hasOwn(artilleryDeploymentProfiles,assignment.deploymentProfile))&&
    (assignment.battlefieldLayout===undefined||['standard','expanded','wide'].includes(assignment.battlefieldLayout))&&
    (assignment.installations===undefined||!profile.transports&&Array.isArray(assignment.installations)&&
      assignment.installations.length<=3&&assignment.installations.every(validScenarioInstallation))&&
    (assignment.relay===undefined||typeof assignment.relay==='boolean'&&!['hold','assault','convoy'].includes(assignment.kind))&&
    (assignment.survivors===undefined||profile.survivors&&Number.isInteger(assignment.survivors)&&assignment.survivors>=1&&
      assignment.survivors<=(assignment.props?.length??assignment.rescueCount?.[0]??profile.props?.length??profile.rescueCount[0]))&&
    (assignment.props===undefined||profile.props&&Array.isArray(assignment.props)&&assignment.props.length>0&&assignment.props.length<=3&&
      assignment.props.every(id=>missionObjectDefinition(id)&&!id.startsWith('convoy_')))&&
    (assignment.transports===undefined||profile.transports&&Array.isArray(assignment.transports)&&assignment.transports.length>=2&&assignment.transports.length<=4&&
      assignment.transports.every(id=>Object.hasOwn(campaignMissionArt,id)&&id.startsWith('convoy_')))&&
    (assignment.required===undefined||profile.transports&&Number.isInteger(assignment.required)&&assignment.required>=1&&assignment.required<=(assignment.transports??profile.transports).length)&&
    (assignment.travel===undefined||profile.transports&&Number.isInteger(assignment.travel)&&assignment.travel>=30&&assignment.travel<=100)&&
    (assignment.graceRounds===undefined||profile.transports&&Number.isInteger(assignment.graceRounds)&&assignment.graceRounds>=0&&assignment.graceRounds<=4)&&
    (assignment.targetPriority===undefined||Number.isFinite(assignment.targetPriority)&&assignment.targetPriority>=0&&assignment.targetPriority<=40)&&
    (assignment.rescueCount===undefined||profile.rescueCount&&Array.isArray(assignment.rescueCount)&&assignment.rescueCount.length===2&&
      assignment.rescueCount.every(value=>Number.isInteger(value)&&value>=1&&value<=3)&&assignment.rescueCount[0]<=assignment.rescueCount[1])&&
    (assignment.rescueSeats===undefined||profile.rescueSeats&&Array.isArray(assignment.rescueSeats)&&assignment.rescueSeats.length>0&&assignment.rescueSeats.length<=6&&
      assignment.rescueSeats.every(value=>Number.isInteger(value)&&value>=0&&value<6))&&
    (assignment.rescueArmour===undefined||profile.rescueArmour&&Array.isArray(assignment.rescueArmour)&&assignment.rescueArmour.length===2&&
      assignment.rescueArmour.every(value=>Number.isFinite(value)&&value>=.3&&value<=1)&&assignment.rescueArmour[0]<=assignment.rescueArmour[1])&&
    (assignment.rounds===undefined||profile.rounds&&Number.isInteger(assignment.rounds)&&assignment.rounds>=2&&assignment.rounds<=9)&&
    (assignment.reinforcements===undefined||profile.rounds&&Array.isArray(assignment.reinforcements)&&assignment.reinforcements.length<=3&&
      assignment.reinforcements.every((value,index,list)=>Number.isInteger(value)&&value>=2&&value<=(assignment.rounds??profile.rounds)&&(!index||value>list[index-1])));
}

function campaignObjectiveRules(assignment){
  if(!validObjectiveAssignment(assignment))return null;
  const profile={...campaignObjectiveProfiles[assignment.kind],...assignment};
  if(profile.transports){
    profile.required=Math.min(profile.required,profile.transports.length);
    // Stored assignments retain the authored, pre-adjustment distance.
    if(assignment.travel!==undefined)profile.travel=assignment.travel*campaignConvoyBalance.authoredTravelScale;
  }
  if(profile.props)profile.survivors=Math.min(profile.survivors,profile.props.length);
  if(profile.rescueCount)profile.survivors=Math.min(profile.survivors,profile.rescueCount[0]);
  return profile;
}

const campaignObjectiveAlerts=Object.freeze({
  minimum:'All remaining protected assets must survive.',
  lost:'Mission objective lost.'
});

function campaignObjectiveRequirement(rules){
  if(!rules)return '';
  const count=value=>combatVoiceNumber(value);
  const atLeast=(value,singular,plural=singular+'s')=>'At least '+count(value)+' '+(value===1?singular:plural)+' must survive.';
  switch(rules.kind){
    case 'rescue':return atLeast(rules.survivors,'disabled friendly unit');
    case 'colony':return atLeast(rules.survivors,'civilian structure');
    case 'infrastructure':return atLeast(rules.survivors,'industrial facility','industrial facilities');
    case 'hold':return 'Protect the facility for '+count(rules.rounds)+' rounds.';
    case 'convoy':return 'Destroy at least '+count(rules.required)+' transport'+
      (rules.required===1?'':'s')+' before '+(rules.required===1?'it escapes.':'they escape.');
    default:return '';
  }
}

function missionObjectiveImpossible(rules,progress){
  return Boolean(rules.survivors&&progress.survivors<rules.survivors||
    rules.transports&&progress.intercepted+progress.transports<rules.required);
}

function updateCampaignObjectiveAlerts(restored=false){
  if(!campaignObjective)return;
  const {rules,state}=campaignObjective, progress=campaignObjectiveProgress();
  const impossible=missionObjectiveImpossible(rules,progress);
  const minimum=rules.survivors&&progress.survivors===rules.survivors;
  if(impossible&&!state.lostAlert){
    state.lostAlert=true;
    if(!restored&&typeof combatComputer!=='undefined')
      combatComputer.announce('objective-lost',campaignObjectiveAlerts.lost,5);
  }else if(!impossible&&minimum&&!state.minimumAlert){
    state.minimumAlert=true;
    if(!restored&&typeof combatComputer!=='undefined')
      combatComputer.announce('objective-minimum',campaignObjectiveAlerts.minimum,4);
  }
}

function refreshCampaignObjectiveHUD(){
  if(typeof $!=='function')return;
  const hud=$('campaignObjectiveHUD');
  if(!hud)return;
  const progress=campaignObjective?campaignObjectiveProgress():null;
  const training=typeof tutorialBattle!=='undefined'&&tutorialBattle;
  const [primary='',detail='']=training?campaignTutorialReadout():progress?campaignObjectiveReadout(progress):[];
  hud.hidden=!primary;
  hud.toggleAttribute('data-training-instruction',Boolean(training&&primary));
  if(hud.hidden)return;
  if(hud.firstElementChild.textContent!==primary)hud.firstElementChild.textContent=primary;
  if(hud.lastElementChild.textContent!==detail)hud.lastElementChild.textContent=detail;
  hud.lastElementChild.hidden=!detail;
  hud.toggleAttribute('data-at-minimum',Boolean(campaignObjective?.rules.survivors&&
    progress.survivors===campaignObjective.rules.survivors));
}

function tickCampaignObjectiveStatus(){
  if(!campaignObjectiveDirty)return;
  campaignObjectiveDirty=false;
  updateCampaignObjectiveAlerts();
  refreshCampaignObjectiveHUD();
}

function missionUnitPassive(unit){
  return Boolean(unit?.objectiveAsset);
}

function missionUnitLive(unit){
  return unit.hp>0&&!unit.objectiveEscaped&&!unit.objectiveWithdrawn;
}

function missionObjectiveSide(unit){
  if(unit?.objectiveAsset==='installation')return unit.structureRelation;
  if(unit?.objectiveAsset==='protected'||unit?.objectiveAsset==='rescue')return 'friendly';
  if(unit?.objectiveAsset==='convoy'||unit?.objectiveAsset==='relay')return 'hostile';
}

function campaignObjectiveRelation(one,two){
  const a=missionObjectiveSide(one),b=missionObjectiveSide(two);
  if(!a&&!b)return;
  if(a==='neutral'||b==='neutral')return 'neutral';
  if(a&&b)return a===b?'friendly':'hostile';
  const side=a??b,other=a?two:one;
  if(!other?.ai&&!other?.aircraftId)return side;
  const stance=campaignFactionRelation(undefined,other.factionId,activeSectorMission())??'hostile';
  if(stance==='neutral')return 'neutral';
  return stance===side?'friendly':'hostile';
}

function missionObjectiveTargetScore(actor,target){
  if(!campaignObjective||!missionUnitPassive(target))return 0;
  if(target.objectiveAsset==='rescue'||target.objectiveAsset==='protected')
    return campaignObjective.rules.targetPriority??0;
  return 0;
}

function scenarioInstallations(rules,world){
  return (rules.installations??[]).filter(entry=>!entry.biomes||entry.biomes.includes(world));
}

function missionObjectiveSupportLimit(mission,rosterSize=units.length,world=typeof biome==='undefined'?undefined:biome){
  const rules=campaignObjectiveRules(mission?.operation);
  if(!rules||!rules.installations?.length&&['assault','joint','contested'].includes(rules.kind))return Infinity;
  if(rules.transports)return Math.max(0,Math.min(1,3-(rosterSize-1)));
  const reserved=(rules.rescueCount?.[1]??rules.props?.length??rules.transports?.length??0)+
    (rules.reinforcements?.length??0)+(rules.relay?1:0)+scenarioInstallations(rules,world).length;
  return Math.max(0,Math.min(2,9-rosterSize-reserved));
}

function missionAssetUnit(role,x,{object,t=0,armour,factionId,enemyUnitId}={}){
  const definition=object?missionObjectDefinition(object):null;
  const structureType=definition&&missionStructureType(object);
  const max=definition ? campaignConvoyBalance.armour[object]??definition.armour : chassisMaxHealth(t,battleProfile);
  return {x,t,max,hp:armour===undefined?max:Math.max(1,Math.round(max*armour)),ai:true,
    angle:object?.startsWith('convoy_')?0:180,power:0,credits:0,ammo:[0,0,0,0,0],
    objectiveAsset:role,...(enemyUnitId?{enemyUnitId}:{}),...(object?{objectiveObject:object}:{}),...(structureType?{structureType}:{}),...(factionId?{factionId}:{})};
}

function placeCampaignStructures(roster,surface){
  const layout=battlefieldLayouts[battlefieldLayout];
  const margin=14,gap=layout.clearance;
  const collision=new Map(collisionBodies().map(body=>[body.unit,body]));
  const footprint=unit=>{
    // Include the actual collision extremities for large or articulated units.
    const body=collision.get(unit);
    const currentFooting=deploymentFooting(unit);
    if(unit.structureType)return Math.ceil(missionStructureWidth(unit)/2)+3;
    if(!body)return currentFooting;
    const scale=body.facing*(body.scale||1);
    const extent=Math.max(...(body.pieces??mechHitPieces[body.type]).flat().map(([x])=>
      Math.abs(body.x+x*scale-unit.x)));
    return Math.max(currentFooting,Math.ceil(extent)+5);
  };
  const entries=roster.map(unit=>({unit,half:footprint(unit)})).sort((a,b)=>a.unit.x-b.unit.x);
  const mobileWidth=entries.reduce((sum,{unit,half})=>sum+(unit.structureType?0:2*half),0);
  const structures=entries.filter(({unit})=>unit.structureType);
  const structureWidth=structures.reduce((sum,{half})=>sum+2*half,0);
  const available=W-margin*2-gap*(entries.length-1)-mobileWidth;
  if(structureWidth>available){
    const scale=(available-8*structures.length)/structureWidth;
    for(const entry of structures){
      entry.unit.structureScale=scale;
      entry.half=footprint(entry.unit);
    }
  }
  let remaining=entries.reduce((sum,{half})=>sum+2*half,0)+gap*(entries.length-1);
  let left=margin;
  for(const {unit,half} of entries){
    const right=W-margin-remaining+half;
    unit.x=clamp(Math.round(unit.x),left+half,right);
    left=unit.x+half+gap;
    remaining-=2*half+gap;
  }
  const footings=new Map(entries.map(({unit,half})=>[unit,half]));
  const grounded=roster.filter(unit=>unit.structureFoundation!=='none');
  if(!layout.siteDepth||!structures.length)return applyDeploymentPads(surface,grounded,unit=>footings.get(unit));
  // Grade the complete run of occupied sites together. Adjacent footing
  // levels must leave enough room for a smooth slope between both footprints.
  const sites=entries.filter(({unit})=>unit.structureFoundation!=='none').map(({unit,half})=>{
    const from=Math.max(0,Math.floor(unit.x-half));
    const to=Math.min(W-1,Math.ceil(unit.x+half));
    const samples=surface.slice(Math.max(0,from-layout.siteDepth),to+layout.siteDepth+1);
    return {from,to,height:samples.reduce((sum,y)=>sum+y,0)/samples.length};
  });
  const graded=surface.slice();
  const smooth=t=>t*t*(3-2*t);
  for(let i=0;i<sites.length;i++){
    const site=sites[i],prior=sites[i-1];
    if(prior){
      const space=site.from-prior.to;
      const rise=space*layout.siteGrade/1.5;
      site.height=clamp(site.height,prior.height-rise,prior.height+rise);
      for(let x=prior.to+1;x<site.from;x++)
        graded[x]=prior.height+(site.height-prior.height)*smooth((x-prior.to)/space);
    }
    graded.fill(site.height,site.from,site.to+1);
  }
  for(const [site,edge,direction] of [[sites[0],'from',-1],[sites.at(-1),'to',1]]){
    for(let step=1;step<=layout.siteDepth;step++){
      const x=site[edge]+direction*step;
      if(x<0||x>=W)break;
      graded[x]=site.height+(surface[x]-site.height)*smooth(step/layout.siteDepth);
    }
  }
  return graded;
}

function resetCampaignObjective(mission=null,snapshot=null,random=Math.random){
  campaignObjective=null;
  campaignObjectiveMotion=null;
  campaignObjectiveDirty=false;
  if(!mission||mission.fortress)return;
  const rules=mission.regional?campaignRegionalObjectiveRules(mission):campaignObjectiveRules(mission.operation);
  if(!rules)return;
  campaignObjective={rules,state:snapshot??{missionId:mission.id,convoyRound:0,released:0}};
  if(snapshot){updateCampaignObjectiveAlerts(true);return;}
  const state=campaignObjective.state,player=units[0];
  const deployment=artilleryDeploymentProfile(rules);
  const objects=deployment.assets??artilleryDeploymentProfiles[rules.kind]?.assets;
  player.x=Math.round(W*deployment.player);
  const closeFormation=deployment.flanking;
  if(rules.rescueCount){
    const [minimum,maximum]=rules.rescueCount;
    const count=minimum+Math.floor(random()*(maximum-minimum+1));
    const [low,high]=rules.rescueArmour;
    const factionId=mission.participants?.find(force=>force.relation==='friendly')?.id??'local-militia';
    const models=npcChassisOptions(factionId,['light']);
    for(let i=0;i<count;i++){
      const {seat:t,id:enemyUnitId}=models[Math.floor(random()*models.length)];
      units.push(missionAssetUnit('rescue',Math.round(W*(objects?.[i]??artilleryDeploymentProfiles.rescue.assets[i])),{t,enemyUnitId,factionId,armour:low+(high-low)*random()}));
      if(typeof loadEnemyArt==='function')loadEnemyArt(enemyUnitId);
    }
    if(count===3)player.x=Math.max(player.x,Math.round(W*.295));
  }else if(rules.props){
    const positions=objects??artilleryDeploymentProfiles.infrastructure.assets;
    rules.props.forEach((object,index)=>units.push(missionAssetUnit('protected',
      Math.round(W*(positions[index]??artilleryDeploymentProfiles.infrastructure.assets[index])),
      {object,factionId:mission.participants?.find(force=>force.relation==='friendly')?.id})));
  }else if(rules.transports){
    player.x=102;
    const {startRange:[left,right],spacing}=campaignConvoyBalance;
    const start=Math.round(left+random()*(right-left));
    rules.transports.forEach((object,index)=>units.push(missionAssetUnit('convoy',
      start+index*spacing,{object,factionId:mission.factions[0]})));
  }
  if(rules.transports&&battlefieldProjection()!==1){
    // Keep the authored interception window and the established movement speed.
    const added=W-battlefieldLayouts.standard.width;
    for(const unit of units)if(unit.objectiveAsset==='convoy')unit.x+=added;
  }
  if(rules.relay)units.push(missionAssetUnit('relay',rules.rescueCount?492:596,{object:'industrial_comms_relay',factionId:mission.factions[0]}));

  const combatants=units.filter(unit=>unit!==player&&!missionUnitPassive(unit));
  const commander=rules.designate&&combatants.find(unit=>combatHostile(player,unit));
  if(commander)commander.objectiveCommander=true;
  const isHostile=unit=>combatHostile(player,unit);
  const enemies=mixedDeploymentOrder(combatants.filter(isHostile),random);
  const friends=combatants.filter(unit=>!isHostile(unit));
  friends.forEach((unit,index)=>{unit.x=player.x+(index+1)*95;});
  if(closeFormation&&enemies.length>1){
    const positions=[.12,.90,.25,.77,.33,.70,.055,.955];
    enemies.forEach((unit,index)=>{unit.x=Math.round(W*positions[index]);});
  }else{
    const convoy=units.find(unit=>unit.objectiveAsset==='convoy');
    const end=convoy?convoy.x-deploymentFooting(convoy)-4:W;
    const positions=deploymentPositions(player,enemies,random,false,deployment,end);
    enemies.forEach((unit,index)=>{unit.x=positions[index];});
  }
  for(const entry of scenarioInstallations(rules,typeof biome==='undefined'?undefined:biome)){
    const unit=missionAssetUnit('installation',Math.round(entry.x/battlefieldProjection()),{object:entry.type,factionId:entry.faction});
    unit.structureRelation=entry.relation;
    if(entry.foundation)unit.structureFoundation=entry.foundation;
    if(units.length>=9)break;
    units.push(unit);
  }
  if(rules.transports)placeConvoyFiringLane(player,combatants);
  else {
    terrain=placeCampaignStructures(units,terrain);
    gradeAdaptiveFiringLanes(player,units);
  }
  state.initialTargets=units.filter(unit=>missionUnitPassive(unit)).length;
  updateCampaignObjectiveAlerts(true);
}

function placeConvoyFiringLane(player,combatants) {
  const source=terrain,start=player.x;
  const convoy=units.filter(unit=>unit.objectiveAsset==='convoy');
  const clearance=Math.min(...combatants.map(unit=>unit.x-deploymentFooting(unit)),
    convoy[0].x-deploymentFooting(convoy[0]));
  let original;
  // Keep the transport positions, road shape and escape window. Move only the
  // firing emplacement a short distance if the first site has no legal shot.
  for(const offset of [0,.018,-.018,.04,-.04]){
    const x=Math.round(start+W*offset);
    if(x<deploymentFooting(player)+14||x+deploymentFooting(player)+18>clearance)continue;
    player.x=x;
    terrain=shapeCampaignConvoyTerrain(applyDeploymentPads(source,[player,...combatants]));
    original??=terrain;
    const bodies=collisionBodies(), top=Math.min(...terrain);
    if(convoy.some(target=>deploymentCanEngage(player,target,bodies,top)))return;
  }
  player.x=start;
  terrain=original??source;
}

function gradeAdaptiveFiringLanes(player,roster) {
  const original=terrain;
  const enemies=roster.filter(unit=>unit!==player&&
    (!unit.structureType||unit.structureRelation==='hostile')&&combatHostile(player,unit));
  if(!enemies.length)return;
  function reachable(){
    const bodies=collisionBodies(),top=Math.min(...terrain);
    return enemies.filter(enemy=>deploymentCanEngage(player,enemy,bodies,top)).length;
  }
  let best=original,score=reachable();
  if(score===enemies.length)return;
  // Gentle grading comes first. Preserve the most natural terrain that gives
  // the deployed force an opening shot, without restarting the mission RNG.
  const mean=original.reduce((sum,value)=>sum+value,0)/original.length;
  for(const amplitude of [.78,.55,.35,.18,0]){
    terrain=original.map(y=>mean+(y-mean)*amplitude);
    const coverage=reachable();
    if(coverage===enemies.length)return;
    if(coverage>score){best=terrain;score=coverage;}
  }
  terrain=best;
}

function campaignObjectiveResult(rules,progress){
  if(!progress.playerAlive)return 'defeat';
  if(rules.survivors&&progress.survivors<rules.survivors)return 'defeat';
  if(rules.transports){
    if(progress.intercepted>=rules.required)return 'victory';
    if(progress.intercepted+progress.transports<rules.required)return 'defeat';
    return null;
  }
  if(rules.designate)return progress.commanderAlive?null:'victory';
  if(rules.rounds)return progress.round>rules.rounds?'victory':null;
  return progress.hostiles||progress.airThreat?null:'victory';
}

function campaignObjectiveProgress(){
  let survivors=0,transports=0,intercepted=0,escaped=0,hostiles=0,commanderAlive=false,relay=false;
  for(const unit of units.slice(1)){
    const live=missionUnitLive(unit);
    if(['rescue','protected'].includes(unit.objectiveAsset))survivors+=Number(live);
    else if(unit.objectiveAsset==='convoy'){
      transports+=Number(live);
      if(unit.objectiveEscaped)escaped++;
      else if(!live)intercepted++;
    }else if(unit.objectiveAsset==='relay')relay=!live;
    else if(live&&combatHostile(units[0],unit))hostiles++;
    if(live&&unit.objectiveCommander)commanderAlive=true;
  }
  return {playerAlive:units[0].hp>0,survivors,transports,intercepted,escaped,hostiles,commanderAlive,relay,
    round:combatRound,airThreat:typeof activeAircraftThreat==='function'&&activeAircraftThreat()};
}

function settleCampaignObjective(){
  if(!campaignObjective)return null;
  const {rules,state}=campaignObjective;
  tickCampaignObjectiveStatus();
  return state.outcome??=(campaignObjectiveResult(rules,campaignObjectiveProgress())??undefined);
}

function shapeCampaignConvoyTerrain(surface){
  const {start,transition,smoothingRadius,maxGradient}=campaignConvoyBalance.terrain;
  const result=surface.slice();
  const prefix=[0];
  for(const height of surface)prefix.push(prefix.at(-1)+height);
  for(let x=start-transition;x<surface.length;x++){
    const first=Math.max(0,x-smoothingRadius),last=Math.min(surface.length,x+smoothingRadius+1);
    const average=(prefix[last]-prefix[first])/(last-first);
    const blend=Math.min(1,(x-start+transition)/transition);
    const shaped=surface[x]+(average-surface[x])*blend;
    result[x]=x>start?clamp(shaped,result[x-1]-maxGradient,result[x-1]+maxGradient):shaped;
  }
  return result;
}

function campaignConvoyEscapeBoundary(){
  return W+campaignConvoyBalance.escapeOffset;
}

function campaignConvoyRoundsRemaining(rules,state){
  const moving=campaignObjectiveMotion?.turn?campaignObjectiveMotion.moving:null;
  const lead=Math.max(...units.filter(unit=>unit.objectiveAsset==='convoy'&&missionUnitLive(unit))
    .map(unit=>moving?.find(entry=>entry.unit===unit)?.from??unit.x));
  if(!Number.isFinite(lead))return 0;
  const nextMove=Math.max(combatRound,rules.graceRounds+1,moving?combatRound:state.convoyRound+1);
  return nextMove-combatRound+Math.max(1,Math.ceil((campaignConvoyEscapeBoundary()-lead)/rules.travel));
}

function campaignObjectiveReadout(progress){
  if(!campaignObjective)return [];
  progress??=campaignObjectiveProgress();
  const {rules,state}=campaignObjective;
  if(state.outcome==='defeat')return ['OBJECTIVE FAILED'];
  if(state.outcome==='victory')return ['OBJECTIVE SECURED'];
  if(rules.transports){
    const remaining=campaignConvoyRoundsRemaining(rules,state);
    return ['CONVOY · '+progress.intercepted+'/'+rules.required+' INTERCEPTED',
      'NEXT ESCAPE ~'+remaining+' '+(remaining===1?'ROUND':'ROUNDS')];
  }
  const relay=rules.relay?(progress.relay?'RELAY DISABLED':'OPTIONAL RELAY'):'';
  if(rules.survivors){
    const total=units.filter(unit=>['rescue','protected'].includes(unit.objectiveAsset)).length;
    const survival=progress.survivors+'/'+total;
    if(rules.rounds){
      const remaining=Math.max(0,rules.rounds-progress.round+1);
      return ['HOLDOUT · '+remaining+' '+(remaining===1?'ROUND':'ROUNDS')+' LEFT',
        'ASSETS '+survival+' · MINIMUM '+rules.survivors];
    }
    const name=rules.rescueCount?'RESCUE UNITS':'FACILITIES';
    return [name+' SURVIVING · '+survival,['MINIMUM '+rules.survivors,relay].filter(Boolean).join(' · ')];
  }
  if(rules.designate)return ['COMMANDER · '+(progress.commanderAlive?'ACTIVE':'ELIMINATED'),relay];
  return relay?[relay]:[];
}

function advanceCampaignObjectiveRound(){
  if(!campaignObjective)return;
  const {rules,state}=campaignObjective;
  if(!rules.reinforcements?.length||rules.reinforcements[state.released]!==combatRound||units.length>=9)return;
  const side=[W-55,W-147,57,151,Math.round(W*.7)].find(x=>
    units.every(unit=>!missionUnitLive(unit)||Math.abs(unit.x-x)>deploymentFooting(unit)+47));
  state.released++;
  if(side===undefined)return;
  const faction=activeSectorMission().factions[0];
  const t=phase3Forces.canField(faction,'stalker')?4:3;
  const max=chassisMaxHealth(t,battleProfile);
  const unit={t,x:side,max,hp:Math.round(max*.68),ammo:arsenal({t}).map(weapon=>weapon[3]),credits:0,ai:true,
    angle:side>units[0].x?180:0,power:65,factionId:faction,enemyUnitId:t===4?'stalker':'jackal',
    objectiveReinforcement:true};
  units.push(unit);
  initializeEnemyWeaponOrientation(unit,units[0]);
  if(typeof loadEnemyArt==='function')loadEnemyArt(unit.enemyUnitId);
  queueTacticalInfo('REINFORCEMENTS','Hostile reinforcements have arrived.','#ffbc76','↗');
}

function beginCampaignConvoyTurn(unit){
  if(!campaignObjective||unit.objectiveAsset!=='convoy')return false;
  const {rules,state}=campaignObjective;
  if(combatRound<=rules.graceRounds||state.convoyRound===combatRound)return false;
  state.convoyRound=combatRound;
  const moving=units.filter(target=>target.objectiveAsset==='convoy'&&missionUnitLive(target))
    .sort((a,b)=>b.x-a.x).map(target=>({unit:target,from:target.x,to:Math.min(campaignConvoyEscapeBoundary(),target.x+rules.travel)}));
  if(!moving.length)return false;
  campaignObjectiveMotion={age:0,turn:true,moving};
  busy=true;
  return true;
}

function campaignObjectiveWithdraw(){
  if(!campaignObjective||!['commander','hold','convoy'].includes(campaignObjective.rules.kind))return false;
  const moving=units.filter(unit=>unit!==units[0]&&missionUnitLive(unit)&&combatHostile(units[0],unit)&&!missionUnitPassive(unit))
    .map(unit=>({unit,from:unit.x,to:unit.x>units[0].x?W+55:-55}));
  if(typeof beginFortressAircraftWithdrawal==='function')beginFortressAircraftWithdrawal();
  if(!moving.length)return false;
  campaignObjectiveMotion={age:0,turn:false,moving};
  return true;
}

function tickCampaignObjectiveMotion(){
  if(!campaignObjectiveMotion||paused)return;
  const motion=campaignObjectiveMotion;
  const progress=windMotionReduced()?1:Math.min(1,++motion.age/(motion.turn?72:118));
  const eased=progress*progress*(3-2*progress);
  for(const {unit,from,to} of motion.moving){
    unit.x=from+(to-from)*eased;
    if(!motion.turn)unit.facing=to>from?1:-1;
    if(progress===1&&motion.turn&&to>=campaignConvoyEscapeBoundary()){unit.objectiveEscaped=true;unit.hp=0;campaignObjectiveDirty=true;}
    if(progress===1&&!motion.turn)unit.objectiveWithdrawn=true;
  }
  if(progress===1){
    campaignObjectiveMotion=null;
    if(motion.turn){campaignObjectiveDirty=true;busy=false;finish();}
  }
}

function validCampaignObjectiveCheckpoint(saved){
  const mission=saved.campaign?.sector?.missions?.[saved.round-1];
  const rules=mission?.regional?campaignRegionalObjectiveRules(mission):campaignObjectiveRules(mission?.operation);
  const state=saved.campaignObjective;
  const assets=saved.units.filter(unit=>unit?.objectiveAsset||unit?.objectiveCommander||unit?.objectiveReinforcement);
  if(!state)return assets.length===0;
  if(saved.mode!=='campaign'||!rules||mission.fortress||state.missionId!==mission.id||
    !Number.isInteger(state.convoyRound)||state.convoyRound<0||state.convoyRound>(saved.combatRound??1)||
    !Number.isInteger(state.released)||state.released<0||state.released>(rules.reinforcements?.length??0)||
    !Number.isInteger(state.initialTargets)||state.initialTargets<0||state.initialTargets>8||
    ['minimumAlert','lostAlert'].some(key=>state[key]!==undefined&&typeof state[key]!=='boolean')||
    (state.outcome!==undefined&&(!saved.over||!['victory','defeat'].includes(state.outcome))))return false;
  const expected={protected:rules.props??[],convoy:rules.transports??[],relay:rules.relay?['industrial_comms_relay']:[]};
  for(const [role,ids] of Object.entries(expected)){
    if(saved.units.filter(unit=>unit.objectiveAsset===role).map(unit=>unit.objectiveObject).join()!==ids.join())return false;
  }
  const installations=assets.filter(unit=>unit.objectiveAsset==='installation');
  const configured=scenarioInstallations(rules,saved.biome);
  if(installations.length>configured.length||installations.some((unit,index)=>{
    const item=configured[index];
    return unit.structureType!==item.type||unit.structureRelation!==item.relation||
      unit.factionId!==item.faction||unit.structureFoundation!==item.foundation;
  }))return false;
  const rescues=assets.filter(unit=>unit.objectiveAsset==='rescue');
  if(rules.rescueCount?(rescues.length<rules.rescueCount[0]||rescues.length>rules.rescueCount[1]):rescues.length)return false;
  if(assets.filter(missionUnitPassive).length!==state.initialTargets||
    assets.filter(unit=>unit.objectiveCommander).length!==Number(Boolean(rules.designate)))return false;
  return assets.every(unit=>unit!==saved.units[0]&&unit.ai===true&&
    (!unit.objectiveAsset||['protected','rescue','convoy','relay','installation'].includes(unit.objectiveAsset))&&
    (!unit.objectiveEscaped||unit.objectiveAsset==='convoy'&&unit.hp===0)&&
    (unit.objectiveAsset!=='rescue'||!unit.objectiveObject&&(unit.enemyUnitId?
      npcChassisOptions(unit.factionId??'local-militia',['light']).some(model=>model.id===unit.enemyUnitId&&model.seat===unit.t):
      rules.rescueSeats.includes(unit.t)))&&
    (unit.structureType===undefined||unit.objectiveAsset!=='convoy'&&unit.structureType===missionStructureType(unit.objectiveObject))&&
    (unit.structureScale===undefined||unit.structureType&&Number.isFinite(unit.structureScale)&&unit.structureScale>0&&unit.structureScale<=1)&&
    (!unit.objectiveAsset||!unit.vehicleId&&(!unit.enemyUnitId||unit.objectiveAsset==='rescue')));
}
