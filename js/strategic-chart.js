'use strict';

const strategicNeutral='#b0cddd';
const strategicLiberated='#91ead1';
const strategicAssetsRoot='./assets/images/strategic/';

function strategyAsset(id) {
  const file=strategicArtFiles[id];
  return file?strategicAssetsRoot+file+'?v='+gameBuild.version:'';
}

function strategyElement(tag,text,className) {
  const element=document.createElement(tag);
  if(text)element.textContent=text;
  if(className)element.className=className;
  return element;
}

function strategyFaction(id) {
  return id?phase3Forces.faction(id==='player'?'iron-orbit':id):undefined;
}

function strategyColor(id) {
  return id==='player'?strategicLiberated:strategyFaction(id)?.palette.accent??strategicNeutral;
}

function strategyInsignia(id,cinematic=false) {
  const faction=strategyFaction(id);
  if(!faction)return null;
  if(faction.insignia?.tactical){
    const image=strategyElement('img','','strategy-insignia');
    image.alt='';
    image.src=cinematic?faction.insignia.cinematic:faction.insignia.tactical;
    return image;
  }
  const icon=strategyElement('canvas','','strategy-insignia');
  icon.width=icon.height=64;
  icon.setAttribute('aria-hidden','true');
  const ctx=icon.getContext('2d');
  ctx.scale(4,4);
  drawFactionInsignia(ctx,faction,faction.palette.accent);
  return icon;
}

function strategyFactionLabel(id,displayName) {
  const label=strategyElement('span',displayName??strategyFaction(id)?.name??(id==='player'?'Player Command':'Independent'),'strategy-faction');
  label.style.setProperty('--faction',strategyColor(id));
  const icon=strategyInsignia(id);
  if(icon)label.prepend(icon);
  return label;
}

function strategyControlLabel(control) {
  if(!control.owner&&control.status==='Contested')return strategyElement('span','Disputed control');
  return strategyFactionLabel(control.owner);
}

function strategyPoliticalControl(worlds,missions=[],completed=[]) {
  const owners=[...new Set(worlds.map(world=>world.owner).filter(Boolean))];
  const ids=new Set(worlds.map(world=>world.id)),finished=new Set(completed);
  const active=new Set();
  for(const mission of missions)if(ids.has(mission.planetId)&&!finished.has(mission.id))
    for(const faction of mission.factions)active.add(faction);
  const hostileOwners=owners.filter(id=>id!=='player');
  const owner=hostileOwners.length===1?hostileOwners[0]:owners.length===1?owners[0]:null;
  for(const id of hostileOwners)active.add(id);
  const status=hostileOwners.length>1||worlds.some(world=>world.contested)?'Contested':
    owner==='player'?'Liberated':owner?
      (worlds.every(world=>world.allied===true)||phase3Forces.relationship('player',owner)==='allied'?'Allied':'Occupied'):'Independent';
  return {owner,status,presence:[...active].filter(id=>id!==owner)};
}

const strategicStellarTypes={
  A:{name:'A-type blue-white star',art:'star-blue-white',scale:1.14,activity:['#a8d1ff',.68,140,24,.32]},
  G:{name:'G-type yellow dwarf',art:'star-yellow-white',scale:1,activity:['#ffcf80',.52,240,30,.45]},
  K:{name:'K-type orange dwarf',art:'star-orange',scale:.88,activity:['#ffae68',.45,275,34,.38]},
  M:{name:'M-type red dwarf',art:'star-red',scale:.70,activity:['#ff7758',.38,315,38,.23]},
  giant:{name:'Orange giant',art:'star-orange',scale:1.34,activity:['#ff9a58',.62,365,42,.54]}
};

function strategyStellarType(system){
  return strategicStellarTypes[system.stellar]??Object.values(strategicStellarTypes)
    .find(type=>type.art===system.star)??strategicStellarTypes.G;
}

function strategySystemStar(star,systemId,index,visit){
  const [color,intensity,rotation,cycle,flare]=star.activity;
  // A separate visual seed leaves orbits, campaign generation and gameplay
  // random streams untouched. Binary partners have independent phases.
  const random=sectorRandom(strategySeed(systemId+'/stellar-activity/'+index));
  const marker=strategyElement('span','','strategy-system-star');
  const surface=strategyElement('img','','strategy-star-surface');
  surface.alt=star.name;
  const style=marker.style;
  style.setProperty('--stellar-color',color);
  style.setProperty('--stellar-intensity',intensity);
  style.setProperty('--stellar-flare',flare);
  style.setProperty('--stellar-rotation',(rotation*(.85+.3*random())).toFixed(2)+'s');
  style.setProperty('--stellar-cycle',(cycle*(.82+.36*random())).toFixed(2)+'s');
  style.setProperty('--stellar-phase',(-cycle*random()).toFixed(2)+'s');
  style.setProperty('--stellar-rotation-phase',(-rotation*random()).toFixed(2)+'s');
  style.setProperty('--stellar-flare-cycle',(cycle*(2.2+random())).toFixed(2)+'s');
  style.setProperty('--stellar-flare-phase',(-cycle*random()*2).toFixed(2)+'s');
  style.setProperty('--stellar-flare-angle',Math.round(random()*360)+'deg');
  if(index%2)style.setProperty('--stellar-turn','-1turn');
  marker.append(surface,strategyElement('i','','strategy-star-activity'));
  strategyImage(surface,strategyAsset(star.art),'',visit);
  return marker;
}

function strategySectorGeography(sector){
  const definition=campaignGalaxy.sectors.find(candidate=>candidate.id===sector.id);
  const fullId=id=>sector.id+'/'+id;
  const systems=new Map((definition?.systems??[]).map(record=>[fullId(record.id),{...record,id:fullId(record.id)}]));
  // Old snapshots retain their mission anchors. The chart can adopt new
  // designations and scenery without rewriting a saved world or mission.
  for(const saved of sector.systems)if(!systems.has(saved.id))systems.set(saved.id,saved);
  const routes=(definition?.routes??[]).map(([from,to])=>[fullId(from),fullId(to)]);
  return {chart:definition?.chart??sector.chart,systems:[...systems.values()],routes};
}

function strategyOrbitPoint(orbit,phase){
  const x=orbit.rx*Math.cos(phase),y=orbit.ry*Math.sin(phase);
  const c=Math.cos(orbit.tilt??0),s=Math.sin(orbit.tilt??0);
  return {x:orbit.x+x*c-y*s,y:orbit.y+x*s+y*c};
}

// Diameters in common chart units. The viewport fits the complete system at one scale.
const strategicBodySizes={star:36,companion:25,terrestrial:11,gasGiant:17,moon:5,asteroid:2.5};

function strategyBodyDiameter(planet){
  const kind=planet.kind==='moon'||planet.kind==='asteroid'?planet.kind:
    planet.celestialClass==='gas-giant'||planet.celestialClass==='ringed'?'gasGiant':'terrestrial';
  return strategicBodySizes[kind]*(.83+(strategySeed(planet.id)%32)/100);
}

function strategySystemFrame(model,width,height,top,bottom){
  const bounds={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
  const include=(x,y,rx,ry)=>{
    bounds.left=Math.min(bounds.left,x-rx);
    bounds.right=Math.max(bounds.right,x+rx);
    bounds.top=Math.min(bounds.top,y-ry);
    bounds.bottom=Math.max(bounds.bottom,y+ry);
  };
  for(const point of [...model.stars,...model.centers])
    include(point.x,point.y,point.radius,point.radius);
  for(const {x,y,rx,ry,tilt} of model.routes){
    const c=Math.cos(tilt),s=Math.sin(tilt);
    include(x,y,Math.hypot(rx*c,ry*s),Math.hypot(rx*s,ry*c));
  }
  const scale=Math.min(width*.83/(bounds.right-bounds.left),
    (bottom-top)/(bounds.bottom-bounds.top));
  return {scale,x:width/2-(bounds.left+bounds.right)*scale/2,
    y:(top+bottom)/2-(bounds.top+bounds.bottom)*scale/2};
}

function strategySystemPositions(sector,system){
  const worlds=sector.planets.filter(planet=>planet.systemId===system.id);
  const random=sectorRandom(strategySeed(system.id));
  const center={x:0,y:0};
  const tilt=(random()-.5)*.65, inclination=.27+random()*.17;
  const stellar=strategyStellarType(system);
  const companion=strategicStellarTypes[system.companion];
  const primaryDiameter=strategicBodySizes.star*stellar.scale;
  const companionDiameter=companion&&strategicBodySizes.companion*companion.scale;
  const stars=[{...stellar,...center,diameter:primaryDiameter,radius:primaryDiameter/2}];
  if(companion){
    const distance=(primaryDiameter+companionDiameter)/2+5;
    stars[0].x=-distance*.35;
    stars[0].y=distance*.14;
    stars.push({...companion,x:distance*.65,y:-distance*.26,
      diameter:companionDiameter,radius:companionDiameter/2});
  }
  const sceneryArt=['desert-ochre','frozen-blue','lunar-gray','volcanic-basalt'];
  const moonArt=['moon-ice','moon-rust','moon-gray'];
  const scenery=Array.from({length:system.scenery??0},(_,index)=>{
    const seed=strategySeed(system.id+'/survey/'+index);
    return {id:system.id+'/survey/'+index,kind:'planet',name:system.name+' '+String.fromCharCode(98+index),decorative:true,
      visual:{seed,portrait:sceneryArt[seed%sceneryArt.length]}};
  });
  const scenicMoons=scenery.filter(world=>world.visual.seed%3!==0).map(world=>({
    id:world.id+'/moon',parentId:world.id,kind:'moon',decorative:true,name:world.name+' I',
    visual:{seed:world.visual.seed,moonPortrait:moonArt[world.visual.seed%moonArt.length]}
  }));
  const worldsById=new Set(worlds.map(world=>world.id));
  const primaries=[...worlds.filter(world=>world.kind!=='moon'||!worldsById.has(world.parentId)),...scenery];
  const centers=[],routes=[];
  const place=(planet,orbit,preferred)=>{
    const diameter=strategyBodyDiameter(planet);
    const radius=diameter*(planet.rings||planet.visual?.rings? .78:.5);
    const phase=planet.orbit?.phase??sectorRandom(strategySeed(planet.id))()*Math.PI*2;
    const aspect=orbit.ry/orbit.rx;
    let best,score=-Infinity;
    for(;;){
      for(let step=0;step<32;step++){
        const point=strategyOrbitPoint(orbit,phase+step*Math.PI/16);
        const clearance=Math.min(...[...stars,...centers].map(other=>
          Math.hypot(point.x-other.x,point.y-other.y)-other.radius-radius));
        if(clearance<5)continue;
        const rank=Math.min(clearance,preferred)-step*.22;
        if(rank>score){best=point;score=rank;}
      }
      if(best)break;
      orbit.rx+=8;
      orbit.ry=orbit.rx*aspect;
    }
    centers.push({planet,...best,diameter,radius});
    routes.push(orbit);
  };
  let previousRadius=0;
  primaries.forEach((planet,index)=>{
    const radius=Math.max(previousRadius+18,planet.orbit?.radius??(40+index*(14+random()*6)));
    const orbit={...center,rx:radius,ry:radius*inclination,tilt};
    const visual=planet.visual??planetVisual(sector,planet);
    place({...planet,visual},orbit,12);
    previousRadius=orbit.rx;
  });
  const moonSlots=new Map();
  const moons=[...worlds.filter(world=>world.kind==='moon'&&worldsById.has(world.parentId)),...scenicMoons];
  for(const planet of moons){
    const parent=centers.find(point=>point.planet.id===planet.parentId);
    if(!parent)continue;
    const slot=moonSlots.get(parent.planet.id)??0;
    moonSlots.set(parent.planet.id,slot+1);
    const radius=planet.orbit?.radius??(parent.radius+8+slot*6+random()*3);
    place(planet,{x:parent.x,y:parent.y,rx:radius,ry:radius*(.65+random()*.30),tilt:tilt-.35},9);
  }
  return {centers,routes,center,stars};
}

function strategyVector(tag,attributes) {
  const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [name,value] of Object.entries(attributes))element.setAttribute(name,value);
  return element;
}

// These tracks follow the luminous arms in the approved galaxy panorama.
const strategyGalaxyArms=[
  [[12,57],[23,65],[38,67],[52,62],[62,51],[60,39],[51,31],[42,34]],
  [[29,30],[38,19],[52,13],[67,15],[81,24],[88,37],[83,52],[75,60]],
  [[47,80],[62,83],[75,73],[80,63],[80,49],[74,40],[69,46]]
];

function strategySeed(id){
  let hash=2166136261;
  for(const char of id)hash=Math.imul(hash^char.charCodeAt(0),16777619);
  return hash>>>0;
}

function strategySpread(view,nodes){
  const positions=[];
  const hasCoordinates=node=>view==='sector'&&Number.isFinite(node.x)&&Number.isFinite(node.y);
  const occupied=nodes.filter(hasCoordinates);
  for(const node of nodes){
    if(hasCoordinates(node)){
      positions.push({x:node.x,y:node.y});
      continue;
    }
    const random=sectorRandom(strategySeed(view+':'+node.id));
    let point,best=-Infinity;
    // Use a stable prefix of destinations so adding new chart entries doesn't
    // move sectors that were already charted.
    for(let attempt=0;attempt<24;attempt++){
      let x,y;
      if(view==='galaxy'){
        const arm=strategyGalaxyArms[Math.floor(random()*strategyGalaxyArms.length)];
        const step=random()*(arm.length-1);
        const [x1,y1]=arm[Math.floor(step)], [x2,y2]=arm[Math.ceil(step)];
        const offset=(random()-.5)*9;
        x=x1+(x2-x1)*(step%1)+offset;
        y=y1+(y2-y1)*(step%1)-offset*.65;
        if(x<31&&y>62)y=62-(y-62)*.55;
      }else{
        x=18+random()*65;
        y=23+random()*42;
      }
      const space=occupied.reduce((distance,other)=>Math.min(distance,Math.hypot(x-other.x,(y-other.y)*.78)),30);
      // Stop once there is room for the markers. Don't push every star onto a regular spacing.
      const score=Math.min(space,view==='galaxy'?12:19)-attempt*.025;
      if(score>best){
        best=score;
        point={x,y};
      }
    }
    positions.push(point);
    occupied.push(point);
  }
  return positions;
}

function strategyDestination(points,origin,dx,dy){
  const direction=Math.hypot(dx,dy);
  if(!origin||!direction)return;
  let next,best=Infinity;
  for(const point of points){
    if(point===origin||!point.available)continue;
    const x=point.x-origin.x,y=point.y-origin.y;
    const distance=Math.hypot(x,y);
    if(distance<1)continue;
    const alignment=(x*dx+y*dy)/(direction*distance);
    if(alignment<.28)continue;
    const score=distance/(alignment*alignment);
    if(score<best){
      best=score;
      next=point;
    }
  }
  return next;
}

let strategyLayout;

function strategyPanBounds(layout){
  return [layout.width*(1-layout.zoom),layout.height*(1-layout.zoom)];
}

function strategyMoveFocus(dx,dy){
  const layout=strategyLayout;
  if(!layout?.points.some(point=>point.available))return false;
  const focused=document.activeElement;
  const origin=layout.points.find(point=>point.element===focused)??
    layout.selected??layout.points.find(point=>point.available);
  const next=strategyDestination(layout.points,origin,dx,dy);
  const aux=typeof $==='function'?$('strategyAux'):null;
  if(aux&&!aux.hidden&&focused===aux){if(dy<-.4)origin.element.focus({preventScroll:true});return true;}
  if(next)next.element.focus({preventScroll:true});
  else if(aux&&!aux.hidden&&dy>.4)aux.focus({preventScroll:true});
  else if(focused!==origin.element)origin.element.focus({preventScroll:true});
  return true;
}

function strategyIntersects(a,b,pad=0){
  return a.x<b.x+b.w+pad&&a.x+a.w+pad>b.x&&a.y<b.y+b.h+pad&&a.y+a.h+pad>b.y;
}

function strategyLineHits(a,b,box){
  let near=0,far=1;
  for(const [axis,size] of [['x','w'],['y','h']]){
    const delta=b[axis]-a[axis];
    if(!delta){
      if(a[axis]<box[axis]||a[axis]>box[axis]+box[size])return false;
      continue;
    }
    const start=(box[axis]-a[axis])/delta,end=(box[axis]+box[size]-a[axis])/delta;
    near=Math.max(near,Math.min(start,end));
    far=Math.min(far,Math.max(start,end));
    if(near>far)return false;
  }
  return true;
}

function strategySelectionScale(point,points,obstacles){
  if(!point.available)return 1;
  // Reserve room for both destinations during the crossfade. This bounds
  // the emphasis on dense charts without moving bodies or click targets.
  let scale=1.225;
  for(const other of points){
    if(other===point)continue;
    const room=Math.hypot(point.x-other.x,point.y-other.y)-point.visualRadius-other.visualRadius-2;
    scale=Math.min(scale,1+room/(point.visualRadius+(other.available?other.visualRadius:0)));
  }
  for(const box of obstacles){
    const dx=Math.max(box.x-point.x,point.x-box.x-box.w,0);
    const dy=Math.max(box.y-point.y,point.y-box.y-box.h,0);
    scale=Math.min(scale,(Math.hypot(dx,dy)-2)/point.visualRadius);
  }
  return Math.max(1,scale);
}

function strategyCaptionBlocked(box,obstacle,padding){
  if(!obstacle.marker)return strategyIntersects(box,obstacle,padding);
  const {x,y,radius}=obstacle.marker;
  const dx=Math.max(box.x-x,x-box.x-box.w,0);
  const dy=Math.max(box.y-y,y-box.y-box.h,0);
  return dx*dx+dy*dy<(radius+padding)**2;
}

function strategyConnectorCrosses(ab, cd) {
  const side=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
  const {a,b}=ab, {a:c,b:d}=cd;
  if(Math.max(a.x,b.x)<Math.min(c.x,d.x)||Math.max(c.x,d.x)<Math.min(a.x,b.x)||
     Math.max(a.y,b.y)<Math.min(c.y,d.y)||Math.max(c.y,d.y)<Math.min(a.y,b.y))return false;
  return side(a,b,c)*side(a,b,d)<=0&&side(c,d,a)*side(c,d,b)<=0;
}

function strategyConnectorBlocked(a,b,obstacle){
  if(!obstacle.marker)return strategyLineHits(a,b,obstacle);
  const {x,y,radius}=obstacle.marker;
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)));
  return Math.hypot(x-a.x-t*dx,y-a.y-t*dy)<radius+1;
}

function strategyLabelCandidate(point,box,occupied,padding=5){
  const {x,y}=point, {x:left,y:top,w,h}=box;
  if(occupied.some(other=>strategyCaptionBlocked(box,other,padding)))return;
  const b={x:Math.max(left,Math.min(x,left+w)),y:Math.max(top,Math.min(y,top+h))};
  const distance=Math.hypot(b.x-x,b.y-y);
  if(distance<(point.labelRadius??point.radius)+5)return;
  const anchor=point.leaderRadius??point.radius;
  const a={x:x+(b.x-x)*anchor/distance,y:y+(b.y-y)*anchor/distance};
  if(occupied.some(other=>other!==point.box&&other!==point.obstacle&&strategyConnectorBlocked(a,b,other)))return;
  return {box,a,b,length:distance-anchor};
}

function strategyNearbyCallouts(point,{w,h},limit,occupied){
  const {x,y}=point,radius=point.labelRadius??point.radius;
  const seen=new Set(), options=[];
  for(const gap of [8,16,28,45,68,99,137,182]){
    const edge=radius+gap;
    for(const [dx,dy] of [[1,0],[-1,0],[0,-1],[0,1],[1,-.5],[-1,-.5],[1,.5],[-1,.5],
      [.42,-1],[-.42,-1],[.42,1],[-.42,1]]){
      const left=Math.round(Math.max(limit.x,Math.min(x+dx*edge-(dx>0?0:dx<0?w:w/2),limit.x+limit.w-w)));
      const top=Math.round(Math.max(limit.y,Math.min(y+dy*edge-(dy<0?h:dy>0?0:h/2),limit.y+limit.h-h)));
      const key=left+','+top;
      if(seen.has(key))continue;
      seen.add(key);
      const candidate=strategyLabelCandidate(point,{x:left,y:top,w,h},occupied);
      if(candidate)options.push(candidate);
    }
  }
  return options.sort((a,b)=>a.length-b.length);
}

function strategyCalloutsConflict(a,b){
  return strategyIntersects(a.box,b.box,4)||strategyLineHits(a.a,a.b,b.box)||
    strategyLineHits(b.a,b.b,a.box)||strategyConnectorCrosses(a,b);
}

function strategyCaptionPosition(point,dimensions,limit,occupied,leaders,scan=false){
  const nearby=strategyNearbyCallouts(point,dimensions,limit,occupied);
  const fit=candidate=>!leaders.some(leader=>strategyCalloutsConflict(candidate,leader));
  const close=nearby.find(fit);
  if(close||!scan)return close;
  const {w,h}=dimensions;
  let nearest;
  for(let y=limit.y;y+h<=limit.y+limit.h;y+=8){
    for(let x=limit.x;x+w<=limit.x+limit.w;x+=10){
      const candidate=strategyLabelCandidate(point,{x,y,w,h},occupied,2);
      if(candidate&&(!nearest||candidate.length<nearest.length)&&fit(candidate))nearest=candidate;
    }
  }
  return nearest;
}

function strategyPackCallouts(points,dimensions,limit,occupied,important,scan){
  const nearby=new Map(points.map(point=>[point,strategyNearbyCallouts(point,dimensions.get(point),limit,occupied)]));
  const rank=(a,b)=>Number(important(b))-Number(important(a));
  const constraints=point=>nearby.get(point).filter(slot=>slot.length<55).length;
  const scarcity=new Map(points.map(point=>[point,constraints(point)]));
  const constrained=[...points].sort((a,b)=>rank(a,b)||scarcity.get(a)-scarcity.get(b));
  const wide=[...points].sort((a,b)=>rank(a,b)||dimensions.get(b).w-dimensions.get(a).w);
  const place=order=>{
    const slots=new Map();
    for(const point of order){
      const result=nearby.get(point).find(candidate=>![...slots.values()].some(slot=>strategyCalloutsConflict(candidate,slot)));
      if(result)slots.set(point,result);
    }
    return slots;
  };
  const score=slots=>[...slots].reduce((sum,[point,slot])=>
    sum+(important(point)?100000:1000)-slot.length*slot.length/300,0);
  let best=place(constrained);
  for(const order of [wide,points,[...points].reverse().sort(rank)]){
    const alternative=place(order);
    if(score(alternative)>score(best))best=alternative;
  }
  // Reassign neighbours around a blocked marker before looking far away.
  for(const point of constrained)if(!best.has(point)){
    let budget=450;
    const relocate=(item,slots,locked,depth)=>{
      if(--budget<0)return;
      for(const candidate of nearby.get(item)){
        const conflicts=[...slots].filter(([,slot])=>strategyCalloutsConflict(candidate,slot));
        if(conflicts.length>depth||conflicts.some(([other])=>locked.has(other)))continue;
        const next=new Map(slots);
        for(const [other] of conflicts)next.delete(other);
        next.set(item,candidate);
        let layout=next;
        for(const [other] of conflicts){
          layout=relocate(other,layout,new Set([...locked,item]),depth-1);
          if(!layout)break;
        }
        if(layout)return layout;
      }
    };
    const rearranged=relocate(point,best,new Set(),3);
    if(rearranged)best=rearranged;
    else if(scan){
      const slot=strategyCaptionPosition(point,dimensions.get(point),limit,occupied,[...best.values()],true);
      if(slot)best.set(point,slot);
    }
  }
  // Release distant placements first so their neighbours can reclaim space.
  for(const [point,slot] of [...best].sort((a,b)=>b[1].length-a[1].length)){
    for(const option of nearby.get(point)){
      if(option.length>=slot.length)break;
      if([...best].some(([other,position])=>other!==point&&strategyCalloutsConflict(option,position)))continue;
      best.set(point,option);
      break;
    }
  }
  return best;
}

function strategyImproveDenseCallouts(slots,dimensions,limit,occupied){
  const length=(point,{box})=>{
    const dx=Math.max(box.x-point.x,point.x-box.x-box.w,0);
    const dy=Math.max(box.y-point.y,point.y-box.y-box.h,0);
    return Math.max(0,Math.hypot(dx,dy)-point.leaderRadius);
  };
  const score=layout=>[...layout].reduce((total,[point,slot])=>
    total+length(point,slot)**2+(slot.blocked?800:0),0);
  const distant=[...slots.keys()].sort((a,b)=>length(b,slots.get(b))-length(a,slots.get(a)));
  if(!distant.length||length(distant[0],slots.get(distant[0]))<110)return slots;
  const options=new Map();
  const nearby=point=>{
    if(options.has(point))return options.get(point);
    const {w,h}=dimensions.get(point), search=270;
    const candidates=[];
    const maxY=Math.min(point.y+search,limit.y+limit.h-h);
    const maxX=Math.min(point.x+search,limit.x+limit.w-w);
    for(let y=Math.max(limit.y,Math.floor(point.y-h-search));y<=maxY;y+=9){
      for(let x=Math.max(limit.x,Math.floor(point.x-w-search));x<=maxX;x+=12){
        const box={x,y,w,h};
        if(occupied.some(other=>strategyCaptionBlocked(box,other,3)))continue;
        const b={x:Math.max(x,Math.min(point.x,x+w)),y:Math.max(y,Math.min(point.y,y+h))};
        const distance=Math.hypot(b.x-point.x,b.y-point.y);
        if(distance<point.labelRadius+5||distance>search)continue;
        const a={x:point.x+(b.x-point.x)*point.leaderRadius/distance,y:point.y+(b.y-point.y)*point.leaderRadius/distance};
        const length=distance-point.leaderRadius;
        const blocked=occupied.some(other=>other!==point.obstacle&&strategyConnectorBlocked(a,b,other));
        candidates.push({box,a,b,length,blocked});
      }
    }
    const result=candidates.sort((a,b)=>a.length+Number(a.blocked)*12-b.length-Number(b.blocked)*12).slice(0,90);
    options.set(point,result);
    return result;
  };
  for(const point of distant){
    if(length(point,slots.get(point))<80)continue;
    let best=slots,bestScore=score(slots),budget=240;
    const move=(item,layout,locked,depth)=>{
      if(--budget<0)return;
      for(const candidate of nearby(item)){
        const conflicts=[...layout].filter(([other,slot])=>other!==item&&strategyIntersects(candidate.box,slot.box,3));
        if(conflicts.length>depth||conflicts.some(([other])=>locked.has(other)))continue;
        const next=new Map(layout);
        for(const [other] of conflicts)next.delete(other);
        next.set(item,candidate);
        let arranged=next;
        for(const [other] of conflicts){
          arranged=move(other,arranged,new Set([...locked,item]),depth-1);
          if(!arranged)break;
        }
        if(locked.size&&arranged)return arranged;
        if(arranged&&score(arranged)<bestScore){
          best=arranged;
          bestScore=score(arranged);
        }
      }
    };
    move(point,slots,new Set(),2);
    slots=best;
  }
  for(const [point,slot] of slots){
    if(slot.blocked===undefined)continue;
    slot.muted=slot.blocked||[...slots].some(([other,position])=>other!==point&&strategyCalloutsConflict(slot,position));
  }
  return slots;
}

function strategyDenseCallout(point,dimensions,limit,occupied,leaders,orbital=false,denseGalaxy=false){
  const {x,y}=point;
  const radius=point.labelRadius??point.radius;
  const anchor=point.leaderRadius??point.radius;
  const {w,h}=dimensions;
  let fallback;
  for(const gap of [17,32,57,87,123,168,220]){
    for(const [dx,dy] of [[1,-.55],[-1,-.55],[1,.55],[-1,.55],[0,-1],[0,1],[1,0],[-1,0],
      [.4,-1],[-.4,-1],[.4,1],[-.4,1]]){
      const edge=radius+gap;
      const left=x+dx*edge-(dx>0?0:dx<0?w:w/2);
      const top=y+dy*edge-(dy<0?h:dy>0?0:h/2);
      const box={x:Math.max(limit.x,Math.min(left,limit.x+limit.w-w)),
        y:Math.max(limit.y,Math.min(top,limit.y+limit.h-h)),w,h};
      if(occupied.some(other=>strategyCaptionBlocked(box,other,6))||
        leaders.some(line=>strategyLineHits(line.a,line.b,box)))continue;
      const b={x:Math.max(box.x,Math.min(x,box.x+w)),y:Math.max(box.y,Math.min(y,box.y+h))};
      const distance=Math.hypot(b.x-x,b.y-y);
      if(distance<radius+6)continue;
      const a={x:x+(b.x-x)*anchor/distance,y:y+(b.y-y)*anchor/distance};
      if(occupied.some(other=>other!==point.box&&other!==point.obstacle&&strategyLineHits(a,b,other))){
        if(orbital)fallback??={box,a,b,muted:true};
        continue;
      }
      return {box,a,b};
    }
  }
  if(fallback||!orbital)return fallback;
  // Dense launch charts can exhaust the nearby callout positions. Find the
  // closest remaining label slot and use a subdued leader across the chart.
  let nearest=Infinity;
  for(const clearance of denseGalaxy?[6,2]:[6]){
    const row=clearance===2?5:12,col=clearance===2?6:16;
    for(let top=limit.y;top+h<=limit.y+limit.h;top+=row){
      for(let left=limit.x;left+w<=limit.x+limit.w;left+=col){
        const box={x:left,y:top,w,h};
        if(occupied.some(other=>strategyCaptionBlocked(box,other,clearance)))continue;
        const crosses=leaders.some(line=>strategyLineHits(line.a,line.b,box));
        if(crosses&&!denseGalaxy)continue;
        const b={x:Math.max(left,Math.min(x,left+w)),y:Math.max(top,Math.min(y,top+h))};
        const distance=Math.hypot(b.x-x,b.y-y);
        const score=distance+(crosses?limit.w:0);
        if(score>=nearest||distance<radius+6)continue;
        nearest=score;
        fallback={box,b,a:{x:x+(b.x-x)*anchor/distance,y:y+(b.y-y)*anchor/distance},muted:true};
      }
    }
    if(fallback)break;
  }
  if(!fallback&&denseGalaxy){
    // A narrow slot between two rectangles can fall between grid samples.
    // Snap to obstacle edges before giving up on a playable callout.
    const clearance=1;
    const xs=[limit.x,limit.x+limit.w-w,...occupied.flatMap(box=>[box.x-w-clearance,box.x+box.w+clearance])];
    const ys=[limit.y,limit.y+limit.h-h,...occupied.flatMap(box=>[box.y-h-clearance,box.y+box.h+clearance])];
    for(const left of xs)for(const top of ys){
      if(left<limit.x||top<limit.y||left+w>limit.x+limit.w||top+h>limit.y+limit.h)continue;
      const box={x:left,y:top,w,h};
      if(occupied.some(other=>strategyCaptionBlocked(box,other,clearance)))continue;
      const b={x:Math.max(left,Math.min(x,left+w)),y:Math.max(top,Math.min(y,top+h))};
      const distance=Math.hypot(b.x-x,b.y-y);
      if(distance>=nearest||distance<radius+6)continue;
      nearest=distance;
      fallback={box,b,a:{x:x+(b.x-x)*anchor/distance,y:y+(b.y-y)*anchor/distance},muted:true};
    }
  }
  return fallback;
}

function strategyDrawLayout(layout){
  const {panel,points,zoom,backgroundFrame:[crop,focusX,focusY]}=layout;
  const width=layout.width=panel.clientWidth,height=layout.height=panel.clientHeight;
  if(!width||!height)return;
  const [minX,minY]=strategyPanBounds(layout);
  if(layout.aimAtSelection&&layout.selected&&zoom>1){
    layout.panX=width*(.5-layout.selected.node.x*zoom/100);
    layout.panY=height*(.45-layout.selected.node.y*zoom/100);
  }
  layout.aimAtSelection=false;
  const panX=layout.panX=Math.min(0,Math.max(minX,layout.panX));
  const panY=layout.panY=Math.min(0,Math.max(minY,layout.panY));
  const unitX=1000/width,unitY=600/height;
  const model=layout.systemModel;
  const orbital=layout.orbitalArt&&strategyOrbitalCover(layout.orbitalArt,width,height);
  const header=panel.querySelector('.strategy-header');
  const intelligence=$('strategyIntel');
  const intelStyle=getComputedStyle(intelligence);
  // Reserve the whole panel envelope. Its contents can change while the
  // plotted positions, clearance and packing order stay fixed.
  const intelHeight=parseFloat(intelStyle.maxHeight);
  intelligence.style.removeProperty('left');
  intelligence.style.removeProperty('bottom');
  const intelBounds={x:intelligence.offsetLeft,y:height-parseFloat(intelStyle.bottom)-intelHeight,
    w:intelligence.offsetWidth,h:intelHeight};
  if(panel.dataset.view==='sector'||panel.dataset.view==='missions'){
    // Pick the panel corner from the whole chart, independent of focus and copy.
    const farX=width-intelBounds.x-intelBounds.w;
    const upperY=header.offsetTop+header.offsetHeight+14;
    const candidates=[
      intelBounds,
      {...intelBounds,x:farX,y:intelBounds.y-34},
      {...intelBounds,y:upperY},
      {...intelBounds,x:farX,y:upperY}
    ];
    const markers=points.map(({node,element,available})=>{
      const radius=element.offsetWidth*.64+8;
      const x=orbital?orbital.x+node.u*orbital.width:node.x*width*zoom/100+panX;
      const y=orbital?orbital.y+node.v*orbital.height:node.y*height*zoom/100+panY;
      return {x:x-radius,y:y-radius,w:2*radius,h:2*radius,available};
    });
    const rank=box=>markers.reduce((sum,marker)=>sum+
      (strategyIntersects(box,marker)?(marker.available?points.length+1:1):0),0);
    const best=candidates.reduce((best,box)=>rank(box)<rank(best)?box:best);
    intelligence.style.left=best.x+'px';
    intelligence.style.bottom=height-best.y-best.h+'px';
    Object.assign(intelBounds,best);
  }
  const frame=model&&strategySystemFrame(model,width,height,header.offsetTop+header.offsetHeight+28,
    Math.min(height*.76,intelBounds.y-16));
  layout.geometry.setAttribute('transform',frame?
    `translate(${frame.x*unitX} ${frame.y*unitY}) scale(${frame.scale*unitX} ${frame.scale*unitY})`:
    `translate(${panX*unitX} ${panY*unitY}) scale(${zoom})`);
  const starElements=panel.querySelectorAll('.strategy-system-star');
  if(frame)model.stars.forEach((star,index)=>{
    const element=starElements[index];
    element.style.left=frame.x+star.x*frame.scale+'px';
    element.style.top=frame.y+star.y*frame.scale+'px';
    element.style.width=element.style.height=star.diameter*frame.scale+'px';
  });
  if(frame)for(const point of points)
    point.element.style.setProperty('--disc',point.node.diameter*frame.scale+'px');
  const sceneX=panX-width*zoom*(crop-1)*focusX/100;
  const sceneY=panY-height*zoom*(crop-1)*focusY/100;
  $('strategyScene').style.transform=zoom*crop===1?'':`translate(${sceneX}px,${sceneY}px) scale(${zoom*crop})`;

  const galaxy=panel.dataset.view==='galaxy';
  panel.removeAttribute('data-compact-callouts');
  const rectangle=element=>({x:element.offsetLeft,y:element.offsetTop,w:element.offsetWidth,h:element.offsetHeight});
  const occupied=[...panel.querySelectorAll('.strategy-header > *, .strategy-footer, .strategy-system-star')]
    .filter(element=>element.offsetWidth).map(element=>{
      const box=rectangle(element);
      if(element.classList.contains('strategy-system-star')){
        box.x-=box.w/2;
        box.y-=box.h/2;
      }else if(element.parentElement===header){
        box.x+=header.offsetLeft;
        box.y+=header.offsetTop;
      }
      return box;
    });
  occupied.push(intelBounds);
  const limit={x:22,y:18,w:width-44,h:height-36};
  const visible=[];
  const diameters=points.map(point=>point.element.offsetWidth);
  for(const [index,point] of points.entries()){
    point.x=orbital?orbital.x+point.node.u*orbital.width:
      frame?frame.x+point.node.x*frame.scale:point.node.x*width*zoom/100+panX;
    point.y=orbital?orbital.y+point.node.v*orbital.height:
      frame?frame.y+point.node.y*frame.scale:point.node.y*height*zoom/100+panY;
    const diameter=diameters[index];
    point.radius=diameter/2;
    point.box={x:point.x-point.radius,y:point.y-point.radius,w:diameter,h:diameter};
    point.element.style.setProperty('--point-x',point.x+'px');
    point.element.style.setProperty('--point-y',point.y+'px');
    point.caption.classList.remove('strategy-caption-placed');
    point.leader=undefined;
    const discRadius=frame?point.node.diameter*frame.scale/2:point.radius;
    point.leaderRadius=discRadius+6;
    point.visualRadius=(frame?point.node.radius*frame.scale:point.radius)+8;
    if(strategyIntersects(limit,point.box))visible.push(point);
  }
  const fixedObstacles=[...occupied];
  for(const point of visible){
    const scale=strategySelectionScale(point,visible,fixedObstacles);
    point.element.style.setProperty('--strategy-selected-scale',scale);
    const extent=Math.max(point.radius,point.visualRadius*scale);
    point.labelRadius=extent;
    point.obstacle={x:point.x-extent,y:point.y-extent,w:extent*2,h:extent*2,
      marker:{x:point.x,y:point.y,radius:extent}};
    occupied.push(point.obstacle);
  }
  const important=point=>Boolean(point.available||point.node.intel?.threat);
  const measure=()=>new Map(visible.map(point=>[point,{w:point.caption.offsetWidth,h:point.caption.offsetHeight}]));
  const priority=(a,b)=>Number(important(b))-Number(important(a));
  visible.sort(priority);
  const denseGalaxy=galaxy&&points.length>17&&zoom===1;
  const missing=slots=>visible.some(point=>important(point)&&!slots.has(point));
  const value=placements=>[...placements.keys()].reduce((sum,point)=>sum+(important(point)?visible.length+1:1),0);
  const pack=dimensions=>strategyPackCallouts(visible,dimensions,limit,occupied,important,zoom===1);
  const regular=measure();
  let slots=pack(regular);
  if(denseGalaxy&&missing(slots)){
    // Straight leaders get first choice at both widths. If neither width
    // fits every destination, compare the dense layouts after packing.
    panel.setAttribute('data-compact-callouts','');
    const compact=measure(), compactSlots=pack(compact);
    if(!missing(compactSlots))slots=compactSlots;
    else{
      const regularSlots=completeLayout(slots,regular);
      const filledCompact=completeLayout(compactSlots,compact);
      if(value(filledCompact)>value(regularSlots))slots=filledCompact;
      else{
        panel.removeAttribute('data-compact-callouts');
        slots=regularSlots;
      }
    }
  }else if(zoom===1&&missing(slots))slots=completeLayout(slots,regular);

  function completeLayout(slots,dimensions){
    // Keep labels accessible when a particularly dense chart exhausts clear
    // straight paths. Prefer an unobstructed leader, then mute any crossing.
    if(zoom===1&&visible.some(point=>important(point)&&!slots.has(point))){
      const used=[...occupied,...[...slots.values()].map(slot=>slot.box)];
      for(const point of visible)if(important(point)&&!slots.has(point)){
        const {w,h}=dimensions.get(point);
        let fallback,score=Infinity;
        for(let y=limit.y;y+h<=limit.y+limit.h;y+=5)for(let x=limit.x;x+w<=limit.x+limit.w;x+=6){
          const box={x,y,w,h};
          if(used.some(other=>strategyCaptionBlocked(box,other,1)))continue;
          const b={x:Math.max(x,Math.min(point.x,x+w)),y:Math.max(y,Math.min(point.y,y+h))};
          const distance=Math.hypot(b.x-point.x,b.y-point.y);
          if(distance<point.labelRadius+5)continue;
          const a={x:point.x+(b.x-point.x)*point.leaderRadius/distance,
            y:point.y+(b.y-point.y)*point.leaderRadius/distance};
          const length=distance-point.leaderRadius;
          if(length>=score)continue;
          const slot={box,a,b,length,muted:true};
          const crossing=[...slots.values()].reduce((total,other)=>total+Number(strategyCalloutsConflict(slot,other)),0);
          const blockers=occupied.reduce((total,other)=>total+Number(other!==point.obstacle&&strategyConnectorBlocked(a,b,other)),0);
          const penalty=length+40*crossing+28*blockers;
          if(penalty>=score)continue;
          score=penalty;
          fallback=slot;
        }
        if(fallback){slots.set(point,fallback);used.push(fallback.box);}
      }
    }
    if(denseGalaxy&&visible.some(point=>important(point)&&!slots.has(point))){
      const choose=order=>{
        const result=new Map(), boxes=[...occupied], leaders=[];
        for(const point of order){
          const callout=strategyDenseCallout(point,dimensions.get(point),limit,boxes,leaders,true,true);
          if(!callout)continue;
          result.set(point,callout);
          boxes.push(callout.box);
          leaders.push(callout);
        }
        return result;
      };
      const byWidth=[...visible].sort((a,b)=>Number(important(b))-Number(important(a))||
        dimensions.get(b).w-dimensions.get(a).w);
      const byCenter=[...visible].sort((a,b)=>Number(important(b))-Number(important(a))||
        Math.abs(a.x-width/2)-Math.abs(b.x-width/2));
      const byRow=[...visible].sort((a,b)=>Number(important(b))-Number(important(a))||a.y-b.y);
      for(const order of [visible,byWidth,byCenter,byRow,[...byRow].reverse().sort(priority)]){
        const fallback=choose(order);
        if(value(fallback)>value(slots))slots=fallback;
        if(!missing(slots))break;
      }
    }
    return slots;
  }
  if(denseGalaxy)slots=strategyImproveDenseCallouts(slots,panel.hasAttribute('data-compact-callouts')?measure():regular,limit,occupied);
  layout.leaders.replaceChildren();
  for(const [point,{box,a,b,muted}] of slots){
    const caption=point.caption;
    caption.style.left=box.x-point.box.x+'px';
    caption.style.top=box.y-point.box.y+'px';
    caption.classList.add('strategy-caption-placed');
    const line=strategyVector('line',{x1:a.x*unitX,y1:a.y*unitY,x2:b.x*unitX,y2:b.y*unitY,
      stroke:strategyColor(point.node.control.owner),class:muted?'strategy-leader strategy-leader-muted':'strategy-leader'});
    point.leader=line;
    if(galaxy&&point===layout.selected)line.classList.add('strategy-leader-selected');
    if(!point.node.closed)layout.leaders.append(line);
  }
}

function strategyQueueLayout(layout){
  if(layout.frame)return;
  layout.frame=requestAnimationFrame(()=>{
    layout.frame=0;
    if(strategyLayout===layout&&!layout.panel.hidden)strategyDrawLayout(layout);
  });
}

function strategyPrepareLayout(view,nodes,panel,backgroundFrame=[1,50,50],systemModel,orbitalArt){
  const vector=$('strategyGeometry');
  $('strategyIntel').style.removeProperty('left');
  $('strategyIntel').style.removeProperty('bottom');
  strategyLayout=nodes.length?{
    panel,backgroundFrame,systemModel,orbitalArt,geometry:vector.firstElementChild,leaders:vector.lastElementChild,
    zoom:view==='system'?1:Math.max(1,Math.sqrt(nodes.length/24)),panX:0,panY:0,
    points:nodes.map((node,index)=>{
      const element=$('strategyCards').children[index];
      return {node,element,available:Boolean(node.activate),caption:element.querySelector('.strategy-caption')};
    })
  }:undefined;
  panel.toggleAttribute('data-spatial-pan',Boolean(strategyLayout&&strategyLayout.zoom>1));
  if(!strategyLayout)$('strategyScene').style.transform='';
}

function strategyFocusLayout(element){
  if(!strategyLayout)return;
  const point=strategyLayout.points.find(candidate=>candidate.element===element);
  if(!point?.available)return;
  strategyLayout.selected?.element.removeAttribute('data-selected');
  strategyLayout.selected?.leader?.classList.remove('strategy-leader-selected');
  strategyLayout.selected=point;
  if(strategyLayout.panel.dataset.view==='galaxy')point.leader?.classList.add('strategy-leader-selected');
  point.element.setAttribute('data-selected','');
  const {width,height,zoom}=strategyLayout;
  if(zoom>1&&(!width||point.x<0||point.x>width||point.y<0||point.y>height)){
    // Reveal offscreen destinations on zoomed charts. Ordinary focus changes
    // within the viewport only switch the marker and leader emphasis.
    strategyLayout.aimAtSelection=true;
    if(width)strategyQueueLayout(strategyLayout);
  }
}

function bindStrategyPan(panel){
  let drag;
  panel.addEventListener('pointerdown',event=>{
    const layout=strategyLayout;
    if(!layout||layout.zoom===1||event.button!==0||event.target.closest('.strategy-node,#strategyIntel,.strategy-header,.strategy-footer'))return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,layout};
    panel.setPointerCapture(event.pointerId);
  });
  panel.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId||drag.layout!==strategyLayout)return;
    const {layout}=drag;
    layout.panX+=event.clientX-drag.x;
    layout.panY+=event.clientY-drag.y;
    layout.aimAtSelection=false;
    drag.x=event.clientX;
    drag.y=event.clientY;
    strategyQueueLayout(layout);
  });
  panel.addEventListener('lostpointercapture',()=>{drag=undefined;});
  window.addEventListener('resize',()=>{
    if(strategyLayout&&!panel.hidden){
      strategyLayout.aimAtSelection=true;
      strategyQueueLayout(strategyLayout);
    }
  });
}

// Object-fit: cover at 50% 50%. The renderer uses the same dimensions for
// the full-frame image and the projection of its authored source coordinates.
function strategyOrbitalCover(art,width,height){
  const scale=Math.max(width/art.width,height/art.height);
  const imageWidth=art.width*scale,imageHeight=art.height*scale;
  return {x:(width-imageWidth)/2,y:(height-imageHeight)/2,width:imageWidth,height:imageHeight};
}

function strategyPlanetGeography(sector,planet,missions,visual){
  const seed=visual.seed??strategySeed(planet.id);
  const operations=planet.operations??{};
  const portrait=planet.kind==='moon'?visual.moonPortrait??visual.portrait:visual.portrait;
  const view=strategicOrbitalArtById.get(operations.background)??strategicOrbitalArt[operations.portrait]??strategicOrbitalArt[portrait];
  // Prefer points that stay clear of the frame and intelligence panel across
  // desktop and handheld crops. Assign in mission order including locked
  // and completed sites so neither resizing nor progress relocates a site.
  const landmarks=view?.landmarks??[];
  const frames=view?[[1280,800],[1280,720],[1112,834],[1024,768],[1920,1080]]
    .map(([w,h])=>({w,h,cover:strategyOrbitalCover(view,w,h)})): [];
  const visible=({u,v})=>frames.every(frame=>{
    const {cover,w,h}=frame;
    const x=(cover.x+u*cover.width)/w;
    const y=(cover.y+v*cover.height)/h;
    return x>.10&&x<.89&&y>.19&&y<.82&&(x>.38||y<.64);
  });
  const candidates=landmarks.map(([u,v])=>({u,v}));
  const sites=[];
  for(const [index,mission] of missions.entries()){
    const purpose=((mission.briefing?.category??'')+' '+mission.title).toLowerCase();
    const role=mission.fortress?'Fortress':/research|relay|communications|monitor/.test(purpose)?'Research station':
      /mining|mine|mineral|extraction|technology/.test(purpose)?'Mine':
      /fuel|geothermal|refinery|power|industrial/.test(purpose)?'Industrial facility':
      /port|transit|cargo/.test(purpose)?'Spaceport':'Settlement';
    const random=sectorRandom(strategySeed(mission.id)^seed);
    const authored=view&&operations.sitesAsset===view.assetId&&operations.sites?.[mission.id];
    let point,best=-Infinity;
    if(authored&&Number.isFinite(authored.x)&&Number.isFinite(authored.y)&&
       authored.x>0&&authored.x<1&&authored.y>0&&authored.y<1&&visible({u:authored.x,v:authored.y}))
      point={u:authored.x,v:authored.y};
    if(!point)for(const candidate of candidates){
      const distance=Math.min(.28,...sites.map(site=>Math.hypot(site.u-candidate.u,site.v-candidate.v)));
      if(distance<.032)continue;
      const score=distance+(visible(candidate) ? .2 : 0)+random()*.05;
      if(score>best){point=candidate;best=score;}
    }
    // Unknown artwork or extra objectives remain navigable on a neutral
    // tactical map. All production layouts use the supplied landmarks.
    sites.push({id:mission.id,...(point??{u:.28+(index%4)*.14,v:.38+Math.floor(index/4)*.15}),role});
  }
  return {view,sites};
}

function drawStrategyPlanetSurface(stage,geography,visit){
  const {view}=geography;
  if(!view)return;
  const image=strategyElement('img','','strategy-surface');
  image.dataset.orientation=view.orientation;
  image.dataset.orbitalAsset=view.assetId;
  image.alt='';
  image.setAttribute('aria-hidden','true');
  stage.querySelector('#strategyScene').after(image);
  strategyImage(image,strategyAsset(view.assetId),'',visit);
}

function strategyChart(view,nodes,systemLayout,connections=[]){
  const root=$('strategyGeometry');
  const vector=strategyVector('g',{});
  root.replaceChildren(vector,strategyVector('g',{}));
  if(view==='system'){
    // Work in chart coordinates so a rotated orbit and its bodies have
    // the same projection at wide and handheld aspect ratios.
    const projected=strategyVector('g',{});
    vector.append(projected);
    for(const {x,y,rx,ry,tilt} of systemLayout.routes)projected.append(strategyVector('ellipse',{
      cx:x,cy:y,rx,ry,transform:`rotate(${(tilt??0)*180/Math.PI} ${x} ${y})`,class:'strategy-orbit'
    }));
  }
  if(view==='galaxy'||view==='sector'){
    for(const node of nodes.filter(item=>!item.closed))vector.append(strategyVector('ellipse',{
      cx:node.x*10,cy:node.y*6,rx:view==='galaxy'?50:100,ry:view==='galaxy'?39:84,
      class:'strategy-territory',stroke:strategyColor(node.control.owner)
    }));
  }
  if(view==='sector'){
    const positions=new Map(nodes.map(node=>[node.id,node]));
    for(const [source,target] of connections){
      const from=positions.get(source),to=positions.get(target);
      if(!from||!to)continue;
      const dx=to.x-from.x,dy=to.y-from.y;
      const curve=(strategySeed(source+'>'+target)%13-6)/60;
      const x=(from.x+to.x)/2-dy*curve,y=(from.y+to.y)/2+dx*curve;
      vector.append(strategyVector('path',{d:`M${from.x*10} ${from.y*6} Q${x*10} ${y*6} ${to.x*10} ${to.y*6}`,
        class:'strategy-route','data-route':source+' '+target}));
    }
  }
}

function strategyPrefetch(url) {
  if(url&&typeof loadImage==='function')loadImage(url,2).ready.catch(()=>{});
}

function strategyBattleArtwork(world, environmentId, fortress=false) {
  return fortress?'./assets/images/fortress/khepri-assault-background.webp?v='+gameBuild.version:
    environmentArtwork(world,environmentId).background;
}

function clearStrategyMapArtwork(cards,objects) {
  for(const root of [cards,objects]){
    // The artwork cache can retain a marker image for reuse. Unlink the image
    // so its parent does not keep the retired marker and its handlers alive.
    for(const image of root.querySelectorAll('img'))image.remove();
    root.replaceChildren();
  }
}

function strategyImage(image,src,fallback,visit) {
  if(!src)return;
  // Share the game's bounded image loader instead of decoding every chart
  // layer at launch. Hidden views cannot publish late loads.
  if(typeof loadImage!=='function'){image.src=src;return;}
  const asset=typeof requestImageAsset==='function'&&!image.id?
    requestImageAsset(src,-1,image):loadImage(src,-1);
  asset.ready.then(()=>{
    if(visit===strategyVisit&&asset.image!==image)image.src=src;
  }).catch(()=>{
    if(visit===strategyVisit&&fallback&&src!==fallback)strategyImage(image,fallback,'',visit);
  });
}

function strategyPanorama(world,environmentId,fortress=false,visit=strategyVisit) {
  const art=environmentArtwork(world,environmentId);
  const fallback=environmentDefinitions[art.biome??world].background;
  const url=strategyBattleArtwork(world,environmentId,fortress);
  strategyImage($('strategyScene'),url,fallback,visit);
}

function strategyNode({title,control,x,y,planet,art,activate,annotation,intel,scale=1,siteRole,completed=false,closed=false,locked=false},visit) {
  const item=strategyElement(activate?'button':'div','','strategy-node');
  const color=closed?'#9daab3':strategyColor(control.owner);
  const threat=completed||closed?null:intel?.threat;
  item.dataset.status=closed?'closed':locked?'locked':control.status.toLowerCase();
  item.toggleAttribute('data-completed',completed);
  item.style.setProperty('--point-x',x+'%');
  item.style.setProperty('--point-y',y+'%');
  item.style.setProperty('--faction',color);
  item.style.setProperty('--stellar-scale',scale);
  if(!activate)item.classList.add('strategy-unavailable');
  else{
    item.type='button';
    item.setAttribute('aria-label',title+' · '+(locked?'Locked. View requirements':control.status)+(threat?' · Threat: '+threat.label:''));
    // A newly opened chart can appear under a stationary pointer.
    item.addEventListener('pointermove',event=>{
      if(event.pointerType==='mouse'&&document.activeElement!==item)item.focus({preventScroll:true});
    });
  }

  const disc=strategyElement('span','','strategy-disc');
  disc.setAttribute('aria-hidden','true');
  const asset=art??(planet?(planet.kind==='moon'&&planet.visual.moonPortrait||planet.visual.portrait):'');
  if(asset){
    const image=strategyElement('img','','strategy-body');
    image.alt='';
    if(planet){
      item.classList.add(planet.kind==='moon'?'strategy-moon':'strategy-planet');
      // Match the hand-painted light direction to the central star.
      if(planet.lightFromRight)image.classList.add('strategy-reflect');
    }
    strategyImage(image,strategyAsset(asset),'',visit);
    disc.append(image);
    if(planet?.visual.rings||planet?.rings)disc.append(strategyElement('i','','strategy-planet-rings'));
    if(planet?.visual.atmosphereArt){
      const atmosphere=strategyElement('img','','strategy-atmosphere');
      atmosphere.alt='';
      strategyImage(atmosphere,strategyAsset(planet.visual.atmosphereArt),'',visit);
      disc.append(atmosphere);
    }
  }else if(siteRole){
    const glyph={Fortress:'⬡',Mine:'◆','Research station':'＋','Industrial facility':'▥',Spaceport:'△',Settlement:'▪'}[siteRole];
    disc.append(strategyElement('span',glyph,'strategy-site-symbol'));
  }else disc.append(strategyElement('i','','strategy-beacon'));
  const caption=strategyElement('span','','strategy-caption');
  const label=strategyElement('strong',title,'strategy-label');
  if(closed){
    caption.append(label);
    item.append(disc,caption);
    return item;
  }
  const icon=strategyInsignia(control.owner);
  if(icon)label.prepend(icon);
  const status=strategyElement('small',locked?'Locked':annotation??(activate||completed?control.status:control.status+' · Unavailable'));
  if(threat){
    status.append(document.createTextNode(' · '));
    const rating=strategyElement('strong','THREAT: '+threat.label,'strategy-caption-threat');
    rating.style.setProperty('--threat',threat.color);
    status.append(rating);
  }
  caption.append(label,status);
  if(completed){
    const badge=strategyElement('i','✓','strategy-completion');
    badge.title='Objectives complete';
    badge.setAttribute('aria-hidden','true');
    disc.append(badge);
  }else if(locked){
    const badge=strategyElement('i','','strategy-lock');
    badge.setAttribute('aria-hidden','true');
    const lock=strategyVector('svg',{viewBox:'0 0 16 16'});
    lock.append(strategyVector('path',{d:'M5 7V5a3 3 0 0 1 6 0v2M4 7h8v7H4z'}));
    badge.append(lock);
    disc.append(badge);
  }
  item.append(disc,caption);
  return item;
}
