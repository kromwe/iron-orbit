'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

const root=path.resolve(process.env.IRON_ORBIT_PERFORMANCE_ROOT||path.join(__dirname,'..'));
const upgradeRoot=process.env.IRON_ORBIT_UPGRADE_ROOT;
let servingRoot=root;
const engine=process.env.IRON_ORBIT_BROWSER||'chromium';
const candidate=!process.env.IRON_ORBIT_PERFORMANCE_ROOT;
const sampleOnly=process.env.IRON_ORBIT_PERFORMANCE_SAMPLE==='1';
const muteVoice=process.env.IRON_ORBIT_PERFORMANCE_MUTE_VOICE==='1';
const buildOf=root=>fs.readFileSync(path.join(root,'js/config.js'),'utf8').match(/build: '([0-9]+)'/)[1];
const cacheOf=root=>fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/const CACHE = '([^']+)'/)[1];
const output=process.env.IRON_ORBIT_PERFORMANCE_OUTPUT;
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json',
  '.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.wav':'audio/wav','.flac':'audio/flac'};
let offline=false, requests=[];
const server=http.createServer((request,response)=>{
  if(offline){request.socket.destroy();return;}
  const name=new URL(request.url,'http://localhost').pathname;
  const file=path.resolve(servingRoot,'.'+name);
  if(!file.startsWith(servingRoot+path.sep)){response.writeHead(403).end();return;}
  fs.stat(file,(error,info)=>{
    if(error||!info.isFile()){response.writeHead(404).end();return;}
    const record={name,bytes:0};requests.push(record);
    response.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream',
      'Content-Length':info.size,'Cache-Control':'no-store'});
    const stream=fs.createReadStream(file);
    stream.on('data',chunk=>record.bytes+=chunk.length);
    response.on('close',()=>stream.destroy());
    stream.pipe(response);
  });
});

const traffic=()=>({requests:requests.length,bytes:requests.reduce((sum,entry)=>sum+entry.bytes,0)});
const ms=since=>Math.round(performance.now()-since);
const sheet=[];
async function exerciseUpgrade(browser,url) {
  offline=false;
  servingRoot=path.resolve(upgradeRoot);
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  const previousBuild=buildOf(servingRoot),latestBuild=buildOf(root);
  const previousCache=cacheOf(servingRoot),latestCache=cacheOf(root);
  try{
    const old=await context.newPage();
    old.setDefaultTimeout(50000);
    await old.goto(url);
    await old.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await old.reload();
    await old.waitForFunction(build=>Boolean(navigator.serviceWorker.controller)&&gameBuild.build===build,previousBuild);
    await old.locator('#titleStart').click();
    await old.locator('#settingsSetup').click();
    await old.locator('#menuMusicVolume').evaluate(input=>{
      input.value='34';
      input.dispatchEvent(new Event('input'));
    });
    await old.keyboard.press('Escape');
    await old.locator('#newSetup').click();
    await old.locator('[data-command-mode="campaign"]').click();
    await old.locator('#new').click();
    for(const view of ['galaxy','sector','system','briefing']){
      await old.locator('#strategy[data-view="'+view+'"]').waitFor();
      await old.locator(view==='briefing'?'#strategyAction':'#strategyCards button').first().click();
    }
    await old.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!busy);
    const previous=await old.evaluate(()=>{
      if(!saveCheckpoint())throw Error('Unable to create the BUILD 0150 manual checkpoint');
      return {raw:readCheckpoint().raw,world:biome};
    });
    if(previousBuild==='0151')await old.waitForFunction(async()=>{
      const cache=await caches.open('iron-orbit-content-v1');
      return (await cache.keys()).some(key=>key.url.includes('/announcements.wav'));
    });
    servingRoot=root;
    await old.evaluate(async()=>{const registration=await navigator.serviceWorker.ready;await registration.update();});
    await old.waitForFunction(async()=>Boolean((await navigator.serviceWorker.getRegistration())?.waiting));
    assert.equal(await old.evaluate(()=>gameBuild.build),previousBuild,'old clients retain their running release');
    await old.close();
    let latest;
    for(let retry=0;retry<5;retry++){
      latest=await context.newPage();
      latest.setDefaultTimeout(50000);
      await latest.goto(url);
      if(await latest.evaluate(()=>gameBuild.build)===latestBuild)break;
      await latest.close();
      latest=null;
      await new Promise(resolve=>setTimeout(resolve,200));
    }
    assert.ok(latest,'The new worker activated when the previous clients closed');
    await latest.locator('#titleStart').click();
    await latest.locator('#settingsSetup').click();
    assert.equal(await latest.locator('#menuMusicVolume').inputValue(),'34');
    await latest.keyboard.press('Escape');
    assert.equal(await latest.evaluate(()=>readCheckpoint().raw),previous.raw);
    await latest.locator('#resume').click();
    await latest.waitForFunction(world=>inMatch&&biome===world,previous.world);
    const caches=await latest.evaluate(()=>window.caches.keys());
    assert.ok(caches.includes(latestCache)&&!caches.includes(previousCache));
    if(previousBuild==='0151'){
      assert.ok(await latest.evaluate(async()=>{
        const cache=await window.caches.open('iron-orbit-content-v1');
        const keys=await cache.keys();
        return !keys.some(key=>key.url.includes('/announcements.wav'))&&keys.some(key=>key.url.includes('title-background.webp'));
      }),'Stale atlas retired while unchanged artwork stays cached');
    }
    return {from:previousBuild,to:latestBuild,checkpoint:true,settings:true,retiredCache:true};
  }finally{
    servingRoot=root;
    await context.close();
  }
}

async function exerciseLargeChart(page){
  const measured=await page.evaluate(()=>{
    leaveMatch();
    newCampaign();
    const template=campaignGalaxy.sectors[0];
    const prototype=template.stages[0];
    campaignGalaxy.sectors=Array.from({length:100},(_,index)=>({
      ...template,id:'scale-'+index,names:['Simulation sector '+index],
      chart:{...template.chart,x:6+index%10*9.6,y:6+Math.floor(index/10)*9.6},
      stages:Array.from({length:50},(_,mission)=>({...prototype,id:'battle-'+mission,
        sites:[{...prototype.sites[0],id:'world-'+mission%10}]}))
    }));
    campaignLibraryLoaded=true;
    campaign.environmentSeed=152;
    const before=performance.now();
    selectCampaignSector(campaignGalaxy.sectors[0]);
    openSectorMap('galaxy');
    const ready=performance.now();
    return {openMs:Math.round(ready-before),locations:$('strategyCards').children.length,
      paintings:$('strategyCards').querySelectorAll('.strategy-body').length};
  });
  assert.equal(measured.locations,100);
  assert.equal(measured.paintings,0,'Galactic chart does not open planetary textures');
  await page.locator('#strategyCards button').nth(99).evaluate(button=>button.click());
  await page.locator('#strategy[data-view="sector"]').waitFor();
  const active=await page.evaluate(()=>({id:campaign.sector.id,planets:campaign.sector.planets.length,
    missions:campaign.sector.missions.length}));
  assert.deepEqual(active,{id:'scale-99',planets:10,missions:50});
  return measured;
}

async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/index.html';
  const browser=await ({chromium,webkit})[engine].launch();
  try{
    const context=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true});
    await context.addInitScript(mute=>{
      if(mute)localStorage.setItem('ironOrbitCombatVoice','{"enabled":false}');
      window.strategicTrace={decodes:[],voice:[],phases:{}};
      const trace=window.strategicTrace;
      const imageDecode=HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode=function(){
        const begin=performance.now();
        return imageDecode.call(this).finally(()=>trace.decodes.push({kind:'image',url:this.currentSrc,ms:performance.now()-begin}));
      };
      const audioDecode=BaseAudioContext.prototype.decodeAudioData;
      BaseAudioContext.prototype.decodeAudioData=function(bytes,...callbacks){
        const begin=performance.now(),size=bytes.byteLength;
        return audioDecode.call(this,bytes,...callbacks).then(buffer=>{
          trace.decodes.push({kind:'audio',bytes:size,ms:performance.now()-begin});
          return buffer;
        });
      };
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        const result=start.apply(this,args);
        if(this.buffer?.numberOfChannels===1&&this.buffer.sampleRate===22050)trace.voice.push(performance.now());
        return result;
      };
    },muteVoice);
    const page=await context.newPage();
    page.setDefaultTimeout(45000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    async function startup(){
      const since=performance.now();
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.locator('#titleStart').click();
      await page.locator('#newSetup').waitFor();
      return {ms:ms(since),traffic:traffic()};
    }
    const since=performance.now();
    const cold=await startup();
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    const workerReady={ms:ms(since),traffic:traffic()};
    if(candidate)assert.ok(!requests.some(record=>record.name.includes('/assets/images/strategic/')),'title downloads no strategic bitmaps');
    requests=[];
    const cached=await startup();

    await page.evaluate(()=>{
      strategicTrace.cpu={};
      function measure(name,fn){
        const times=strategicTrace.cpu[name]=[];
        return function(...args){
          const start=performance.now();
          try{return fn.apply(this,args);}
          finally{times.push(performance.now()-start);}
        };
      }
      if(typeof openSectorMap==='function')openSectorMap=measure('chart',openSectorMap);
      draw=measure('battleDraw',draw);
      drawAtmosphere=measure('scanDraw',drawAtmosphere);
      if(typeof prepareCurrentBattleAssets==='function')
        prepareCurrentBattleAssets=measure('prepareBattle',prepareCurrentBattleAssets);
    });
    const modern=await page.evaluate(()=>!!$('strategyAction'));
    const expanded=await page.evaluate(()=>typeof loadCampaignSectorLibrary==='function');
    const viewSelector=view=>modern?'#strategy[data-view="'+view+'"]':'#strategyCards[data-view="'+view+'"]';
    const wait=async view=>{
      await page.locator(viewSelector(view)).waitFor();
      if(modern||view==='briefing')await page.waitForFunction(()=>$('strategyScene').naturalWidth>0);
      if(modern){
        await page.waitForFunction(()=>[...document.querySelectorAll('#strategyObjects img,#strategyCards img')]
          .every(image=>image.complete&&image.naturalWidth>0));
      }
    };
    const focus=()=>page.evaluate(()=>{
      const scope=controllerScope();
      controllerButton(0,scope,controllerContext(scope));
    });
    async function snapshot(view){
      if(sampleOnly||!candidate||engine!=='chromium'||!output)return;
      await page.evaluate(()=>Promise.all($('strategy').querySelector('.strategy-stage').getAnimations().map(animation=>animation.finished)));
      const file=path.join(path.dirname(output),'strategy-'+view+'-1280x800.png');
      const shot=await page.screenshot({path:file});
      const preview=await page.evaluate(data=>{
        return new Promise(resolve=>{
          const source=new Image();
          source.onload=()=>{
            const canvas=document.createElement('canvas');
            canvas.width=600;canvas.height=375;
            canvas.getContext('2d').drawImage(source,0,0,600,375);
            resolve(canvas.toDataURL('image/jpeg',.62).split(',')[1]);
          };
          source.src='data:image/png;base64,'+data;
        });
      },shot.toString('base64'));
      sheet.push({view,data:preview});
    }
    await page.locator('#newSetup').click();
    await page.evaluate(()=>{
      const original=selectCampaignSector;
      selectCampaignSector=definition=>{
        campaign.environmentSeed=147;
        return original(definition);
      };
    });
    const mapStart=performance.now();
    await page.locator('[data-command-mode="campaign"]').tap();
    const freeCampaign=await page.evaluate(()=>typeof nextSectorMission==='function');
    if(!freeCampaign)await page.locator('#new').click();
    await wait('galaxy');
    if(expanded)await page.waitForFunction(()=>campaignLibraryLoaded&&$('strategyCards').querySelectorAll('button').length===12);
    const transitions={hangarToGalaxy:ms(mapStart)};
    await snapshot('galaxy');
    const advance=async view=>{
      const start=performance.now();
      await page.evaluate(view=>strategicTrace.phases[view]=performance.now(),view);
      await focus();
      await wait(view);
      transitions[view]=ms(start);
      await snapshot(view);
    };
    await advance('sector');
    await advance('system');
    const briefStart=performance.now();
    await focus();
    if(!modern||freeCampaign){
      await wait(freeCampaign?'missions':'planet');
      await focus();
    }
    await wait('briefing');
    transitions.briefing=ms(briefStart);
    await page.waitForFunction(()=>$('strategyScene').naturalWidth>800);
    await snapshot('briefing');
    if(candidate){
      assert.ok(await page.evaluate(()=>{
        const mission=campaign.sector.missions[0],world=campaign.sector.planets.find(item=>item.id===mission.planetId);
        const picture=environmentArtwork(world.biome,mission.artwork);
        return new URL($('strategyScene').src).pathname===new URL(picture.background,location.href).pathname&&
          environmentArt[world.biome]?.definition===picture;
      }),'briefing uses and warms the actual upcoming battlefield');
    }
    const textures=await page.evaluate(()=>[...$('strategy').querySelectorAll('img,canvas')]
      .reduce((size,image)=>size+4*(image.naturalWidth??image.width)*(image.naturalHeight??image.height),0));
    let heapBytes=null;
    if(engine==='chromium'){
      const cdp=await context.newCDPSession(page);
      await cdp.send('HeapProfiler.collectGarbage');
      heapBytes=(await cdp.send('Runtime.getHeapUsage')).usedSize;
      await cdp.detach();
    }
    const record={engine,cold,cached,workerReady,transitions,textures,heapBytes,muteVoice,
      chartArtBytes:requests.filter(item=>item.name.includes('/assets/images/strategic/')).reduce((sum,item)=>sum+item.bytes,0)};
    if(modern){
      const deployStart=performance.now();
      await page.evaluate(()=>{
        strategicTrace.deploy={start:performance.now(),frames:[]};
        const timing=strategicTrace.deploy;
        let prior=timing.start;
        function sample(now){
          if(!inMatch){requestAnimationFrame(sample);return;}
          timing.frames.push(now-prior);
          prior=now;
          if(!battleAssetsPending&&!timing.assetsReady)timing.assetsReady=now-timing.start;
          if(!windWarning&&!groundDeploymentPending()&&!battleAssetsPending&&!busy){
            timing.complete=true;
            return;
          }
          requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      await focus();
      if(freeCampaign)await page.locator('#new').click();
      await page.waitForFunction(()=>strategicTrace.deploy.complete);
      record.battlefieldMs=ms(deployStart);
    }
    if(!muteVoice)await page.waitForFunction(()=>strategicTrace.voice.length>0);
    record.firstVoice=await page.evaluate(()=>{
      const entries=performance.getEntriesByType('resource').filter(entry=>entry.name.includes('/kristin/'));
      const first=strategicTrace.voice[0];
      return {sinceSectorMs:first===undefined?null:Math.round(first-strategicTrace.phases.sector),
        assets:entries.filter(entry=>entry.startTime<=first).map(entry=>({name:new URL(entry.name).pathname,
          ms:Math.round(entry.duration)})),cache:combatComputer.voiceCacheUsage?.()};
    });
    for(const asset of record.firstVoice.assets){
      asset.transferBytes=requests.find(request=>request.name===asset.name)?.bytes??0;
    }
    record.firstVoice.transferBytes=record.firstVoice.assets.reduce((sum,asset)=>sum+asset.transferBytes,0);
    record.profile=await page.evaluate(()=>({
      deploy:strategicTrace.deploy?{
        assetsReady:Math.round(strategicTrace.deploy.assetsReady),
        frames:strategicTrace.deploy.frames.length,
        longestFrame:Math.round(Math.max(...strategicTrace.deploy.frames))
      }:null,
      cpu:Object.fromEntries(Object.entries(strategicTrace.cpu).map(([name,values])=>{
        const sorted=values.slice().sort((a,b)=>a-b);
        const measure=position=>Math.round((sorted[Math.floor((sorted.length-1)*position)]??0)*100)/100;
        return [name,{calls:values.length,median:measure(.5),p95:measure(.95),max:measure(1)}];
      })),
      decodes:strategicTrace.decodes.map(({kind,ms,url,bytes})=>({kind,ms:Math.round(ms),file:url?.split('/').at(-1),bytes})),
      loads:performance.getEntriesByType('resource').filter(entry=>/\/(strategic|environments|campaign|kristin)\//.test(entry.name))
        .map(entry=>({file:new URL(entry.name).pathname,ms:Math.round(entry.duration),size:entry.encodedBodySize}))
    }));
    if(candidate&&!sampleOnly){
      if(await page.evaluate(()=>Boolean(combatComputer.voiceCacheUsage)))record.scale=await exerciseLargeChart(page);
      await page.close();
      const loaded=await context.newPage();
      loaded.on('pageerror',error=>errors.push(error.message));
      await loaded.goto(url);
      await loaded.locator('#titleStart').click();
      await loaded.locator('#settingsSetup').click();
      const ready=loaded.getByText('All game assets available offline.',{exact:true});
      await loaded.waitForFunction(()=>/assets stored|available offline/.test($('offlineAssetStatus').textContent));
      if(!await ready.isVisible())await loaded.locator('#prepareOffline').click();
      await ready.waitFor({timeout:120000});
      offline=true;
      await loaded.goto(url);
      await loaded.locator('#titleStart').click();
      await loaded.locator('#newSetup').click();
      await loaded.locator('[data-command-mode="campaign"]').click();
      if(!freeCampaign)await loaded.locator('#new').click();
      await loaded.locator(viewSelector('galaxy')).waitFor();
      await loaded.waitForFunction(()=>$('strategyScene').naturalWidth>800);
      for(const view of ['sector','system',...(freeCampaign?['missions']:[]),'briefing']){
        await loaded.locator('#strategyCards button').first().click();
        await loaded.locator(viewSelector(view)).waitFor();
      }
      await loaded.waitForFunction(()=>$('strategyScene').naturalWidth>800);
      await loaded.waitForFunction(()=>['Transmitting','Transmission complete'].includes($('strategyVoiceState')?.textContent));
      if(await loaded.evaluate(()=>typeof campaignEnvironmentExpansion!=='undefined')){
        assert.ok(await loaded.evaluate(async()=>{
          const art=campaignArt.get('highlands-earthlike-river-gorge-01');
          const paths=[art.background,art.thumbnail,art.materials.surface,art.materials.geology,art.materials.grass];
          const stored=await Promise.all(paths.map(url=>fetch(url)));
          return stored.every(response=>response.ok);
        }),'New environment assets are available without the origin');
      }
      record.offline=true;
    }
    assert.deepEqual(errors,[]);
    if(candidate&&upgradeRoot&&!sampleOnly){
      await context.close();
      record.upgrade=await exerciseUpgrade(browser,url);
    }
    if(output)fs.writeFileSync(output,JSON.stringify(record,null,2));
    console.log('STRATEGIC '+JSON.stringify(record));
    for(const {view,data} of sheet)console.log('STRATEGIC_PREVIEW '+view+' '+data);
  }finally{await browser.close();server.close();}
}
main().catch(error=>{console.error(error);server.close();process.exitCode=1;});
