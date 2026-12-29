'use strict';

function mobilityDefinition(category, {jumpJets=false,hovering=false} = {}) {
  const ground=category!=='aircraft';
  return {domain:ground?'ground':'air',groundMovement:ground,jumpJets,jumpDistance:null,
    hovering,jumpCooldownTurns:null};
}

function validateMobility(category, weightClass, movement) {
  registryAssert(['ground','air'].includes(movement?.domain) &&
    ['groundMovement','jumpJets','hovering'].every(key=>typeof movement[key]==='boolean') &&
    (movement.jumpDistance===null || (Number.isFinite(movement.jumpDistance)&&movement.jumpDistance>0)) &&
    (movement.jumpCooldownTurns===null || (Number.isSafeInteger(movement.jumpCooldownTurns)&&movement.jumpCooldownTurns>=0)),
    'Invalid mobility definition');
  registryAssert(category!=='mech'||['light','medium','heavy','superheavy'].includes(weightClass),'Invalid mech weight class');
  registryAssert(!movement.jumpJets||(category==='mech'&&['light','medium'].includes(weightClass)),
    'Jump jets require a light or medium mech');
  registryAssert(!(category==='mech'&&['heavy','superheavy'].includes(weightClass)&&movement.hovering),
    'Heavy and superheavy mechs cannot hover');
  registryAssert(movement.jumpJets||(movement.jumpDistance===null&&movement.jumpCooldownTurns===null),
    'Jump distance and cooldown require jump jets');
}

// Preserve numeric checkpoint seats. Player mobility is authored by chassis ID.
const playerChassis = Object.freeze(types.map(([name],saveSlot)=>{
  const id=playerUnitIds[saveSlot];
  const weightClass=['medium','medium','heavy','medium','light','superheavy'][saveSlot];
  const jump=playerJumpProfiles[id];
  const movement=mobilityDefinition('mech',{jumpJets:Boolean(jump),hovering:Boolean(jump)});
  if(jump)Object.assign(movement,{jumpDistance:jump.range,jumpCooldownTurns:jump.recharge,tacticalJump:jump});
  validateMobility('mech',weightClass,movement);
  return Object.freeze({id,name,saveSlot,owner:'iron-orbit',category:'mech',weightClass,capabilities:Object.freeze({movement:Object.freeze(movement)})});
}));

const phase3Artwork = 'docs/design/phase-3/artwork/';
const foundingFactions = [
  ['crimson-dominion','Crimson Dominion',['#982e39','#282e36','#b9b9bd'],'top-left','CD','▰','chevron',[5,8,9],.70,1.05,{}],
  ['obsidian-syndicate','Obsidian Syndicate',['#763fc3','#20212b','#c5a5fb'],'top-right','OS','◆','split',[6,7,3],.62,1.20,{ew:10}],
  ['iron-marauders','Iron Marauders',['#ae6132','#272321','#d9aa75'],'bottom-left','IM','▲','bands',[4,1,2],.32,1.40,{close:10}],
  ['helix-coalition','Helix Coalition',['#647042','#262d22','#d5b354'],'bottom-right','HC','✚','blocks',[2,3,4,6],.48,1.10,{coordinated:6}]
].map(([id,name,[primary,secondary,accent],region,code,mark,pattern,seats,range,retaliation,traits]) => ({
  id, name, palette:{primary,secondary,accent},
  insignia:{detailed:{concept:phase3Artwork+'factions/founding-insignias.png',region},simplified:id},
  appearance:{code,mark,pattern}, doctrine:{seats,range,retaliation,...traits},
  preferredUnitIds:[], exclusiveUnitIds:[], campaignIds:[], territoryIds:[]
}));

// Expansion insignias are traced from the approved concept sheet.
const expansionFactionBlueprints=[
  ['axiom-directorate','Axiom Directorate','#59B9CE','#182B31','#B4DDE2','AX','artillery',[7,6,2]],
  ['zenith-ascendancy','Zenith Ascendancy','#7199FF','#202C51','#E3EBFF','ZA','air',[4,3,2]],
  ['bastion-authority','Bastion Authority','#CD7389','#30232D','#D4B7BE','BA','attrition',[2,5,8]],
  ['frontier-collective','Frontier Collective','#E6DCC3','#3D4A55','#95A9BA','FC','irregular',[3,4,2]],
  ['local-militia','Local Militia','#A8A17F','#41423B','#CBC6AE','LM','militia',[4,3,2]]
].map(([id,name,primary,secondary,accent,code,profile,seats])=>({
  id,name,palette:{primary,secondary,accent},insignia:{detailed:{concept:phase3Artwork+'factions/expansion-insignias.png'},simplified:id},
  appearance:{code,mark:'◇',pattern:({artillery:'split',air:'chevron',attrition:'blocks',irregular:'bands',militia:'split'})[profile],
    ...(['irregular','attrition'].includes(profile)?{paintLight:profile==='irregular'?52:16}:{})}, doctrine:{profile,seats},
  ...(profile==='militia'?{standardOpposition:false,fieldableUnitIds:['stalker','jackal','enforcer','scouter','rampart'],
    localNames:['Mining Militia','Farmstead Defenders','Colonial Guard']}:{}),
  preferredUnitIds:[],exclusiveUnitIds:[],campaignIds:[],territoryIds:[]
}));

const enemyUnitDesigns = [
  ['stalker','mech','light reconnaissance',1],
  ['jackal','mech','light skirmisher',2],
  ['raptor','mech','medium attack',3],
  ['enforcer','mech','frontline assault',4],
  ['spectre','mech','electronic warfare',5],
  ['scorpion','mech','artillery',6],
  ['juggernaut','mech','heavy siege',7],
  ['hellfire','mech','heavy missile platform',8],
  ['executor','mech','elite assault',9],
  ['leviathan','mech','superheavy command and boss',10],
  ['scouter','ground-vehicle','reconnaissance tank',1],
  ['rampart','ground-vehicle','assault tank',2],
  ['barrage','ground-vehicle','missile carrier',3],
  ['thunderbolt','ground-vehicle','mobile artillery',4],
  ['talon','aircraft','fighter',1],
  ['wraith','aircraft','advanced strike fighter',2],
  ['harbinger','aircraft','heavy bomber',3],
  ['viper','aircraft','attack helicopter',4]
].map(([id,category,role,number]) => {
  const weightClass=category==='mech'?['light','light','medium','medium','medium','medium','heavy','heavy','heavy','superheavy'][number-1]:null;
  const movement=mobilityDefinition(category,{jumpJets:id==='jackal'||id==='stalker',hovering:id==='viper'||id==='stalker'||id==='jackal'});
  if(id==='stalker')Object.assign(movement,{jumpDistance:108,jumpCooldownTurns:3});
  if(id==='jackal')Object.assign(movement,{jumpDistance:133,jumpCooldownTurns:4});
  const folder = {mech:'mechs','ground-vehicle':'vehicles',aircraft:'aircraft'}[category];
  return {
    id, name:unitDisplayName(id), category, role, weightClass, readiness:['stalker','jackal','enforcer','juggernaut','hellfire','spectre','scorpion','executor','leviathan'].includes(id)?'production':'concept',
    conceptArt:id==='executor'?'assets/images/executor-v6/core.webp':phase3Artwork+folder+'/'+String(number).padStart(2,'0')+'-'+id+'.png',
    physical:{lengthMetres:id==='viper'?14.9:null,widthMetres:null,
      heightMetres:({stalker:7.6,jackal:8.4,executor:14.6,leviathan:18.9})[id]??null},
    battlefield:{relativeScale:null,collisionGeometry:null,weaponPivots:null,muzzlePoints:null},
    assets:{body:id==='executor'?'./assets/images/executor-v6/core.webp':id==='leviathan'?'./assets/images/leviathan-v4/core.webp':['spectre','scorpion'].includes(id)?'./assets/images/quadrupeds/'+id+'.png':id==='enforcer'?'./assets/images/enforcer/ef04-enforcer-parts.png':id==='stalker'?'./assets/images/stalker/chassis.png':id==='jackal'?'./assets/images/jackal/body.png':null,
      weapons:id==='stalker'?['./assets/images/stalker/upper-arm.png','./assets/images/stalker/cannon.png']:null,
      liveryMask:null,insigniaAnchors:null,damageOverlays:null,wreck:id==='stalker'?'./assets/images/stalker/wreck.png':id==='jackal'?'./assets/images/jackal/wreck.png':null,
      movementAnimation:null,attackAnimation:null},
    capabilities:{
      armor:null, shields:null, weaponMounts:[], weaponClasses:[],
      movement,
      electronicWarfare:null, targeting:null, communications:null, power:null,
      componentDamage:null, attackRuns:null, antiAir:null, destruction:null, salvage:null
    },
    // Density is relative to Earth's sea-level atmosphere. Null is uncalibrated.
    environment:{requiresAtmosphericDensity:id==='viper',minimumRelativeDensity:null}
  };
});

const factionRelationships = new Set(['allied','hostile','neutral']);
const registryId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const registryColour = /^#[a-f0-9]{6}$/i;

function registryAssert(value,message) {
  if (!value) throw new TypeError(message);
}

function immutableRegistryData(value) {
  if (Array.isArray(value)) return Object.freeze(value.map(immutableRegistryData));
  if (value !== null && typeof value === 'object')
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([key,item])=>[key,immutableRegistryData(item)])));
  return value;
}

function indexForceRecords(records,kind) {
  registryAssert(Array.isArray(records),'Expected '+kind+' records');
  const indexed=new Map();
  for(const record of records){
    registryAssert(typeof record?.id==='string' && registryId.test(record.id) &&
      typeof record.name==='string' && record.name.trim(), 'Invalid '+kind+' identity');
    registryAssert(!indexed.has(record.id),'Duplicate '+kind+' ID: '+record.id);
    indexed.set(record.id,immutableRegistryData(record));
  }
  return indexed;
}

function createForceRegistry({factions,units,ownedChassis=[],relationships=[],defaultRelationship='neutral'}) {
  registryAssert(factionRelationships.has(defaultRelationship),'Invalid default faction relationship');
  const factionIndex=indexForceRecords(factions,'faction');
  const unitIndex=indexForceRecords(units,'enemy unit');
  const exclusiveOwners=new Map(), relations=new Map();
  const chassisOwners=new Map(ownedChassis.map(({id,owner})=>[id,owner]));
  for(const entry of unitIndex.values()){
    registryAssert(['mech','ground-vehicle','aircraft'].includes(entry.category) &&
      typeof entry.role==='string' && entry.role.trim(),'Invalid enemy category or role: '+entry.id);
    registryAssert(entry.capabilities && Array.isArray(entry.capabilities.weaponMounts) &&
      Array.isArray(entry.capabilities.weaponClasses),'Invalid enemy capabilities: '+entry.id);
    validateMobility(entry.category,entry.weightClass,entry.capabilities.movement);
    registryAssert(['lengthMetres','widthMetres','heightMetres'].every(key=>
      entry.physical?.[key]===null || (Number.isFinite(entry.physical?.[key])&&entry.physical[key]>0)),
      'Invalid physical dimensions: '+entry.id);
    registryAssert(entry.battlefield?.relativeScale===null ||
      (Number.isFinite(entry.battlefield?.relativeScale)&&entry.battlefield.relativeScale>0),
      'Invalid battlefield scale: '+entry.id);
    const environment=entry.environment;
    registryAssert(typeof environment?.requiresAtmosphericDensity==='boolean' &&
      (environment.minimumRelativeDensity===null ||
        (Number.isFinite(environment.minimumRelativeDensity)&&environment.minimumRelativeDensity>0)),
      'Invalid atmospheric restriction: '+entry.id);
  }
  for(const faction of factionIndex.values()){
    registryAssert(['primary','secondary','accent'].every(key=>
      typeof faction.palette?.[key]==='string'&&registryColour.test(faction.palette[key])),
      'Invalid faction palette: '+faction.id);
    if(faction.appearance)registryAssert(/^[A-Z0-9]{1,5}$/.test(faction.appearance.code)&&
      typeof faction.appearance.mark==='string'&&faction.appearance.mark.length<=4&&
      ['chevron','split','bands','blocks'].includes(faction.appearance.pattern)&&
      (faction.appearance.paintLight===undefined||Number.isFinite(faction.appearance.paintLight)&&
        faction.appearance.paintLight>=0&&faction.appearance.paintLight<=60),'Invalid faction appearance: '+faction.id);
    for(const key of ['preferredUnitIds','exclusiveUnitIds','fieldableUnitIds']){
      const roster=faction[key] ?? [];
      registryAssert(Array.isArray(roster)&&new Set(roster).size===roster.length&&
        roster.every(id=>unitIndex.has(id)),'Invalid faction roster: '+faction.id);
    }
    for(const id of faction.exclusiveUnitIds??[]){
      registryAssert(!exclusiveOwners.has(id),'More than one exclusive owner: '+id);
      exclusiveOwners.set(id,faction.id);
    }
  }
  for(const faction of factionIndex.values()){
    registryAssert((faction.preferredUnitIds??[]).every(id=>!exclusiveOwners.has(id)||exclusiveOwners.get(id)===faction.id),
      'Roster references another faction’s exclusive unit: '+faction.id);
  }
  registryAssert(Array.isArray(relationships),'Expected sparse relationship records');
  for(const {from,to,stance} of relationships){
    registryAssert(factionIndex.has(from)&&factionIndex.has(to)&&from!==to&&factionRelationships.has(stance),
      'Invalid faction relationship');
    if(!relations.has(from))relations.set(from,new Map());
    registryAssert(!relations.get(from).has(to),'Duplicate faction relationship');
    relations.get(from).set(to,stance);
  }

  return Object.freeze({
    factions:Object.freeze([...factionIndex.values()]),
    enemyUnits:Object.freeze([...unitIndex.values()]),
    faction:id=>factionIndex.get(id),
    enemyUnit:id=>unitIndex.get(id),
    canField:(faction,id)=>chassisOwners.has(id)?chassisOwners.get(id)===faction:
      factionIndex.has(faction)&&unitIndex.has(id)&&
      (!factionIndex.get(faction).fieldableUnitIds||factionIndex.get(faction).fieldableUnitIds.includes(id))&&
      (!exclusiveOwners.has(id)||exclusiveOwners.get(id)===faction),
    relationship:(from,to)=>{
      if(!factionIndex.has(from)||!factionIndex.has(to))return undefined;
      return from===to?'allied':(relations.get(from)?.get(to)??defaultRelationship);
    },
    canOperate:(id,environment)=>{
      const unit=unitIndex.get(id);
      if(!unit)return false;
      const {requiresAtmosphericDensity,minimumRelativeDensity}=unit.environment;
      if(!requiresAtmosphericDensity&&minimumRelativeDensity===null)return true;
      return environment?.atmosphere!=='vacuum' && minimumRelativeDensity!==null &&
        Number.isFinite(environment?.relativeDensity) && environment.relativeDensity>=minimumRelativeDensity;
    }
  });
}

const ironOrbitFactionId='iron-orbit';
const ironOrbitFactionDefinition={
  id:ironOrbitFactionId,name:'Iron Orbit',alignment:'independent',commanded:true,standardOpposition:false,
  palette:{primary:'#E4E4E7',secondary:'#282B35',accent:'#FFD289'},
  appearance:{code:'IO',mark:'✦',pattern:'split'},fieldableUnitIds:[],
  insignia:{simplified:ironOrbitFactionId,tactical:'./assets/images/factions/iron-orbit-tactical.png?v='+gameBuild.version,
    cinematic:'./assets/images/factions/iron-orbit-cinematic.png?v='+gameBuild.version}
};

function commandedFaction(operation){
  return operation==='campaign'||operation==='arcade'?phase3Forces.faction(ironOrbitFactionId):undefined;
}

// A catalogue for production and tooling. Active battles still use types/loadouts.
const phase3Forces = createForceRegistry({factions:[...foundingFactions,...expansionFactionBlueprints,ironOrbitFactionDefinition],units:enemyUnitDesigns,ownedChassis:playerChassis,defaultRelationship:'hostile'});

function fieldableFaction(registry,id){
  const faction=registry.faction(id);
  return faction?.commanded?undefined:faction;
}

function encounterFactions(level,count,random=Math.random,registry=phase3Forces,eligibleIds=null){
  const available=eligibleIds?.map(id=>fieldableFaction(registry,id)).filter(Boolean)??
    registry.factions.filter(faction=>!faction.commanded&&faction.standardOpposition!==false);
  const factions=[...new Set(available.map(record=>record.id))];
  if(!factions.length)return [];
  const first=factions.splice(Math.floor(random()*factions.length),1)[0];
  if(!factions.length||level<3||count<2||random()>=.36)return [first];
  return [first,factions[Math.floor(random()*factions.length)]];
}

function battleFactionIds(roster){
  return [...new Set(roster.filter(unit=>unit?.ai&&unit.factionId).map(unit=>unit.factionId))];
}

function factionMark(id){
  const appearance=phase3Forces.faction(id)?.appearance;
  return appearance?appearance.mark+' '+appearance.code:'';
}

function tacticalUnitKey(unit){
  if(unit.aircraftId)return 'air:'+unit.aircraftId+':'+(unit.sortieRound??0);
  const seat=units.indexOf(unit);
  return seat<0?null:'seat:'+seat;
}

function tacticalRound(){
  return typeof combatRound==='number'?combatRound:1;
}

function recordHostileThreat(victim,attacker,damage,previousHP){
  if(!victim?.ai||!victim.factionId||!attacker||!combatHostile(victim,attacker)||damage<=0)return;
  const key=tacticalUnitKey(attacker);
  if(!key)return;
  const round=tacticalRound(), gain=damage/Math.max(1,victim.max)*100;
  const entries=victim.tacticalThreat??={};
  const prior=entries[key];
  const carried=prior?prior.points*.68**Math.max(0,round-prior.round):0;
  entries[key]={round,points:Math.min(240,carried+gain*(gain>=22?2.25:1.2))};
  const oldest=Object.entries(entries).sort((a,b)=>a[1].round-b[1].round);
  for(const [id] of oldest.slice(0,Math.max(0,oldest.length-12)))delete entries[id];
  if(victim.hp>0||previousHP<=0||!victim.factionId)return;
  for(const ally of units){
    if(ally===victim||ally.hp<=0||ally.factionId!==victim.factionId)continue;
    const threat=ally.tacticalThreat??={},old=threat[key];
    threat[key]={round,points:Math.min(240,20+(old?old.points*.68**Math.max(0,round-old.round):0))};
  }
}

function factionTargetScore(unit,target){
  const doctrine=phase3Forces.faction(unit.factionId)?.doctrine;
  const behavior=typeof factionCombatBehavior==='function'?factionCombatBehavior(unit):null;
  const key=tacticalUnitKey(target),entry=unit.tacticalThreat?.[key];
  const retaliation=entry?entry.points*.68**Math.max(0,tacticalRound()-entry.round):0;
  const distance=Math.abs(target.x-unit.x)/W;
  const preferred=unit.tacticalTarget===key?13:0;
  const impairment=target.electronicJam&&!target.electronicJam.recovered?(doctrine?.ew??0):0;
  const aggression=(1-distance)*(behavior?.aggression??doctrine?.close??0);
  const coordination=behavior?.coordination??doctrine?.coordinated??0;
  const coordinated=coordination?Math.min(12,units.filter(ally=>
    ally!==unit&&ally.hp>0&&ally.factionId===unit.factionId&&ally.tacticalTarget===key).length*coordination):0;
  const objective=typeof missionObjectiveTargetScore==='function'?missionObjectiveTargetScore(unit,target):0;
  return objective+retaliation*(behavior?.retaliation??doctrine?.retaliation??1)+preferred+impairment+aggression+coordinated+
    Math.max(0,1-target.hp/target.max)*8-12*Math.abs(distance-(behavior?.range??doctrine?.range??.45));
}

function chooseFactionTarget(unit,targets,random=Math.random){
  if(!targets.length){delete unit.tacticalTarget;return null;}
  const ranked=targets.map(target=>({target,score:factionTargetScore(unit,target)+random()*(typeof factionCombatBehavior==='function'?(factionCombatBehavior(unit)?.variation??3):3)}))
    .sort((a,b)=>b.score-a.score);
  return ranked[0].target;
}

function invalidateTacticalTarget(target){
  const key=tacticalUnitKey(target);
  if(!key)return;
  const air=typeof aircraftSupport!=='undefined'&&aircraftSupport.active;
  for(const actor of air?[...units,air]:units){
    if(actor.tacticalTarget===key)delete actor.tacticalTarget;
    if(actor.tacticalThreat)delete actor.tacticalThreat[key];
  }
}

function validTacticalThreat(unit,count,round){
  const key=k=>typeof k==='string'&&(/^seat:[0-8]$/.test(k)&&Number(k.slice(5))<count||
    /^air:(talon|wraith|harbinger|viper):[0-9]{1,8}$/.test(k));
  const entries=unit.tacticalThreat;
  if(unit.tacticalTarget!==undefined&&!key(unit.tacticalTarget))return false;
  return entries===undefined||entries&&typeof entries==='object'&&!Array.isArray(entries)&&
    Object.keys(entries).length<=20&&Object.entries(entries).every(([id,item])=>key(id)&&item&&
      Number.isFinite(item.points)&&item.points>=0&&item.points<=240&&
      Number.isSafeInteger(item.round)&&item.round>=1&&item.round<=round);
}

// Tactical seats are shared with legacy saves. Deployment uses model IDs so a
// seat can never resolve to its Iron Orbit counterpart for an NPC.
const npcCombatChassis=Object.freeze(['', 'hellfire','enforcer','jackal','stalker','juggernaut',
  'spectre','scorpion','executor','leviathan']);

function npcChassisOptions(faction,weightClasses) {
  return npcCombatChassis.flatMap((id,seat)=>{
    const unit=phase3Forces.enemyUnit(id);
    return unit?.readiness==='production'&&(!faction||phase3Forces.canField(faction,id))&&
      (!weightClasses||weightClasses.includes(unit.weightClass))?[{id,seat}]:[];
  });
}

function npcCanDeployChassis(faction,id) {
  return npcChassisOptions(faction).some(model=>model.id===id);
}
