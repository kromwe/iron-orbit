'use strict';

let terrainRevision = 0;
const terrainScars = new WeakMap();
const maxTerrainScars = 32;
const maxWeaponImpactEffects = 24;

const weaponTerrainType = {
  'Rail Mortar': 'mortar',
  'Missile Swarm': 'swarm',
  'Burrowing Torpedo': 'burrow',
  'Bunker Buster': 'penetrator'
};

const terrainDamageProfiles = {
  burrow: {width: 1.15, depth: 1.2, bowl: 3, edge: .25, life: 55},
  penetrator: {width: .62, depth: 1.6, bowl: 1.7, edge: .08, life: 52},
  mortar: {width: 1.06, depth: .55, bowl: 1.7, edge: .035, life: 72, fragments: 16},
  swarm: {width: .83, depth: .40, bowl: 1.45, edge: .16, life: 108, fragments: 9}
};

const weaponCraterSignatures = Object.freeze({
  'Rail Mortar':'bowl-rim','Pulse Rifle':'energy-scorch','Nova Grenade':'plasma-petals',
  'Burrowing Torpedo':'subsurface-split','Ion Lance':'penetration-rift',
  'Inferno Shell':'char-ring','Hydra Rockets':'triple-pits','Fragmentation Bomb':'spall-rays',
  'Missile Swarm':'cluster-pocks','Thunder Missile':'shock-rings','Twin Siege Cannons':'paired-pits',
  'Bunker Buster':'deep-bore','Graviton Bomb':'convergence','Precision Shell':'needle-scar',
  'Cluster Barrage':'carpet-pits','Airburst Flak':'fragment-fan','Titan Breaker':'armor-rift',
  'Phase Bolt':'phase-shear','Arc Disruptor':'branching-scar','EMP Charge':'pulse-rings',
  'Phantom Missile':'ghost-rim','Earthshaker':'fault-split','Seismic Bomb':'fracture-web',
  'Gravity Implosion':'vortex-scar','Apocalypse Cannon':'radial-crown'
});

function terrainScarsFor(heightfield) {
  return terrainScars.get(heightfield) || [];
}

function restoreTerrainScars(heightfield, saved) {
  if (!Array.isArray(saved)) return;
  terrainScars.set(heightfield, saved.slice(-maxTerrainScars).filter(scar =>
    Array.isArray(scar) && (scar.length === 2 || scar.length === 3 && Object.hasOwn(terrainDamageProfiles, scar[2]) ||
      scar.length === 4 && (scar[2] === null || Object.hasOwn(terrainDamageProfiles,scar[2])) &&
      Object.hasOwn(weaponCraterSignatures,scar[3])) &&
    Number.isFinite(scar[0]) && scar[0] >= 0 && scar[0] < W &&
    Number.isFinite(scar[1]) && scar[1] > 0 && scar[1] <= 150));
  terrainRevision++;
}

const clearedVegetation=new WeakMap();

function clearTerrainVegetation(heightfield,x,radius){
  if(!(typeof biome==='string'&&environmentArtwork(biome,
    typeof campaign!=='undefined'&&typeof mode!=='undefined'&&mode==='campaign'
      ? savedCampaignEnvironment(campaign,round) : undefined)?.materials?.grass))return;
  const mask=clearedVegetation.get(heightfield)??new Uint8Array(W);
  const start=Math.max(0,Math.floor(x-radius)),end=Math.min(W,Math.ceil(x+radius)+1);
  if(mask.subarray(start,end).some(value=>!value)){
    mask.fill(1,start,end);
    clearedVegetation.set(heightfield,mask);
    terrainRevision++;
  }
}

function terrainVegetationLoss(heightfield){
  const mask=clearedVegetation.get(heightfield);
  const ranges=[];
  if(!mask)return ranges;
  for(let x=0;x<W;x++){
    if(!mask[x])continue;
    const start=x;
    while(mask[x+1])x++;
    ranges.push([start,x+1]);
  }
  return ranges;
}

function validTerrainVegetation(ranges){
  let previous=-1;
  return Array.isArray(ranges)&&ranges.length<=Math.ceil(W/2)&&ranges.every(range=>{
    if(!Array.isArray(range)||range.length!==2)return false;
    const [start,end]=range;
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<=previous||start<0||end<=start||end>W)return false;
    previous=end;
    return true;
  });
}

function restoreTerrainVegetation(heightfield,ranges){
  if(!validTerrainVegetation(ranges)||!ranges.length)return;
  const mask=new Uint8Array(W);
  for(const [start,end] of ranges)mask.fill(1,start,end);
  clearedVegetation.set(heightfield,mask);
  terrainRevision++;
}

const excavationStrength = [.55, .75, .4, .45, 1.25, .47];

function excavateTerrain(x, y, radius, category, multiplier = 1, terrainType, weaponName) {
  // Preserve the practice ridge and takeoff/landing pads through the resupply exercise.
  if(typeof tutorialBattle!=='undefined'&&tutorialBattle&&campaignTrainingStage(campaign).id==='stores'&&
      ['alternative','specialized','equipment','repair','shield','resupply','await-refit','jump','jump-target'].includes(activeCampaignGuide()?.id))return false;
  const damage = terrainDamageProfiles[terrainType];
  const strength = radius * (damage?.depth ?? excavationStrength[category]) * multiplier;
  const centerDepth = strength - Math.max(0, ground(x) - y);
  if (centerDepth <= 0) return false;

  const width = radius * (damage?.width ?? 1);
  const leftWidth = width * (.89 + .15 * hash(x + 17));
  const rightWidth = width * (.89 + .15 * hash(x + 23));
  const left = Math.max(0, Math.floor(x - leftWidth));
  const right = Math.min(W - 1, Math.ceil(x + rightWidth));
  const profile = [];
  const foundation = typeof modularFortressFoundation === 'undefined' ? null : modularFortressFoundation;
  const footing = foundation ? fortressFoundationBottom() : Infinity;
  for (let column = left; column <= right; column++) {
    const offset = column - x;
    const t = offset / (offset < 0 ? leftWidth : rightWidth);
    const blend = Math.max(0, 1 - t * t) ** (damage?.bowl ?? 2);
    const variation = 1 + (damage?.edge ?? .07) * Math.sin(t * 9 + x) * t * t;
    const depth = centerDepth * blend * variation;
    const softFloor = foundation && column >= foundation.artStart && column <= foundation.artEnd
      ? footing : H - 9 - .6 * (1 + Math.sin(column * .06));
    const room = Math.max(0, softFloor - terrain[column]);
    profile.push(terrain[column] + depth * room / (room + depth + 24));
  }

  // Bound fresh cuts while leaving pre-existing grades and crater depths intact.
  const maxGrade = column => 2.8 + .6 * Math.cos((column - x) / radius * Math.PI);
  for (let i = 1; i < profile.length; i++) {
    profile[i] = Math.max(terrain[left + i], Math.min(profile[i], profile[i - 1] + maxGrade(left + i)));
  }
  for (let i = profile.length - 2; i >= 0; i--) {
    profile[i] = Math.max(terrain[left + i], Math.min(profile[i], profile[i + 1] + maxGrade(left + i)));
  }

  let excavated = false;
  for (let i = 0; i < profile.length; i++) {
    excavated ||= terrain[left + i] < profile[i];
    terrain[left + i] = profile[i];
  }
  if(excavated)clearTerrainVegetation(terrain,x,Math.max(leftWidth,rightWidth));
  if (excavated) {
    terrainRevision++;
    if (damage || typeof biome !== 'undefined' && environmentDefinitions[biome]?.materials) {
      const scars = terrainScarsFor(terrain);
      if (scars.length >= maxTerrainScars) scars.shift();
      const scar = [x, Math.min(150, width)];
      if (damage) scar.push(terrainType);
      if (weaponName && Object.hasOwn(weaponCraterSignatures,weaponName)) {
        if (!damage) scar.push(null);
        scar.push(weaponName);
      }
      scars.push(scar);
      terrainScars.set(terrain, scars);
    }
  }
  return excavated;
}

function addImpactEffect(effect) {
  if (effect.terrainType) {
    let active = 0;
    let oldest = -1;
    for (const [index, entry] of effects.entries()) {
      if (!entry.terrainType) continue;
      if (oldest === -1) oldest = index;
      active++;
    }
    if (active >= maxWeaponImpactEffects) effects.splice(oldest, 1);
  }
  effects.push(effect);
}

const terrainDustTextures = new Map();
function terrainDustTexture(color) {
  if (terrainDustTextures.has(color)) return terrainDustTextures.get(color);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(cinematicSmokeTexture(2),0,0,96,96);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0,0,96,96);
  terrainDustTextures.set(color,canvas);
  return canvas;
}

function drawTerrainImpact(effect) {
  const {age, life, x, r, y, groundImpact} = effect;
  if (!groundImpact || effect.terrainType) return;

  const t = age / life;
  const palette = groundPal[biome];
  const baseline = Math.min(ground(x),y+8);
  const reduced = windMotionReduced();
  const air = hasAtmosphericWind(biome);
  g.save();
  if (t < .34) {
    g.globalCompositeOperation = 'screen';
    g.globalAlpha = (.34-t) * (reduced ? 1 : 1.85);
    drawEffectLight(palette[0],x,baseline,r*1.45,r*.36);
    g.globalCompositeOperation = 'source-over';
  }
  if (!reduced) {
    const heavy = effect.profile?.style === 'siege' || r >= 56;
    const count = heavy ? 12 : 7;
    for (let i=0;i<count;i++) {
      const seed = x + i*79;
      const spread = hash(seed)*2-1;
      const px = x+spread*r*(.14+t*1.3);
      const py = baseline-(8+hash(seed+6)*r)*(heavy ? 5 : 3)*t*(1-t);
      const size = (2+hash(seed+7)*2)*(heavy && i%3===0 ? 1.7 : 1);
      g.globalAlpha = (1-t)*.8;
      g.fillStyle = palette[i%3===0 ? 2 : 4];
      g.fillRect(px,py,size,size*.66);
    }
    if (air) {
      g.globalAlpha = Math.min(t*6,1)*(1-t)*.46;
      const dust = terrainDustTexture(palette[4]);
      const size = r*(.65+t*.9);
      for (const side of [-1,1]) {
        const px = x+side*r*(.28+t*.61)+wind*390*t*t;
        g.drawImage(dust,px-size*.7,baseline-size*.46,size*1.4,size*.64);
      }
    }
  }
  g.restore();
}

function drawWeaponImpact(effect) {
  const {x, y, r, age, life, groundImpact, terrainType} = effect;
  const mortar = terrainType === 'mortar';
  const reduced = windMotionReduced();
  const air = hasAtmosphericWind(biome);
  const palette = groundPal[biome];
  const t = age / life;
  const seed = Math.floor(Math.abs(x + y)) % 4;
  const flash = Math.max(0, 1 - age / (mortar ? 13 : 10));
  g.save();

  if (mortar) drawMortarDetonation(effect, t, reduced, air, palette);
  else if (terrainType === 'swarm') drawSwarmDetonation(effect, t, reduced, air, palette);

  if (flash > 0) {
    g.globalAlpha = flash * (reduced ? .48 : .94);
    const glow = r * (mortar ? .72 : 1.3);
    drawEffectLight(mortar ? '#ffbc72' : '#f8a86c', x, y - 3, glow, glow * (mortar ? .66 : .95));
    if (!mortar && !reduced) {
      const fireSize = r * (1.05 + (1 - flash) * .75);
      g.drawImage(victoryFireTexture(seed), x - fireSize / 2, y - fireSize * .78, fireSize, fireSize);
    }
  }
  if (!reduced && mortar && age < 23) {
    const wave = age / 23;
    g.globalAlpha = .5 * (1 - wave);
    g.strokeStyle = palette[0];
    g.lineWidth = 1.8 - wave;
    g.beginPath();
    g.ellipse(x, y - 1, r * (.22 + wave * 1.38), r * (.1 + wave * .42), 0, Math.PI, 2 * Math.PI);
    g.stroke();
  }
  if (!reduced) {
    const count = terrainDamageProfiles[terrainType].fragments;
    const flight = age / (mortar ? 38 : 30);
    if (flight < 1) {
      for (let i = 0; i < count; i++) {
        const sample = x + i * 47;
        const px = x + (hash(sample) * 2 - 1) * r * (mortar ? 1.55 : 2.15) * flight;
        const py = y - r * (hash(sample + 12) + .45) * Math.sin(Math.PI * flight) * (mortar ? .85 : 1.4);
        if (groundImpact && py > ground(px)) continue;
        const size = (mortar ? 2 : 1) + hash(sample + 7) * (mortar ? 3.7 : 2.5);
        g.globalAlpha = (1 - flight) * .86;
        g.fillStyle = !mortar && i % 3 === 0 ? '#ffb45e' : palette[i % 2 ? 2 : 4];
        g.beginPath();
        g.moveTo(px, py - size);
        g.lineTo(px + size, py + size * .36);
        g.lineTo(px - size * .64, py + size * .54);
        g.fill();
      }
    }
  }
  if (groundImpact && air && !reduced) {
    const drift = wind * age * 4;
    if (mortar) {
      const dust = terrainDustTexture(palette[4]);
      g.globalAlpha = Math.min(1, age / 8) * (1 - t) * .62;
      const size = r * (.65 + t * 1.4);
      for (const side of [-1, 1]) {
        const px = x + side * r * (.16 + t * 1.14) + drift;
        g.drawImage(dust, px - size / 2, y - size * .48, size, size * .59);
      }
    } else {
      const size = r * (.62 + t * 1.3);
      for (let i = 0; i < 2; i++) {
        const rise = Math.max(0, t - (i ? .04 : .13));
        g.globalAlpha = Math.min(1, rise * 7) * (1 - t) * .65;
        g.drawImage(cinematicSmokeTexture((seed + i) % 4), x - size / 2 + drift + i * r * .18,
          y - size * (.58 + i * .12) - rise * r * 2.1, size, size);
      }
    }
  }
  if (!mortar && groundImpact && age < 44) {
    g.globalAlpha = (1 - age / 44) * .65;
    drawEffectLight('#f8a86c', x, ground(x) + 1, r * .70, r * .16);
  }
  g.restore();
}

// Rail Mortar uses a staged high-explosive sequence rather than the compact
// generic blast: white flash, expanding pressure front, ejected regolith,
// then a wind-advected dust column. All positions are seeded from impact
// coordinates so replay and checkpoint visuals stay deterministic.
function drawMortarDetonation(effect, t, reduced, air, palette) {
  const {x,y,r,age} = effect;
  const baseline = Math.min(ground(x), y + 4);
  const flash = Math.max(0, 1 - age / 11);
  const bloom = Math.min(1, age / 5);
  if (flash > 0) {
    g.save();
    g.globalCompositeOperation = 'screen';
    g.globalAlpha = flash * (reduced ? .72 : 1);
    const core = g.createRadialGradient(x,baseline-r*.18,1,x,baseline-r*.18,r*1.25);
    core.addColorStop(0,'#fffef0');
    core.addColorStop(.12,'#fff0c0');
    core.addColorStop(.36,'#ff9b43c9');
    core.addColorStop(.72,'#e64c2170');
    core.addColorStop(1,'#e64c2100');
    g.fillStyle = core;
    g.beginPath();
    g.ellipse(x,baseline-r*.18,r*(.35+bloom*.82),r*(.22+bloom*.68),0,0,Math.PI*2);
    g.fill();
    g.restore();
  }

  // Pressure rings expand along the ground and lift dust off the crater lip.
  if (!reduced && age < 31) {
    const p = age / 31;
    for (let ring=0; ring<2; ring++) {
      const progress = Math.max(0,p-ring*.16);
      g.globalAlpha = (1-progress) * (ring ? .33 : .62);
      g.strokeStyle = ring ? '#ffc477' : '#fff1ca';
      g.lineWidth = ring ? 1.4 : 2.2;
      g.beginPath();
      g.ellipse(x,baseline-1,r*(.20+progress*1.52),r*(.07+progress*.35),0,Math.PI,Math.PI*2);
      g.stroke();
    }
  }

  if (!reduced && age < 39) {
    const flight = age / 39;
    // A bounded, deterministic shower of angular rock fragments.
    for (let i=0;i<18;i++) {
      const seed = x + i*47 + y*3;
      const side = hash(seed)*2-1;
      const reach = r*(.28+hash(seed+2)*1.08);
      const px = x + side*reach*flight;
      const py = baseline - (10+hash(seed+5)*r*.9)*Math.sin(Math.PI*flight) + flight*flight*8;
      if (py > ground(px)) continue;
      const size = 2 + hash(seed+8)*4.5;
      g.globalAlpha = (1-flight)*.9;
      g.fillStyle = i%5===0 ? '#ffb765' : palette[(i%2)?2:4];
      g.beginPath();
      g.moveTo(px,py-size);
      g.lineTo(px+size*.7,py+size*.4);
      g.lineTo(px-size*.65,py+size*.6);
      g.closePath();
      g.fill();
    }
  }

  // Steam and dust remain visible behind the new crater; smoke drifts only in
  // an atmosphere. A vacuum still receives the impact flash and debris.
  if (air && age > 5 && age < 60) {
    const rise = (age-5)/55;
    const drift = wind*age*5;
    for (let i=0;i<3;i++) {
      const phase = Math.max(0,Math.min(1,rise-i*.17));
      const size = r*(.43+phase*.86);
      g.globalAlpha = (1-rise)*(.52-i*.09);
      g.drawImage(cinematicSmokeTexture((Math.floor(x+i*3)+i)%4),
        x-size*.5+drift+i*r*.18, baseline-size*.72-phase*r*.78,
        size,size*.88);
    }
  }
}

function drawSwarmDetonation(effect,t,reduced,air,palette) {
  const {x,y,r,age}=effect;
  // Each micro-missile leaves an independent fast burst; the existing staggered
  // launch/impact schedule and six ballistic paths are unchanged.
  const pulse=Math.max(0,1-age/31), radius=r*(.22+Math.min(1,age/9)*.48);
  g.save();g.globalCompositeOperation='screen';
  if(pulse>0) {
    g.globalAlpha=pulse*.9;
    const core=g.createRadialGradient(x,y,1,x,y,radius*1.5);
    core.addColorStop(0,'#fff9dc');core.addColorStop(.18,'#ffd077');core.addColorStop(.54,'#ff6c37a8');core.addColorStop(1,'#ff542000');
    g.fillStyle=core;g.beginPath();g.ellipse(x,y,radius,radius*.82,0,0,Math.PI*2);g.fill();
  }
  if(!reduced&&age<22) {
    const progress=age/22;
    g.globalAlpha=(1-progress)*.72;g.strokeStyle='#ffe4b1';g.lineWidth=1.5;
    g.beginPath();g.ellipse(x,y,r*(.17+progress*.85),r*(.10+progress*.34),0,0,Math.PI*2);g.stroke();
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4+hash(x+i), reach=r*(.35+progress*.55);
      g.globalAlpha=(1-progress)*.85;g.fillStyle=i%3?'#d3c3a6':'#ffbd6a';
      g.fillRect(x+Math.cos(a)*reach-2,y+Math.sin(a)*reach*.55-2,3,4);
    }
  }
  if(air&&age>5&&age<55) {
    const rise=(age-5)/50,size=r*(.42+rise*.5);
    g.globalAlpha=(1-rise)*.48;
    g.drawImage(cinematicSmokeTexture(Math.floor(x)%4),x-size*.5+wind*age*3,y-size*.8-rise*r*.45,size,size*.72);
  }
  g.restore();
}

function drawWeaponTerrainScars(scorch) {
  const scars = terrainScarsFor(terrain);
  if (!scars.some(scar => scar[2] || scar[3])) return;
  const palette = groundPal[biome];
  g.save();
  terrainBand();
  g.clip();
  for (const [x, width, type, weaponName] of scars) {
    if (!type && !weaponName) continue;
    const mortar = type === 'mortar';
    const extent = mortar ? .93 : 1.12;
    const left = Math.max(0, Math.ceil(x - width * extent));
    const right = Math.min(W - 1, Math.floor(x + width * extent));
    g.save();
    g.beginPath();
    for (let column = left; column <= right; column++) g.lineTo(column, ground(column));
    for (let column = right; column >= left; column--) {
      const taper = Math.max(0, 1 - Math.abs(column - x) / (width * extent));
      g.lineTo(column, ground(column) + (mortar ? 15 : 9) * taper * (.62 + .65 * hash(column + x)));
    }
    g.closePath();
    g.fillStyle = mortar ? palette[3] : '#241c1b';
    g.globalAlpha = mortar ? .46 : .76;
    g.fill();
    if (scorch && !mortar) {
      g.save();
      g.clip();
      g.globalAlpha = .65;
      g.drawImage(scorch, left, ground(x) - width, right - left + 1, width * 2);
      g.restore();
    }
    const fissures = mortar ? 7 : 5;
    for (let i = 0; i < fissures; i++) {
      const sample = x + i * 31;
      const px = left + (i + .55) * (right - left) / fissures;
      const py = ground(px);
      const lean = (hash(sample) - .5) * (mortar ? 7 : 13);
      const length = 3 + hash(sample + 1) * (mortar ? 5 : 8);
      g.beginPath();
      g.moveTo(px, py + 1);
      g.lineTo(px + lean * .31, py + length * .53);
      g.lineTo(px + lean, py + length);
      g.strokeStyle = i % 3 === 0 && mortar ? palette[4] : palette[3];
      g.globalAlpha = .74;
      g.lineWidth = 1 + hash(sample + 2);
      g.stroke();
    }
    if (weaponName) drawCraterSignature(x,width,weaponName,palette);
    g.restore();
  }
  g.restore();
}

function drawCraterSignature(x,width,weaponName,palette) {
  const signature=weaponCraterSignatures[weaponName];
  if (!signature) return;
  const span=Math.min(88,width*.72), y=ground(x)+2;
  const fracture=(angle,reach,offset=0)=>{
    const endX=x+Math.cos(angle)*reach, endY=y+Math.sin(angle)*reach*.34;
    g.beginPath();g.moveTo(x+Math.cos(angle)*offset,y+Math.sin(angle)*offset*.34);
    g.lineTo(x+Math.cos(angle)*reach*.53+(angle%2?3:-3),y+Math.sin(angle)*reach*.18);
    g.lineTo(endX,endY);g.stroke();
  };
  g.save();g.lineCap='round';g.lineJoin='round';
  g.strokeStyle=palette[4];g.lineWidth=1.4;g.globalAlpha=.82;
  switch(signature) {
    case 'bowl-rim': case 'shock-rings': case 'pulse-rings': case 'ghost-rim':
      for(let i=0;i<(signature==='bowl-rim'?2:3);i++) {
        g.beginPath();g.ellipse(x,y,span*(.38+i*.19),3+i*1.2,0,Math.PI,Math.PI*2);g.stroke();
      }
      if(signature==='bowl-rim') {g.fillStyle='#141a1e';g.globalAlpha=.36;g.beginPath();g.ellipse(x,y+2,span*.34,5,0,0,Math.PI*2);g.fill();}
      break;
    case 'energy-scorch': case 'needle-scar': case 'phase-shear':
      g.lineWidth=signature==='needle-scar'?2.6:1.8;
      g.beginPath();g.moveTo(x-span*.62,y-2);g.lineTo(x-span*.2,y+1);g.lineTo(x+span*.58,y-1);g.stroke();
      if(signature==='phase-shear') {g.globalAlpha=.48;g.beginPath();g.moveTo(x-span*.5,y+4);g.lineTo(x+span*.45,y+2);g.stroke();}
      break;
    case 'plasma-petals': case 'char-ring': case 'fragment-fan': case 'radial-crown':
      for(let i=0;i<(signature==='radial-crown'?12:7);i++) {
        const a=i*Math.PI*2/(signature==='radial-crown'?12:7), r=span*(.42+hash(x+i)*.2);
        g.beginPath();g.moveTo(x+Math.cos(a)*span*.19,y+Math.sin(a)*span*.06);
        g.quadraticCurveTo(x+Math.cos(a+.24)*r,y+Math.sin(a+.24)*r*.32,x+Math.cos(a)*r,y+Math.sin(a)*r*.3);g.stroke();
      }
      break;
    case 'subsurface-split': case 'deep-bore': case 'armor-rift':
      g.lineWidth=signature==='deep-bore'?3:2;
      g.beginPath();g.moveTo(x-span*.13,y-1);g.lineTo(x-span*.06,y+5);g.lineTo(x+span*.04,y+11);g.lineTo(x+span*.11,y+17);g.stroke();
      if(signature!=='deep-bore') {fracture(-.6,span*.64,span*.25);fracture(3.7,span*.57,span*.22);}
      break;
    case 'triple-pits': case 'cluster-pocks': case 'paired-pits': case 'carpet-pits':
      for(let i=0;i<(signature==='carpet-pits'?5:signature==='triple-pits'||signature==='cluster-pocks'?3:2);i++) {
        const count=signature==='carpet-pits'?5:signature==='paired-pits'?2:3;
        const px=x+(i-(count-1)/2)*span*.28, rx=span*(signature==='carpet-pits'?.10:.15);
        g.beginPath();g.ellipse(px,ground(px)+2,rx,3+i%2,0,0,Math.PI*2);g.stroke();
      }
      break;
    case 'spall-rays': case 'fracture-web': case 'fault-split': case 'branching-scar':
      g.lineWidth=signature==='fracture-web'?2.2:1.8;
      for(let i=0;i<(signature==='fracture-web'?8:6);i++) {
        const a=i*Math.PI/3.5+(signature==='fault-split'?.22:0);
        fracture(a,span*(.36+hash(x+i)*.38),span*.08);
        if(signature==='branching-scar'||signature==='fracture-web') fracture(a+.27,span*.34,span*.24);
      }
      break;
    case 'convergence': case 'vortex-scar':
      for(let i=0;i<4;i++) {
        const phase=i*.6;
        g.beginPath();g.ellipse(x,y+1,span*(.48-i*.09),4+i*.7,phase,phase,phase+Math.PI*1.62);g.stroke();
      }
      break;
    case 'penetration-rift': case 'paired-scar': case 'fragment-fan':
      fracture(-.8,span*.7);fracture(-.35,span*.5);fracture(3.7,span*.65);fracture(4.3,span*.48);
      break;
    default:
      for(let i=0;i<5;i++) fracture(i*Math.PI*.4,span*.48);
  }
  g.restore();
}



const hazardProfiles = {
  incendiary: {damage:8, rounds:2, radius:58, label:'Incendiary'},
  thermal: {damage:6, rounds:2, radius:34, label:'Thermal'},
  electrical: {damage:5, rounds:2, radius:48, label:'Electrical'},
  gravitational: {damage:5, rounds:2, radius:46, label:'Gravitational'},
  seismic: {damage:6, rounds:1, radius:62, label:'Seismic'}
};
const weaponHazards = {
  'Inferno Shell':'incendiary', 'Ion Lance':'thermal', 'Arc Disruptor':'electrical',
  'Gravity Implosion':'gravitational', 'Seismic Bomb':'seismic'
};
const maxGroundHazards = 24;
let groundHazards = [];
let lastHazardTurn = -1;
let hazardVisualTick = 0;
let hazardPresentationTicks = 0;

function hazardRotation(){
  return typeof rotatingTurns==='undefined'?null:rotatingTurns;
}

function hazardTurn() {
  return hazardRotation()?.serial??combatRound*units.length+turn;
}

function rotatingHazard(kind,x,owner,start,clocks,endRound){
  return {kind,x,owner,start,clocks,endRound};
}

function groundHazardAffectsTurn(hazard,now){
  if(hazard.start>=now)return false;
  if(!hazard.clocks)return hazard.end>=now;
  const clock=hazardRotation()?.clocks[turn]??0;
  const rounds=hazardProfiles[hazard.kind].rounds;
  // A reinforcement enters with the current round as its first turn clock.
  const baseline=hazard.clocks[turn]??hazard.endRound-rounds;
  return combatRound<=hazard.endRound&&clock>baseline&&clock-baseline<=rounds;
}

function placeGroundHazard(name, x, y) {
  const kind = weaponHazards[name];
  if (!kind || x < 0 || x >= W || ground(x) - y > 86) return;
  const start = hazardTurn();
  if (groundHazards.length >= maxGroundHazards) groundHazards.shift();
  const rotation=hazardRotation();
  groundHazards.push(rotation?rotatingHazard(kind,x,turn,start,units.map((_,seat)=>rotation.clocks[seat]??combatRound-1),
    combatRound+hazardProfiles[kind].rounds):{kind,x,owner:turn,start,end:start+hazardProfiles[kind].rounds*units.length});
  clearTerrainVegetation(terrain,x,hazardProfiles[kind].radius);
}

function restoreGroundHazards(saved) {
  const now = hazardTurn();
  hazardVisualTick = 0;
  hazardPresentationTicks = 0;
  lastHazardTurn = now;
  const rotation=hazardRotation();
  groundHazards=Array.isArray(saved)?saved.slice(-maxGroundHazards).flatMap(hazard=>{
    if(!hazard||!Object.hasOwn(hazardProfiles,hazard.kind)||!Number.isFinite(hazard.x)||hazard.x<0||hazard.x>=W||
      !Number.isInteger(hazard.owner)||hazard.owner<0||hazard.owner>=units.length||!Number.isInteger(hazard.start))return [];
    const rounds=hazardProfiles[hazard.kind].rounds;
    if(hazard.clocks){
      return rotation&&hazard.start<=now&&Number.isInteger(hazard.endRound)&&hazard.endRound>=combatRound&&
        hazard.endRound<=combatRound+rounds&&Array.isArray(hazard.clocks)&&hazard.clocks.length<=units.length&&
        hazard.clocks.every(Number.isSafeInteger)?[hazard]:[];
    }
    const rosterSize=(hazard.end-hazard.start)/rounds;
    const legacyNow=combatRound*rosterSize+turn;
    if(!Number.isInteger(rosterSize)||rosterSize<2||rosterSize>units.length||!Number.isInteger(hazard.end)||
      hazard.start>legacyNow||hazard.end<=legacyNow)return [];
    if(!rotation)return [hazard];
    const clocks=units.map((_,seat)=>{
      const next=combatRound*rosterSize+seat+(seat<=turn?rosterSize:0);
      const remaining=Math.max(0,Math.floor((hazard.end-next)/rosterSize)+1);
      return (rotation.clocks[seat]??0)+remaining-rounds;
    });
    return [rotatingHazard(hazard.kind,hazard.x,hazard.owner,now,clocks,Math.floor(hazard.end/rosterSize))];
  }):[];
}

function deferGroundHazardsForImpact() {
  if (isFortressBattle() && turn!==0) return false;
  const unit=units[turn], now=hazardTurn();
  if (!groundHazards.some(hazard=>groundHazardAffectsTurn(hazard,now)&&
    Math.abs(unit.x-hazard.x)<=hazardProfiles[hazard.kind].radius)) return false;
  hazardPresentationTicks=impactLabelDelay(unit);
  return hazardPresentationTicks>0;
}

function tickHazardPresentation() {
  if(!paused && hazardPresentationTicks && --hazardPresentationTicks===0)finish(true);
}

function applyGroundHazards() {
  if (!groundHazards.length) return;
  const now = hazardTurn();
  if (now <= lastHazardTurn) return;
  lastHazardTurn = now;
  const unit = units[turn];
  const active = new Map();
  // One hit per type. The closest center wins, with the newest zone breaking ties.
  for (const hazard of groundHazards) {
    if(!groundHazardAffectsTurn(hazard,now))continue;
    const distance = Math.abs(unit.x - hazard.x);
    const previous = active.get(hazard.kind);
    if (distance <= hazardProfiles[hazard.kind].radius &&
        (!previous || distance <= Math.abs(unit.x - previous.x))) active.set(hazard.kind,hazard);
  }
  groundHazards = groundHazards.filter(hazard=>hazard.clocks?hazard.endRound>=combatRound:hazard.end>now);
  if (isFortressBattle() && turn === 1) return;
  for (const hazard of active.values()) {
    if (unit.hp <= 0) break;
    const profile = hazardProfiles[hazard.kind];
    const damage = Math.min(unit.hp,profile.damage);
    applyMechHitPoints(unit,damage);
    notice = profile.label + ' terrain · ' + Math.round(damage) + ' damage';
    showDamageLabel(unit,{x:unit.x,y:Math.max(100,ground(unit.x)-120*mechScale(unit)),
      hit:damage,life:100,color:unit.ai?'#ffc780':playerDamageColor});
    recordMechHit(unit,hazard.x,damage);
    if (unit.hp <= 0) return units[hazard.owner];
  }
}

function drawGroundHazards() {
  if (!groundHazards.length) return;
  const now = hazardTurn();
  const reduced = windMotionReduced();
  const air = hasAtmosphericWind(biome);
  for (const hazard of groundHazards) {
    const {kind,x,start,end} = hazard;
    const radius = hazardProfiles[kind].radius;
    const fade=hazard.clocks?
      clamp((hazard.endRound-combatRound+.35)/(hazardProfiles[kind].rounds+.35),0,1):
      clamp((end-now)/(end-start),0,1);
    const time = reduced ? 0 : hazardVisualTick;
    g.save();
    g.globalAlpha = fade;
    if (kind === 'thermal' || kind === 'incendiary') {
      g.strokeStyle = kind === 'thermal' ? '#ffb45e' : '#180f0d';
      g.lineWidth = kind === 'thermal' ? 7 : 11;
      g.beginPath();
      for (let dx = -radius; dx <= radius; dx += 4) g.lineTo(x+dx,ground(x+dx)+3);
      g.stroke();
    }
    if (kind === 'gravitational') {
      const pulse=reduced?.55:.5+.5*Math.sin(time*.105);
      drawEffectLight('#9b78ff',x,ground(x)-12,radius*(.42+pulse*.3),22+pulse*18);
      for(let ring=0;ring<4;ring++) {
        const phase=reduced?.5:(time*.012+ring*.22)%1;
        g.globalAlpha=fade*(.68-ring*.1)*(1-phase*.32);
        g.strokeStyle=ring%2?'#d3bfff':'#8f74e8';g.lineWidth=ring===0?2.3:1.4;
        g.beginPath();g.ellipse(x,ground(x)-12, radius*(.20+phase*.62), 8+phase*13, ring%2?-.11:.11,0,Math.PI*2);g.stroke();
      }
    }
    const points=kind==='seismic'?5:kind==='gravitational'?4:6;
    for (let i=0;i<points;i++) {
      const px=x+radius*(i/Math.max(1,points-1)*1.66-.83);
      const y=ground(px);
      const phase=(time*(.017+i*.003)+hash(x+i))%1;
      g.globalAlpha=fade*(.62+.35*(1-phase));
      switch (kind) {
        case 'incendiary': {
          const size=24+phase*24;
          g.globalAlpha=fade*(.80+.18*(1-phase));
          drawEffectLight('#ff6127',px,y-8,size*.78,size*.50);
          g.drawImage(victoryFireTexture((i+Math.floor(time/4))%4),px-size*.52,y-size,size*1.04,size);
          if(i%2===0) g.drawImage(victoryFireTexture((i+2)%4),px-size*.20,y-size*.78,size*.55,size*.74);
          if (air && !reduced && i%2===0)
            g.drawImage(cinematicSmokeTexture(i%4),px+wind*phase*420-size*.25,y-phase*40-size*.9,size*.55,size*.58);
          if (!reduced) {
            g.fillStyle='#ffb261';
            for(let ember=0;ember<3;ember++) {
              const drift=(hash(x+i*9+ember)-.5)*size*.55+wind*time*.25;
              g.fillRect(px+drift,y-8-phase*(20+ember*13),2+ember%2,3);
            }
          }
          break;
        }
        case 'thermal': {
          const glow= .5+.5*Math.sin(time*.09+i*1.4);
          g.globalAlpha=fade*(.5+glow*.45);
          drawEffectLight('#ff702e',px,y+2,17+glow*8,8+glow*5);
          g.fillStyle=i%2?'#ff6a29':'#ffe08a';
          g.fillRect(px-9,y+2,18,3+phase*3);
          g.strokeStyle='#fff0b5';g.lineWidth=1.3;
          g.beginPath();g.moveTo(px-7,y+2);g.lineTo(px-2,y-3-phase*4);g.lineTo(px+2,y+1);g.lineTo(px+8,y-4);g.stroke();
          break;
        }
        case 'electrical': {
          if (Math.sin(time*.19+i*2.31)>.05 || reduced) {
            drawEffectLight('#6deaff',px,y-7,22,26);
            g.strokeStyle='#c4f8ff';g.lineWidth=2.2;
            g.beginPath();
            g.moveTo(px-13,ground(px-13));
            g.lineTo(px-7,y-15);
            g.lineTo(px+1,y-9);
            g.lineTo(px+13,ground(px+13));
            g.moveTo(px-7,y-15);
            g.lineTo(px-2,y-25);
            g.lineTo(px+3,y-19);
            g.lineTo(px+7,y-29);
            g.stroke();
            g.strokeStyle='#61dff5';g.lineWidth=1;
            g.beginPath();g.moveTo(px-13,ground(px-13));g.lineTo(px-7,y-15);g.lineTo(px+1,y-9);g.lineTo(px+13,ground(px+13));g.stroke();
          }
          break;
        }
        case 'gravitational': {
          const angle=time*.055+i*2.1, orbit=radius*(.18+((time*.01+i*.17)%1)*.56);
          const rockX=x+Math.cos(angle)*orbit, rockY=ground(x)-20-Math.abs(Math.sin(angle))*28;
          g.save();g.translate(rockX,rockY);g.rotate(angle);g.fillStyle=groundPal[biome][4];
          g.beginPath();g.moveTo(-5,-3);g.lineTo(2,-5);g.lineTo(6,1);g.lineTo(-2,4);g.closePath();g.fill();
          g.restore();
          break;
        }
        case 'seismic': {
          const shake=reduced?0:Math.sin(time*.23+i*1.7)*2.5;
          g.strokeStyle='#241a18';g.lineWidth=3;
          g.beginPath();
          g.moveTo(px-radius*.14,y+1);
          g.lineTo(px-radius*.03,y+10+phase*7+shake);
          g.lineTo(px+2,y+4);
          g.lineTo(px+radius*.10,y+13+phase*5);
          g.lineTo(px+radius*.19,ground(px+radius*.19)+2);
          g.stroke();
          g.strokeStyle='#d8c2a7';g.lineWidth=1;
          g.beginPath();g.moveTo(px-radius*.12,y+2);g.lineTo(px-radius*.03,y+10+phase*7+shake);g.stroke();
          if (air && !reduced && phase<.36)
            g.drawImage(terrainDustTexture(groundPal[biome][4]),px-18,y-9-phase*30,36,22);
          break;
        }
      }
    }
    g.restore();
  }
}
