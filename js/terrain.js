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

function terrainScarsFor(heightfield) {
  return terrainScars.get(heightfield) || [];
}

function restoreTerrainScars(heightfield, saved) {
  if (!Array.isArray(saved)) return;
  terrainScars.set(heightfield, saved.slice(-maxTerrainScars).filter(scar =>
    Array.isArray(scar) && (scar.length === 2 || scar.length === 3 && Object.hasOwn(terrainDamageProfiles, scar[2])) &&
    Number.isFinite(scar[0]) && scar[0] >= 0 && scar[0] < W &&
    Number.isFinite(scar[1]) && scar[1] > 0 && scar[1] <= 150));
  terrainRevision++;
}

const excavationStrength = [.55, .75, .4, .45, 1.25, .47];

function excavateTerrain(x, y, radius, category, multiplier = 1, terrainType) {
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
  for (let column = left; column <= right; column++) {
    const offset = column - x;
    const t = offset / (offset < 0 ? leftWidth : rightWidth);
    const blend = Math.max(0, 1 - t * t) ** (damage?.bowl ?? 2);
    const variation = 1 + (damage?.edge ?? .07) * Math.sin(t * 9 + x) * t * t;
    const depth = centerDepth * blend * variation;
    const softFloor = H - 9 - .6 * (1 + Math.sin(column * .06));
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
  if (excavated) {
    terrainRevision++;
    if (damage || typeof biome !== 'undefined' && environmentDefinitions[biome]?.materials) {
      const scars = terrainScarsFor(terrain);
      if (scars.length >= maxTerrainScars) scars.shift();
      const scar = [x, Math.min(150, width)];
      if (damage) scar.push(terrainType);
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

function drawWeaponTerrainScars(scorch) {
  const scars = terrainScarsFor(terrain);
  if (!scars.some(scar => scar[2])) return;
  const palette = groundPal[biome];
  g.save();
  terrainBand();
  g.clip();
  for (const [x, width, type] of scars) {
    if (!type) continue;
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
    g.restore();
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

function hazardTurn() {
  return combatRound * units.length + turn;
}

function placeGroundHazard(name, x, y) {
  const kind = weaponHazards[name];
  if (!kind || x < 0 || x >= W || ground(x) - y > 86) return;
  const start = hazardTurn();
  if (groundHazards.length >= maxGroundHazards) groundHazards.shift();
  groundHazards.push({kind, x, owner:turn, start, end:start + hazardProfiles[kind].rounds * units.length});
}

function restoreGroundHazards(saved) {
  const now = hazardTurn();
  hazardVisualTick = 0;
  lastHazardTurn = now;
  groundHazards = Array.isArray(saved) ? saved.slice(-maxGroundHazards).filter(h =>
    h && Object.hasOwn(hazardProfiles,h.kind) && Number.isFinite(h.x) && h.x >= 0 && h.x < W &&
    Number.isInteger(h.owner) && h.owner >= 0 && h.owner < units.length &&
    Number.isInteger(h.start) && Number.isInteger(h.end) && h.start <= now && h.end > now &&
    h.end - h.start === hazardProfiles[h.kind].rounds * units.length) : [];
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
    if (hazard.start >= now || hazard.end < now) continue;
    const distance = Math.abs(unit.x - hazard.x);
    const previous = active.get(hazard.kind);
    if (distance <= hazardProfiles[hazard.kind].radius &&
        (!previous || distance <= Math.abs(unit.x - previous.x))) active.set(hazard.kind,hazard);
  }
  groundHazards = groundHazards.filter(hazard => hazard.end > now);
  if (isFortressBattle() && turn !== 0) return;
  for (const hazard of active.values()) {
    if (unit.hp <= 0) break;
    const profile = hazardProfiles[hazard.kind];
    const damage = Math.min(unit.hp,profile.damage);
    applyMechHitPoints(unit,damage);
    notice = profile.label + ' terrain · ' + damage + ' damage';
    damageLabels.push({x:unit.x,y:Math.max(100,ground(unit.x)-120*mechScale(unit)),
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
    const fade = .26 + .74 * clamp((end - now) / (end - start),0,1);
    const time = reduced ? 0 : hazardVisualTick;
    g.save();
    g.globalAlpha = fade * .7;
    if (kind === 'thermal' || kind === 'incendiary') {
      g.strokeStyle = kind === 'thermal' ? '#ff9b46' : '#271910';
      g.lineWidth = kind === 'thermal' ? 4 : 9;
      g.beginPath();
      for (let dx = -radius; dx <= radius; dx += 4) g.lineTo(x+dx,ground(x+dx)+3);
      g.stroke();
    }
    for (let i=0;i<6;i++) {
      const px=x+radius*(i/3-.83);
      const y=ground(px);
      const phase=(time*(.017+i*.003)+hash(x+i))%1;
      g.globalAlpha=fade*(.42+.4*(1-phase));
      switch (kind) {
        case 'incendiary': {
          const size=15+phase*20;
          g.drawImage(victoryFireTexture(i%4),px-size/2,y-size,size,size);
          if (air && !reduced && i%2===0)
            g.drawImage(cinematicSmokeTexture(i%4),px+wind*phase*380-10,y-phase*34-18,20,21);
          if (!reduced) {
            g.fillStyle='#ffb261';
            g.fillRect(px+phase*8,y-8-phase*24,2,2);
          }
          break;
        }
        case 'thermal':
          g.fillStyle=i%2?'#f37434':'#ffcb6f';
          g.fillRect(px-6,y+3,12,2+phase*3);
          break;
        case 'electrical':
          if (phase > .55 || reduced) {
            g.strokeStyle='#a9efff';
            g.beginPath();
            g.moveTo(px-9,ground(px-9));
            g.lineTo(px-3,y-14);
            g.lineTo(px+2,y-7);
            g.lineTo(px+10,ground(px+10));
            g.moveTo(px-3,y-14);
            g.lineTo(px+3,y-21);
            g.stroke();
          }
          break;
        case 'gravitational':
          g.strokeStyle='#c9afff';
          g.beginPath();
          g.ellipse(px,y-5,6+phase*9,3+phase*4,0,0,Math.PI*2);
          g.stroke();
          g.fillStyle=groundPal[biome][4];
          g.fillRect(px-2,y-9-phase*21,4,3);
          break;
        case 'seismic':
          g.strokeStyle='#281f1b';
          g.lineWidth=2;
          g.beginPath();
          g.moveTo(px-8,ground(px-8)+1);
          g.lineTo(px,y+7+phase*5);
          g.lineTo(px+7,ground(px+7)+2);
          g.stroke();
          if (air && !reduced && phase<.36)
            g.drawImage(terrainDustTexture(groundPal[biome][4]),px-10,y-6-phase*24,22,12);
          break;
      }
    }
    g.restore();
  }
}
