'use strict';

const fortressFloor = 414;
const fortressDeck = 399;
const fortressMechScale = .70;
const fortressEffect = {style: 'energy', color: '#84eaff', tone: 24};
const commandVulnerableEvent = 'COMMAND CENTER VULNERABLE';
const armorBlockedMessage = 'Command center. Neutralize the supporting defenses to deal damage.';

// Collision bands are fractions of the intact sprite, with transparent margins and antennae excluded.
const turretShape = [[.20,.14,.66,.40],[.40,.40,.60,.57],[.12,.57,.82,.89]];
const missionDefinitions = {
  skirmish: {objective: 'Defeat the opposing units'},
  fortress: {
    title: 'Khepri IX · Fortress Assault',
    biome: 'Desert',
    objective: 'Destroy the command center',
    layout: {player: 175, platformStart: 404, platformEnd: 1064, floor: fortressFloor},
    healthMultipliers: {development: 1, standard: 2},
    shieldMultiplier: .72,
    commandUnlockPercent: fortressCommandUnlockPercent,
    powerMultiplier: .64,
    radarErrorMultiplier: 1.65,
    structures: [
      {id:'radar', name:'Radar tower', x:457, width:68, source:[114,124], seat:[.49,.96], wreckWidth:76, wreckSource:[280,187], hp:55,
        shape:[[.25,.16,.70,.29],[.40,.29,.90,.43],[.24,.44,.72,.70],[.18,.70,.75,.90]]},
      {id:'turretA', name:'Defense turret A', art:'defense-turret', x:541, width:97, source:[145,83], seat:[.54,.92], wreckWidth:91, wreckSource:[280,108], mount:9, hp:65,
        shape:turretShape, attack:{damage:16, radius:43, standby:171, joint:[77,17], pivot:[77,17], tip:[144,5.5], cut:[[76,10],[96,6],[145,0],[145,12],[89,23],[76,24]]}},
      {id:'shield', name:'Shield generator', art:'shield-generator', x:625, width:113, source:[220,103], seat:[.51,.94], wreckWidth:108, wreckSource:[280,100], hp:65,
        shape:[[.36,.25,.65,.42],[.20,.42,.79,.58],[.14,.58,.86,.90]]},
      {id:'command', name:'Command center', art:'command-center', x:734, width:166, source:[285,147], seat:[.50,.88], wreckWidth:159, wreckSource:[280,101], mount:12, hp:120,
        shape:[[.37,.18,.65,.39],[.27,.39,.73,.54],[.18,.54,.81,.66],[.12,.66,.87,.91]]},
      {id:'power', name:'Power generator', art:'power-generator', x:835, width:109, source:[280,173], seat:[.50,.95], wreckWidth:107, wreckSource:[280,119], hp:65,
        shape:[[.35,.08,.58,.29],[.20,.29,.82,.52],[.16,.52,.84,.70],[.08,.70,.91,.89]]},
      {id:'turretB', name:'Defense turret B', art:'defense-turret-b', x:915, width:95, source:[148,82], seat:[.55,.92], wreckWidth:89, wreckSource:[280,106], mount:9, hp:65,
        shape:turretShape, attack:{damage:16, radius:43, standby:164, joint:[79,17], pivot:[79,17], tip:[147,5], cut:[[78,9],[100,6],[148,0],[148,12],[90,24],[78,24]]}},
      {id:'artillery', name:'Heavy artillery', art:'heavy-artillery', x:1002, width:131, source:[212,129], seat:[.55,.95], wreckWidth:126, wreckSource:[280,136], mount:9, hp:80,
        shape:[[.25,.20,.59,.32],[.20,.32,.53,.65],[.12,.65,.75,.90]],
        attack:{damage:25, radius:56, standby:169, joint:[105,32], pivot:[105,32], tip:[211,8], cut:[[104,24],[123,19],[212,0],[212,17],[143,35],[104,44]]}}
    ]
  }
};
let missionState = null;
let modularFortressDefinition = null;
const modularFortressArt = new Map();
const fortressLocalShieldImpacts = new WeakMap();

function loadFortressInstallationArt(plan) {
  const donors=battlefieldStructureRegistry.command_center.defenses ?
    Object.values(fortressCommandWeapons).map(weapon=>weapon.donor) : [];
  return loadBattlefieldStructureArt([...new Set([...plan.types,...donors])]);
}

function loadBattlefieldStructureArt(types) {
  for (const type of modularFortressArt.keys()) {
    if (!types.includes(type)) modularFortressArt.delete(type);
  }
  return types.flatMap(type => {
    if (!modularFortressArt.has(type)) {
      const rig=fortressDoorRigs[type];
      const sources=['operational','damaged','destroyed',
        ...[...(rig?[rig.base,...rig.doors.map(door=>door.part)]:[]),...(fortressMovingParts[type]??[]),...fortressBarrelParts(type)]
          .map(part=>'parts/'+part)];
      modularFortressArt.set(type,Object.fromEntries(sources.map(source =>
        [source.split('/').at(-1),loadImage('./assets/'+(battlefieldStructureRegistry[type].artRoot??'fortress')+'/'+type+'/'+source+'.png')])));
    }
    const layers=modularFortressArt.get(type);
    if(typeof restartFailedImage==='function')for(const key of Object.keys(layers))layers[key]=restartFailedImage(layers[key]);
    return Object.values(layers).map(asset=>asset.ready);
  });
}

function fortressPartOperational(part) {
  return missionState.plan ? fortressHP('command')>0&&fortressModuleOperational(missionState.plan,fortressStructures(),missionState.health,part) :
    fortressHP(part.id) > 0;
}

function fortressPartShielded(part) {
  return missionState.plan ? part.rule.role!=='shield'&&fortressHP(part.id)>0&&fortressShielded() :
    fortressShielded();
}

function fortressPartArtState(part) {
  return fortressModuleHealthState(part,fortressHP(part.id),fortressMaxHealth(part));
}

function modularFortressLayout(plan, biome) {
  return {...missionDefinitions.fortress,biome,structures:fortressPlanParts(plan)};
}
let missionWarning = false;
const missionEvents = new Set();
const fortressArt = new Map();

const fortressSceneryAssets = ['foundation','foundation-light','foundation-moderate','foundation-heavy',
  'foundation-impact','khepri-assault-background'];

function loadMissionArt(modular = false) {
  const names = new Set(modular ? ['foundation-impact','khepri-assault-background'] : fortressSceneryAssets);
  const modules = modular ? Object.keys(fortressFoundationPack.modules).map(id => {
    const asset = loadImage('./'+fortressFoundationPack.assetDirectory+id+
      fortressFoundationPack.preferredExtension+'?v='+environmentAssetVersion);
    fortressArt.set(id,asset.image);
    return asset.ready;
  }) : [];
  if (!modular) {
    for (const structure of missionDefinitions.fortress.structures) {
      const stem = structure.art || structure.id;
      names.add(stem + '-intact');
      names.add(stem + '-destroyed');
    }
  }
  const artillery = missionDefinitions.fortress.structures.filter(part => part.attack);
  return modules.concat([...names].map(name => {
    const asset = loadImage('./assets/images/fortress/' + name + (name === 'khepri-assault-background' ? '.webp' : '.png') + '?v=' + environmentAssetVersion);
    fortressArt.set(name, asset.image);
    const part = artillery.find(entry => entry.art + '-intact' === name);
    return part ? asset.ready.then(() => prepareFortressWeaponArt(part, asset.image)) : asset.ready;
  }));
}

function missionDefinition() {
  return modularFortressDefinition ?? missionDefinitions[missionState?.type || 'skirmish'];
}

let placedFortressParts = [];

function fortressStructures() {
  return missionState ? placedFortressParts : [];
}

// Each construction slot is packed by the footprint of its assigned component.
function placeFortressParts(definition, order) {
  if (!order) return definition.structures;
  const parts = order.map(id => definition.structures.find(part => part.id === id));
  const gap = 5;
  const {platformStart, platformEnd} = definition.layout;
  const footprint = part => Math.max(part.width * part.seat[0], part.wreckWidth / 2) +
    Math.max(part.width * (1 - part.seat[0]), part.wreckWidth / 2);
  const scale = (platformEnd - platformStart - gap * (parts.length + 1)) /
    parts.reduce((total, part) => total + footprint(part), 0);
  let left = platformStart + gap;
  return parts.map(part => {
    const x = left + scale * Math.max(part.width * part.seat[0], part.wreckWidth / 2);
    left += scale * footprint(part) + gap;
    return {...part, x, width:part.width * scale, wreckWidth:part.wreckWidth * scale};
  });
}

const fortressFoundationScale = .25;
// Remove the transparent gutters at the seams-facing edges of the supplied caps.
const fortressFoundationCapTrim = {'left-end':8,'right-end':9};

function modularFoundationSpan(parts) {
  const footprints = parts.flatMap(part => ['operational','damaged','destroyed'].flatMap(state => {
    const frame = fortressModuleFrame(part,state,fortressDeck);
    const bands = battlefieldStructureArt[part.type][state][3];
    if (!bands?.length) return [frame.x,frame.x + frame.width];
    // Use armour at the mounting plane. Elevated barrels, radar and antennas
    // contribute to projectile contact but do not require deck underneath them.
    const base = Math.max(...bands.map(([, , ,bottom]) => bottom));
    const supports = bands.filter(([, , ,bottom]) => bottom >= base - 1);
    return supports.flatMap(([left, ,right]) => [left,right].map(x => frame.x + frame.width * x / 24));
  }));
  const left = Math.min(...footprints);
  const right = Math.max(...footprints);
  const overhang = (right-left)*fortressFoundationPack.recommendedDeckMarginFraction;
  return {start:Math.floor(left-overhang),end:Math.ceil(right+overhang),left,right};
}

function placeModularFoundation(parts, player) {
  const pack = fortressFoundationPack;
  const left = pack.modules['left-end'], right = pack.modules['right-end'];
  const center = pack.modules['center-standard'];
  const {start,end} = modularFoundationSpan(parts);
  const leftSlope = left.deckInsetOuterPx*fortressFoundationScale;
  const rightSlope = right.deckInsetOuterPx*fortressFoundationScale;
  const leftWidth = (left.width-fortressFoundationCapTrim['left-end'])*fortressFoundationScale;
  const rightWidth = (right.width-fortressFoundationCapTrim['right-end'])*fortressFoundationScale;
  const nativeCenterWidth = center.width*fortressFoundationScale;
  const capDeck = leftWidth + rightWidth - leftSlope - rightSlope;
  const deckWidth = Math.max(end-start,capDeck + nativeCenterWidth*.75);
  const artStart = start - (deckWidth-(end-start))/2 - leftSlope;
  const artEnd = artStart + leftSlope + deckWidth + rightSlope;
  const leftLimit = player + 96;
  const rightLimit = W - 2;
  if (artEnd-artStart > rightLimit-leftLimit) throw new RangeError('Fortress footprint exceeds its combat area');
  const offset = clamp(0,leftLimit-artStart,rightLimit-artEnd);

  for (const part of parts) part.x += offset;
  const centerSpan = deckWidth-capDeck;
  const count = Math.max(1,Math.ceil(centerSpan/(nativeCenterWidth*1.08)));
  const tileWidth = centerSpan/count;
  const centerTile = Math.floor(count/2);
  const top = fortressDeck - pack.deckContactY*fortressFoundationScale;
  const bottom = top + pack.groundContactY*fortressFoundationScale;
  const firstCenter = artStart+offset+leftWidth;
  const startX = artStart+offset, endX = artEnd+offset;
  const deckStart = startX+leftSlope, deckEnd = endX-rightSlope;
  return {
    start:deckStart,end:deckEnd,artStart:startX,artEnd:endX,top,bottom,centerTile,
    collision:[[deckStart,fortressDeck],[deckEnd,fortressDeck],[endX,bottom],[startX,bottom]],
    tiles:[
      {id:'left-end',x:artStart+offset,width:leftWidth},
      ...Array.from({length:count},(_,index) => ({
        id:Math.abs(index-centerTile)%2===0?'center-reinforced':'center-standard',
        x:firstCenter+tileWidth*index,width:tileWidth
      })),
      {id:'right-end',x:artEnd+offset-rightWidth,width:rightWidth}
    ]
  };
}

function generateFortressOrder(parts) {
  const guns = parts.filter(part => part.attack);
  const first = guns[Math.floor(Math.random() * guns.length)];
  const rest = parts.filter(part => part !== first).map(part => part.id);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i],rest[j]] = [rest[j],rest[i]];
  }
  return [first.id,...rest];
}

function fortressHP(id) {
  return missionState.health[id];
}

function fortressMaxHealth(structure, definition = missionDefinition()) {
  return missionState?.plan ? fortressModuleMaxHealth(structure,missionState.plan,battleProfile,missionState.fortification) :
    Math.round(structure.hp*definition.healthMultipliers[battleProfile]*(missionState?.fortification??1));
}

function fortressShielded() {
  return missionState.plan ? fortressModuleShieldSupply(missionState.plan,fortressStructures(),missionState.health) :
    fortressHP('shield') > 0;
}

function supportingFortressDamage() {
  let maximum = 0;
  let remaining = 0;
  for (const part of fortressStructures()) {
    if (part.id === 'command') continue;
    maximum += fortressMaxHealth(part);
    remaining += fortressHP(part.id);
  }
  return 100 * (maximum - remaining) / maximum;
}

function commandThresholdReached() {
  return supportingFortressDamage() >= missionDefinition().commandUnlockPercent;
}

let protectedHitPending = false;

function settleFortressAttack() {
  if (!missionState.commandUnlocked && commandThresholdReached()) {
    missionState.commandUnlocked = true;
    missionEvents.add(commandVulnerableEvent);
    if(typeof combatComputer!=='undefined'){
      combatComputer.discard('tactical:fortress-protected');
      combatComputer.tactical('fortress-vulnerable','Enemy command center vulnerable.',4);
    }
  } else if (!missionState.commandUnlocked && protectedHitPending && !missionState.armorNoticeSeen) {
    missionState.armorNoticeSeen = true;
    if(typeof combatComputer!=='undefined')combatComputer.tactical('fortress-protected',
      'Command center protected. Neutralize enemy defenses first.',3);
    queueTacticalInfo('TARGET PROTECTED', armorBlockedMessage, '#ffb477', '◇');
  }
  protectedHitPending = false;
}

function showArmorBlock(part, x, y) {
  if (!missionState.armorNoticeSeen) protectedHitPending = true;
  const frame = fortressFrame(part);
  effects.push({x:clamp(x, frame.x + 6, frame.x + frame.width - 6),
    y:clamp(y, frame.y + 6, frame.y + frame.height - 6),
    w:3, profile:fortressEffect, r:31, age:0, life:24});
  playWeaponSound(fortressEffect, 'fortress-block',x);
}

// Resolve once per deployment, including resume. The displayed mission threat
// includes the installation layout and can differ from the generator tier.
const campaignSiegeProfiles=Object.freeze({
  MODERATE:{steps:3,margin:20,damage:2.4},
  HIGH:{steps:4,margin:18,damage:2.6},
  SEVERE:{steps:3,margin:24,damage:1.25}
});
let siegeProfile=null;

function resetMission(type = 'skirmish', saved = null, randomize = false, fortification = saved?.fortification??1,
  plan = saved?.plan, world = saved?.world, background = saved?.background) {
  siegeProfile=null;
  if(plan && mode==='campaign' && typeof campaignRemainingThreat==='function' && campaign?.sector){
    const mission=activeSectorMission();
    if(mission?.fortress)siegeProfile=campaignSiegeProfiles[campaignRemainingThreat(campaign.sector,[mission])?.label]??null;
  }
  protectedHitPending = false;
  missionEvents.clear();
  missionWarning = false;
  resetFortressVisuals();
  fortressAiming = null;
  fortressInstallationsPending=false;
  fortressWeaponPoses.clear();
  fortressAimLimits.clear();
  modularFortressDefinition = plan ? modularFortressLayout(plan,world) : null;
  const definition = modularFortressDefinition ?? missionDefinitions[type];
  const layoutOrder = saved?.layoutOrder ?? (plan ? definition.structures.map(part => part.id) :
    randomize && definition.structures ? generateFortressOrder(definition.structures) : null);
  placedFortressParts = definition.structures ? placeFortressParts(definition,layoutOrder) : [];
  modularFortressFoundation = plan ? placeModularFoundation(placedFortressParts,definition.layout.player) : null;
  missionState = definition.structures ? {
    layoutOrder, nextGunId: saved?.nextGunId ?? placedFortressParts.filter(part=>part.attack)[saved?.nextGun ?? 0]?.id,
    type,...(fortification!==1?{fortification}:{}),
    ...(plan?{plan,world,...(background?{background}:{}),modules:saved?.modules??createFortressModuleState(plan)}:{}),
    restingGunAngles:Object.fromEntries(placedFortressParts.filter(part=>part.attack).map(part=>
      [part.id,saved?.restingGunAngles?.[part.id]??(saved?part.attack.standby:180)])),
    commandUnlocked: saved?.commandUnlocked ?? false,
    armorNoticeSeen: false,
    marks: [],
    health: Object.fromEntries(definition.structures.map(part => [part.id,
      (plan ? fortressModuleMaxHealth(part,plan,battleProfile,fortification) :
        Math.round(part.hp*definition.healthMultipliers[battleProfile]*fortification))]))
  } : null;
  if(plan&&['campaign','arcade'].includes(mode)&&placedFortressParts.some(part=>part.rule.defenses)){
    const modules={...missionState.modules};
    modules.commandDefense??=createCommandDefense(plan,modules.lastStand);
    delete modules.lastStand;
    missionState.modules=modules;
  }
  fortressCollisionBodies = plan ? [] : placedFortressParts.map(part => makeFortressCollisionBody(part));
  if (layoutOrder) fortressDome(foundationBounds());
}

// This seat participates in turn scheduling only. Structures own all enemy health and geometry.
function fortressTurnSlot() {
  return {x:fortressStructures().at(-1).x, t:0, hp:1, max:1, credits:0,
    ammo:[999,0,0,0], ai:true, angle:180, facing:-1, power:65};
}

function fortressTerrain() {
  const {player, platformStart, platformEnd, floor} = missionDefinition().layout;
  const start = modularFortressFoundation?.artStart ?? platformStart;
  const end = modularFortressFoundation?.artEnd ?? platformEnd;
  return Array.from({length: W}, (_, x) => {
    const blend = clamp(Math.max(start - x, x - end) / 88, 0, 1);
    const contour = 430 + 8 * Math.sin(x / 49) + 12 * Math.sin(x / 108);
    return Math.abs(x - player) <= 24 ? 433 : floor + (contour - floor) * blend;
  });
}

function fortressBriefing() {
  const definition = missionDefinitions.fortress;
  inMatch = false;
  cancelAI();
  token++;
  $('menu').hidden = true;
  $('match').hidden = true;
  $('story').hidden = false;
  $('storyA').focus();
  $('chapter').textContent = 'SINGLE PLAYER / FORTRESS ASSAULT';
  $('storyTitle').textContent = definition.title;
  $('storyText').textContent = definition.objective + '. Radar guides the defenses. Take out the shield generator to remove damage protection. Separately, cutting power weakens both turrets and the heavy cannon. Destroy weapons to stop their fire. The command center stays protected until you remove ' + definition.commandUnlockPercent + '% of the six supporting structures’ combined health. The salvo that reaches the threshold exposes it for the next attack. Your Rail Mortar has unlimited ammunition.';
  scene(definition.biome, 1);
  $('scene').getContext('2d').drawImage(fortressArt.get('khepri-assault-background'), 0, 0, 1100, 360);
  $('storyA').textContent = 'DEPLOY';
  $('storyA').onclick = () => {
    if ($('story').hidden) return;
    $('story').hidden = true;
    deploy(false,'fortress');
  };
  $('storyB').hidden = true;
  $('storyB').onclick = null;
}

function fortressFrame(part, wreck = null, state) {
  if (part.type) return fortressModuleFrame(part,state??(wreck?'destroyed':fortressPartArtState(part)),fortressDeck);
  const [sourceWidth,sourceHeight] = wreck ? [wreck.naturalWidth,wreck.naturalHeight] : part.source;
  const width = wreck ? part.wreckWidth : part.width;
  const height = width * sourceHeight / sourceWidth;
  const [anchor,base] = wreck ? (part.wreckSeat || [.5,.98]) : part.seat;
  return {x:part.x - width * anchor, y:fortressDeck - (part.mount || 0) - height * base, width, height};
}

function fortressDamageCenter(part) {
  const frame = fortressFrame(part);
  return {x:part.x, y:frame.y + frame.height * .62};
}

let fortressCollisionBodies = [];
let modularFortressFoundation = null;

function makeFortressCollisionBody(part,state,frame=fortressFrame(part,null,state)) {
  const [,, , bands] = part.type ? battlefieldStructureArt[part.type][state] : [];
  const shape = bands ? bands.map(([l,t,r,b]) => [l/24,t/16,r/24,b/16]) : part.shape;
  // The broad phase uses the full registered sprite. Collision polygons use solid armor bands.
  const x = frame.x + frame.width / 2;
  const bottom = frame.y + frame.height;
  return {
    structure:part, x, y:bottom, facing:!part.type && part.attack ? -1 : 1, width:frame.width, height:frame.height,
    pieces:shape.map(([l,t,r,b]) => {
      const left = (l - .5) * frame.width, right = (r - .5) * frame.width;
      const top = (t - 1) * frame.height, end = (b - 1) * frame.height;
      return [[left,top],[right,top],[right,end],[left,end]];
    })
  };
}

const modularFortressCollisionCache = new WeakMap();

function registeredTurretCollision(part,state,frame,angle,mounts,recoils=[]) {
  const rig=registeredTurretPose(part,state,frame,angle);
  if(!rig)return null;
  const {housing,members,scale}=rig;
  const origin={x:part.x,y:rig.floor};
  const pieces=[];
  function append(dimensions,bands,point,clipTop=0,clipBottom=dimensions[1],clipLeft=0){
    const [width,height]=dimensions;
    for(const [l,t,r,b] of bands){
      const left=Math.max(clipLeft,width*l/24),right=width*r/24;
      const top=Math.max(clipTop,height*t/16),bottom=Math.min(clipBottom,height*b/16);
      if(left>=right||top>=bottom)continue;
      pieces.push([[left,top],[right,top],[right,bottom],[left,bottom]].map(([x,y])=>{
        const [wx,wy]=point(x,y);
        return [wx-origin.x,wy-origin.y];
      }));
    }
  }
  append(housing.size,housing.bands,(x,y)=>[housing.x+x*scale,housing.y+y*scale]);
  for(const [index,member] of members.entries()){
    if(!(mounts&(1<<index)))continue;
    if(rig.paired&&mounts===3&&index>0)continue;
    const single=rig.paired&&mounts!==3;
    const recoil=recoils[index]??0,radians=angle*Math.PI/180;
    const point=(x,y)=>{
      const [wx,wy]=registeredTurretPoint(member,x,y);
      return [wx-Math.cos(radians)*recoil,wy+Math.sin(radians)*recoil];
    };
    append(member.size,member.bands,point,
      single&&index===1?rig.split:0,single&&index===0?rig.split:member.size[1]);
    if(single)append(member.size,member.bands,point,index===0?rig.split:0,
      index===0?member.size[1]:rig.split,member.size[0]*.83);
  }
  const xs=pieces.flatMap(piece=>piece.map(([x])=>x+origin.x));
  const ys=pieces.flatMap(piece=>piece.map(([,y])=>y+origin.y));
  return {structure:part,...origin,pieces,facing:1,width:frame.width,height:frame.height,
    bounds:{minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)}};
}

function modularArtCollision(part,state,angle,mounts,recoils) {
  const frame=fortressFrame(part,null,state);
  return registeredTurretCollision(part,state,frame,angle,mounts,recoils)||
    makeFortressCollisionBody(part,state,frame);
}

function structureBodies() {
  if (missionState?.plan) return fortressStructures().filter(part => fortressHP(part.id) > 0).map(part => {
    const state = fortressPartArtState(part);
    let frames = modularFortressCollisionCache.get(part);
    if (!frames) {
      frames = {};
      modularFortressCollisionCache.set(part,frames);
    }
    const pose=part.rule.rig?fortressWeaponPose(part):null;
    const mounts=missionState.modules.nodes[part.id].mounts;
    const recoils=pose?.members&&fortressTurretRegistration[part.type]?
      part.rule.muzzles.map((_,member)=>modularMountRecoil(part,pose,mechVisualTime(),!windMotionReduced(),member)):[];
    const key=state+':'+(pose?.angle??'fixed')+':'+mounts+':'+recoils;
    if (frames.key!==key) {
      frames.key=key;
      frames.body=modularArtCollision(part,state,pose?.angle,mounts,recoils);
    }
    return frames.body;
  });
  return fortressCollisionBodies.filter(body => fortressHP(body.structure.id) > 0);
}

function recordFortressDestruction(ids, shieldLost) {
  if (!ids.length) return;
  if (missionState.plan) {
    for (const part of fortressStructures().filter(part => ids.includes(part.id))) {
      const message = part.name+(part.id==='command'?'. Fortress objective complete.':' destroyed.');
      missionEvents.add(message);
      if (part.rule.role === 'orbital') missionState.modules.orbital = null;
      if (typeof combatComputer!=='undefined') {
        const line={
          shield:'Enemy shields offline.',radar:'Enemy targeting accuracy reduced.',power:'Enemy firepower reduced.',
          orbital:modularFortressWarnings.uplink,hangar:modularFortressWarnings.hangar
        }[part.rule.role];
        if (line) combatComputer.tactical('fortress-'+part.id,line,4);
      }
    }
    return;
  }
  const lines = {
    radar:'Radar tower. Enemy targeting accuracy reduced.',
    power:'Power generator. Enemy weapon damage reduced by 36%.',
    shield:'Shield generator. '+(shieldLost?'Fortress damage protection disabled.':'Protection was already disabled.'),
    turretA:'Defense turret A. Can no longer fire.',
    turretB:'Defense turret B. Can no longer fire.',
    artillery:'Heavy artillery. Can no longer fire.',
    command:'Command center. Fortress objective complete.'
  };
  for (const id of ids) missionEvents.add(lines[id]);
  if(typeof combatComputer==='undefined')return;
  const calls={shield:'Enemy shields offline.',power:'Enemy firepower reduced.',radar:'Enemy targeting accuracy reduced.'};
  for(const id of ['shield','power','radar']){
    if(ids.includes(id))combatComputer.tactical('fortress-'+id,calls[id],id==='shield'?4:3);
  }
  const guns=fortressStructures().filter(part=>part.attack);
  const destroyed=guns.filter(part=>ids.includes(part.id));
  if(!destroyed.length)return;
  if(guns.some(part=>fortressHP(part.id)>0)){
    for(const part of destroyed)combatComputer.tactical('fortress-gun-'+part.id,'Enemy firepower weakened.');
  }else{
    combatComputer.discard('tactical:fortress-gun-');
    combatComputer.tactical('fortress-weapons-offline','Enemy weapons offline.',4);
  }
}

function fortressAdjustedDamage(part, amount, shielded) {
  const armour = part.rule?.armour??1;
  const barrier = missionState.modules?.nodes[part.id]?.barrier??0;
  return Math.min(fortressHP(part.id), Math.max(0,Math.round(amount * armour *
    (shielded ? missionDefinition().shieldMultiplier : 1))-barrier));
}

function fortressPartProtected(part) {
  return part.id === 'command' && !missionState.commandUnlocked;
}

function damageFortress(attacker, x, y, amountFor, disruption = false, secondary = false) {
  if (!missionState) return 0;
  const wasShielded = fortressShielded();
  const shielding = new Set(fortressStructures().filter(fortressPartShielded));
  let shieldContact = false;
  const defense = units[1];
  let total = 0;
  const destroyedIds = [];
  for (const part of fortressStructures()) {
    const hp = fortressHP(part.id);
    if (hp <= 0) continue;
    const {amount, direct} = amountFor(part);
    const shielded = shielding.has(part);
    const node = missionState.modules?.nodes[part.id];
    const barrier = node?.barrier??0;
    if (disruption && barrier && direct) node.barrier = 0;
    const hit = fortressAdjustedDamage(part, amount, shielded);
    if (barrier && amount > 0) {
      node.barrier = Math.max(0,node.barrier-Math.round(amount*(shielded?missionDefinition().shieldMultiplier:1)));
      node.barrierReady = missionState.modules.tick+5;
      if (direct) {
        const frame=fortressFrame(part);
        fortressLocalShieldImpacts.set(part,{tick:mechVisualTime(),
          x:clamp(x,frame.x,frame.x+frame.width),y:clamp(y,frame.y,fortressDeck)});
      }
    }
    if (hit <= 0) continue;
    if (fortressPartProtected(part)) {
      if (missionState.plan) shieldContact ||= shielded;
      showArmorBlock(part, x, y);
      continue;
    }
    shieldContact ||= shielded;
    missionState.health[part.id] -= hit;
    if (node?.mounts > 1 && part.rule.muzzles?.length > 1 &&
        missionState.health[part.id] <= fortressMaxHealth(part)*.56 && direct) {
      const frame = fortressFrame(part);
      const closest = Math.abs(y-frame.y-frame.height*part.rule.muzzles[0][1]) <=
        Math.abs(y-frame.y-frame.height*part.rule.muzzles[1][1]) ? 0 : 1;
      node.mounts &= ~(1 << closest);
    }
    total += hit;
    const destroyed = hp === hit;
    if (attacker !== defense) {
      attacker.credits += hit;
      // A salvo earns the existing hit charge once. Each actual destruction earns the usual bonus.
      chargeOrbital(attacker, {hp: hp - hit}, direct, hit);
    }
    const frame = fortressFrame(part);
    const center = frame.y + frame.height * .50;
    showDamageLabel(part.id,{x: part.x, y: center, hit, life: 80, color: shielded ? '#86eaff' : '#ffc080'});
    if (shielded || destroyed) {
      effects.push({x: clamp(x, frame.x + frame.width * .18, frame.x + frame.width * .82),
        y: clamp(y, frame.y + 5, frame.y + frame.height * .78), w:destroyed ? 1 : 3,
        profile:destroyed ? weaponProfiles['Rail Mortar'] : fortressEffect,
        r:destroyed ? 36 : 25, age:0, life:destroyed ? 32 : 23});
    }
    if (destroyed) {
      destroyedIds.push(part.id);
      recordFortressBurst(part);
      if(part.id!=='command'&&typeof emitSound==='function')
        emitSound(part.rule?.role==='ammo'?'fortress.ammunition_cook_off':'fortress.building_collapse',part.x,{cooldown:150});
      markFoundation(part.x, fortressDeck + 16, 40);
    }
  }
  if (shieldContact) recordShieldRipple(x, y);
  const shieldLost = wasShielded && !fortressShielded();
  if (shieldLost) {
    fortressShieldCollapse = mechVisualTime();
    if(typeof emitSound==='function')emitSound('fortress.shield_collapse',x);
  }
  recordFortressDestruction(destroyedIds,shieldLost);
  if(destroyedIds.includes('command')&&typeof cancelFortressAircraftAttacks==='function')
    cancelFortressAircraftAttacks();
  if (missionState.plan && !secondary) {
    for (const part of fortressStructures().filter(part => destroyedIds.includes(part.id) && ['fuel','ammo'].includes(part.rule.role))) {
      const center = fortressDamageCenter(part);
      effects.push({...center,w:1,profile:weaponProfiles['Rail Mortar'],r:54,age:0,life:38});
      total += damageFortress(attacker,center.x,center.y,target => ({
        amount:24*Math.max(0,1-Math.abs(target.x-center.x)/76),direct:false
      }),false,true);
    }
  }
  if (total > 0) updateMissionStatus();
  return total;
}

function fortressBallisticDamage(attacker, shot, directHit, damage, radius, splash) {
  markFoundation(directHit?.x ?? shot.x, directHit ? fortressDeck + 9 : shot.y, radius * .67);
  return damageFortress(attacker, shot.x, shot.y, part => {
    const direct = part.id === directHit?.id;
    const {x,y} = fortressDamageCenter(part);
    const distance = Math.hypot(x - shot.x, y - shot.y);
    const penetration = part.rule?.armour && direct && (shot.mechanic==='penetrator'||shot.mechanic==='burrow') ?
      1/part.rule.armour : 1;
    const amount = direct ? damage*penetration : damage * splash * Math.max(0, 1 - distance / splashReach(radius));
    return {amount, direct};
  },!shot.defenseId && gun(attacker,shot.slot)?.[0]==='EMP Charge');
}

function fortressOrbitalAmounts(x) {
  return structureBodies().flatMap(body=>{
    if(!orbitalBodyIntersects(body,x))return [];
    const part=body.structure;
    const base=Math.min(battleProfile==='standard'?118:53,fortressMaxHealth(part)*.44);
    return [{part,amount:Math.max(1,base*orbitalFalloff(Math.abs(part.x-x)))}];
  });
}

function fortressOrbitalDamage(attacker,x) {
  if(!missionState)return 0;
  markFoundation(x,fortressDeck+18,61);
  const amounts=new Map(fortressOrbitalAmounts(x).map(({part,amount})=>[part.id,amount]));
  return damageFortress(attacker,x,fortressDeck,part=>({amount:amounts.get(part.id)??0,direct:false}));
}

function fortressOrbitalContacts(x) {
  return fortressOrbitalAmounts(x).map(({part,amount})=>{
    const hit=fortressAdjustedDamage(part,amount,fortressPartShielded(part));
    const blocked=fortressPartProtected(part);
    return {part,blocked,damage:blocked?0:hit};
  });
}

function missionOutcome() {
  if (!missionState) return null;
  if (units[0].hp <= 0) return 'defeat';
  if (fortressHP('command') === 0) return 'victory';
  return 'active';
}

const fortressWeaponPoses = new Map();
const fortressAimLimits = new Map();
let fortressAiming = null;
const fortressAimTicks = 26;
const fortressReturnTicks = 42;

function fortressWeaponMount(part) {
  const frame = fortressFrame(part);
  const scale = frame.width / part.source[0];
  const {joint,pivot,tip} = part.attack;
  return {x:frame.x + frame.width - joint[0] * scale,y:frame.y + joint[1] * scale,scale,
    barrelAngle:Math.atan2(tip[1] - pivot[1], tip[0] - pivot[0])};
}

// Bitmap and projectile origin share this mirrored sprite-space transform.
function fortressWeaponTransform(part, angle) {
  const {x,y,scale,barrelAngle}=fortressWeaponMount(part);
  const rotation=Math.PI-angle*Math.PI/180+barrelAngle;
  const cos=Math.cos(rotation)*scale, sin=Math.sin(rotation)*scale;
  return {x,y,a:-cos,b:-sin,c:-sin,d:cos};
}

function fortressWeaponPoint(part, transform, [px,py]) {
  const dx=px-part.attack.joint[0], dy=py-part.attack.joint[1];
  return {x:transform.x+dx*transform.a+dy*transform.c,
    y:transform.y+dx*transform.b+dy*transform.d};
}

const registeredTurretWidths=new Map();

function registeredTurretPose(part,state,frame,angle,recoil=0) {
  const reference=fortressTurretRegistration[part.type];
  if(!reference||state==='destroyed')return null;
  const {housing,members}=reference[state];
  let neutralWidth=registeredTurretWidths.get(reference);
  if(!neutralWidth){
    const [hx,,hw]=reference.operational.housing[5];
    const spans=reference.operational.members.map(([,size,pin,,,receiver])=>[
      receiver[0]-pin[0]*reference.scale,receiver[0]+(size[0]-pin[0])*reference.scale
    ]);
    neutralWidth=Math.max(hx+hw,...spans.map(span=>span[1]))-Math.min(hx,...spans.map(span=>span[0]));
    registeredTurretWidths.set(reference,neutralWidth);
  }
  const scale=part.width/neutralWidth;
  const [,size,,anchor,bands]=housing;
  const [frameSource,frameAnchor]=battlefieldStructureArt[part.type][state];
  const floor=frame.y+frame.height*frameAnchor[1]/frameSource[1];
  const x=part.x-anchor[0]*scale,y=floor-anchor[1]*scale;
  const radians=angle*Math.PI/180;
  const rotation=(reference.bearing-angle)*Math.PI/180;
  const cos=Math.cos(rotation),sin=Math.sin(rotation);
  return {floor,scale,paired:reference.paired,split:reference.split,behind:reference.behind,
    housing:{name:housing[0],size,bands,x,y},members:members.map(([name,size,pin,tip,bands,receiver])=>({
      name,size,pin,tip,bands,rotation,cos,sin,scale:scale*reference.scale,
      x:x+receiver[0]*scale-Math.cos(radians)*recoil,
      y:y+receiver[1]*scale+Math.sin(radians)*recoil
    }))};
}

function registeredTurretPoint(member,x,y){
  const dx=(x-member.pin[0])*member.scale,dy=(y-member.pin[1])*member.scale;
  return [member.x+dx*member.cos-dy*member.sin,member.y+dx*member.sin+dy*member.cos];
}

function modularWeaponPose(part, frame, angle, recoil = 0, member = 0) {
  const rig = part.rule.rig;
  const [x,y]=fortressBarrelArt[part.type]?.barrels[member]?.pivot??rig.pivot;
  const radians = angle*Math.PI/180;
  const rotation = (rig.bearing-angle)*Math.PI/180;
  return {
    x:frame.x+frame.width*x-Math.cos(radians)*recoil,
    y:frame.y+frame.height*y+Math.sin(radians)*recoil,
    rotation,px:frame.width*x,py:frame.height*y,
    cos:Math.cos(rotation),sin:Math.sin(rotation)
  };
}

function modularWeaponPoint(pose, x, y) {
  const dx=x-pose.px,dy=y-pose.py;
  return [pose.x+dx*pose.cos-dy*pose.sin,pose.y+dx*pose.sin+dy*pose.cos];
}

function commandDefensePose(part, angle, recoil=0, extension=1, frame, artState) {
  const command=fortressStructures().find(node=>node.id==='command');
  frame??=fortressFrame(command);
  const state=artState??fortressPartArtState(command);
  const [key,size,pin,tip]=fortressTurretRegistration[part.donor][state].members[0];
  const radians=angle*Math.PI/180;
  const rotation=Math.PI-radians+Math.atan2(tip[1]-pin[1],pin[0]-tip[0]);
  return {key,size,pin,tip,rotation,cos:Math.cos(rotation),sin:Math.sin(rotation),
    scale:part.length/Math.hypot(pin[0]-tip[0],pin[1]-tip[1]),
    x:frame.x+frame.width*part.pivot[0]+part.deploy*(1-extension)-Math.cos(radians)*recoil,
    y:frame.y+frame.height*part.pivot[1]+Math.sin(radians)*recoil};
}

let fortressInstallationsPending=false;

function readyCommandDefense() {
  const modules=missionState.modules;
  const defense=modules?.commandDefense;
  if(!defense||fortressHP('command')<=0||defense.firedRound===combatRound)return null;
  const missile=defense.next==='missile'&&defense.missiles>0&&defense.missileReady<=modules.tick;
  return fortressCommandWeapons[missile?'missile':'gun'];
}

function fortressMuzzle(part, angle, member = 0, recoil = 0) {
  if (part.donor) {
    const pose=commandDefensePose(part,angle,recoil);
    const [x,y]=registeredTurretPoint(pose,...pose.tip);
    const radians=angle*Math.PI/180;
    return {x,y,dx:Math.cos(radians),dy:-Math.sin(radians)};
  }
  if (part.type) {
    const frame = fortressFrame(part);
    const [x,y] = part.rule.muzzles[member];
    const radians = angle*Math.PI/180;
    const registered=registeredTurretPose(part,fortressPartArtState(part),frame,angle,recoil)?.members[member];
    const [px,py] = registered ? registeredTurretPoint(registered,...registered.tip) : part.rule.rig ?
      modularWeaponPoint(modularWeaponPose(part,frame,angle,recoil,member),frame.width*x,frame.height*y) :
      [frame.x+frame.width*x,frame.y+frame.height*y];
    return {x:px,y:py,dx:Math.cos(radians),dy:-Math.sin(radians)};
  }
  const point=fortressWeaponPoint(part,fortressWeaponTransform(part,angle),part.attack.tip);
  const radians=angle*Math.PI/180;
  return {...point,dx:Math.cos(radians),dy:-Math.sin(radians)};
}

function fortressRestingAngle(part) {
  return missionState?.restingGunAngles?.[part.id]??part.attack.standby;
}

function fortressWeaponPose(part) {
  const standby=fortressRestingAngle(part);
  const pose=fortressWeaponPoses.get(part.id);
  if (!pose) return {angle:standby};
  if (pose.fired === undefined) return pose;
  const age=mechVisualTime()-pose.fired;
  const hold=14+Math.max(0,(pose.members?.length??1)-1)*(part.spacing??11);
  const t=age<=hold?0:windMotionReduced()?1:clamp((age-hold)/fortressReturnTicks,0,1);
  return {...pose,angle:pose.angle+(standby-pose.angle)*t*t*(3-2*t)};
}

function fortressLaunch(part, angle, power, member = 0) {
  const muzzle = fortressMuzzle(part, angle, member);
  const speed = power * projectileTuning.speedPerPower;
  return {x:muzzle.x, y:muzzle.y, vx:muzzle.dx * speed, vy:muzzle.dy * speed,
    w:(part.weapon??part.rule?.weapon) === 'Phantom Missile' ? missileSwarm.category : part.rule?.weapon === 'Ion Lance' ? 3 : 0,
    slot:0, age:0, defenseId:part.id,...(part.type||part.donor?{installationShot:true}:{}),
    ...(part.donor?{sourceStructureId:'command',nonExcavating:part.nonExcavating}:{})};
}

function fortressBarrelFits(part, angle, dome) {
  const transform=fortressWeaponTransform(part,angle);
  return part.attack.cut.every(point => {
    const {x,y}=fortressWeaponPoint(part,transform,point);
    const ratio = (x - dome.x) / dome.rx;
    return Math.abs(ratio) < 1 && y >= shieldDomePoint(dome,Math.acos(ratio))[1] + 1 && y <= dome.y;
  });
}

function fortressFiringRange(part) {
  if (part.donor) return part.angles;
  if (part.type) return part.rule.ammo===2 ? [97,147] : [118,176];
  if (!fortressAimLimits.has(part)) {
    const dome = fortressDome(foundationBounds());
    let min = missionState.layoutOrder ? 95 : 177;
    while (min > 95 && fortressBarrelFits(part,min - 1,dome)) min--;
    fortressAimLimits.set(part,[min,177]);
  }
  return fortressAimLimits.get(part);
}

function fortressRadarErrorFactor() {
  return fortressHP('radar') > 0 ? 1 : missionDefinition().radarErrorMultiplier;
}

function fortressAttackStats(id) {
  const defense=Object.values(fortressCommandWeapons).find(weapon=>weapon.id===id);
  if (defense) return [defense.weapon,Math.round(defense.attack.damage*(fortressCommandBalance(missionState.plan).damage*(siegeProfile?.damage??1))),
    defense.attack.radius];
  const part = fortressStructures().find(part => part.id === id);
  const {damage, radius} = part.attack;
  if (part.type) return [part.rule.weapon,Math.round(damage*(1+missionState.plan.threat*.09)),radius];
  return ['Rail Mortar', Math.round(damage * (fortressHP('power') ? 1 : missionDefinition().powerMultiplier)), radius];
}

function chooseFortressAttack(defense,commandWeapon) {
  const target = units[0];
  const guns = fortressStructures().filter(part => part.attack);
  const start = Math.max(0,guns.findIndex(part=>part.id===missionState.nextGunId));
  const ordered = guns.slice(start).concat(guns.slice(0,start));
  const next = commandWeapon??ordered.find(part => fortressPartOperational(part) &&
    (!missionState.plan || fortressModuleReady(part,missionState.modules)));
  if (!next) return null;
  const profile = aiDifficulty();
  const bodies = collisionBodies();
  const terrainTop = Math.min(...terrain);
  let best = null;
  let bestScore = -Infinity;
  for (const part of [next]) {
    const [, damage, radius] = fortressAttackStats(part.id);
    const [min,max] = fortressFiringRange(part);
    const member = part.type && !(missionState.modules.nodes[part.id].mounts&1) ? 1 : 0;
    const state = {unit:defense, min, max, terrainTop, bodies, launch:(angle, power) => fortressLaunch(part, angle, power, member)};
    const consider = (angle, power) => {
      const hit = predictAIContact(state, angle, power);
      const distance = Math.hypot(target.x - hit.x, ground(target.x) - 25 - hit.y);
      const value = ballisticImpactDamage(target, hit.x, hit.y, damage, radius, 1, hit.unit === target);
      const friendlyPenalty = hit.structure ? damage * 2 : 0;
      const score = value - friendlyPenalty - distance / 400;
      if (score > bestScore) {
        best = {part, angle, power};
        bestScore = score;
      }
      return hit.unit === target;
    };
    for (let angle = Math.max(104,min); angle <= max; angle += profile.angleStep) {
      for (let power = 40; power <= 100; power += profile.powerStep) {
        // A direct hit reaches the selected gun’s maximum useful damage.
        if (consider(angle, power)) return best;
      }
    }
    if (best?.part !== part || !profile.refine) continue;
    const {angle, power} = best;
    for (const da of [-profile.refine, 0, profile.refine])
      for (const dp of [-profile.refine, 0, profile.refine])
        consider(clamp(angle + da, min, max), clamp(power + dp, 5, 100));
  }
  return best;
}

function takeModularFortressSupport() {
  const {plan,modules} = missionState;
  const parts = fortressStructures();
  const uplink = parts.find(part => part.rule.role==='orbital' && fortressPartOperational(part));
  if (modules.orbital) {
    if (!uplink) modules.orbital = null;
    else if (modules.orbital.due<=modules.tick) {
      const x = modules.orbital.x;
      modules.orbital = null;
      orbitalBeam = {x,y:ground(x),age:0,installation:true};
      busy = true;
      notice = 'HOSTILE ORBITAL STRIKE';
      playOrbitalSound(false);
      sync();
      return true;
    }
  }
  if (uplink && plan.threat>=3 && modules.tick>=4) {
    const node = modules.nodes[uplink.id];
    if (node.reserves && node.ready<=modules.tick) {
      const x = Math.round(units[0].x);
      node.reserves--;
      node.ready = modules.tick+uplink.rule.cooldown;
      modules.orbital = {x,due:modules.tick+1};
      queueTacticalInfo('ORBITAL STRIKE INCOMING','Destroy the orbital uplink or prepare to absorb the strike.','#ffb477');
      if (typeof combatComputer!=='undefined')
        combatComputer.tactical('fortress-orbital-'+modules.tick,modularFortressWarnings.orbital,5);
      return false;
    }
  }
  const station = parts.find(part => part.rule.role==='ew' && fortressPartOperational(part));
  if (station) {
    const node = modules.nodes[station.id];
    const relay = fortressLinkedParts(plan,parts,station,true).find(part => part.rule.role==='comms');
    if (modules.tick>=3 && node.reserves && node.ready<=modules.tick && applyElectronicInterference(units[0])) {
      node.reserves--;
      node.ready = modules.tick+station.rule.cooldown+(relay&&!fortressPartOperational(relay)?2:0);
      return 'interference';
    }
  }
  return false;
}

function takeFortressTurn(defense) {
  if (paused || busy || over || windWarning || fortressHP('command')<=0) return;
  if(missionState.plan){
    const {plan,modules,health}=missionState;
    if(modules.commandDefense?.firedRound===combatRound)return;
    advanceFortressModules(plan,fortressStructures(),health,modules,fortressMaxHealth);
    updateMissionStatus();
    const commandWeapon=readyCommandDefense();
    if(commandWeapon){
      const attack=chooseFortressAttack(defense,commandWeapon);
      if(attack){
        fortressInstallationsPending=true;
        aimFortressAttack(defense,attack);
        return;
      }
    }
  }
  if(!fireFortressInstallations(defense))finish();
}

function continueFortressInstallations() {
  if(!fortressInstallationsPending||turn!==1)return false;
  fortressInstallationsPending=false;
  return fireFortressInstallations(units[1]);
}

function fireFortressInstallations(defense) {
  if(missionState.plan){
    const support=takeModularFortressSupport();
    if(support)return support!=='interference';
  }
  const attack=chooseFortressAttack(defense);
  if(!attack){
    notice=missionState.plan&&fortressStructures().some(part=>part.attack&&fortressPartOperational(part))?
      'Fortress defenses cycling':'Fortress defenses offline';
    return false;
  }
  aimFortressAttack(defense,attack);
  return true;
}

function aimFortressAttack(defense,attack) {
  const {part,angle,power} = attack;
  const radarFactor = part.type ? (fortressLinkedParts(missionState.plan,fortressStructures(),part,true)
    .some(node => node.rule.role==='radar' && fortressPartOperational(node)) ? .76 : 1.3) : fortressRadarErrorFactor();
  const accuracy=typeof regionalCombatAccuracy==='function'?regionalCombatAccuracy(defense):1;
  const defenseAccuracy=part.donor ? fortressCommandBalance(missionState.plan).accuracy : 1;
  const error = aiDifficulty().error * radarFactor / (accuracy*defenseAccuracy);
  const [min,max] = fortressFiringRange(part);
  let target = clamp(angle + rnd(-error, error), min, max);
  let shotPower = clamp(power + rnd(-error, error), 5, 100);
  if (missionState.layoutOrder) {
    const state = {unit:defense, min, max, terrainTop:Math.min(...terrain),
      bodies:collisionBodies(), launch:(bearing, output) => fortressLaunch(part,bearing,output,part.type&&!(missionState.modules.nodes[part.id].mounts&1)?1:0)};
    let contact=predictAIContact(state,target,shotPower);
    if (contact.structure) {
      target = angle;
      shotPower = power;
    } else if(siegeProfile && contact.unit!==units[0] && predictAIContact(state,angle,power).unit===units[0]){
      // Keep close misses. Only narrow an excessive deviation from a viable shot.
      for(let i=0;i<siegeProfile.steps;i++){
        if(contact.unit===units[0] || (contact.kind==='terrain' && Math.abs(contact.x-units[0].x)<=siegeProfile.margin))break;
        target=(target+angle)/2;
        shotPower=(shotPower+power)/2;
        contact=predictAIContact(state,target,shotPower);
        if(contact.structure){
          target=angle;
          shotPower=power;
          break;
        }
      }
    }
  }
  const initial = fortressWeaponPose(part).angle;
  fortressAiming = {part,initial,target,power:shotPower,age:0};
  busy = true;
  notice = part.type && part.rule.windup ? part.name+' · '+(part.rule.ammo===2?'Launch detected':'Charging') : part.name+' · Aiming';
  if (part.type==='buried_missile_silo' && typeof combatComputer!=='undefined')
    combatComputer.tactical('fortress-silo-'+missionState.modules.tick,modularFortressWarnings.silo,4);
  if (windMotionReduced() && !part.rule?.windup) launchFortressAttack();
  sync();
}

function tickFortressAim() {
  if (paused || !fortressAiming) return;
  const {part,initial,target} = fortressAiming;
  if (fortressHP(part.donor?'command':part.id)<=0) {
    fortressAiming = null;
    return;
  }
  const progress = ++fortressAiming.age / (part.rule?.windup??fortressAimTicks);
  if (progress >= 1 || windMotionReduced()&&!part.rule?.windup) {
    launchFortressAttack();
    return;
  }
  const ease = progress ** 2 * (3 - 2 * progress);
  fortressWeaponPoses.set(part.id,{revealed:fortressWeaponPoses.get(part.id)?.revealed,angle:initial + (target - initial) * ease});
}

function launchFortressAttack() {
  const {part,target,power} = fortressAiming;
  fortressAiming = null;
  if (part.donor) {
    const modules=missionState.modules;
    const defense=modules.commandDefense;
    const key=part===fortressCommandWeapons.gun?'gun':'missile';
    defense.selected=key;
    defense.next=key==='gun'?'missile':'gun';
    defense.firedRound=combatRound;
    if(key==='missile'){
      defense.missiles--;
      defense.missileReady=modules.tick+fortressCommandBalance(missionState.plan).missile;
    }
    const profile=weaponProfiles[part.weapon];
    const members=Array.from({length:part.burst},(_,index)=>index);
    shots=members.map(index=>{
      const shot=fortressLaunch(part,target,power);
      shot.launchDelay=index*part.spacing;
      shotVisuals.set(shot,{profile,member:index,launchEvent:part.launchEvent});
      return shot;
    });
    fortressWeaponPoses.set(part.id,{angle:target,fired:mechVisualTime(),members});
    playWeaponSound(profile,part.launchEvent??'fortress-fire',part.x);
    notice=part.name+' · Incoming fire';
    updateCombatStatus();
    $('log').textContent=notice;
    return;
  }
  const guns = fortressStructures().filter(component => component.attack);
  const index = guns.findIndex(gun=>gun.id===part.id);
  missionState.nextGunId = guns[(index + 1) % guns.length].id;
  const profile = weaponProfiles[part.rule?.weapon??'Rail Mortar'];
  if (part.type) {
    const modules = missionState.modules;
    const node = modules.nodes[part.id];
    node.ready = modules.tick+part.rule.cooldown;
    let cooldownBonus = 0;
    if (fortressLinkedParts(missionState.plan,fortressStructures(),part,true).some(provider =>
        provider.rule.role==='comms' && fortressPartOperational(provider))) cooldownBonus = 1;
    node.ready = Math.max(modules.tick+1,node.ready-cooldownBonus);
    const members = part.rule.muzzles.flatMap((_,member) => node.mounts&(1<<member)?[member]:[])
      .slice(0,part.rule.ammo?node.ammo:Infinity);
    if (part.rule.ammo) node.ammo-=members.length;
    shots = members.map((member,index) => {
      const projectile = fortressLaunch(part,target,power,member);
      projectile.launchDelay = index*11;
      shotVisuals.set(projectile,{profile,member:index});
      return projectile;
    });
    fortressWeaponPoses.set(part.id,{angle:target,fired:mechVisualTime(),members});
    playWeaponSound(profile,'fortress-fire',part.x);
    notice = part.name+' · Incoming fire';
    updateCombatStatus();
    $('log').textContent = notice;
    return;
  }
  if(missionState.restingGunAngles)missionState.restingGunAngles[part.id]=part.attack.standby;
  fortressWeaponPoses.set(part.id,{angle:target, fired:mechVisualTime()});
  const shot = fortressLaunch(part,target,power);
  shotVisuals.set(shot, {profile, member:0});
  shots = [shot];
  playWeaponSound(profile, 'fortress-fire',part.x);
  notice = part.name + ' · Incoming fire';
  updateCombatStatus();
  $('log').textContent = notice;
}

function fortressFactionId(){
  return units[1]?.factionId??'crimson-dominion';
}

function drawFortressStatus() {
  if (!missionState || fortressSceneryWrecked()) return;
  for (const part of fortressStructures()) {
    const hp = fortressHP(part.id);
    if (hp <= 0) continue;
    const command = part.id === 'command';
    const locked = command && !missionState.commandUnlocked;
    const shielded = part.type && fortressPartShielded(part);
    const disabled = part.type && !fortressPartOperational(part);
    const exposedGenerator=part.rule?.role==='shield'&&fortressShielded();
    const label = command ? 'COMMAND · ' + (locked ? 'PROTECTED' : shielded?'SHIELDED':'VULNERABLE') :
      part.name.toUpperCase()+(exposedGenerator?' · EXPOSED':disabled?' · OFFLINE':'');
    drawTacticalLabel(part, part.x, fortressFrame(part).y - 5, label, hp, fortressMaxHealth(part), false, locked, false, '', command && !locked, fortressFactionId());
  }
}

function updateMissionStatus() {
  $('missionPanel').hidden = !missionState;
  if (!missionState) return;
  const threshold = missionDefinition().commandUnlockPercent;
  const progress = supportingFortressDamage();
  const destroyed = fortressHP('command') === 0;
  const exposed = missionState.commandUnlocked;
  const holdout=destroyed&&!over&&(units.slice(2).some(unit=>unit.hp>0)||
    (typeof activeAircraftThreat==='function'&&activeAircraftThreat()));
  if (missionState.plan) {
    const shielded = fortressShielded();
    const command = fortressStructures().find(part=>part.id==='command');
    $('missionObjective').textContent = destroyed?'COMMAND CENTER DESTROYED':
      exposed ? (fortressPartShielded(command)?'COMMAND CENTER SHIELDED':'COMMAND CENTER VULNERABLE — DESTROY COMMAND CENTER') :
        'COMMAND CENTER PROTECTED — FORTRESS DAMAGE '+Math.floor(progress)+'% / '+threshold+'%';
    const meter = $('missionArmorProgress');
    meter.hidden = exposed || destroyed;
    meter.max = threshold;
    meter.value = Math.min(threshold,progress);
    $('missionShield').textContent = shielded?'Fortress shield active · generator exposed':'';
    $('missionComponents').textContent = fortressStructures().map(part =>
      part.name+' · '+(!fortressHP(part.id)?'Destroyed':!fortressPartOperational(part)?'Offline':
        fortressHP(part.id)+'/'+fortressMaxHealth(part)+' ARMOUR')).join('\n');
    return;
  }
  $('missionObjective').textContent = holdout ? 'COMMAND CENTER DESTROYED — ELIMINATE REMAINING HOSTILES' :
    destroyed ? 'COMMAND CENTER DESTROYED' :
    exposed ? 'COMMAND CENTER VULNERABLE — DESTROY COMMAND CENTER' :
      'COMMAND CENTER PROTECTED — FORTRESS DAMAGE ' + Math.floor(progress) + '% / ' + threshold + '%';
  const meter = $('missionArmorProgress');
  meter.hidden = exposed || destroyed;
  meter.max = threshold;
  meter.value = Math.min(threshold, progress);
  $('missionShield').textContent = fortressShielded() ? 'Shield active' : 'Shield offline';
  $('missionComponents').textContent = fortressStructures().map(part => {
    const hp = fortressHP(part.id);
    const status = !hp ? 'Destroyed' : part.id === 'command' && !exposed ? 'Protected' : part.attack && !fortressHP('power') ? 'Reduced power' : 'Operational';
    return part.name + ' · ' + (hp ? hp + '/' + fortressMaxHealth(part) + ' ARMOUR · ' : '') + status;
  }).join('\n');
}

function validMissionCheckpoint(state) {
  const campaignFortress=state.mode==='campaign'&&state.mission?.type==='fortress'&&
    state.campaign&&(state.campaign.sector?campaignUsesFortress(state.campaign,state.round):
      state.round===campaignFortressChapter(state.campaign.length));
  if (state.mode !== 'fortress' && !(state.mode === 'arcade' && arcadeCycle(state.round) === 5) && !campaignFortress)
    return state.mission == null;
  if (state.mission?.plan !== undefined) return validModularFortressCheckpoint(state);
  const definition = missionDefinitions.fortress;
  const order = state.mission?.layoutOrder;
  if (order != null && (!Array.isArray(order) || order.length !== definition.structures.length ||
      !definition.structures.some(part => part.id === order[0] && part.attack) ||
      !definition.structures.every(part => order.includes(part.id)))) return false;
  const restingAngles=state.mission?.restingGunAngles;
  if(restingAngles!==undefined&&(!restingAngles||typeof restingAngles!=='object'||Array.isArray(restingAngles)||
      Object.entries(restingAngles).some(([id,angle])=>!definition.structures.some(part=>
        part.id===id&&part.attack&&(angle===180||angle===part.attack.standby)))))return false;
  const nextGunId = state.mission?.nextGunId;
  if (nextGunId !== undefined && !definition.structures.some(part=>part.attack && part.id===nextGunId)) return false;
  const nextGun = state.mission?.nextGun;
  if (nextGun !== undefined && (!Number.isInteger(nextGun) || nextGun < 0 || nextGun >= 3)) return false;
  const healthMultiplier = definition.healthMultipliers[checkpointCombatProfile(state.combatProfile)];
  const regional=state.mode==='campaign'?state.campaign?.sector?.missions?.[state.round-1]?.regional:null;
  const fortification=regional?.fortification??1;
  return (state.mission?.fortification??1)===fortification&&state.biome === definition.biome && state.mission?.type === 'fortress' &&
    state.units.length<=6&&state.units.slice(2).every(unit=>typeof groundVehicle==='function'&&groundVehicle(unit)) &&
    state.units[0]?.ai === false && state.units[1]?.ai === true &&
    (state.units[1].hp===1||(state.units[1].hp===0&&state.mission.health?.command===0)) &&
    (state.mission.commandUnlocked === undefined || typeof state.mission.commandUnlocked === 'boolean') &&
    (state.mission.armorNoticeSeen === undefined || typeof state.mission.armorNoticeSeen === 'boolean') &&
    definition.structures.every(part => {
      const hp = state.mission.health?.[part.id];
      return Number.isInteger(hp) && hp >= 0 && hp <= Math.round(part.hp*healthMultiplier*fortification);
    });
}
