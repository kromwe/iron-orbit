const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--no-sandbox']});
 try {
 const page=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8122/iron-orbit/index.html');
 await page.waitForFunction(()=>battleArtReady);
 const title=await page.evaluate(async()=>{
   const layer=document.querySelector('.title-surface');
   const coordinates=new Set();
   for(let i=0;i<20;i++){
     for(const node of layer.children) if(node.getAnimations().length) coordinates.add(node.style.left+' '+node.style.top);
     await new Promise(r=>setTimeout(r,220));
   }
   return {clip:getComputedStyle(layer).clipPath,points:[...coordinates].map(v=>v.split(' ').map(parseFloat))};
 });
 assert.match(title.clip,/polygon/);assert.ok(title.points.length>=2);
 assert.ok(title.points.every(([x,y])=>x>=2&&x<=98&&y>=34+.056*x+.00094*x*x-.01&&y<=98));
 console.log('Planet surface clipping and randomized burst placement passed');
 await page.evaluate(()=>{$('titleScreen').hidden=true;deploy(false,'campaign');});
 await page.waitForFunction(()=>inMatch && !$('fire').disabled);
 const counts=await page.evaluate(()=>{
   paused=true;
   terrain=Array(W).fill(400);
   const scale=g.getTransform().a;
   const pixels=()=>g.getImageData(...[310,350,170,90].map(n=>Math.round(n*scale))).data;
   const difference=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0);
   const clean=()=>{g.clearRect(0,0,W,H);return pixels()};
   const differences=[];
   for(const name of Object.keys(weaponHazards)){
     restoreGroundHazards();placeGroundHazard(name,390,400);
     const before=clean();
     hazardVisualTick=18;
     drawGroundHazards();
     const first=pixels();
     hazardVisualTick=61;clean();drawGroundHazards();
     differences.push([difference(first,before),difference(pixels(),first)]);
   }
   deploy(false,'campaign');
   if(groundHazards.length) throw Error('hazards survived new battle');
   return differences;
 });
 assert.ok(counts.every(([visible,animated])=>visible>10&&animated>10),JSON.stringify(counts));
 assert.deepEqual(errors,[]);
 console.log('Five hazard visuals animate on Canvas and clear on redeploy',counts);
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
