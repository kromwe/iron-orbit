'use strict';

const fortressCommandUnlockPercent = 60;

// Increment build for each published revision. Commit identifies the source before release stamping.
const gameBuild = Object.freeze({
  version: '2.23.1.3',
  build: '0186',
  commit: '39e2bb2ec29463eee654e63a5ad613d4046f3f58',
  cache: 'v185',
});
// These dimensions change the world extent, never the movement or projectile units.
const battlefieldLayouts = Object.freeze({
  standard:{width:1100,height:510,clearance:12,siteDepth:0,maxLoad:690},
  expanded:{width:1254,height:581.4,clearance:19,siteDepth:72,siteGrade:.42,maxLoad:880},
  wide:{width:1320,height:612,clearance:24,siteDepth:92,siteGrade:.38,maxLoad:Infinity},
  fortress:{width:1100,height:510,clearance:12,siteDepth:0,maxLoad:Infinity}
});
const artilleryDeploymentProfiles=Object.freeze({
  standard:{player:.10,range:[.45,.75],minimum:.30},
  rescue:{player:.24,range:[.45,.75],minimum:.30,assets:[.058,.137,.214]},
  colony:{player:.19,range:[.45,.75],minimum:.30,assets:[.073,.34,.49]},
  infrastructure:{player:.12,range:[.45,.75],minimum:.30,assets:[.29,.45,.57]},
  hold:{player:.15,range:[.45,.75],minimum:.30,assets:[.32]},
  convoy:{player:.093,range:[.32,.42],minimum:.24},
  ambush:{player:.49,range:[.19,.34],minimum:.15,flanking:true}
});

function artilleryDeploymentProfile(rules){
  return artilleryDeploymentProfiles[rules?.deploymentProfile??rules?.kind]??artilleryDeploymentProfiles.standard;
}

const battlefieldLayoutVersion=1;
let battlefieldLayout='standard';
function battlefieldProjection() {
  return battlefieldLayouts.standard.width/battlefieldLayouts[battlefieldLayout].width;
}

function selectBattlefieldLayout(mission,roster,world,fortress=false) {
  if(fortress)return 'fortress';
  const rules=mission?.regional?campaignRegionalObjectiveRules(mission):campaignObjectiveRules(mission?.operation);
  const preferred=rules?.battlefieldLayout;
  const objects=[...(rules?.props??[]),...(rules?.transports??[]),
    ...scenarioInstallations(rules??{},world).map(entry=>entry.type)];
  if(rules?.relay)objects.push('industrial_comms_relay');
  const reserves=rules?.rescueCount?.[1]??0;
  const widths=roster.map(unit=>deploymentFooting(unit)*2);
  const footprint=[...widths,...Array(reserves).fill(76),...objects.map(id=>{
    const structureType=missionStructureType(id);
    return structureType?missionStructureWidth({structureType,objectiveObject:id}):missionObjectDefinition(id).worldWidth;
  })];
  const corridor=rules?.transports?235:rules?.rescueCount?112:rules?.kind==='ambush'?130:0;
  const load=footprint.reduce((sum,width)=>sum+width+16,0)+corridor;
  const profiles=['standard','expanded','wide'];
  const deployment=artilleryDeploymentProfile(rules);
  const frontage=widths.slice(1).reduce((sum,width)=>sum+width+16,0);
  return profiles.find((id,index)=>index>=profiles.indexOf(preferred)&&load<=battlefieldLayouts[id].maxLoad&&
    (deployment.flanking||rules?.transports||frontage<=battlefieldLayouts[id].width*(1-deployment.player-deployment.minimum)))??'wide';
}

const rotatingHostileTurns=2;
const startingPlayerAim = Object.freeze({angle:5,power:20,facing:1});


const missileSwarm = Object.freeze({
  category: 5, interval: 3,
  angleOffsets: Object.freeze([-10, -6, -2, 2, 6, 10]),
  powerOffsets: Object.freeze([-7, 5, -3, 7, -5, 1]),
});

const signatureAmmoCapacity = 1;
const railMortar = Object.freeze(['Rail Mortar',40,48,999,0]);

// Public names resolve from permanent unit IDs. Saves and asset paths use the IDs and seats.
const unitIdentities=Object.freeze({
  vanguard:Object.freeze({designation:'XR-01',callSign:'Vanguard'}),
  marauder:Object.freeze({designation:'M-06',callSign:'Ridgehammer'}),
  titan:Object.freeze({designation:'H-09',callSign:'Gravemast'}),
  longbow:Object.freeze({designation:'A-77',callSign:'Horizon Pike'}),
  phantom:Object.freeze({designation:'S-13',callSign:'Shiverveil'}),
  behemoth:Object.freeze({designation:'D-88',callSign:'Dreadmass'}),
  stalker:Object.freeze({designation:'ST-01',callSign:'Dustneedle'}),
  jackal:Object.freeze({designation:'JK-02',callSign:'Riftspur'}),
  raptor:Object.freeze({designation:'',callSign:'Razorvane'}),
  enforcer:Object.freeze({designation:'EF-04',callSign:'Breachhound'}),
  spectre:Object.freeze({designation:'SP-05',callSign:'Signalbane'}),
  scorpion:Object.freeze({designation:'SC-06',callSign:'Siegeback'}),
  juggernaut:Object.freeze({designation:'JG-07',callSign:'Platecrusher'}),
  hellfire:Object.freeze({designation:'HF-08',callSign:'Flarebank'}),
  executor:Object.freeze({designation:'',callSign:'Executor'}),
  leviathan:Object.freeze({designation:'',callSign:'Leviathan'}),
  scouter:Object.freeze({designation:'R-01',callSign:'Scouter'}),
  rampart:Object.freeze({designation:'A-02',callSign:'Rampart'}),
  barrage:Object.freeze({designation:'M-03',callSign:'Barrage'}),
  thunderbolt:Object.freeze({designation:'S-04',callSign:'Stormcarriage'}),
  talon:Object.freeze({designation:'F-01',callSign:'Galehook'}),
  wraith:Object.freeze({designation:'F-02',callSign:'Shadejet'}),
  harbinger:Object.freeze({designation:'B-03',callSign:'Harbinger'}),
  viper:Object.freeze({designation:'H-04',callSign:'Rotorhook'}),
});

function unitDisplayName(id){
  const {designation,callSign}=unitIdentities[id];
  return designation?designation+' '+callSign:callSign;
}

const playerJumpProfiles=Object.freeze({
  vanguard:Object.freeze({range:.40,recharge:2,lift:174,hover:88,ticks:48}),
  phantom:Object.freeze({range:.55,recharge:2,lift:190,hover:96,ticks:44}),
  marauder:Object.freeze({range:.25,recharge:3,lift:150,hover:76,ticks:60})
});
const playerJumpRules=Object.freeze({landingTolerance:9,ledgeTolerance:5,overhead:94,
  clearance:4,spacing:46,travelLead:.16,sampleStep:4,hoverTicks:24,settleTicks:8,landingTicks:21,
  distanceFractions:Object.freeze([.24,.49,.74,1])});
const playerUnitIds=Object.freeze(['vanguard','marauder','titan','longbow','phantom','behemoth']);
const types = [
  [110,'#c5d9e1'],
  [100,'#809b65'],
  [145,'#a99bbd'],
  [95,'#d7a45e'],
  [85,'#69b9c6'],
  [155,'#b66e59'],
].map(([armour,color],seat)=>[unitDisplayName(playerUnitIds[seat]),armour,color]);
const guns=[['Rail mortar',40,48,0],['Siege rocket',65,80,2],['Scatter pod',28,32,2],['Plasma charge',85,95,1],['Bunker breaker',120,42,1]];const loadouts=[
[['Pulse Rifle',58,38,2,3],['Nova Grenade',72,75,2,1],['Ion Lance',100,32,signatureAmmoCapacity,4],['Burrowing Torpedo',68,46,2,4]],
[['Hydra Rockets',25,38,2,2],['Fragmentation Bomb',70,82,2,1],['Inferno Shell',83,90,2,1],['Missile Swarm',13,24,signatureAmmoCapacity,missileSwarm.category]],
[['Twin Siege Cannons',32,45,2,2],['Thunder Missile',90,65,2,1],['Graviton Bomb',110,48,signatureAmmoCapacity,4],['Bunker Buster',105,52,2,4]],
[['Precision Shell',78,32,2,0],['Cluster Barrage',30,42,2,2],['Titan Breaker',115,55,signatureAmmoCapacity,4],['Airburst Flak',54,72,2,1]],
[['Phase Bolt',70,42,2,3],['EMP Charge',64,95,2,3],['Phantom Missile',92,45,signatureAmmoCapacity,1],['Arc Disruptor',48,58,2,3]],
[['Earthshaker',85,75,2,1],['Seismic Bomb',95,95,2,4],['Apocalypse Cannon',125,50,signatureAmmoCapacity,4],['Gravity Implosion',58,68,2,4]]];

// Display slots are independent of the persisted weapon and ammunition indices.
const weaponSlotCategories = Object.freeze(['Standard', 'Heavy Assault', 'Area Saturation', 'Tactical', 'Signature']);
const chassisWeaponSlots = [
  [0, 1, 2, 4, 3], // Vanguard, appended torpedo is slot 4
  [0, 3, 1, 2, 4], // Marauder
  [0, 2, 1, 4, 3], // Titan
  [0, 1, 2, 4, 3], // Longbow
  [0, 1, 4, 2, 3], // Phantom
  [0, 1, 2, 4, 3]  // Behemoth
];

const normalDifficulty = 'Medium';

function campaignOpeningRelief() {
  if (typeof mode === 'undefined' || mode !== 'campaign' || typeof campaign === 'undefined' || !campaign?.openingBalance) return 0;
  return Math.max(0, (4 - round) / 3);
}

function campaignEnemyDamage(attacker, damage) {
  const relief = attacker?.ai ? campaignOpeningRelief() : 0;
  return relief ? Math.round(damage * (1 - .20 * relief)) : damage;
}
const environmentAssetVersion = '2.23.1.3';
const environmentAsset = (directory, name) => './assets/environments/' + directory + '/' + name + '?v=' + environmentAssetVersion;
const desertAsset = name => environmentAsset('desert', name);

function planetaryEnvironment(directory, sector, gravity, sky, weather = null) {
  const asset = name => environmentAsset(directory, name);
  const atmosphere = directory === 'lunar' ? 'vacuum' : 'air';
  return {
    id: directory, sector, gravity, sky, atmosphere, wind: atmosphere === 'vacuum' ? 'none' : 'dynamic', weather,
    background: asset('background.webp'),
    materials: {surface: asset('surface-tile.webp'), geology: asset('geology-strip.webp'), scorch: asset('scorched-rock.webp')},
    weatherArt: weather ? [1, 2, 3].map(i => asset(weather + '-' + i + '.png')) : []
  };
}

const environmentDefinitions = {
  Highlands: planetaryEnvironment('highlands', 'VERIDIAN IV', 1, ['#101f3b','#9bb6bd','#536b65'], 'mist'),
  Desert: {
    id: 'desert', sector: 'KHEPRI IX', gravity: .82, atmosphere: 'air', wind: 'dynamic', weather: 'dust',
    sky: ['#39283c','#e5a16b','#a97749'], background: desertAsset('mining-background.webp'),
    materials: {
      surface: desertAsset('surface-tile.webp'), geology: desertAsset('geology-strip.webp'),
      scorch: desertAsset('scorched-rock.webp')
    },
    weatherArt: ['dust-1.png','dust-2.png','dust-3.png'].map(desertAsset)
  },
  'Ruined city': planetaryEnvironment('urban', 'NEXUS PRIME', 1.15, ['#182334','#8c8e9e','#62666a'], 'ash'),
  'Lunar frontier': planetaryEnvironment('lunar', 'SELENE-7', .5, ['#05091c','#28354c','#686b80']),
  Frozen: planetaryEnvironment('frozen', 'BOREALIS', .82, ['#1a3045','#b6d5e4','#6e92a9'], 'snow'),
  Volcanic: planetaryEnvironment('volcanic', 'PYRA', 1.15, ['#302026','#af725a','#69413a'], 'embers'),
  Alien: {...planetaryEnvironment('alien', 'VESPER', 1, ['#251d39','#907fa8','#675786'], 'spores'), classification:'Alien Landscape'}
};
const arcadeBiomes = Object.keys(environmentDefinitions);
// These older panoramas remain Arcade and legacy-save artwork. Strategic
// generation needs actual orbital bodies before it can assign their skies.
const baseCampaignSkies = {
  highlands:{satellites:2}, desert:{satellites:2}, urban:{satellites:2},
  frozen:{satellites:2}, volcanic:{satellites:2}, alien:{satellites:2},
  lunar:{parentClass:'temperate-rocky'}
};
const agriculturalValley = 'Agricultural Valley 01';
// Authored locations inherit their biome. Only artwork varies by location.
const campaignEnvironmentCatalog = [
  {id:'highlands-agricultural-valley-01', biome:'Highlands', directory:'highlands/agricultural-valley-01',
    visualFamily:'grain-valley-twin-spires-01',
    purpose:['agricultural','civilian','logistics'], weight:4, grassHeight:5},
  {id:'arctic-research-colony-01', biome:'Frozen', directory:'arctic/research-colony-01',
    visualFamily:'aurora-glacier-research-domes-01',
    purpose:['scientific-research','technology-recovery','civilian','communications'], weight:4},
  {id:'crystal-canyon-mining-settlement-01', biome:'Alien', directory:'crystal/canyon-mining-settlement-01',
    visualFamily:'rose-canyon-crystal-cathedral-bridge-01',
    purpose:['rare-minerals','mining','technology-resources','logistics'], weight:4},
  {id:'desert-industrial-refinery-01', biome:'Desert', directory:'desert/industrial-refinery-01',
    visualFamily:'refinery-towers-sandstone-arch-01',
    purpose:['fuel-production','industrial','supply-lines','logistics'], weight:4},
  {id:'lunar-mining-colony-01', biome:'Lunar frontier', directory:'lunar/mining-colony-01',
    visualFamily:'basalt-open-pit-conveyor-01', parentClass:'ringed',
    purpose:['mining','industrial','resource-liberation','logistics'], weight:4},
  {id:'urban-spaceport-01', biome:'Ruined city', directory:'urban/spaceport-01',
    visualFamily:'blue-hour-cargo-terminal-tapered-towers-01',
    purpose:['trade','transportation','blockade','logistics'], weight:4},
  {id:'volcanic-geothermal-station-01', biome:'Volcanic', directory:'volcanic/geothermal-station-01',
    visualFamily:'caldera-twin-geothermal-turbines-01',
    purpose:['power-generation','infrastructure','industrial','logistics'], weight:4},
  {"id":"highlands-crimson-terraces-01","title":"Crimson Highlands — Agricultural Terraces","biome":"Highlands","directory":"highlands/crimson-terraces-01","purpose":["agricultural","civilian","logistics"],"visualFamily":"red-terraced-lake-basalt-mesas-01","weight":4,"portrait":"highlands-crimson","grassHeight":5},
  {"id":"desert-violet-salt-refinery-01","title":"Violet Desert — Salt Flats Refinery","biome":"Desert","directory":"desert/violet-salt-refinery-01","purpose":["fuel-production","industrial","supply-lines","logistics"],"visualFamily":"violet-salt-mesas-fractionation-columns-01","weight":4,"portrait":"desert-violet"},
  {"id":"arctic-golden-relay-01","title":"Golden Tundra — Research Relay","biome":"Frozen","directory":"arctic/golden-relay-01","purpose":["scientific-research","technology-recovery","civilian","communications"],"visualFamily":"golden-sky-glacier-cliff-relay-01","weight":4,"portrait":"frozen-golden"},
  {"id":"crystal-teal-mineral-terraces-01","title":"Teal Crystal Frontier — Mineral Terraces","biome":"Alien","directory":"crystal/teal-mineral-terraces-01","purpose":["rare-minerals","mining","technology-resources","logistics"],"visualFamily":"teal-open-pit-mineral-terraces-01","weight":4,"portrait":"alien-teal"},
  {"id":"urban-amber-cargo-district-01","title":"Amber City — Cargo District","biome":"Ruined city","directory":"urban/amber-cargo-district-01","purpose":["trade","transportation","industrial","logistics"],"visualFamily":"amber-left-cargo-facades-01","weight":4,"portrait":"urban-amber","composition":"left"},
  {"id":"desert-rust-wilderness-01","title":"Rust Desert — Open Wilderness","biome":"Desert","directory":"desert/rust-wilderness-01","purpose":["open-terrain","patrol","route-clearing","recon"],"visualFamily":"rust-red-wilderness-canyon-01","weight":4,"portrait":"desert-rust","composition":"natural","requiresPurpose":true},
  {"id":"highlands-golden-hamlets-01","title":"Golden Highlands — Farming Hamlets","biome":"Highlands","directory":"highlands/golden-hamlets-01","purpose":["agricultural","civilian","logistics"],"visualFamily":"golden-rolling-hills-distributed-hamlets-01","weight":4,"portrait":"highlands-golden","composition":"distributed","grassHeight":5},
  {"id":"volcanic-amber-geothermal-basin-01","title":"Amber Caldera — Geothermal Basin","biome":"Volcanic","directory":"volcanic/amber-geothermal-basin-01","purpose":["power-generation","infrastructure","industrial","logistics"],"visualFamily":"amber-caldera-horizontal-generator-line-01","weight":4,"portrait":"volcanic-amber","composition":"distributed"},
];
if(typeof campaignEnvironmentExpansion!=='undefined')campaignEnvironmentCatalog.push(...campaignEnvironmentExpansion);
const campaignArt = new Map();
const campaignArtByBiome = new Map();
for (const entry of campaignEnvironmentCatalog) {
  const base = environmentDefinitions[entry.biome];
  const asset = name => environmentAsset(entry.directory, name);
  const material = name => environmentAsset(entry.materialDirectory??entry.directory, name);
  const definition = {
    ...base, ...entry, background:asset('background.webp'), thumbnail:asset('thumbnail.webp'),
    materials:{...base.materials, surface:material('surface-tile.webp'), geology:material('geology-strip.webp'),
      ...(entry.grassHeight ? {grass:material('grass-edge.webp')} : {})}
  };
  campaignArt.set(entry.id, definition);
  if (!campaignArtByBiome.has(entry.biome)) campaignArtByBiome.set(entry.biome, []);
  campaignArtByBiome.get(entry.biome).push(definition);
}
// Compatibility for checkpoints which stored the valley as a biome in BUILD 0145.
environmentDefinitions[agriculturalValley] = {
  ...campaignArt.get('highlands-agricultural-valley-01'), campaignOnly:true, music:'highlands', groundPalette:'Highlands'
};
const campaignBiomes = Object.keys(environmentDefinitions);

function environmentArtwork(biome, id) {
  const art = campaignArt.get(id) ?? (typeof fortressEnvironmentArt!=='undefined' ? fortressEnvironmentArt.get(id) : undefined);
  return art?.biome === biome ? art : environmentDefinitions[biome];
}

function battlefieldPlanetName(world) {
  if(typeof tutorialBattle!=='undefined'&&tutorialBattle)return 'Colonial Farmland';
  if(typeof mode!=='undefined'&&mode==='campaign'&&typeof activeSectorPlanet==='function'){
    const planet=activeSectorPlanet();
    if(planet?.biome===world)return planet.name;
  }
  return environmentDefinitions[world].sector;
}

function savedCampaignEnvironment(campaign, chapter) {
  return campaign?.environments?.[chapter - 1];
}
// Legacy menu/story consumers retain the existing biome keys and palette tuples.
const worlds = Object.fromEntries(Object.entries(environmentDefinitions).map(([name, environment]) =>
  [name, [environment.sector, environment.gravity, ...environment.sky]]));

function hasAtmosphericWind(name) {
  return environmentDefinitions[name].wind === 'dynamic';
}


// Four seconds of readable tactical information, followed by a separate transition.
const tacticalNoticeTicks = 4 * 60;
const playerDamageColor = '#ff8279';
const tacticalNoticeFadeTicks = 47;

// Projectile units are Canvas pixels and 60 Hz simulation ticks.
const shiverveilAttachment=Object.freeze({
  hand:[177/192,128/380],
  handLayer:[[158,128],[164,119],[173,114],[186,112],[191,119],[192,135],[187,141],[169,144],[159,138]]
    .map(([x,y])=>[x/192,y/380]),
  grip:[57/240,50/69],bore:[57/240,26/69],muzzle:[238/240,26/69],
  weaponScale:27/(240*.69)
});

const projectileTuning = {
  speedPerPower: 0.18,
  referenceGravity: 0.23,
  maxWindSteps: 18,
  windStep: 0.001,
  minWindChange: 0.003,
  maxAge: 700,
};

const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

// Tactical modifiers affect indirect hits and excavation only. Flight and
// direct-hit damage use the original loadout values.
const weaponProfiles = Object.fromEntries([
  ['Rail Mortar','rail-mortar','shell','#ffd69a',1,1,'Reliable general-purpose fire','Unlimited rounds for ranging and sustained fire','Less specialized than limited ammunition'],
  ['Pulse Rifle','pulse-rifle','energy','#62caff',.60,.72,'Electromagnetic precision round','Isolated targets and clean direct hits','Reduced splash and shallow craters'],
  ['Nova Grenade','nova-grenade','blast','#ff9f48',1.12,1.12,'Wide-area grenade','Bunched enemies or troops behind low cover','Broad friendly-fire footprint'],
  ['Ion Lance','ion-lance','energy','#cb93ff',.40,.65,'Focused ion penetrator','A clear hit against a heavily armored target','Narrow footprint and only one round'],
  ['Hydra Rockets','hydra-rockets','rocket','#a9cd76',1,1,'Three-rocket spread','Cover widely spaced impact points','Spread dilutes damage on one target'],
  ['Fragmentation Bomb','fragmentation-bomb','blast','#dacc91',1.20,.86,'Fragmentation charge','Grouped targets on the surface','Shallower excavation than demolition ordnance'],
  ['Inferno Shell','inferno-shell','blast','#ff6941',1.08,1.15,'Heavy area shell','A clustered formation behind light cover','Single round and hazardous splash'],
  ['Twin Siege Cannons','twin-siege-cannons','shell','#ba9bea',1,1,'Heavy three-round spread','Distributed medium-range impacts','Each shot can miss independently'],
  ['Thunder Missile','thunder-missile','rocket','#cf9afa',.80,1.18,'Bunker attack missile','Heavy direct damage with useful excavation','Reduced indirect damage'],
  ['Graviton Bomb','graviton-bomb','siege','#a26cfa',.64,1.30,'Concentrated demolition bomb','Breaking terrain at a chosen point','Modest splash and scarce ammunition'],
  ['Precision Shell','precision-shell','shell','#eec274',.46,.76,'High-precision sabot','An exposed target close to friendly units','Poor area coverage'],
  ['Cluster Barrage','cluster-barrage','shell','#ffd35e',1,1,'Three-payload cluster carrier','Multiple nearby targets or uncertain range','Limited concentration on one unit'],
  ['Titan Breaker','orbital-strike','siege','#f6cc7d',.72,1.13,'Heavy ballistic penetrator','A decisive hit against reinforced cover','One round and reduced splash'],
  ['Phase Bolt','phase-bolt','energy','#75fbff',.57,.66,'Compact phase pulse','Accurate hits with little terrain disruption','Small indirect-damage footprint'],
  ['EMP Charge','emp-charge','energy','#46deb6',1.10,.55,'Broad energy discharge','Close formations when terrain should remain intact','Shallow excavation and modest direct damage'],
  ['Phantom Missile','phantom-missile','rocket','#83acff',.66,1.03,'Compact precision missile','Armored targets in confined positions','Small splash footprint and one round'],
  ['Earthshaker','earthshaker','blast','#ff8a5f',1.05,1.25,'Heavy excavation shell','Space-clearing hits and terrain removal','Large self-damage and friendly-fire area'],
  ['Seismic Bomb','seismic-bomb','siege','#f8a08d',.86,1.22,'Wide demolition charge','Removing a broad section of cover','Reduced blast damage away from impact'],
  ['Apocalypse Cannon','apocalypse-cannon','siege','#ff657c',.70,1.18,'Superheavy armored penetrator','Maximum direct damage against a durable target','One round and weaker indirect damage'],
  ['Missile Swarm','hydra-submunition','rocket','#f8a86c',.72,.85,'Six staggered ballistic micro-missiles','Saturating a strip of ground or separated targets','Small individual blasts and limited concentrated damage'],
  ['Burrowing Torpedo','thunder-missile','siege','#e3a965',.8,1.35,'Subsurface penetration torpedo','A protected target behind shallow terrain','Narrow blast footprint and short ground-combat range'],
  ['Bunker Buster','orbital-strike','siege','#ffb86c',.75,1.45,'Delayed-fuse penetration shell','Breaking fortified cover and concentrated terrain','Direct-hit focused and only two rounds'],
  ['Airburst Flak','fragmentation-bomb','blast','#e8d18a',1.05,.75,'Proximity-fused fragmentation burst','Softening exposed ground targets over a broad area','Low penetration against reinforced terrain'],
  ['Arc Disruptor','emp-charge','energy','#55e8d5',.9,.5,'Branching electrical discharge','Grouped targets with minimal excavation','Limited reach and reduced crater damage'],
  ['Gravity Implosion','graviton-bomb','siege','#ad9aff',.8,1.1,'Localized gravity well implosion','Clusters or enemies gathered behind cover','Compact affected area and scarce ammunition']
].map(([name, slug, style, color, splash, terrain, role, advantage, tradeoff], tone) =>
  [name, {name, slug, style, color, splash, terrain, role, advantage, tradeoff, tone}]));

const arsenalMechanics = {
  'Burrowing Torpedo': 'burrow',
  'Bunker Buster': 'penetrator',
  'Airburst Flak': 'flak',
  'Arc Disruptor': 'arc',
  'Gravity Implosion': 'gravity'
};

function weaponArtURL(slug) {
  return './assets/images/weapons/' + slug + '.png?v=2.23.1.3';
}


const combatProfiles = Object.freeze({
  development: Object.freeze({healthMultiplier: 1}),
  standard: Object.freeze({healthMultiplier: 3})
});
const combatProfileVersion = 1;
const developmentPreferenceKey = 'ironOrbitDevMode';
let battleProfile = 'development';
let sessionProfile;

function menuCombatProfile() {
  if (sessionProfile) return sessionProfile;
  try {
    if (localStorage.getItem(developmentPreferenceKey) === 'on') return 'development';
  } catch {}
  return 'standard';
}

function setMenuCombatProfile(enabled) {
  sessionProfile = enabled ? 'development' : 'standard';
  try { localStorage.setItem(developmentPreferenceKey, enabled ? 'on' : 'off'); } catch {}
}

function checkpointCombatProfile(profile) {
  return profile === 'standard' ? 'standard' : 'development';
}

function chassisMaxHealth(chassis, profile) {
  return types[chassis][1] * combatProfiles[profile].healthMultiplier;
}

const weaponFlightClasses = ['Standard shell', 'Wide explosive', 'Triple spread', 'Energy pulse', 'Focused heavy impact', 'Rapid missile salvo'];

function weaponProjectileCount(category) {
  return category === missileSwarm.category ? missileSwarm.angleOffsets.length : category === 2 ? 3 : 1;
}

function weaponFlightDescription(category) {
  if (category === missileSwarm.category)
    return 'Six staggered missiles per round. Each follows its own ballistic path and makes a small crater. Wind and gravity affect every missile.';
  return category === 2 ? 'Fires three ballistic shots at once in a spread.' :
    'Single ballistic shot. Gravity and wind affect flight.';
}

const equipmentConfig = Object.freeze({
  shield: Object.freeze({name:'Energy Shield', start:1, capacity:3, 
    absorption:Object.freeze([1,5/6,4/6,3/6,2/6,1/6]),
    description:'Absorbs damage for six hostile attacks that hit. A full salvo counts as one attack.'}),
  armour: {name:"Armour Repair Kit", start:1, capacity:3, description:"Restores 20% of maximum armour."},
  systems: {name:"Systems Recovery Kit", start:0, capacity:2, description:"Repairs one failed electronic system, prioritizing targeting, power, then communications."},
  orbital: {name:"Orbital Power Cell", start:0, capacity:2, description:"Adds 25 percentage points of orbital charge, up to 100%."}
});
const damageHealthThresholds = [.25, .50, .75];
const supplyTuning = {eligibleFraction: .35, minRepairPercent: 5, maxRepairPercent: 25};

function splashReach(radius) {
  return radius + 22;
}

// Success probability rises with missing HP. Reward odds are conditional on success.
const scavengerTuning = {
  baseChance:.80, healthBonus:.20, maxChance:1, fallbackArmour:.05,
  rewards:{ammunition:60, repair:30, combined:10}
};


const maxAmmoUpgrade = 3;

function effectiveAmmoCapacity(unit, slot) {
  if (slot===0) return Infinity;
  if(typeof siegeMech==="function"&&siegeMech(unit))return siegeArsenal(unit)[slot]?.[3]??0;
  return loadouts[unit.t][slot-1][3]+(unit.ammoUpgrades?.[slot]??0);
}

function ammoUpgradeSlots(unit) {
  return loadouts[unit.t].map((_,i)=>i+1).filter(slot=>(unit.ammoUpgrades?.[slot]??0)<maxAmmoUpgrade);
}

function grantAmmoUpgrade(unit, slot) {
  if (!ammoUpgradeSlots(unit).includes(slot)) return false;
  unit.ammoUpgrades ??= {};
  unit.ammoUpgrades[slot]=(unit.ammoUpgrades[slot]??0)+1;
  unit.ammo[slot]=Math.min(effectiveAmmoCapacity(unit,slot),unit.ammo[slot]+1);
  return true;
}

function validAmmoUpgrades(unit) {
  const upgrades=unit.ammoUpgrades;
  if(upgrades===undefined)return true;
  return !!upgrades && typeof upgrades==='object' && !Array.isArray(upgrades) &&
    Object.entries(upgrades).every(([slot,level])=>
      /^[1-9][0-9]*$/.test(slot)&&+slot<=loadouts[unit.t].length&&
      Number.isInteger(level)&&level>=0&&level<=maxAmmoUpgrade);
}
