'use strict';

const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png',
  '.jpg':'image/jpeg','.webp':'image/webp','.wav':'audio/wav','.webmanifest':'application/manifest+json'};
const server=http.createServer((request,response)=>{
  const file=path.resolve(root,'.'+new URL(request.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep)){response.writeHead(403).end();return;}
  fs.stat(file,(error,stat)=>{
    if(error||!stat.isFile()){response.writeHead(404).end();return;}
    response.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
    fs.createReadStream(file).pipe(response);
  });
});

async function title(page,url){
  await page.goto(url,{waitUntil:'load'});
  await page.locator('#titleStart.shown').click({timeout:30000});
  await page.waitForFunction(()=>$('titleScreen').hidden);
}

async function musicSignal(page,track){
  await page.waitForFunction(track=>audio?.state==='running'&&playingTheme===track,track,{timeout:4500});
  return page.evaluate(async ()=>{
    const probe=audio.createAnalyser();
    probe.fftSize=2048;
    themeGain.connect(probe);
    const samples=new Float32Array(probe.fftSize);
    let peak=0;
    try {
      for(let i=0;i<18;i++){
        await new Promise(resolve=>setTimeout(resolve,55));
        probe.getFloatTimeDomainData(samples);
        for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
      }
      return {peak,gain:themeGain.gain.value,sampleRate:audio.sampleRate};
    }finally{themeGain.disconnect(probe);}
  });
}

async function audible(page,track,label){
  const result=await musicSignal(page,track);
  assert.ok(result.peak>.0001,label+' '+JSON.stringify(result));
  console.log(label,JSON.stringify(result));
  return result;
}

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/index.html';
  const webkitOnly=process.env.IRON_ORBIT_WEBKIT_AUDIO==='1';
  const browser=await (webkitOnly?webkit.launch():chromium.launch({channel:process.env.IRON_ORBIT_BROWSER_CHANNEL||undefined}));
  console.log('Browser version',browser.version());
  try{
    const uncached=await browser.newContext({serviceWorkers:'block'});
    const fresh=await uncached.newPage();
    await title(fresh,url);
    assert.equal(await fresh.evaluate(()=>musicVolume),30);
    await audible(fresh,'main-theme','fresh/uncached main theme');
    await fresh.evaluate(()=>{
      $('mode').value='campaign';
      newCampaign();campaign.route[0]='Highlands';
      $('map').value=campaignMissionWorld(1);
      deploy();
    });
    await audible(fresh,'highlands','Campaign Highlands');
    await fresh.locator('#menuBack').click();
    await fresh.locator('#pauseMenu').waitFor({state:'visible'});
    await audible(fresh,'highlands','Highlands during pause');
    await fresh.locator('#pauseResume').click();
    await audible(fresh,'highlands','Highlands after resume');
    for(const [world,track] of [['Lunar frontier','lunar'],['Ruined city','urban'],['Volcanic','volcanic']]){
      await fresh.evaluate(world=>selectBattleSoundtrack(world),world);
      await audible(fresh,track,'uncached '+track);
    }
    await fresh.evaluate(()=>selectBattleSoundtrack());
    await audible(fresh,'main-theme','returning to main theme');
    await uncached.close();
    if(webkitOnly)return;

    const cached=await browser.newContext();
    const installer=await cached.newPage();
    await title(installer,url);
    await installer.evaluate(async ()=>{
      await navigator.serviceWorker.ready;
      localStorage.setItem('ironOrbitMusicVolume','37');
    });
    await cached.setOffline(true);
    const returning=await cached.newPage();
    await title(returning,url);
    assert.ok(await returning.evaluate(()=>navigator.serviceWorker.controller));
    assert.equal(await returning.evaluate(()=>musicVolume),37);
    await audible(returning,'main-theme','returning/offline cached main theme');
    await returning.evaluate(()=>combatComputer.tactical('soundtrack-test','Computer online.',4));
    await returning.waitForFunction(()=>combatMusicDucked);
    await returning.waitForFunction(()=>Math.abs(themeGain.gain.value-.222)<.004);
    await audible(returning,'main-theme','ducked but audible');
    await returning.waitForFunction(()=>!combatMusicDucked);
    await returning.waitForFunction(()=>Math.abs(themeGain.gain.value-.37)<.005);
    await audible(returning,'main-theme','music restored after ducking');
    await returning.evaluate(()=>setMusicVolume(0));
    await returning.waitForTimeout(100);
    assert.ok((await musicSignal(returning,'main-theme')).peak<.0001,'intentional mute');
    await returning.evaluate(()=>setMusicVolume(37));
    await audible(returning,'main-theme','volume restored after mute');
    await cached.close();

    const interrupted=await browser.newContext({serviceWorkers:'block'});
    const page=await interrupted.newPage();
    let attempts=0, failFirst;
    await page.route('**/main-theme.wav?*',async route=>{
      attempts++;
      if(attempts===2){
        await route.fulfill({status:200,contentType:'audio/wav',body:'incomplete WAV'});
        return;
      }
      if(attempts!==1){await route.continue();return;}
      await new Promise(resolve=>{failFirst=resolve;});
      await route.abort('failed');
    });
    await title(page,url);
    assert.equal(typeof failFirst,'function','startup request held through the initial gesture');
    failFirst();
    try{
      await audible(page,'main-theme','fetch aborted after title gesture, second response failed decoding, then recovered');
    }catch(error){
      // Voice and effects can still use a running audio context while the soundtrack is silent.
      const state=await page.evaluate(async ()=>{
        const ctx=audio, probe=ctx.createAnalyser();
        const gain=ctx.createGain(), tone=ctx.createOscillator();
        const data=new Float32Array(probe.fftSize);
        gain.gain.value=.03; tone.connect(gain);gain.connect(probe);gain.connect(ctx.destination);
        tone.start();await new Promise(resolve=>setTimeout(resolve,120));
        probe.getFloatTimeDomainData(data);tone.stop();tone.disconnect();gain.disconnect();
        return {context:ctx.state,track:playingTheme??null,effectsPeak:Math.max(...data.map(Math.abs))};
      });
      console.error('Music startup failure',JSON.stringify({attempts,...state}));
      throw error;
    }
    assert.equal(attempts,3,'retries recover within the bounded budget');
    await interrupted.close();
  }finally{
    await browser.close();
    server.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
