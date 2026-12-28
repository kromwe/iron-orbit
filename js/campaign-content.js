'use strict';

// Most existing command fortresses end an entire occupation. These targets
// direct operations within their own systems, so unrelated systems stay free.
const campaignAssaultScopes=Object.freeze({
  'trade-blockade/command':'system',
  'frontier-defense/command':'system',
  'energy-crisis/command':'system',
  'military-expansion/command':'system',
  'pale-meridian/winterlock':'system'
});


// Campaign templates and approved reusable strategic art.
const campaignGalaxy = {
  id:'frontier', name:'Frontier Command',
  sectors:[{
    id:'breadbasket', chart:{x:20,y:31,region:'Inner Blue Arm',background:'region-meridian',frame:[1.07,61,40]}, names:['Meridian Reach','Harrow Reach','Cinder Vale'],
    synopsis:'An occupation has cut the agricultural shipments that keep neighboring colonies supplied. Restore the supply chain and break the occupying command.',
    outcome:'With the occupation command destroyed, Veridian IV can ship food again. Reopened mines, refineries and spaceports keep neighbouring colonies supplied.',
    factions:['crimson-dominion','obsidian-syndicate','iron-marauders','helix-coalition'],
    systems:[
      {"id":"meridian","name":"Meridian","x":29,"y":51,"background":"region-violet","stellar":"G"},
      {"id":"relay","name":"Lysara","x":76,"y":32,"background":"region-amber","stellar":"K","scenery":1},
      {"id":"alcyone","name":"Alcyone","x":60,"y":65,"background":"region-meridian","stellar":"A"}
    ],
    routes:[["meridian","relay"],["meridian","alcyone"],["alcyone","relay"]],
    stages:[
      {id:'harvest',system:'meridian',title:'Liberate the colony',objective:'Secure the agricultural settlements and restore food shipments.',mechs:[1],
        sites:[{id:'veridian',name:'Veridian IV',biome:'Highlands',kind:'planet',brief:'agricultural',tags:['agricultural','civilian']}]},
      {id:'ore',system:'meridian',title:'Reclaim the mines',objective:'Recover the mineral supply needed to repair the regional transport fleet.',mechs:[1,2],
        sites:[{id:'selene',parent:'veridian',name:'Selene-7',biome:'Lunar frontier',kind:'moon',brief:'mining',tags:['mining']},
          {id:'vesper',name:'Vesper',biome:'Alien',kind:'planet',brief:'technology',tags:['rare-minerals','mining']}]},
      {id:'power',system:'relay',title:'Restore production',objective:'Restart the energy supply that powers civilian logistics.',mechs:[1,2],
        sites:[{id:'khepri',name:'Khepri IX',biome:'Desert',kind:'planet',brief:'fuel',tags:['fuel-production']},
          {id:'pyra',name:'Pyra',biome:'Volcanic',kind:'planet',brief:'geothermal',tags:['energy-production','industrial']}]},
      {id:'port',system:'relay',title:'Reopen the spaceport',objective:'Remove the blockade and reopen interplanetary trade routes.',mechs:[2,3],
        sites:[{id:'nexus',name:'Nexus Prime',biome:'Ruined city',kind:'planet',brief:'spaceport',tags:['trade','transportation']}]},
      {id:'command',system:'relay',title:'Break the occupation',objective:'Destroy the enemy command center to liberate the sector.',mechs:[0],fortress:true,
        sites:[{id:'khepri',name:'Khepri IX',biome:'Desert',kind:'planet',brief:'fortress',tags:[]}]}
    ]
  }]
};

// Regional operations share an orbital world. Keys and values are existing
// stage IDs within the sector. Each stage retains its own site purpose,
// briefing, encounter and mission ID.
const campaignOperationAssignments={
  'elysian-expanse':{'oriel-downs':'meral-bloom','ione-fields':'meral-bloom','pollen-reach':'charter-rock'},
  'shattered-veil':{'penumbral-reach':'armistice-vault'},
  'blackstar-dominion':{'nadir-key':'blackspire','nullpoint':'blackspire'},
  'pale-meridian':{'rimeglass':'boreal-crown'},
  'ashen-covenant':{'basalt-narrows':'ember-well','sulfur-steppes':'ember-well','vulcan-stair':'ember-well'},
  'iron-citadel':{'chainwell':'citadel-prime','morrow-fuelworks':'citadel-prime'}
};

// Approved close-orbit art and safe source-image landmarks. Keep this
// correspondence independent of campaign seeds and system-map textures.
const strategicOrbitalArt={
  'highlands-earthlike':{assetId:'orbital-highlands-earthlike', file:'orbital/highlands-earthlike.webp', width:1536, height:1024,
    orientation:'below', landmarks:[[0.4,0.34],[0.5,0.39],[0.61,0.39],[0.39,0.48],[0.52,0.46],[0.65,0.49],[0.44,0.57],[0.58,0.57],[0.66,0.61],[0.34,0.59],[0.64,0.7],[0.55,0.68]]},
  'highlands-crimson':{assetId:'orbital-highlands-crimson', file:'orbital/highlands-crimson.webp', width:1536, height:1024,
    orientation:'below-right', landmarks:[[0.37,0.4],[0.48,0.33],[0.6,0.32],[0.7,0.38],[0.41,0.45],[0.55,0.46],[0.65,0.45],[0.76,0.54],[0.39,0.64],[0.52,0.64],[0.63,0.63],[0.7,0.7]]},
  'highlands-golden':{assetId:'orbital-highlands-golden', file:'orbital/highlands-golden.webp', width:1586, height:992,
    orientation:'below-left', landmarks:[[0.31,0.29],[0.42,0.3],[0.56,0.39],[0.65,0.44],[0.39,0.47],[0.53,0.48],[0.69,0.48],[0.38,0.58],[0.49,0.58],[0.61,0.65],[0.7,0.67],[0.55,0.71]]},
  'frozen-blue':{assetId:'orbital-frozen-blue', file:'orbital/frozen-blue.webp', width:1586, height:992,
    orientation:'below-left', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'desert-ochre':{assetId:'orbital-desert-ochre', file:'orbital/desert-ochre.webp', width:1586, height:992,
    orientation:'below-right', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'desert-violet':{assetId:'orbital-desert-violet', file:'orbital/desert-violet.webp', width:1536, height:1024,
    orientation:'above-left', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'desert-rust':{assetId:'orbital-desert-rust', file:'orbital/desert-rust.webp', width:1586, height:992,
    orientation:'below-left', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'frozen-golden':{assetId:'orbital-frozen-golden', file:'orbital/frozen-golden.webp', width:1586, height:992,
    orientation:'right', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'lunar-gray':{assetId:'orbital-lunar-gray', file:'orbital/lunar-gray.webp', width:1536, height:1024,
    orientation:'above', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'lunar-metal':{assetId:'orbital-lunar-metal', file:'orbital/lunar-metal.webp', width:1536, height:1024,
    orientation:'right', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'volcanic-basalt':{assetId:'orbital-volcanic-basalt', file:'orbital/volcanic-basalt.webp', width:1536, height:1024,
    orientation:'right', landmarks:[[0.32,0.3],[0.45,0.31],[0.6,0.3],[0.72,0.4],[0.35,0.48],[0.48,0.48],[0.62,0.45],[0.74,0.55],[0.32,0.61],[0.47,0.65],[0.63,0.64],[0.7,0.72]]},
  'volcanic-amber':{assetId:'orbital-volcanic-amber', file:'orbital/volcanic-amber.webp', width:1586, height:992,
    orientation:'below-left', landmarks:[[0.31,0.36],[0.47,0.3],[0.61,0.32],[0.67,0.4],[0.34,0.48],[0.47,0.45],[0.63,0.47],[0.74,0.52],[0.33,0.63],[0.5,0.67],[0.62,0.65],[0.74,0.67]]},
  'alien-lavender':{assetId:'orbital-alien-lavender', file:'orbital/alien-lavender.webp', width:1586, height:992,
    orientation:'below-right', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'alien-teal':{assetId:'orbital-alien-teal', file:'orbital/alien-teal.webp', width:1586, height:992,
    orientation:'left', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'urban-gray':{assetId:'orbital-urban-gray', file:'orbital/urban-gray.webp', width:1536, height:1024,
    orientation:'left', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'urban-amber':{assetId:'orbital-urban-amber', file:'orbital/urban-amber.webp', width:1586, height:992,
    orientation:'below', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'moon-gray':{assetId:'orbital-moon-gray', file:'orbital/moon-gray.webp', width:1536, height:1024,
    orientation:'below', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'moon-rust':{assetId:'orbital-moon-rust', file:'orbital/moon-rust.webp', width:1586, height:992,
    orientation:'right', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'moon-basalt':{assetId:'orbital-moon-basalt', file:'orbital/moon-basalt.webp', width:1536, height:1024,
    orientation:'above-left', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
  'moon-ice':{assetId:'orbital-moon-ice', file:'orbital/moon-ice.webp', width:1536, height:1024,
    orientation:'right', landmarks:[[0.31,0.3],[0.47,0.3],[0.63,0.3],[0.76,0.37],[0.32,0.46],[0.48,0.48],[0.65,0.5],[0.75,0.6],[0.34,0.65],[0.48,0.68],[0.61,0.65],[0.69,0.72]]},
};
const strategicOrbitalArtById=new Map(Object.values(strategicOrbitalArt).map(art=>[art.assetId,art]));

const strategicArtFiles = {
  ...Object.fromEntries(Object.values(strategicOrbitalArt).map(art=>[art.assetId,art.file])),
  "galaxy": "backgrounds/galaxy.webp",
  "region-meridian": "backgrounds/region-meridian.webp",
  "region-frontier": "backgrounds/region-frontier.webp",
  "region-violet": "backgrounds/region-violet.webp",
  "region-amber": "backgrounds/region-amber.webp",
  "highlands-earthlike": "planets/highlands-earthlike.webp",
  "highlands-crimson": "planets/highlands-crimson.webp",
  "highlands-golden": "planets/highlands-golden.webp",
  "frozen-blue": "planets/frozen-blue.webp",
  "desert-ochre": "planets/desert-ochre.webp",
  "desert-violet": "planets/desert-violet.webp",
  "desert-rust": "planets/desert-rust.webp",
  "frozen-golden": "planets/frozen-golden.webp",
  "lunar-gray": "planets/lunar-gray.webp",
  "lunar-metal": "planets/lunar-metal.webp",
  "volcanic-basalt": "planets/volcanic-basalt.webp",
  "volcanic-amber": "planets/volcanic-amber.webp",
  "alien-lavender": "planets/alien-lavender.webp",
  "alien-teal": "planets/alien-teal.webp",
  "urban-gray": "planets/urban-gray.webp",
  "urban-amber": "planets/urban-amber.webp",
  "moon-gray": "moons/moon-gray.webp",
  "moon-rust": "moons/moon-rust.webp",
  "moon-basalt": "moons/moon-basalt.webp",
  "moon-ice": "moons/moon-ice.webp",
  "star-yellow-white": "stars/star-yellow-white.webp",
  "star-blue-white": "stars/star-blue-white.webp",
  "star-orange": "stars/star-orange.webp",
  "star-red": "stars/star-red.webp",
  "atmosphere-blue": "atmospheres/atmosphere-blue.webp",
  "atmosphere-red": "atmospheres/atmosphere-red.webp",
  "atmosphere-violet": "atmospheres/atmosphere-violet.webp",
  "atmosphere-teal": "atmospheres/atmosphere-teal.webp"
};

// Each profile describes the authored orbital sprite and which surface palettes
// it may accompany. The biome remains authoritative for weather and physics.
const planetVisualProfiles = {
  temperate:{biome:'Highlands',portrait:'highlands-earthlike',sky:'blue',density:'Earthlike',atmosphereArt:'atmosphere-blue',
    geology:'Continental rock',vegetation:'Temperate green',ocean:'Extensive',ice:'Polar',clouds:'Broken',
    function:'Agriculture',surface:['highlands','highlands-agricultural-valley-01']},
  ochre:{biome:'Desert',portrait:'desert-ochre',sky:'amber',density:'Thin',
    geology:'Sandstone and mineral dunes',vegetation:'Sparse',ocean:'None',ice:'None',clouds:'Dust haze',
    function:'Fuel and industry',surface:['desert','desert-industrial-refinery-01'],fortress:true},
  industrial:{biome:'Ruined city',portrait:'urban-gray',sky:'blue-gray',density:'Dense',
    geology:'Rocky crust',vegetation:'Sparse',ocean:'Limited',ice:'Sparse',clouds:'Industrial haze',
    function:'Trade and transport',surface:['urban','urban-spaceport-01']},
  airless:{biome:'Lunar frontier',portrait:'lunar-gray',moonPortrait:'moon-gray',sky:'black',density:'Vacuum',
    geology:'Impact basins and exposed regolith',vegetation:'None',ocean:'None',ice:'Trace',clouds:'None',
    function:'Mining',surface:['lunar','lunar-mining-colony-01']},
  glacial:{biome:'Frozen',portrait:'frozen-blue',sky:'blue-gray',density:'Thin',atmosphereArt:'atmosphere-blue',
    geology:'Glacial rock',vegetation:'Sparse',ocean:'Subsurface',ice:'Extensive',clouds:'Ice bands',
    function:'Research',surface:['frozen','arctic-research-colony-01']},
  igneous:{biome:'Volcanic',portrait:'volcanic-basalt',sky:'ash-gray/red',density:'Dense',
    geology:'Basalt and active calderas',vegetation:'None',ocean:'None',ice:'None',clouds:'Ash bands',
    function:'Geothermal energy',surface:['volcanic','volcanic-geothermal-station-01']},
  crystalline:{biome:'Alien',portrait:'alien-lavender',sky:'lavender',density:'Moderate',atmosphereArt:'atmosphere-violet',
    geology:'Silicate and crystal formations',vegetation:'Violet ground cover',ocean:'Mineral-rich',ice:'Sparse',clouds:'Broken',
    function:'Rare-mineral extraction',surface:['alien','crystal-canyon-mining-settlement-01']},
  "crimson-terraces":{"biome":"Highlands","portrait":"highlands-crimson","sky":"red/peach","density":"Moderate","geology":"Basalt mesas and terraced shores","vegetation":"Burgundy fields","ocean":"Dark teal lakes","ice":"None","clouds":"Authored","function":"Agriculture","surface":["highlands-crimson-terraces-01"],"bound":true},
  "violet-salt":{"biome":"Desert","portrait":"desert-violet","sky":"violet","density":"Thin","geology":"Salt flats and layered mesas","vegetation":"Sparse","ocean":"Saline basins","ice":"None","clouds":"Authored","function":"Refining","surface":["desert-violet-salt-refinery-01"],"bound":true},
  "golden-relay":{"biome":"Frozen","portrait":"frozen-golden","sky":"pale gold","density":"Thin","geology":"Glacial cliffs and ice sheets","vegetation":"Sparse","ocean":"Subsurface","ice":"Extensive","clouds":"Authored","function":"Research and communications","surface":["arctic-golden-relay-01"],"bound":true},
  "teal-minerals":{"biome":"Alien","portrait":"alien-teal","sky":"turquoise","density":"Moderate","geology":"Mineral terraces and crystalline ore","vegetation":"Turquoise ground cover","ocean":"Mineral basins","ice":"None","clouds":"Authored","function":"Mining","surface":["crystal-teal-mineral-terraces-01"],"bound":true},
  "amber-cargo":{"biome":"Ruined city","portrait":"urban-amber","sky":"amber","density":"Dense","geology":"Industrialized rocky crust","vegetation":"Sparse","ocean":"Limited","ice":"None","clouds":"Authored","function":"Trade and transport","surface":["urban-amber-cargo-district-01"],"bound":true},
  "rust-wilderness":{"biome":"Desert","portrait":"desert-rust","sky":"red","density":"Thin","geology":"Iron-rich sand and sandstone","vegetation":"None","ocean":"None","ice":"None","clouds":"Authored","function":"Wilderness","surface":["desert-rust-wilderness-01"],"bound":true},
  "golden-hamlets":{"biome":"Highlands","portrait":"highlands-golden","sky":"blue-green","density":"Earthlike","geology":"Rolling agricultural hills","vegetation":"Gold-green vegetation","ocean":"Turquoise lakes","ice":"None","clouds":"Authored","function":"Agriculture","surface":["highlands-golden-hamlets-01"],"bound":true},
  "amber-geothermal":{"biome":"Volcanic","portrait":"volcanic-amber","sky":"amber","density":"Dense","geology":"Volcanic caldera and basalt","vegetation":"None","ocean":"None","ice":"None","clouds":"Authored","function":"Geothermal energy","surface":["volcanic-amber-geothermal-basin-01"],"bound":true},
  metalRegolith:{biome:'Lunar frontier',portrait:'lunar-metal',sky:'black',density:'Vacuum',
    geology:'Charcoal regolith and mineral veins',vegetation:'None',ocean:'None',ice:'Trace',clouds:'None',
    function:'Mining and communications',surface:[],bound:true}
};

for(const art of campaignEnvironmentCatalog){
  if(!art.roles)continue; // Preserve the original authored profiles and surface lists.
  const matching=Object.values(planetVisualProfiles).filter(profile=>profile.portrait===art.portrait&&profile.biome===art.biome);
  if(matching.length!==1)throw Error('Missing orbital profile for '+art.id);
  matching[0].surface.push(art.id);
}
if(!planetVisualProfiles.metalRegolith.surface.length)delete planetVisualProfiles.metalRegolith;

// The expanding catalog is fetched through the verified asset cache when
// Galactic Operations opens, keeping its mission data out of the title shell.
let campaignLibraryRequest, campaignLibraryLoaded=false;
function loadCampaignSectorLibrary() {
  if(campaignLibraryLoaded)return Promise.resolve(false);
  if(!campaignLibraryRequest){
    const files=['sector-story-library-01','sector-story-library-02'];
    campaignLibraryRequest=Promise.all(files.map(async file=>{
      const response=await fetch('./assets/campaign/'+file+'.json?v='+gameBuild.version);
      if(!response.ok)throw Error('Campaign library is unavailable: '+file);
      const library=await response.json();
      if(library.schemaVersion!==1||!Array.isArray(library.sectors))throw Error('Invalid campaign library: '+file);
      return library.sectors;
    })).then(libraries=>{
      const sectors=libraries.flat();
      const ids=new Set(campaignGalaxy.sectors.map(sector=>sector.id));
      for(const definition of sectors){
        if(!definition.id||ids.has(definition.id))throw Error('Duplicate campaign sector');
        ids.add(definition.id);
      }
      campaignGalaxy.sectors.push(...sectors);
      campaignLibraryLoaded=true;
      return true;
    }).catch(error=>{
      campaignLibraryRequest=null;
      console.warn(error.message);
      return false;
    });
  }
  return campaignLibraryRequest;
}

// Authored fortress environment policy for campaigns created in BUILD 0176.
const campaignFortressRedistribution = {
  version: 2,
  missions: [
    {"missionId": "breadbasket/command","system": "relay","site": {"id": "khepri","name": "Khepri IX","biome": "Desert","kind": "planet","profile": "ochre"},"preferredArtwork": "fortress-ochre-scarp-01","change": "retain"},
    {"missionId": "mining-conflict/command","system": "core","site": {"id": "ferrum","name": "Ferrum IX","biome": "Desert","kind": "planet","profile": "ochre"},"preferredArtwork": "fortress-ochre-dust-basin-01","change": "retain"},
    {"missionId": "trade-blockade/command","system": "approach","site": {"id": "cinder","name": "Cinder IV","biome": "Desert","kind": "planet","profile": "ochre"},"preferredArtwork": "fortress-ochre-monsoon-01","change": "retain"},
    {"missionId": "industrial-occupation/command","system": "core","site": {"id": "morrow-bastion","name": "Morrow Bastion","biome": "Ruined city","kind": "planet","profile": "industrial"},"preferredArtwork": "fortress-urban-harbor-wall-01","change": "new"},
    {"missionId": "frontier-defense/command","system": "core","site": {"id": "dawnwatch","name": "Dawnwatch","biome": "Highlands","kind": "planet","profile": "temperate"},"preferredArtwork": "fortress-highlands-green-01","change": "new"},
    {"missionId": "corporate-exploitation/command","system": "core","site": {"id": "margate","name": "Margate IX","biome": "Alien","kind": "planet","profile": "crystalline"},"preferredArtwork": "fortress-crystal-lavender-01","change": "reprofile"},
    {"missionId": "civil-war/command","system": "core","site": {"id": "divide","name": "Divide IX","biome": "Ruined city","kind": "planet","profile": "industrial"},"preferredArtwork": "fortress-urban-terminal-rain-02","change": "reprofile"},
    {"missionId": "pirate-stronghold/command","system": "approach","site": {"id": "ashport","name": "Ashport","biome": "Ruined city","kind": "planet","profile": "amber-cargo"},"preferredArtwork": "fortress-urban-amber-citadel-01","change": "new"},
    {"missionId": "energy-crisis/command","system": "approach","site": {"id": "ember","name": "Ember II","biome": "Volcanic","kind": "planet","profile": "igneous"},"preferredArtwork": "fortress-volcanic-obsidian-01","change": "reuse"},
    {"missionId": "lost-colony/command","system": "core","site": {"id": "silence","name": "Silence IX","biome": "Frozen","kind": "planet","profile": "glacial"},"preferredArtwork": "fortress-frozen-ice-wall-01","change": "reprofile"},
    {"missionId": "strategic-territory/command","system": "core","site": {"id": "gatewatch","name": "Gatewatch","biome": "Lunar frontier","kind": "moon","profile": "metalRegolith","parent": "gate"},"preferredArtwork": "fortress-lunar-regolith-01","change": "new"},
    {"missionId": "military-expansion/command","system": "core","site": {"id": "verge","name": "Verge IX","biome": "Alien","kind": "planet","profile": "teal-minerals"},"preferredArtwork": "fortress-crystal-teal-rift-02","change": "reprofile"},
    {"missionId": "silent-frontier/ternvault","system": "dorsa","site": {"id": "ternvault","name": "Ternvault","biome": "Frozen","kind": "planet","profile": "glacial"},"preferredArtwork": "fortress-frozen-aurora-basin-02","change": "reprofile"},
    {"missionId": "hollow-crown/throneglass","system": "velatrix","site": {"id": "throneglass","name": "Throneglass","biome": "Lunar frontier","kind": "moon","profile": "airless","parent": "solcar"},"preferredArtwork": "fortress-lunar-solcar-horizon-02","change": "reprofile"},
    {"missionId": "elysian-expanse/charter-rock","system": "thalion","site": {"id": "charter-rock","name": "Charter Rock","biome": "Highlands","kind": "planet","profile": "crimson-terraces"},"preferredArtwork": "fortress-highlands-crimson-01","change": "reprofile"},
    {"missionId": "shattered-veil/armistice-vault","system": "maelor","site": {"id": "armistice-vault","name": "Armistice Vault","biome": "Highlands","kind": "planet","profile": "temperate"},"preferredArtwork": "fortress-highlands-valley-dawn-02","change": "reprofile"},
    {"missionId": "blackstar-dominion/blackspire","system": "morvane","site": {"id": "blackspire","name": "Blackspire","biome": "Desert","kind": "planet","profile": "ochre"},"preferredArtwork": "fortress-ochre-night-rampart-02","change": "retain"},
    {"missionId": "pale-meridian/winterlock","system": "skellion","site": {"id": "winterlock","name": "Winterlock","biome": "Frozen","kind": "planet","profile": "golden-relay"},"preferredArtwork": "fortress-arctic-golden-01","change": "reprofile"},
    {"missionId": "ashen-covenant/ashgate","system": "theraxa","site": {"id": "ashgate","name": "Ashgate","biome": "Volcanic","kind": "planet","profile": "amber-geothermal"},"preferredArtwork": "fortress-volcanic-amber-01","change": "reprofile"},
    {"missionId": "iron-citadel/citadel-prime","system": "tantalor","site": {"id": "citadel-prime","name": "Citadel Prime","biome": "Desert","kind": "planet","profile": "ochre"},"preferredArtwork": "fortress-ochre-dune-04","change": "retain"},
  ],
  removeOperationAssignments: [
    {"sector": "elysian-expanse","stage": "pollen-reach","expectedAnchor": "charter-rock"},
    {"sector": "shattered-veil","stage": "penumbral-reach","expectedAnchor": "armistice-vault"},
  ],
  pinStandardSiteProfiles: [
    {"missionId": "energy-crisis/entry","siteId": "ember","profile": "igneous"},
    {"missionId": "hollow-crown/solcar","siteId": "solcar","profile": "igneous"},
  ],
  newCatalog: [
    {"id": "fortress-urban-terminal-rain-02","biome": "Ruined city","profile": "industrial","satellites": 0,"materials": "urban/gray-rail-terminal-01","title": "Rainbound Terminal","sky": "rain-damp gray cloud breaks"},
    {"id": "fortress-frozen-aurora-basin-02","biome": "Frozen","profile": "glacial","satellites": 0,"materials": "arctic/research-colony-01","title": "Aurora Basin","sky": "turquoise aurora at night"},
    {"id": "fortress-highlands-valley-dawn-02","biome": "Highlands","profile": "temperate","satellites": 0,"materials": "highlands/agricultural-valley-01","title": "Dawn Valley","sky": "golden sunrise"},
    {"id": "fortress-crystal-teal-rift-02","biome": "Alien","profile": "teal-minerals","satellites": 0,"materials": "crystal/teal-emerald-extraction-02","title": "Teal Mineral Rift","sky": "turquoise mineral haze"},
    {"id": "fortress-lunar-solcar-horizon-02","biome": "Lunar frontier","profile": "airless","satellites": 0,"materials": "lunar/gray-observatory-01","title": "Volcanic Parent Horizon","sky": "black, visible volcanic parent planet","parentBiome": "Volcanic","parentProfile": "igneous","arcade": false},
  ],
};
