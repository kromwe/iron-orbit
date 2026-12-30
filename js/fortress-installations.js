'use strict';

// Armour values are standard-profile maxima at the lowest threat. Readiness is
// counted on the fortress seat's own opportunities, including skipped actions.
const battlefieldStructureRegistry = {
  radar_array: {id:'radar', name:'Radar Array', hp:104, role:'radar'},
  communications_relay: {name:'Communications Relay', hp:113, role:'comms', worldWidth:111},
  power_generator: {id:'power', name:'Power Generator', hp:142, role:'power'},
  shield_generator: {id:'shield', name:'Shield Generator', hp:132, role:'shield'},
  repair_facility: {name:'Repair Facility', hp:128, role:'repair', reserves:3, cooldown:3},
  ammunition_depot: {name:'Ammunition Depot', hp:113, role:'ammo', reserves:5},
  electronic_warfare_station: {name:'Electronic Warfare Station', hp:103, role:'ew', reserves:3, cooldown:4},
  orbital_uplink: {name:'Orbital Uplink', hp:132, role:'orbital', reserves:2, cooldown:7},
  aircraft_hangar: {name:'Aircraft Hangar', hp:130, role:'hangar', reserves:2},
  fuel_storage_facility: {name:'Fuel Storage Facility', hp:119, role:'fuel'},
  command_center: {id:'command', name:'Command Center', hp:220, role:'command', defenses:true},
  heavy_artillery: {id:'artillery', name:'Heavy Artillery', hp:148, weapon:'Rail Mortar', damage:24, radius:53, cooldown:3, muzzles:[[.064,.115]], rig:{pivot:[.673,.505],bearing:155}},
  missile_launcher: {name:'Missile Launcher', hp:113, weapon:'Phantom Missile', damage:10, radius:34, ammo:8, cooldown:3, muzzles:[[.25,.162],[.210,.504]], rig:{pivot:[.78,.582],bearing:158}},
  twin_gun_turret: {name:'Twin-Gun Turret', hp:104, weapon:'Rail Mortar', damage:9, radius:27, cooldown:2, muzzles:[[.032,.259],[.033,.471]], rig:{pivot:[.444,.255],bearing:180}},
  armored_bunker: {name:'Armored Bunker', hp:160, weapon:'Rail Mortar', damage:13, radius:26, cooldown:2, muzzles:[[.246,.60]], rig:{pivot:[.37,.60],bearing:180}, armour:.82},
  plasma_cannon: {name:'Plasma Cannon', hp:121, weapon:'Ion Lance', damage:25, radius:45, cooldown:3, muzzles:[[.062,.305]], rig:{pivot:[.735,.658],bearing:154}, windup:54},
  shielded_emplacement: {name:'Shielded Emplacement', hp:110, weapon:'Rail Mortar', damage:14, radius:35, cooldown:2, muzzles:[[.146,.116]], rig:{pivot:[.514,.351],bearing:154}, barrier:44},
  buried_missile_silo: {name:'Buried Missile Silo', hp:117, weapon:'Phantom Missile', damage:28, radius:53, ammo:2, cooldown:5, muzzles:[[.51,.19]], windup:72},
  industrial_ore_processor: {name:"Ore Processor", hp:187, role:'facility', worldWidth:196, artRoot:'structures'},
  industrial_fuel_refinery: {name:"Fuel Refinery", hp:198, role:'facility', worldWidth:198, artRoot:'structures'},
  colony_greenhouse: {name:"Agricultural Greenhouse", hp:153, role:'facility', worldWidth:176, artRoot:'structures'},
  colony_habitat: {name:"Civilian Habitat", hp:176, role:'facility', worldWidth:193, artRoot:'structures'},
  colony_grain_storage: {name:"Food Processing Facility", hp:163, role:'facility', worldWidth:193, artRoot:'structures'},
};

const fortressInstallationRules=Object.fromEntries(Object.entries(battlefieldStructureRegistry).filter(([,rule])=>!rule.artRoot));

// Stable objective aliases preserve their mission names and armour overrides.
const campaignStructureAliases={industrial_comms_relay:'communications_relay'};

function battlefieldStructure(type, x, width) {
  const rule=battlefieldStructureRegistry[type];
  return rule?{id:rule.id??type,type,rule,x,width,source:battlefieldStructureArt[type].operational[0]}:null;
}

// Edges point from the provider to its targets. A shared part may remain
// independent in another template simply by omitting the appropriate edge.
const fortressArchetypes = {
  communications: {
    name:'Communications Station',
    required:['communications_relay','radar_array','electronic_warfare_station','twin_gun_turret'],
    extra:['missile_launcher','armored_bunker'],
    optionalLinks:[['communications_relay','missile_launcher']],
    links:[['radar_array','twin_gun_turret'],['radar_array','missile_launcher'],
      ['communications_relay','electronic_warfare_station'],['communications_relay','twin_gun_turret']]
  },
  power: {
    name:'Power Complex',
    required:['power_generator','shield_generator','plasma_cannon','twin_gun_turret'],
    extra:['shielded_emplacement','armored_bunker'],
    optionalLinks:[['power_generator','twin_gun_turret'],['shield_generator','armored_bunker']],
    links:[['power_generator','plasma_cannon'],['power_generator','shield_generator'],
      ['shield_generator','command_center'],['shield_generator','plasma_cannon']]
  },
  airbase: {
    name:'Airbase',
    required:['aircraft_hangar','fuel_storage_facility','ammunition_depot','missile_launcher'],
    extra:['twin_gun_turret','shielded_emplacement'],
    links:[['fuel_storage_facility','aircraft_hangar'],['ammunition_depot','missile_launcher']]
  },
  manufacturing: {
    name:'Manufacturing Installation',
    required:['repair_facility','ammunition_depot','armored_bunker','heavy_artillery'],
    extra:['missile_launcher','fuel_storage_facility'],
    optionalLinks:[['repair_facility','missile_launcher']],
    links:[['repair_facility','armored_bunker'],['repair_facility','heavy_artillery'],['ammunition_depot','missile_launcher']]
  },
  orbital: {
    name:'Orbital Control Facility',
    required:['orbital_uplink','power_generator','shield_generator','plasma_cannon'],
    extra:['missile_launcher','twin_gun_turret'],
    optionalLinks:[['shield_generator','missile_launcher'],['power_generator','twin_gun_turret']],
    links:[['power_generator','orbital_uplink'],['power_generator','plasma_cannon'],
      ['shield_generator','command_center'],['shield_generator','orbital_uplink']]
  },
  command: {
    name:'Command Fortress',
    required:['radar_array','shielded_emplacement','heavy_artillery'],
    extra:['shield_generator','buried_missile_silo','communications_relay','missile_launcher'],
    optionalLinks:[['shield_generator','heavy_artillery'],['communications_relay','heavy_artillery']],
    links:[['radar_array','heavy_artillery'],['radar_array','buried_missile_silo'],
      ['shield_generator','command_center'],['communications_relay','buried_missile_silo']]
  }
};
// The fixed housing is registered by a mechanical joint and its ground line.
// Barrel registration uses measured source-pixel anchors and the same muzzle
// coordinates as the launch solver. Cuts omit armour baked into source parts.
const fortressBarrelArt = {
  armored_bunker: {body:'body',pin:[524,309],floor:515,damage:[.39,.24,.24,.22],barrels:[
    {part:'recessed_gun',pin:[238,58],tip:[17,59]}
  ]}
};

function fortressBarrelParts(type) {
  const registered=fortressTurretRegistration[type];
  if(registered)return [...new Set([registered.operational,registered.damaged].flatMap(state=>
    [state.housing[0],...state.members.map(member=>member[0])]))];
  const art=fortressBarrelArt[type];
  return art?[art.body,...art.barrels.map(barrel=>barrel.part)]:[];
}

const fortressMovingParts = {
  radar_array:['base','dish'],
  power_generator:['turbine_rotor'],
  repair_facility:['workshop','left_arm','right_arm']
};
const fortressDoorRigs = {
  ammunition_depot:{base:'depot_open',doors:[
    {part:'blast_door',box:[.337,.345,.395,.598],travel:0,lift:-.51}
  ]},
  aircraft_hangar:{base:'hangar_open',doors:[
    {part:'left_door',box:[.256,.417,.340,.530],travel:-.21},
    {part:'right_door',box:[.589,.417,.354,.530],travel:.21}
  ]},
  buried_missile_silo:{base:'collar_open',doors:[
    {part:'left_hatch',box:[.210,.041,.311,.716],travel:-.18},
    {part:'right_hatch',box:[.493,.041,.301,.716],travel:.18}
  ]}
};

const fortressThreatLevels = ['LOW','MODERATE','HIGH','SEVERE','EXTREME'];
const fortressModuleVersion = 2;
const fortressShieldAvailability = [.50,.75,.90,1,1];
const fortressShieldTargets = {
  communications:['communications_relay','twin_gun_turret'],
  power:['plasma_cannon'],
  airbase:['aircraft_hangar','missile_launcher'],
  manufacturing:['heavy_artillery','armored_bunker'],
  orbital:['orbital_uplink'],
  command:['heavy_artillery']
};

function fortressSeed(key) {
  let hash = 2166136261;
  for (const character of String(key)) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
  return hash >>> 0;
}

function buildFortressPlan(archetype, threat, seed, version = fortressModuleVersion) {
  const template = fortressArchetypes[archetype];
  if ((version!==1&&version!==fortressModuleVersion) || !template || !Number.isInteger(threat) || threat < 0 || threat >= fortressThreatLevels.length) return null;
  const rank = id => fortressSeed(seed + ':' + id);
  const extras = template.extra.filter(id => (id !== 'buried_missile_silo' || threat >= 2) &&
    (version===1 || id!=='shield_generator'));
  const optional = extras.sort((a,b) => rank(a) - rank(b)).slice(0,Math.floor((threat+1)/2));
  const seededShield = version>=2 && !template.required.includes('shield_generator') &&
    rank('shield-frequency')/0x100000000 < fortressShieldAvailability[threat];
  const types = [...template.required,...optional,...(seededShield?['shield_generator']:[]),'command_center']
    .sort((a,b) => rank(a) - rank(b));
  const firstWeapon = types.findIndex(id => fortressInstallationRules[id].weapon);
  types.unshift(...types.splice(firstWeapon,1));
  const additional=(template.optionalLinks??[]).filter(([from,to])=>
    threat>=2&&fortressSeed(seed+':link:'+from+':'+to)%5<3);
  const links = [...template.links,...additional].filter(([from,to]) => types.includes(from) && types.includes(to));
  if (seededShield) {
    for (const target of ['command_center',...fortressShieldTargets[archetype]]) {
      if (types.includes(target) && !links.some(([from,to])=>from==='shield_generator'&&to===target))
        links.push(['shield_generator',target]);
    }
  }
  const protectedTypes=links.filter(([from])=>from==='shield_generator').map(([,to])=>to);
  if (protectedTypes.length>1) {
    const protectedIndices=protectedTypes.map(id=>types.indexOf(id));
    const first=Math.min(...protectedIndices);
    const later=protectedIndices.sort((a,b)=>b-a);
    const adjacent=later.map(index=>types.splice(index,1)[0]).reverse();
    types.splice(first,0,...adjacent);
  }
  return {version,archetype,threat,seed,types,links};
}

function validFortressPlan(plan) {
  if (!plan || !Object.hasOwn(fortressArchetypes,plan.archetype) ||
      !Number.isSafeInteger(plan.seed) || plan.seed < 0 || plan.seed > 0xffffffff) return false;
  const canonical = plan.version===1||plan.version===fortressModuleVersion ?
    buildFortressPlan(plan.archetype,plan.threat,plan.seed,plan.version) : null;
  return !!canonical && JSON.stringify(plan.types) === JSON.stringify(canonical.types) &&
    JSON.stringify(plan.links) === JSON.stringify(canonical.links);
}

function validateFortressTemplates() {
  for (const {required,extra,links:requiredLinks,optionalLinks=[]} of Object.values(fortressArchetypes)) {
    const links=[...requiredLinks,...optionalLinks];
    const all = [...required,...extra,'command_center'];
    if (new Set(all).size !== all.length || all.some(id => !Object.hasOwn(fortressInstallationRules,id)) ||
        !all.some(id => fortressInstallationRules[id].weapon)) return false;
    if (new Set(links.map(link => link.join(':'))).size !== links.length ||
        links.some(([from,to]) => from === to || !all.includes(from) || !all.includes(to))) return false;
    const visiting = new Set();
    const visited = new Set();
    function walk(id) {
      if (visiting.has(id)) return false;
      if (visited.has(id)) return true;
      visiting.add(id);
      if (!links.filter(([from]) => from === id).every(([,to]) => walk(to))) return false;
      visiting.delete(id);
      visited.add(id);
      return true;
    }
    if (!all.every(walk)) return false;
  }
  return true;
}

function fortressPlanParts(plan) {
  const widthFor = (type,height) => {
    const [[width,sizeHeight]] = fortressInstallationArt[type].operational;
    return Math.min(164,height*width/sizeHeight);
  };
  const heights = {
    communications_relay:132, orbital_uplink:135, command_center:112, aircraft_hangar:46,
    armored_bunker:55, buried_missile_silo:36, fuel_storage_facility:76
  };
  return plan.types.map(type => {
    const rule = fortressInstallationRules[type];
    const art = fortressInstallationArt[type];
    const [[width,height],[anchor,ground],,bands] = art.operational;
    const [wreckSource,wreckAnchor,wreckScale] = art.destroyed;
    const worldWidth = widthFor(type,heights[type] ?? 86);
    return {
      id:rule.id ?? type, name:rule.name, type, rule, hp:rule.hp, width:worldWidth,
      source:[width,height], seat:[anchor/width,ground/height],
      wreckWidth:worldWidth*wreckSource[0]*wreckScale/width,
      wreckSource, wreckSeat:[wreckAnchor[0]/wreckSource[0],wreckAnchor[1]/wreckSource[1]],
      shape:bands.map(([l,t,r,b]) => [l/24,t/16,r/24,b/16]),
      ...(rule.weapon ? {attack:{damage:rule.damage,radius:rule.radius,standby:180}} : {})
    };
  });
}

function fortressModuleMaxHealth(part, plan, profile, fortification=1) {
  return Math.round(part.hp*(1+plan.threat*.16)*(profile === 'development' ? .65 : 1)*fortressModuleFortification(fortification));
}

function fortressModuleFortification(regional=1) {
  return .64+.36*regional;
}

function createFortressModuleState(plan) {
  return {tick:0,nodes:Object.fromEntries(fortressPlanParts(plan).map(part => [part.id,{
    ready:0,ammo:part.rule.ammo??0,reserves:part.rule.reserves??0,barrier:part.rule.barrier??0,
    barrierReady:0,mounts:(1 << (part.rule.muzzles?.length??0))-1
  }])),orbital:null};
}

const fortressCommandWeapons = {
  gun:{id:'command-gun',name:'Command center guns',attack:{standby:180,damage:4,radius:9},
    weapon:'Rail Mortar',burst:3,spacing:6,angles:[118,177],donor:'twin_gun_turret',
    pivot:[.31,.56],length:25,deploy:9,nonExcavating:true},
  missile:{id:'command-missile',name:'Command center missile salvo',attack:{standby:180,damage:9.5,radius:35},
    weapon:'Phantom Missile',burst:2,spacing:14,launchEvent:'command-boost',angles:[102,157],donor:'missile_launcher',
    pivot:[.40,.31],length:30,deploy:10}
};

const fortressCommandThreat = [
  {damage:1,accuracy:.76,missiles:1,gun:2,missile:5},
  {damage:1.12,accuracy:.86,missiles:2,gun:2,missile:5},
  {damage:1.25,accuracy:.95,missiles:2,gun:2,missile:3,legacyDelay:4},
  {damage:1.42,accuracy:1.06,missiles:3,gun:1,missile:3,legacyDelay:4},
  {damage:1.6,accuracy:1.16,missiles:4,gun:1,missile:2,legacyDelay:3}
];

function fortressCommandBalance(plan) {
  return fortressCommandThreat[plan.threat];
}

function createCommandDefense(plan, legacy) {
  return {missiles:legacy?.missiles??fortressCommandBalance(plan).missiles,
    missileReady:legacy?.ready.missile??0,next:legacy?.next??'gun',
    selected:legacy?.selected??null,firedRound:null};
}

function validCommandDefense(plan,state) {
  const defense=state.commandDefense;
  const balance=fortressCommandBalance(plan);
  const within=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  return !!defense && !!balance && within(defense.missiles,balance.missiles) &&
    within(defense.missileReady,state.tick+(balance.legacyDelay??balance.missile)) &&
    Object.hasOwn(fortressCommandWeapons,defense.next) &&
    (defense.selected===null||Object.hasOwn(fortressCommandWeapons,defense.selected)) &&
    (defense.firedRound===null||Number.isSafeInteger(defense.firedRound)&&defense.firedRound>0);
}

function validFortressModuleState(plan, state) {
  if (!state || !Number.isSafeInteger(state.tick) || state.tick < 0 || !state.nodes) return false;
  const original = createFortressModuleState(plan).nodes;
  const within = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;
  if (Object.keys(state.nodes).length !== Object.keys(original).length) return false;
  for (const [id, limits] of Object.entries(original)) {
    const node = state.nodes[id];
    if (!node || !within(node.ready,state.tick+7) || !within(node.barrierReady,state.tick+5) ||
        !within(node.ammo,limits.ammo) || !within(node.reserves,limits.reserves) ||
        !within(node.barrier,limits.barrier) || !within(node.mounts,limits.mounts)) return false;
  }
  if(state.commandDefense!==undefined&&(state.lastStand!==undefined||!validCommandDefense(plan,state)))return false;
  // BUILD 0177 snapshots stored the attack schedule only after activation.
  if (state.lastStand !== undefined) {
    const defense=state.lastStand;
    const balance=fortressCommandBalance(plan);
    if (!defense || !balance || !within(defense.missiles,balance.missiles) ||
        !Object.hasOwn(fortressCommandWeapons,defense.next) ||
        defense.selected!==null&&!Object.hasOwn(fortressCommandWeapons,defense.selected) ||
        !within(defense.ready?.gun,state.tick+balance.gun) ||
        !within(defense.ready?.missile,state.tick+(balance.legacyDelay??balance.missile))) return false;
  }
  return state.orbital === null || !!(plan.types.includes('orbital_uplink') &&
    within(state.orbital.due,state.tick+1) && within(state.orbital.x,1100));
}

function fortressLinkedParts(plan, parts, part, providers) {
  const endpoint = providers ? 1 : 0;
  const connected = plan.links.filter(link => link[endpoint] === part.type).map(link => link[1-endpoint]);
  return parts.filter(candidate => connected.includes(candidate.type));
}

function fortressModuleOperational(plan, parts, health, part) {
  if (!(health[part.id] > 0)) return false;
  const supplier = fortressLinkedParts(plan,parts,part,true).find(node => node.rule.role === 'power');
  return !supplier || health[supplier.id] > 0;
}

function fortressModuleShieldSupply(plan,parts,health) {
  return parts.some(node=>node.rule.role==='shield'&&fortressModuleOperational(plan,parts,health,node));
}

function fortressModuleReady(part, state) {
  const node = state.nodes[part.id];
  return state.tick >= node.ready && !!node.mounts && (!part.rule.ammo || node.ammo > 0);
}

function advanceFortressModules(plan, parts, health, state, maxHealth) {
  state.tick++;
  for (const part of parts) {
    const rule = part.rule;
    const node = state.nodes[part.id];
    if (!fortressModuleOperational(plan,parts,health,part)) continue;
    if (rule.barrier && node.barrier < rule.barrier && state.tick >= node.barrierReady) node.barrier = rule.barrier;
    if (!node.reserves || node.ready > state.tick) continue;
    const targets = fortressLinkedParts(plan,parts,part,false).filter(target => health[target.id] > 0);
    if (rule.role === 'repair') {
      const target = targets.sort((a,b) => health[a.id]/maxHealth(a)-health[b.id]/maxHealth(b))[0];
      if (!target || health[target.id] >= maxHealth(target)) continue;
      health[target.id] = Math.min(maxHealth(target),health[target.id]+18+plan.threat*3);
      node.ready = state.tick+rule.cooldown;
      node.reserves--;
    } else if (rule.role === 'ammo') {
      const target = targets.find(candidate => candidate.rule.ammo && state.nodes[candidate.id].ammo < candidate.rule.ammo);
      if (!target) continue;
      state.nodes[target.id].ammo++;
      node.reserves--;
      node.ready=state.tick+1;
    }
  }
}

// Campaign geography remains fixed. These authored roles describe what the
// sector's final defensive installation does without changing its mission ID.
const siegeRolesBySector = {
  'breadbasket':'command','mining-conflict':'manufacturing','trade-blockade':'airbase',
  'industrial-occupation':'manufacturing','frontier-defense':'communications',
  'corporate-exploitation':'manufacturing','civil-war':'communications','pirate-stronghold':'airbase',
  'energy-crisis':'power','lost-colony':'communications','strategic-territory':'orbital',
  'military-expansion':'command','silent-frontier':'communications','hollow-crown':'orbital',
  'elysian-expanse':'airbase','shattered-veil':'communications','blackstar-dominion':'orbital',
  'pale-meridian':'power','ashen-covenant':'power','iron-citadel':'command'
};

function fortressPlanForMission(mission, battle, seed, threatLabel) {
  const subject = [mission?.title,mission?.siteId,mission?.objective].join(' ').toLowerCase();
  const qualified = [
    ['orbital',/orbital|uplink/],['airbase',/airbase|hangar|airfield/],
    ['communications',/signal|radar|communications|relay/],['power',/power|reactor|generator|energy/],
    ['manufacturing',/industrial|manufactur|refiner|factor|depot/]
  ].find(([,pattern]) => pattern.test(subject))?.[0];
  const selection = fortressSeed(seed+':'+(mission?.id??battle));
  const unqualified = mission ? 'command' : Object.keys(fortressArchetypes)[selection%6];
  const assessed = fortressThreatLevels.indexOf(threatLabel);
  const threat = assessed >= 0 ? assessed : Math.min(4,Math.floor((battle-1)/5));
  const authored = mission?.fortressArchetype??siegeRolesBySector[mission?.id?.split('/')[0]];
  return buildFortressPlan(authored??qualified??unqualified,threat,selection);
}

function fortressModuleHealthState(part, health, maximum) {
  return !health ? 'destroyed' : health <= maximum*.60 ? 'damaged' : 'operational';
}

function fortressModuleFrame(part, state, floor) {
  const [source,anchor,relative] = battlefieldStructureArt[part.type][state];
  const scale = part.width/part.source[0]*relative;
  return {x:part.x-anchor[0]*scale,y:floor-anchor[1]*scale,width:source[0]*scale,height:source[1]*scale};
}

const expandedFortressEnvironments=typeof campaignFortressRedistribution==='undefined'?[]:
  campaignFortressRedistribution.newCatalog.map(({id,biome,profile,satellites,materials,sky:skyDescription,...requirements})=>
    [id,biome,profile,satellites,materials,{...requirements,skyDescription}]);
const fortressEnvironmentArt = new Map([...fortressEnvironmentCatalog,...expandedFortressEnvironments].map(([id,biome,profile,satellites,materials,sky]) => {
  const base = environmentDefinitions[biome];
  const source=sky&&[...campaignArt.values()].find(art=>art.directory===materials);
  return [id,{...base,...sky,id,biome,profile,satellites,directory:'fortress/'+id,
    background:'./assets/fortress/environments/'+id+'/background.webp',
    thumbnail:'./assets/fortress/environments/'+id+'/thumbnail.webp',
    materials:{...base.materials,surface:source?.materials.surface??environmentAsset(materials,'surface-tile.webp'),
      geology:source?.materials.geology??environmentAsset(materials,'geology-strip.webp')}}];
}));

function fortressArcadeSkyFits(art) {
  return art.arcade!==false&&!art.satellites&&!art.ringedSatellite&&!art.parentClass&&!art.parentBiome&&!art.parentProfile;
}

function arcadeFortressEnvironment(plan, world) {
  if (!plan) return undefined;
  const fallbackProfile=Object.keys(planetVisualProfiles).find(id=>
    planetVisualProfiles[id].biome===world&&planetVisualProfiles[id].fortress);
  const options=[...fortressEnvironmentArt.values()].filter(art=>
    art.biome===world&&art.profile===fallbackProfile&&fortressArcadeSkyFits(art));
  const index=Object.keys(fortressArchetypes).indexOf(plan.archetype);
  return options[(plan.seed+index)%options.length]?.id;
}

// Arcade unlocks new installation roles by siege number, independent of the
// number of turns or the player chassis. Generation never samples mid-combat.
const arcadeFortressUnlock = {
  communications:0,airbase:0,manufacturing:0,power:1,command:2,orbital:3
};

const arcadeFortressBiomes = {
  communications:['Desert','Frozen','Highlands','Lunar frontier','Alien'],
  airbase:['Desert','Highlands','Ruined city'],
  manufacturing:['Desert','Ruined city','Alien','Volcanic','Lunar frontier'],
  power:['Desert','Volcanic','Alien'],
  command:['Desert','Ruined city','Frozen','Lunar frontier','Highlands'],
  orbital:['Desert','Lunar frontier','Alien','Frozen']
};

function arcadeFortressArtChoices(archetype) {
  return [...fortressEnvironmentArt.values()].filter(art=>
    arcadeFortressBiomes[archetype].includes(art.biome)&&fortressArcadeSkyFits(art));
}

function nextArcadeFortress(run, battle, random=Math.random) {
  if(battle<5||battle%5!==0)return null;
  const previous=run.fortressRotation;
  if(previous?.battle===battle)return previous;
  const threat=Math.min(fortressThreatLevels.length-1,battle/5-1);
  const seed=previous?.seed??Math.floor(random()*0x100000000);
  const roll=key=>fortressSeed(seed+':siege:'+battle+':'+key);
  const available=Object.keys(arcadeFortressUnlock).filter(id=>arcadeFortressUnlock[id]<=threat);
  const priorCycle=previous?.seen??[];
  let choices=available.filter(id=>!priorCycle.includes(id)&&id!==previous?.archetype);
  const seen=choices.length?priorCycle:[];
  if(!choices.length)choices=available.filter(id=>id!==previous?.archetype);
  const archetype=choices[roll('archetype')%choices.length];
  const factions=phase3Forces.factions.filter(faction=>
    !faction.commanded&&faction.standardOpposition!==false&&faction.id!==previous?.factionId);
  const factionId=factions[roll('ownership')%factions.length].id;
  const scenes=arcadeFortressArtChoices(archetype).filter(art=>art.id!==previous?.artwork);
  const artwork=scenes[roll('environment')%scenes.length].id;
  return run.fortressRotation={seed,battle,archetype,threat,planSeed:roll('layout'),planVersion:fortressModuleVersion,factionId,artwork,seen:[...seen,archetype]};
}

function validArcadeFortressRotation(state) {
  const rotation=state.arcade?.fortressRotation;
  if(rotation===undefined)return true;
  if(!rotation||!Number.isSafeInteger(rotation.battle)||rotation.battle<5||rotation.battle>state.round||rotation.battle%5||
    !Number.isSafeInteger(rotation.seed)||rotation.seed<0||rotation.seed>0xffffffff||
    !Number.isSafeInteger(rotation.planSeed)||rotation.planSeed<0||rotation.planSeed>0xffffffff||
    (rotation.planVersion!==undefined&&rotation.planVersion!==1&&rotation.planVersion!==fortressModuleVersion)||
    rotation.threat!==Math.min(fortressThreatLevels.length-1,rotation.battle/5-1)||
    !Object.hasOwn(arcadeFortressUnlock,rotation.archetype)||arcadeFortressUnlock[rotation.archetype]>rotation.threat||
    !Array.isArray(rotation.seen)||rotation.seen.at(-1)!==rotation.archetype||
    new Set(rotation.seen).size!==rotation.seen.length||
    rotation.seen.some(id=>!Object.hasOwn(arcadeFortressUnlock,id)||arcadeFortressUnlock[id]>rotation.threat))return false;
  const faction=fieldableFaction(phase3Forces,rotation.factionId);
  const scene=arcadeFortressArtChoices(rotation.archetype).find(art=>art.id===rotation.artwork);
  if(!faction||faction.standardOpposition===false||!scene)return false;
  if(rotation.battle!==state.round)return true;
  if(state.mission?.plan?.archetype!==rotation.archetype||state.mission.plan.seed!==rotation.planSeed||
    state.mission.plan.threat!==rotation.threat||state.mission.plan.version!==(rotation.planVersion??1)||
    state.mission.background!==rotation.artwork||
    state.biome!==scene.biome||state.units[1]?.factionId!==rotation.factionId)return false;
  return true;
}

function fortressEnvironmentCandidates(sector, mission, planet, profile, profiles) {
  if (!planet) return [];
  const identity = profile??planetVisual(sector,planet).profile;
  const seed = sector.seed+mission.id;
  const bodies=profiles?sector.planets.map(body=>profiles[body.id]?{...body,visual:{...body.visual,profile:profiles[body.id]}}:body):sector.planets;
  return [...fortressEnvironmentArt.values()].filter(art => art.biome === planet.biome &&
    art.profile === identity && environmentSkyFits(art,planet,bodies))
    .sort((a,b) => fortressSeed(seed+a.id)-fortressSeed(seed+b.id))
    .map(art => art.id);
}

function allocateFortressEnvironments(sectors, artworkPlan) {
  const entries=sectors.flatMap(sector=>sector.missions.filter(mission=>mission.fortress).map(mission=>{
    const planet=sector.planets.find(body=>body.id===mission.planetId);
    const candidates=fortressEnvironmentCandidates(sector,mission,planet,artworkPlan.profiles[planet?.id],artworkPlan.profiles);
    const authored=sector.generationPolicy&&campaignFortressRedistribution.missions.find(entry=>entry.missionId===mission.id);
    if(authored&&!candidates.includes(authored.preferredArtwork))throw Error('Incompatible fortress artwork for '+mission.id);
    return {mission,options:authored?[authored.preferredArtwork]:candidates};
  }));
  const unique=matchCampaignArtwork(entries.map(entry=>entry.options),id=>id);
  const uses=new Map([...unique.values()].map(id=>[id,1]));
  return Object.fromEntries(entries.flatMap(({mission,options},index)=>{
    const selected=unique.get(index)??options.reduce((least,id)=>
      !least||(uses.get(id)??0)<(uses.get(least)??0)?id:least,undefined);
    if (!selected) return [];
    if (!unique.has(index)) uses.set(selected,(uses.get(selected)??0)+1);
    return [[mission.id,selected]];
  }));
}

function fortressEnvironmentForMission(sector, mission, planet, artworkPlan) {
  if (!sector || !mission || !planet) return undefined;
  const available=fortressEnvironmentCandidates(sector,mission,planet);
  const planned=artworkPlan?.fortresses?.[mission.id];
  if (available.includes(planned)) return planned;
  const selected=allocateFortressEnvironments([sector],{profiles:{}})[mission.id];
  if (selected) return selected;
  const profile = planetVisual(sector,planet);
  return profile.surface.find(id => environmentSkyFits(campaignArt.get(id)??baseCampaignSkies[id],planet,sector.planets));
}

function sectorFortressPlan(sector, mission, planet) {
  const battle = sector.missions.findIndex(item=>item.id===mission.id)+1;
  const score = campaignMissionThreat(mission,battle,planet.biome,campaignThreatBalance,true);
  return fortressPlanForMission(mission,battle,sector.seed,campaignThreatRating(score).label);
}

function validModularFortressCheckpoint(state) {
  const mission=state.mission;
  const plan=mission.plan;
  if (!validFortressPlan(plan) || !validFortressModuleState(plan,mission.modules) ||
      mission.type!=='fortress' || state.biome!==mission.world || typeof mission.commandUnlocked!=='boolean' ||
      (mission.background!==undefined && environmentArtwork(state.biome,mission.background)?.id!==mission.background) ||
      state.units.length!==2 || state.units[0]?.ai!==false || state.units[1]?.ai!==true ||
      !(state.units[1].hp===1 || state.units[1].hp===0 && mission.health?.command===0)) return false;
  const regional=state.mode==='campaign'?state.campaign?.sector?.missions?.[state.round-1]?.regional:null;
  const fortification=regional?.fortification??1;
  if ((mission.fortification??1)!==fortification) return false;
  const parts=fortressPlanParts(plan);
  const profile=checkpointCombatProfile(state.combatProfile);
  if (JSON.stringify(mission.layoutOrder)!==JSON.stringify(parts.map(part=>part.id))) return false;
  if (!parts.some(part=>part.attack&&part.id===mission.nextGunId)) return false;
  if(mission.modules.commandDefense&&(!['campaign','arcade'].includes(state.mode)||
      mission.modules.commandDefense.firedRound>(state.combatRound??1)))return false;
  if (mission.modules.lastStand&&(!['campaign','arcade'].includes(state.mode)||
      parts.some(part=>part.attack&&mission.health?.[part.id]>0)))return false;
  return parts.every(part=>{
    const hp=mission.health?.[part.id];
    const maximum=fortressModuleMaxHealth(part,plan,profile,fortification);
    return Number.isInteger(hp)&&hp>=0&&hp<=maximum&&
      (part.id!=='command'||mission.commandUnlocked||hp===maximum);
  });
}
