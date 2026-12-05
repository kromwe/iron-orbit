'use strict';

const shotVisuals = new WeakMap();
let firingVisual = null;

function arsenal(u){return [['Rail Mortar',40,48,999,0],...loadouts[u.t]]}function gun(u,w){return arsenal(u)[w]}

function biomeGravity(name) {
  return projectileTuning.referenceGravity * worlds[name][1];
}

function newWind() {
  const previous = wind;
  const {maxWindSteps, windStep, minWindChange} = projectileTuning;
  do {
    wind = Math.round(rnd(-maxWindSteps, maxWindSteps)) * windStep;
  } while (Math.abs(wind - previous) < minWindChange);
}

function windReadout() {
  if (!wind) return 'CALM';
  return `${wind < 0 ? '←' : '→'} ${Math.abs(wind).toFixed(3)} px/tick²`;
}

function ground(x) {
  const position = clamp(x, 0, W - 1);
  const left = Math.floor(position);
  const fraction = position - left;
  return fraction ? terrain[left] + (terrain[left + 1] - terrain[left]) * fraction : terrain[left];
}

function aimRange(u) {
  let left = false, right = false;
  for (const opponent of units) {
    if (opponent.hp <= 0) continue;
    left ||= opponent.x < u.x;
    right ||= opponent.x > u.x;
  }
  return [left && !right ? 90 : 0, right && !left ? 90 : 180];
}

function aimFacing(u, angle) {
  if (angle < 90) return 1;
  if (angle > 90) return -1;
  const [min, max] = aimRange(u);
  if (min === 90) return -1;
  if (max === 90) return 1;
  return u.facing === -1 ? -1 : 1;
}

function setAimAngle(u, angle, [min, max] = aimRange(u)) {
  u.angle = clamp(angle, min, max);
  u.facing = aimFacing(u, u.angle);
}

function normalizeAimAngles() {
  for (const unit of units) if (unit.hp > 0) setAimAngle(unit, unit.angle);
}

function muzzleVector(u, angle, facing) {
  const m = mount(u, angle, facing);
  const dx = angle === 90 ? 0 : Math.cos(m.r);
  const dy = -Math.sin(m.r);
  return {x: m.x + dx * (m.len + 2), y: m.y + dy * (m.len + 2), dx, dy};
}

function launch(u, angle, power, slot, facing) {
  const {x, y, dx, dy} = muzzleVector(u, angle, facing);
  const speed = power * projectileTuning.speedPerPower;
  return {x, y, vx: dx * speed, vy: dy * speed, w: gun(u, slot)[4], slot, age: 0};
}

function fire(w = +$('weapon').value) {
  const u = units[turn];
  if (paused || busy || over || !u || u.hp <= 0 || !u.ammo[w]) return;

  busy = true;
  u.hasFired = true;
  if (w) u.ammo[w]--;
  const range = aimRange(u);
  setAimAngle(u, u.angle, range);
  const [min, max] = range;
  const offsets = gun(u, w)[4] === 2 ? [-7, 0, 7] : [0];
  const profile = weaponProfiles[gun(u, w)[0]];
  shots = offsets.map((offset, member) => {
    const shot = launch(u, clamp(u.angle + offset, min, max), u.power, w, u.facing);
    shotVisuals.set(shot, {profile, member});
    return shot;
  });
  const muzzle = muzzleVector(u, u.angle, u.facing);
  firingVisual = {unit: u, age: 0, muzzle, profile};
  playWeaponSound(profile, 'fire');
  notice = 'Projectile away';
  sync();
}

function impact(shot, directHit = null) {
  const attacker = units[turn];
  const [name, damage, radius] = gun(attacker, shot.slot);
  const {x, y, w} = shot;
  const profile = weaponProfiles[name];
  let total = 0;
  for (const unit of units) {
    if (unit.hp <= 0) continue;
    const distance = Math.hypot(unit.x - x, ground(unit.x) - 25 - y);
    if (unit !== directHit && distance >= radius + 22) continue;
    const hit = unit === directHit ? damage : Math.round(damage * profile.splash * (1 - distance / (radius + 22)));
    const actual = Math.min(unit.hp, hit);
    unit.hp -= actual;
    total += actual;
    if (actual > 0) {
      damageLabels.push({x: unit.x, y: Math.max(100, ground(unit.x) - 120), hit: actual, life: 100, color: fxColors[w]});
      recordMechHit(unit, x);
    }
    if (unit !== attacker) attacker.credits += actual;
  }
  normalizeAimAngles();
  notice = name + ' · ' + total + ' damage';
  const groundImpact = excavateTerrain(x, y, radius, w, profile.terrain);
  effects.push({x, y, w, r: radius, profile, age: 0, life: [38, 65, 28, 65, 75][w], groundImpact});
  // Preserve the baseline RNG calls and particle timing.
  for (let i = 0; i < [42, 110, 25, 80, 100][w]; i++) {
    const angle = rnd(0, Math.PI * 2);
    const speed = rnd(1, [5, 9, 5, 8, 7][w]);
    particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 2,
      life: rnd(18, 60), size: rnd(1, w === 1 ? 7 : 4), w,
      smoke: (w === 0 || w === 1 || w === 4) && i % 4 === 0
    });
  }
  playWeaponSound(profile, 'impact');
}

function advanceProjectile(s) {
  s.vx += wind;
  s.vy += gravity;
  s.x += s.vx;
  s.y += s.vy;
  s.age++;
}

function projectileExpired(s) {
  return s.x < 0 || s.x >= W || s.y > H || s.age > projectileTuning.maxAge;
}

function step(s) {
  const fromX = s.x, fromY = s.y;
  advanceProjectile(s);
  if (s.w === 2 && s.age === 7) {
    const visual = shotVisuals.get(s);
    if (visual?.member === 1) playWeaponSound(visual.profile, 'separate');
  }
  const hit = traceProjectile(s, fromX, fromY, units[turn], collisionBodies(), -Infinity, interceptableSupply());
  if (!hit) return !projectileExpired(s);
  s.x = hit.x;
  s.y = hit.y;
  if (hit.kind === 'supply') collectSupply();
  else impact(s, hit.unit);
  return false;
}

function mount(u,a=u.angle,dir=aimFacing(u,a)){let r=a*Math.PI/180,turret=[2,3,5].includes(u.t), offsets=[[25,58],[25,57],[10,83],[5,91],[25,57],[9,91]],o=offsets[u.t];return {x:u.x+dir*o[0],y:ground(u.x)-o[1],r,dir,turret,len:turret?24:25}}
