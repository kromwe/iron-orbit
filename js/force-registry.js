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

// Preserve numeric checkpoint seats. No player jump-jet hardware is approved yet.
const playerChassis = Object.freeze(types.map(([name],saveSlot)=>{
  const [id,weightClass]=[
    ['vanguard','medium'],['marauder','medium'],['titan','heavy'],
    ['longbow','medium'],['phantom','light'],['behemoth','superheavy']
  ][saveSlot];
  const movement=mobilityDefinition('mech');
  validateMobility('mech',weightClass,movement);
  return Object.freeze({id,name,saveSlot,category:'mech',weightClass,capabilities:Object.freeze({movement:Object.freeze(movement)})});
}));

const phase3Artwork = 'docs/design/phase-3/artwork/';
const foundingFactions = [
  ['crimson-dominion','Crimson Dominion',['#982e39','#282e36','#b9b9bd'],'top-left'],
  ['obsidian-syndicate','Obsidian Syndicate',['#763fc3','#20212b','#c5a5fb'],'top-right'],
  ['iron-marauders','Iron Marauders',['#ae6132','#272321','#d9aa75'],'bottom-left'],
  ['helix-coalition','Helix Coalition',['#647042','#262d22','#d5b354'],'bottom-right']
].map(([id,name,[primary,secondary,accent],region]) => ({
  id, name, palette:{primary,secondary,accent},
  insignia:{detailed:{concept:phase3Artwork+'factions/founding-insignias.png',region}, simplified:null},
  preferredUnitIds:[], exclusiveUnitIds:[], doctrine:null, campaignIds:[], territoryIds:[]
}));

const enemyUnitDesigns = [
  ['stalker','ST-01 Stalker','mech','light reconnaissance',1],
  ['jackal','JK-02 Jackal','mech','light skirmisher',2],
  ['raptor','Raptor','mech','medium attack',3],
  ['enforcer','EF-04 Enforcer','mech','frontline assault',4],
  ['spectre','SP-05 Spectre','mech','electronic warfare',5],
  ['scorpion','SC-06 Scorpion','mech','artillery',6],
  ['juggernaut','JG-07 Juggernaut','mech','heavy siege',7],
  ['hellfire','HF-08 Hellfire','mech','heavy missile platform',8],
  ['executor','EX-09 Executor','mech','elite assault',9],
  ['leviathan','Leviathan','mech','superheavy command and boss',10],
  ['scouter','R-01 Scouter','ground-vehicle','reconnaissance tank',1],
  ['rampart','A-02 Rampart','ground-vehicle','assault tank',2],
  ['barrage','M-03 Barrage','ground-vehicle','missile carrier',3],
  ['thunderbolt','S-04 Thunderbolt','ground-vehicle','mobile artillery',4],
  ['talon','F-01 Talon','aircraft','fighter',1],
  ['wraith','F-02 Wraith','aircraft','advanced strike fighter',2],
  ['harbinger','B-03 Harbinger','aircraft','heavy bomber',3],
  ['viper','H-04 Viper','aircraft','attack helicopter',4]
].map(([id,name,category,role,number]) => {
  const weightClass=category==='mech'?['light','light','medium','medium','medium','medium','heavy','heavy','heavy','superheavy'][number-1]:null;
  const movement=mobilityDefinition(category,{jumpJets:id==='jackal'||id==='stalker',hovering:id==='viper'||id==='stalker'||id==='jackal'});
  if(id==='stalker')Object.assign(movement,{jumpDistance:108,jumpCooldownTurns:3});
  if(id==='jackal')Object.assign(movement,{jumpDistance:133,jumpCooldownTurns:4});
  const folder = {mech:'mechs','ground-vehicle':'vehicles',aircraft:'aircraft'}[category];
  return {
    id, name, category, role, weightClass, readiness:['stalker','jackal','enforcer','juggernaut','hellfire','spectre','scorpion','executor','leviathan'].includes(id)?'production':'concept',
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

function createForceRegistry({factions,units,relationships=[],defaultRelationship='neutral'}) {
  registryAssert(factionRelationships.has(defaultRelationship),'Invalid default faction relationship');
  const factionIndex=indexForceRecords(factions,'faction');
  const unitIndex=indexForceRecords(units,'enemy unit');
  const exclusiveOwners=new Map(), relations=new Map();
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
    for(const key of ['preferredUnitIds','exclusiveUnitIds']){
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
    canField:(faction,id)=>factionIndex.has(faction)&&unitIndex.has(id)&&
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

// A catalogue for production and tooling. Active battles still use types/loadouts.
const phase3Forces = createForceRegistry({factions:foundingFactions,units:enemyUnitDesigns});
