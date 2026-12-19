'use strict';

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

// Surface positions in the approved portrait, independent of the selected
// viewport crop. Additional artwork can supply its own approved landmarks.
const strategicOrbitalLandmarks={
  'highlands-earthlike':[
    [.23,.41],[.30,.36],[.36,.39],[.38,.47],[.41,.53],[.44,.43],[.47,.49],
    [.50,.44],[.54,.46],[.57,.51],[.58,.57],[.62,.46],[.66,.44],[.70,.39],
    [.73,.37],[.75,.44],[.77,.48],[.54,.61],[.47,.59],[.43,.61],[.45,.64],
    [.61,.68],[.65,.69],[.67,.72],[.69,.74],[.73,.70]
  ]
};

const strategicArtFiles = {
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
