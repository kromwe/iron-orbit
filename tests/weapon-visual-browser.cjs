'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');

const root = path.resolve(__dirname,'..');
const output = process.env.IRON_ORBIT_SCREENSHOT_DIR || path.join(root,'test-artifacts','weapon-visuals');
fs.mkdirSync(output,{recursive:true});
const weapons = [
  'Rail Mortar','Pulse Rifle','Nova Grenade','Burrowing Torpedo','Ion Lance',
  'Inferno Shell','Hydra Rockets','Fragmentation Bomb','Missile Swarm',
  'Thunder Missile','Twin Siege Cannons','Bunker Buster','Graviton Bomb',
  'Precision Shell','Cluster Barrage','Airburst Flak','Titan Breaker',
  'Phase Bolt','Arc Disruptor','EMP Charge','Phantom Missile','Earthshaker',
  'Seismic Bomb','Gravity Implosion','Apocalypse Cannon'
];
const hazards=['incendiary','thermal','electrical','gravitational','seismic'];
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.wav':'audio/wav','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.stat(file,(err,stat)=>{
    if(err||!stat.isFile()){console.error('Missing browser resource:',req.url);res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
    fs.createReadStream(file).pipe(res);
  });
});

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const pageUrl=origin+'/tests/visual-single.html';
  const browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
  const errors=[];
  page.on('response',response=>{if(response.status()>=400)errors.push(response.status()+' '+response.url());});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  try {
    for(const name of [...weapons,...hazards.map(kind=>'hazard:'+kind)]) {
      const [kind,value]=name.startsWith('hazard:')?['hazard',name.slice(7)]:['weapon',name];
      const url=pageUrl+'?'+kind+'='+encodeURIComponent(value);
      await page.goto(url,{waitUntil:'load'});
      await page.waitForFunction(()=>window.galleryReady===true);
      const info=await page.evaluate(()=>{
        const canvas=document.querySelector('#scene'),ctx=canvas.getContext('2d');
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let changed=0;for(let i=0;i<pixels.length;i+=32)if(pixels[i]||pixels[i+1]||pixels[i+2])changed++;
        return {width:canvas.width,height:canvas.height,caption:document.querySelector('#caption').textContent,changed};
      });
      assert.ok(info.changed>100,'canvas rendering is not blank: '+name);
      assert.equal(info.width,1100);
      const slug=value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
      await page.screenshot({path:path.join(output,slug+'.png')});
    }
    for(const size of [{width:1280,height:800},{width:1280,height:720},{width:1112,height:834},{width:1024,height:768}]) {
      await page.setViewportSize(size);
      await page.goto(pageUrl+'?weapon='+encodeURIComponent('Apocalypse Cannon'),{waitUntil:'load'});
      await page.waitForFunction(()=>window.galleryReady===true);
      const bounds=await page.locator('#scene').boundingBox();
      assert.ok(bounds.width<=size.width,'weapon rendering overflows at '+size.width+'x'+size.height);
      await page.screenshot({path:path.join(output,`layout-${size.width}x${size.height}.png`)});
    }
    const titleSizes=[{width:1280,height:800},{width:1280,height:720},{width:1112,height:834},{width:1024,height:768}];
    for(const size of titleSizes) {
      await page.setViewportSize(size);
      await page.goto(origin+'/index.html',{waitUntil:'load'});
      await page.waitForFunction(()=>typeof animateTitleBattles==='function' &&
        !document.querySelector('#titleStart').disabled &&
        document.querySelector('#titleStart').classList.contains('shown') &&
        [...document.querySelectorAll('.title-surface i')].some(node=>node.getAnimations().length),null,{timeout:10000});
      const bounds=await page.evaluate(()=>{
        const inside=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;};
        return {logo:inside('.title-logo'),start:inside('#titleStart'),rects:['.title-logo','#titleStart'].map(s=>document.querySelector(s).getBoundingClientRect().toJSON())};
      });
      assert.ok(bounds.logo&&bounds.start,'title logo and start prompt fit '+size.width+'x'+size.height+' '+JSON.stringify(bounds));
      if(size.width===1280&&size.height===800)await page.waitForTimeout(1800);
      await page.screenshot({path:path.join(output,`title-${size.width}x${size.height}.png`)});
    }
    assert.deepEqual(errors,[],'browser reported errors');
    console.log(`Chromium rendered ${weapons.length} weapon effects and ${hazards.length} hazard effects; verified title layout at four viewports and captured ${weapons.length+hazards.length+8} screenshots.`);
  } finally { await browser.close(); server.close(); }
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
