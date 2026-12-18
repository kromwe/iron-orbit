'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

const root=path.resolve(process.env.IRON_ORBIT_PERFORMANCE_ROOT||path.join(__dirname,'..'));
const engine=process.env.IRON_ORBIT_BROWSER||'chromium';
const candidate=!process.env.IRON_ORBIT_PERFORMANCE_ROOT;
const output=process.env.IRON_ORBIT_PERFORMANCE_OUTPUT;
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json',
  '.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.wav':'audio/wav'};
let offline=false, requests=[];
const server=http.createServer((request,response)=>{
  if(offline){request.socket.destroy();return;}
  const name=new URL(request.url,'http://localhost').pathname;
  const file=path.resolve(root,'.'+name);
  if(!file.startsWith(root+path.sep)){response.writeHead(403).end();return;}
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
async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+'/index.html';
  const browser=await ({chromium,webkit})[engine].launch();
  try{
    const context=await browser.newContext({viewport:{width:1280,height:800},hasTouch:true});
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
      if(!candidate||engine!=='chromium'||!output)return;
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
    await page.locator('[data-command-mode="campaign"]').tap();
    await page.evaluate(()=>{
      const original=selectCampaignSector;
      selectCampaignSector=definition=>{
        campaign.environmentSeed=147;
        return original(definition);
      };
    });
    const mapStart=performance.now();
    await page.locator('#new').click();
    await wait('galaxy');
    if(expanded)await page.waitForFunction(()=>campaignLibraryLoaded&&$('strategyCards').querySelectorAll('button').length===12);
    const transitions={hangarToGalaxy:ms(mapStart)};
    await snapshot('galaxy');
    const advance=async view=>{
      const start=performance.now();
      await focus();
      await wait(view);
      transitions[view]=ms(start);
      await snapshot(view);
    };
    await advance('sector');
    await advance('system');
    const briefStart=performance.now();
    await focus();
    if(!modern){
      await wait('planet');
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
    const record={engine,cold,cached,workerReady,transitions,textures,heapBytes,
      chartArtBytes:requests.filter(item=>item.name.includes('/assets/images/strategic/')).reduce((sum,item)=>sum+item.bytes,0)};
    if(modern){
      const deployStart=performance.now();
      await focus();
      await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!busy);
      record.battlefieldMs=ms(deployStart);
    }
    if(candidate){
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
      await loaded.locator('#new').click();
      await loaded.locator(viewSelector('galaxy')).waitFor();
      await loaded.waitForFunction(()=>$('strategyScene').naturalWidth>800);
      for(const view of ['sector','system','briefing']){
        await loaded.locator('#strategyCards button').first().click();
        await loaded.locator(viewSelector(view)).waitFor();
      }
      await loaded.waitForFunction(()=>$('strategyScene').naturalWidth>800);
      await loaded.waitForFunction(()=>['Transmitting','Transmission complete'].includes($('strategyVoiceState')?.textContent));
      record.offline=true;
    }
    assert.deepEqual(errors,[]);
    if(output)fs.writeFileSync(output,JSON.stringify(record,null,2));
    console.log('STRATEGIC '+JSON.stringify(record));
    for(const {view,data} of sheet)console.log('STRATEGIC_PREVIEW '+view+' '+data);
  }finally{await browser.close();server.close();}
}
main().catch(error=>{console.error(error);server.close();process.exitCode=1;});
