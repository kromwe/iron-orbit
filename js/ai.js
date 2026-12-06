'use strict';

let pendingAI = null;

function cancelAI() {
  if (pendingAI?.timer != null) clearTimeout(pendingAI.timer);
  pendingAI = null;
}

function pauseAI() {
  if (pendingAI?.timer == null) return;
  clearTimeout(pendingAI.timer);
  pendingAI.timer = null;
  pendingAI.remaining = Math.max(0, pendingAI.due - performance.now());
}

function resumeAI() {
  if (paused || windWarning || !pendingAI || pendingAI.timer != null) return;

  const job = pendingAI;
  job.due = performance.now() + job.remaining;
  const timer = setTimeout(() => {
    if (pendingAI !== job || job.timer !== timer || paused) return;
    pendingAI = null;
    if (job.token !== token || over || busy || !units[turn].ai) return;
    takeAITurn(units[turn]);
  }, job.remaining);
  job.timer = timer;
}

function schedule() {
  cancelAI();
  if (windWarning || over || !units[turn].ai) return;
  pendingAI = {token, remaining: 800, due: 0, timer: null};
  resumeAI();
}

function takeAITurn(u) {
  const target = units.filter(v => v !== u && v.hp > 0)
    .sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x))[0];
  if (!target) return;
  if (orbitalReady(u) && Math.abs(target.x - u.x) >= orbital.radius && launchOrbital(target.x)) return;

  const bodies = collisionBodies();
  const terrainTop = Math.min(...terrain);
  const targetY = ground(target.x) - 25;
  const bodyCenter = ground(target.x) - mechSpriteHeight * .56;
  const range = aimRange(u);
  const [min, max] = range;
  const powerLimit = maxFiringPower(u);
  const targeting = !systemOffline(u, 'targeting');
  const backupAngle = clamp(target.x > u.x ? 45 : 135, min, max);
  const backupPower = Math.sqrt(Math.abs(target.x - u.x) * projectileTuning.guideGravity) / projectileTuning.speedPerPower;
  let best = [Infinity, targeting ? clamp(45, min, max) : backupAngle, targeting ? 65 : backupPower];
  for (let angle = Math.max(10, min); targeting && angle <= Math.min(170, max); angle += 5) {
    for (let power = 15; power <= powerLimit; power += 3) {
      const s = launch(u, angle, power, 0);
      let distance = Infinity;
      for (let j = 0; j < 450; j++) {
        const fromX = s.x, fromY = s.y;
        advanceProjectile(s);
        const hit = traceProjectile(s, fromX, fromY, u, bodies, terrainTop);
        if (hit?.unit === target) {
          // Prefer body hits and break ties toward the armor center, away from grazing paths.
          const dx = s.x - fromX, dy = s.y - fromY;
          const offset = Math.abs(dx * (bodyCenter - fromY) - dy * (target.x - fromX));
          distance = offset / (Math.hypot(dx, dy) || 1) - mechSpriteHeight;
          break;
        }
        if (!hit && projectileExpired(s)) break;
        distance = Math.min(distance, Math.hypot((hit?.x ?? s.x) - target.x, (hit?.y ?? s.y) - targetY));
        if (hit) break;
      }
      if (distance < best[0]) best = [distance, angle, power];
    }
  }

  const difficulty = mode === 'campaign' ? (round <= 2 ? 'Easy' : round <= 6 ? 'Medium' : 'Hard') : $('diff').value;
  const error = {Easy: 12, Medium: 5, Hard: 1}[difficulty];
  setAimAngle(u, best[1] + rnd(-error, error), range);
  u.power = clamp(best[2] + rnd(-error, error), 5, powerLimit);
  const available = u.ammo.map((_, i) => weaponAvailable(u, i) ? i : -1).filter(i => i > 0);
  const specialChance = {Easy: .15, Medium: .4, Hard: .65}[difficulty];
  fire(available.length && Math.random() < specialChance ? available[Math.floor(Math.random() * available.length)] : 0);
}
