'use strict';

let terrainRevision = 0;
const terrainScars = new WeakMap();
const maxTerrainScars = 32;

function terrainScarsFor(heightfield) {
  return terrainScars.get(heightfield) || [];
}

function restoreTerrainScars(heightfield, saved) {
  if (!Array.isArray(saved)) return;
  terrainScars.set(heightfield, saved.slice(-maxTerrainScars).filter(scar =>
    Array.isArray(scar) && scar.length === 2 && Number.isFinite(scar[0]) && scar[0] >= 0 && scar[0] < W &&
    Number.isFinite(scar[1]) && scar[1] > 0 && scar[1] <= 150));
}

const excavationStrength = [.55, .75, .4, .45, 1.25];

function excavateTerrain(x, y, radius, category, multiplier = 1) {
  const strength = radius * excavationStrength[category] * multiplier;
  const centerDepth = strength - Math.max(0, ground(x) - y);
  if (centerDepth <= 0) return false;

  const leftWidth = radius * (.89 + .15 * hash(x + 17));
  const rightWidth = radius * (.89 + .15 * hash(x + 23));
  const left = Math.max(0, Math.floor(x - leftWidth));
  const right = Math.min(W - 1, Math.ceil(x + rightWidth));
  const profile = [];
  for (let column = left; column <= right; column++) {
    const offset = column - x;
    const t = offset / (offset < 0 ? leftWidth : rightWidth);
    const blend = Math.max(0, 1 - t * t) ** 2;
    const variation = 1 + .07 * Math.sin(t * 9 + x) * t * t;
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
    if (typeof biome !== 'undefined' && environmentDefinitions[biome]?.materials) {
      const scars = terrainScarsFor(terrain);
      if (scars.length >= maxTerrainScars) scars.shift();
      scars.push([x, Math.min(150, radius)]);
      terrainScars.set(terrain, scars);
    }
  }
  return excavated;
}

function drawTerrainImpact(effect) {
  const {age, life, x, r, groundImpact} = effect;
  if (!groundImpact) return;

  const t = age / life;
  const palette = groundPal[biome];
  g.save();
  g.fillStyle = palette[3];
  g.globalAlpha = .26 * (1 - t);
  g.beginPath();
  const left = Math.max(0, Math.ceil(x - r * .72));
  const right = Math.min(W - 1, Math.floor(x + r * .72));
  for (let i = left; i <= right; i++) g.lineTo(i, ground(i));
  for (let i = right; i >= left; i--) {
    const offset = (i - x) / (r * .72);
    g.lineTo(i, ground(i) + Math.max(0, 1 - offset * offset) * 6);
  }
  g.closePath();
  g.fill();

  const count = Math.min(13, Math.ceil(r / 8));
  const airborneDust = hasAtmosphericWind(biome) && !windMotionReduced();
  const dust = palette[4];
  for (let i = 0; i < count; i++) {
    const seed = x + i * 79;
    const spread = hash(seed) * 2 - 1;
    const distance = spread * r;
    const px = x + distance * (.14 + t) + (airborneDust ? wind * 480 * t * t : 0);
    const py = ground(x) - (7 + hash(seed + 6) * r) * 4 * t * (1 - t);
    g.globalAlpha = (1 - t) * .72;
    g.fillStyle = palette[2];
    g.fillRect(px, py, 2 + hash(seed + 7) * 3, 2 + hash(seed + 8) * 2);
    if (!airborneDust || i % 2) continue;
    g.fillStyle = dust;
    g.globalAlpha = (1 - t) * .22;
    g.beginPath();
    g.arc(px, py - t * r * .28, 2 + t * r * .13, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
