'use strict';

const foundationStages = ['foundation', 'foundation-light', 'foundation-moderate', 'foundation-heavy', 'foundation-heavy', 'foundation-heavy'];
const foundationMarkLimit = 36;
const foundationHeight = 81;
let foundationCache;
let fortressShieldCollapse = null;
const fortressVictoryTicks = 300;
const fortressVictoryBlasts = [
  [0,'command',77], [61,'radar',42], [80,'turretA',46], [100,'shield',54],
  [122,'power',52], [140,'turretB',45], [158,'artillery',58], [180,'command',146]
];
let fortressVictoryStart = null;
let activeFortressVictoryBlasts = fortressVictoryBlasts;
let shieldGeometry;
let shieldGeometryKey;
const shieldRipples = [];
const fortressBursts = [];

function resetFortressVisuals() {
  shieldGeometry = undefined;
  shieldGeometryKey = undefined;
  fortressShieldCollapse = null;
  fortressVictoryStart = null;
  activeFortressVictoryBlasts = fortressVictoryBlasts;
  shieldRipples.length = 0;
  fortressBursts.length = 0;
  foundationCache = undefined;
}

function mechVisualTime() {
  return typeof mechVisualTick === 'number' ? mechVisualTick : 0;
}

function foundationBounds() {
  const {platformStart, platformEnd} = missionDefinition().layout;
  const foundation = modularFortressFoundation;
  if (foundation) return {x:Math.floor(foundation.artStart),y:foundation.top,
    width:Math.ceil(foundation.artEnd)-Math.floor(foundation.artStart),
    height:Math.ceil(fortressFoundationPack.nativeHeightPx*fortressFoundationScale)};
  return {x:platformStart,y:fortressDeck-7,width:platformEnd-platformStart,height:foundationHeight};
}

function fortressFoundationBottom() {
  return modularFortressFoundation?.bottom ?? fortressDeck - 7 + foundationHeight - 6;
}

function foundationDamageStage() {
  if (!fortressHP('command')) return 5;
  let current = 0, maximum = 0;
  for (const part of fortressStructures()) {
    current += fortressHP(part.id);
    maximum += fortressMaxHealth(part);
  }
  const ratio = current / maximum;
  return ratio === 1 ? 0 : ratio > .75 ? 1 : ratio > .50 ? 2 : ratio > .25 ? 3 : 4;
}

function markFoundation(x, y, size) {
  const {x:left, y:top, width, height} = foundationBounds();
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < left || x > left + width || y < top - 3 || y > top + height) return;
  const marks = missionState.marks;
  const mark = [Math.round(x), Math.round(clamp(y, top + 6, top + height - 6)), Math.round(clamp(size, 14, 66))];
  if (marks.length >= foundationMarkLimit) marks.shift();
  marks.push(mark);
  if (foundationCache) foundationCache.dirty = true;
}

function restoreFoundationMarks(marks) {
  if (!Array.isArray(marks)) return;
  for (const entry of marks.slice(-foundationMarkLimit)) {
    if (Array.isArray(entry) && entry.length === 3 && entry.every(Number.isFinite)) markFoundation(...entry);
  }
}

function paintModularFoundation(ctx, stage, bounds) {
  const foundation = modularFortressFoundation;
  const pack = fortressFoundationPack;
  const severe = stage >= 3;
  foundation.tiles.forEach((tile,index) => {
    const center = pack.modules[tile.id].role === 'center';
    const damaged = center && (severe || index % 3 < stage);
    const image = fortressArt.get(damaged ? (severe ? 'center-severe' : 'center-damaged') : tile.id);
    const start = Math.round(tile.x-bounds.x);
    const width = Math.round(tile.x+tile.width-bounds.x)-start;
    if (!image?.naturalWidth) {
      ctx.fillStyle = '#393640';
      ctx.fillRect(start,fortressDeck-bounds.y,width,foundation.bottom-fortressDeck);
      return;
    }
    const capTrim = fortressFoundationCapTrim[tile.id] ?? 0;
    const sourceWidth = center ? Math.min(image.naturalWidth,tile.width/fortressFoundationScale) :
      image.naturalWidth-capTrim;
    const inset = center ? (image.naturalWidth-sourceWidth)/2 : (tile.id==='right-end' ? capTrim : 0);
    ctx.drawImage(image,inset,0,sourceWidth,image.naturalHeight,start,0,width,
      pack.nativeHeightPx*fortressFoundationScale);
  });
}

function drawFoundationFactionMark(factionId) {
  const faction = phase3Forces.faction(factionId);
  if (!faction) return;
  const foundation = modularFortressFoundation;
  const center = foundation.tiles[foundation.centerTile+1];
  const anchor = fortressFoundationPack.modules['center-reinforced'].insigniaAnchor;
  const height = fortressFoundationPack.nativeHeightPx*fortressFoundationScale;
  const size = Math.min(center.width*anchor.maxWidthFraction,height*anchor.maxHeightFraction);
  g.save();
  g.translate(center.x+center.width*anchor.x-size/2,foundation.top+height*anchor.y-size/2);
  g.scale(size/24,size/24);
  drawFactionInsignia(g,faction,faction.palette.accent);
  g.restore();
}

function paintFoundation(stage, bounds) {
  if (!foundationCache) {
    const layer = document.createElement('canvas');
    layer.width = bounds.width;
    layer.height = bounds.height;
    foundationCache = {layer, ctx:layer.getContext('2d'), stage:-1, dirty:true};
  }
  const {layer, ctx} = foundationCache;
  const faction=fortressFactionId();
  if (foundationCache.dirty || foundationCache.stage !== stage || foundationCache.faction !== faction) {
    ctx.clearRect(0, 0, layer.width, layer.height);
    if (modularFortressFoundation) paintModularFoundation(ctx,stage,bounds);
    else withFactionLivery(faction,()=>paintFactionLayer(ctx,fortressArt.get(foundationStages[stage]),
      'cloth',0,0,layer.width,layer.height),'foundation');
    ctx.globalCompositeOperation = 'source-atop';
    const decal = fortressArt.get('foundation-impact');
    for (const [x,y,size] of missionState.marks) {
      ctx.drawImage(decal, x - bounds.x - size/2, y - bounds.y - size/2, size, size);
    }
    if (stage === 5) {
      ctx.drawImage(decal, layer.width/2 - 82, 14, 97, 70);
      ctx.drawImage(decal, layer.width/2 - 13, 6, 113, 78);
    }
    ctx.globalCompositeOperation = 'source-over';
    foundationCache.dirty = false;
    foundationCache.stage = stage;
    foundationCache.faction = faction;
  }
  g.drawImage(layer, bounds.x, bounds.y);
  if (modularFortressFoundation) drawFoundationFactionMark(faction);
}

function startFortressVictory() {
  if (fortressVictoryStart !== null) return;
  fortressVictoryStart = mechVisualTime();
  if (missionState?.plan) {
    const disabled=fortressStructures().filter(part=>part.id!=='command'&&fortressHP(part.id)===0);
    activeFortressVictoryBlasts = [[0,'command',77],
      ...disabled.map((part,index)=>[62+index*19,part.id,Math.min(58,part.width*.63)]),
      [180,'command',146]];
  }
  fortressAiming = null;
  cancelAI();
  missionEvents.clear();
  systemsFailures.clear();
  missionWarning = false;
  resetAtmosphere(true);
  playWeaponSound(weaponProfiles['Rail Mortar'], 'impact');
}

function fortressVictoryAnimating() {
  return fortressVictoryStart !== null && mechVisualTime() - fortressVictoryStart < fortressVictoryTicks;
}

function fortressSceneryWrecked() {
  return fortressHP('command') === 0 && units[0].hp > 0 &&
    (fortressVictoryStart === null || mechVisualTime() - fortressVictoryStart >= 180);
}

function tickFortressVisuals() {
  if (paused) return;
  const tick = mechVisualTime();
  while (shieldRipples.length && tick - shieldRipples[0].tick >= 30) shieldRipples.shift();
  while (fortressBursts.length && tick - fortressBursts[0].tick >= 38) fortressBursts.shift();
  if (fortressVictoryStart === null) return;
  const age = tick - fortressVictoryStart;
  if (age === fortressVictoryTicks) resultScreen();
  const blast = activeFortressVictoryBlasts.find(([time]) => time === age);
  if (blast && age > 0) playWeaponSound(weaponProfiles['Rail Mortar'], 'impact');
}

function recordShieldRipple(x, y, contact = false) {
  if (shieldRipples.length === 8) shieldRipples.shift();
  shieldRipples.push({x,y,contact,tick:mechVisualTime()});
}

function recordFortressBurst(part) {
  if (fortressBursts.length === 7) fortressBursts.shift();
  fortressBursts.push({part,tick:mechVisualTime()});
}

function fortressShieldGeometry(bounds, frames, deck) {
  const y = bounds.y + bounds.height;
  const left = Math.max(deck?.start ?? -Infinity,Math.min(bounds.x,...frames.map(frame=>frame.x))-22);
  const right = Math.min(deck?.end ?? Infinity,Math.max(bounds.x+bounds.width,...frames.map(frame=>frame.x+frame.width))+22);
  const x = (left + right) / 2;
  const rx = (right - left) / 2;
  const ry = y - Math.min(...frames.map(frame => frame.y)) + 17;
  const supports = [bounds, ...frames].map(frame => {
    const start = frame.x - 8;
    const end = frame.x + frame.width + 8;
    return {start,end,rise:y - frame.y + 11,
      leftFalloff:clamp(start-left,1,80), rightFalloff:clamp(right-end,1,80)};
  });
  // Fit the shoulders locally. An outer barrel can extend just its side of the dome.
  const requirements = Array.from({length:161}, (_, i) => {
    if (i === 0 || i === 160) return 0;
    const column = left + rx * i / 80;
    const ratio = (column - x) / rx;
    let rise = ry * Math.sqrt(1 - ratio ** 2);
    for (const support of supports) {
      const distance = column < support.start ? (support.start - column) / support.leftFalloff :
        column > support.end ? (column - support.end) / support.rightFalloff : 0;
      if (distance >= 1) continue;
      const needed = support.rise * Math.sqrt(1 - distance ** 2);
      const blend = Math.max(0, 11 - Math.abs(rise - needed)) / 11;
      rise = Math.max(rise, needed) + blend * blend * 2.75;
    }
    return rise;
  });
  const crown = requirements.reduce((points, rise, column) => {
    while (points.length >= 2) {
      const [a,b] = points.slice(-2);
      if ((b.rise - a.rise) * (column - b.column) > (rise - b.rise) * (b.column - a.column)) break;
      points.pop();
    }
    points.push({column,rise});
    return points;
  }, []);
  let segment = 0;
  const roof = requirements.map((_, column) => {
    while (column > crown[segment + 1].column) segment++;
    const [a,b] = crown.slice(segment, segment + 2);
    return a.rise + (b.rise - a.rise) * (column - a.column) / (b.column - a.column);
  });
  const heights = roof.map((rise, i) => {
    const radius = Math.min(5, i, roof.length - 1 - i);
    const samples = roof.slice(i - radius, i + radius + 1);
    const average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    const rounding = 29 * Math.sin(Math.PI * i / 160) ** 2;
    return Math.max(requirements[i], Math.min(rise, average + 2)) + rounding;
  });
  return {x,y,rx,ry:Math.max(...heights),heights};
}

function shieldDomePoint(dome, angle, width = 1, height = 1) {
  const ratio = Math.cos(angle);
  const index = (ratio + 1) * (dome.heights.length - 1) / 2;
  const base = Math.floor(index);
  const rise = dome.heights[base] + ((dome.heights[base + 1] ?? dome.heights[base]) - dome.heights[base]) * (index - base);
  return [dome.x + dome.rx * ratio * width, dome.y - rise * height];
}

function fortressShieldFrames(part) {
  const state=fortressPartArtState(part);
  const frame=fortressModuleFrame(part,state,fortressDeck);
  const mounts=missionState.modules.nodes[part.id].mounts;
  const weapons=part.rule.rig && state!=='destroyed' ? [[part,mounts]] :
    part.id==='command'&&missionState.modules.commandDefense&&state!=='destroyed' ?
      Object.values(fortressCommandWeapons).map(weapon=>[weapon,1]) : [];
  const corners=weapons.flatMap(([weapon,mask])=>{
    const [min,max]=fortressFiringRange(weapon);
    return Array.from({length:Math.ceil((max-min)/4)+1},(_,i)=>Math.min(max,min+i*4)).flatMap(angle=>{
      const rig=weapon.donor?{members:[commandDefensePose(weapon,angle,0,1,frame)]}:
        registeredTurretPose(weapon,state,frame,angle);
      if (rig) return rig.members.flatMap((member,index)=>mask&(1<<index)?
        [0,member.size[0]].flatMap(x=>[0,member.size[1]].map(y=>registeredTurretPoint(member,x,y))):[]);
      return weapon.rule.muzzles.flatMap((_,index)=>{
        if (!(mask&(1<<index))) return [];
        const muzzle=fortressMuzzle(weapon,angle,index);
        return [[muzzle.x-5,muzzle.y-5],[muzzle.x+5,muzzle.y+5]];
      });
    });
  });
  if (!corners.length) return frame;
  const x=Math.min(frame.x,...corners.map(point=>point[0]));
  const y=Math.min(frame.y,...corners.map(point=>point[1]));
  return {x,y,width:Math.max(frame.x+frame.width,...corners.map(point=>point[0]))-x};
}

function fortressDome(bounds) {
  const parts=fortressStructures();
  const plan=missionState?.plan;
  if (shieldGeometry&&(!plan||!fortressShielded())) return shieldGeometry;
  const protectedParts=plan ? parts.filter(part=>fortressHP(part.id)>0&&fortressPartShielded(part)) : [];
  const key=plan ? protectedParts.map(part=>part.id+':'+fortressPartArtState(part)+':'+
    missionState.modules.nodes[part.id].mounts).join()+'|'+Boolean(missionState.modules.commandDefense) : '';
  if (shieldGeometry&&key===shieldGeometryKey) return shieldGeometry;
  const frames = (protectedParts.length?protectedParts:parts).map(part=>plan ? fortressShieldFrames(part) : [
      fortressFrame(part), fortressFrame(part, {naturalWidth:part.wreckSource[0],naturalHeight:part.wreckSource[1]})
  ]).flat();
  let deck=plan?modularFortressFoundation:null;
  if (missionState?.layoutOrder) {
    const left=Math.min(...frames.map(frame=>frame.x));
    const right=Math.max(...frames.map(frame=>frame.x+frame.width));
    bounds=plan ? {x:left,y:fortressDeck,width:right-left,height:0} : {...bounds,x:left,width:right-left};
    const generator=protectedParts.length&&parts.find(part=>part.rule.role==='shield');
    if (generator&&deck) {
      const frame=fortressFrame(generator);
      deck={...deck};
      if(frame.x+frame.width<left-8)deck.start=Math.max(deck.start,frame.x+frame.width+2);
      if(frame.x>right+8)deck.end=Math.min(deck.end,frame.x-2);
    }
  }
  shieldGeometry=fortressShieldGeometry(bounds,frames,deck);
  shieldGeometryKey=key;
  if (missionState?.layoutOrder) missionState.shield=shieldGeometry;
  return shieldGeometry;
}

const shieldRoofSegments = 72;

function fortressShieldContact(dome, fromX, fromY, toX, toY) {
  if (Math.max(fromX,toX)<dome.x-dome.rx || Math.min(fromX,toX)>dome.x+dome.rx ||
      Math.max(fromY,toY)<dome.y-dome.ry || Math.min(fromY,toY)>dome.y) return null;
  const dx=toX-fromX, dy=toY-fromY;
  let [ax,ay]=shieldDomePoint(dome,Math.PI);
  let first=Infinity;
  for(let i=1;i<=shieldRoofSegments;i++) {
    const [bx,by]=shieldDomePoint(dome,Math.PI+Math.PI*i/shieldRoofSegments);
    const sx=bx-ax, sy=by-ay;
    const cross=dx*sy-dy*sx;
    if (Math.abs(cross)>1e-8) {
      const t=((ax-fromX)*sy-(ay-fromY)*sx)/cross;
      const u=((ax-fromX)*dy-(ay-fromY)*dx)/cross;
      if(t>=0&&t<=1&&u>=0&&u<=1) first=Math.min(first,t);
    }
    ax=bx;ay=by;
  }
  return Number.isFinite(first)?{x:fromX+dx*first,y:fromY+dy*first}:null;
}

const shieldVisualCache = new WeakMap();
const shieldCollapseTicks = 32;
const fortressShieldStyle = {
  wash:[[0,'#76eaff19'],[.45,'#57d9f90c'],[1,'#4ac9fa03']],
  rim:[[7,'#68dfff16'],[3,'#76e8ff37'],[1,'#b6f7ff78']],
  lattice:.10
};

function shieldVisualGeometry(dome) {
  let surface=shieldVisualCache.get(dome);
  if (surface) return surface;
  const roof=Array.from({length:shieldRoofSegments+1},(_,i)=>
    shieldDomePoint(dome,Math.PI+Math.PI*i/shieldRoofSegments));
  const path=typeof Path2D==='function' ? new Path2D() : null;
  if (path) {
    roof.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));
    path.closePath();
  }
  const rim=typeof Path2D==='function' ? new Path2D() : null;
  if(rim)roof.forEach(([x,y],i)=>i?rim.lineTo(x,y):rim.moveTo(x,y));
  surface={roof,path,rim,cells:[],lattice:null};
  shieldVisualCache.set(dome,surface);
  for (let row=0;row<7;row++) {
    for (let col=0;col<25;col++) {
      const u=-.96+.08*col+(row%2)*.04;
      const v=.075+.135*row;
      if (Math.abs(u)>.96) continue;
      const center=shieldSurfacePoint(dome,u,v);
      const corners=Array.from({length:6},(_,i)=>{
        const angle=Math.PI/6+i*Math.PI/3;
        return shieldSurfacePoint(dome,u+.046*Math.cos(angle),v+.09*Math.sin(angle));
      });
      surface.cells.push({center,corners});
    }
  }
  if (typeof Path2D==='function') {
    surface.lattice=new Path2D();
    for (const cell of surface.cells) shieldCellPath(surface.lattice,cell);
  }
  return surface;
}

function shieldRoofY(dome, x) {
  const {roof}=shieldVisualGeometry(dome);
  let left=0,right=roof.length-1;
  while (right-left>1) {
    const mid=(left+right)>>>1;
    if(roof[mid][0]<x) left=mid;
    else right=mid;
  }
  const [ax,ay]=roof[left], [bx,by]=roof[right];
  return ay+(by-ay)*clamp((x-ax)/(bx-ax),0,1);
}

// Bow the front surface outwards while keeping the rim and centre fixed.
// The adaptive roof supplies the vertical extent at the projected column.
function shieldSurfacePoint(dome,u,v) {
  u=clamp(u,-1,1);
  v=clamp(v,0,1);
  const bulge=.42*(1-u*u)*Math.sin(Math.PI*v);
  const x=dome.x+dome.rx*u*(1+bulge);
  return [x,dome.y+(shieldRoofY(dome,x)-dome.y)*v];
}

function shieldSurfaceAnchor(dome,x,y) {
  const u=clamp((x-dome.x)/dome.rx,-1,1);
  const v=clamp((dome.y-y)/Math.max(1,dome.y-shieldRoofY(dome,x)),0,1);
  let left=-1,right=1;
  for(let i=0;i<12;i++) {
    const mid=(left+right)/2;
    if(shieldSurfacePoint(dome,mid,v)[0]<x) left=mid;
    else right=mid;
  }
  return [v===1||v===0?u:(left+right)/2,v];
}

function shieldCellPath(path,cell) {
  for(let i=0;i<cell.corners.length;i++) {
    const [x,y]=cell.corners[i];
    if(i)path.lineTo(x,y);
    else path.moveTo(x,y);
  }
  path.closePath();
}

function drawShieldLattice(surface,tick,opacity,instability,reduced) {
  g.globalAlpha=opacity*(fortressShieldStyle.lattice+.035*instability);
  g.strokeStyle='#80c6ea';
  g.lineWidth=.65;
  if(surface.lattice)g.stroke(surface.lattice);
  else {
    g.beginPath();
    for(const cell of surface.cells)shieldCellPath(g,cell);
    g.stroke();
  }
  if(reduced) return;
  const phase=tick%110;
  const index=Math.floor(tick/110);
  for(let i=0;i<3;i++) {
    const cell=surface.cells[(index*37+i*13)%surface.cells.length];
    g.globalAlpha=opacity*(.10+.12*instability)*Math.sin(Math.PI*phase/110)**3;
    g.fillStyle='#63cdff';
    g.beginPath();
    shieldCellPath(g,cell);
    g.fill();
  }
}

function drawShieldImpact(dome,surface,ripple,tick,opacity,reduced) {
  const age=tick-ripple.tick;
  const progress=clamp(age/30,0,1);
  const flash=(1-progress)**3;
  const [u,v]=shieldSurfaceAnchor(dome,ripple.x,ripple.y);
  if(ripple.contact || reduced) {
    const size=12+age*.7;
    const light=g.createRadialGradient(ripple.x,ripple.y,0,ripple.x,ripple.y,size);
    light.addColorStop(0,'#e9fbff');
    light.addColorStop(.34,'#66d9ffad');
    light.addColorStop(1,'#268af000');
    g.globalAlpha=opacity*flash*(ripple.contact ? .9 : .18);
    g.fillStyle=light;
    g.fillRect(ripple.x-size,ripple.y-size,2*size,2*size);
  }
  if(reduced) return;
  g.strokeStyle='#adf0ff';
  g.fillStyle='#79dbff';
  if(ripple.contact && age<15) {
    g.beginPath();
    for(const cell of surface.cells) {
      const [x,y]=cell.center;
      if((x-ripple.x)**2+(y-ripple.y)**2<1300) shieldCellPath(g,cell);
    }
    g.globalAlpha=opacity*flash*.55;
    g.fill();
  }
  for(let ring=0;ring<2;ring++) {
    const expansion=clamp((age-ring*6)/30,0,1);
    if(expansion<=0) continue;
    const radius=6+expansion*66;
    g.globalAlpha=opacity*(1-progress)**1.5*(ripple.contact ? .82 : .29);
    g.lineWidth=ring?1:2;
    g.beginPath();
    let previousInside=false;
    for(let i=0;i<=32;i++) {
      const angle=i*Math.PI/16;
      const nextU=u+Math.cos(angle)*radius/dome.rx;
      const nextV=v+Math.sin(angle)*radius/dome.ry;
      const inside=Math.abs(nextU)<=1 && nextV>=0 && nextV<=1;
      if(inside) {
        const [x,y]=shieldSurfacePoint(dome,nextU,nextV);
        if(previousInside)g.lineTo(x,y);
        else g.moveTo(x,y);
      }
      previousInside=inside;
    }
    g.stroke();
  }
}

function drawShieldDischarge(dome,age,opacity) {
  const progress=age/shieldCollapseTicks;
  const {cells}=shieldVisualGeometry(dome);
  g.strokeStyle='#b7f1ff';
  g.lineWidth=1.5;
  g.globalAlpha=opacity*(1-progress)*.65;
  g.beginPath();
  for(let i=0;i<18;i++)shieldCellPath(g,cells[(i*37+Math.floor(progress*8))%cells.length]);
  g.stroke();
  g.fillStyle='#9fe2ff';
  for(let i=0;i<28;i++) {
    const u=Math.sin(i*19.7)*(.28+progress*.65);
    const v=.93-progress*(.32+.51*(i%7)/6);
    const [x,y]=shieldSurfacePoint(dome,u,v);
    g.globalAlpha=opacity*(.25+.55*(i%4)/3);
    g.fillRect(x,y,1+i%3,1+(i%2));
  }
}

function drawFortressShield(bounds) {
  const intact=!fortressSceneryWrecked() && fortressShielded();
  const reduced=windMotionReduced();
  const tick=mechVisualTime();
  const age=fortressShieldCollapse===null?Infinity:tick-fortressShieldCollapse;
  const collapse=!intact&&!reduced&&age>=0&&age<shieldCollapseTicks;
  if(!intact&&!collapse) return;

  const dome=fortressDome(bounds);
  const {x,y,rx,ry}=dome;
  const surface=shieldVisualGeometry(dome);
  const opacity=collapse?(1-age/shieldCollapseTicks)**1.2:1;
  const shield=fortressStructures().find(part=>part.id==='shield');
  const instability=shield?1-clamp(fortressHP('shield')/fortressMaxHealth(shield),0,1):0;

  g.save();
  if(surface.path)g.clip(surface.path);
  else {
    g.beginPath();
    surface.roof.forEach(([px,py],i)=>i?g.lineTo(px,py):g.moveTo(px,py));
    g.closePath();
    g.clip();
  }
  const shade=g.createLinearGradient(0,y-ry,0,y);
  for(const [position,color] of fortressShieldStyle.wash)shade.addColorStop(position,color);
  g.globalAlpha=opacity;
  g.fillStyle=shade;
  g.fillRect(x-rx,y-ry,2*rx,ry);
  drawShieldLattice(surface,tick,opacity,instability,reduced);
  for(const ripple of shieldRipples)drawShieldImpact(dome,surface,ripple,tick,opacity,reduced);
  if(collapse) drawShieldDischarge(dome,age,opacity);
  g.restore();
  g.save();
  g.globalAlpha=opacity;
  if(!surface.rim) {
    g.beginPath();
    surface.roof.forEach(([px,py],i)=>i?g.lineTo(px,py):g.moveTo(px,py));
  }
  for(const [width,color] of fortressShieldStyle.rim) {
    const fade=g.createLinearGradient(0,y-ry,0,y);
    fade.addColorStop(0,color);
    fade.addColorStop(.72,color);
    fade.addColorStop(1,'#6bdbff00');
    g.strokeStyle=fade;
    g.lineWidth=width;
    if(surface.rim)g.stroke(surface.rim);
    else g.stroke();
  }
  g.restore();
}

function drawFoundationArc(x, y, tick, color) {
  if (tick % 48 > 8) return;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(x - 12, y + 1);
  g.lineTo(x - 5, y - 5);
  g.lineTo(x + 1, y + 2);
  g.lineTo(x + 8, y - 7);
  g.lineTo(x + 13, y - 2);
  g.stroke();
  g.restore();
}

function drawFortressWear(stage, bounds) {
  const reduced = windMotionReduced();
  const tick = reduced ? 0 : mechVisualTime();
  const wrecked = fortressSceneryWrecked();
  const online = !wrecked && fortressHP('power') > 0;
  g.save();
  g.fillStyle = online ? '#ffd27f' : '#823c28';
  for (let i = 0; i < 6; i++) {
    g.globalAlpha = online ? (stage < 2 ? .67 : .22 + .43 * Math.abs(Math.sin(tick * .21 + i * 17))) :
      (i % 2 ? .06 : .18 + .08 * Math.sin(tick * .2 + i));
    g.fillRect(bounds.x + 39 + i * (bounds.width - 85) / 5, bounds.y + 23, 5, 2);
  }
  g.restore();
  if (reduced) return;

  for (const [i, part] of fortressStructures().entries()) {
    const ratio = wrecked ? 0 : fortressHP(part.id) / fortressMaxHealth(part);
    if (ratio === 1 && (stage < 3 || i % 2)) continue;
    const center = fortressDamageCenter(part);
    const local = part.id === 'shield' || part.id === 'radar' || part.id === 'power';
    const phase = tick + i * 19;
    if (local || ratio < .4 || stage >= 2) {
      drawFoundationArc(center.x + 9, center.y + 4, phase, part.id === 'shield' ? '#72cfff' : '#f5d5a8');
    }
    const level = ratio === 0 ? (part.id === 'radar' || part.id === 'shield' ? 3 : 4) :
      ratio < .28 ? 3 : ratio < .65 || stage >= 3 ? 2 : 1;
    if (level >= 2) drawWearPlume({t:i}, level, center.x - 6, center.y + 8, level >= 4 ? .74 : .61);
    if (stage >= 3 && i % 2 === 0) {
      drawWearPlume({t:i + 7}, stage >= 4 ? 3 : 2, center.x + 12, bounds.y + 18, .54);
    }
  }
  for (const {part,tick:started} of fortressBursts) {
    const age = tick - started - 8;
    if (age < 0 || age >= 30) continue;
    const {x,y} = fortressDamageCenter(part);
    impactFX({x:x + 8,y:y + 13,age,life:30,w:1,r:24,profile:weaponProfiles['Rail Mortar']});
  }
}

// Bake turbulent lobes once at twice their logical resolution for both cinematics.
const victoryFireTextures = [];
const cinematicSmokeTextures = [];

function victoryFireTexture(variant) {
  return victoryFireTextures[variant] ??= bakeCinematicPlume(variant, false);
}

function cinematicSmokeTexture(variant) {
  return cinematicSmokeTextures[variant] ??= bakeCinematicPlume(variant, true);
}

function bakeCinematicPlume(variant, smoke) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.scale(2,2);
  for (let i = 0; i < 38; i++) {
    const seed = variant * 103 + i * 13;
    const detail = i >= 16;
    const x = 64 + (hash(seed) - .5) * (detail ? 87 : 66);
    const y = 66 + (hash(seed + 1) - .5) * (detail ? 68 : 58);
    const r = detail ? 5 + hash(seed + 2) * 12 : 17 + hash(seed + 2) * 19;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate((hash(seed+4)-.5)*Math.PI);
    ctx.scale(.65+hash(seed+5)*.68,.71+hash(seed+6)*.56);
    const plume = ctx.createRadialGradient(-r*.22,-r*.13,0,0,0,r);
    if (smoke) {
      plume.addColorStop(0,detail ? '#75617952' : '#292b3cb0');
      plume.addColorStop(.52,'#4545576b');
      plume.addColorStop(1,'#51526400');
    } else {
      plume.addColorStop(0,detail ? '#ffc75b84' : i%5 ? '#ffda81' : '#fffce9');
      plume.addColorStop(.36,detail ? '#ffb04466' : '#ffbe4ff0');
      plume.addColorStop(.68,'#e4572299');
      plume.addColorStop(1,'#951e0900');
    }
    ctx.fillStyle = plume;
    ctx.fillRect(-r,-r,r*2,r*2);
    ctx.restore();
  }
  return canvas;
}

function drawFortressVictory() {
  if (!fortressVictoryAnimating()) return;
  const age = mechVisualTime() - fortressVictoryStart;
  const reduced = windMotionReduced();
  for (const [time,id,r] of activeFortressVictoryBlasts) {
    const phase = age - time;
    if (phase < 0 || phase >= 94) continue;
    const part=fortressStructures().find(component=>component.id===id);
    if (!part) continue;
    const center=fortressDamageCenter(part);
    const x=center.x,y=r>100?fortressDeck+45:center.y;
    const size = r * (reduced ? .65 : 1) * (.48 + .52 * Math.min(1,phase / 13));
    g.save();
    if (!reduced && hasAtmosphericWind(biome) && phase >= 17) {
      const smokeAge = phase - 17;
      g.globalAlpha = .68 * Math.sin(Math.PI * smokeAge / 77);
      const spread = size * (1.1 + smokeAge / 90);
      for (let i = 0; i < 3; i++) {
        g.drawImage(cinematicSmokeTexture(i),x + (i - 1.5) * spread * .55 + wind * smokeAge * 12,
          y - spread / 2 - smokeAge * (.55 + i * .17),spread,spread);
      }
    }
    if (phase < 19) {
      g.globalCompositeOperation = 'screen';
      g.globalAlpha = (1-phase/19)*(reduced ? .44 : .82);
      drawEffectLight('#ff9e45',x,y,size*1.6,size*1.3);
      g.globalCompositeOperation = 'source-over';
    }
    if (phase < 49) {
      g.globalAlpha = (reduced ? .65 : 1) * (1 - phase / 49) ** .65;
      const variant = Math.floor(time / 17) % 4;
      g.drawImage(victoryFireTexture(variant),x-size*1.2,y-size*1.25,size*2.4,size*2.4);
      if (!reduced) {
        g.globalAlpha *= .66;
        const lobe = size * (.68 + phase / 125);
        g.drawImage(victoryFireTexture((variant + 1) % 4),x-lobe*.69,y-lobe*1.62,lobe*1.85,lobe*1.85);
        if (r > 100 && phase > 9) {
          g.globalAlpha *= .74;
          g.drawImage(victoryFireTexture((variant + 2)%4),x-lobe*1.78,y-lobe*1.5,lobe*2.65,lobe*2.3);
        }
      }
    }
    if (!reduced && phase < 54) {
      g.globalAlpha = .76 * (1 - phase / 54);
      g.strokeStyle = '#ffe8a6';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(x,y,r*(.33+phase/37),r*(.13+phase/115),0,0,Math.PI*2);
      g.stroke();
    }
    if (!reduced && hasAtmosphericWind(biome) && phase < 62) {
      g.globalAlpha = .34 * (1 - phase / 62);
      const width = r * (.6 + phase / 28);
      for (const side of [-1,1]) {
        g.drawImage(wearTexture('light',1),x + side * (width + phase * .7) - width / 2,
          Math.min(y + r*.36,fortressDeck + 45) - width*.15,width,width*.32);
      }
    }
    g.restore();
    if (reduced || phase >= 54) continue;
    g.save();
    g.globalAlpha = (1 - phase / 54) * .86;
    for (let i = 0; i < 14; i++) {
      const seed = time + 7 * i;
      const dx = (hash(seed) - .5) * r * .12;
      const dy = 2 + hash(seed + 1) * 5.5;
      g.fillStyle = i % 3 ? '#fff0a1' : '#ff782c';
      g.fillRect(x + dx * phase, y - dy * phase + phase ** 2 * .12, i % 3 ? 2 : 5, 2);
    }
    g.restore();
  }
  if (!reduced && age < 60) {
    g.save();
    g.globalAlpha = Math.max(0,1 - age / 22) * .34;
    const command=missionState?.plan?fortressStructures().find(part=>part.id==='command'):null;
    g.drawImage(victoryFireTexture(1),command?command.x-112:622,command?fortressFrame(command).y-68:290,224,137);
    g.restore();
    for (let i = 0; i < 6; i++) drawFoundationArc(444 + i * 103, fortressDeck + 19, age + i * 6, '#abedff');
  }
}

function fortressComponentArt(part, intact) {
  return fortressArt.get((part.art || part.id) + (intact ? '-intact' : '-destroyed'));
}

function drawFortressMounts(bounds) {
  g.save();
  const collar = g.createLinearGradient(0, bounds.y - 18, 0, bounds.y + 8);
  collar.addColorStop(0, '#9d8f76');
  collar.addColorStop(.24, '#4f5555');
  collar.addColorStop(.64, '#272d32');
  collar.addColorStop(1, '#776857');
  g.fillStyle = collar;
  g.strokeStyle = '#594b42';
  g.lineWidth = 1;
  g.fillRect(bounds.x + 17, bounds.y - 1, bounds.width - 34, 11);
  const {layer} = foundationCache;
  g.drawImage(layer, 20, 0, layer.width - 40, 10,
    bounds.x + 17, bounds.y - 1, bounds.width - 34, 13);
  for (const part of fortressStructures()) {
    const width = part.width * (part.attack ? .59 : .67);
    const top = fortressDeck - (part.mount || 0) - 5;
    const left = part.x - width / 2;
    g.fillStyle = collar;
    g.beginPath();
    g.moveTo(left - 6, bounds.y + 14);
    g.lineTo(left, top);
    g.lineTo(left + width, top);
    g.lineTo(left + width + 6, bounds.y + 14);
    g.closePath();
    g.fill();
    g.stroke();
    g.save();
    g.clip();
    g.globalAlpha = .72;
    g.drawImage(layer, Math.max(0, left - bounds.x), 2, width, 12,
      left - 4, top, width + 8, bounds.y + 14 - top);
    g.restore();
    g.fillStyle = fortressHP(part.id) ? '#af956a' : '#524743';
    for (const side of [.13,.87]) g.fillRect(left + width * side, bounds.y + 3, 3, 2);
  }
  g.restore();
}

const fortressWeaponArt = new Map();

function prepareFortressWeaponArt(part, image) {
  const layers = ['barrel','housing'].map(kind => {
    const layer=document.createElement('canvas');
    layer.width=image.naturalWidth;
    layer.height=image.naturalHeight;
    const ctx=layer.getContext('2d');
    if(kind==='housing')ctx.drawImage(image,0,0);
    ctx.beginPath();
    part.attack.cut.forEach(([x,y],index)=>index?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();
    if(kind==='barrel'){
      ctx.clip();
      ctx.drawImage(image,0,0);
    }else{
      ctx.globalCompositeOperation='destination-out';
      ctx.fill();
    }
    return layer;
  });
  fortressWeaponArt.set(part.id,layers);
}

function drawFortressWeapon(part, frame, pose) {
  const [upper,pedestal] = fortressWeaponArt.get(part.id);
  const transform=fortressWeaponTransform(part,pose.angle);
  const radians = pose.angle * Math.PI / 180;
  const age = mechVisualTime() - pose.fired;
  const firing = age >= 0 && age < 14;
  const recoil = firing && age > 0 && !windMotionReduced() ?
    (part.id === 'artillery' ? 4 : 2.6) * Math.sin(Math.PI * age / 14) : 0;
  const [px,py] = part.attack.joint;

  g.save();
  g.translate(frame.x * 2 + frame.width,0);
  g.scale(-1,1);
  paintFactionLayer(g,pedestal,'structure',frame.x,frame.y,frame.width,frame.height);
  g.restore();

  g.save();
  g.transform(transform.a,transform.b,transform.c,transform.d,
    transform.x-Math.cos(radians)*recoil,transform.y+Math.sin(radians)*recoil);
  paintFactionLayer(g,upper,'upper',-px,-py);
  g.restore();
  if (firing) {
    const muzzle = fortressMuzzle(part,pose.angle);
    muzzle.x -= muzzle.dx * recoil;
    muzzle.y -= muzzle.dy * recoil;
    drawWeaponDischarge({muzzle,age,profile:weaponProfiles['Rail Mortar']});
  }
}

function drawFortress() {
  const bounds = foundationBounds();
  const stage = foundationDamageStage();
  const wrecked = fortressSceneryWrecked();
  g.save();
  if (fortressVictoryAnimating() && !windMotionReduced()) {
    const age = mechVisualTime() - fortressVictoryStart;
    if (age >= 60 && age < 234) g.translate(Math.sin(age * 1.8) * 2, Math.cos(age * 2.4));
  }
  if (missionState.plan) {
    paintFoundation(stage,bounds);
    drawFortressWear(stage,bounds);
    for (const part of fortressStructures()) drawModularFortressInstallation(part);
    drawFortressShield(bounds);
    drawModularFortressThreat();
    g.restore();
    return;
  }
  for (const part of fortressStructures()) {
    const intact = !wrecked && fortressHP(part.id) > 0;
    const image = fortressComponentArt(part, intact);
    const frame = fortressFrame(part, intact ? null : image);
    const pose = intact && part.attack && fortressWeaponPose(part);
    const burst = !intact && !wrecked && !windMotionReduced() && fortressBursts.find(entry=>entry.part===part);
    const age = burst ? mechVisualTime() - burst.tick : 38;
    g.save();
    if (age < 21) g.translate(Math.sin(age*1.8)*5*(1-age/21),Math.cos(age*2)*2*(1-age/21));
    if (pose) {
      withFactionLivery(fortressFactionId(),()=>drawFortressWeapon(part,frame,pose),part.id);
      g.restore();
      continue;
    }
    g.save();
    if (part.attack) {
      g.translate(2 * frame.x + frame.width, 0);
      g.scale(-1, 1);
    }
    withFactionLivery(fortressFactionId(),()=>{
      paintFactionLayer(g,image,intact?'structure':'wreck',frame.x,frame.y,frame.width,frame.height);
    },part.id);
    if(part.id==='command')withFactionLivery(fortressFactionId(),()=>{
      const cloth=factionPaintedSprite(g,image,'cloth',[0,0,image.naturalWidth,image.naturalHeight]);
      if(cloth)g.drawImage(cloth,frame.x,frame.y,frame.width,frame.height);
    },intact?'command':'command-wreck');
    g.restore();
    g.restore();
    if(!intact&&part.attack&&(!burst||age>=21)&&typeof drawWreckCombustion==='function')
      drawWreckCombustion(g,frame.x+frame.width*.5,frame.y+frame.height*.68,Math.min(39,frame.width*.33));
  }
  paintFoundation(stage, bounds);
  drawFortressMounts(bounds);
  drawFortressWear(stage, bounds);
  drawFortressShield(bounds);
  g.restore();
}

function modularWeaponRecoil(age,motion) {
  return motion&&age>0&&age<10?Math.sin(Math.PI*age/10)*3.2:0;
}

function modularBarrelSpritePose(part,frame,angle,member,recoil=0) {
  const barrel=fortressBarrelArt[part.type].barrels[member];
  const pivot=modularWeaponPose(part,frame,angle,recoil,member);
  const [u,v]=part.rule.muzzles[member];
  const [muzzleX,muzzleY]=modularWeaponPoint(pivot,frame.width*u,frame.height*v);
  const x=muzzleX-pivot.x,y=muzzleY-pivot.y;
  const dx=barrel.tip[0]-barrel.pin[0],dy=barrel.tip[1]-barrel.pin[1];
  return {x:pivot.x,y:pivot.y,rotation:Math.atan2(y,x)-Math.atan2(dy,dx),
    scale:Math.hypot(x,y)/Math.hypot(dx,dy),muzzleX,muzzleY};
}

function modularMountRecoil(part,pose,tick,motion,member){
  const slot=fortressTurretRegistration[part.type]?.paired?
    Math.min((pose.members?.length??0)-1,Math.floor((tick-pose.fired)/11)):pose.members?.indexOf(member)??-1;
  return slot>=0?modularWeaponRecoil(tick-pose.fired-slot*11,motion):0;
}

function drawRegisteredTurret(part,frame,pose,state,assets,tick,motion,mounts){
  const rig=registeredTurretPose(part,state,frame,pose.angle);
  const housing=assets?.[rig.housing.name]?.image;
  if(!housing?.complete||!housing.naturalWidth||
      rig.members.some(member=>!assets[member.name]?.image?.complete||!assets[member.name].image.naturalWidth))return false;
  function drawHousing(){
    const {x,y,size}=rig.housing;
    g.drawImage(housing,x,y,size[0]*rig.scale,size[1]*rig.scale);
  }
  if(!rig.behind)drawHousing();
  rig.members.forEach((member,index)=>{
    if(!(mounts&(1<<index))||rig.paired&&mounts===3&&index>0)return;
    const recoil=modularMountRecoil(part,pose,tick,motion,index);
    const radians=pose.angle*Math.PI/180;
    g.save();
    g.translate(member.x-Math.cos(radians)*recoil,member.y+Math.sin(radians)*recoil);
    g.rotate(member.rotation);
    g.scale(member.scale,member.scale);
    g.translate(-member.pin[0],-member.pin[1]);
    if(rig.paired&&mounts!==3){
      g.beginPath();
      g.rect(0,index===0?0:rig.split,member.size[0],index===0?rig.split:member.size[1]-rig.split);
      g.rect(member.size[0]*.83,0,member.size[0]*.17,member.size[1]);
      g.clip();
    }
    g.drawImage(assets[member.name].image,0,0);
    g.restore();
  });
  if(rig.behind)drawHousing();
  return true;
}

function drawModularFortressRig(part,frame,pose,state,assets,tick,motion,mounts) {
  if(fortressTurretRegistration[part.type])return drawRegisteredTurret(part,frame,pose,state,assets,tick,motion,mounts);
  const rig=fortressBarrelArt[part.type];
  const body=assets?.[rig.body]?.image;
  if(!body?.complete||!body.naturalWidth||rig.barrels.some(barrel=>
    !assets[barrel.part]?.image?.complete||!assets[barrel.part].image.naturalWidth))return false;
  const {px,py}=modularWeaponPose(part,frame,part.rule.rig.bearing);
  const scale=(frame.height-4*frame.height/body.naturalHeight-py)/(rig.floor-rig.pin[1]);
  const drawHousing=()=>{
    g.drawImage(body,frame.x+px-rig.pin[0]*scale,frame.y+py-rig.pin[1]*scale,
      body.naturalWidth*scale,body.naturalHeight*scale);
    const damaged=assets.damaged?.image;
    if(state==='damaged'&&damaged?.complete&&damaged.naturalWidth){
      const [x,y,width,height]=rig.damage;
      g.drawImage(damaged,x*damaged.naturalWidth,y*damaged.naturalHeight,
        width*damaged.naturalWidth,height*damaged.naturalHeight,
        frame.x+x*frame.width,frame.y+y*frame.height,width*frame.width,height*frame.height);
    }
  };
  if(!rig.bodyFront)drawHousing();
  rig.barrels.forEach((barrel,member)=>{
    if(!(mounts&(1<<member)))return;
    const damageArt=state==='damaged'&&assets[barrel.damaged]?.image;
    const image=damageArt?.complete&&damageArt.naturalWidth?damageArt:assets[barrel.part].image;
    const salvo=pose.members?.indexOf(member)??-1;
    const recoil=salvo<0?0:modularWeaponRecoil(tick-pose.fired-salvo*11,motion);
    const transform=modularBarrelSpritePose(part,frame,pose.angle,member,recoil);
    const width=barrel.cut??image.naturalWidth;
    g.save();
    g.translate(transform.x,transform.y);
    g.rotate(transform.rotation);
    g.scale(transform.scale,transform.scale);
    g.drawImage(image,0,0,width,image.naturalHeight,-barrel.pin[0],-barrel.pin[1],width,image.naturalHeight);
    g.restore();
  });
  if(rig.bodyFront)drawHousing();
  return true;
}

function paintBattlefieldStructure(part,frame,state,assets,image,{pose,tick,motion,online,fireAge=Infinity,mounts=3}) {
  const assembled=part.rule.rig&&state!=='destroyed'&&
    drawModularFortressRig(part,frame,pose,state,assets,tick,motion,mounts);
  if (!assembled&&image&&!(online&&motion&&(drawFortressInstallationDoors(part,frame,state,assets,fireAge) ||
    drawFortressInstallationMotion(part,frame,state,assets,image)))) g.drawImage(image,frame.x,frame.y,frame.width,frame.height);
}

function drawCommandDefense(tick,motion) {
  if(!missionState.modules.commandDefense)return;
  for(const part of Object.values(fortressCommandWeapons)) {
    const pose=fortressWeaponPose(part);
    const extension=pose.revealed!==undefined&&motion?clamp((tick-pose.revealed)/16,0,1):1;
    const elapsed=tick-(pose.fired??-Infinity);
    const shot=Math.min(part.burst-1,Math.floor(elapsed/(part.spacing||1)));
    const age=elapsed-shot*part.spacing;
    const recoil=modularWeaponRecoil(age,motion);
    const mount=commandDefensePose(part,pose.angle,recoil,extension);
    const image=modularFortressArt.get(part.donor)?.[mount.key]?.image;
    if(image?.complete&&image.naturalWidth) {
      g.save();
      g.globalAlpha=extension;
      g.translate(mount.x,mount.y);
      g.rotate(mount.rotation);
      g.scale(mount.scale,mount.scale);
      const [width,height]=mount.size;
      g.drawImage(image,0,0,width,height,-mount.pin[0],-mount.pin[1],width,height);
      g.restore();
    }
    if(age>=0&&age<14) {
      const [x,y]=registeredTurretPoint(mount,...mount.tip);
      const angle=pose.angle*Math.PI/180;
      drawWeaponDischarge({muzzle:{x,y,dx:Math.cos(angle),dy:-Math.sin(angle)},age,
        profile:weaponProfiles[part.weapon]});
    }
  }
}

function drawModularFortressInstallation(part) {
  const state=fortressPartArtState(part);
  const assets=modularFortressArt.get(part.type);
  const selected=assets?.[state]?.image;
  const intact=assets?.operational?.image;
  const fallback=state==='damaged'&&intact?.complete&&intact.naturalWidth;
  const image=selected?.complete&&selected.naturalWidth?selected:fallback?intact:null;
  const frame=fortressFrame(part,null,image===intact?'operational':state);
  const online=state!=='destroyed'&&fortressPartOperational(part);
  const tick=mechVisualTime();
  const motion=!windMotionReduced();
  const pose=part.attack&&fortressWeaponPose(part);
  const fireAge=pose?.fired===undefined?Infinity:tick-pose.fired;
  if (state==='destroyed') {
    const burst=fortressBursts.find(entry=>entry.part===part);
    const age=burst&&motion?tick-burst.tick:38;
    const transition=Math.min(1,age/18);
    const damaged=assets?.damaged?.image;
    if (transition<1&&damaged?.complete&&damaged.naturalWidth) {
      const before=fortressFrame(part,null,'damaged');
      const drop=before.height*.19*transition**2;
      g.save();
      g.beginPath();
      g.rect(before.x,before.y,before.width,fortressDeck-before.y+1);
      g.clip();
      g.globalAlpha=1-transition;
      paintBattlefieldStructure(part,{...before,y:before.y+drop},'damaged',assets,damaged,{
        pose,tick,motion:false,online:false,mounts:missionState.modules.nodes[part.id].mounts
      });
      g.restore();
    }
    if (image) {
      g.save();
      g.globalAlpha=transition;
      g.drawImage(image,frame.x,frame.y,frame.width,frame.height);
      g.restore();
    }
    if (transition>.6&&typeof drawWreckCombustion==='function')
      drawWreckCombustion(g,part.x,frame.y+frame.height*.57,Math.min(27,frame.width*.25));
    return;
  }
  paintBattlefieldStructure(part,frame,state,assets,image,{pose,tick,motion,online,fireAge,mounts:missionState.modules.nodes[part.id].mounts});
  if (state==='damaged'&&typeof drawComponentCombustion==='function')
    drawComponentCombustion(g,part.x+frame.width*.12,frame.y+frame.height*.59,4,part.x);
  if (part.id==='command') drawCommandDefense(tick,motion);
  if (part.id==='command' && typeof phase3Forces!=='undefined') {
    const faction=phase3Forces.faction(fortressFactionId());
    if (faction) {
      g.save();
      g.translate(part.x-8,frame.y+frame.height*.59);
      g.scale(.66,.66);
      drawFactionInsignia(g,faction,faction.palette.accent);
      g.restore();
    }
  }
  const profile=part.rule.weapon&&weaponProfiles[part.rule.weapon];
  if (pose?.fired!==undefined) {
    pose.members.forEach((member,index)=>{
      const age=tick-pose.fired-index*11;
      if (age>=0&&age<14) drawWeaponDischarge({muzzle:fortressMuzzle(part,pose.angle,member,part.rule.rig?modularMountRecoil(part,pose,tick,motion,member):0),age,profile});
    });
  }
  if (!online) return;
  if (missionState.modules.nodes[part.id].barrier) {
    g.save();
    g.fillStyle='#72e5ff1e';
    g.strokeStyle='#a2ecff38';
    g.lineWidth=1;
    g.beginPath();
    g.ellipse(part.x,fortressDeck,frame.width*.55,frame.height*1.12,0,Math.PI,2*Math.PI);
    g.closePath();
    g.fill();
    g.stroke();
    g.clip();
    g.strokeStyle='#9eeaff24';
    for(let row=0;row<Math.ceil(frame.height/9);row++){
      for(let col=-4;col<=4;col++){
        g.beginPath();
        for(let corner=0;corner<=6;corner++){
          const angle=corner*Math.PI/3;
          const x=part.x+col*14+row%2*7+5.5*Math.cos(angle);
          const y=fortressDeck-row*9+5.5*Math.sin(angle);
          corner?g.lineTo(x,y):g.moveTo(x,y);
        }
        g.stroke();
      }
    }
    g.restore();
  }
  const impact=fortressLocalShieldImpacts.get(part);
  const impactAge=impact?tick-impact.tick:Infinity;
  if (impactAge<23) {
    const radius=5+impactAge*1.2;
    g.save();
    g.globalCompositeOperation='screen';
    g.globalAlpha=1-impactAge/23;
    const flash=g.createRadialGradient(impact.x,impact.y,0,impact.x,impact.y,radius);
    flash.addColorStop(0,'#dffcff');
    flash.addColorStop(.32,'#7adfffaa');
    flash.addColorStop(1,'#62dafe00');
    g.fillStyle=flash;
    g.fillRect(impact.x-radius,impact.y-radius,radius*2,radius*2);
    g.restore();
  }
  const charging=fortressAiming?.part===part && part.rule.windup;
  const colour=charging?profile.color:part.rule.role==='ew'?'#c8a7ff':'#8df4ff';
  const pulse=motion?(.58+.25*Math.sin(tick*.048+part.x)):.72;
  const indicator={
    radar:[.77,.16],comms:[.54,.034],power:[.56,.34],shield:[.50,.51],repair:[.78,.4],
    ammo:[.61,.38],ew:[.55,.55],orbital:[.51,.183],hangar:[.62,.344],fuel:[.73,.56],command:[.51,.78]
  };
  const [x,y]=charging?part.rule.muzzles[0]:indicator[part.rule.role]??[.52,.42];
  const radius=charging?9+fortressAiming.age*.13:7;
  g.save();
  g.globalCompositeOperation='screen';
  g.globalAlpha=pulse;
  const {x:px,y:py}=charging?fortressMuzzle(part,pose.angle):{x:frame.x+frame.width*x,y:frame.y+frame.height*y};
  const glow=g.createRadialGradient(px,py,0,px,py,radius);
  glow.addColorStop(0,colour);
  glow.addColorStop(1,colour+'00');
  g.fillStyle=glow;
  g.fillRect(px-radius,py-radius,radius*2,radius*2);
  g.restore();
}

function drawModularFortressThreat() {
  const warning=missionState.modules.orbital;
  if (!warning) return;
  const x=warning.x,y=ground(x);
  const opacity=windMotionReduced()?.66:.54+.16*Math.sin(mechVisualTime()*.10);
  g.save();
  g.globalAlpha=opacity;
  g.strokeStyle='#ffb477';
  g.lineWidth=1.5;
  g.setLineDash([7,5]);
  g.beginPath();
  for (const edge of [x-orbital.radius,x+orbital.radius]) {
    g.moveTo(edge,100);
    g.lineTo(edge,ground(edge));
  }
  g.stroke();
  g.setLineDash([]);
  g.fillStyle='#ffb477';
  g.textAlign='center';
  g.font='bold 13px monospace';
  g.fillText('ORBITAL TARGET',x,y-8);
  g.restore();
}

function drawFortressInstallationDoors(part,frame,state,assets,fireAge) {
  const rig=fortressDoorRigs[part.type];
  if (!rig||state!=='operational') return false;
  let travel=0;
  if (part.rule.role==='hangar' && typeof aircraftAction!=='undefined' && aircraftAction &&
      aircraftAction.unit.sortieRound===combatRound && !aircraftAction.unit.legs) {
    const age=aircraftAction.age??0;
    travel=clamp(Math.min(age/20,(90-age)/25),0,1);
  } else if (part.rule.role==='ammo') {
    const remaining=missionState?.modules?.nodes[part.id];
    if (remaining&&remaining.ready>missionState.modules.tick) travel=.64;
  } else if (part.type==='buried_missile_silo') {
    if (fortressAiming?.part===part) travel=clamp((fortressAiming.age-10)/36,0,1);
    else if (fireAge>=0&&fireAge<42) travel=clamp((42-fireAge)/33,0,1);
  }
  if (travel<=0) return false;
  const base=assets?.[rig.base]?.image;
  const doors=rig.doors.map(door=>assets?.[door.part]?.image);
  if (![base,...doors].every(asset=>asset?.complete&&asset.naturalWidth)) return false;
  const eased=travel*travel*(3-2*travel);
  g.drawImage(base,frame.x,frame.y,frame.width,frame.height);
  rig.doors.forEach(({box:[u,v,w,h],travel,lift=0},i)=>{
    g.save();
    g.beginPath();
    if (part.rule.role==='ammo') g.rect(frame.x+frame.width*u,frame.y+frame.height*v,frame.width*w,frame.height*h);
    else g.rect(frame.x+frame.width*.12,frame.y,frame.width*.82,frame.height);
    g.clip();
    g.drawImage(doors[i],frame.x+frame.width*(u+travel*eased),frame.y+frame.height*(v+lift*eased),frame.width*w,frame.height*h);
    g.restore();
  });
  return true;
}

function drawFortressInstallationMotion(part,frame,state,assets,intact) {
  const layerKeys=fortressMovingParts[part.type];
  if (state!=='operational'||!layerKeys) return false;
  const layers=layerKeys.map(key=>assets?.[key]?.image);
  if (!layers.every(image=>image?.complete&&image.naturalWidth)) return false;
  const pose=mechVisualTime()*.036+part.x;
  const {x,y,width,height}=frame;
  if (part.rule.role==='power') {
    g.drawImage(intact,x,y,width,height);
    const rx=width*.090,ry=height*.209;
    g.save();
    g.translate(x+width*.156,y+height*.375);
    g.scale(rx,ry);
    g.beginPath();
    g.arc(0,0,1,0,Math.PI*2);
    g.clip();
    g.rotate(pose*.65);
    g.drawImage(layers[0],-1,-1,2,2);
    g.restore();
    return true;
  }
  if (part.rule.role==='radar') {
    g.drawImage(layers[0],x,y+height*.44,width,height*.56);
    g.save();
    g.translate(x+width*.46,y+height*.48);
    g.rotate(Math.sin(pose*.43)*.105);
    g.drawImage(layers[1],-width*.11,-height*.48,width*.51,height*.57);
    g.restore();
    return true;
  }
  const node=missionState?.modules?.nodes[part.id];
  if (!node||node.ready<=missionState.modules.tick||node.reserves===part.rule.reserves) return false;
  g.drawImage(layers[0],x,y,width,height);
  for (const [i,u,v,w,h] of [[1,.395,.51,.266,.33],[2,.819,.51,.077,.33]]){
    g.save();
    g.translate(x+width*(u+w*.18),y+height*(v+h*.81));
    g.rotate(Math.sin(pose+i)*.075);
    g.drawImage(layers[i],-width*w*.18,-height*h*.81,width*w,height*h);
    g.restore();
  }
  return true;
}
