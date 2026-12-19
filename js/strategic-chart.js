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

function strategyChart(view,nodes,systemLayout) {
  const vector=$('strategyGeometry');
  vector.replaceChildren();
  const orbit=(x,y,rx,ry,kind,color)=>vector.append(strategyVector('ellipse',{
    cx:x*10,cy:y*6,rx:rx*10,ry:ry*6,class:kind,...(color?{stroke:color}:{})
  }));
  if(view==='system'){
    for(const {x,y,rx,ry} of systemLayout.routes)orbit(x,y,rx,ry,'strategy-orbit');
  }
  if(view==='galaxy'||view==='sector'){
    for(const node of nodes)orbit(node.x,node.y,view==='galaxy'?(nodes.length>4?10:15):19,view==='galaxy'?(nodes.length>4?9:20):27,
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
  if(x>64)item.classList.add('strategy-node-left');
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
