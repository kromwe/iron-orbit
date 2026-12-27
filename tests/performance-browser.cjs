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
      window.imageTimings=[];
      const descriptor=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
      Object.defineProperty(HTMLImageElement.prototype,'src',{...descriptor,set(value){
        const start=performance.now();
        this.addEventListener('load',()=>{
          window.measuredImages.set(this.currentSrc,this.naturalWidth*this.naturalHeight*4);
          window.imageTimings.push({file:new URL(this.currentSrc).pathname,start,end:performance.now()});
        },{once:true});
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
      const phases=await page.evaluate(()=>({navigation:performance.getEntriesByType('navigation')[0]?.duration,
        loadedImages:window.imageTimings.slice(0,20),titleImages:[...document.querySelectorAll('#titleScreen img')].map(image=>[image.currentSrc,image.complete])}));
      return {menuReadyMs,interactiveMs:round(performance.now()-nav),traffic:traffic(),memory:await memory(),phases};
    };
    if(process.env.IRON_ORBIT_CAMPAIGN_ART_TIMING==='1'){
      const cold=await start();
      const startupBattlefieldRequests=requests.filter(({name})=>name.endsWith('/background.webp')&&name.startsWith('/assets/environments/')).length;
      assert.equal(startupBattlefieldRequests,0);
      await page.evaluate(()=>{
        const create=newCampaign;
        newCampaign=()=>{create();campaign.environmentSeed=291;};
        const voice=$('combatVoiceEnabled');
        voice.checked=false;
        voice.dispatchEvent(new Event('change'));
      });
      const campaignStart=performance.now();
      await page.locator('#newSetup').click();
      await page.locator('[data-command-mode="campaign"]').click();
      if(await page.locator('#strategyAux').count())await page.locator('#strategyAux').click({timeout:45000});
      await page.waitForFunction(()=>campaignLibraryLoaded&&strategyView==='galaxy'&&!$('strategy').hidden);
      const galaxyMs=round(performance.now()-campaignStart);
      for(const view of ['galaxy','sector','system','missions'])
        await page.locator('#strategy[data-view="'+view+'"] #strategyCards button').first().click();
      await page.waitForFunction(()=>strategyView==='briefing'&&$('strategyScene').naturalWidth>0);
      const launch=performance.now();
      await page.locator('#strategyAction').click();
      await page.waitForFunction(()=>inMatch&&!battleAssetsPending&&environmentArt[biome]?.background?.image.naturalWidth);
      const missionReadyMs=round(performance.now()-launch);
      const mission=await page.evaluate(()=>({id:activeSectorMission().id,artwork:activeSectorMission().artwork,
        cacheBytes:imageCacheBytes}));
      const result={engine,viewport:'1280x800',menuReadyMs:cold.menuReadyMs,interactiveMs:cold.interactiveMs,
        startupTraffic:cold.traffic,startupBattlefieldRequests,galaxyMs,missionReadyMs,mission,missionMemory:await memory()};
      assert.deepEqual(errors,[]);
      console.log('CAMPAIGN_ART_TIMING '+JSON.stringify(result));
      if(process.env.IRON_ORBIT_PERFORMANCE_OUTPUT)fs.writeFileSync(process.env.IRON_ORBIT_PERFORMANCE_OUTPUT,JSON.stringify(result,null,2));
      return;
    }
    const swStart=performance.now();
    const cold=await start();
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    const sw={installMs:round(performance.now()-swStart),atReady:traffic()};
    requests=[];
    const cached=await start();
    await page.locator('#newSetup').click();
    await page.locator('[data-command-mode="arcade"]').click();
    await page.evaluate(()=>{
      const originalDeploy=deploy;
      const random=Math.random;
      // The title's ambient timer and the hangar animation advance on real
      // time. Seed the synchronous deployment itself so they cannot change it.
      window.seededDeployment=(seed,action)=>{
        groundArrivalSeed[0]=seed;
        Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
        try{return action();}finally{Math.random=random;}
      };
      deploy=(...args)=>{
        deploy=originalDeploy;
        return seededDeployment(149,()=>originalDeploy(...args));
      };
    });
    await page.evaluate(()=>{
      window.deployProfile={start:performance.now(),images:window.imageTimings.length};
      const prep=typeof prepareCurrentBattleAssets==='function'?prepareCurrentBattleAssets:null;
      if(prep)prepareCurrentBattleAssets=()=>{
        prepareCurrentBattleAssets=prep;
        const before=performance.now(), load=requestImageAsset;
        window.restoreImageProbe=()=>{requestImageAsset=load;};
        requestImageAsset=(url,priority)=>{
          const start=performance.now();
          const request=load(url,priority);
          request.ready.then(()=>deployProfile.critical.push({
            file:new URL(url,location.href).pathname,ms:performance.now()-start
          }),()=>{});
          return request;
        };
        deployProfile.critical=[];
        prep();
        deployProfile.scheduleMs=performance.now()-before;
      };
      const watch=()=>{
        if(inMatch){
          if(!windWarning)deployProfile.scanMs??=performance.now()-deployProfile.start;
          if(typeof battleAssetsPending==='undefined'||!battleAssetsPending)
            deployProfile.artMs??=performance.now()-deployProfile.start;
          if(!groundDeploymentPending())deployProfile.arrivalMs??=performance.now()-deployProfile.start;
        }
        if(deployProfile.arrivalMs==null||deployProfile.scanMs==null||deployProfile.artMs==null)
          requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });
    const deployStart=performance.now();
    await page.locator('#new').click();
    await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!busy);
    const deploymentMs=round(performance.now()-deployStart);
    const deployment=await page.evaluate(()=>{
      window.restoreImageProbe?.();
      return {...deployProfile,critical:deployProfile.critical?.sort((a,b)=>b.ms-a.ms).slice(0,8),
        images:window.imageTimings.slice(deployProfile.images).sort((a,b)=>(b.end-b.start)-(a.end-a.start)).slice(0,8)};
    });
    const frames=async()=>page.evaluate(async()=>{
      const samples=[];
      let last=await new Promise(requestAnimationFrame);
      for(let i=0;i<100;i++){
        const now=await new Promise(requestAnimationFrame);
        samples.push(now-last);last=now;
      }
      const percentile=(values,p)=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length*p)];
      return {median:percentile(samples,.5),p95:percentile(samples,.95),maximum:Math.max(...samples),
        first25p95:percentile(samples.slice(0,25),.95),last75p95:percentile(samples.slice(25),.95)};
    });
    const formation=()=>page.evaluate(()=>({biome,vehicles:groundVehicleRoster.length,
      units:units.map(({factionId,enemyUnitId,vehicleId,x,t})=>[factionId,enemyUnitId,vehicleId,x,t]),
      terrain:Array.from({length:11},(_,i)=>Math.round(terrain[100*i]))}));
    const normalFormation=await formation();
    const openingPanorama=await page.evaluate(()=>environmentArt[biome]?.background?.image.currentSrc);
    const normal=await frames();
    await page.evaluate(()=>{
      round=8;arcade.recent=[];
      seededDeployment(1488,()=>deploy(true,'arcade'));
    });
    await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!busy);
    const stressFormation=await formation();
    await page.evaluate(()=>{
      window.showStressEffects=()=>{
        const craft=spawnCombatAircraft('viper',battleProfile,W);
        Object.assign(craft,{x:610,y:165});
        aircraftSupport.active=craft;
        orbitalBeam={x:470,y:ground(470),age:orbital.impactVisual+5};
        aircraftSupport.wrecks=[{id:1,aircraftId:'talon',fromX:570,fromY:160,x:670,facing:-1,ticks:combatAircraft.talon.crash[0]+15}];
        effects=Array.from({length:72},(_,i)=>({x:160+i*11,y:285+(i%5)*16,w:2,r:24,age:i%30,life:600,profile:weaponProfiles['Inferno Shell']}));
      };
      showStressEffects();
    });
    const stressStart=await page.evaluate(()=>performance.now());
    const intensive=await frames();
    const assetsDuringStress=await page.evaluate(start=>window.imageTimings.filter(item=>item.end>=start),stressStart);
    let warmedIntensive;
    // The warmed replay is an A/B diagnostic for the candidate. Both builds
    // still run the identical unmodified live workload above.
    if(engine==='webkit'&&await page.evaluate(()=>typeof requestImageAsset==='function')){
      await page.evaluate(async()=>{
        // Re-run the same effect ages and scene after the aircraft textures
        // have arrived. The first run includes the actual first-use costs.
        const images=['viper-body','viper-rotor','talon-wreck'].map(name=>combatAircraftImage(name));
        await Promise.all(images.map(async image=>{
          if(!image.complete||!image.naturalWidth){
            await new Promise((resolve,reject)=>{
              image.addEventListener('load',resolve,{once:true});
              image.addEventListener('error',reject,{once:true});
            });
          }
          await image.decode();
        }));
        showStressEffects();
      });
      warmedIntensive=await frames();
    }
    const renderProfile=await page.evaluate(async()=>{
      if(typeof drawBattleBackdrop!=='function')return null;
      const prepared=drawBattleBackdrop;
      const drawOriginal=draw;
      const direct=(image,cover)=>{
        if(cover)drawEnvironmentCover(g,image,W,H);
        else g.drawImage(image,0,0,W,H);
      };
      const result=[];
      try{
        // Freeze the combat steps for this isolated renderer A/B. Every sample
        // paints the same actual combat frame and retains the full effects.
        paused=true;
        showStressEffects();
        for(const mode of ['cached','direct','cached','direct']){
          const backdrop=mode==='cached'?prepared:direct;
          const frameTimes=[], drawTimes=[], backdropTimes=[];
          drawBattleBackdrop=(...args)=>{
            const before=performance.now();
            backdrop(...args);
            backdropTimes.push(performance.now()-before);
          };
          let last;
          for(let i=0;i<31;i++){
            const now=await new Promise(requestAnimationFrame);
            if(last!==undefined)frameTimes.push(now-last);
            last=now;
            const before=performance.now();
            drawOriginal();
            drawTimes.push(performance.now()-before);
          }
          const p95=values=>values.sort((a,b)=>a-b)[Math.floor(values.length*.95)];
          result.push({mode,frame:p95(frameTimes),draw:p95(drawTimes),backdrop:p95(backdropTimes)});
        }
      }finally{
        paused=false;
        drawBattleBackdrop=prepared;
      }
      return result;
    });
    const battles=[await memory()];
    for(let i=0;i<3;i++){
      await page.evaluate(()=>{leaveMatch();$('mode').value='arcade';startArcade();});
      await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!busy);
      battles.push(await memory());
    }
    assert.deepEqual(errors,[]);
    const decodeProfile=await page.evaluate(async battle=>{
      const title=document.querySelector('.title-space img').currentSrc;
      const files=[title,battle].filter(Boolean);
      const results=[];
      for(const file of files){
        const start=performance.now();
        const bytes=await (await fetch(file)).blob();
        const downloaded=performance.now();
        const image=new Image();
        const objectURL=URL.createObjectURL(bytes);
        try{
          image.src=objectURL;
          await image.decode();
          results.push({file:new URL(file).pathname,bytes:bytes.size,
            retrievalMs:downloaded-start,decodeMs:performance.now()-downloaded});
        }finally{URL.revokeObjectURL(objectURL);}
      }
      return results;
    },openingPanorama);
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
    const record={engine,viewport:'1280x800',cold,cached,sw,installed,firstDeploymentMs:deploymentMs,deployment,normalFormation,stressFormation,normal,intensive,warmedIntensive,assetsDuringStress,renderProfile,decodeProfile,battles,audio};
    console.log('PROFILE '+JSON.stringify({engine,deployment,normalFormation,stressFormation,renderProfile,startup:[cold.phases,cached.phases]}));
    if(process.env.IRON_ORBIT_PERFORMANCE_OUTPUT)fs.writeFileSync(process.env.IRON_ORBIT_PERFORMANCE_OUTPUT,JSON.stringify(record,null,2));
    if(await page.evaluate(()=>Boolean(document.getElementById('prepareOffline')))){
      // Download from Mission Control with the same profile after releasing the battle renderer.
      await page.close();
      page=await openPage();
      await start();
      await page.locator('#settingsSetup').click();
      // Wait for the initial status response before requesting the download.
      const ready=page.getByText('All game assets available offline.',{exact:true});
      await page.waitForFunction(()=>/assets stored|available offline/.test($('offlineAssetStatus').textContent));
      if(!await ready.isVisible())await page.locator('#prepareOffline').click();
      await ready.waitFor({timeout:90000});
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
