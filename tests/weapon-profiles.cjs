'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({assert, URLSearchParams, location:{search:''}});
const run = script => vm.runInContext(script, context);
for (const file of ['config', 'collision', 'terrain', 'combat', 'rendering']) {
  run(readFileSync(path.join(__dirname, '../js', file + '.js'), 'utf8'));
}
run(`
  const W = 1100, H = 510;
  let terrain, units, shots, particles, effects, damageLabels, notice;
  let turn = 0, combatRound = 1;
  function recordMechHit() {}
  function playWeaponSound() {}
  const foes = () => [
    {x: 90, t: 0, angle: 45, hp: 200, credits: 0},
    {x: 500, t: 1, angle: 135, hp: 200, credits: 0},
  ];
  function reset(biome) {
    terrain = Array.from({length: W}, (_, x) => 400 + (biome === 'Lunar frontier' ? Math.cos((x - 500) / 60) - 1 : 0));
    units = foes();
    restoreGroundHazards();
    shots = []; particles = []; effects = []; damageLabels = [];
  }
  assert.equal(weaponSlotCategories.join('|'), 'Standard|Heavy Assault|Area Saturation|Tactical|Signature');
  const categoryLoadouts = [
    'Rail Mortar|Pulse Rifle|Nova Grenade|Burrowing Torpedo|Ion Lance',
    'Rail Mortar|Inferno Shell|Hydra Rockets|Fragmentation Bomb|Missile Swarm',
    'Rail Mortar|Thunder Missile|Twin Siege Cannons|Bunker Buster|Graviton Bomb',
    'Rail Mortar|Precision Shell|Cluster Barrage|Airburst Flak|Titan Breaker',
    'Rail Mortar|Phase Bolt|Arc Disruptor|EMP Charge|Phantom Missile',
    'Rail Mortar|Earthshaker|Seismic Bomb|Gravity Implosion|Apocalypse Cannon'
  ];
  for (const [t, slots] of chassisWeaponSlots.entries()) {
    const weapons = arsenal({t});
    assert.equal(slots.length, 5);
    assert.equal(slots.map(slot => weapons[slot][0]).join("|"), categoryLoadouts[t]);
    assert.deepEqual(slots.map(slot=>weapons[slot][3]), [999,2,2,2,1]);
    if (t !== 1) assert.equal(weapons[4][3], 2);
    assert.equal(slots[0], 0);
    assert.equal(weapons[slots[0]][0], 'Rail Mortar');
    assert.equal(weapons[slots[0]][3], 999);
    assert.equal(slots.filter(slot => slot !== null).sort((a,b) => a - b).join(','), Array.from(weapons.keys()).join(','));
  }
  assert.equal(chassisWeaponSlots[1][4], 4);
  assert.equal(arsenal({t:1})[4][0], 'Missile Swarm');
  const checkedNames = new Set();
  for (const biome of Object.keys(worlds)) {
    for (let t = 0; t < loadouts.length; t++) {
      for (let slot = 0; slot < loadouts[t].length + 1; slot++) {
        reset(biome);
        units[0].t = t;
        const target = units[1];
        const [name, hit, radius, ammo, category] = gun(units[0], slot);
        checkedNames.add(name);
        const profile = weaponProfiles[name];
        assert.ok(profile && ammo > 0 && radius > 0 && hit > 0);
        const unchanged = !slot || category === 2;
        assert.equal(profile.splash === 1 && profile.terrain === 1, unchanged, name);
        const shot = {x: 500, y: 400, slot, w: category};
        impact(shot, target);
        assert.equal(target.hp, 200 - hit, name + ' direct damage');
        const changedDepth = terrain[500];
        reset(biome);
        excavateTerrain(500, 400, radius, category);
        const baselineDepth = terrain[500];
        assert.equal(Math.sign(changedDepth - baselineDepth), Math.sign(profile.terrain - 1), name + ' terrain');
        reset(biome);
        units[0].t = t;
        units[1].x = 500 + (radius + 22) / 2;
        const distance = Math.hypot(units[1].x - 500, groundBeforeImpact(biome, units[1].x) - 400);
        impact({...shot, y: 375});
        assert.equal(units[1].hp, 200 - Math.round(hit * profile.splash * (1 - distance / (radius + 22))), name + ' splash');
      }
    }
  }
  function groundBeforeImpact(biome, x) {
    if (biome !== 'Lunar frontier') return 400;
    const floor = Math.floor(x);
    const low = 399 + Math.cos((floor - 500) / 60);
    return low + (x - floor) * (399 + Math.cos((floor + 1 - 500) / 60) - low);
  }
  let wind = 0, gravity = 0;
  function interceptableSupply() { return null; }
  reset('Highlands');
  const narrow = (slot, t) => {
    units[0].t = t;
    impact({x:320,y:400,w:gun(units[0],slot)[4],slot});
    return [ground(320)-400, terrain.filter(y=>y>400).length];
  };
  const [railDepth, railWidth] = narrow(0,0);
  reset('Highlands');
  const [busterDepth, busterWidth] = narrow(4,2);
  assert.ok(busterDepth > railDepth && busterWidth < railWidth);
  reset('Highlands');
  const torpedo = {x:300,y:398,vx:8,vy:5,age:10,w:4,slot:4,mechanic:'burrow'};
  assert.equal(step(torpedo),true);
  assert.equal(effects.length,0);
  const entry = torpedo.x;
  for(let i=0;i<7;i++) assert.equal(step(torpedo),true);
  assert.equal(step(torpedo),false);
  assert.ok(torpedo.x > entry && torpedo.y > 400 && effects[0].groundImpact);
  reset('Highlands');
  units[0].t=3;
  const flak = {x:555,y:368,vx:0,vy:8,age:10,w:1,slot:4,mechanic:'flak'};
  assert.equal(step(flak),false);
  assert.equal(flak.y,374);
  assert.equal(flak.fragmentHits.length,5);
  assert.ok(units[1].hp < 200);
  assert.ok(terrain.every(y=>y===400));
  reset('Highlands');
  units[0].t=4;
  units.push({...units[1],x:528});
  impact({x:507,y:375,w:3,slot:4});
  assert.equal(effects[0].arcTargets.length,2);
  reset('Highlands');
  units[0].t=5;
  impact({x:535,y:375,w:4,slot:4});
  assert.equal(units[1].x,512);
  terrain[513]=420;
  pullTowardImpact(units[1],535);
  assert.equal(units[1].x,512);
  assert.equal(checkedNames.size, 25);
`);
console.log('25 weapon profiles checked across seven biomes for direct damage, splash, and excavation.');
