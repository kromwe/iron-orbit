'use strict';

const strategicPlanetColors={
  Highlands:[104,153,137],Desert:[194,130,78],'Ruined city':[134,157,173],
  'Lunar frontier':[154,150,164],Frozen:[147,192,220],Volcanic:[159,89,73],Alien:[155,106,176]
};

function strategicPlanetSurface(canvas, biome, seed) {
  const ctx=canvas.getContext('2d');
  const size=canvas.width;
  const sphere=ctx.createImageData(size,size);
  const [r,g,b]=strategicPlanetColors[biome]??[138,161,184];
  const radius=size*.48;
  const phase=seed*.017;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x-size*.5)/radius,v=(y-size*.5)/radius;
    const squared=u*u+v*v;
    if(squared>1)continue;
    const z=Math.sqrt(1-squared);
    const longitude=Math.atan2(u,z);
    const latitude=Math.asin(v);
    const terrain=Math.sin(longitude*6+Math.cos(latitude*5)*1.4+phase)*.59+
      Math.sin(latitude*13-longitude*11+phase)*.27+Math.sin(longitude*25+latitude*24)*.14;
    const light=Math.max(.07,-u*.48-v*.53+z*.66);
    const clouds=Math.max(0,Math.sin(latitude*16+Math.sin(longitude*9+phase)*2)*terrain-.32);
    const offset=(y*size+x)*4;
    const rim=(1-z)**4;
    [r,g,b].forEach((color,c)=>sphere.data[offset+c]=(color*(.86+terrain*.33)+clouds*116)*light+rim*(7+c*10));
    sphere.data[offset+3]=Math.min(255,(1-squared)*radius*137);
  }
  ctx.putImageData(sphere,0,0);
}

function strategySystemPositions(planets) {
  const center={x:17,y:49};
  return planets.map((planet,index)=>{
    const lane=index/(Math.max(1,planets.length-1));
    const x=34+lane*53;
    const y=planet.kind==='moon'?64-index%2*22:33+index%2*25;
    return {planet,x,y,radius:x-center.x,center};
  });
}

function strategicChart(view,sector,system,planet,destinations) {
  const chart=$('strategyGeometry').getContext('2d');
  const {width,height}=chart.canvas;
  chart.clearRect(0,0,width,height);
  const at=(x,y)=>[x*width/100,y*height/100];
  const point=(x,y,r)=>{chart.beginPath();chart.arc(...at(x,y),r,0,Math.PI*2);};
  if(view==='galaxy'||view==='liberated'){
    for (const [index,factionId] of sector.presence.entries()){
      const palette=phase3Forces.faction(factionId).palette;
      const x=47+index*16,y=45-index*6;
      const shape=[[x-19,y-23],[x+11,y-30],[x+22,y-10],[x+18,y+22],[x-6,y+29],[x-21,y+11]];
      chart.beginPath();
      for (const [i,vertex] of shape.entries())chart[i?'lineTo':'moveTo'](...at(...vertex));
      chart.closePath();
      chart.fillStyle=sector.liberated?'#56bea226':palette.primary+'48';
      chart.strokeStyle=sector.liberated?'#78dbc7':palette.accent+'98';
      chart.setLineDash([10,5]);
      chart.fill();chart.stroke();
      chart.setLineDash([]);
    }
  }
  if(view==='sector'){
    chart.lineWidth=1.15;
    chart.strokeStyle='#94d6ee99';
    chart.setLineDash([5,7]);
    chart.beginPath();
    sector.systems.forEach((item,index)=>chart[index?'lineTo':'moveTo'](...at(item.x,item.y)));
    chart.stroke();chart.setLineDash([]);
    for(const item of sector.systems){
      const local=sector.planets.filter(body=>body.systemId===item.id);
      const owner=local.find(body=>body.owner!=='player')?.owner;
      const color=owner?phase3Forces.faction(owner).palette.accent:'#74e6c5';
      chart.beginPath();
      chart.ellipse(...at(item.x,item.y),105,68,-.26,0,Math.PI*2);
      chart.fillStyle=color+'20';chart.fill();
      chart.strokeStyle=color+'90';chart.stroke();
    }
  }
  if(view==='system'){
    for(const {radius,center} of destinations){
      chart.beginPath();
      chart.ellipse(...at(center.x,center.y),radius*width/100,22+radius*.65,-.13,0,Math.PI*2);
      chart.strokeStyle='#8bd5ec46';chart.stroke();
    }
    const [x,y]=at(17,49);
    const glow=chart.createRadialGradient(x-3,y-3,2,x,y,62);
    glow.addColorStop(0,'#fff9db');glow.addColorStop(.13,'#ffe8a7');
    glow.addColorStop(.27,'#e29e4e8c');glow.addColorStop(1,'#e29e4e00');
    point(17,49,62);chart.fillStyle=glow;chart.fill();
  }
}

function strategyPanorama(world,environmentId,fortress=false,thumbnail=false) {
  const image=$('strategyScene');
  const art=environmentArtwork(world,environmentId);
  const fallback=environmentDefinitions[art.biome??world].background;
  image.onerror=()=>{
    if(image.getAttribute('src')!==fallback)image.src=fallback;
    else image.removeAttribute('src');
  };
  image.src=fortress?'./assets/images/fortress/khepri-assault-background.webp?v='+gameBuild.version:
    thumbnail?(art.thumbnail??fallback):art.background;
}
