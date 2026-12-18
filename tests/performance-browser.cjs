'use strict';
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium,webkit}=require('playwright');
const root=path.resolve(process.env.IRON_ORBIT_PERFORMANCE_ROOT||path.join(__dirname,'..'));
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.wav':'audio/wav','.flac':'audio/flac','.json':'application/json','.webmanifest':'application/manifest+json'};
let requests=[],workerRevision=0,networkDisabled=false;
const server=http.createServer((req,res)=>{
  if(networkDisabled){req.socket.destroy();return;}
  const name=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,'.'+name);
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  fs.stat(file,(err,stat)=>{
    if(err||!stat.isFile())return res.writeHead(404).end();
    const item={name,bytes:0};
    requests.push(item);
    if(name==='/sw.js'&&workerRevision){
      const script=Buffer.concat([fs.readFileSync(file),Buffer.from('\n// Benchmark worker update '+workerRevision)]);
      item.bytes=script.length;
      return res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(script);
    }
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream',
      'Content-Length':stat.size,'Cache-Control':'no-store'});
    const stream=fs.createReadStream(file);
    stream.on('data',chunk=>item.bytes+=chunk.length);
    res.on('close',()=>stream.destroy());
    stream.pipe(res);
  });
});
const round=value=>Math.round(value*10)/10;
const traffic=()=>({requests:requests.length,bytes:requests.reduce((sum,row)=>sum+row.bytes,0)});
async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/index.html';
  const engine=process.env.IRON_ORBIT_BROWSER||'chromium';
  const browser=await ({chromium,webkit})[engine].launch();
  try{
    const context=await browser.newContext({viewport:{width:1280,height:800}});
    await context.addInitScript(()=>{
      window.measuredImages=new Map();
      const descriptor=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
      Object.defineProperty(HTMLImageElement.prototype,'src',{...descriptor,set(value){
        this.addEventListener('load',()=>window.measuredImages.set(this.currentSrc,this.naturalWidth*this.naturalHeight*4),{once:true});
        descriptor.set.call(this,value);
      }});
      window.decoding=[];
      const original=AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData=function(bytes,...args){
        const start=performance.now(),size=bytes.byteLength;
        return original.call(this,bytes,...args).then(buffer=>{
          window.decoding.push({ms:performance.now()-start,bytes:size,decodedBytes:buffer.length*buffer.numberOfChannels*4});
          return buffer;
        });
      };
    });
    const errors=[];
    const openPage=async()=>{
      const tab=await context.newPage();
      tab.setDefaultTimeout(45000);
      tab.on('pageerror',error=>errors.push(error.message));
      return tab;
    };
    let page=await openPage();
    const memory=async()=>{
      const client=engine==='chromium'?await context.newCDPSession(page):null;
      try{
        if(client)await client.send('HeapProfiler.collectGarbage');
        const heap=client?(await client.send('Runtime.getHeapUsage')).usedSize:null;
        const textures=await page.evaluate(()=>({documentImageBytes:([...document.images].filter(i=>i.naturalWidth)
          .reduce((bytes,i)=>bytes+i.naturalWidth*i.naturalHeight*4,0)),cumulativeLoadedTextureBytes:[...window.measuredImages.values()].reduce((a,b)=>a+b,0),
          activeEnvironmentTextureBytes:Object.values(environmentArt).flatMap(art=>[art.background,...Object.values(art.materials??{}),...art.weather])
            .filter(asset=>asset?.image.naturalWidth).reduce((total,{image})=>total+4*image.naturalWidth*image.naturalHeight,0)}));
        return {heapBytes:heap,...textures};
      }finally{await client?.detach();}
    };
    const start=async()=>{
      const nav=performance.now();
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>!$('newSetup').disabled);
      const menuReadyMs=round(performance.now()-nav);
      await page.locator('#titleStart').click();
      await page.waitForFunction(()=>$('titleScreen').hidden);
      return {menuReadyMs,interactiveMs:round(performance.now()-nav),traffic:traffic(),memory:await memory()};
    };
    const swStart=performance.now();
    const cold=await start();
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    const sw={installMs:round(performance.now()-swStart),atReady:traffic()};
    requests=[];
    const cached=await start();
    await page.locator('#newSetup').click();
    await page.locator('[data-command-mode="arcade"]').click();
    await page.evaluate(()=>{let seed=149;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
    const deployStart=performance.now();
    await page.locator('#new').click();
    await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!busy);
    const deploymentMs=round(performance.now()-deployStart);
    const frames=async intensive=>page.evaluate(async intensive=>{
      if(intensive){
        const craft=spawnCombatAircraft('viper',battleProfile,W);
        Object.assign(craft,{x:610,y:165});
        aircraftSupport.active=craft;
        for(let i=0;i<72;i++)effects.push({x:160+i*11,y:285+(i%5)*16,w:2,r:24,age:i%30,life:600,profile:weaponProfiles['Inferno Shell']});
      }
      const samples=[];
      let last=await new Promise(requestAnimationFrame);
      for(let i=0;i<100;i++){
        const now=await new Promise(requestAnimationFrame);
        samples.push(now-last);last=now;
      }
      samples.sort((a,b)=>a-b);
      return {median:samples[50],p95:samples[95],maximum:samples.at(-1)};
    },intensive);
    const normal=await frames(false);
    await page.evaluate(()=>{round=8;deploy(true,'arcade');});
    await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!busy);
    await page.evaluate(()=>{
      orbitalBeam={x:470,y:ground(470),age:orbital.impactVisual+5};
      aircraftSupport.wrecks.push({id:1,aircraftId:'talon',fromX:570,fromY:160,x:670,facing:-1,ticks:combatAircraft.talon.crash[0]+15});
    });
    const intensive=await frames(true);
    const battles=[await memory()];
    for(let i=0;i<3;i++){
      await page.evaluate(()=>{leaveMatch();$('mode').value='arcade';startArcade();});
      await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!busy);
      battles.push(await memory());
    }
    assert.deepEqual(errors,[]);
    const audio=await page.evaluate(()=>({decodes:window.decoding,downloads:performance.getEntriesByType('resource')
      .filter(entry=>/assets\/audio\//.test(entry.name)).map(entry=>({file:new URL(entry.name).pathname,ms:entry.duration,bytes:entry.encodedBodySize}))}));
    const installed=execFileSync('git',['ls-files','-z','index.html','manifest.webmanifest','sw.js','css','js','assets','icon.png','icon512.png'],{cwd:root}).toString().split('\0')
      .filter(Boolean).reduce((sum,name)=>sum+fs.statSync(path.join(root,name)).size,0);
    const updateStart=performance.now(), updateRequests=requests.length;
    workerRevision++;
    await page.evaluate(async()=>{const registration=await navigator.serviceWorker.ready;await registration.update();});
    await page.waitForFunction(async()=>Boolean((await navigator.serviceWorker.getRegistration())?.waiting));
    sw.updateMs=round(performance.now()-updateStart);
    sw.updateTraffic={requests:requests.length-updateRequests,bytes:requests.slice(updateRequests).reduce((total,row)=>total+row.bytes,0)};
    const record={engine,viewport:'1280x800',cold,cached,sw,installed,firstDeploymentMs:deploymentMs,normal,intensive,battles,audio};
    console.log('TIMING '+JSON.stringify(record));
    if(process.env.IRON_ORBIT_PERFORMANCE_OUTPUT)fs.writeFileSync(process.env.IRON_ORBIT_PERFORMANCE_OUTPUT,JSON.stringify(record,null,2));
    if(await page.evaluate(()=>Boolean(document.getElementById('prepareOffline')))){
      // Download from Mission Control with the same profile after releasing the battle renderer.
      await page.close();
      page=await openPage();
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.evaluate(async()=>{
        const profile=await navigator.serviceWorker.ready;
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('Offline download did not finish')),90000);
          function receive(event){
            if(event.data?.type!=='offline-assets'||event.data.message==='preparing')return;
            clearTimeout(timer);
            navigator.serviceWorker.removeEventListener('message',receive);
            if(event.data.message==='ready')resolve();
            else reject(Error('Offline download '+JSON.stringify(event.data)));
          }
          navigator.serviceWorker.addEventListener('message',receive);
          (navigator.serviceWorker.controller??profile.active).postMessage({type:'offline-prepare'});
        });
      });
      // Stop serving responses while leaving service workers in the normal browser network mode.
      networkDisabled=true;
      await start();
      await page.evaluate(()=>{$('mode').value='arcade';startArcade();});
      await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!busy);
      assert.ok(await page.evaluate(()=>environmentArt[biome]?.materials?.surface?.image.naturalWidth>0));
      assert.deepEqual(errors,[]);
      record.offlineReplay=true;
    }
    console.log('PERFORMANCE '+JSON.stringify(record));
    if(process.env.IRON_ORBIT_PERFORMANCE_OUTPUT)fs.writeFileSync(process.env.IRON_ORBIT_PERFORMANCE_OUTPUT,JSON.stringify(record,null,2));
  }finally{await browser.close();server.close();}
}
main().catch(error=>{console.error(error);server.close();process.exitCode=1;});
