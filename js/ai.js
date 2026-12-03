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
  if (paused || !pendingAI || pendingAI.timer != null) return;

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
  if (over || !units[turn].ai) return;
  pendingAI = {token, remaining: 800, due: 0, timer: null};
  resumeAI();
}

function takeAITurn(u) {
  const target = units.filter(v => v !== u && v.hp > 0)
    .sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x))[0];
  if (!target) return;

  const range = aimRange(u);
  const [min, max] = range;
  let best = [Infinity, clamp(45, min, max), 65];
  for (let angle = Math.max(10, min); angle <= Math.min(170, max); angle += 5) {
    for (let power = 15; power <= 100; power += 3) {
      const s = launch(u, angle, power, 0);
      let distance = Infinity;
      for (let j = 0; j < 450; j++) {
        advanceProjectile(s);
        if (projectileExpired(s)) break;
        distance = Math.min(distance, Math.hypot(s.x - target.x, s.y - (ground(target.x) - 25)));
        if (projectileCollides(s)) break;
      }
      if (distance < best[0]) best = [distance, angle, power];
    }
  }

  const difficulty = mode === 'campaign' ? (round <= 2 ? 'Easy' : round <= 6 ? 'Medium' : 'Hard') : $('diff').value;
  const error = {Easy: 12, Medium: 5, Hard: 1}[difficulty];
  setAimAngle(u, best[1] + rnd(-error, error), range);
  u.power = clamp(best[2] + rnd(-error, error), 5, 100);
  const available = u.ammo.map((n, i) => n ? i : -1).filter(i => i > 0);
  const specialChance = {Easy: .15, Medium: .4, Hard: .65}[difficulty];
  fire(available.length && Math.random() < specialChance ? available[Math.floor(Math.random() * available.length)] : 0);
}
