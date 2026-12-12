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

const excavationStrength = [.55, .75, .4, .45, 1.25, .47];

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
  if (!groundImpact) return;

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
