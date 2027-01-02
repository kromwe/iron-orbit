'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''},
  libraries:['01','02'].map(id=>require('../assets/campaign/sector-story-library-'+id+'.json'))});
for(const file of ['environment-catalog','config','force-registry','campaign-mission-art','campaign-objectives',
  'voice-clips','reserve-pod','story','campaign-content','sector-campaign','ground-vehicles','collision','combat','deployment','ai','fortress-installation-art','fortress-installations','missions']){
  vm.runInContext(fs.readFileSync(__dirname+'/../js/'+file+'.js','utf8'),context,{filename:file});
}
vm.runInContext(`
let W=1100,H=510;
const mode='campaign';
let terrain=Array(W).fill(416),units,active,combatRound=1,busy=false,paused=false,round=1,finishes=0;
let wind=0,gravity=biomeGravity("Highlands"),terrainRevision=0;
campaign={sector:{missions:[]}};
const queueTacticalInfo=()=>{};
const finish=()=>finishes++;
const windMotionReduced=()=>false;
const objectiveAlerts=[];
const combatComputer={announce:(key,text)=>objectiveAlerts.push([key,text]),tactical:(key,text)=>objectiveAlerts.push([key,text])};
const sample=(value)=>()=>value;
const sampleUnit=(x,factionId)=>({x,t:4,ai:true,hp:200,max:200,angle:180,factionId,ammo:[999,2,2,2,1]});
function deploy(kind,overrides={}){
  units=[{x:120,t:0,ai:false,hp:330,max:330,angle:5},sampleUnit(690,'crimson-dominion'),sampleUnit(910,'iron-marauders')];
  active={id:'test/'+kind,operation:{kind,...overrides},factions:['crimson-dominion','iron-marauders']};
  campaign.sector.missions=[active];
  combatRound=1;
  resetCampaignObjective(active,null,sample(.3));
}
const mobile=[{t:0},{t:2},{t:3},{t:4}];
const operation=(kind,options={})=>({operation:{kind,...options}});
assert.equal(selectBattlefieldLayout(operation('assault'),mobile,'Desert'),'standard');
assert.equal(selectBattlefieldLayout(operation('rescue'),mobile,'Desert'),'expanded');
assert.equal(selectBattlefieldLayout(operation('colony'),mobile,'Desert'),'wide');
assert.equal(selectBattlefieldLayout(operation('convoy'),mobile,'Desert'),'wide');
assert.equal(selectBattlefieldLayout(operation('assault'),mobile,'Desert',true),'fortress');
assert.equal(selectBattlefieldLayout(operation('joint',{battlefieldLayout:'wide'}),mobile,'Desert'),'wide');
assert.equal(validObjectiveAssignment({kind:'rescue',battlefieldLayout:'fortress'}),false);
for(const [profile,dimensions] of Object.entries(battlefieldLayouts)){
  battlefieldLayout=profile;
  W=dimensions.width;H=dimensions.height;
  terrain=Array(W).fill(H-94);
  deploy('colony',{props:['colony_greenhouse','colony_habitat','colony_grain_storage']});
  const facilities=units.filter(unit=>unit.structureType).sort((a,b)=>a.x-b.x);
  const hitboxes=facilities.map(campaignMissionObjectBody);
  for(let i=1;i<hitboxes.length;i++){
    const a=hitboxes[i-1],b=hitboxes[i];
    assert.ok(a.x+a.width/2<=b.x-b.width/2,'facilities have separate physical footprints');
  }
  for(const [i,body] of hitboxes.entries()){
    const piece=body.pieces[Math.floor(body.pieces.length/2)];
    const x=body.x+piece.reduce((total,point)=>total+point[0],0)/piece.length;
    const hit=traceProjectile({x,y:H-80,age:10},x,H-270,units[0],[body]);
    assert.equal(hit?.unit,facilities[i],profile+' swept collision uses world units');
  }
  assert.equal(Math.round(W*battlefieldProjection()),1100);
  assert.equal(Math.round(H*battlefieldProjection()),510);
}
battlefieldLayout='standard';W=1100;H=510;terrain=Array(W).fill(416);
const kinds=new Set();
for(const library of libraries)for(const definition of library.sectors){
  for(const stage of definition.stages){
    if(stage.operation){assert.ok(validObjectiveAssignment(stage.operation),definition.id+'/'+stage.id);kinds.add(stage.operation.kind);}
    if(stage.fortress)assert.equal(stage.operation,undefined);
  }
}
assert.deepEqual([...kinds].sort(),Object.keys(campaignObjectiveProfiles).sort());
assert.equal(validObjectiveAssignment({kind:'rescue',rescueCount:[0,3]}),false);
assert.equal(validObjectiveAssignment({kind:'hold',rounds:3,reinforcements:[2,2]}),false);
assert.equal(validObjectiveAssignment({kind:'convoy',required:5}),false);

for(const kind of ['assault','joint','ambush','contested']){
  deploy(kind);
  assert.deepEqual(campaignObjectiveReadout(),[],'Elimination has no redundant hostile counter');
  assert.equal(campaignObjectiveResult(campaignObjective.rules,campaignObjectiveProgress()),null);
  for(const unit of units.slice(1))unit.hp=0;
  assert.equal(settleCampaignObjective(),'victory',kind);
}
deploy('rescue');
const protectedRescues=units.filter(unit=>unit.objectiveAsset==='rescue');
assert.match(campaignObjectiveRequirement(campaignObjective.rules),/one disabled friendly unit/);
protectedRescues[0].hp=0;
updateCampaignObjectiveAlerts();
updateCampaignObjectiveAlerts();
assert.deepEqual(objectiveAlerts.map(([key])=>key),['objective-minimum']);
const savedThreshold={...campaignObjective.state};
resetCampaignObjective(active,savedThreshold);
assert.equal(objectiveAlerts.length,1,'restoring a threshold does not replay the warning');
protectedRescues[1].hp=0;
updateCampaignObjectiveAlerts();
updateCampaignObjectiveAlerts();
assert.deepEqual(objectiveAlerts.map(([key])=>key),['objective-minimum','objective-lost']);
deploy('ambush');
assert.ok(units[1].x<units[0].x&&units[2].x>units[0].x);
deploy('rescue');
const rescues=units.filter(unit=>unit.objectiveAsset==='rescue');
assert.equal(rescues.length,2);
assert.ok(rescues.every(unit=>npcCanDeployChassis(unit.factionId,unit.enemyUnitId)));
for(const id of playerUnitIds){
  assert.equal(phase3Forces.canField(ironOrbitFactionId,id),true);
  for(const faction of phase3Forces.factions.filter(faction=>faction.id!==ironOrbitFactionId))
    assert.equal(phase3Forces.canField(faction.id,id),false);
  assert.equal(npcCanDeployChassis(ironOrbitFactionId,id),false);
}
assert.ok(npcChassisOptions('local-militia').every(model=>
  ['light','medium'].includes(phase3Forces.enemyUnit(model.id).weightClass)));
assert.ok(rescues.every(unit=>unit.x<units[0].x&&unit.hp<unit.max&&missionUnitPassive(unit)));
assert.deepEqual(campaignObjectiveReadout(),['RESCUE UNITS SURVIVING · 2/2','MINIMUM 1']);
assert.equal(battleFactionStatus(rescues[0]),'friendly');
assert.equal(combatHostile(units[0],rescues[0]),false);
assert.equal(combatHostile(units[1],rescues[0]),true);
assert.ok(missionObjectiveTargetScore(units[1],rescues[0])>0);
units[1].hp=units[2].hp=rescues[0].hp=0;
assert.equal(settleCampaignObjective(),'victory');
deploy('rescue');
units.filter(missionUnitPassive).forEach(unit=>unit.hp=0);
assert.equal(settleCampaignObjective(),'defeat');

for(const kind of ['colony','infrastructure']){
  deploy(kind);
  const site=units.find(unit=>unit.objectiveAsset==='protected');
  const body=campaignMissionObjectBody(site);
  assert.ok(body.pieces.length>=7&&body.width>60&&body.height>20);
  const hull=body.pieces[Math.floor(body.pieces.length/2)];
  const localX=hull.reduce((sum,point)=>sum+point[0],0)/hull.length;
  const contact=traceProjectile({x:site.x+localX,y:425,age:10},site.x+localX,280,units[0],[body]);
  assert.equal(contact.unit,site,'Swept projectile hits the visible '+kind+' structure');
  assert.notEqual(traceProjectile({x:site.x+100,y:425,age:10},site.x+100,280,units[0],[body])?.unit,site);
  assert.equal(analyzeOrbitalTarget(site.x,units[0]).friendly[0].unit,site);
  assert.equal(ballisticImpactDamage(site,site.x,body.y-14,70,48,.7,false)>0,true);
  assert.equal(combatHostile(units[0],site),false);
  if(kind==='infrastructure'){site.hp=0;assert.equal(settleCampaignObjective(),'defeat');}
  else{
    site.hp=0;units[1].hp=units[2].hp=0;
    assert.equal(settleCampaignObjective(),'victory');
  }
}
const siteDefinitions=[
  {type:'heavy_artillery',x:250,relation:'friendly',faction:'local-militia'},
  {type:'communications_relay',x:490,relation:'neutral',faction:'frontier-collective',foundation:'none'},
  {type:'fuel_storage_facility',x:890,relation:'hostile',faction:'crimson-dominion'}
];
assert.equal(validObjectiveAssignment({kind:'assault',installations:[{...siteDefinitions[0],type:'invalid'}]}),false);
deploy('assault',{installations:siteDefinitions});
const modularSites=units.filter(unit=>unit.objectiveAsset==='installation');
assert.deepEqual(modularSites.map(battleFactionStatus),['friendly','neutral','hostile']);
assert.equal(combatHostile(units[0],modularSites[1]),false);
for(const [index,site] of modularSites.entries()){
  const solid=campaignMissionObjectBody(site);
  const piece=solid.pieces[Math.floor(solid.pieces.length/2)];
  const localX=piece.reduce((sum,point)=>sum+point[0],0)/piece.length;
  const hit=traceProjectile({x:solid.x+localX,y:425,age:10},solid.x+localX,225,units[0],[solid]);
  assert.equal(hit?.unit,site);
  assert.equal(site.max,battlefieldStructureRegistry[siteDefinitions[index].type].hp);
}
const structureSave={mode:'campaign',round:1,combatRound:1,campaign,units,campaignObjective:campaignObjective.state};
assert.ok(validCampaignObjectiveCheckpoint(structureSave));
assert.equal(validCampaignObjectiveCheckpoint({...structureSave,units:units.map(unit=>unit===modularSites[1]?
  {...unit,structureRelation:'hostile'}:unit)}),false);
deploy('infrastructure');
assert.deepEqual(units.filter(unit=>unit.objectiveAsset==='protected').map(unit=>[unit.structureType,unit.max]),
  [['industrial_ore_processor',187],['industrial_fuel_refinery',198]]);
const oldSites=units.map(unit=>{const copy={...unit};delete copy.structureType;delete copy.structureScale;return copy;});
assert.ok(validCampaignObjectiveCheckpoint({mode:'campaign',round:1,campaign,units:oldSites,campaignObjective:campaignObjective.state}));
for(const [kind,ids] of Object.entries({
  colony:['colony_greenhouse','colony_habitat','colony_grain_storage'],
  infrastructure:['industrial_ore_processor','industrial_fuel_refinery'],
  hold:['communications_relay']
})){
  deploy(kind);
  const buildings=units.filter(unit=>unit.objectiveAsset==='protected');
  assert.deepEqual(buildings.map(unit=>unit.structureType),ids);
  for(const unit of buildings){
    const active=standaloneStructureFrame(unit);
    const front=campaignMissionObjectBody(unit);
    assert.ok(active.frame.height>=70&&active.frame.height<140,unit.structureType);
    assert.equal(active.state,'operational');
    const original=terrain;
    const craterX=unit.x, radius=active.frame.width*.27;
    terrain=original.map((y,x)=>y+Math.max(0,1-Math.abs(craterX-x)/radius)*26);
    const contact=standaloneStructureFrame(unit);
    assert.equal(contact.floor,active.floor,'The original foundation bridges excavated terrain');
    terrain=original;
    const max=unit.max;
    unit.hp=Math.floor(max*.51);
    assert.equal(standaloneStructureFrame(unit).state,'damaged');
    assert.ok(collisionBodies().some(body=>body.unit===unit),unit.structureType);
    unit.hp=0;
    assert.equal(standaloneStructureFrame(unit).state,'destroyed');
    assert.ok(!collisionBodies().some(body=>body.unit===unit),unit.structureType);
    assert.ok(front.pieces.length>5);
    unit.hp=max;
  }
  const extents=collisionBodies().filter(body=>body.unit).map(body=>{
    const scale=body.facing*(body.scale||1);
    const xs=(body.pieces??mechHitPieces[body.type]).flat().map(([x])=>body.x+x*scale);
    return [Math.min(...xs),Math.max(...xs)];
  }).sort((a,b)=>a[0]-b[0]);
  assert.ok(extents.every(([left,right],index)=>left>=0&&right<W&&(!index||left>extents[index-1][1])),
    JSON.stringify(extents));
}
deploy('commander');
assert.equal(units[1].objectiveCommander,true);
units[1].hp=0;
assert.equal(settleCampaignObjective(),'victory');
assert.ok(units[2].hp>0);
assert.ok(campaignObjectiveWithdraw());
for(let i=0;i<120;i++)tickCampaignObjectiveMotion();
assert.equal(units[2].objectiveWithdrawn,true);
assert.equal(units[2].hp,200,'Retreat is not death or salvage');

const savedAssignment={kind:'convoy',travel:81,graceRounds:2};
assert.equal(campaignObjectiveRules(savedAssignment).travel,40.5);
assert.equal(campaignObjectiveRules(savedAssignment).travel,40.5);
assert.equal(savedAssignment.travel,81);
for(const biome of Object.keys(environmentDefinitions)){
  for(let seed=0;seed<16;seed++){
    const source=Array.from({length:W},(_,x)=>clamp(345+65*Math.sin(x/125+seed)
      +36*Math.sin(x/53+seed*.31)+15*Math.sin(x/23),175,455));
    terrain=source;
    deploy('convoy');
    const convoy=units.filter(missionUnitPassive);
    assert.deepEqual(convoy.map(unit=>unit.hp),[59,64,70]);
    assert.ok(convoy.every((unit,index)=>!index||unit.x-convoy[index-1].x>=
      (campaignMissionArt[unit.objectiveObject].worldWidth+campaignMissionArt[convoy[index-1].objectiveObject].worldWidth)/2));
    const {start,transition,maxGradient}=campaignConvoyBalance.terrain;
    const pads=applyDeploymentPads(source,units.filter(unit=>!missionUnitPassive(unit)));
    assert.deepEqual(terrain.slice(0,start-transition),pads.slice(0,start-transition),biome);
    assert.ok(terrain.slice(start+1).every((y,index)=>Math.abs(y-terrain[start+index])<=maxGradient+1e-9),biome);
    assert.ok(Math.max(...terrain.slice(start))-Math.min(...terrain.slice(start))>10,biome);
    const savedTerrain=terrain.slice(), saved={...campaignObjective.state};
    resetCampaignObjective(active,saved);
    assert.equal(campaignObjective.rules.travel,33);
    assert.deepEqual(terrain,savedTerrain,'restoring does not reshape terrain');
  }
}
terrain=Array(W).fill(416);
deploy('convoy');
let trucks=units.filter(missionUnitPassive);
assert.equal(campaignObjectiveRules(active.operation).travel,33);
assert.equal(campaignConvoyRoundsRemaining(campaignObjective.rules,campaignObjective.state),12);
const oldWindow=Math.ceil((campaignConvoyEscapeBoundary()-trucks.at(-1).x)/66);
assert.equal(oldWindow,6);
assert.deepEqual(campaignObjectiveReadout(),['CONVOY · 0/3 INTERCEPTED','NEXT ESCAPE ~12 ROUNDS']);

assert.equal(beginCampaignConvoyTurn(trucks[0]),false);
combatRound=2;
trucks.at(-1).x=campaignConvoyEscapeBoundary()-20;
assert.equal(beginCampaignConvoyTurn(trucks[0]),true);
const position=trucks[0].x;
terrain=terrain.map((y,x)=>y+Math.max(0,85-Math.abs(x-position-22)*3));
paused=true;tickCampaignObjectiveMotion();
assert.equal(trucks[0].x,position);
paused=false;
for(let i=0;i<74;i++){
  tickCampaignObjectiveMotion();
  const pose=missionObjectPose(trucks[0]);
  assert.ok(Number.isFinite(pose.y)&&Math.abs(pose.angle)<=campaignConvoyBalance.terrain.maxPitch);
}
assert.equal(trucks[0].x,position+33,'crater traversal does not stall the convoy');
assert.equal(finishes,1);
assert.equal(trucks.at(-1).objectiveEscaped,true);
assert.equal(settleCampaignObjective(),'defeat');
assert.equal(beginCampaignConvoyTurn(trucks[1]),false,'One move per round');
terrain=Array(W).fill(416);
deploy('convoy');
{
  const truck=units.find(unit=>unit.objectiveAsset==='convoy');
  const original=missionObjectPose(truck);
  terrain.fill(472,Math.floor(truck.x-61),Math.ceil(truck.x+62));
  terrainRevision++;
  for(let tick=0;tick<150;tick++)tickGroundVehicles();
  const pose=missionObjectPose(truck),body=campaignMissionObjectBody(truck);
  assert.ok(pose.y>=470&&pose.y>original.y,'a stationary convoy transport settles into an excavated lane');
  assert.deepEqual([body.x,body.y],[pose.x,pose.y]);
  assert.equal(campaignObjective.state.convoyRound,0,'settlement does not move the convoy clock');
}

deploy('convoy');
trucks=units.filter(missionUnitPassive);
trucks.forEach(unit=>unit.hp=0);
assert.equal(settleCampaignObjective(),'victory');

terrain.fill(416);
deploy('hold',{reinforcementArrival:{side:'right',flankChance:0}});
assert.deepEqual(campaignObjectiveReadout(),['HOLDOUT · 4 ROUNDS LEFT','ASSETS 1/1 · MINIMUM 1']);
assert.deepEqual(campaignObjectiveReadout({...campaignObjectiveProgress(),round:4}),
  ['HOLDOUT · 1 ROUND LEFT','ASSETS 1/1 · MINIMUM 1']);
const persistence=()=>JSON.parse(JSON.stringify({mode,round,combatRound,campaign,units,terrain,campaignObjective:campaignObjective.state,over:false}));
assert.equal(validCampaignObjectiveCheckpoint(persistence()),true);
combatRound=2;
assert.equal(advanceCampaignObjectiveRound(),true);
assert.equal(advanceCampaignObjectiveRound(),undefined);
const pending=campaignObjective.state.incoming;
assert.equal(pending.method,'ground');
assert.equal(pending.side,1);
assert.ok(Math.abs(pending.x-units[0].x)>=W*.32);
assert.equal(units.filter(unit=>unit.objectiveReinforcement).length,0);
assert.equal(objectiveAlerts.filter(([key])=>key.startsWith('reinforcement-')).length,1);
paused=true;
tickCampaignReinforcements();
assert.equal(pending.age,0);
paused=false;
for(let tick=0;tick<70;tick++)tickCampaignReinforcements();
const checkpoint=persistence();
assert.ok(validCampaignObjectiveCheckpoint(checkpoint));
units=checkpoint.units;
resetCampaignObjective(active,checkpoint.campaignObjective);
assert.equal(advanceCampaignObjectiveRound(),undefined);
for(let tick=0;tick<200;tick++)tickCampaignReinforcements();
assert.equal(units.filter(unit=>unit.objectiveReinforcement).length,1,'Resuming mid-arrival completes one wave');
assert.equal(combatRound,2);
assert.equal(objectiveAlerts.filter(([key])=>key.startsWith('reinforcement-')).length,1);
units.filter(unit=>unit!==units[0]).forEach((unit,index)=>unit.x=385+index*90);
combatRound=3;
assert.equal(advanceCampaignObjectiveRound(),true);
assert.equal(campaignObjective.state.incoming.method,'pod');
for(let tick=0;tick<300;tick++)tickCampaignReinforcements();
assert.equal(units.filter(unit=>unit.objectiveReinforcement).length,2);
assert.equal(combatRound,3);
combatRound=4;
assert.equal(settleCampaignObjective(),undefined);
combatRound=5;
assert.equal(settleCampaignObjective(),'victory');
terrain.fill(416);
deploy('hold',{reinforcementArrival:{side:'left',flankChance:0}});
units[0].x=910;
for(const [index,unit] of units.slice(1).entries())unit.x=420+index*90;
combatRound=2;
assert.equal(advanceCampaignObjectiveRound(),true);
assert.equal(campaignObjective.state.incoming.side,-1);
assert.ok(objectiveAlerts.some(([,line])=>line==='Hostile reinforcements approaching from the left.'));
terrain.fill(416);
deploy('hold');
combatRound=2;
for(const [index,unit] of units.entries())unit.x=100+index*270;
for(let x=0;x<W;x++)terrain[x]=x%14<7?317:487;
assert.equal(advanceCampaignObjectiveRound(),undefined,'Unsafe terrain defers instead of forcing a deployment');
assert.equal(campaignObjective.state.released,0);
{
  let measured=0;
  for(const kind of Object.keys(campaignObjectiveProfiles))for(const world of campaignBiomes)for(let seed=1;seed<=4;seed++){
    let value=seed*199;
    const random=()=>((value=Math.imul(value,1664525)+1013904223>>>0)/2**32);
    units=[{x:100,t:0,ai:false,hp:330,max:330,angle:5},
      sampleUnit(690,'crimson-dominion'),sampleUnit(930,'iron-marauders')];
    if(kind==='joint'||kind==='contested'){
      units.push(sampleUnit(420,'local-militia'));
    }
    active={id:'artillery/'+kind,operation:{kind},factions:['crimson-dominion','iron-marauders'],
      ...(kind==='joint'||kind==='contested'?{participants:[
        {id:'crimson-dominion',relation:'hostile'},
        {id:'iron-marauders',relation:'hostile'},
        {id:'local-militia',relation:kind==='joint'?'friendly':'neutral'}
      ]}:{})};
    campaign.sector.missions=[active];
    battlefieldLayout=selectBattlefieldLayout(active,units,world);
    ({width:W,height:H}=battlefieldLayouts[battlefieldLayout]);
    const p=random()*6,q=random()*6;
    terrain=Array.from({length:W},(_,x)=>clamp(345+65*Math.sin(x/125+p)+
      36*Math.sin(x/53+q)+15*Math.sin(x/23),175,455)+(H-510)*.78);
    gravity=biomeGravity(world);
    wind=hasAtmosphericWind(world)?(seed%2?-1:1)*.016:0;
    resetCampaignObjective(active,null,random);
    const player=units[0];
    const movers=units.filter(unit=>unit!==player&&!missionUnitPassive(unit)&&combatHostile(player,unit));
    const profile=artilleryDeploymentProfile(campaignObjective.rules);
    const span=movers.map(unit=>Math.abs(unit.x-player.x)/W);
    assert.ok(span.every(value=>value>=profile.minimum-.005),JSON.stringify({kind,world,seed,span}));
    if(!profile.flanking&&kind!=='convoy')
      assert.ok(span.some(value=>value>=.445&&value<=.755),JSON.stringify({kind,world,seed,span}));
    if(kind==='ambush')assert.ok(movers.some(unit=>unit.x<player.x)&&movers.some(unit=>unit.x>player.x));
    if(kind==='colony')assert.equal(units.filter(unit=>unit.objectiveAsset==='protected'&&unit.x>player.x&&
      unit.x<Math.min(...movers.map(enemy=>enemy.x))).length,2);
    const ordered=units.slice().sort((a,b)=>a.x-b.x);
    for(const [i,unit] of ordered.entries()){
      const half=Math.ceil(deploymentFooting(unit));
      assert.ok(unit.x-half>=0&&unit.x+half<W,JSON.stringify({kind,world,seed,unit}));
      if(i)assert.ok(unit.x-ordered[i-1].x>=half+deploymentFooting(ordered[i-1])-5,
        JSON.stringify({kind,world,seed,ordered:ordered.map(unit=>[unit.t,unit.x,unit.structureType])}));
      if(kind!=='convoy')
        assert.ok(Math.abs(ground(unit.x-10)-ground(unit.x+10))<1e-8,'level footing at '+kind);
    }
    const bodies=collisionBodies(), top=Math.min(...terrain);
    const targets=kind==='convoy'?units.filter(unit=>unit.objectiveAsset==='convoy'):movers;
    assert.ok(targets.some(unit=>deploymentCanEngage(player,unit,bodies,top)),
      JSON.stringify({kind,world,seed,positions:units.map(unit=>unit.x)}));
    measured++;
  }
  console.log('Verified '+measured+' seeded operation deployments with position, footing, clearances and artillery reach.');
}
resetCampaignObjective();
assert.equal(campaignObjective,null);
`,context);
vm.runInContext(`
let testThreat='HIGH';
function campaignRemainingThreat(){return {label:testThreat};}
for(const kind of ['colony','infrastructure','hold']){
  deploy(kind);
  const asset=units.find(unit=>unit.objectiveAsset==='protected');
  const original=missionObjectDefinition(asset.objectiveObject).armour;
  assert.equal(asset.max,Math.round(original*1.65*(kind==='colony'?1:1.20)));
  assert.equal(asset.hp,asset.max);
  const priority=campaignObjectiveProfiles[kind].targetPriority*.35;
  assert.equal(campaignObjective.rules.targetPriority,priority);
  asset.hp-=37;
  resetCampaignObjective(active,campaignObjective.state);
  assert.equal(campaignObjective.rules.targetPriority,priority);
  assert.equal(asset.hp,asset.max-37);
  assert.equal(units.filter(unit=>unit.objectiveAsset==='protected').length,campaignObjective.rules.props.length);
}
for(const [tier,base,extra] of [['LOW',1.2,1.2],['MODERATE',1.4,1.3],['HIGH',1.65,1.2],['SEVERE',1.75,1],['EXTREME',1.8,1]]){
  testThreat=tier;
  for(const survivors of [1,2]){
    deploy('infrastructure',{survivors});
    const assets=units.filter(u=>u.objectiveAsset==='protected');
    assert.equal(assets.length,2);
    for(const asset of assets){
      const armour=missionObjectDefinition(asset.objectiveObject).armour;
      assert.equal(asset.hp,Math.round(armour*base*(survivors===2?extra:1)));
    }
  }
}
deploy('rescue');
assert.equal(campaignObjective.rules.targetPriority,campaignObjectiveProfiles.rescue.targetPriority);
console.log('Protection armour, target priority, checkpoint damage and rescue isolation passed.');
`,context);
const manifest=require('../assets/audio/kristin/manifest.json');
const artPath=__dirname+'/../assets/images/mission/';
const art=fs.readdirSync(artPath);
assert.equal(art.length,18);
for(const filename of art){
  const png=fs.readFileSync(artPath+filename);
  assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
  assert.equal(png[25],6,'RGBA mission artwork');
  assert.equal(png.readUInt32BE(16),410);
  if(filename.endsWith('_intact.png')){
    const wreck=fs.readFileSync(artPath+filename.replace('_intact','_wreck'));
    assert.deepEqual(png.subarray(16,24),wreck.subarray(16,24),'Match intact and wreck canvas anchors');
  }
}
for(const phrase of vm.runInContext('Object.values(campaignObjectiveProfiles).slice(1).map(rule=>combatVoiceKey(rule.order))',context))
  assert.ok(manifest.clips[phrase],'Missing offline objective order '+phrase);
const configuredVoice=vm.runInContext(`
  [...new Set(libraries.flatMap(library=>library.sectors.flatMap(sector=>sector.stages
    .map(stage=>campaignObjectiveRequirement(campaignObjectiveRules(stage.operation))).filter(Boolean)))),
    ...Object.values(campaignObjectiveAlerts)].map(combatVoiceKey)
`,context);
assert.equal(configuredVoice.length,8);
for(const phrase of configuredVoice)assert.ok(manifest.clips[phrase],'Missing offline mission requirement '+phrase);
console.log('Ten authored operation types, rescue, protected structures, swept collisions, convoy escape, commander retreat, scheduled reinforcements and restored objectives passed.');
