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

function strategySystemPositions(sector,system) {
  const worlds=sector.planets.filter(planet=>planet.systemId===system.id);
  const centers=[];
  const routes=[];
  const center={x:20,y:39};
  const primaries=worlds.filter(world=>world.kind!=='moon'||!world.parentId);
  for(const [index,planet] of primaries.entries()){
    const radius=planet.orbit?.radius??(27+index*33/Math.max(1,primaries.length-1));
    const visual=planetVisual(sector,planet);
    const angle=planet.orbit?.phase??((-.14+index*.4/Math.max(1,primaries.length-1))+(visual.seed%9-4)*.026);
    const point={planet,x:center.x+radius*Math.cos(angle),y:center.y+radius*.32*Math.sin(angle)};
    routes.push({x:center.x,y:center.y,rx:radius,ry:radius*.32});
    centers.push(point);
  }
  for(const planet of worlds.filter(world=>world.kind==='moon'&&world.parentId)){
    const parent=centers.find(point=>point.planet.id===planet.parentId);
    if(!parent)continue;
    const phase=Math.PI/3;
    const orbit={x:parent.x,y:parent.y,rx:12,ry:13};
    centers.push({planet,x:orbit.x+orbit.rx*Math.cos(phase),y:orbit.y+orbit.ry*Math.sin(phase)});
    routes.push(orbit);
  }
  return {centers,routes,center};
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
  for(const {id} of nodes){
    const random=sectorRandom(strategySeed(view+':'+id));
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
      const space=positions.reduce((distance,other)=>Math.min(distance,Math.hypot(x-other.x,(y-other.y)*.78)),30);
      // Stop once there is room for the markers. Don't push every star onto a regular spacing.
      const score=Math.min(space,view==='galaxy'?12:19)-attempt*.025;
      if(score>best){
        best=score;
        point={x,y};
      }
    }
    positions.push(point);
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
  const origin=layout.points.find(point=>point.element===document.activeElement)??
    layout.selected??layout.points.find(point=>point.available);
  const next=strategyDestination(layout.points,origin,dx,dy);
  if(next)next.element.focus({preventScroll:true});
  else if(document.activeElement!==origin.element)origin.element.focus({preventScroll:true});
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

function strategyCaptionPosition(point,dimensions,limit,occupied,leaders){
  const {radius,x,y}=point;
  const {w,h}=dimensions;
  for(const gap of [17,32,57,87,123,168,220]){
    for(const [dx,dy] of [[1,-.55],[-1,-.55],[1,.55],[-1,.55],[0,-1],[0,1],[1,0],[-1,0]]){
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
      if(occupied.some(other=>other!==point.box&&strategyLineHits(a,b,other)))continue;
      return {box,a,b};
    }
  }
}

function strategyDrawLayout(layout){
  const {panel,points,zoom}=layout;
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
  layout.geometry.setAttribute('transform',`translate(${panX*unitX} ${panY*unitY}) scale(${zoom})`);
  $('strategyScene').style.transform=zoom===1?'':`translate(${panX}px,${panY}px) scale(${zoom})`;

  const rectangle=element=>({x:element.offsetLeft,y:element.offsetTop,w:element.offsetWidth,h:element.offsetHeight});
  const occupied=[...panel.querySelectorAll('.strategy-header,#strategyIntel,.strategy-footer,.strategy-system-star')]
    .filter(element=>element.offsetWidth).map(element=>{
      const box=rectangle(element);
      if(element.classList.contains('strategy-system-star')){
        box.x-=box.w/2;
        box.y-=box.h/2;
        box.x+=box.w*.16;
        box.y+=box.h*.16;
        box.w*=.68;
        box.h*=.68;
      }
      return box;
    });
  const limit={x:22,y:18,w:width-44,h:height-36};
  const visible=[];
  for(const point of points){
    point.x=point.node.x*width*zoom/100+panX;
    point.y=point.node.y*height*zoom/100+panY;
    const diameter=point.element.offsetWidth;
    point.radius=diameter/2;
    point.box={x:point.x-point.radius,y:point.y-point.radius,w:diameter,h:diameter};
    point.element.style.setProperty('--point-x',point.x+'px');
    point.element.style.setProperty('--point-y',point.y+'px');
    point.caption.classList.remove('strategy-caption-placed');
    if(strategyIntersects(limit,point.box)){
      occupied.push(point.box);
      visible.push(point);
    }
  }
  visible.sort((a,b)=>Number(b===layout.selected)-Number(a===layout.selected)||Number(b.available)-Number(a.available));
  const leaders=[];
  layout.leaders.replaceChildren();
  for(const point of visible){
    const caption=point.caption;
    const result=strategyCaptionPosition(point,{w:caption.offsetWidth,h:caption.offsetHeight},limit,occupied,leaders);
    if(!result)continue;
    const {box,a,b}=result;
    caption.style.left=box.x-point.box.x+'px';
    caption.style.top=box.y-point.box.y+'px';
    caption.classList.add('strategy-caption-placed');
    occupied.push(box);
    leaders.push(result);
    layout.leaders.append(strategyVector('line',{x1:a.x*unitX,y1:a.y*unitY,x2:b.x*unitX,y2:b.y*unitY,
      stroke:strategyColor(point.node.control.owner),class:'strategy-leader'}));
  }
}

function strategyQueueLayout(layout){
  if(layout.frame)return;
  layout.frame=requestAnimationFrame(()=>{
    layout.frame=0;
    if(strategyLayout===layout&&!layout.panel.hidden)strategyDrawLayout(layout);
  });
}

function strategyPrepareLayout(view,nodes,panel){
  const vector=$('strategyGeometry');
  strategyLayout=nodes.length?{
    panel,geometry:vector.firstElementChild,leaders:vector.lastElementChild,
    zoom:view==='system'?1:Math.max(1,Math.sqrt(nodes.length/17)),panX:0,panY:0,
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

function strategyChart(view,nodes,systemLayout) {
  const root=$('strategyGeometry');
  const vector=strategyVector('g',{});
  root.replaceChildren(vector,strategyVector('g',{}));
  const orbit=(x,y,rx,ry,kind,color)=>vector.append(strategyVector('ellipse',{
    cx:x*10,cy:y*6,rx:rx*10,ry:ry*6,class:kind,...(color?{stroke:color}:{})
  }));
  if(view==='system'){
    for(const {x,y,rx,ry} of systemLayout.routes)orbit(x,y,rx,ry,'strategy-orbit');
  }
  if(view==='galaxy'||view==='sector'){
    for(const node of nodes)orbit(node.x,node.y,view==='galaxy'?5:10,view==='galaxy'?6.5:14,
      'strategy-territory',strategyColor(node.control.owner));
  }
  if(view==='sector'&&nodes.length>1){
    const coordinates=nodes.map(({x,y})=>[x*10,y*6]);
    const points=coordinates.map(([x,y],index)=>{
      if(!index)return 'M'+x+' '+y;
      const [fromX,fromY]=coordinates[index-1];
      return 'Q'+(fromX+x)/2+' '+(Math.min(fromY,y)-25)+' '+x+' '+y;
    }).join(' ');
    vector.append(strategyVector('path',{d:points,class:'strategy-route'}));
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

function strategyNode({title,control,x,y,planet,art,activate},visit) {
  const item=strategyElement(activate?'button':'div','','strategy-node');
  const color=strategyColor(control.owner);
  item.dataset.status=control.status.toLowerCase();
  item.style.setProperty('--point-x',x+'%');
  item.style.setProperty('--point-y',y+'%');
  item.style.setProperty('--faction',color);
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
      const scale=.9+(planet.visual.seed%21)/100;
      item.style.setProperty('--body-scale',scale);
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
  }else disc.append(strategyElement('i','','strategy-beacon'));
  const caption=strategyElement('span','','strategy-caption');
  const label=strategyElement('strong',title,'strategy-label');
  const icon=strategyInsignia(control.owner);
  if(icon)label.prepend(icon);
  caption.append(label,strategyElement('small',activate?control.status:control.status+' · Unavailable'));
  item.append(disc,caption);
  return item;
}
