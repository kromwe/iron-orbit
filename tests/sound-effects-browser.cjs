'use strict';

const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const engine=process.env.IRON_ORBIT_BROWSER||'chromium';
const browserType=require('playwright')[engine];
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json',
  '.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.wav':'audio/wav','.flac':'audio/flac'};
const server=http.createServer((request,response)=>{
  const name=path.resolve(root,'.'+new URL(request.url,'http://localhost').pathname);
  if(!name.startsWith(root+path.sep)||!fs.existsSync(name)||!fs.statSync(name).isFile()){
    response.writeHead(404).end();return;
  }
  response.setHeader('Content-Type',mime[path.extname(name)]??'application/octet-stream');
  fs.createReadStream(name).pipe(response);
});

async function verifyMode(browser,url,mode){
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce',serviceWorkers:'block'});
  try{
    await page.addInitScript(()=>{
      localStorage.setItem('ironOrbitMusicVolume','0');
      localStorage.setItem('ironOrbitCombatVoice',JSON.stringify({enabled:false,volume:50}));
      window.urlsByBuffer=new WeakMap();
      window.playedEffects=[];
      const data=Response.prototype.arrayBuffer;
      const buffersByUrl=new WeakMap();
      Response.prototype.arrayBuffer=async function(){
        const bytes=await data.call(this);
        if(this.url.includes('/audio/sfx/'))buffersByUrl.set(bytes,this.url);
        return bytes;
      };
      const decode=AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData=function(bytes,...callbacks){
        const url=buffersByUrl.get(bytes);
        const result=decode.call(this,bytes,...callbacks);
        if(url)result.then(buffer=>urlsByBuffer.set(buffer,url),()=>{});
        return result;
      };
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        const url=urlsByBuffer.get(this.buffer);
        if(url)playedEffects.push(url);
        return start.call(this,...args);
      };
    });
    await page.goto(url);
    await page.locator('#titleStart').click();
    await page.locator('#newSetup').click();
    await page.locator('[data-command-mode="'+mode+'"]').click();
    if(mode==='campaign'){
      await page.locator('#confirmDialog[open], #strategy:not([hidden])').first().waitFor();
      if(await page.locator('#confirmDialog').isVisible())await page.locator('#confirmAccept').click();
      await page.locator('#strategyAction').click({timeout:45000});
    }else await page.locator('#new').click();
    await page.waitForFunction(()=>inMatch&&!battleAssetsPending&&!busy&&!windWarning&&!$('angle').disabled,{}, {timeout:45000});
    if(mode==='campaign'){
      await page.evaluate(()=>{
        adjustAim('angle',units[0].angle+10);
        adjustAim('power',units[0].power+12);
      });
    }
    await page.waitForFunction(()=>canFireWeapon(units[0],0),{}, {timeout:10000});
    await page.evaluate(async()=>{
      await soundEffects.warm(['weapons.rail_mortar_fire','weapons.rail_mortar_impact']);
      const mixProbe=audio.createAnalyser();
      soundEffects.output(audio).connect(mixProbe);
      window.mixProbe=mixProbe;
    });
    await page.locator('#fire').click();
    await page.waitForFunction(()=>playedEffects.some(url=>url.includes('rail_mortar_fire')),{}, {timeout:12000});
    await page.waitForFunction(()=>{
      const samples=new Float32Array(mixProbe.fftSize);
      mixProbe.getFloatTimeDomainData(samples);
      return samples.some(sample=>Math.abs(sample)>.001);
    },{}, {timeout:5000});
    await page.waitForFunction(()=>playedEffects.some(url=>url.includes('rail_mortar_impact')),{}, {timeout:15000});
    assert.equal(await page.evaluate(()=>mode),mode);
  }finally{await page.close();}
}

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await browserType.launch();
    const url='http://127.0.0.1:'+server.address().port+'/index.html';
    for(const mode of ['arcade','campaign'])await verifyMode(browser,url,mode);
    console.log(engine+' played cinematic Rail Mortar firing and impact audio in Campaign and Arcade. The live master bus produced a nonzero signal.');
  }finally{
    await browser?.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
