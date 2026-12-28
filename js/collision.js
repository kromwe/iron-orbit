'use strict';

const mechSpriteHeight = 104;
// Coordinates measured on the trimmed transparent Longbow production layers.
const longbowFit=Object.freeze({width:854,height:1006,socket:[480,328],muzzleLength:92});
const mechSpriteWidths = [[522,652],[369,472],[394,490],[longbowFit.width,longbowFit.height],[354,496],[405,497]]
  .map(([width, height]) => mechSpriteHeight * width / height);

// Torso/armor and two leg sections, traced in percentage coordinates on the original right-facing art.
const chassisSections = [
  [[[19,14],[38,6],[57,5],[73,14],[79,25],[87,40],[86,53],[72,59],[52,60],[32,55],[15,51],[10,39]], [[26,57],[48,56],[48,66],[37,84],[36,94],[33,98],[6,98],[11,89],[15,77]], [[55,56],[75,57],[83,66],[81,77],[94,94],[94,98],[56,98],[56,89],[62,80],[56,69]]],
  [[[16,13],[48,6],[67,11],[82,23],[78,39],[60,53],[37,49],[11,32]], [[31,52],[49,57],[45,72],[37,97],[15,96],[17,74]], [[62,52],[75,54],[82,72],[91,94],[85,99],[58,93],[57,70]]],
  [[[19,8],[40,4],[60,12],[82,16],[82,37],[73,50],[52,59],[25,52],[14,30]], [[29,56],[52,55],[47,73],[39,96],[7,96],[10,84],[18,67]], [[58,55],[78,55],[86,73],[96,91],[89,96],[59,91],[53,70]]],
  [[[0,23],[18,18],[34,17],[40,14],[67,13],[67,23],[74,30],[75,43],[57,48],[51,53],[31,51],[12,44],[4,34]], [[19,47],[48,50],[47,62],[39,72],[24,85],[32,99],[2,99],[8,89],[10,68]], [[48,49],[63,52],[86,64],[82,76],[86,86],[99,99],[63,99],[58,91],[67,78],[49,68]]],
  [[[28,16],[47,14],[56,7],[68,13],[76,26],[83,38],[73,48],[61,55],[45,53],[26,42],[23,31]], [[31,58],[51,53],[49,67],[38,79],[36,96],[17,94],[19,79]], [[63,56],[77,52],[85,63],[79,74],[92,88],[94,95],[71,92],[60,74]]],
  [[[21,14],[40,8],[56,14],[65,25],[74,35],[77,45],[91,50],[77,59],[42,60],[16,49],[8,31]], [[25,57],[51,53],[49,73],[46,98],[3,98],[4,82],[13,68]], [[58,57],[79,57],[84,70],[97,92],[90,99],[55,99],[54,77]]],
];

// Convex pieces keep the narrow-phase segment clipping inexpensive. Leg gaps remain empty.
function convexHull(points) {
  const sorted = [...points].sort(([x, y], [a, b]) => x - a || y - b);
  const half = order => {
    const hull = [];
    for (const point of order) {
      while (hull.length >= 2) {
        const [a, b] = hull.slice(-2);
        if ((b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]) > 0) break;
        hull.pop();
      }
      hull.push(point);
    }
    return hull.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

const mechHitPieces = chassisSections.map((sections, type) => sections.map(section =>
  convexHull(section).map(([x, y]) => [(x / 100 - .5) * mechSpriteWidths[type], (y / 100 - 1) * mechSpriteHeight])));

function collisionBodies() {
  const mission = typeof missionState !== 'undefined' && missionState;
  const mechs = units.filter((unit, index) => unit.hp > 0 && (!mission || index !== 1)).map(unit => unit.objectiveObject&&typeof campaignMissionObjectBody==='function'?campaignMissionObjectBody(unit):typeof groundVehicle==='function'&&groundVehicle(unit) ? groundVehicleBody(unit) :
    typeof quadMech==='function'&&quadMech(unit)?quadCollisionBody(unit):
    typeof heavyMech==='function'&&heavyMech(unit)?heavyCollisionBody(unit):
    typeof isEnforcer==='function'&&isEnforcer(unit)?enforcerCollisionBody(unit):
    typeof isJackal==='function'&&isJackal(unit)?jackalCollisionBody(unit):
    typeof isStalker==='function'&&isStalker(unit)?stalkerCollisionBody(unit):({
    unit, x: unit.x, y: typeof mechBaseY==='function'?mechBaseY(unit):ground(unit.x), facing: aimFacing(unit, unit.angle), type: unit.t, scale:mission && unit===units[0] ? fortressMechScale : 1,
  }));
  const bodies=mission ? mechs.concat(structureBodies()) : mechs;
  const aircraft=typeof aircraftCollisionBody==='function'&&aircraftCollisionBody();
  if(aircraft)bodies.push(aircraft);
  return bodies;
}

function collisionBodyIntersectsBand(body,left,right) {
  const scale=body.facing*(body.scale||1);
  return (body.pieces||mechHitPieces[body.type]).some(polygon=>{
    let min=Infinity,max=-Infinity;
    for(const [x] of polygon){
      const worldX=body.x+x*scale;
      min=Math.min(min,worldX);
      max=Math.max(max,worldX);
    }
    // Preserve inclusive contact when adding and subtracting the beam radius
    // round a fractional art-derived hull coordinate in opposite directions.
    return min<=right+1e-8&&max>=left-1e-8;
  });
}

function segmentBoxTime(x, y, dx, dy, left, top, right, bottom, limit) {
  let enter = 0, exit = limit;
  if (!dx) {
    if (x < left || x > right) return Infinity;
  } else {
    const a = (left - x) / dx, b = (right - x) / dx;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  }
  if (!dy) {
    if (y < top || y > bottom) return Infinity;
  } else {
    const a = (top - y) / dy, b = (bottom - y) / dy;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  }
  return enter <= exit ? enter : Infinity;
}

function segmentPolygonTime(x, y, dx, dy, polygon, limit) {
  let enter = 0, exit = limit;
  let [ax, ay] = polygon[polygon.length - 1];
  for (const [bx, by] of polygon) {
    const ex = bx - ax, ey = by - ay;
    const side = ex * (y - ay) - ey * (x - ax);
    const change = ex * dy - ey * dx;
    if (change > 0) enter = Math.max(enter, -side / change);
    else if (change < 0) exit = Math.min(exit, -side / change);
    else if (side < 0) return Infinity;
    if (enter > exit) return Infinity;
    ax = bx;
    ay = by;
  }
  return enter;
}

function terrainContactTime(x, y, dx, dy, limit) {
  let gap = y - ground(x);
  if (gap >= 0) return 0;
  if (!dx) return dy > 0 && -gap / dy <= limit ? -gap / dy : Infinity;

  const direction = dx > 0 ? 1 : -1;
  let column = direction > 0 ? Math.floor(x) + 1 : Math.ceil(x) - 1;
  let previous = 0;
  while (previous < limit) {
    const time = Math.min(limit, (column - x) / dx);
    const nextGap = y + dy * time - ground(x + dx * time);
    if (nextGap >= 0) return previous + (time - previous) * -gap / (nextGap - gap);
    previous = time;
    gap = nextGap;
    column += direction;
  }
  return Infinity;
}

function projectileBoundaryTime(fromX, dx) {
  return dx > 0 ? (W - fromX) / dx : dx < 0 ? -fromX / dx : Infinity;
}

function traceProjectile(s, fromX, fromY, shooter, bodies, terrainTop = -Infinity, aircraft = null) {
  const dx = s.x - fromX, dy = s.y - fromY;
  const boundary = projectileBoundaryTime(fromX, dx);
  const limit = Math.min(1, boundary);
  if (limit < 0) return null;

  let kind, unit, structure;
  let time = s.age > projectileTuning.maxAge || Math.max(fromY, fromY + dy * limit) < terrainTop
    ? Infinity : terrainContactTime(fromX, fromY, dx, dy, limit);
  if (time !== Infinity) kind = 'terrain';

  const foundation = typeof modularFortressFoundation === 'undefined' ? null : modularFortressFoundation;
  if (foundation && s.age <= projectileTuning.maxAge) {
    const contact = segmentBoxTime(fromX,fromY,dx,dy,foundation.start,fortressDeck,
      foundation.end,fortressFoundationBottom(),limit);
    if (contact < time) {
      time = contact;
      kind = 'foundation';
    }
  }

  if (s.age <= projectileTuning.maxAge) {
    const minX = Math.min(fromX, s.x), maxX = Math.max(fromX, s.x);
    const minY = Math.min(fromY, s.y), maxY = Math.max(fromY, s.y);
    for (const body of bodies) {
      if (s.age <= 5 && (body.unit && body.unit === shooter || s.installationShot && body.structure?.id === s.defenseId)) continue;
      const geometry = body.projectileGeometry ?? body;
      const scale = geometry.scale || 1;
      if (geometry.bounds) {
        const bounds = geometry.bounds;
        if (maxX < bounds.minX || minX > bounds.maxX || maxY < bounds.minY || minY > bounds.maxY) continue;
      } else {
        const halfWidth = (body.width || mechSpriteWidths[body.type]) * scale / 2;
        if (maxX < body.x - halfWidth || minX > body.x + halfWidth ||
            maxY < body.y - (body.height || mechSpriteHeight) * scale || minY > body.y) continue;
      }
      const localX = (fromX - geometry.x) * geometry.facing / scale;
      const localDX = dx * geometry.facing / scale;
      for (const polygon of (geometry.pieces || mechHitPieces[body.type])) {
        const candidate = segmentPolygonTime(localX, (fromY - geometry.y) / scale, localDX, dy / scale, polygon, Math.min(time, limit));
        if (candidate < time) {
          time = candidate;
          unit = body.unit;
          structure = body.structure;
          kind = structure ? 'structure' : 'mech';
        }
      }
    }
  }
  if (aircraft) {
    const intercept = segmentBoxTime(fromX, fromY, dx, dy, aircraft.x - 78, aircraft.y - 23,
      aircraft.x + 78, aircraft.y + 23, limit);
    if (intercept < time) {
      time = intercept;
      kind = 'supply';
      unit = null;
      structure = null;
    }
  }

  if (!kind) return null;
  const hit = {kind, unit, x: fromX + dx * time, y: fromY + dy * time};
  if (structure) hit.structure = structure;
  return hit;
}

const showCollisionGeometry = new URLSearchParams(location.search).get('debugCollision') === '1';

function drawCollisionGeometry() {
  if (!showCollisionGeometry) return;
  g.save();
  g.strokeStyle = '#55f4ea';
  g.fillStyle = '#55f4ea22';
  g.lineWidth = 1.5;
  for (const target of collisionBodies()) {
    const body=target.projectileGeometry??target;
    g.save();
    g.translate(body.x, body.y);
    g.scale(body.facing * (body.scale || 1), body.scale || 1);
    for (const polygon of (body.pieces || mechHitPieces[body.type])) {
      g.beginPath();
      polygon.forEach(([x,y], i) => i ? g.lineTo(x,y) : g.moveTo(x,y));
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.restore();
  }
  g.restore();
}
