'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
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
const pageUrl=pathToFileURL(path.join(__dirname,'visual-single.html')).href;

(async()=>{
  const browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
  const errors=[];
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
      await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'load'});
      await page.waitForFunction(()=>typeof animateTitleBattles==='function');
      await page.evaluate(()=>animateTitleBattles());
      await page.waitForFunction(()=>!document.querySelector('#titleStart').disabled &&
        [...document.querySelectorAll('.title-surface i')].some(node=>node.getAnimations().length),null,{timeout:6000});
      const bounds=await page.evaluate(()=>{
        const inside=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;};
        return {logo:inside('.title-logo'),start:inside('#titleStart')};
      });
      assert.ok(bounds.logo&&bounds.start,'title logo and start prompt fit '+size.width+'x'+size.height);
      if(size.width===1280&&size.height===800)await page.waitForTimeout(1800);
      await page.screenshot({path:path.join(output,`title-${size.width}x${size.height}.png`)});
    }
    assert.deepEqual(errors,[],'browser reported errors');
    console.log(`Chromium rendered ${weapons.length} weapon effects and ${hazards.length} hazard effects; verified title layout at four viewports and captured ${weapons.length+hazards.length+8} screenshots.`);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
