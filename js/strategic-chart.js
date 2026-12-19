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
  return id&&id!=='player'?phase3Forces.faction(id):undefined;
}

function strategyColor(id) {
  return strategyFaction(id)?.palette.accent??(id==='player'?strategicLiberated:strategicNeutral);
}

function strategyInsignia(id) {
  const faction=strategyFaction(id);
  if(!faction)return null;
  const icon=strategyElement('canvas','','strategy-insignia');
  icon.width=icon.height=64;
  icon.setAttribute('aria-hidden','true');
  const ctx=icon.getContext('2d');
  ctx.scale(4,4);
  drawFactionInsignia(ctx,faction,faction.palette.accent);
  return icon;
}

function strategyFactionLabel(id) {
  const label=strategyElement('span',strategyFaction(id)?.name??(id==='player'?'Player Command':'Independent'),'strategy-faction');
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
  A:{name:'A-type blue-white star',art:'star-blue-white',scale:1.14},
  G:{name:'G-type yellow dwarf',art:'star-yellow-white',scale:1},
  K:{name:'K-type orange dwarf',art:'star-orange',scale:.88},
  M:{name:'M-type red dwarf',art:'star-red',scale:.70},
  giant:{name:'Orange giant',art:'star-orange',scale:1.34}
};

function strategyStellarType(system){
  return strategicStellarTypes[system.stellar]??Object.values(strategicStellarTypes)
    .find(type=>type.art===system.star)??strategicStellarTypes.G;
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
  const save=$('strategySave');
  if(focused===save){
    if(dy<-Math.abs(dx))origin.element.focus({preventScroll:true});
    return true;
  }
  const next=strategyDestination(layout.points,origin,dx,dy);
  if(next)next.element.focus({preventScroll:true});
  // Keep spatial selection on the chart until Down reaches its lower edge.
  else if(dy>Math.abs(dx)&&save&&!save.hidden&&!save.disabled)save.focus({preventScroll:true});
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

function strategyCaptionPosition(point,dimensions,limit,occupied,leaders,orbital=false){
  const {radius,x,y}=point;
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
      if(occupied.some(other=>strategyIntersects(box,other,6))||
        leaders.some(line=>strategyLineHits(line.a,line.b,box)))continue;
      const b={x:Math.max(box.x,Math.min(x,box.x+w)),y:Math.max(box.y,Math.min(y,box.y+h))};
      const distance=Math.hypot(b.x-x,b.y-y);
      if(distance<radius+6)continue;
      const a={x:x+(b.x-x)*(radius+3)/distance,y:y+(b.y-y)*(radius+3)/distance};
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
  for(let top=limit.y;top+h<=limit.y+limit.h;top+=12){
    for(let left=limit.x;left+w<=limit.x+limit.w;left+=16){
      const box={x:left,y:top,w,h};
      if(occupied.some(other=>strategyIntersects(box,other,6))||
        leaders.some(line=>strategyLineHits(line.a,line.b,box)))continue;
      const b={x:Math.max(left,Math.min(x,left+w)),y:Math.max(top,Math.min(y,top+h))};
      const distance=Math.hypot(b.x-x,b.y-y);
      if(distance>=nearest||distance<radius+6)continue;
      nearest=distance;
      fallback={box,b,a:{x:x+(b.x-x)*(radius+3)/distance,y:y+(b.y-y)*(radius+3)/distance},muted:true};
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
  const header=panel.querySelector('.strategy-header');
  const intelligence=$('strategyIntel');
  const frame=model&&strategySystemFrame(model,width,height,header.offsetTop+header.offsetHeight+28,
    Math.min(height*.76,intelligence.offsetHeight?intelligence.offsetTop-26:height*.76));
  layout.geometry.setAttribute('transform',frame?
    `translate(${frame.x*unitX} ${frame.y*unitY}) scale(${frame.scale*unitX} ${frame.scale*unitY})`:
    `translate(${panX*unitX} ${panY*unitY}) scale(${zoom})`);
  const starElements=panel.querySelectorAll('.strategy-system-star');
  if(frame)model.stars.forEach((star,index)=>{
    const element=starElements[index];
    element.style.left=frame.x+star.x*frame.scale+'px';
    element.style.top=frame.y+star.y*frame.scale+'px';
    element.style.width=star.diameter*frame.scale+'px';
  });
  if(frame)for(const point of points)
    point.element.style.setProperty('--disc',point.node.diameter*frame.scale+'px');
  const sceneX=panX-width*zoom*(crop-1)*focusX/100;
  const sceneY=panY-height*zoom*(crop-1)*focusY/100;
  $('strategyScene').style.transform=zoom*crop===1?'':`translate(${sceneX}px,${sceneY}px) scale(${zoom*crop})`;

  const rectangle=element=>({x:element.offsetLeft,y:element.offsetTop,w:element.offsetWidth,h:element.offsetHeight});
  const occupied=[...panel.querySelectorAll('.strategy-header,#strategyIntel,.strategy-footer,.strategy-system-star')]
    .filter(element=>element.offsetWidth).map(element=>{
      const box=rectangle(element);
      if(element.classList.contains('strategy-system-star')){
        box.x-=box.w/2;
        box.y-=box.h/2;
      }
      return box;
    });
  const limit={x:22,y:18,w:width-44,h:height-36};
  const visible=[];
  const diameters=points.map(point=>point.element.offsetWidth);
  for(const [index,point] of points.entries()){
    point.x=frame?frame.x+point.node.x*frame.scale:point.node.x*width*zoom/100+panX;
    point.y=frame?frame.y+point.node.y*frame.scale:point.node.y*height*zoom/100+panY;
    const diameter=diameters[index];
    point.radius=diameter/2;
    point.box={x:point.x-point.radius,y:point.y-point.radius,w:diameter,h:diameter};
    point.element.style.setProperty('--point-x',point.x+'px');
    point.element.style.setProperty('--point-y',point.y+'px');
    point.caption.classList.remove('strategy-caption-placed');
    if(strategyIntersects(limit,point.box)){
      const extent=frame?Math.max(point.radius,point.node.radius*frame.scale):point.radius;
      point.obstacle=extent===point.radius?point.box:{x:point.x-extent,y:point.y-extent,w:extent*2,h:extent*2};
      occupied.push(point.obstacle);
      visible.push(point);
    }
  }
  visible.sort((a,b)=>Number(b===layout.selected)-Number(a===layout.selected)||Number(b.available)-Number(a.available));
  const leaders=[];
  layout.leaders.replaceChildren();
  const dimensions=visible.map(({caption})=>({w:caption.offsetWidth,h:caption.offsetHeight}));
  for(const [index,point] of visible.entries()){
    const caption=point.caption;
    const result=strategyCaptionPosition(point,dimensions[index],limit,occupied,leaders,
      Boolean(model||panel.dataset.view==='galaxy'&&points.length>17&&zoom===1));
    if(!result)continue;
    const {box,a,b}=result;
    caption.style.left=box.x-point.box.x+'px';
    caption.style.top=box.y-point.box.y+'px';
    caption.classList.add('strategy-caption-placed');
    occupied.push(box);
    leaders.push(result);
    layout.leaders.append(strategyVector('line',{x1:a.x*unitX,y1:a.y*unitY,x2:b.x*unitX,y2:b.y*unitY,
      stroke:strategyColor(point.node.control.owner),class:result.muted?'strategy-leader strategy-leader-muted':'strategy-leader'}));
  }
}

function strategyQueueLayout(layout){
  if(layout.frame)return;
  layout.frame=requestAnimationFrame(()=>{
    layout.frame=0;
    if(strategyLayout===layout&&!layout.panel.hidden)strategyDrawLayout(layout);
  });
}

function strategyPrepareLayout(view,nodes,panel,backgroundFrame=[1,50,50],systemModel){
  const vector=$('strategyGeometry');
  strategyLayout=nodes.length?{
    panel,backgroundFrame,systemModel,geometry:vector.firstElementChild,leaders:vector.lastElementChild,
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
  if(!point)return;
  strategyLayout.selected=point;
  if(strategyLayout.zoom>1){
    const {width,height}=strategyLayout;
    strategyLayout.aimAtSelection=!width||point.x<width*.18||point.x>width*.84||point.y<height*.17||point.y>height*.82;
  }
  strategyQueueLayout(strategyLayout);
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

const strategySurfacePalettes={
  Highlands:[[27,66,78],[58,91,61],[160,156,110]],
  Desert:[[63,44,49],[143,102,70],[208,158,109]],
  Frozen:[[30,68,92],[98,142,160],[216,230,229]],
  Alien:[[36,43,77],[85,89,115],[164,156,169]],
  'Ruined city':[[30,51,65],[80,91,96],[153,151,132]],
  'Lunar frontier':[[31,34,41],[100,105,113],[184,183,174]],
  Volcanic:[[34,31,33],[83,59,48],[167,106,70]]
};

function strategyPlanetGeography(sector,planet,missions,visual){
  const seed=visual.seed??strategySeed(planet.id);
  const noise=(x,y,level)=>{
    x*=level;y*=level;
    const ix=Math.floor(x),iy=Math.floor(y);
    const blend=t=>t*t*(3-2*t);
    const u=blend(x-ix),v=blend(y-iy);
    const sample=(a,b)=>{
      let n=seed^Math.imul(a,374761393)^Math.imul(b,668265263)^Math.imul(level,1274126177);
      n=Math.imul(n^(n>>>13),1274126177);
      return ((n^(n>>>16))>>>0)/4294967296;
    };
    return (sample(ix,iy)*(1-u)+sample(ix+1,iy)*u)*(1-v)+(sample(ix,iy+1)*(1-u)+sample(ix+1,iy+1)*u)*v;
  };
  const height=(x,y)=>.48*noise(x,y,4)+.25*noise(x,y,11)+.15*noise(x,y,28)+.08*noise(x,y,60)+.04*noise(x,y,126);
  const palette=strategySurfacePalettes[planet.biome]??strategySurfacePalettes.Highlands;
  const tint= /turquoise|teal/i.test(visual.sky)?[0,20,15]:/violet|lavender/i.test(visual.sky)?[13,-5,21]:
    /amber|red|gold/i.test(visual.sky)?[21,5,-7]:[0,0,0];
  const sites=[];
  for(const mission of missions){
    const purpose=((mission.briefing?.category??'')+' '+mission.title).toLowerCase();
    const role=mission.fortress?'Fortress':/research|relay|communications|monitor/.test(purpose)?'Research station':
      /mining|mine|mineral|extraction|technology/.test(purpose)?'Mine':
      /fuel|geothermal|refinery|power|industrial/.test(purpose)?'Industrial facility':
      /port|transit|cargo/.test(purpose)?'Spaceport':'Settlement';
    const random=sectorRandom(strategySeed(mission.id)^seed);
    const authored=planet.operations?.sites?.[mission.id];
    let point=authored,best=-Infinity;
    if(!point)for(let i=0;i<36;i++){
      const x=23+random()*61,y=24+random()*42;
      const elevation=height(x/100,y/100);
      const preferred=(role==='Fortress'||role==='Mine') ? .65 : role==='Spaceport' ? .43 : .51;
      const spacing=Math.min(23,...sites.map(site=>Math.hypot(site.x-x,site.y-y)));
      const score=spacing-65*Math.abs(elevation-preferred)-i*.032;
      if(score>best){point={x,y};best=score;}
    }
    sites.push({id:mission.id,...point,role});
  }
  return {height,noise,palette,tint,sites};
}

let strategySurface;

function drawStrategyPlanetSurface(stage,geography,planet,visit){
  if(!strategySurface){
    const canvas=strategyElement('canvas','','strategy-surface');
    canvas.setAttribute('aria-hidden','true');
    canvas.width=620;canvas.height=388;
    const ctx=canvas.getContext('2d');
    strategySurface={canvas,ctx,frame:ctx.createImageData(canvas.width,canvas.height)};
  }
  const {canvas,ctx,frame}=strategySurface;
  const {width:w,height:h}=canvas;
  const {height,noise,palette,tint,sites}=geography;
  const ocean=['Highlands','Alien','Ruined city'].includes(planet.biome);
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const x=col/w,y=row/h,z=height(x,y);
    const relief=(z-height(x+.002,y+.004))*1000;
    const grain=(noise(x,y,199)-.5)*21;
    const water=ocean&&z<.39;
    const mix=Math.max(0,Math.min(1,water?(z-.20)*5:(z-.35)*2.7));
    const low=water?palette[0]:palette[1],high=water?palette[1]:palette[2];
    const contrast=water?relief*.19:relief;
    const edge=1-.30*Math.hypot(x-.5,y-.5);
    const i=(row*w+col)*4;
    for(let c=0;c<3;c++)frame.data[i+c]=(low[c]+(high[c]-low[c])*mix+tint[c]+contrast+grain)*edge;
    frame.data[i+3]=255;
  }
  ctx.putImageData(frame,0,0);
  const paintFeatures=()=>{
    ctx.lineWidth=.65;
    for(const site of sites){
      const x=site.x*w/100,y=site.y*h/100;
      const random=sectorRandom(strategySeed(site.id));
      ctx.strokeStyle='rgba(240,225,192,.32)';
      ctx.beginPath();
      ctx.moveTo(x-50,y+34);ctx.quadraticCurveTo(x-22,y+4,x,y);ctx.quadraticCurveTo(x+18,y-6,x+57,y-21);ctx.stroke();
      for(let n=0;n<22;n++){
        const dx=(random()-.5)*37,dy=(random()-.5)*24;
        ctx.fillStyle=n%4?'#1e282b9c':'#e4d0a496';
        ctx.fillRect(x+dx,y+dy,2+random()*6,2+random()*4);
      }
    }
  };
  paintFeatures();
  stage.prepend(canvas);
  const approved=planet.operations?.background&&strategyAsset(planet.operations.background);
  if(approved&&typeof loadImage==='function'){
    const asset=loadImage(approved,0);
    asset.ready.then(()=>{
      if(visit===strategyVisit&&canvas.isConnected)ctx.drawImage(asset.image,0,0,w,h);
    }).catch(()=>{});
  }
  return canvas;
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
    for(const node of nodes)vector.append(strategyVector('ellipse',{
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

function strategyNode({title,control,x,y,planet,art,activate,annotation,scale=1,siteRole},visit) {
  const item=strategyElement(activate?'button':'div','','strategy-node');
  const color=strategyColor(control.owner);
  item.dataset.status=control.status.toLowerCase();
  item.style.setProperty('--point-x',x+'%');
  item.style.setProperty('--point-y',y+'%');
  item.style.setProperty('--faction',color);
  item.style.setProperty('--stellar-scale',scale);
  if(!activate)item.classList.add('strategy-unavailable');
  else{
    item.type='button';
    item.onclick=activate;
    item.setAttribute('aria-label',title+' · '+control.status);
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
  const icon=strategyInsignia(control.owner);
  if(icon)label.prepend(icon);
  caption.append(label,strategyElement('small',annotation??(activate?control.status:control.status+' · Unavailable')));
  item.append(disc,caption);
  return item;
}
