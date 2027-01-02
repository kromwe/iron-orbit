'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium,webkit}=require('playwright');
const {runWebKitScenario}=require('./webkit-scenarios.cjs');
const environmentPack=process.env.IRON_ORBIT_ENVIRONMENT_PACK==='1';
const expansionMode=process.env.IRON_ORBIT_EXPANSION_ONLY;
const catalogOnly=process.env.IRON_ORBIT_ENVIRONMENT_CATALOG==='1';
const root=path.resolve(__dirname,'..');
const output=process.env.IRON_ORBIT_SCREENSHOT_DIR||path.join(root,'test-artifacts','emergency-resupply');
fs.mkdirSync(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.wav':'audio/wav','.flac':'audio/flac','.webmanifest':'application/manifest+json'};
let serverOffline=false,releaseFixture;
const server=http.createServer((req,res)=>{
  if(serverOffline){req.socket.destroy();return;}
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(releaseFixture?.has(pathname)){
    res.writeHead(200,{'Content-Type':mime[path.extname(pathname)],'Cache-Control':'no-store'}).end(releaseFixture.get(pathname));
    return;
  }
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.stat(file,(err,stat)=>{
    if(err||!stat.isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
    const stream=fs.createReadStream(file);
    res.once('close',()=>stream.destroy());
    stream.once('error',()=>res.destroy());
    stream.pipe(res);
  });
});

async function captureReadiness(page,view,width,height,engine){
  const name='build0182-readiness-'+view+'-'+width+'x'+height+'-'+(engine===webkit?'webkit':'chromium')+'.png';
  const png=await page.screenshot({path:path.join(output,name)});
  if(process.env.IRON_ORBIT_REVIEW_FRAMES!=='1'||width!==1280||height!==800)return;
  const jpg=await page.evaluate(async data=>{
    const image=new Image();
    image.src='data:image/png;base64,'+data;
    await image.decode();
    const canvas=document.createElement('canvas');
    canvas.width=480;
    canvas.height=300;
    canvas.getContext('2d').drawImage(image,0,0,480,300);
    return canvas.toDataURL('image/jpeg',.65).split(',')[1];
  },png.toString('base64'));
  for(const part of jpg.match(/.{1,1400}/g))console.log('REVIEW0182 '+name+' '+part);
}

async function exerciseForceReadiness(browser,engine){
  const sizes=[[1280,800],[1280,720],[1112,834],[1920,1080]];
  for(const [width,height] of sizes){
    const context=await browser.newContext({viewport:{width,height},hasTouch:width===1112,
      reducedMotion:'reduce',serviceWorkers:'block'});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    try{
      await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
      await page.locator('#titleStart').click();
      await page.locator('#newSetup').click();
      await chooseNewCampaign(page);
      assert.equal(await page.locator('.strategy-readiness').count(),0);
      const destination=await page.evaluate(()=>{
        const definition=campaignGalaxy.sectors[0];
        selectCampaignSector(definition);
        const sector=campaign.sector;
        const first=sector.missions.find(mission=>!mission.fortress&&sectorMissionAvailable(sector,mission));
        const planet=sector.planets.find(item=>item.id===first.planetId);
        enterPlanetaryOperation(campaign,planet.id);
        campaign.activeChassis=0;
        campaign.roster[0]={...campaignInitialLoadout(campaign,0),hp:1,ammo:[0,0,0,0,0],
          equipment:{shield:0,armour:0,systems:0,orbital:0},failedSystems:['power','targeting','port','starboard']};
        campaign.roster[4]=campaignInitialLoadout(campaign,4);
        const activate=()=>{strategySystem=planet.systemId;strategyPlanet=planet.id;strategyMission=first.id;openSectorMap('missions');};
        activate();
        return {id:first.id,expected:campaignForceReadiness(campaign,sector,first,0).label};
      });
      const badge=page.locator('#strategyIntel .strategy-readiness');
      const site=page.locator('#strategyCards button[data-destination="'+destination.id+'"]');
      await site.focus();
      assert.match(await badge.textContent(),new RegExp(destination.expected));
      assert.equal(await page.locator('#strategyIntel .strategy-threat').count(),1);
      await assertUnscrolled(page,'#strategyIntel,.strategy-footer');
      await captureReadiness(page,'map',width,height,engine);
      if(width===1112)await site.tap();else await site.click();
      await page.locator('#strategy[data-view="briefing"]').waitFor();
      assert.match(await badge.textContent(),new RegExp(destination.expected));
      const before=await page.evaluate(()=>JSON.stringify(campaign.roster));
      await page.locator('[data-briefing-chassis="4"]').focus();
      const healthier=await badge.textContent();
      assert.notEqual(healthier,'FORCE READINESS '+destination.expected);
      assert.equal(await page.evaluate(()=>JSON.stringify(campaign.roster)),before);
      await assertUnscrolled(page,'#strategyIntel,#briefingChassis,.strategy-footer');
      await captureReadiness(page,'briefing',width,height,engine);
      if(width===1280&&height===800){
        await page.locator('[data-briefing-chassis="0"]').focus();
        await page.waitForFunction(()=>!$('strategyAction').disabled,undefined,{timeout:45000});
        assert.match(await badge.textContent(),new RegExp(destination.expected));
      }
      assert.deepEqual(errors,[],width+' × '+height+' readiness page errors');
    }finally{await context.close();}
  }
  console.log('Mission and briefing readiness, per-chassis stores, advisory deployment and four unscrolled viewports passed.');
}

async function exerciseBuildUpgrade(browser){
  const ctx=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  const page=await ctx.newPage();
  const url='http://127.0.0.1:'+server.address().port+'/index.html';
  const digest=bytes=>'sha256-'+require('node:crypto').createHash('sha256').update(bytes).digest('base64');
  try{
    await page.goto(url);
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await page.reload();
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    await page.locator('#titleStart').click();
    await page.locator('#newSetup').click();
    await chooseNewCampaign(page);
    const save=await page.evaluate(()=>readCheckpoint('campaign').state.campaign.progression.owned);
    const other=await ctx.newPage();
    await other.goto(url);
    await other.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
    const originalConfig=fs.readFileSync(path.join(root,'js/config.js'),'utf8');
    const originalHTML=fs.readFileSync(path.join(root,'index.html'),'utf8');
    const originalSW=fs.readFileSync(path.join(root,'sw.js'),'utf8');
    const build=/const BUILD = '(\d{4})'/.exec(originalSW)[1];
    const next=String(Number(build)+1).padStart(4,'0');
    const config=originalConfig.replace("build: '"+build+"'","build: '"+next+"'");
    const html=originalHTML.replace(digest(originalConfig),digest(config)).replace('BUILD '+build,'BUILD '+next);
    const replacement=originalSW.replace("const BUILD = '"+build+"'","const BUILD = '"+next+"'")
      .replace(/const CACHE = '([^']+)';/,(_,cache)=>"const CACHE = '"+cache+"-upgrade-test';")
      .replace("const PREVIOUS_CACHES = [", "const PREVIOUS_CACHES = [\n  '"+/const CACHE = '([^']+)'/.exec(originalSW)[1]+"',")
      .replace(digest(originalConfig),digest(config)).replace(digest(originalHTML),digest(html));
    releaseFixture=new Map([['/index.html',html],['/sw.js',replacement],['/js/config.js',config]]);
    await page.evaluate(()=>navigator.serviceWorker.getRegistration().then(reg=>reg.update()).then(()=>true));
    await other.waitForFunction(async()=>Boolean((await navigator.serviceWorker.getRegistration()).waiting));
    await other.waitForFunction(()=>!document.documentElement.hasAttribute('data-updating-release'));
    assert.equal(await other.evaluate(()=>gameBuild.build),build,'A second window prevents takeover');
    assert.equal(await page.evaluate(()=>gameBuild.build),build);
    await other.close();
    await page.locator('#strategyBack').click();
    await page.locator('#confirmAccept').click();
    await page.waitForFunction(expected=>document.getElementById('titleBuild')?.textContent.includes('BUILD '+expected),next,{timeout:25000});
    assert.match(await page.locator('#titleBuild').textContent(),new RegExp('BUILD '+next));
    assert.deepEqual(await page.evaluate(()=>readCheckpoint('campaign').state.campaign.progression.owned),save);
    assert.equal(await page.evaluate(()=>caches.keys().then(keys=>keys.some(key=>key.endsWith('-upgrade-test')))),true);
    await ctx.setOffline(true);
    await page.reload();
    assert.match(await page.locator('#titleBuild').textContent(),new RegExp('BUILD '+next));
    await page.locator('#titleStart').click();
    await page.locator('#resume').waitFor();
  }finally{
    releaseFixture=undefined;
    await ctx.close();
  }
  console.log('Live worker update waited for Mission Control and single-window safety, kept the Campaign save and restarted offline on the new build.');
}

async function chooseNewCampaign(page, touch=false){
  const card=page.locator('[data-command-mode="campaign"]');
  if(touch)await card.tap();
  else await card.click();
  await page.locator('#confirmDialog[open], #strategy:not([hidden])').first().waitFor();
  if(await page.locator('#confirmDialog').isVisible())await page.locator('#confirmAccept').click();
  await page.locator('#strategyAux').click({timeout:45000});
  await page.locator('#strategy[data-view="galaxy"]').waitFor();
}

async function exerciseTrainingWelcome(browser) {
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce',serviceWorkers:'block'});
  const url='http://127.0.0.1:'+server.address().port+'/index.html';
  const deploy=page.locator('#strategyAction');
  const skip=page.locator('#strategyAux');
  const openTitle=()=>page.locator('#titleStart').click();
  const start=async()=>{
    await page.locator('#newSetup').click();
    await page.locator('[data-command-mode="campaign"]').click();
    await page.locator('#confirmDialog[open], #strategy:not([hidden])').first().waitFor();
    if(await page.locator('#confirmDialog').isVisible())await page.locator('#confirmAccept').click();
    await skip.waitFor();
  };
  try{
    await page.addInitScript(()=>{
      window.trainingPlayback=[];
      const observed=new WeakMap();
      const stop=AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.stop=function(...args){
        const clip=observed.get(this);
        if(clip)clip.stopped=true;
        return stop.apply(this,args);
      };
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.buffer&&this.buffer.sampleRate===22050&&document.getElementById('strategy')?.dataset.view==='briefing'){
          const samples=this.buffer.getChannelData(0);
          const clip={signature:[samples.length,...[.12,.3,.51,.72,.91].map(p=>samples[Math.floor(samples.length*p)])],
            at:this.context.currentTime,duration:this.buffer.duration,locked:document.getElementById('strategyAction').disabled,stopped:false};
          observed.set(this,clip);
          trainingPlayback.push(clip);
        }
        return start.apply(this,args);
      };
    });
    await page.goto(url);
    await openTitle();
    const clips=await page.evaluate(async()=>{
      const welcome='Welcome to Iron Orbit, Commander. I am your combat computer. I will guide you through your first operation.';
      if(sectorVoiceCallouts.trainingWelcome!==welcome)throw Error('Welcome dialogue changed');
      const index=await fetch(kristinVoiceRoot+'manifest.json?v='+gameBuild.version).then(response=>response.json());
      const decoder=new OfflineAudioContext(1,1,index.sampleRate);
      const banks=new Map();
      return await Promise.all([welcome,sectorVoiceCallouts.trainingColonyBriefing].map(async line=>{
        const [offset,length,bank]=index.clips[combatVoiceKey(line)];
        if(!banks.has(bank)){
          banks.set(bank,fetch(kristinVoiceRoot+index.banks[bank].file+'?v='+gameBuild.version)
            .then(response=>response.arrayBuffer()).then(data=>decoder.decodeAudioData(data)));
        }
        const buffer=await banks.get(bank);
        const samples=buffer.getChannelData(0).subarray(offset,offset+length);
        if(samples.length!==length||!samples.some(sample=>Math.abs(sample)>.005))throw Error('Invalid recorded clip: '+line);
        return [length,...[.12,.3,.51,.72,.91].map(p=>samples[Math.floor(length*p)])];
      }));
    });
    const observed=()=>page.evaluate(clips=>trainingPlayback.flatMap(clip=>{
      const index=clips.findIndex(signature=>signature.every((sample,i)=>sample===clip.signature[i]));
      return index===-1?[]:[{...clip,index}];
    }),clips);
    const waitForRecording=async (index,count)=>page.waitForFunction(({signature,count})=>
      trainingPlayback.filter(clip=>signature.every((sample,i)=>sample===clip.signature[i])).length>=count,
    {signature:clips[index],count});
    const ready=()=>page.waitForFunction(()=>!$('strategyAction').hasAttribute('data-briefing-in-progress'));
    await start();
    await waitForRecording(0,1);
    assert.equal(await deploy.isDisabled(),false);
    await waitForRecording(1,1);
    assert.equal(await deploy.isDisabled(),false);
    await ready();
    assert.equal(await page.locator('#strategyVoiceState').textContent(),'Transmission complete');
    let played=await observed();
    assert.deepEqual(played.map(clip=>clip.index),[0,1]);
    assert.ok(played.every(clip=>!clip.locked));
    assert.ok(played[1].at>=played[0].at+played[0].duration-.025,'Mission orders follow the complete welcome');

    await page.reload();
    await openTitle();
    await page.locator('#resume').click();
    await waitForRecording(1,1);
    assert.deepEqual((await observed()).map(clip=>clip.index),[1],'Resume plays only the mission orders');
    assert.equal(await deploy.isDisabled(),false);
    await deploy.click();
    assert.equal((await observed())[0].stopped,true,'Deploy immediately stops the actual mission recording');
    await page.waitForFunction(()=>inMatch&&!battleAssetsPending&&!windWarning);
    await page.evaluate(()=>{
      units[0].hp=0; // Guided practice prevents lethal damage. Exercise its retry report directly.
      finish();
    });
    await page.getByRole('heading',{name:'TRAINING RETRY AVAILABLE'}).waitFor();
    await page.locator('#resultAction').click();
    await waitForRecording(1,2);
    await ready();
    assert.deepEqual((await observed()).map(clip=>clip.index),[1,1],'Retry plays only the mission orders');

    await page.reload();
    await openTitle();
    await page.evaluate(()=>{
      $('combatVoiceEnabled').checked=false;
      $('combatVoiceEnabled').dispatchEvent(new Event('change'));
    });
    await start();
    await ready();
    assert.deepEqual(await observed(),[],'Muted training plays neither recording');
    await skip.click();
    await page.locator('#strategy[data-view="galaxy"]').waitFor();
    assert.equal(await page.evaluate(()=>campaign.progression.tutorial),'skipped');
    console.log('Training welcome decoded and played before orders. Immediate deployment cancels narration. Resume, retry, mute and Skip Training passed.');
  }finally{await page.close();}
}

async function exerciseCampaignStartup(scenario, engine) {
  const url='http://127.0.0.1:'+server.address().port+'/index.html';
  const title='#titleStart', home='#newSetup', campaignCard='[data-command-mode="campaign"]';
  const galaxy='#strategy[data-view="galaxy"]';
  const make=async (browser, input, workers='allow',storageState)=>{
    const ctx=await browser.newContext({viewport:engine===webkit?{width:1112,height:834}:{width:1280,height:800},
      hasTouch:true,reducedMotion:'reduce',serviceWorkers:workers,storageState});
    const page=await ctx.newPage();
    await page.addInitScript(input=>{
      window.startupErrors=[];
      window.addEventListener('error',event=>{if(event.error)startupErrors.push(String(event.error));});
      window.addEventListener('unhandledrejection',event=>startupErrors.push(String(event.reason)));
      if(input==='gamepad'){
        const pad=window.startupPad={id:'Campaign startup gamepad',index:0,mapping:'standard',connected:true,
          axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
        navigator.getGamepads=()=>[pad];
      }
    },input);
    const press=async button=>page.evaluate(async button=>{
      const frames=async()=>{for(let i=0;i<5;i++)await new Promise(requestAnimationFrame);};
      await frames();
      window.startupPad.buttons[button]={pressed:true,value:1};
      await frames();
      window.startupPad.buttons[button]={pressed:false,value:0};
      await frames();
    },button);
    const activate=async selector=>{
      const button=page.locator(selector);
      await button.waitFor();
      if(input==='gamepad'||input==='keyboard'){
        await page.waitForFunction(selector=>document.activeElement===document.querySelector(selector),selector);
        if(input==='gamepad')await press(0);
        else await page.keyboard.press('Enter');
      }else if(input==='touch')await button.tap();
      else await button.click();
    };
    const enter=async ()=>{
      await activate(title);
      await activate(home);
      await activate(campaignCard);
      await page.locator('#strategyAux').waitFor();
      assert.deepEqual(await page.evaluate(()=>campaign.progression.owned),[0]);
      assert.equal(await page.locator('#strategyAux').textContent(),'SKIP TRAINING');
      await assertUnscrolled(page,'#strategyIntel,#briefingChassis,.strategy-footer');
      if(input==='mouse')await page.screenshot({path:path.join(output,'campaign-tutorial-briefing-'+engine+'.png')});
      if(input==='gamepad'){
        await press(13);
        await page.waitForFunction(()=>document.activeElement.id==='strategyAux');
        await press(0);
      }else if(input==='touch')await page.locator('#strategyAux').tap();
      else await page.locator('#strategyAux').click();
      assert.deepEqual(await page.evaluate(()=>campaign.progression.owned),[0,4]);
      await page.waitForFunction(()=>startupErrors.length||document.querySelector('#strategy[data-view="galaxy"]:not([hidden])'));
      const errors=await page.evaluate(()=>startupErrors.slice());
      assert.deepEqual(errors,[],input+' Campaign startup threw before opening Galactic Operations');
      await page.locator(galaxy).waitFor();
      await page.waitForFunction(()=>document.querySelectorAll('#strategyCards button').length===20);
    };
    return {ctx,page,press,activate,enter};
  };

  // Defer the actual runtime script after the menu and sound have loaded.
  // The released shell exposed Campaign before this dependency executed.
  await scenario('campaign-startup-delayed-script',async browser=>{
    const {ctx,page,enter}=await make(browser,'gamepad','block');
    let release;
    const hold=new Promise(resolve=>{release=resolve;});
    const dependency='**/js/combat-computer.js?*';
    try{
      await page.route(dependency,async route=>{await hold;await route.continue();});
      await Promise.all([
        page.waitForRequest(dependency,{timeout:30000}),
        page.goto(url,{waitUntil:'commit'})
      ]);
      await page.waitForFunction(()=>typeof initializeTheme==='function');
      // The old shell enables START after its cinematic timer. A ready-gated
      // shell must keep it disabled until the gated dependency is released.
      await page.waitForFunction(()=>performance.now()>=1400);
      if(await page.locator(title).isEnabled())await enter();
      release();
      await page.waitForLoadState('load');
      if(!(await page.locator(galaxy).isVisible()))await enter();
      console.log('Delayed combat-computer script on BUILD '+await page.evaluate(()=>gameBuild.build)+
        ' preserved title-to-Campaign gamepad startup.');
    }finally{release();await ctx.close();}
  });
  await scenario('campaign-startup-missing-script',async browser=>{
    const {ctx,page}=await make(browser,'mouse','block');
    try{
      await page.route('**/js/combat-computer.js?*',route=>route.abort('failed'));
      await page.goto(url,{waitUntil:'load'});
      assert.equal(await page.locator(title).isDisabled(),true);
      assert.match(await page.locator(title).textContent(),/Game files could not load/);
      assert.equal(await page.locator(galaxy).isVisible(),false);
    }finally{await ctx.close();}
  });
  // Release the strategic artwork and Arcade battlefield before starting the
  // guided battle in WebKit. Carry the real campaign save between processes.
  const resumeStages=engine===webkit?['engagement','stores','combined-arms','orbital']:[];
  let trainingCheckpoint,previousVoice;
  for(const phase of ['gamepad','keyboard','mouse',...resumeStages,'touch']){
    const resumeStage=resumeStages.includes(phase)?phase:null;
    const input=resumeStage?'mouse':phase;
    const storageState=resumeStage?trainingCheckpoint:undefined;
    await scenario('campaign-startup-'+(resumeStage?'resume-'+resumeStage:input),async (browser,snapshot)=>{
    const {ctx,page,enter,activate,press}=await make(browser,input,'allow',storageState);
    try{
      await page.goto(url,{waitUntil:'load'});
      if(resumeStage){
        await activate(title);
        await activate('#resume');
        await page.locator('#strategy[data-view="briefing"] #strategyAux').waitFor({timeout:30000});
        assert.deepEqual(await page.evaluate(()=>{
          const saved=readCheckpoint('campaign').state.campaign;
          // An initial campaign defaults to engagement before its first deployment.
          const stage=run=>run.progression.training?.stage??(campaignTutorialPending(run)?'engagement':null);
          return [strategyView,stage(campaign),stage(saved)];
        }),['tutorial',resumeStage,resumeStage]);
        // The original walkthrough had already opened Galactic Operations.
        // Warm the same sector catalog before checking the full-campaign totals.
        await page.evaluate(()=>loadCampaignSectorLibrary());
        await page.waitForFunction(()=>campaignLibraryLoaded&&campaignGalaxy.sectors.length===20,null,{timeout:30000});
      }else{
        assert.equal(await page.locator('#resume').isVisible(),false);
        await enter();
        assert.ok(await page.evaluate(()=>readCheckpoint('campaign').state?.strategic),
          'Creating a campaign writes its initial strategic checkpoint');
      }
      if(input==='mouse'){
        if(!resumeStage){
          const original=await page.evaluate(()=>readCheckpoint('campaign').raw);
          await page.locator('#strategyCards button[data-destination="breadbasket"]').click();
          const systems=page.locator('#strategyCards button[data-destination]');
          assert.ok(await systems.count()>=2,'Both unfinished systems are available');
          await systems.last().click();
          const worlds=page.locator('#strategyCards button[data-destination]');
          assert.ok(await worlds.count()>=2,'Playable planets in the same system remain available');
          const fortress=await page.evaluate(()=>campaign.sector.missions.find(item=>item.fortress));
          const world=worlds.and(page.locator('[data-destination="'+fortress.planetId+'"]'));
          const lockedOnly=await world.getAttribute('data-status')==='locked';
          await world.click();
          if(lockedOnly){
            assert.equal(await page.evaluate(()=>strategyView),'system');
            assert.match(await page.locator('#strategyIntel').textContent(),/Fortress locked/i);
          }else{
            const gate=page.locator('#strategyCards [data-destination="'+fortress.id+'"]');
            assert.equal(await gate.getAttribute('data-status'),'locked');
            assert.equal(await gate.evaluate(el=>el.tagName),'BUTTON','The locked fortress can be inspected');
            await gate.locator('.strategy-disc').click();
            assert.equal(await page.evaluate(()=>strategyView),'missions','Inspecting a fortress cannot open its briefing');
            await page.locator('#strategyBack').click();
          }
          await page.locator('#strategyBack').click();
          await page.locator('#strategyBack').click();
          assert.equal(await page.evaluate(()=>readCheckpoint('campaign').raw),original,
            'Navigation cannot change the saved roster, ammo or rewards');
          await page.locator('#strategyBack').click();
          const exit=page.locator('#confirmAccept');
          await page.evaluate(()=>{
            window.checkpointWrite=Storage.prototype.setItem;
            Storage.prototype.setItem=function(key,value){
              if(key===campaignSaveKey)throw new DOMException('Fixture storage failure','QuotaExceededError');
              return window.checkpointWrite.call(this,key,value);
            };
          });
          await exit.click();
          assert.match(await page.locator('#confirmMessage').textContent(),/could not be saved/);
          assert.equal(await page.evaluate(()=>readCheckpoint('campaign').raw),original);
          await page.evaluate(()=>{Storage.prototype.setItem=window.checkpointWrite;});
          await exit.click();
          await page.locator('#resume').waitFor();
          const beforeReplacement=await page.evaluate(()=>readCheckpoint('campaign').raw);
          await page.locator('#newSetup').click();
          await page.locator(campaignCard).click();
          await page.getByRole('heading',{name:'START NEW CAMPAIGN?'}).waitFor();
          await page.locator('#confirmDialog [value=cancel]').click();
          assert.equal(await page.evaluate(()=>readCheckpoint('campaign').raw),beforeReplacement);
          await page.locator('[data-command-mode="arcade"]').click();
          await page.locator('#new').click();
          await page.waitForFunction(()=>inMatch&&mode==='arcade'&&!windWarning&&!groundDeploymentPending()&&!battleAssetsPending);
          assert.ok(await page.evaluate(()=>saveCheckpoint()));
          assert.equal(await page.evaluate(()=>readCheckpoint('campaign').raw),beforeReplacement);
          assert.equal(await page.evaluate(()=>readCheckpoint('arcade').state?.mode),'arcade');
          await page.evaluate(()=>leaveMatch());
          await page.locator('#newSetup').click();
          await page.locator(campaignCard).click();
          await page.locator('#confirmAccept').click();
          await page.locator('#strategyAux').waitFor();
          if(resumeStages.includes('engagement')){
            trainingCheckpoint=await ctx.storageState();
            return;
          }
        }
        const deployTraining=async()=>{
          await page.locator('#strategyAction').click({timeout:45000});
          await page.waitForFunction(()=>tutorialBattle&&inMatch&&!battleAssetsPending&&!windWarning&&!groundDeploymentPending());
          assert.equal(await page.evaluate(()=>aircraftSupport.active),null);
          const stage=await page.evaluate(()=>campaignTrainingStage(campaign).id);
          if(['engagement','stores','combined-arms','relations'].includes(stage)){
            assert.equal(await page.locator('#orbitalLabel').textContent(),'LOCKED');
            assert.ok(await page.locator('#orbitalControl').isDisabled());
          }
        };
        const ready=async()=>{
          await page.waitForFunction(()=>over||!busy&&!windWarning&&turn===0,null,{timeout:35000});
          assert.equal(await page.evaluate(()=>aircraftSupport.active),null);
        };
        const instruction=id=>page.waitForFunction(id=>campaign.progression.training?.step===id,id);
        const numberInput=(id,value)=>page.locator('#'+id).evaluate((input,value)=>{
          input.value=value;
          input.dispatchEvent(new Event('input',{bubbles:true}));
        },value);
        const pressFire=async()=>{
          try{await page.locator('#fire').click({timeout:10000});}
          catch(error){
            const state=await page.evaluate(()=>({step:activeCampaignGuide()?.id,stage:campaignTrainingStage(campaign).id,
              reason:fireBlockReason(units[0],+$('weapon').value),turn,busy,over}));
            throw Error('Training Fire was unavailable '+JSON.stringify(state),{cause:error});
          }
        };
        const aimAtHostile=async()=>{
          const solution=await page.evaluate(()=>{
            const unit=units[0], target=units.find(other=>other.hp>0&&combatHostile(unit,other));
            const [min,max]=selectedAimRange(unit),bodies=collisionBodies(),terrainTop=Math.min(...terrain);
            const model={unit,min,max,bodies,terrainTop,launch:(angle,power)=>launch(unit,angle,power,0,1)};
            for(let angle=min;angle<=max;angle+=2){
              for(let power=15;power<=maxFiringPower(unit);power++){
                if(predictAIContact(model,angle,power).unit===target)return {angle,power};
              }
            }
            throw Error('No Rail Mortar firing solution for '+campaignTrainingStage(campaign).id);
          });
          await numberInput('angle',solution.angle);
          await numberInput('power',solution.power);
        };
        const knockOutHostile=async()=>{
          await page.locator('#weaponCards [data-weapon-slot="0"]').click();
          // Damage stages can change a hull. Set the fixture armour before
          // solving so prediction and the real shot use the same target geometry.
          const target=await page.evaluate(()=>{
            const seat=units.findIndex(unit=>unit.hp>0&&combatHostile(units[0],unit));
            units[seat].hp=1;
            return seat;
          });
          await aimAtHostile();
          await pressFire();
          await ready();
          assert.equal(await page.evaluate(seat=>units[seat].hp,target),0,'Training projectile resolved the actual target');
        };
        const deployNextWave=async stage=>{
          await deployTraining();
          await page.screenshot({path:path.join(output,'campaign-training-'+stage+'-'+engine.name()+'.png')});
        };
        const nextWave=async stage=>{
          await snapshot(page,'before-wave-'+stage);
          await page.getByRole('heading',{name:'TRAINING WAVE COMPLETE'}).waitFor({timeout:30000}).catch(async cause=>{
            const state=await page.evaluate(()=>({round:combatRound,busy,over,title:$('resultTitle').textContent,
              stage:campaignTrainingStage(campaign).id,step:activeCampaignGuide()?.id,turn,paused,
              battleEnding:battleEnding&&{age:battleEnding.age,recovering:battleEnding.recovering},
              salvage:scavengerQueue.length,recoveryNotices:recoveryReportsPending(),
              assets:battleAssetsPending,windWarning})).catch(error=>({diagnosticsUnavailable:error.message}));
            throw Error('Training did not advance to '+stage+' '+JSON.stringify(state),{cause});
          });
          await page.locator('#resultAction').focus();
          await page.keyboard.press('Enter');
          await page.locator('#strategyAux').waitFor();
          assert.deepEqual(await page.evaluate(()=>[campaign.progression.training.stage,
            readCheckpoint('campaign').state.campaign.progression.training.stage]),[stage,stage]);
          if(resumeStages.includes(stage)){
            // Carry the autosave produced by Continue into a fresh WebKit process.
            trainingCheckpoint=await ctx.storageState();
          }else await deployNextWave(stage);
        };

        const guideA=async()=>{
          await page.waitForFunction(()=>controllerContext(controllerScope())!=='locked');
          await page.evaluate(()=>{
            const scope=controllerScope();
            controllerButton(0,scope,controllerContext(scope));
          });
        };
        if(resumeStage&&resumeStage!=='engagement')await deployNextWave(resumeStage);
        if(!resumeStage||resumeStage==='engagement'){
          await deployTraining();
          const legacyResume=await page.evaluate(()=>{
            if(!saveCheckpoint())return false;
            const read=readCheckpoint('campaign');
            delete read.state.campaign.progression.training.step;
            return applyCheckpoint(read)&&strategyView==='tutorial'&&!inMatch;
          });
          assert.ok(legacyResume,'A BUILD 0175 tactical training checkpoint resumes at its wave briefing');
          await deployTraining();
          await page.evaluate(()=>{
            // An explicit failure fixture checks the retry route even though
            // guided practice guards against lethal damage.
            units[0].hp=0;
            finish();
          });
          await page.getByRole('heading',{name:'TRAINING RETRY AVAILABLE'}).waitFor();
          await page.locator('#resultAction').click();
          await deployTraining();
          assert.equal(await page.evaluate(()=>units[0].t),0);
          assert.ok(await page.locator('#fire').isDisabled(),'A premature shot cannot complete the guide');
          assert.equal(await page.locator('#weapon').inputValue(),'0','Rail Mortar starts selected');
          await instruction('elevation');
          assert.ok(await page.evaluate(()=>{
            if(!saveCheckpoint())return false;
            const read=readCheckpoint('campaign');
            if(!read.state?.tutorialBattle||read.state.campaign.progression.training.step!=='elevation')return false;
            read.state.campaign.progression.training.step='mortar';
            return validCheckpoint(read.state)&&applyCheckpoint(read)&&campaign.progression.training.step==='elevation';
          }),'Training checkpoint preserves the in-progress guide');
          await page.waitForFunction(()=>!battleAssetsPending&&!windWarning);
          await instruction('elevation');
          await assertUnscrolled(page,'#campaignObjectiveHUD,#combatConsole');
          await page.screenshot({path:path.join(output,'campaign-guided-instructions-'+engine.name()+'.png')});
          previousVoice=await page.locator('#combatVoiceVolume').inputValue();
          await numberInput('combatVoiceVolume',0);
          const azimuth=await page.evaluate(()=>units[0].angle);
          await numberInput('angle',azimuth+1);
          await instruction('power');
          const baselinePower=await page.evaluate(()=>units[0].power);
          await numberInput('power',baselinePower+1);
          await instruction('fire');
          const oldTarget=await page.evaluate(()=>{units[1].hp=1;return units[1].x;});
          await aimAtHostile();
          await pressFire();
          await ready();
          await instruction('correct');
          assert.ok(await page.evaluate(old=>{
            const [pilot,target]=units,{retarget}=campaign.progression.training;
            return target.hp===1&&Math.abs(target.x-old)>=W*.20&&Math.abs(target.x-old)<=W*.30&&
              trainingAimDistance(pilot,target,retarget.angle,retarget.power)>95&&
              deploymentCanEngage(pilot,target,collisionBodies(),Math.min(...terrain));
          },oldTarget),'An otherwise lethal shot leaves a reachable, relocated target');
          assert.ok(await page.evaluate(()=>{
            if(!saveCheckpoint())return false;
            const saved=readCheckpoint('campaign');
            return saved.state.campaign.progression.training.retarget&&applyCheckpoint(saved);
          }),'Saved correction keeps the original shot and the relocated target');
          await page.waitForFunction(()=>!battleAssetsPending&&!windWarning);
          await aimAtHostile();
          await instruction('target');
          const initialAmmo=await page.evaluate(()=>units[0].ammo[1]);
          await knockOutHostile();
          await instruction('salvage');
          await page.waitForFunction(()=>scavengerQueue.some(expedition=>expedition.route.length));
          assert.ok(await page.locator('#campaignObjectiveHUD').isVisible(),'The first wreck triggers immediate salvage instruction');
          await page.waitForFunction(previous=>units[0].ammo[1]>previous,initialAmmo).catch(async cause=>{
            const state=await page.evaluate(()=>({step:activeCampaignGuide()?.id,paused,over,
              ammo:units[0].ammo,flight:scavengerQueue[0]?.age,loading:battleAssetsPending,
              recovering:battleEnding?.recovering})).catch(error=>({unavailable:error.message}));
            throw Error('Training salvage delivery stalled '+JSON.stringify(state),{cause});
          });
          await nextWave('stores');
          if(resumeStages.includes('stores'))return;
        }
        if(!resumeStage||resumeStage==='stores'){
          await ready();
          await guideA();
          await instruction('specialized');
          const rounds=await page.evaluate(()=>units[0].ammo[1]);
          await pressFire();
          await ready();
          await instruction('equipment');
          assert.equal(await page.evaluate(()=>units[0].ammo[1]),rounds-1);
          await guideA();
          await instruction('repair');
          assert.equal(await page.evaluate(()=>inventoryItem),'armour');
          const armour=await page.evaluate(()=>units[0].hp);
          await guideA();
          await instruction('shield');
          assert.ok(await page.evaluate(hp=>units[0].hp>hp&&!units[0].equipment.armour,armour));
          await guideA();
          assert.equal(await page.evaluate(()=>inventoryItem),'shield');
          await guideA();
          await instruction('resupply');
          assert.ok(await page.evaluate(()=>units[0].energyShield&&emergencyResupplyEligible()));
          await guideA();
          await instruction('await-refit');
          for(let attempt=0;attempt<6&&await page.evaluate(()=>activeCampaignGuide()?.id==='await-refit');attempt++){
            await ready();
            if(await page.evaluate(()=>activeCampaignGuide()?.id!=='await-refit'))break;
            if(await page.evaluate(()=>emergencyResupply.state==='transport-inbound'))
              await page.waitForFunction(()=>emergencyResupply.state!=='transport-inbound');
            await ready();
            if(await page.evaluate(()=>activeCampaignGuide()?.id!=='await-refit'))break;
            await pressFire();
            await ready();
          }
          await instruction('jump');
          assert.ok(await page.evaluate(()=>emergencyResupply.consumed));
          const originalX=await page.evaluate(()=>units[0].x);
          await guideA();
          await instruction('jump-target');
          const destination=page.locator('#jumpMarkers [data-training-destination]');
          assert.equal(await destination.getAttribute('aria-pressed'),'false');
          assert.ok(await page.locator('#jumpExecute').isDisabled());
          assert.ok(await page.locator('#jumpHover').isDisabled());
          assert.ok(await page.locator('#jetGuide').isVisible());
          await guideA();
          assert.equal(await page.evaluate(()=>activeCampaignGuide().id),'jump-target');
          if(engine==='webkit')await destination.click();
          else await page.evaluate(()=>navigateController(controllerScope(),15));
          assert.equal(await destination.getAttribute('aria-pressed'),'true');
          assert.ok(await page.locator('#jumpExecute').isEnabled());
          await page.screenshot({path:path.join(output,'build0183-guided-jump-'+engine+'.png')});
          await guideA();
          await instruction('jump-fire');
          assert.ok(await page.evaluate(x=>units[0].x>x&&vanguardAltitude(units[0])===0,originalX));
          await ready();
          await pressFire();
          await instruction('jump-hover');
          for(let i=0;i<4&&!(await page.locator('#vanguardJump').isEnabled());i++){
            await ready(); await pressFire(); await ready();
          }
          await page.locator('#vanguardJump').click();
          await page.locator('#jumpHover[data-training-highlight]').click();
          await instruction('defend');
          await knockOutHostile();
          await nextWave('combined-arms');
          if(resumeStages.includes('combined-arms'))return;
        }
        if(resumeStage!=='orbital'){
          assert.equal(await page.evaluate(()=>units[1].vehicleId),'scouter');
          await knockOutHostile();
          await nextWave('relations');
          assert.deepEqual(await page.evaluate(()=>units.slice(1).map(battleFactionStatus)),['hostile','friendly','neutral']);
          const warningAim=await page.evaluate(()=>{
            const unit=units[0],before=unit.angle,beforePower=unit.power,facing=unit.facing;
            const [min,max]=selectedAimRange(unit);
            try{
              for(let angle=min;angle<=max;angle+=3){
                for(let power=16;power<=maxFiringPower(unit);power+=2){
                  setAimAngle(unit,angle);
                  unit.power=power;
                  if(friendlyTrajectoryRisk(unit,0))return {angle,power};
                }
              }
            }finally{Object.assign(unit,{angle:before,power:beforePower,facing});}
            throw Error('Could not locate a friendly fire warning in training');
          });
          await numberInput('angle',warningAim.angle);
          await numberInput('power',warningAim.power);
          await instruction('protect');
          await knockOutHostile();
          await nextWave('orbital');
          if(resumeStages.includes('orbital'))return;
        }
        assert.equal(await page.evaluate(()=>units[0].orbitalCharge),100);
        await guideA();
        await page.evaluate(()=>setOrbitalTarget(units[1].x));
        await page.waitForFunction(()=>orbitalAim?.acquired);
        await page.locator('#orbitalAuthorize').click();
        await ready();
        if(!await page.evaluate(()=>over))await knockOutHostile();
        await nextWave('refit');
        assert.equal(await page.locator('#campaignObjectiveHUD').isVisible(),false);
        await numberInput('combatVoiceVolume',previousVoice);
        await page.evaluate(()=>{
          window.trainingAcquisitionCalls=0;
          const announce=combatComputer.announce;
          combatComputer.announce=(...args)=>{
            if(args[1]===sectorVoiceCallouts.tutorialComplete)window.trainingAcquisitionCalls++;
            return announce(...args);
          };
        });
        for(let index=0;index<2&&!await page.evaluate(()=>over);index++)await knockOutHostile();
        await page.getByRole('heading',{name:'MISSION COMPLETE'}).waitFor({timeout:30000});
        assert.match(await page.locator('#resultDetail').innerText(),/INTRODUCTORY OPERATION COMPLETE/);
        const acquisition=page.locator('#unitAcquisition');
        const captureProgression=async (screen,selector)=>{
          const initial=page.viewportSize();
          const sizes=[initial,{width:1920,height:1080}];
          try{
            for(const size of sizes){
              await page.setViewportSize(size);
              await assertUnscrolled(page,selector);
              await page.screenshot({path:path.join(output,screen+'-'+engine.name()+'-'+size.width+'x'+size.height+'.png')});
              if(screen==='campaign-chassis-acquisition'&&size.width===1280&&size.height===800){
                const frame=await page.screenshot({type:'jpeg',quality:48});
                console.log('ACQUISITION_REPORT_PREVIEW '+frame.toString('base64'));
              }
            }
          }finally{await page.setViewportSize(initial);}
        };
        await acquisition.getByRole('heading',{name:'NEW UNIT ACQUIRED'}).waitFor();
        assert.match(await acquisition.innerText(),/S-13 Shiverveil/i);
        await page.waitForFunction(()=>{
          const canvas=document.querySelector('#unitAcquisition canvas');
          return canvas?.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
            .some((value,index)=>index%4===3&&value>0);
        });
        const refreshed=await page.evaluate(()=>{
          const canvas=$('unitAcquisition').querySelector('canvas');
          const save=readCheckpoint('campaign').raw;
          const reports=[];
          for(let count=0;count<3;count++){
            resultScreen();
            sync();
            reports.push({
              title:$('resultTitle').textContent,
              detail:$('resultDetail').textContent,
              action:$('resultAction').textContent,
              artwork:!$('unitAcquisition').hidden&&canvas===$('unitAcquisition').querySelector('canvas'),
              unchangedSave:readCheckpoint('campaign').raw===save
            });
          }
          return {reports,calls:window.trainingAcquisitionCalls,owned:campaign.progression.owned,
            acquired:campaign.progression.acquired,completed:campaign.progression.tutorial,
            trainingCleared:campaign.progression.training===undefined};
        });
        assert.deepEqual(refreshed,{
          reports:Array.from({length:3},()=>({title:'MISSION COMPLETE',detail:'INTRODUCTORY OPERATION COMPLETE',
            action:'Ⓐ CONTINUE',artwork:true,unchangedSave:true})),
          calls:1,owned:[0,4],acquired:[4],completed:'completed',trainingCleared:true
        });
        await page.waitForFunction(()=>{
          const state=combatComputer.announcementState('tutorial-acquired:'+token);
          const waveform=$('resultVoiceState')?.parentElement.dataset.voice;
          return (state==='playing'||state==='complete')&&(waveform==='playing'||waveform==='complete');
        },null,{timeout:30000});
        await captureProgression('campaign-chassis-acquisition','#resultPanel,#unitAcquisition');
        assert.deepEqual(await page.evaluate(()=>readCheckpoint('campaign').state?.campaign.progression.owned),[0,4]);
        assert.match(await page.locator('#resultObjectives').innerText(),/Training waves\s+6 \/ 6/);
        assert.match(await page.locator('#resultObjectives').innerText(),/Campaign progress\s+0 \/ 20/);
        if(engine===chromium){
          for(let seat=0;seat<6;seat++){
            const expected=await page.evaluate(seat=>{
              renderUnitAcquisitions([seat]);
              const {role,description}=campaignProgressionRules.acquisitionIntel[playerUnitIds[seat]];
              return [types[seat][0],role.toUpperCase(),description];
            },seat);
            const rendered=await acquisition.locator('.acquisition-intel').textContent();
            for(const field of [...expected,'AVAILABLE FOR DEPLOYMENT'])assert.ok(rendered.includes(field),field);
            await page.waitForFunction(()=>{
              const canvas=document.querySelector('#unitAcquisition canvas');
              return canvas?.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
                .some((value,index)=>index%4===3&&value>0);
            });
            await assertUnscrolled(page,'#resultPanel,#unitAcquisition');
            await page.screenshot({path:path.join(output,'campaign-acquired-unit-'+seat+'-1280x800.png')});
          }
          await page.evaluate(()=>renderUnitAcquisitions([4]));
        }
        await page.getByRole('button',{name:'Ⓐ CONTINUE',exact:true}).click();
        await page.locator(galaxy).waitFor();
        assert.equal(await page.evaluate(()=>window.trainingAcquisitionCalls),1,'Continue must not repeat the colony announcement');
        assert.equal(await page.evaluate(()=>{
          const id=document.activeElement.dataset.destination;
          const definition=campaignGalaxy.sectors.find(item=>item.id===id);
          return id===campaign.sector.id?campaignThreatIntel(campaign.sector).threat.label:
            campaignGalaxyPreview(campaign,definition).intel.threat.label;
        }),'LOW');
        const restarted=await ctx.newPage();
        try{
          await restarted.goto(url,{waitUntil:'load'});
          await restarted.locator(title).click();
          await restarted.locator('#resume').click();
          await restarted.locator(galaxy).waitFor();
          assert.deepEqual(await restarted.evaluate(()=>{
            const saved=readCheckpoint('campaign').state;
            return {view:saved.view,mode:saved.mode,completed:campaign.progression.tutorial,
              owned:campaign.progression.owned,acquired:campaign.progression.acquired,
              trainingCleared:campaign.progression.training===undefined,
              resultHidden:$('result').hidden};
          }),{view:'galaxy',mode:'campaign',completed:'completed',owned:[0,4],acquired:[4],
            trainingCleared:true,resultHidden:true});
        }finally{await restarted.close();}
        console.log('Final training reward survived repeated results and a fresh Campaign resume.');
        assert.equal(await page.locator('#strategyAux').isVisible(),false,'Galactic Operations has no permanent workshop');
        await page.evaluate(()=>{
          const old=readCheckpoint('campaign').state;
          if(!applyCheckpoint({state:{...old,view:'recommission'}}))throw Error('Legacy workshop save failed to migrate');
        });
        await page.locator(galaxy).waitFor();
        await page.evaluate(()=>{
          campaign.lostChassis=[4];
          campaign.roster[0].hp-=17;
          campaign.progression.materials=1;
          campaign.progression.reconstruction={4:campaignRecoveryCost(4)-1};
          if(!queueCampaignRecovery(campaign,{view:'galaxy'},0,{refit:true,planetId:campaign.sector.planets[0].id}))throw Error('Missing pending refit recovery');
          if(!saveStrategicCampaign({view:'recommission'}))throw Error('Could not save recovery fixture');
          openSectorMap('recommission');
        });
        await assertUnscrolled(page,'#strategyIntel,#briefingChassis');
        const roster=page.locator('#briefingChassis [data-chassis]');
        assert.deepEqual(await roster.evaluateAll(cards=>cards.map(card=>Number(card.dataset.chassis))),[4]);
        const wreck=page.locator('#briefingChassis [data-chassis="4"]');
        assert.match(await wreck.innerText(),/OUT OF COMMISSION/);
        await page.waitForFunction(()=>document.querySelector('#briefingChassis [data-chassis="4"] canvas.briefing-chassis-art[data-art-ready]'));
        await captureProgression('campaign-recommission','#strategyIntel,#briefingChassis');
        await page.locator('#strategyAction').click();
        assert.ok(await page.evaluate(()=>{
          const run=readCheckpoint('campaign').state?.campaign;
          return run?.progression.materials===0&&run.progression.recommissioned.includes(4)&&!run.lostChassis.length&&
            run.roster[0].hp===chassisMaxHealth(0,checkpointCombatProfile(run.combatProfile))-17;
        }));
        await page.locator(galaxy).waitFor();
        if(engine==='chromium'){
          for(const won of [true,false]){
            await page.evaluate(won=>{
              leaveMatch();
              const definition=won?campaignGalaxy.sectors[0]:campaignGalaxy.sectors.find(sector=>
                sector.stages.some(stage=>stage.operation?.kind==='convoy'));
              selectCampaignSector(definition);
              const mission=campaign.sector.missions.find(item=>
                (won?!item.fortress&&!item.operation?.kind?.match(/hold|convoy/):item.operation?.kind==='convoy')&&
                sectorMissionAvailable(campaign.sector,item));
              const planet=campaign.sector.planets.find(item=>item.id===mission.planetId);
              strategySystem=planet.systemId;strategyPlanet=planet.id;strategyMission=mission.id;
              openSectorMap('briefing');
            },won);
            await page.locator('#strategyAction').click({timeout:45000});
            await page.waitForFunction(()=>inMatch&&!battleAssetsPending&&!windWarning);
            await page.evaluate(won=>{
              if(won){
                for(const unit of units.slice(1))if(combatHostile(units[0],unit))applyMechHitPoints(unit,unit.hp);
              }else{
                for(const unit of units.filter(item=>item.objectiveAsset==='convoy')){
                  unit.objectiveEscaped=true;
                  unit.hp=0;
                }
              }
              finish();
              for(let tick=0;battleEnding&&tick<330;tick++)tickBattleEnding();
            },won);
            await page.getByRole('heading',{name:won?'MISSION COMPLETE':'MISSION FAILED'}).waitFor();
            if(!won){
              assert.match(await page.locator('#resultDetail').textContent(),/OPPORTUNITY LOST/);
              assert.ok(await page.evaluate(()=>!sectorMissionAvailable(campaign.sector,activeSectorMission())));
            }
            await assertUnscrolled(page,'#resultPanel,#resultDetails');
            await page.screenshot({path:path.join(output,'campaign-after-action-'+(won?'complete':'failed')+'.png')});
          }
          await page.evaluate(()=>{
            campaign.liberatedSectors=campaignGalaxy.sectors.filter(sector=>sector.available!==false).map(sector=>sector.id);
            campaign.progression.terminal='victory';
            if(!saveStrategicCampaign({view:'campaign-victory'}))throw Error('Could not persist Campaign victory fixture');
            openSectorMap('campaign-victory');
          });
          await page.locator('#strategy[data-view="campaign-victory"]').waitFor();
          await page.keyboard.press('Escape');
          assert.equal(await page.locator('#strategy').getAttribute('data-view'),'campaign-victory');
          assert.ok(await page.evaluate(()=>readCheckpoint('campaign').completed));
          await assertUnscrolled(page,'#strategyIntel,#strategyAction');
          await page.screenshot({path:path.join(output,'campaign-after-action-victory.png')});
        }
      }
      if(input==='gamepad'){
        for(const view of ['sector','system','missions','briefing']){
          await press(0);
          await page.locator('#strategy[data-view="'+view+'"]').waitFor();
        }
        assert.deepEqual(await page.locator('#briefingChassis button:visible').evaluateAll(cards=>
          cards.map(card=>Number(card.dataset.chassis))),[0,4]);
        for(const view of ['missions','system','sector','galaxy']){
          await press(1);
          await page.locator('#strategy[data-view="'+view+'"]').waitFor();
        }
        await press(1);
        await page.locator('#confirmAccept').waitFor();
        await press(15);
        await page.waitForFunction(()=>document.activeElement.id==='confirmAccept');
        await press(0);
        await page.locator('#commandHome').waitFor();
        const saved=await page.evaluate(()=>localStorage.getItem(campaignSaveKey));
        assert.ok(saved);
        // Reload under the real active worker with the complete Campaign
        // catalogue already present in its verified content cache.
        await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
        await page.goto(url+'?startup=controlled',{waitUntil:'load'});
        assert.ok(await page.evaluate(()=>navigator.serviceWorker.controller));
        const files=['sector-story-library-01','sector-story-library-02'];
        await page.evaluate(async files=>{
          for(const file of files){
            const response=await fetch('./assets/campaign/'+file+'.json?v='+gameBuild.version);
            if(!response.ok)throw Error('Could not cache '+file);
          }
        },files);
        await page.waitForFunction(async files=>{
          const cache=await caches.open('iron-orbit-content-v1');
          const keys=await cache.keys();
          return files.every(file=>keys.some(key=>key.url.includes('/assets/campaign/'+file+'.json?content=')));
        },files);
        // Block the origin itself so WebKit can still dispatch service-worker
        // fetches. Its offline emulation can abort the navigation first.
        serverOffline=true;
        try{
          const shell=await page.goto(url+'?startup=offline',{waitUntil:'load'});
          assert.equal(shell.status(),200,'The active worker serves the shell without the origin');
          assert.ok(await page.evaluate(()=>navigator.serviceWorker.controller));
          await activate(title);
          await page.locator('#resume').waitFor();
          await press(13);
          await activate('#resume');
          await page.locator(galaxy).waitFor();
          await page.waitForFunction(()=>document.querySelectorAll('#strategyCards button').length===20);
          assert.equal(await page.evaluate(()=>localStorage.getItem(campaignSaveKey)),saved);
          assert.deepEqual(await page.evaluate(()=>startupErrors),[]);
        }finally{serverOffline=false;}
      }
      console.log(input+' Campaign activation and strategic map passed.');
    }finally{await ctx.close();}
    });
  }
  await scenario('arcade-and-local-startup',async browser=>{
  const {ctx,page,press,activate}=await make(browser,'gamepad','block');
  try{
    await page.goto(url,{waitUntil:'load'});
    await activate(title);
    await activate(home);
    await press(15);
    await activate('[data-command-mode="arcade"]');
    await page.locator('#commandChassis:not([hidden])').waitFor();
    await activate('#new');
    await page.waitForFunction(()=>inMatch&&mode==='arcade');
    assert.deepEqual(await page.evaluate(()=>startupErrors),[]);
    console.log('Title-to-Arcade gamepad deployment passed.');

    // This release has no Local Multiplayer card. Exercise its existing
    // internal battle entry without adding a command menu option.
    await page.evaluate(()=>{
      leaveMatch();
      localConfig(true);
      deploy(false,'local');
    });
    await page.waitForFunction(()=>inMatch&&mode==='local'&&!busy&&!windWarning&&!battleAssetsPending);
    assert.equal(await page.evaluate(()=>units.length===2&&units.every(unit=>!unit.ai)),true);
    await press(0);
    await page.waitForFunction(()=>units[0].hasFired);
    assert.deepEqual(await page.evaluate(()=>startupErrors),[]);
    console.log('Existing Local Multiplayer engine entry and gamepad firing passed.');
    await exerciseLegacyFortressSettlement(page,engine);
  }finally{await ctx.close();}
  });
}

async function exerciseLegacyFortressSettlement(page,engine) {
  const id='breadbasket/command';
  const result=await page.evaluate(id=>{
    leaveMatch();
    newCampaign();
    selectCampaignSector(campaignGalaxy.sectors[0]);
    const sector=campaign.sector;
    sector.completed=['breadbasket/power','breadbasket/port'];
    sector.started=true;
    round=sector.missions.findIndex(mission=>mission.id===id)+1;
    const mission=activeSectorMission(),planet=activeSectorPlanet();
    enterPlanetaryOperation(campaign,planet.id);
    $('chassis').value='0';
    // Model the original deployed fortress, which had no modular plan.
    const selectFortress=sectorFortressPlan;
    try {
      sectorFortressPlan=()=>null;
      deploy(true,'campaign');
    } finally { sectorFortressPlan=selectFortress; }
    cancelAI();
    resetAtmosphere();
    units[0].hp=Math.floor(units[0].max/2);
    const legacy=JSON.parse(JSON.stringify(checkpoint()));
    delete legacy.campaign.progression;
    delete legacy.campaign.inventoryVersion;
    localStorage.setItem(campaignSaveKey,JSON.stringify(legacy));
    const validated=Boolean(readCheckpoint('campaign').state);
    const locked=!sectorMissionAvailable(sector,mission);
    const blocked=completeSectorMission(sector,mission)===false;
    const restored=restore();
    const marked=checkpoint().legacyFortressSettlement===id;
    const reSaved=saveCheckpoint();
    const restoredAgain=restore();
    const markerSurvived=checkpoint().legacyFortressSettlement===id;
    const unrelated=JSON.parse(JSON.stringify(checkpoint()));
    unrelated.legacyFortressSettlement='breadbasket/ore';
    const rejectUnrelated=!validCheckpoint(unrelated);
    return {validated,locked,blocked,restored,marked,reSaved,restoredAgain,markerSurvived,rejectUnrelated};
  },id);
  assert.deepEqual(result,{validated:true,locked:true,blocked:true,restored:true,marked:true,
    reSaved:true,restoredAgain:true,markerSurvived:true,rejectUnrelated:true});
  await page.waitForFunction(()=>!battleAssetsPending);
  await page.evaluate(()=>{
    cancelAI();
    resetAtmosphere();
    turn=0;
    units[0].ammoUpgrades=Object.fromEntries(arsenal(units[0]).flatMap(([,,,ammo],slot)=>slot&&ammo!==999?[[slot,3]]:[]));
    const command=fortressStructures().find(part=>part.id==='command');
    missionState.commandUnlocked=true;
    missionState.health.command=1;
    const {x,y}=fortressDamageCenter(command);
    impact({x,y,w:0,slot:0,age:18},null,command);
    finish();
  });
  await page.waitForFunction(()=>$('result').hidden===false&&!$('resultAction').disabled);
  const settled=await page.evaluate(id=>{
    const saved=readCheckpoint('campaign').state;
    const mission=activeSectorMission();
    const final=settleSectorBattle(true);
    const duplicate=settleSectorBattle(true);
    const planet=saved?.campaign.sector.planets.find(body=>body.id===mission.planetId);
    return {
      count:saved?.campaign.sector.completed.filter(value=>value===id).length,
      offSystemPending:['breadbasket/harvest','breadbasket/ore'].every(value=>!saved?.campaign.sector.completed.includes(value)),
      refit:final.refit&&saved?.campaign.refittedPlanets.filter(value=>value===planet.id).length===1,
      claim:saved?.campaign.progression.claims.filter(value=>value==='planet:'+planet.id).length,
      materials:saved?.campaign.progression.materials,
      refittedArmour:saved?.campaign.roster[0].hp===units[0].max,
      sameSettlement:final===duplicate,
      view:saved?.view,
      settlementCarried:Object.hasOwn(saved,'legacyFortressSettlement')
    };
  },id);
  assert.equal(settled.count,1);
  assert.ok(settled.offSystemPending&&settled.refit&&settled.refittedArmour&&settled.sameSettlement,JSON.stringify(settled));
  assert.equal(settled.claim,1);
  assert.ok(settled.materials>=1&&settled.materials<=4);
  assert.equal(settled.view,'sector');
  assert.equal(settled.settlementCarried,false);
  await page.screenshot({path:path.join(output,'legacy-fortress-settlement-'+(engine===webkit?'webkit':'chromium')+'.png')});
  console.log('BUILD 0172 deployed fortress checkpoint: restored and re-saved, command victory resolved once, refit and rewards persisted, new deployment gate stayed locked.');
}

async function exerciseFortressCombat(page, targetId) {
  const capture = name => page.screenshot({path:path.join(output,name+'.png')});
  let reportException;
  const exception = new Promise((_,reject)=>{reportException=error=>reject(error);});
  page.on('pageerror',reportException);
  try {
    await Promise.race([exception,(async()=>{
      await page.waitForFunction(()=>!windWarning && !busy && turn===0);
      await page.evaluate(()=>{
        const render=window.uninstrumentedFortressDraw??=draw;
        window.fortressFrames=0;
        window.turretEvidence={};
        window.shieldEvidence={};
        const launchAttack=window.uninstrumentedFortressLaunch??=launchFortressAttack;
        window.turretOrigins={};
        launchFortressAttack=()=>{
          const {part,target}=fortressAiming;
          const muzzle=fortressMuzzle(part,target);
          launchAttack();
          const shot=shots[0];
          window.turretOrigins[part.id]=Math.abs(muzzle.x-shot.x)<1e-7&&Math.abs(muzzle.y-shot.y)<1e-7;
        };
        function shieldPixelsStayInside(dome) {
          const canvas=document.createElement('canvas');
          canvas.width=W;canvas.height=H;
          const layer=canvas.getContext('2d', {willReadFrequently:true});
          const previous=g;
          try {
            g=layer;
            drawFortressShield(foundationBounds());
          } finally {
            g=previous;
          }
          const painted=layer.getImageData(0,0,W,H).data;
          layer.clearRect(0,0,W,H);
          layer.fill(shieldVisualGeometry(dome).path);
          const mask=layer.getImageData(0,0,W,H).data;
          let visible=0;
          for(let i=3;i<painted.length;i+=4) {
            if(painted[i]>3) {
              visible++;
              if(mask[i]===0)return false;
            }
          }
          return visible>1000;
        }
        draw=()=>{
          render();
          window.fortressFrames++;
          const frames=window.shieldEvidence;
          const tick=mechVisualTime(), phaseTick=tick%shieldWaveTicks;
          const dome=fortressDome(foundationBounds());
          if(fortressShielded()) {
            const side=phaseTick>=38&&phaseTick<=49?'left':
              phaseTick>=121&&phaseTick<=131?'centre':phaseTick>=202&&phaseTick<=214?'right':null;
            if(side&&!frames[side])frames[side]=C.toDataURL();
            if(!frames.contact && shieldRipples.some(ripple=>ripple.contact&&tick-ripple.tick<=5)) {
              frames.contact=C.toDataURL();
              frames.clippedImpact=shieldPixelsStayInside(dome);
            }
          } else if(!frames.collapse && fortressShieldCollapse!==null && tick-fortressShieldCollapse>=7 && tick-fortressShieldCollapse<16) {
            frames.collapse=C.toDataURL();
            frames.clippedCollapse=shieldPixelsStayInside(dome);
          }
          const active=fortressAiming?.part;
          const fired=shots.find(shot=>shot.defenseId && shot.age<=8);
          const phase=active && fortressAiming.age>=10?'aiming':fired?'firing':null;
          if(!phase)return;
          const id=active?.id??fired.defenseId;
          const key=id+'-'+phase;
          if(window.turretEvidence[key])return;
          const otherGuns=fortressStructures().filter(component=>component.attack&&component.id!==id);
          const independent=otherGuns.every(component=>fortressWeaponPose(component).angle===fortressRestingAngle(component));
          window.turretEvidence[key]={image:C.toDataURL(),independent,aligned:phase!=='firing'||window.turretOrigins[id]};
        };
      });
      await capture('fortress-standby-'+targetId);
      if(targetId==='shield')await page.waitForFunction(()=>['left','centre','right'].every(side=>window.shieldEvidence[side]));
      const guns=[];
      for(let round=1;round<=3;round++){
        const aim=await page.evaluate(id=>{
          const unit=units[0], [min,max]=aimRange(unit), bodies=collisionBodies();
          const state={unit,min,max,bodies,terrainTop:Math.min(...terrain)};
          for(let angle=min;angle<=max;angle+=2){
            for(let power=25;power<=100;power+=2){
              if(predictAIContact(state,angle,power).structure?.id===id){
                adjustAim('angle',angle);
                adjustAim('power',power);
                return {health:fortressHP(id),round:combatRound};
              }
            }
          }
          return null;
        },targetId);
        assert.ok(aim,'Rail Mortar has a direct trajectory to the targeted component');
        await page.locator('#fire').click();
        await page.waitForFunction(({id,before})=>fortressHP(id)<before,{id:targetId,before:aim.health},{timeout:20000});
        const impactFrame=await page.evaluate(()=>window.fortressFrames);
        await page.waitForFunction(before=>window.fortressFrames>before+2,impactFrame);
        if(round===1){
          assert.equal(await page.evaluate(()=>fortressShielded() && shieldRipples.length>0),true);
          await capture('fortress-shielded-impact-'+targetId);
        }
        const gun=await page.waitForFunction(()=>shots.find(shot=>shot.defenseId)?.defenseId,null,{timeout:20000});
        guns.push(await gun.jsonValue());
        await page.waitForFunction(before=>turn===0 && !busy && combatRound===before+1,aim.round,{timeout:20000});
        const retaliatedFrame=await page.evaluate(()=>window.fortressFrames);
        await page.waitForFunction(before=>window.fortressFrames>before+2,retaliatedFrame);
        await page.waitForFunction(()=>fortressStructures().filter(part=>part.attack)
          .every(part=>fortressWeaponPose(part).angle===fortressRestingAngle(part)));
        if(round===1)await capture('fortress-retaliation-'+targetId);
      }
      assert.equal(new Set(guns).size,3,'three surviving guns retaliated in rotation');
      assert.equal(await page.evaluate(id=>fortressHP(id)===0 && fortressShielded()===(id!=='shield'),targetId),true);
      await capture('fortress-destroyed-'+targetId);
      const shieldEvidence=await page.evaluate(()=>window.shieldEvidence);
      assert.equal(shieldEvidence.clippedImpact,true,'live shield impact stays inside the adaptive roof');
      if(targetId==='shield')assert.equal(shieldEvidence.clippedCollapse,true,'live collapse stays inside the adaptive roof');
      for(const phase of ['left','centre','right','contact','collapse']){
        const frame=shieldEvidence[phase];
        if(frame)fs.writeFileSync(path.join(output,targetId+'-shield-'+phase+'.png'),Buffer.from(frame.split(',')[1],'base64'));
      }
      const evidence=await page.evaluate(()=>window.turretEvidence);
      for(const id of guns)for(const phase of ['aiming','firing']){
        const sample=evidence[id+'-'+phase];
        assert.ok(sample?.independent&&sample?.aligned,id+' '+phase+' uses independent pose and matching muzzle');
        fs.writeFileSync(path.join(output,targetId+'-'+id+'-'+phase+'.png'),Buffer.from(sample.image.split(',')[1],'base64'));
      }
      if(targetId!=='shield')return;

      // Isolate the vulnerable label visual after the live battle checks.
      await page.evaluate(()=>{
        for(const part of fortressStructures())if(part.id!=='command')missionState.health[part.id]=0;
        settleFortressAttack();
      });
      await page.waitForFunction(()=>missionState.commandUnlocked);
      await capture('fortress-vulnerable-command');
      await page.evaluate(()=>{units[0].orbitalCharge=100;updateOrbitalControl();});
      const orbital=page.locator('#orbitalControl');
      assert.deepEqual(await orbital.evaluate(el=>{
        const animation=el.getAnimations().find(item=>item.animationName==='combat-ready-flash');
        animation.pause();
        animation.currentTime=0;
        const lit=getComputedStyle(el).filter;
        animation.currentTime=550;
        return {lit,dim:getComputedStyle(el).filter,duration:animation.effect.getTiming().duration};
      }),{lit:'brightness(1.65)',dim:'brightness(0.77)',duration:1000});
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await orbital.evaluate(el=>getComputedStyle(el).animationName),'none');
      await page.emulateMedia({reducedMotion:'no-preference'});
      await orbital.click();
      await page.locator('#orbitalConsoleTitle').click();
      assert.equal(await orbital.evaluate(el=>getComputedStyle(el).animationName),'combat-ready-flash');
      await orbital.click();
      const authorize=page.locator('#orbitalAuthorize');
      for (const risk of ['friendly','hostile']) {
        await page.evaluate(risk=>setOrbitalTarget(risk==='friendly'?units[0].x:
          fortressStructures().find(part=>part.id==='command').x),risk);
        const flash=await authorize.evaluate(el=>{
          const animation=el.getAnimations().find(item=>item.animationName==='combat-ready-flash');
          animation.pause();
          animation.currentTime=0;
          const lit=getComputedStyle(el).backgroundColor;
          animation.currentTime=550;
          return {risk:el.dataset.risk,lit,dim:getComputedStyle(el).backgroundColor,duration:animation.effect.getTiming().duration};
        });
        assert.equal(flash.risk,risk);
        assert.notEqual(flash.lit,flash.dim);
        assert.equal(flash.duration,1000);
        await capture('orbital-authorize-'+risk);
      }
      await authorize.click();
      assert.equal(await page.evaluate(()=>units[0].orbitalUsed),true);
      assert.equal(await page.locator('#orbitalAuthorize').isVisible(),false);
      assert.equal(await page.locator('.strike-feedback').count(),0);
      assert.equal(await page.locator('#fire').isVisible(),true);
      assert.equal(await page.locator('#fire').isDisabled(),true);
      assert.equal(await orbital.evaluate(el=>getComputedStyle(el).animationName),'none');

    })()]);
  } finally {
    page.off('pageerror',reportException);
  }
}

async function exerciseScavenger(page) {
  await page.evaluate(()=>{
    draw=window.uninstrumentedFortressDraw;
    launchFortressAttack=window.uninstrumentedFortressLaunch;
    $('count').value='3';
    localConfig(true);
    $('localAI2').checked=false;
    deploy(false,'local');
    // Deterministic rewards and a one-hit wreck, with damage resolved by a real shot.
    salvageRandom=()=>.01;
    scavengerBeaconRandom=()=>.01;
    units[0].hp=Math.floor(units[0].max*.6);
    units[0].ammo[1]=0;
    units[1].hp=1;
    sync();
  });
  await page.waitForFunction(()=>!windWarning&&!busy&&turn===0);
  const aim=await page.evaluate(()=>{
    const unit=units[0], [min,max]=aimRange(unit);
    const state={unit,min,max,bodies:collisionBodies(),terrainTop:Math.min(...terrain)};
    for(let angle=min;angle<=max;angle+=2){
      for(let power=25;power<=100;power++){
        if(predictAIContact(state,angle,power).unit===units[1]){
          adjustAim('angle',angle);
          adjustAim('power',power);
          return true;
        }
      }
    }
    return false;
  });
  assert.ok(aim,'Rail Mortar has a live trajectory to the salvage target');
  await page.locator('#fire').click();
  const capture=async (stage,name)=>{
    const frame=await page.waitForFunction(stage=>{
      const expedition=scavengerQueue[0];
      if(!expedition || scavengerPose(expedition,false)?.stage!==stage)return null;
      return C.toDataURL();
    },stage,{timeout:15000});
    fs.writeFileSync(path.join(output,name+'.png'),Buffer.from((await frame.jsonValue()).split(',')[1],'base64'));
  };
  await capture('outbound','scavenger-curved-flight');
  // Pass the second pilot's turn with a real shot into unoccupied ground.
  await page.waitForFunction(()=>turn===2&&!busy);
  assert.ok(await page.evaluate(()=>{
    const unit=units[2], [min,max]=aimRange(unit);
    const state={unit,min,max,bodies:collisionBodies(),terrainTop:Math.min(...terrain)};
    for(let angle=max;angle>=min;angle-=2){
      for(let power=40;power<=85;power+=3){
        const contact=predictAIContact(state,angle,power);
        if(contact.kind!=='terrain'||contact.x<280||contact.x>850)continue;
        adjustAim('angle',angle);
        adjustAim('power',power);
        return true;
      }
    }
    return false;
  }));
  await page.locator('#fire').click();
  await capture('scan','scavenger-wreck-scan');
  try {
    await page.waitForFunction(()=>scavengerQueue[0]?.route[0].cargo?.beacon===true&&
      activeLogistics.some(info=>info.title==='RARE SALVAGE RECOVERED'),null,{timeout:6000});
  } catch (error) {
    console.error('Scavenger discovery state',await page.evaluate(()=>({
      mode,over,turn,ai:units.map(unit=>unit.ai),health:units.map(unit=>unit.hp),scavengerQueue,
      scope:noticePilot()?.x,rare:activeLogistics.map(info=>info.title),queued:logisticsQueue.map(info=>info.title),
      emergencyResupply
    })));
    throw error;
  }
  assert.equal(await page.evaluate(()=>scavengerPose(scavengerQueue[0],false).stage),'inbound');
  assert.deepEqual(await page.evaluate(()=>[units[0].ammo[1],emergencyResupply.beaconAcquired]),[0,false]);
  await page.screenshot({path:path.join(output,'scavenger-beacon-discovery.png')});
  await capture('dock','scavenger-docking');
  await page.waitForFunction(()=>emergencyResupply.beaconAcquired && emergencyResupply.state==='available' && turn===0 && !busy);
  assert.deepEqual(await page.evaluate(()=>[units[0].ammo[1],scavengerQueue.length,
    [...activeLogistics,...logisticsQueue].filter(info=>info.title==='RARE SALVAGE RECOVERED').length]),[1,0,1]);
  await page.screenshot({path:path.join(output,'beacon-resupply-available.png')});
  await page.locator('#resupplyAction').click();
  assert.equal(await page.evaluate(()=>emergencyResupply.state),'en-route');
}


async function exerciseAmmoUpgrade(page,size) {
  await page.evaluate(()=>{
    deploy(false,'fortress');
    arcade={combatProfile:menuCombatProfile(),startingDifficulty:normalDifficulty,recent:campaignBiomes.slice(0,4),wins:4,fortresses:0,enemies:4};
    round=5;
    deploy(true,'arcade');
    windWarning=0;
    missionState.health.command=0;
    finish();
  });
  await page.locator('#ammoUpgradePanel').waitFor({state:'visible'});
  assert.equal(await page.locator('#resultAction').isDisabled(),true);
  const cards=page.locator('#ammoUpgradeCards button');
  assert.equal(await cards.count(),4);
  assert.equal(await page.locator('#ammoUpgradeSave').count(),0);
  await page.evaluate(()=>{
    units[0].pendingAmmoSlot=2;
    units[0].ammoUpgrades[3]=3;
  });
  assert.deepEqual(await page.evaluate(()=>{
    const saved=saveCheckpoint();
    const checkpoint=readCheckpoint();
    return [saved,checkpoint.error??null,restore()];
  }),[true,null,true]);
  assert.ok(await cards.filter({hasText:'2 → 3'}).count());
  assert.equal(await page.evaluate(()=>+document.activeElement.dataset.upgradeSlot),2);
  assert.ok(await page.locator('[data-upgrade-slot="3"]').isDisabled());
  assert.ok(await page.locator('#resultAction').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
  await page.evaluate(()=>{
    const card=$('ammoUpgradeCards').querySelector('[data-upgrade-slot="1"]');
    window.repeatUpgradeFixture=()=>card.onclick();
  });
  await page.screenshot({path:path.join(output,'capacity-upgrade-'+size.width+'x'+size.height+'.png')});
  if(size.height===800){
    await page.evaluate(()=>{
      window.upgradeTestAxes=[0,0,0,0];
      window.upgradeTestButtons=Array.from({length:17},()=>({pressed:false,value:0}));
      navigator.getGamepads=()=>[{id:'Upgrade regression pad',index:0,mapping:'standard',connected:true,
        axes:upgradeTestAxes,buttons:upgradeTestButtons}];
    });
    await page.waitForFunction(()=>controllerOrdnanceMode);
    await page.waitForTimeout(90);
    await page.evaluate(()=>{upgradeTestAxes[0]=-.8;});
    await page.waitForFunction(()=>document.activeElement.dataset.upgradeSlot==='1');
    await page.evaluate(()=>{upgradeTestAxes[0]=0;});
    await page.waitForTimeout(90);
    await page.evaluate(()=>{upgradeTestButtons[0]={pressed:true,value:1};});
    await page.waitForFunction(()=>!units[0].pendingAmmoUpgrade);
    await page.evaluate(()=>{delete navigator.getGamepads;});
  }else await page.locator('[data-upgrade-slot="1"]').tap();
  assert.equal(await page.locator('.capacity-awarded').count(),1);
  await page.evaluate(()=>repeatUpgradeFixture());
  assert.equal(await page.locator('[data-upgrade-slot="1"]').isDisabled(),true);
  assert.equal(await page.locator('#resultAction').isEnabled(),true);
  assert.deepEqual(await page.evaluate(()=>[units[0].ammoUpgrades[1],effectiveAmmoCapacity(units[0],1),
    units[0].ammo[1],units[0].pendingAmmoUpgrade]),[1,3,3,false]);
  await page.evaluate(()=>{units[0].ammo[1]--;});
  await page.locator('#resultAction').click();
  assert.deepEqual(await page.evaluate(()=>[round,effectiveAmmoCapacity(units[0],1),units[0].ammo[1]]),[6,3,2]);
}


async function exerciseGroundVehicles(page) {
  await page.evaluate(()=>leaveMatch());
  await page.locator('#settingsSetup').click();
  if (!(await page.locator('#devMode').isChecked())) await page.locator('#devMode').click();
  await page.keyboard.press('Escape');
  const ids=['scouter','rampart','barrage','thunderbolt'];
  for(const [index,id] of ids.entries()){
    await page.locator('#newSetup').click();
    await page.locator('[data-command-mode="ground-test"]').click();
    if (index===0) await page.setViewportSize({width:1112,height:834});
    const choices=page.locator('#commandGroundVehicle [data-ground-vehicle]');
    assert.deepEqual(await choices.evaluateAll(nodes=>nodes.map(node=>node.dataset.groundVehicle)),ids);
    assert.ok(await choices.evaluateAll(nodes=>nodes.every(node=>
      node.querySelector('strong').textContent===unitIdentities[node.dataset.groundVehicle].callSign)));
    assert.ok(await choices.evaluateAll(nodes=>nodes.every(node=>{
      const rect=node.getBoundingClientRect();
      return rect.width>0&&rect.height>0&&rect.left>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight;
    })));
    if (index===0) await page.screenshot({path:path.join(output,'ground-opponent-picker-ipad.png')});
    const card=page.locator('[data-ground-vehicle="'+id+'"]');
    if (id==='barrage') {
      await page.evaluate(()=>{
        window.groundTestAxes=[0,0,0,0];
        window.groundTestButtons=Array.from({length:17},()=>({pressed:false,value:0}));
        navigator.getGamepads=()=>[{id:'Ground opponent regression pad',index:0,mapping:'standard',
          connected:true,axes:groundTestAxes,buttons:groundTestButtons}];
      });
      await page.waitForFunction(()=>controllerOrdnanceMode);
      await page.waitForTimeout(90);
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.groundVehicle),'rampart');
      await page.evaluate(()=>{groundTestAxes[0]=.8;});
      await page.waitForFunction(()=>document.activeElement.dataset.groundVehicle==='barrage');
      await page.evaluate(()=>{groundTestAxes[0]=0;});
      await page.waitForTimeout(90);
      await page.evaluate(()=>{groundTestButtons[0]={pressed:true,value:1};});
      await page.locator('#commandChassis').waitFor();
      await page.evaluate(()=>{delete navigator.getGamepads;});
      await page.waitForFunction(()=>!controllerOrdnanceMode);
    } else if (id==='rampart') await card.click();
    else await card.tap();
    if (index===0) await page.setViewportSize({width:1280,height:800});
    await page.locator('#new').click();
    await page.waitForFunction(id=>inMatch&&units[1]?.vehicleId===id,id);
    assert.ok(await page.evaluate(id=>combatUnitName(units[1])===unitDisplayName(id),id));
    const opening=await page.evaluate(()=>({
      id:units[1].vehicleId,pending:groundDeploymentPending(),briefing:!!windWarning,locked:$('fire').disabled,
      rejectedSave:!saveCheckpoint()
    }));
    assert.deepEqual(opening,{id,pending:true,briefing:true,locked:true,rejectedSave:true});
    await page.waitForFunction(()=>[...groundImages.values()].every(image=>image.complete&&image.naturalWidth));
    if(id==='scouter'){
      await page.waitForFunction(()=>groundArrival>=30&&groundDeploymentPending()&&
        getComputedStyle($('windWarningCard'),'::before').opacity==='1');
      await page.evaluate(()=>{paused=true;});
      try{
        for(const viewport of [{width:1280,height:800},{width:1112,height:834}]){
          await page.setViewportSize(viewport);
          const scan=await page.evaluate(()=>{
            drawAtmosphere();
            const card=$('windWarningCard'), outer=getComputedStyle(card,'::before');
            const panels=[...card.querySelectorAll('.atmosphere-instrument')];
            const alpha=style=>Array.from(style.backgroundImage.matchAll(/rgba\([^)]*,\s*(0\.\d+)\)/g),match=>Number(match[1]));
            const rect=card.getBoundingClientRect();
            return {
              outer:alpha(outer), inner:panels.map(panel=>alpha(getComputedStyle(panel))),
              opaque:outer.opacity==='1'&&panels.every(panel=>{
                const style=getComputedStyle(panel);
                return style.opacity==='1'&&style.borderTopColor.startsWith('rgb(')&&
                  getComputedStyle(panel.querySelector('.atmosphere-reading')).opacity==='1'&&
                  getComputedStyle(panel.querySelector('.atmosphere-sensor')).opacity==='1';
              }),
              unblurred:[card,$('windWarning'),...panels].every(node=>{
                const style=getComputedStyle(node);
                return style.filter==='none'&&(!style.backdropFilter||style.backdropFilter==='none');
              }),
              fits:rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight,
              deploying:groundArrival<groundArrivalTravel
            };
          });
          assert.deepEqual(scan,{outer:[.5,.5],inner:[[.3,.3],[.3,.3],[.3,.3]],opaque:true,
            unblurred:true,fits:true,deploying:true});
          await page.screenshot({path:path.join(output,'ground-arrival-briefing-'+viewport.width+'.png')});
        }
      }finally{
        await page.setViewportSize({width:1280,height:800});
        await page.evaluate(()=>{paused=false;last=performance.now();});
      }
      await page.evaluate(()=>openPause());
      const tick=await page.evaluate(()=>groundArrival);
      await page.waitForTimeout(130);
      assert.equal(await page.evaluate(()=>groundArrival),tick,'Pause freezes incoming vehicles');
      await page.evaluate(()=>closePause());
    }
    await page.waitForFunction(()=>!groundDeploymentPending()&&!windWarning);
    for(const viewport of [{width:1280,height:800},{width:1112,height:834}]){
      await page.setViewportSize(viewport);
      const visible=await page.evaluate(()=>{
        const {x,y,width,height}=groundVehicleBody(units[1]), square=$('c').getBoundingClientRect();
        const left=square.left+(x-width/2)*square.width/W, right=square.left+(x+width/2)*square.width/W;
        const top=square.top+(y-height)*square.height/H, bottom=square.top+y*square.height/H;
        return left>=0&&top>=0&&right<=innerWidth&&bottom<=innerHeight&&(right-left)>=56&&(bottom-top)>=28;
      });
      assert.ok(visible,id+' remains on-screen and legible at '+viewport.width+'×'+viewport.height);
      await page.screenshot({path:path.join(output,'ground-'+id+'-deployed-'+viewport.width+'.png')});
    }
    await page.setViewportSize({width:1280,height:800});
    const firing=await page.evaluate(()=>{
      turn=1;
      const unit=units[1];
      setAimAngle(unit,90);
      const body=groundVehicleBody(unit);
      takeAITurn(unit,true);
      const initial=groundVehicleGunAngle(unit,false);
      const playerConsole=controlUnit()===units[0]&&$('weaponCards').querySelectorAll('[data-weapon-slot]').length===5&&$('fire').disabled;
      const target=unit.angle;
      for(let tick=1;tick<groundVehicleAimTicks;tick++)tickEnemyAim();
      const before=shots.length;
      const near=groundVehicleGunAngle(unit,false);
      const stable=body.x===unit.x&&body.y===ground(unit.x);
      tickEnemyAim();
      const muzzle=muzzleVector(unit,target,unit.facing);
      return {before,stable,initial,target,near,playerConsole,count:shots.length,
        aligned:Math.abs(shots[0].x-muzzle.x)<1e-8&&Math.abs(shots[0].y-muzzle.y)<1e-8,
        armour:unit.max,damage:gun(unit,0)[1]};
    });
    const stats=[[10,3.2],[25,6],[15,8],[20,10]][index];
    assert.deepEqual([firing.armour,firing.damage],stats);
    assert.equal(firing.initial,180,'ground weapon starts level toward the player');
    assert.ok(firing.target!==firing.initial&&Math.abs(firing.target-firing.near)<Math.abs(firing.target-firing.initial));
    assert.deepEqual([firing.before,firing.stable,firing.aligned,firing.playerConsole,firing.count],[0,true,true,true,id==='barrage'?12:1]);
    if(id==='barrage'){
      await page.waitForFunction(()=>shots.length&&shots.every(shot=>!shot.launchDelay));
      assert.equal(await page.evaluate(()=>groundVehicleGunAngle(units[1],false)),firing.target,
        'Barrage stays elevated after the final rocket launches, while the salvo is still in flight');
    }
    await page.waitForFunction(()=>turn===0&&!busy);
    await page.waitForFunction(()=>groundVehicleGunAngle(units[1],false)===180);
    assert.equal(await page.evaluate(()=>units[1].angle),firing.target,'returning to rest leaves the firing angle intact');
    if(id==='thunderbolt'){
      const saved=await page.evaluate(()=>{
        const position=units[1].x,hp=units[1].hp;
        const saved=saveCheckpoint();units[1].x+=10;units[1].hp-=5;
        return [saved,restore(),units[1].vehicleId,units[1].x===position,units[1].hp===hp,groundDeploymentPending()];
      });
      assert.deepEqual(saved,[true,true,id,true,true,false]);
      await page.evaluate(()=>{applyMechHitPoints(units[1],units[1].hp);finish();});
      await page.waitForFunction(()=>over&&groundDeaths.get(units[1])?.age>=groundVehicles.thunderbolt.deathTicks);
      await page.screenshot({path:path.join(output,'ground-thunderbolt-wreck.png')});
      await page.locator('#resultMenu').click();
    } else {
      await page.locator('#menuBack').click();
      await page.locator('#pauseMain').click();
    }
    const confirm=page.locator('#confirmAccept');
    if(await confirm.isVisible())await confirm.click();
    await page.locator('#commandHome').waitFor();
  }
  const formation=await page.evaluate(()=>{
    const random=Math.random;Math.random=()=>.24;
    try{
      arcade={combatProfile:menuCombatProfile(),startingDifficulty:normalDifficulty,recent:campaignBiomes.slice(0,3),wins:3,fortresses:0,enemies:4};
      round=4;
      deploy(true,'arcade');
      return units.map(unit=>unit.vehicleId??null);
    }finally{Math.random=random;}
  });
  assert.equal(formation.length,5);
  assert.equal(formation.filter(Boolean).length,1);
  assert.equal(formation[0],null);
}

async function exerciseViperRotors(page) {
  await page.waitForFunction(()=>['viper-body','viper-rotor'].every(key=>combatAircraftImage(key).naturalWidth));
  for(const viewport of [{width:1280,height:800},{width:1112,height:834}]){
    await page.setViewportSize(viewport);
    const probes=await page.evaluate(()=>{
      const scale=$('c').getBoundingClientRect().width/W;
      const demo=document.createElement('canvas');
      demo.id='viperRotorEvidence';
      demo.width=Math.ceil(504*scale);demo.height=Math.ceil(155*scale);
      Object.assign(demo.style,{position:'fixed',left:'20px',top:'32px',zIndex:'1000'});
      document.body.append(demo);
      const measure=document.createElement('canvas');
      measure.width=Math.ceil(252*scale);measure.height=demo.height;
      const bodyContext=g,clock=hazardVisualTick;
      const backgrounds=[[202,220,230],[13,24,38]];
      const result=[];
      try{
        for(const [index,bg] of backgrounds.entries()){
          g=measure.getContext('2d',{willReadFrequently:true});
          const frame=phase=>{
            g.setTransform(scale,0,0,scale,0,0);
            g.fillStyle='rgb('+bg.join(',')+')';g.fillRect(0,0,252,155);
            hazardVisualTick=phase;drawAircraftBody('viper',126,95,0,-1);
            return g.getImageData(0,0,measure.width,measure.height).data;
          };
          const first=frame(0);
          const second=frame(6);
          frame(0);
          demo.getContext('2d').drawImage(measure,index*Math.floor(demo.width/2),0);
          let silhouette=0, motion=0;
          for(let y=Math.floor(52*scale);y<94*scale;y++){
            for(let x=0;x<measure.width;x++){
              if(Math.abs(x/scale-126)<59)continue;
              const p=(y*measure.width+x)*4;
              if(bg.reduce((sum,color,k)=>sum+Math.abs(first[p+k]-color),0)>38)silhouette++;
              if(bg.reduce((sum,_,k)=>sum+Math.abs(first[p+k]-second[p+k]),0)>38)motion++;
            }
          }
          result.push({silhouette,motion});
        }
      }finally{g=bodyContext;hazardVisualTick=clock;}
      return result;
    });
    assert.ok(probes.every(({silhouette,motion})=>silhouette>10&&motion>10),
      'Both skies show animated rotor blades beyond the hull: '+JSON.stringify(probes));
    await page.locator('#viperRotorEvidence').screenshot({path:path.join(output,'viper-rotors-bright-dark-'+viewport.width+'.png')});
    await page.evaluate(()=>document.getElementById('viperRotorEvidence').remove());
  }
  await page.setViewportSize({width:1280,height:800});
}

async function exerciseCombatAircraft(page) {
  await page.evaluate(()=>leaveMatch());
  const ids=['talon','wraith','harbinger','viper'];
  for(const [index,id] of ids.entries()){
    await page.locator('#newSetup').click();
    await page.locator('[data-command-mode="aircraft-test"]').click();
    await page.locator('#commandAircraft').waitFor();
    const choices=page.locator('#commandAircraft [data-combat-aircraft]');
    assert.deepEqual(await choices.evaluateAll(nodes=>nodes.map(node=>node.dataset.combatAircraft)),ids);
    if(index===0){
      await page.setViewportSize({width:1112,height:834});
      const bounds=await choices.evaluateAll(nodes=>nodes.map(node=>{
        const rect=node.getBoundingClientRect();
        return [rect.left,rect.top,rect.right,rect.bottom,innerWidth,innerHeight];
      }));
      assert.ok(bounds.every(([left,top,right,bottom,w,h])=>right>left&&left>=0&&top>=0&&right<=w&&bottom<=h),
        'Aircraft picker fits iPad landscape: '+JSON.stringify(bounds));
      await page.screenshot({path:path.join(output,'aircraft-picker-ipad.png')});
    }
    const card=page.locator('[data-combat-aircraft="'+id+'"]');
    if(id==='viper'){
      await page.evaluate(()=>{
        window.airTestAxes=[0,0,0,0];
        window.airTestButtons=Array.from({length:17},()=>({pressed:false,value:0}));
        navigator.getGamepads=()=>[{id:'Aircraft regression pad',index:0,mapping:'standard',
          connected:true,axes:airTestAxes,buttons:airTestButtons}];
      });
      await page.waitForFunction(()=>controllerOrdnanceMode);
      await page.waitForTimeout(90);
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.combatAircraft),'harbinger');
      await page.evaluate(()=>{airTestAxes[0]=.8;});
      await page.waitForFunction(()=>document.activeElement.dataset.combatAircraft==='viper');
      await page.evaluate(()=>{airTestAxes[0]=0;});
      await page.waitForTimeout(90);
      await page.evaluate(()=>{airTestButtons[0]={pressed:true,value:1};});
      await page.locator('#commandChassis').waitFor();
      await page.evaluate(()=>{delete navigator.getGamepads;});
      await page.waitForFunction(()=>!controllerOrdnanceMode);
    }else if(id==='wraith')await card.click();
    else await card.tap();
    if(index===0)await page.setViewportSize({width:1280,height:800});
    await page.evaluate(()=>{$('map').value='Highlands';});
    await page.locator('#new').click();
    await page.waitForFunction(()=>inMatch&&mode==='aircraft-test'&&!windWarning);
    const before=await page.evaluate(()=>{
      // This pass verifies unobstructed air artillery. The seeded regression covers both blocked ridges.
      terrain.fill(408); terrainRevision++;
      setAimAngle(units[0],35);units[0].power=27;sync(0);
      return units[0].hp;
    });
    await page.locator('#fire').click();
    await page.waitForFunction(id=>aircraftSupport.active?.aircraftId===id&&aircraftSupport.active.legs===1&&turn===0,id);
    const snapshot=await page.evaluate(()=>{
      const aircraft=aircraftSupport.active;
      const struck=traceProjectile({x:aircraft.x+100,y:aircraft.y,age:10},aircraft.x-100,aircraft.y,units[0],collisionBodies());
      const spec=combatAircraft[aircraft.aircraftId];
      return {still:[aircraft.x,aircraft.y],armour:units[0].hp,damage:spec.damage,
        allyArmour:units[1].hp,allyMax:units[1].max,direction:aircraft.travelDirection,
        altitude:[aircraftMinimumCenter(spec),Math.min(reachableCruiseY(aircraft.x,spec.cruiseY[1]),
          aircraftClearanceCeiling(aircraft.x,spec,collisionBodies().filter(body=>body.unit!==aircraft)))],
        hit:struck?.unit===aircraft,busy};
    });
    assert.ok(snapshot.hit&&!snapshot.busy);
    assert.equal(before-snapshot.armour,snapshot.damage,'the first pass can attack from the far edge');
    assert.equal(snapshot.allyArmour,snapshot.allyMax,'aircraft leave the nearby allied seat unharmed');
    assert.ok(snapshot.still[0]>950||snapshot.still[0]<150,'first leg ends near the entry edge');
    assert.ok(snapshot.still[1]>=snapshot.altitude[0]&&snapshot.still[1]<=snapshot.altitude[1]+.01,
      id+' respects HUD, terrain and reachable cruise limits: '+JSON.stringify(snapshot));
    await page.screenshot({path:path.join(output,'aircraft-'+id+'-holding.png')});
    await page.waitForTimeout(100);
    assert.deepEqual(await page.evaluate(()=>[aircraftSupport.active.x,aircraftSupport.active.y]),snapshot.still);
    let prior=snapshot.still[0];
    for(const legs of [2,3]){
      await page.evaluate(()=>{setAimAngle(units[0],35);units[0].power=27;sync(0);});
      await page.locator('#fire').click();
      await page.waitForFunction(legs=>aircraftSupport.active?.legs===legs&&turn===0&&!busy,legs);
      const position=await page.evaluate(()=>{
        const unit=aircraftSupport.active, spec=combatAircraft[unit.aircraftId];
        const panel=tacticalLabelBounds.find(box=>box.owner===unit);
        return {x:unit.x,y:unit.y,stride:spec.stride[1],
          clear:unit.y>=aircraftMinimumCenter(spec)&&panel.y>=aircraftHudBottom()&&panel.y+panel.height<=H&&
            unit.y<=Math.min(reachableCruiseY(unit.x,spec.cruiseY[1]),
              aircraftClearanceCeiling(unit.x,spec,collisionBodies().filter(body=>body.unit!==unit)))+.01};
      });
      assert.ok(position.clear);
      assert.ok(Math.abs(position.x-prior)<=position.stride+.01);
      if(id!=='viper')assert.equal(Math.sign(position.x-prior),snapshot.direction);
      prior=position.x;
    }
    if(id==='viper'){
      await exerciseViperRotors(page);
      await page.evaluate(()=>{units[1].hp=0;finish();});
      await page.waitForFunction(()=>aircraftSupport.active?.legs===4&&turn===0&&!busy&&!over);
      const save=await page.evaluate(()=>{
        const valid=saveCheckpoint(), loaded=restore();
        return {valid,loaded,id:aircraftSupport.active.aircraftId,turn,legs:aircraftSupport.active.legs,ground:units[1].hp};
      });
      assert.deepEqual(save,{valid:true,loaded:true,id:'viper',turn:0,legs:4,ground:0});
      const destruction=await page.evaluate(()=>{
        const plane=aircraftSupport.active;
        const hit=traceProjectile({x:plane.x+80,y:plane.y,age:10},plane.x-80,plane.y,units[0],collisionBodies());
        impact({...hit,w:0,slot:0},hit.unit);
        finish();
        return {over,recovering:battleEnding?.recovering,queued:scavengerQueue.length};
      });
      assert.deepEqual(destruction,{over:true,recovering:true,queued:0});
      await page.waitForFunction(()=>scavengerQueue.some(expedition=>expedition.route.some(stop=>stop.airWreck?.aircraftId==='viper')));
      assert.equal(await page.locator('#result').isVisible(),false);
      await page.screenshot({path:path.join(output,'aircraft-viper-wreck-recovery.png')});
      await page.locator('#result').waitFor();
      await page.locator('#resultMenu').click();
    }else{
      await page.locator('#menuBack').click();
      await page.locator('#pauseMain').click();
    }
    const confirm=page.locator('#confirmAccept');
    if(await confirm.isVisible())await confirm.click();
    await page.locator('#commandHome').waitFor();
  }
}

async function exerciseStandardArcade(page) {
  await page.evaluate(()=>setMenuCombatProfile(false));
  await page.locator('#newSetup').click();
  await page.locator('[data-command-mode="arcade"]').click();
  await page.locator('#new').click();
  await page.waitForFunction(()=>mode==='arcade'&&round===1&&battleProfile==='standard');
  const deployment=await page.evaluate(()=>{
    const random=Math.random;Math.random=()=>.12;
    try{
      round=3;
      arcade.recent=campaignBiomes.filter(name=>name!=='Highlands').slice(0,3);
      advanceArcade();
    }finally{Math.random=random;}
    const roster=units.slice(1);
    const spatial=roster.toSorted((a,b)=>a.x-b.x);
    const ordered=[units[0],...spatial];
    return {
      scan:!!windWarning&&groundDeploymentPending(),
      mechs:roster.filter(unit=>!unit.vehicleId).length,
      vehicles:roster.filter(unit=>unit.vehicleId).length,
      mixed:!spatial.at(0).vehicleId&&!spatial.at(-1).vehicleId,
      spaced:ordered.every((unit,index)=>!index||unit.x-ordered[index-1].x>=
        deploymentFooting(unit)+deploymentFooting(ordered[index-1])),
      dev:localStorage.getItem(developmentPreferenceKey)
    };
  });
  assert.deepEqual(deployment,{scan:true,mechs:3,vehicles:1,mixed:true,spaced:true,dev:'off'});
  await page.waitForFunction(()=>!groundDeploymentPending()&&!windWarning);
  const sent=await page.evaluate(()=>{
    const drawVehicle=drawGroundVehicle, drawAircraft=drawAircraftBody;
    window.standardCombinedFrames={ground:0,air:0};
    drawGroundVehicle=(ctx,unit)=>{
      drawVehicle(ctx,unit);
      if(battleProfile==='standard'&&loadGroundImage(unit.vehicleId,groundVehicle(unit).base).naturalWidth)
        window.standardCombinedFrames.ground++;
    };
    drawAircraftBody=(id,...args)=>{
      drawAircraft(id,...args);
      if(battleProfile==='standard'&&combatAircraftImage(id+'-body').naturalWidth)
        window.standardCombinedFrames.air++;
    };
    // This fixture needs a complete enemy round before inspecting checkpoint and orbital state.
    units[0].hp=units[0].max;
    for(const unit of units.slice(1))unit.ammo.fill(0,1);
    turn=1;combatRound=2;
    return beginAircraftTurn(()=>.30);
  });
  assert.equal(sent,true);
  await page.waitForFunction(()=>standardCombinedFrames.ground>0&&standardCombinedFrames.air>0);
  try{
    await page.waitForFunction(()=>over||(!aircraftAction&&!busy&&turn===0));
  }catch(error){
    const state=await page.evaluate(()=>({turn,busy,over,windWarning,shots:shots.length,
      aircraft:aircraftAction?.phase,aiming:!!enemyAim,armour:units.map(unit=>unit.hp)}));
    throw new Error('Standard Arcade did not complete the enemy round '+JSON.stringify(state),{cause:error});
  }
  assert.equal(await page.evaluate(()=>over),false,'the checkpoint fixture needs a surviving player');
  const loaded=await page.evaluate(()=>{
    const active=aircraftSupport.active?.aircraftId;
    const saved=saveCheckpoint(),restored=restore();
    return saved&&restored&&battleProfile==='standard'&&mode==='arcade'&&
      units.length===5&&units[4].vehicleId&&aircraftSupport.active?.aircraftId===active&&combatRound>=2;
  });
  assert.equal(loaded,true);
  await page.screenshot({path:path.join(output,'standard-arcade-combined-arms.png')});
  await page.evaluate(()=>{
    terrain.fill(410);terrainRevision++;
    [units[0].x,units[1].x,units[2].x,units[3].x,units[4].x]=[435,548,780,900,476];
    const aircraft=aircraftSupport.active;
    aircraft.x=510;aircraft.y=155;aircraft.pitch=0;
    units[0].orbitalCharge=100;
    delete units[0].failedSystems;
    sync();
  });
  await page.locator('#orbitalControl').click();
  const target=await page.evaluate(()=>{
    setOrbitalTarget(500);
    const hit=analyzeOrbitalTarget(500);
    const expected=Object.fromEntries(hit.hostile.map(({unit,damage})=>
      [unit.aircraftId?'aircraft':unit.vehicleId?'vehicle':'mech',unit.hp-damage]));
    return {
      expected,
      warning:$('orbitalFriendlyStatus').textContent,
      band:Number($('orbitalStrikeBand').getAttribute('width')),
      expectedBand:orbitalMapX(595)-orbitalMapX(405),
      unaffected:[units[2].hp,units[3].hp]
    };
  });
  assert.deepEqual(Object.keys(target.expected).sort(),['aircraft','mech','vehicle']);
  assert.match(target.warning,/FRIENDLY DAMAGE/);
  assert.ok(Math.abs(target.band-target.expectedBand)<.001);
  await page.screenshot({path:path.join(output,'orbital-combined-contacts.png')});
  await page.locator('#orbitalAuthorize').click();
  await page.waitForFunction(()=>orbitalBeam?.age>=orbital.impactVisual&&orbitalBeam.age<150);
  const strike=await page.evaluate(()=>{
    const craft=aircraftSupport.active;
    return {
      aircraft:craft?.hp??0,mech:units[1].hp,vehicle:units[4].hp,
      unaffected:[units[2].hp,units[3].hp],evasion:!!aircraftEvasion
    };
  });
  assert.deepEqual(strike,{...target.expected,unaffected:target.unaffected,evasion:false});
  await page.screenshot({path:path.join(output,'orbital-combined-impact.png')});

}

async function verifyPublicChassisLabels(page,selector,expectedSeats){
  const rows=await page.locator(selector+' button[data-chassis]').evaluateAll(cards=>cards.map(card=>{
    const name=card.querySelector('.briefing-chassis-name');
    const labelBounds=name.getBoundingClientRect(),cardBounds=card.getBoundingClientRect();
    return {seat:Number(card.dataset.chassis),name:name.textContent,expected:types[Number(card.dataset.chassis)][0],
      accessible:card.getAttribute('aria-label'),fits:name.scrollWidth<=name.clientWidth+1&&
        labelBounds.left>=cardBounds.left-1&&labelBounds.right<=cardBounds.right+1&&
        labelBounds.bottom<=cardBounds.bottom};
  }));
  assert.deepEqual(rows.map(row=>row.seat),expectedSeats);
  for(const {name,expected,accessible,fits} of rows){
    assert.equal(name,expected);
    assert.ok(accessible.startsWith(name+' · ')&&fits,'Name fits and is accessible: '+name);
  }
}

async function exerciseTerminalCampaignDefeat(page,size) {
  const controls=await page.evaluate(handheld=>{
    const earlier=readCheckpoint('campaign');
    if(!earlier.state||!earlier.raw)throw Error('Missing playable save before the final loss');
    localStorage.setItem(manualSaveKey,earlier.raw);
    if(handheld)campaign.lostChassis=types.map((_,index)=>index).filter(index=>index!==units[0].t);
    else{
      reservePad.connected=true;
      reservePad.buttons[0]={pressed:true,value:1};
    }
    cancelAI();turn=0;
    window.losePlayer();
    const recorded=readCheckpoint('campaign').defeated&&!readCheckpoint('campaign').state;
    const retired=!applyCheckpoint(earlier);
    for(let tick=0;battleEnding&&tick<330;tick++)tickBattleEnding();
    const guard=!deploySectorMission();
    openSectorMap('galaxy');
    returnFromStrategy();
    return {recorded,retired,guard,reserves:reserveDeployment===null};
  },size.width!==1280);
  assert.deepEqual(controls,{recorded:true,retired:true,guard:true,reserves:true});
  await page.locator('#resultPanel').waitFor();
  assert.equal(await page.locator('#resultTitle').textContent(),'CAMPAIGN LOST');
  await page.screenshot({path:path.join(output,'campaign-after-action-lost-'+size.width+'.png')});
  assert.match(await page.locator('#resultDetail').innerText(),/No reserves remaining/);
  const action=page.locator('#resultAction');
  assert.deepEqual(await page.locator('#result button:visible').allTextContents(),['Ⓐ RETURN TO MISSION CONTROL']);
  await page.keyboard.press('Escape');
  if(size.width===1280){
    await page.mouse.click(8,8);
    await page.waitForTimeout(120);
    assert.ok(await action.isVisible(),'A held across defeat cannot dismiss it');
    const button=(index,pressed)=>page.evaluate(({index,pressed})=>{
      reservePad.buttons[index]={pressed,value:pressed?1:0};
    },{index,pressed});
    await button(0,false);
    await page.waitForTimeout(90);
    await button(1,true);
    await page.waitForTimeout(90);
    assert.ok(await action.isVisible(),'B cannot back out of terminal defeat');
    await button(1,false);
    await page.waitForTimeout(90);
    await button(0,true);
  }else{
    await page.touchscreen.tap(8,8);
    assert.ok(await action.isVisible(),'Touch outside the result cannot back out of terminal defeat');
    await action.tap();
  }
  await page.locator('#newSetup').waitFor();
  assert.equal(await page.locator('#resume').isVisible(),false);
  assert.equal(await page.locator('#strategy').isVisible(),false);
  assert.equal(await page.locator('#pauseMenu').isVisible(),false);

  // A second page uses the same saved data with a completely fresh game instance.
  const restarted=await page.context().newPage();
  try{
    await restarted.goto(page.url(),{waitUntil:'load'});
    await restarted.locator('#titleStart').click();
    await restarted.locator('#newSetup').waitFor();
    assert.equal(await restarted.locator('#resume').isVisible(),false,'Restarting does not restore the older save');
    assert.ok(await restarted.evaluate(()=>readCheckpoint('campaign').defeated));
    await restarted.locator('#newSetup').click();
    await chooseNewCampaign(restarted,size.width!==1280);
    await restarted.locator('#strategy[data-view="galaxy"]').waitFor();
    assert.ok(await restarted.evaluate(()=>remainingReserves(campaign).length===2&&readCheckpoint('campaign').state?.view==='galaxy'));
  }finally{
    await restarted.close();
  }
}

async function exerciseReserves(page,size,operation) {
  console.log('Deploying '+operation+' reserve fixture at '+size.width+'×'+size.height);
  await page.locator('#newSetup').click();
  await page.locator('[data-command-mode="'+operation+'"]').click();
  if(operation==='campaign'&&size.width===1112){
    await page.evaluate(()=>{
      startLegacyCampaignFixture();
      campaign.route[0]='Lunar frontier';
      $('map').value='Lunar frontier';
      deploy(false,'campaign');
    });
  }else if(operation==='campaign')await deployFromGalacticOperations(page);
  else await page.locator('#new').click();
  await page.waitForFunction(operation=>inMatch&&mode===operation,operation);
  await page.waitForFunction(()=>!groundDeploymentPending()&&!windWarning);
  if(operation==='campaign'&&size.width===1112)assert.equal(await page.evaluate(()=>hasAtmosphericWind(biome)),false);
  if(operation==='arcade'){
    const legacy=await page.evaluate(()=>{
      if(!saveCheckpoint())return false;
      const saved=readCheckpoint();
      delete saved.state.arcade.lostChassis;
      return applyCheckpoint(saved)&&remainingReserves().length===6;
    });
    assert.ok(legacy,'Arcade checkpoints without reserve data retain all six chassis');
  }
  const first = await page.evaluate(review=>{
    // Exercise the six-chassis legacy roster as well as new progression.
    if(mode==='campaign'&&campaign?.progression)delete campaign.progression;
    const player=units[0];
    if(review){player.x=220;sync();}
    player.orbitalCharge=64;
    player.ammoUpgrades={1:2};
    for(let i=-13;i<=13;i++)terrain[Math.round(player.x)+i]+=24-Math.abs(i);
    terrainRevision++;
    window.reserveSnapshot=()=>JSON.stringify({terrain,wind,gravity,combatRound,turn,
      enemies:units.slice(1),missionState,score:mode==='arcade'?[arcade.wins,arcade.fortresses,arcade.enemies]:null});
    window.openHostileReserveTurn=()=>{
      if(!rotatingTurns||turn!==0)return;
      finish();
      cancelAI();
      if(!isRotatingHostileSeat(turn)||rotatingTurns.active!==turn)
        throw Error('Reserve fixture did not reach a hostile turn');
    };
    window.openHostileReserveTurn();
    const snapshot=window.reserveSnapshot();
    window.losePlayer=()=>{
      cancelAI();
      busy=true;
      applyMechHitPoints(units[0],units[0].hp);
      recordMechHit(units[0],units[0].x,units[0].max);
      finish();
    };
    window.losePlayer();
    return {snapshot,t:player.t,x:player.x};
  },process.env.IRON_ORBIT_POD_REVIEW==='1'&&operation==='arcade'&&size.width===1280);
  assert.equal(await page.locator('#reserveOverlay').isVisible(),false);
  const selection=page.locator('#reserveOverlay');
  await selection.waitFor({state:'visible',timeout:14000});
  console.log('Loss animation finished and reserve cards opened');
  assert.equal(await page.evaluate(()=>window.reserveSnapshot()),first.snapshot);
  assert.equal(await page.locator('#reserveMode').textContent(),operation.toUpperCase());
  assert.equal(await page.locator('#reserveCards button').count(),6);
  await verifyPublicChassisLabels(page,'#reserveCards',[0,1,2,3,4,5]);
  assert.equal(await page.locator('#reserveCards button:disabled').count(),1);
  assert.match(await page.locator('#reserveCards button:disabled').innerText(),operation==='campaign'?/OUT OF COMMISSION/:/DESTROYED/);
  const deployButton=page.locator('#reserveDeploy');
  const button=await deployButton.boundingBox();
  assert.ok(button.y>=0&&button.y+button.height<=size.height&&Math.abs(button.x+button.width/2-size.width/2)<2);
  assert.ok(await page.evaluate(()=>[...$('reserveCards').children].every(card=>{
    const {top,right,bottom,left}=card.getBoundingClientRect();
    return top>=0&&left>=0&&right<=innerWidth&&bottom<=innerHeight&&card.scrollHeight<=card.clientHeight+1;
  })));
  await page.screenshot({path:path.join(output,operation+'-reserve-selection-'+size.width+'.png')});
  if(size.width===1280){
    await page.evaluate(()=>{
      window.reservePad={id:'Reserve validation pad',connected:true,index:0,mapping:'standard',
        axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      navigator.getGamepads=()=>[window.reservePad];
    });
    await page.waitForTimeout(120);
    const selected = await page.evaluate(()=>reserveDeployment.selected);
    await page.evaluate(()=>{window.reservePad.axes[0]=.85;});
    await page.waitForFunction(t=>reserveDeployment.selected!==t,selected);
    await page.evaluate(()=>{window.reservePad.axes[0]=0;});
    await page.waitForTimeout(70);
    await page.evaluate(()=>{window.reservePad.buttons[14]={pressed:true,value:1};});
    await page.waitForFunction(t=>reserveDeployment.selected===t,selected);
    await page.evaluate(()=>{window.reservePad.buttons[14]={pressed:false,value:0};});
    await page.waitForTimeout(70);
    await page.evaluate(()=>{window.reservePad.buttons[0]={pressed:true,value:1};});
    await page.waitForFunction(()=>reserveDeployment?.phase==='drop');
  }else{
    await page.locator('#reserveCards button:not(:disabled)').last().tap();
    await deployButton.tap();
  }
  const stages=[['descent',56],['touchdown',94],['doors',151]];
  const review=process.env.IRON_ORBIT_POD_REVIEW==='1'&&operation==='arcade'&&size.width===1280;
  const recordReview=async index=>{
    if(!review)return;
    await page.evaluate(({x,index})=>{
      const sheet=window.dropPodEvidence??=document.createElement('canvas');
      if(index===0){sheet.width=640;sheet.height=400;}
      const cropX=clamp(x-170,0,W-340), cropY=clamp(ground(x)-300,0,H-260);
      sheet.getContext('2d').drawImage(C,cropX*C.width/W,cropY*C.height/H,340*C.width/W,260*C.height/H,
        index%2*320,Math.floor(index/2)*200,320,200);
    },{x:first.x,index});
  };
  for(const [index,[label,tick]] of stages.entries()){
    await page.waitForFunction(age=>reserveDeployment?.age>=age,tick);
    if(label==='descent')assert.equal(await page.evaluate(()=>window.reserveSnapshot()),first.snapshot);
    if(label==='doors')assert.equal(await page.evaluate(()=>reservePodOwnsMech(units[0])&&
      reservePodPose(reserveDeployment).slide>.5&&busy),true);
    await recordReview(index);
    await page.screenshot({path:path.join(output,operation+'-pod-'+label+'-'+size.width+'.png')});
  }
  await page.waitForFunction(()=>!reserveDeployment);
  await recordReview(3);
  if(review){
    const jpeg=await page.evaluate(()=>window.dropPodEvidence.toDataURL('image/jpeg',.67).split(',')[1]);
    fs.writeFileSync(path.join(output,'pod-contact-sheet.jpg'),Buffer.from(jpeg,'base64'));
    for(const chunk of jpeg.match(/.{1,1800}/g))console.log('POD_CONTACT_SHEET '+chunk);
  }
  await page.screenshot({path:path.join(output,operation+'-pod-complete-'+size.width+'.png')});
  console.log('Reserve landed and combat resumed');
  const restored = await page.evaluate(old=>{
    const u=units[0];
    const fresh=u.hp===u.max&&u.x===old.x&&u.orbitalCharge===64&&
      !Object.keys(u.ammoUpgrades).length&&arsenal(u).every((weapon,i)=>weapon[3]===u.ammo[i]);
    cancelAI();
    if(rotatingTurns){
      if(turn!==0||rotatingTurns.active!==0)throw Error('Reserve did not restore the player opportunity');
    }else{
      turn=0;
      sync();
    }
    openPause();
    saveManualCheckpoint();
    closePause(false);
    const read=readCheckpoint();
    const saved=read.state?.[mode].lostChassis.includes(old.t)&&read.state.reserveWrecks.length===1;
    const loaded=applyCheckpoint(read)&&reserveRun().lostChassis.includes(old.t)&&u.t===units[0].t;
    return {fresh,saved,loaded};
  },first);
  assert.deepEqual(restored,{fresh:true,saved:true,loaded:true});
  if(size.width!==1280){
    if(operation==='campaign')await exerciseTerminalCampaignDefeat(page,size);
    return;
  }
  await page.waitForFunction(()=>!battleAssetsPending);
  await page.evaluate(()=>{
    window.reservePad.connected=false;
    window.completeReserveLoss=()=>{
      for(let tick=0;battleEnding&&tick<330;tick++)tickBattleEnding();
      if(battleEnding)throw Error('Reserve loss cinematic did not complete');
    };
    window.completeReserveDrop=()=>{
      const selected=reserveDeployment.selected;
      for(let tick=0;reserveDeployment&&tick<240;tick++){
        tickReserveDeployment();
        if([56,94,151,202].includes(reserveDeployment?.age))draw();
      }
      if(reserveDeployment||units[0].t!==selected)throw Error('Reserve drop did not complete with the selected chassis');
    };
    window.defeatReserve=()=>{
      if(rotatingTurns)window.openHostileReserveTurn();
      else{cancelAI();turn=0;}
      const before=JSON.parse(window.reserveSnapshot());
      window.losePlayer();
      if(reserveDeployment)window.completeReserveLoss();
      const after=JSON.parse(window.reserveSnapshot());
      return Object.keys(before).filter(key=>JSON.stringify(before[key])!==JSON.stringify(after[key]));
    };
  });
  if(operation==='arcade'){
    const previous=await page.evaluate(()=>{
      const loss=arcade.lostChassis[0], chassis=units[0].t, enemies=units.length-1;
      // The reserve has already landed. Resolve a normal win without waiting for extra volleys.
      for(const enemy of units.slice(1))enemy.hp=0;
      finish();
      window.completeReserveLoss();
      return {loss,chassis,enemies,wins:arcade.wins,credited:arcade.enemies,best:arcadeRecord(0)};
    });
    assert.deepEqual([previous.wins,previous.credited,previous.best],[1,previous.enemies,1]);
    await page.screenshot({path:path.join(output,'arcade-after-action-battle-'+size.width+'.png')});
    await page.locator('#resultAction').click();
    const next=await page.evaluate(({loss,chassis})=>
      round===2&&units[0].t===chassis&&arcade.lostChassis[0]===loss&&reserveWrecks.length===0,previous);
    assert.ok(next,'the next Arcade battle uses the surviving chassis and keeps the lost roster');
    await page.evaluate(()=>{
      round=4;
      arcade.wins=4;
      arcade.recent=campaignBiomes.slice(0,4);
      arcadeRecord(arcade.wins);
      advanceArcade();
      groundArrival=groundArrivalEnd;
      windWarning=0;
      $('windWarning').hidden=true;
    });
    assert.equal(await page.evaluate(()=>round===5&&isFortressBattle()),true);
    await page.waitForFunction(()=>!battleAssetsPending);
  }
  for(let count=4;count>=1;count--){
    const changed=await page.evaluate(()=>window.defeatReserve());
    assert.deepEqual(changed,[],'the death cinematic must leave battlefield state and scoring intact');
    if(operation==='arcade'&&count===4){
      assert.equal(await page.evaluate(()=>missionState?.type==='fortress'),true);
      await page.screenshot({path:path.join(output,'arcade-reserve-fortress.png')});
    }
    assert.equal(await page.locator('#reserveCards button:not(:disabled)').count(),count);
    await deployButton.click();
    await page.evaluate(()=>{window.completeReserveDrop();});
    assert.equal(await page.evaluate(()=>over),false);
  }
  if(operation==='arcade'){
    await page.evaluate(()=>{
      window.defeatReserve();
      window.completeReserveLoss();
    });
    assert.equal(await selection.isVisible(),false);
    assert.match(await page.locator('#resultDetail').innerText(),/No reserves remaining/);
    assert.equal(await page.evaluate(()=>new Set(reserveRun().lostChassis).size),6);
    assert.equal(await page.locator('#resultTitle').textContent(),'ARCADE GAME OVER');
    await page.screenshot({path:path.join(output,'arcade-after-action-final-'+size.width+'.png')});
    const final=await page.evaluate(()=>({wins:arcade.wins,fortresses:arcade.fortresses,best:arcadeRecord(0)}));
    assert.deepEqual(final,{wins:4,fortresses:0,best:4});
    await page.locator('#resultAction').click();
    assert.equal(await page.evaluate(()=>round===1&&remainingReserves().length===6&&arcade.wins===0&&arcadeRecord(0)===4),true);
    return;
  }
  await exerciseTerminalCampaignDefeat(page,size);
  await page.evaluate(()=>{
    $('chassis').value='5';startLegacyCampaignFixture();
    groundArrival=groundArrivalEnd;windWarning=0;
  });
  await page.waitForFunction(()=>!battleAssetsPending);
  const progression=await page.evaluate(()=>{
    const reset=remainingReserves().length===6;
    turn=0;window.losePlayer();
    window.completeReserveLoss();
    authorizeReserve();
    window.completeReserveDrop();
    const chassis=units[0].t,lost=campaign.lostChassis[0];
    advanceCampaign();
    const continuing=units[0].t===chassis&&round===2&&campaign.lostChassis[0]===lost&&reserveWrecks.length===0;
    leaveMatch();
    $('count').value='2';localConfig(true);
    $('localCh1').value='0';
    $('localAI1').checked=false;
    deploy(false,'local');
    windWarning=0;
    window.losePlayer();
    return {reset,continuing,local:over&&!reserveDeployment&&units[1].hp>0};
  });
  assert.deepEqual(progression,{reset:true,continuing:true,local:true});
}

async function exerciseCampaignExit(page){
  const view=page.locator('#strategy[data-view="galaxy"]');
  await view.waitFor();
  const button=view.locator('#strategyCards button').nth(1);
  await button.focus();
  const focused=await button.getAttribute('data-destination');
  const waitForSelectedSector=()=>page.waitForFunction(destination=>
    document.activeElement?.dataset.destination===destination,focused);
  await page.evaluate(()=>{
    window.quitPad={id:'Campaign navigation',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    navigator.getGamepads=()=>[quitPad];
  });
  const buttonState=(index,pressed)=>page.evaluate(({index,pressed})=>{
    quitPad.buttons[index]={pressed,value:pressed?1:0};
  },{index,pressed});
  const dialog=page.locator('#confirmDialog');
  const cancel=dialog.getByRole('button',{name:'Cancel'});
  const quit=dialog.getByRole('button',{name:'Save and Exit'});
  await page.waitForTimeout(150);
  await buttonState(1,true);
  await dialog.waitFor();
  await page.waitForTimeout(180);
  assert.ok(await dialog.isVisible(),'Held B cannot close the new dialog');
  await dialog.getByRole('heading',{name:'Are you sure you want to quit the campaign?'}).waitFor();
  assert.ok(await cancel.evaluate(button=>button===document.activeElement));
  await buttonState(1,false);
  await page.waitForTimeout(70);
  await buttonState(1,true);
  await dialog.waitFor({state:'hidden'});
  await buttonState(1,false);
  await waitForSelectedSector();
  await page.keyboard.press('Escape');
  await dialog.waitFor();
  await quit.focus();
  assert.ok(await page.evaluate(()=>!document.activeElement.dispatchEvent(new KeyboardEvent('keydown',
    {key:'Enter',repeat:true,bubbles:true,cancelable:true}))), 'Repeat Enter is cancelled');
  assert.ok(await dialog.isVisible(),'Repeated keyboard activation cannot confirm exit');
  await cancel.click();
  await waitForSelectedSector();
  await page.keyboard.press('Escape');
  await dialog.waitFor();
  await page.evaluate(async()=>{for(let frame=0;frame<4;frame++)await new Promise(requestAnimationFrame);});
  await buttonState(15,true);
  await page.waitForFunction(()=>document.activeElement===$('confirmAccept'));
  await buttonState(15,false);
  await page.evaluate(()=>{quitPad.axes[0]=-.8;});
  await page.waitForFunction(()=>document.activeElement?.value==='cancel');
  await page.evaluate(()=>{quitPad.axes[0]=0;});
  await page.waitForTimeout(90);
  await buttonState(0,true);
  await dialog.waitFor({state:'hidden'});
  await page.waitForTimeout(120);
  assert.ok(await view.isVisible(),'Held confirmation cannot activate a sector');
  await buttonState(0,false);
  await page.evaluate(()=>{quitPad.connected=false;});
  await button.click();
  await page.locator('#strategy[data-view="sector"] #strategyCards button').first().click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  assert.equal(await dialog.locator('#confirmMessage').textContent(),'Campaign progress will be saved before exiting.');
  await page.screenshot({path:path.join(output,'campaign-exit-confirmation-1280x800.png')});
  await cancel.click();
  await button.focus();
  await page.keyboard.press('Escape');
  await dialog.getByRole('button',{name:'Save and Exit'}).click();
  await page.locator('#commandHome').waitFor();
  const manual=await page.evaluate(()=>localStorage.getItem(campaignSaveKey));
  assert.ok(manual,'Strategic campaign saved only after explicit activation');
  assert.equal(JSON.parse(manual).campaign.strategyFocus['galaxy::'],focused);
  await page.locator('#resume').click();
  await view.waitFor();
  await waitForSelectedSector();
  await page.keyboard.press('Escape');
  await dialog.waitFor();
  assert.equal(await dialog.locator('#confirmMessage').isVisible(),false,'An already saved map needs no progress message');
  await cancel.click();
  await waitForSelectedSector();
  await page.keyboard.press('Escape');
  await quit.click();
  await page.locator('#commandHome').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem(campaignSaveKey)),manual,'Saving the same map is idempotent');
  await page.locator('#resume').click();
  await view.waitFor();
  await waitForSelectedSector();

}

async function exerciseControllerMapSaving(page){
  await page.waitForFunction(()=>campaignLibraryLoaded&&strategyView==='galaxy');
  const tested=await page.evaluate(async()=>{
    const originalGamepads=navigator.getGamepads;
    const originalCheckpoint=localStorage.getItem(campaignSaveKey);
    const pad={id:'Campaign checkpoint test pad',index:0,mapping:'standard',connected:true,
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const neutral=async()=>{
      pad.axes[0]=0;
      for(const button of pad.buttons){button.pressed=false;button.value=0;}
      for(let index=0;index<5;index++)await frame();
    };
    const waitFor=async(predicate,message)=>{
      const deadline=performance.now()+1800;
      while(!predicate()&&performance.now()<deadline)await frame();
      if(!predicate())throw Error(message);
    };
    const button=index=>Object.assign(pad.buttons[index],{pressed:true,value:1});
    const tap=async(index,predicate,message)=>{
      button(index);
      await waitFor(predicate,message);
      await neutral();
    };
    const tested=[];
    const destination=()=>document.activeElement?.dataset.destination;
    navigator.getGamepads=()=>[pad];
    try{
      await neutral();
      $('strategyCards').querySelector('[data-destination=breadbasket]').focus();
      const selected=destination();
      for(const source of ['dpad','stick']){
        const before=localStorage.getItem(campaignSaveKey);
        await tap(1,()=>$('confirmDialog').open,'B did not show exit confirmation before '+source+' navigation');
        if(document.activeElement.value!=='cancel')throw Error('Cancel is not the default');
        if(source==='stick')pad.axes[0]=.84;
        else button(15);
        await waitFor(()=>document.activeElement.id==='confirmAccept',source+' did not reach Save and Exit');
        await neutral();
        if(localStorage.getItem(campaignSaveKey)!==before)throw Error('Selecting an option saved');
        await tap(0,()=>$('strategy').hidden&&!$('confirmDialog').open,'A did not save and exit');
        const saved=readCheckpoint().state;
        if(!saved?.strategic||saved.view!=='galaxy')throw Error('Invalid checkpoint from Save and Exit');
        $('resume').click();
        await waitFor(()=>!$('strategy').hidden&&destination()===selected,'Reload lost map focus');
        await neutral();
        tested.push(source);
      }
      for(const view of ['sector','system','missions','briefing']){
        await tap(0,()=>strategyView===view,'A did not open '+view);
        if($('strategy').querySelector('#strategySave'))throw Error('Obsolete save focus target in '+view);
      }
      for(const view of ['missions','system','sector','galaxy']){
        await tap(1,()=>strategyView===view,'B did not return to '+view);
        if($('confirmDialog').open)throw Error('Exit confirmation opened below Galactic Operations');
      }
      return tested;
    }finally{
      navigator.getGamepads=originalGamepads;
      if(originalCheckpoint===null)localStorage.removeItem(campaignSaveKey);
      else localStorage.setItem(campaignSaveKey,originalCheckpoint);
      refreshLoadButtons();
    }
  });
  assert.deepEqual(tested,['dpad','stick']);
  console.log('Controller Save and Exit, focus restoration and B routing verified from every strategic level.');
}

async function deployFromGalacticOperations(page) {
  await page.locator('#strategy:not([hidden]),#confirmDialog[open]').first().waitFor();
  if(await page.locator('#confirmDialog').isVisible())await page.locator('#confirmAccept').click();
  await page.waitForFunction(()=>!$('strategy').hidden);
  if(await page.evaluate(()=>strategyView==='tutorial'))await page.locator('#strategyAux').click();
  for(const view of ['galaxy','sector','system','missions','briefing']){
    await page.locator('#strategy[data-view="'+view+'"]').waitFor();
    await page.locator(view==='briefing'?'#strategyAction':'#strategyCards button').first().click();
  }
}

async function exerciseCombinedCampaign(page) {
  await page.evaluate(()=>{leaveMatch();setMenuCombatProfile(false);});
  await page.locator('#newSetup').click();
  await chooseNewCampaign(page);
  await deployFromGalacticOperations(page);
  await page.waitForFunction(()=>inMatch&&mode==='campaign'&&groundDeploymentPending()&&!!windWarning);
  assert.equal(await page.evaluate(()=>battleProfile),'standard');
  const opening=await page.evaluate(()=>units.slice(1).map(unit=>unit.vehicleId??'mech'));
  assert.equal(opening[0],'mech');
  assert.ok([2,3].includes(opening.length)&&opening.slice(1).every(id=>['scouter','rampart','barrage'].includes(id)));
  const arrivalStart=await page.evaluate(()=>groundArrival);
  await page.waitForFunction(start=>groundArrival>start&&groundDeploymentPending()&&!!windWarning,arrivalStart);
  await page.waitForFunction(()=>!groundDeploymentPending()&&!windWarning);

  const deployment=await page.evaluate(()=>{
    delete campaign.sector;
    campaign.length=8;
    $('mode').value='campaign';
    const saved=saveCheckpoint();
    const legacy=readCheckpoint();
    legacy.state.units=legacy.state.units.filter(unit=>!unit.vehicleId);
    for(const unit of legacy.state.units)delete unit.factionId;
    const legacyLoaded=applyCheckpoint(legacy)&&units.length===2&&mode==='campaign';

    const next=chapter=>{
      round=chapter-1;
      campaign.route[chapter-1]='Highlands';
      const random=Math.random;
      Math.random=()=>.999;
      try{advanceCampaign();}finally{Math.random=random;}
      const ground=units.filter(unit=>unit.vehicleId).map(unit=>unit.vehicleId);
      const mechCount=units.filter((unit,index)=>index>0&&unit.ai&&!unit.vehicleId&&!missionState).length;
      const fortress=Boolean(missionState), pending=groundDeploymentPending(), scan=!!windWarning;
      const predictedMechCount=fortress?0:Math.min(5,2+Math.floor(chapter/2)+(campaign.choices[chapter-1]==='strike'?1:0))-1;
      return {ground,mechCount,predictedMechCount,fortress,pending,scan};
    };
    const dispatch=(accept,selection=.99)=>{
      terrain.fill(408);terrainRevision++;
      turn=1;combatRound=Math.max(2,aircraftSupport.checkedRound+1);windWarning=0;groundArrival=groundArrivalEnd;
      const rolls=[accept ? .30 : .35,selection];
      const sent=beginAircraftTurn(()=>rolls.shift()??.99);
      return sent?aircraftSupport.active.aircraftId:null;
    };
    const early=next(3), noTalon=dispatch(false), talon=dispatch(true);
    const middle=next(5), viper=dispatch(true,.1);
    const artillery=next(6), wraith=dispatch(true,.95);
    campaign.route[5]='Lunar frontier';round=5;advanceCampaign();
    const airless=[biome,dispatch(true)];
    const late=next(8), harbinger=dispatch(true);
    const fortress=next(7);
    return {saved,legacyLoaded,early,noTalon,talon,middle,viper,artillery,wraith,airless,late,harbinger,fortress};
  });
  assert.ok(deployment.saved&&deployment.legacyLoaded);
  assert.deepEqual([deployment.noTalon,deployment.talon,deployment.viper,deployment.wraith,deployment.harbinger],
    [null,'talon','viper','wraith','harbinger']);
  assert.deepEqual(deployment.airless,['Lunar frontier',null]);
  const earlyVehicles=['barrage','rampart','scouter'];
  const fullVehicles=['thunderbolt',...earlyVehicles];
  for(const [stage,ground] of Object.entries({early:earlyVehicles,middle:earlyVehicles,
    artillery:fullVehicles.slice(0,3),late:fullVehicles})){
    const entry=deployment[stage];
    assert.deepEqual(entry.ground,ground);
    assert.equal(entry.mechCount,entry.predictedMechCount);
    assert.ok(entry.pending&&entry.scan);
  }
  assert.ok(deployment.fortress.fortress);
  assert.deepEqual(deployment.fortress.ground,[]);
  assert.equal(deployment.fortress.pending,false);
  // Exercise older saved fortresses that already had escorts.
  await page.evaluate(ids=>{
    for(const id of ids)units.push(configureGroundOpponent({ai:true,angle:135,power:65,credits:100},id));
    placeFortressEscorts(units[0],units.slice(2),missionDefinition().layout.platformStart);
  },fullVehicles);
  await page.waitForFunction(()=>!windWarning&&!groundDeploymentPending());
  for(const size of [{width:1280,height:800},{width:1112,height:834}]){
    await page.setViewportSize(size);
    assert.ok(await page.evaluate(()=>{
      const roster=[units[0],...units.slice(2)].sort((a,b)=>a.x-b.x);
      const footing=unit=>deploymentFooting(unit,unit===units[0]?fortressMechScale:1);
      const box=$('c').getBoundingClientRect();
      return roster.length===5&&box.left>=-1&&box.right<=innerWidth+1&&
        roster.every((unit,index)=>unit.x-footing(unit)>=0&&
          unit.x+footing(unit)<missionDefinition().layout.platformStart&&
          (!index||unit.x-roster[index-1].x>=footing(unit)+footing(roster[index-1])));
    }));
    await page.screenshot({path:path.join(output,'fortress-maximum-escorts-'+size.width+'x'+size.height+'.png')});
  }
  await page.setViewportSize({width:1280,height:800});

  const holdout=await page.evaluate(()=>{
    missionState.health.command=0;
    finish();
    const active=!over&&units[1].hp===0&&units[2].hp>0;
    const saved=saveCheckpoint(), loaded=restore();
    return {active,saved,loaded,chapter:round,escorts:units.slice(2).map(unit=>unit.vehicleId),pilotTurn:turn};
  });
  assert.deepEqual(holdout,{active:true,saved:true,loaded:true,chapter:7,escorts:fullVehicles,pilotTurn:2});
  const victory=await page.evaluate(()=>{
    cancelAI();turn=0;
    for(const escort of units.slice(2))applyMechHitPoints(escort,escort.hp);
    finish();
    const wrecks=scavengerQueue[0]?.route.map(stop=>stop.wreck).sort();
    return {won:over,recovering:battleEnding?.recovering,wrecks,fortress:missionOutcome()};
  });
  assert.deepEqual(victory,{won:true,recovering:true,wrecks:[2,3,4,5],fortress:'victory'});
  assert.equal(await page.locator('#result').isVisible(),false);
  await page.locator('#result').waitFor({timeout:60000});
  const eligible=page.locator('#ammoUpgradeCards button:not(:disabled)').first();
  if(await eligible.isVisible())await eligible.click();
  await page.locator('#resultAction').click();
  await page.waitForFunction(()=>mode==='campaign'&&round===8&&!missionState&&units.filter(unit=>unit.vehicleId).length>=2);
}

async function exerciseJackal(page) {
  await page.locator('#newSetup').click();
  const option=page.locator('[data-command-mode="jackal-test"]');
  assert.equal(await option.isVisible(),false);
  await page.evaluate(()=>{setMenuCombatProfile(true);showCommandScreen('commandMode');});
  await option.click();
  await page.evaluate(()=>{$('chassis').value='3';refreshHangar();});
  await page.locator('#new').click();
  await page.waitForFunction(()=>mode==='jackal-test'&&!windWarning&&turn===0);
  assert.deepEqual(await page.evaluate(()=>[
    isJackal(units[0]),units[0].t,units[1].enemyUnitId,units[0].max===units[1].max,
    Object.keys(jackalLayers).every(key=>jackalImages.get(key).naturalWidth)
  ]),[false,3,'jackal',true,true]);

  const cluster=await page.evaluate(()=>{
    const pilot=units[0],target=units[1],initial=target.hp;
    const [name,damage,, ,type]=gun(pilot,2);
    for(let hit=0;hit<3;hit++)impact({x:target.x,y:jackalBase(target)-70,slot:2,w:type},target);
    const observed={name,armour:initial-target.hp,expected:3*damage,visible:damageLabels.length,
      pending:damageLabelTracks.get(target)?.pending.length};
    target.hp=initial;
    delete target.failedSystems;delete target.systemBands;delete target.jackalArms;
    defeatedThisAttack.clear();systemsFailures.clear();resetJackalVisuals();resetDamageLabels();
    return observed;
  });
  assert.deepEqual(cluster,{name:'Cluster Barrage',armour:90,expected:90,visible:1,pending:2});
  for(const [index,view] of [{width:1280,height:800},{width:1112,height:834}].entries()){
    await page.setViewportSize(view);
    await page.evaluate(index=>{
      terrain.fill(410);terrainRevision++;
      units[0].hp=units[0].max;units[0].x=65;
      units[1].x=730;units[1].ammo.fill(0,1);
      combatRound=index?3:1;
      const rolls=[.2,.9];
      window.originalJackalTurn??=beginJackalTurn;
      beginJackalTurn=unit=>window.originalJackalTurn(unit,()=>rolls.shift()??.9);
      setAimAngle(units[0],8);units[0].power=5;sync(0);
    },index);
    try{
      await page.locator('#fire').click();
      await page.waitForFunction(phase=>jackalMotion?.phase===phase,index?'jump':'walk');
      if(index)await page.waitForFunction(()=>units[1].jackalAltitude>50);
      await page.screenshot({path:path.join(output,'jackal-movement-'+view.width+'.png')});
      await page.waitForFunction(()=>turn===0&&!busy);
      await page.waitForFunction(()=>mechWeaponVisualAngle(units[0])===8);
      assert.equal(await page.evaluate(()=>units[0].angle),8);
      await page.evaluate(()=>adjustAim('angle',18));
      await page.waitForFunction(()=>mechWeaponVisualAngle(units[0])===18);
    }finally{await page.evaluate(()=>{beginJackalTurn=window.originalJackalTurn;});}
  }
  const airborne=await page.evaluate(()=>{
    const unit=units[1],old=unit.jackalAltitude;
    return old>50&&old<=jackalHoverHeight&&Math.abs(unit.x-730)>=220&&Math.abs(unit.x-730)<=550&&
      saveCheckpoint()&&restore()&&units[1].jackalAltitude===old&&
      collisionBodies().some(body=>body.unit===units[1]&&body.y===ground(units[1].x)-old);
  });
  assert.ok(airborne);
  await page.evaluate(()=>{
    const unit=units[1];
    unit.hp=3;
    applyComponentDamage(unit,unit.max,unit.x+30,jackalBase(unit)-74,true);
  });
  await page.screenshot({path:path.join(output,'jackal-damage.png')});
  const falling=await page.evaluate(()=>{
    const unit=units[1],x=unit.x,y=jackalBase(unit)-64, before=unit.jackalAltitude;
    impact({x,y,slot:0,w:0},unit);finish();
    return {intactFall:before>50&&unit.jackalCrash?.altitude===before,dead:unit.hp===0,ready:scavengerQueue.length,
      pending:over&&battlePresentationActive()};
  });
  assert.deepEqual(falling,{intactFall:true,dead:true,ready:0,pending:true});
  await page.waitForFunction(()=>!units[1].jackalCrash&&scavengerQueue.some(entry=>entry.route.some(stop=>stop.wreck===1)));
  await page.screenshot({path:path.join(output,'jackal-wreck.png')});
  await page.locator('#result').waitFor({timeout:60000});
  await page.locator('#resultMenu').click();
  await page.locator('#commandHome').waitFor();

  const rosters=await page.evaluate(()=>{
    const original=Math.random;
    $('chassis').value='3';
    setMenuCombatProfile(false);
    try{
      Math.random=()=>.55;
      $('mode').value='campaign';startLegacyCampaignFixture();
      const campaignRoster=units.slice(1).filter(unit=>!unit.vehicleId).map(unit=>unit.enemyUnitId);
      Math.random=()=>.6;
      $('mode').value='arcade';startArcade();
      return {campaignRoster,arcadeRoster:units.slice(1).filter(unit=>!unit.vehicleId).map(unit=>unit.enemyUnitId),
        longbow:units[0].t===3&&!isJackal(units[0]),profile:battleProfile};
    }finally{Math.random=original;}
  });
  assert.deepEqual(rosters,{campaignRoster:['jackal'],arcadeRoster:['jackal'],longbow:true,profile:'standard'});
  await page.evaluate(()=>leaveMatch());
  await page.setViewportSize({width:1280,height:800});
}

async function exerciseStalkerManeuvers(page,modeName) {
  for(const [index,{maneuver,roll,shift,altitude}] of [
    {maneuver:'vertical-hover',roll:.2,shift:0,altitude:155},
    {maneuver:'lateral-land',roll:.6,shift:418,altitude:0},
    {maneuver:'lateral-hover',roll:.9,shift:517,altitude:155}
  ].entries()){
    const width=index===1?1112:1280,height=index===1?834:800;
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>turn===0&&!busy&&!windWarning&&!groundDeploymentPending());
    await page.evaluate(roll=>{
      terrain.fill(410);terrainRevision++;
      combatRound=2;
      const enemy=units.find(isStalker);
      enemy.x=730;enemy.ammo.fill(0,1);
      delete enemy.stalkerAltitude;delete enemy.stalkerNextJump;
      units.filter(unit=>unit.ai&&unit!==enemy).forEach((unit,i)=>{unit.x=923+i*96;unit.ammo.fill(0,1);});
      units[0].hp=units[0].max;units[0].x=65;
      setAimAngle(units[0],8);units[0].power=5;sync(0);
      window.originalStalkerTurn??=beginStalkerTurn;
      beginStalkerTurn=unit=>window.originalStalkerTurn(unit,()=>roll);
    },roll);
    try{
      await page.locator('#fire').click();
      await page.waitForFunction(maneuver=>stalkerMotion?.jump?.maneuver===maneuver,maneuver);
      const expectedAltitude=altitude?await page.evaluate(()=>ground(stalkerMotion.to)-stalkerMotion.jump.peak):0;
      assert.ok(!altitude||expectedAltitude>=85&&expectedAltitude<=altitude);
      await page.waitForFunction(()=>units.find(isStalker).stalkerAltitude>=85);
      if(modeName==='stalker-test')await page.screenshot({path:path.join(output,'stalker-'+maneuver+'-'+width+'.png')});
      if(process.env.IRON_ORBIT_MOBILITY_ONLY==='1'&&process.env.CI==='true'){
        const preview=await page.evaluate(()=>{
          const unit=units.find(isStalker),tile=document.createElement('canvas');
          tile.width=240;tile.height=200;
          const sx=C.width/W,sy=C.height/H, x=Math.max(0,Math.min(W-280,unit.x-140)),
            y=Math.max(0,stalkerBase(unit)-125);
          tile.getContext('2d').drawImage(C,x*sx,y*sy,280*sx,233*sy,0,0,240,200);
          return tile.toDataURL('image/jpeg',.65).split(',')[1];
        });
        for(let offset=0;offset<preview.length;offset+=4000)
          console.log('MOBILITY '+maneuver+' '+preview.slice(offset,offset+4000));
      }
      await page.waitForFunction(()=>turn===0&&!busy,{},{timeout:45000});
      const pose=await page.evaluate(()=>{
        const unit=units.find(isStalker),body=collisionBodies().find(body=>body.unit===unit);
        const muzzle=stalkerMuzzle(unit,unit.angle,aimFacing(unit,unit.angle));
        return [Math.abs(unit.x-730),unit.stalkerAltitude||0,body.x===unit.x&&
          body.y===stalkerBase(unit)&&muzzle.y<body.y,unit.stalkerNextJump];
      });
      assert.equal(pose[0],shift);
      assert.ok(Math.abs(pose[1]-expectedAltitude)<1e-6);
      assert.deepEqual(pose.slice(2),[true,5]);
      await page.waitForTimeout(100);
      assert.equal(await page.evaluate(()=>Math.abs(units.find(isStalker).x-730)),shift);
    }finally{await page.evaluate(()=>{beginStalkerTurn=window.originalStalkerTurn;});}
  }
}

async function exerciseStalker(page) {
  await page.locator('#newSetup').click();
  const option=page.locator('[data-command-mode="stalker-test"]');
  assert.equal(await option.isVisible(),false);
  await page.evaluate(()=>{setMenuCombatProfile(true);showCommandScreen('commandMode');});
  await option.click();
  await page.evaluate(()=>{$('chassis').value='4';refreshHangar();});
  await page.locator('#new').click();
  await page.waitForFunction(()=>mode==='stalker-test'&&!windWarning&&turn===0);
  assert.deepEqual(await page.evaluate(()=>[
    isStalker(units[0]),units[0].t,units[1].enemyUnitId,
    units[0].max===units[1].max,stalkerLayers.every(key=>stalkerImages.get(key).naturalWidth)
  ]),[false,4,'stalker',true,true]);

  await exerciseStalkerManeuvers(page,'stalker-test');
  const airborne=await page.evaluate(()=>{
    const enemy=units[1], old=enemy.stalkerAltitude;
    return old===stalkerHoverHeight&&saveCheckpoint()&&restore()&&units[1].stalkerAltitude===old&&
      collisionBodies().some(body=>body.unit===units[1]&&body.y===ground(units[1].x)-old);
  });
  assert.equal(airborne,true);
  await page.screenshot({path:path.join(output,'stalker-hover.png')});

  const struck=await page.evaluate(()=>{
    const unit=units[1];
    // Set up a critical-stage impact and resolve it through the real attack lifecycle.
    unit.hp=3;
    applyComponentDamage(unit,unit.max,unit.x+30,stalkerBase(unit)-65,true);
    const x=unit.x,y=stalkerBase(unit)-64;
    impact({x,y,slot:0,w:0},unit);
    const falling=stalkerVisual(unit).death;
    finish();
    return {falling:falling?.altitude,defeated:unit.hp===0,
      recovery:scavengerQueue.some(item=>item.route.some(stop=>stop.wreck===1)),
      resultPending:over&&battlePresentationActive()};
  });
  assert.deepEqual(struck,{falling:93,defeated:true,recovery:true,resultPending:true});
  await page.locator('#result').waitFor({timeout:60000});
  await page.screenshot({path:path.join(output,'stalker-wreck.png')});
  await page.locator('#resultMenu').click();
  await page.locator('#commandHome').waitFor();

  const production=await page.evaluate(()=>{
    const random=Math.random;
    $('chassis').value='4';
    setMenuCombatProfile(false);
    try{
      Math.random=()=>.75;
      $('mode').value='campaign';startLegacyCampaignFixture();
      const campaignPhantom=units[0].t===4&&!isStalker(units[0]);
      const campaignEnemies=units.slice(1).filter(unit=>!unit.vehicleId).map(unit=>unit.enemyUnitId);
      Math.random=()=>.999;
      $('mode').value='arcade';startArcade();
      return {campaignPhantom,campaignEnemies,
        arcadeEnemies:units.slice(1).filter(unit=>!unit.vehicleId).map(unit=>unit.enemyUnitId),
        profile:battleProfile};
    }finally{Math.random=random;}
  });
  assert.deepEqual(production,{campaignPhantom:true,campaignEnemies:['stalker'],arcadeEnemies:['stalker'],profile:'standard'});
  await exerciseStalkerManeuvers(page,'arcade');
  await page.evaluate(()=>{leaveMatch();setMenuCombatProfile(true);});
  await page.setViewportSize({width:1280,height:800});
}

async function exerciseControlHub(page,size) {
  const modeToTest=size.width===1280?'campaign':'arcade';
  await page.evaluate(operation=>{
    if(inMatch)leaveMatch();
    setMenuCombatProfile(false);
    $('mode').value=operation;
    $('chassis').value='0';
    if(operation==='campaign')startLegacyCampaignFixture();else startArcade();
    cancelAI();resetAtmosphere();groundArrival=groundArrivalEnd;
    terrain.fill(408);terrainRevision++;
    setAimAngle(units[0],41);units[0].power=56;
    units[0].orbitalCharge=100;
    sync();
  },modeToTest);
  const selection=page.locator('[data-weapon-slot="1"]');
  const assertRail=async ()=>{
    assert.deepEqual(await page.evaluate(()=>[$('weapon').value,combatWeaponCard(0)?.getAttribute('aria-pressed'),
      document.activeElement.id,units[0].angle,units[0].power,shots.length]),['0','true','c',41,56,0]);
  };
  assert.ok((await page.evaluate(()=>units.slice(1).every(unit=>unit.angle===(unit.facing===1?0:180)))));
  if(size.width===1280)await selection.click();else await selection.tap();
  await page.locator('#equipmentCard').click();
  await page.keyboard.press('Escape');
  await assertRail();

  await selection.tap();
  await page.locator('#equipmentCard').tap();
  await page.locator('.equipment-item').first().tap();
  await assertRail();
  await selection.click();
  await page.locator('#orbitalControl').click();
  await page.keyboard.press('Escape');
  await assertRail();

  await selection.click();
  const after=await page.evaluate(()=>{
    emergencyResupply={...makeEmergencyResupply(),state:'refit-in-progress',authorized:true,remainingRounds:1};
    return deliverEmergencyResupply();
  });
  assert.equal(after,true);
  await assertRail();

  await selection.click();
  await page.evaluate(()=>{
    window.hubPad=Array.from({length:17},()=>({pressed:false,value:0}));
    navigator.getGamepads=()=>[{id:'Steam Deck fixture',index:0,mapping:'standard',connected:true,
      axes:[0,0,0,0],buttons:hubPad}];
    window.hubShots=0;
    const launch=fire;
    fire=(...args)=>{if(!units[turn].ai)hubShots++;return launch(...args);};
  });
  const button=(index,pressed)=>page.evaluate(([index,pressed])=>{
    hubPad[index]={pressed,value:Number(pressed)};
  },[index,pressed]);
  await page.waitForFunction(()=>controllerOrdnanceMode);
  for(let steps=0;steps<6&&!await page.evaluate(()=>vanguardJumpSelected);steps++){
    await button(5,true);await page.waitForTimeout(45);
    await button(5,false);await page.waitForTimeout(45);
  }
  assert.equal(await page.evaluate(()=>vanguardJumpSelected),true);
  await button(0,true);
  await page.waitForFunction(()=>Boolean(jumpTargeting));
  assert.equal(await page.evaluate(()=>vanguardAltitude(units[0])),0);
  await button(0,false);
  await page.waitForTimeout(75);
  await button(0,true);
  await page.waitForFunction(()=>vanguardAltitude(units[0])>0&&!busy);
  await assertRail();
  assert.equal(await page.evaluate(()=>hubShots),0,'held Jump press cannot fire');
  await page.screenshot({path:path.join(output,'rail-mortar-hover-'+modeToTest+'.png')});
  await button(0,false);await page.waitForTimeout(75);
  await button(0,true);
  await page.waitForFunction(()=>hubShots===1&&shots.length>0);
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(()=>hubShots),1,'fresh A fires exactly one attack');
  await button(0,false);

  await page.evaluate(()=>{
    delete navigator.getGamepads;
    leaveMatch();setMenuCombatProfile(true);
  });
  const mounts=[];
  const vehicleIds=await page.evaluate(()=>groundVehicleIds);
  for(const [i,id] of vehicleIds.entries()){
    await page.evaluate(id=>{
      $('groundVehicleSelect').value=id;
      deploy(false,'ground-test');cancelAI();
    },id);
    await page.waitForFunction(()=>typeof battleAssetsPending==='undefined'||!battleAssetsPending);
    mounts.push(await page.evaluate(({i,id})=>{
      cancelAI();resetAtmosphere();groundArrival=groundArrivalEnd;
      terrain.fill(408);terrainRevision++;
      const pilot=units[0],enemy=units[1];
      const direction=i%2?1:-1;
      pilot.x=direction===1?825:240;enemy.x=direction===1?240:825;
      delete enemy.facing;
      initializeEnemyWeaponOrientation(enemy,pilot);
      const initial=enemy.angle, visual=groundVehicleGunAngle(enemy,false);
      turn=1;
      takeAITurn(enemy,true,true);
      const from=enemyAim?.from, target=enemy.angle;
      for(let tick=0;enemyAim&&tick<100;tick++)tickEnemyAim();
      const shot=shots[0],muzzle=groundVehicleMuzzle(enemy,enemy.angle,enemy.facing,0);
      return {id,initial,visual,from,expected:direction===1?0:180,target,
        aligned:Math.abs(shot?.x-muzzle.x)<1e-8&&Math.abs(shot?.y-muzzle.y)<1e-8};
    },{i,id}));
  }
  for(const check of mounts){
    assert.deepEqual([check.initial,check.visual,check.from],[check.expected,check.expected,check.expected],check.id);
    assert.notEqual(check.target,check.initial,check.id+' elevates for the shot');
    assert.ok(check.aligned,check.id+' launches from the visible muzzle');
  }
  console.log('Control Hub restoration and mirrored DEV ground vehicle launch origins passed at '+size.width+'×'+size.height);
}

async function exerciseValleyAndFooting(page,size){
  const tag=size.width+'x'+size.height;
  await page.evaluate(()=>{
    leaveMatch();
    $('mode').value='campaign';
    startLegacyCampaignFixture();
    campaign.route[0]=agriculturalValley;
    $('map').value=agriculturalValley;
    deploy(false,'campaign');
    cancelAI();resetAtmosphere();groundArrival=groundArrivalEnd;
    sync();
  });
  await page.waitForFunction(()=>biome===agriculturalValley&&
    environmentArt[biome]?.ready&&environmentArt[biome]?.background?.image?.naturalWidth&&
    environmentArt[biome].materials.grass.image.naturalWidth&&cachedTerrain?.biome===biome);
  const scene=await page.evaluate(()=>{
    const definition=environmentDefinitions[biome];
    const palette=environmentArt[biome].materials;
    return {background:environmentArt[biome]?.background?.image.naturalWidth,soil:palette.surface.image.naturalWidth,
      geology:palette.geology.image.naturalWidth,grass:palette.grass.image.naturalWidth,
      gravity:definition.gravity,controls:$('fire').getBoundingClientRect().bottom<=innerHeight};
  });
  assert.deepEqual(scene,{background:1819,soil:768,geology:1440,grass:1440,gravity:1,controls:true});
  await page.screenshot({path:path.join(output,'agricultural-valley-'+tag+'.png')});
  const craters=await page.evaluate(()=>{
    terrain.fill(394);terrainRevision++;
    const grassLayer=document.createElement('canvas');
    grassLayer.width=W;grassLayer.height=H;
    const grassContext=grassLayer.getContext('2d',{willReadFrequently:true});
    const pixels=(x,r,layer=cachedTerrain.canvas.getContext('2d'))=>{
      let painted=0;
      for(let col=x-r;col<=x+r;col++){
        const pixel=layer.getImageData(col,Math.round(ground(col))-4,1,3).data;
        for(let i=3;i<pixel.length;i+=4)if(pixel[i]>5)painted++;
      }
      return painted;
    };
    drawGround();
    const grass=pixels(510,12);
    if(!excavateTerrain(510,394,38,0,1,'mortar','Rail Mortar'))throw Error('Mortar failed to cut the terrain');
    placeGroundHazard('Inferno Shell',690,ground(690));
    drawGround();
    // Crater edges can also paint above the terrain baseline. Measure the
    // actual grass pass separately so crater artwork cannot count as grass.
    const target=g;
    try{
      g=grassContext;
      drawTerrainGrass(environmentArt[biome].materials.grass.image,environmentDefinitions[biome].grassHeight);
    }finally{g=target;}
    const bare=pixels(510,12,grassContext),scorched=pixels(690,12,grassContext),elsewhere=pixels(620,12,grassContext);
    const saved=saveCheckpoint()&&readCheckpoint().state;
    const ranges=terrainVegetationLoss(terrain);
    if(!saved||!restore())throw Error('Valley checkpoint failed to load');
    return {grass,bare,scorched,elsewhere,
      restored:biome===agriculturalValley&&JSON.stringify(ranges)===JSON.stringify(terrainVegetationLoss(terrain))};
  });
  assert.ok(craters.grass>5&&craters.bare===0&&craters.scorched===0&&craters.elsewhere>5&&craters.restored,JSON.stringify(craters));
  await page.screenshot({path:path.join(output,'agricultural-valley-scar-'+tag+'.png')});
  for(const id of ['spectre','scorpion','stalker']){
    await page.evaluate(id=>{
      leaveMatch();setMenuCombatProfile(true);
      $('map').value=agriculturalValley;
      deploy(false,id+'-test');cancelAI();resetAtmosphere();
      const unit=units[1];
      unit.x=530;units[0].x=200;
      unit.angle=180;
      for(let x=0;x<W;x++)terrain[x]=clamp(433-Math.max(0,95-Math.abs(x-530))*.43,340,450);
      terrainRevision++;
      turn=1;
      const walking=id==='stalker'?beginStalkerTurn(unit):beginQuadTurn(unit);
      if(!walking)throw Error(id+' did not start walking on its supported slope');
    },id);
    await page.waitForFunction(id=>id==='stalker'?stalkerMotion?.ticks>=5:enforcerMotion?.age>=5,id);
    await page.screenshot({path:path.join(output,id+'-terrain-support-'+tag+'.png')});
    const posture=await page.evaluate(id=>{
      const unit=units[1],facing=aimFacing(unit,unit.angle);
      const base=mechBaseY(unit),body=collisionBodies().find(body=>body.unit===unit);
      if(id==='stalker')return {aligned:Math.abs(base-body.y)<.01,miss:0};
      const mount=quadModels[id].scale,drawPart=quadPart;
      const vertices=[];
      quadPart=(model,key,stage,sx,sy,w,h,angle=0,px=.5,py=.5,flip=1)=>{
        if(model===id&&key===(id==='spectre'?'lower':'foot')){
          const points=spriteSupportOutline(quadImages.get(id),quadRig[id][key].slice(0,4));
          const c=Math.cos(angle),s=Math.sin(angle);
          vertices.push(Math.min(...points.map(([u,v])=>{
            const dx=(u-px)*w*flip,dy=(v-py)*h;
            return ground(unit.x+facing*mount*(sx+dx*c-dy*s))-(base+mount*(sy+dx*s+dy*c));
          })));
        }
        return drawPart(model,key,stage,sx,sy,w,h,angle,px,py,flip);
      };
      try{drawQuadMech(unit);}finally{quadPart=drawPart;}
      return {aligned:Math.abs(base-body.y)<.01,miss:Math.min(...vertices)};
    },id);
    assert.ok(posture.aligned&&posture.miss>=-.6&&posture.miss<=3.5,id+' '+JSON.stringify(posture));
  }
  const stable=await page.evaluate(()=>{
    leaveMatch();setMenuCombatProfile(true);$('map').value='Desert';deploy(false,'fortress-test');
    cancelAI();resetAtmosphere();
    const map=()=>Object.fromEntries(tacticalLabelBounds.filter(b=>b.owner&&!b.owner.aircraftId).map(b=>
      [b.owner.id??'pilot',{x:b.x,y:b.y,width:b.width,height:b.height,opacity:b.opacity}]));
    draw();
    const before=map(), target=before.command;
    const craft=spawnCombatAircraft('talon',battleProfile,W);
    Object.assign(craft,{x:target.x+target.width/2,y:target.y+target.height/2,legs:1});
    aircraftSupport.active=craft;
    mechVisualTick+=12;
    draw();
    const after=map();
    return {maxShift:Math.max(...Object.keys(before).map(id=>Math.hypot(before[id].x-after[id].x,before[id].y-after[id].y))),
      dim:after.command.opacity};
  });
  assert.ok(stable.maxShift<1&&stable.dim<.25,JSON.stringify(stable));
  await page.screenshot({path:path.join(output,'fortress-aircraft-windows-'+tag+'.png')});
  console.log('Campaign valley pixels, craters, checkpoint, live foot poses and fortress windows passed at '+tag);
}

async function exerciseTrackAndWindows(page) {
  for(const operation of ['campaign','arcade']){
    await page.evaluate(({operation})=>{
      if(inMatch)leaveMatch();
      setMenuCombatProfile(false);
      $('mode').value=operation;
      if(operation==='campaign'){
        startLegacyCampaignFixture();round=8;campaign.length=12;campaign.route[7]='Highlands';
        $('map').value='Highlands';
      }else{
        startArcade();round=8;arcade.recent=['Desert','Urban'];
      }
      const random=Math.random;Math.random=()=>.01;
      try{deploy(true,operation);}finally{Math.random=random;}
      cancelAI();windWarning=0;groundArrival=10000;over=false;busy=false;turn=0;
      biome='Highlands';terrain.fill(408);terrainRevision++;
      units.forEach((unit,index)=>unit.x=index===0?110:320+(index-1)*98);
    },{operation});
    for(const id of ['talon','wraith','harbinger','viper']){
      const start=await page.evaluate(id=>{
        resetAircraftSupport();combatRound=3;
        const unit=spawnCombatAircraft(id,battleProfile,W,'crimson-dominion',-1);
        aircraftSupport.active=unit;
        // Leave normal window painting active. The fixture starts at the initial entry stop.
        Object.assign(unit,{x:988,y:id==='viper'?190:145,legs:1,facing:-1,travelDirection:-1});
        windRounds=windDuration-1;completeWindRound();
        if(!windHighlight||!beginAircraftTurn(()=>.5,true))throw Error('No aircraft flight during wind change: '+id);
        return unit.x;
      },id);
      await page.waitForFunction(start=>Math.abs(aircraftSupport.active.x-start)>=4&&windHighlight>0&&
        tacticalLabelBounds.some(box=>box.owner===aircraftSupport.active),start);
      if(id==='talon'){
        await page.screenshot({path:path.join(output,'aircraft-wind-'+operation+'.png')});
        const held=await page.evaluate(()=>{openPause();return aircraftSupport.active.x;});
        await page.waitForTimeout(120);
        assert.equal(await page.evaluate(()=>aircraftSupport.active.x),held);
        await page.evaluate(()=>closePause());
      }
      await page.waitForFunction(()=>!aircraftAction&&!busy);
      const panel=await page.evaluate(()=>{
        const unit=aircraftSupport.active, box=tacticalLabelBounds.find(box=>box.owner===unit);
        if(!box)throw Error('No aircraft panel');
        const closestX=clamp(unit.x,box.x,box.x+box.width);
        const closestY=clamp(unit.y,box.y,box.y+box.height);
        const contour=tacticalLabelContour(box,unit.x,unit.y);
        const wrapped=[box.x,box.x+box.width];
        for(let x=Math.ceil(box.x);x<box.x+box.width;x++)wrapped.push(x);
        return {x:unit.x,distance:Math.hypot(closestX-unit.x,closestY-unit.y),
          clear:wrapped.every(x=>box.y+box.height<=ground(x)),
          contour:contour.length===11,shown:box.height};
      });
      assert.ok(Math.abs(panel.x-start)>=8&&panel.distance<108&&panel.clear&&panel.contour&&panel.shown===36,
        operation+' '+id+' '+JSON.stringify(panel));
      await page.screenshot({path:path.join(output,'aircraft-window-'+operation+'-'+id+'.png')});
    }
  }
  console.log('Campaign and Arcade aircraft flew with active wind notifications and kept their compact windows anchored at 1280×800.');
}

async function exerciseCompactFortressWindows(page) {
  await page.evaluate(()=>{
    leaveMatch();setMenuCombatProfile(true);$('map').value='Desert';
    const random=Math.random;let seed=7441;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
    try{deploy(false,'fortress-test');}finally{Math.random=random;}
  });
  await exerciseFortressCombat(page,'shield');
  const labels=await page.evaluate(()=>{
    const shape=drawFactionInsignia, fill=g.fillText;
    const texts=[],insignias=[];
    const inverse=g.getTransform().inverse();
    try{
      drawFactionInsignia=(ctx,faction,color)=>{
        const point=inverse.multiply(ctx.getTransform());
        insignias.push({faction:faction.id,color,y:point.f,x:point.e});
        return shape(ctx,faction,color);
      };
      g.fillText=function(text,x,y,...rest){texts.push({text,x,y,font:this.font});return fill.call(this,text,x,y,...rest);};
      prepareTacticalLabels(units);
      drawFortressStatus();
      healthHUD(units[0],0);
      if(!tacticalLabelBounds.some(box=>box.owner.id==='command'))throw Error('Missing command window');
      return {texts,insignias};
    }finally{drawFactionInsignia=shape;g.fillText=fill;}
  });
  const command=labels.texts.find(row=>row.text.trim()==='COMMAND');
  assert.ok(command&&labels.texts.some(row=>row.text.includes('VULNERABLE'))&&
    labels.texts.some(row=>row.text==='PLAYER')&&labels.texts.some(row=>row.text.includes(' ARMOUR')));
  assert.ok(!labels.texts.some(row=>row.text.includes('HOSTILE')));
  assert.ok(labels.insignias.some(mark=>mark.x<command.x&&Math.abs(mark.y-(command.y-9))<1));
  await page.screenshot({path:path.join(output,'fortress-compact-vulnerable.png')});
  await page.evaluate(()=>{
    if(fortressHP('command')>0)missionState.health.command=1;
  });
  await page.waitForFunction(()=>missionOutcome()==='victory'&&over);
  await page.locator('#result').waitFor({state:'visible',timeout:20000});
  await page.screenshot({path:path.join(output,'fortress-compact-victory.png')});
}

async function exerciseMaximumFormation(page) {
  const place=await page.evaluate(()=>{
    $('mode').value='arcade';
    // Current formation budgets top out at four mechs and three vehicles.
    // Find a seeded regular battle that reaches both caps using normal deployment.
    const random=Math.random;
    try{
      for(let fixture=1;fixture<=64;fixture++){
        let seed=fixture;
        Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
        arcade={combatProfile:'standard',startingDifficulty:normalDifficulty,
          recent:[],wins:10,fortresses:2,enemies:14,lostChassis:[]};
        round=10;advanceArcade();
        if(hasAtmosphericWind(biome)&&units.length===8)break;
      }
    }finally{Math.random=random;}
    const rolls=[1,0,.5];
    prepareGroundVehicles(units,false,()=>rolls.shift()??.5);
    return {size:units.length,vehicles:units.filter(unit=>unit.vehicleId).length,
      mechs:units.filter(unit=>unit.ai&&!unit.vehicleId).length,waiting:groundDeploymentPending()};
  });
  assert.deepEqual(place,{size:8,vehicles:3,mechs:4,waiting:true});
  const staged=await page.waitForFunction(()=>{
    const timings=groundVehicleRoster.map(unit=>groundArrivals.get(unit).travel+groundStabilizerTicks);
    if(groundArrival<Math.min(...timings)||groundArrival>=Math.max(...timings))return false;
    return [$('fire').disabled,groundDeploymentPending(),fireBlockReason(units[0],0)];
  });
  assert.deepEqual(await staged.jsonValue(),[true,true,'atmospheric briefing']);
  const viewports=[{width:1280,height:800},{width:1112,height:834}];
  for(const [index,size] of viewports.entries()){
    await page.setViewportSize(size);
    await page.waitForFunction(()=>!windWarning&&!groundDeploymentPending());
    const layout=await page.evaluate(()=>{
      const bodies=collisionBodies().filter(body=>!body.unit?.aircraftId);
      const box=$('c').getBoundingClientRect();
      const spatial=units.toSorted((a,b)=>a.x-b.x);
      const mechs=spatial.filter(unit=>unit.ai&&!unit.vehicleId);
      return {count:bodies.length,mixed:spatial.some(unit=>unit.vehicleId&&unit.x>mechs[0].x&&unit.x<mechs.at(-1).x),
        diverse:new Set(units.filter(unit=>unit.vehicleId).map(unit=>unit.vehicleId)).size,
        spaced:spatial.every((unit,index)=>index===0||
          unit.x-spatial[index-1].x>=deploymentFooting(unit)+deploymentFooting(spatial[index-1])),
        inside:units.every(unit=>unit.x-deploymentFooting(unit)>=0&&unit.x+deploymentFooting(unit)<W),
        visible:box.left>=-1&&box.right<=innerWidth+1&&box.top>=-1&&box.bottom<=innerHeight+1};
    });
    assert.deepEqual(layout,{count:8,mixed:true,diverse:3,spaced:true,inside:true,visible:true});
    const sent=await page.evaluate(index=>{
      combatRound=2+index;
      const rolls=[.1,.1];
      return beginAircraftTurn(()=>rolls.shift()??.55,true);
    },index);
    assert.equal(sent,true);
    await page.waitForFunction(legs=>aircraftSupport.active?.legs===legs&&!aircraftAction&&
      tacticalLabelBounds.some(box=>box.owner===aircraftSupport.active),index+1);
    const parked=await page.evaluate(()=>{
      const unit=aircraftSupport.active,spec=combatAircraft.viper;
      const bounds=aircraftVisualBounds(spec,unit.x,unit.y);
      const bodies=collisionBodies().filter(body=>body.unit!==unit);
      const otherPanels=tacticalLabelBounds.filter(box=>box.owner!==unit);
      return {id:unit.aircraftId,pose:[unit.x,unit.y],
        safe:aircraftCanStop(spec,unit.x,unit.y,aircraftStopObstacles(unit,bodies)),
        panels:otherPanels.every(box=>!aircraftVisualOverlap(bounds,box)||box.opacity<=.2),
        rotor:bounds.width>spec.width};
    });
    assert.equal(parked.id,'viper');
    assert.ok(parked.safe&&parked.panels&&parked.rotor);
    await page.waitForTimeout(100);
    assert.deepEqual(await page.evaluate(()=>[aircraftSupport.active.x,aircraftSupport.active.y]),parked.pose);
    await page.screenshot({path:path.join(output,'maximum-formation-aircraft-'+size.width+'x'+size.height+'.png')});
  }
  const faded=await page.evaluate(()=>{
    const aircraft=aircraftSupport.active, pose={x:aircraft.x,y:aircraft.y};
    const panel=tacticalLabelBounds.find(box=>box.owner===units[0]);
    try{
      aircraft.x=panel.x+panel.width/2;
      aircraft.y=panel.y+panel.height/2;
      aircraftAction={phase:'flight'};
      prepareTacticalLabels(units);
      healthHUD(units[0],0);
      return tacticalLabelBounds[0].opacity;
    }finally{
      Object.assign(aircraft,pose);
      aircraftAction=null;
      draw();
    }
  });
  assert.ok(faded<.25,'a crossing aircraft stays visible through a faded panel');
  assert.equal(await page.evaluate(()=>{
    const positions=units.map(unit=>unit.x);
    return saveCheckpoint()&&restore()&&units.length===8&&
      units.every((unit,index)=>unit.x===positions[index]);
  }),true);
}

async function exerciseRandomizedDeployment(page) {
  const result=await page.evaluate(()=>{
    $('chassis').value='0';
    newCampaign();
    campaign.choices[0]='rescue';
    $('map').value=campaignMissionWorld(1);
    deploy(false,'campaign');
    const campaignLayout=units.map(unit=>unit.x);
    const legacyRoster=units.map(unit=>unit.t);
    const surface=JSON.stringify(terrain);
    windWarning=0;groundArrival=groundArrivalEnd;
    const saved=saveCheckpoint();
    deploy(false,'campaign');
    const restored=restore();
    const identical=JSON.stringify(terrain)===surface&&units.every((unit,i)=>unit.x===campaignLayout[i]);
    arcade={combatProfile:menuCombatProfile(),startingDifficulty:normalDifficulty,recent:campaignBiomes.slice(0,3),wins:3,fortresses:0,enemies:4};
    round=4;
    deploy(true,'arcade');
    const formation=units.map(unit=>unit.x);
    const liveOnlyLegacy=units.every(unit=>Number.isInteger(unit.t)&&!!types[unit.t]&&(unit.enemyUnitId===undefined||unit.ai&&(unit.t===4&&isStalker(unit)||unit.t===3&&isJackal(unit))));
    return {campaignLayout,saved,restored,identical,formation,width:W,legacyRoster,liveOnlyLegacy};
  });
  assert.deepEqual([result.saved,result.restored,result.identical],[true,true,true]);
  assert.ok([3,4].includes(result.campaignLayout.length));
  assert.ok(result.legacyRoster.every(slot=>Number.isInteger(slot)&&slot>=0&&slot<6));
  assert.equal(result.liveOnlyLegacy,true);
  assert.equal(result.campaignLayout[0],65);
  assert.ok(result.campaignLayout.slice(1).every(x=>x-65>=result.width*.3));
  assert.ok([5,6,7].includes(result.formation.length));
  assert.equal(result.formation[0],65);
  assert.ok(result.formation.slice(1).every(x=>x-65>=result.width*.3));
  await page.screenshot({path:path.join(output,'arcade-randomized-deployment.png')});
}

async function exerciseBallisticCalibration(page) {
  const results=[];
  for(const windValue of [0,.018]){
    const aim=await page.evaluate(windValue=>{
      $('count').value='2';
      localConfig(true);
      $('localAI1').checked=false;
      $('map').value='Highlands';
      $('chassis').value='0';
      deploy(false,'local');
      if(units[0].x!==65||units[1].x!==W-65)throw Error('Local deployment seats changed');
      terrain=Array(W).fill(400);
      windWarning=0;
      $('windWarning').hidden=true;
      wind=windValue;
      const actor=units[0];
      setAimAngle(actor,38);
      actor.power=45;
      sync(0);
      return referenceTrajectory(actor,0).impact.map(Math.round);
    },windValue);
    await page.screenshot({path:path.join(output,'ballistic-guide-'+(windValue?'tailwind':'calm')+'.png')});
    await page.locator('#fire').click();
    await page.waitForFunction(()=>turn===1&&!busy&&units[0].previousSalvo[0]?.impact);
    const actual=await page.evaluate(()=>units[0].previousSalvo[0].points.at(-1));
    results.push({aim,actual});
  }
  console.log('Live ballistic calibration: '+JSON.stringify(results));
  assert.deepEqual(results[0].actual,results[0].aim,'real 1.00 g calm shot agrees with the rendered guide');
  assert.ok(results[1].actual[0]>results[1].aim[0]+10,'real tailwind shot passes the reference impact');
  await page.screenshot({path:path.join(output,'ballistic-tailwind-contact.png')});
}

async function exerciseHighHitHazards(page) {
  const names=await page.evaluate(()=>Object.keys(weaponHazards));
  for(const name of names){
    const state=await page.evaluate(name=>{
      $('count').value='3';
      localConfig(true);
      $('localAI2').checked=false;
      $('chassis').value=loadouts.findIndex(weapons=>weapons.some(weapon=>weapon[0]===name));
      deploy(false,'local');
      windWarning=0;
      $('windWarning').hidden=true;
      const target=units[1], x=target.x;
      target.hp=target.max=300;
      const slot=arsenal(units[0]).findIndex(weapon=>weapon[0]===name);
      impact({x:x-11,y:ground(x)-102,w:0,slot},target);
      const before=target.hp;
      finish();
      return {hazard:groundHazards[0],x,immediate:before-target.hp,before,
        delayed:hazardPresentationTicks>0,expected:hazardProfiles[weaponHazards[name]].damage};
    },name);
    assert.equal(state.hazard.x,state.x,name+' anchors beneath the mech');
    assert.equal(state.immediate,0);
    assert.ok(state.delayed);
    await page.waitForFunction(({before,expected})=>units[1].hp===before-expected&&!hazardPresentationTicks,state);
    assert.equal(await page.evaluate(()=>damageLabels.at(-1)?.hit),state.expected);
    assert.equal(await page.evaluate(()=>damageLabels.some(label=>label.unit===units[1])),false);
    await page.screenshot({path:path.join(output,'high-hit-'+state.hazard.kind+'.png')});
  }
  assert.equal(await page.locator('#weaponIntel').count(),0);
}


async function exerciseEquipment(page,size) {
  const card=page.locator('#equipmentCard');
  const dialog=page.locator('#equipmentInventory');
  const capture=label=>page.screenshot({path:path.join(output,label+'-'+size.width+'x'+size.height+'.png')});
  const bounds=await page.locator('#weaponCards').evaluate(strip=>({
    width:strip.clientWidth,scroll:strip.scrollWidth,
    cards:[...strip.querySelectorAll('button')].map(el=>el.getBoundingClientRect().toJSON())
  }));
  assert.equal(bounds.cards.length,6);
  assert.equal(bounds.scroll,bounds.width);
  const height=await page.locator('#c').evaluate(canvas=>canvas.getBoundingClientRect().height);
  for(const rect of bounds.cards)assert.ok(rect.left>=0&&rect.right<=size.width+.01&&rect.bottom<=size.height+.01);
  await capture('equipment-card-fortress');
  if(size.width===1112)await card.tap();
  else await card.click();
  assert.ok(await dialog.isVisible());
  assert.equal(await dialog.locator(".equipment-item").count(),2);
  assert.ok(await dialog.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('#equipmentCard').getBoundingClientRect().top));
  const equipmentGeometry=()=>dialog.evaluate(el=>[el.offsetWidth,el.offsetHeight,
    ...[...el.querySelectorAll('.equipment-item')].map(item=>item.offsetTop)]);
  const initialGeometry=await equipmentGeometry();
  assert.ok(await dialog.evaluate(el=>document.querySelector('#equipmentDescription').getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom));
  await page.keyboard.press('ArrowDown');
  assert.match(await page.locator('#equipmentDescription').textContent(),/20%/);
  assert.deepEqual(await equipmentGeometry(),initialGeometry,'description and stock navigation never resize or reflow Tactical Stores');
  await capture('equipment-inventory-repair');
  await page.keyboard.press('ArrowUp');
  assert.deepEqual(await equipmentGeometry(),initialGeometry);
  await capture('equipment-inventory');
  assert.ok((await dialog.locator('.equipment-item b').allTextContents()).every(x=>/^\d+$/.test(x)));
  await page.evaluate(()=>{$('weapon').value=chassisWeaponSlots[units[0].t].at(-1);});
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>paused),false,'Escape dismisses Equipment without opening Pause');
  assert.equal(await page.evaluate(()=>+$('weapon').value),0,'Equipment cancel restores Rail Mortar');
  let press;
  if(size.width===1280){
    await page.evaluate(()=>{
      window.equipmentPad=Array.from({length:17},()=>({pressed:false,value:0}));
      navigator.getGamepads=()=>[{id:'Equipment test pad',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:equipmentPad}];
    });
    press=(button,pressed)=>page.evaluate(([button,pressed])=>{
      equipmentPad[button]={pressed,value:Number(pressed)};
    },[button,pressed]);
    await page.waitForFunction(()=>controllerOrdnanceMode);
    await page.waitForTimeout(90);
    await press(4,true);
    await page.waitForFunction(()=>equipmentSelected);
    assert.equal(await dialog.isVisible(),false);
    await press(4,false);
    await page.waitForTimeout(90);
    await press(0,true);
    await dialog.waitFor({state:'visible'});
    await press(0,false);
    await page.waitForTimeout(90);
    await press(1,true);
    await dialog.waitFor({state:'hidden'});
    await press(1,false);
    await page.waitForTimeout(90);
    await press(4,true);
    await page.waitForFunction(()=>equipmentSelected);
    await press(4,false);
    await page.waitForTimeout(90);
    await press(0,true);
    await dialog.waitFor({state:'visible'});
    await press(0,false);
    await page.waitForTimeout(90);
    await press(0,true);
    await dialog.waitFor({state:'hidden'});
    await page.waitForTimeout(150);
    assert.deepEqual(await page.evaluate(()=>[equipmentQuantity(units[0],'shield'),shieldAbsorption(units[0]),busy,shots.length,+$('weapon').value]),[0,1,false,0,0]);
    await press(0,false);
  }else{
    await card.tap();
    await page.locator('.equipment-item').first().tap();
    await dialog.waitFor({state:'hidden'});
  }
  assert.equal(await page.locator('#c').evaluate(canvas=>canvas.getBoundingClientRect().height),height);
  assert.equal(await page.evaluate(()=>shieldAbsorption(units[0])),1);
  await page.evaluate(()=>{units[0].equipment.armour=0;sync();});
  assert.ok(await card.isDisabled());
  if(press)await page.evaluate(()=>{
    controllerButton(4,$('combatConsole'),'combat');
    if(equipmentSelected||+$('weapon').value===0)throw Error('Empty equipment did not skip to a weapon');
    selectCombatWeapon(units[0],0);
  });
  await page.evaluate(()=>{units[0].equipment.armour=1;sync();});
  assert.ok(await card.isEnabled());
  await capture('energy-shield-active-hud');
  await page.evaluate(()=>{for(let i=0;i<5;i++)advanceEnergyShield(units[0]);});
  assert.equal(await page.evaluate(()=>shieldAbsorption(units[0])),1/6);
  await capture('energy-shield-weakened-hud');
  await page.evaluate(()=>advanceEnergyShield(units[0]));
  if(press){
    await page.evaluate(()=>{
      adjustAim('power',65);adjustAim('angle',65);
      window.equipmentShotCalls=0;
      window.equipmentOriginalFire=fire;
      fire=(...args)=>{equipmentShotCalls++; return equipmentOriginalFire(...args);};
    });
    await press(0,true);
    await page.waitForFunction(()=>equipmentShotCalls===1 && shots.length>0);
    await page.waitForTimeout(160);
    assert.equal(await page.evaluate(()=>equipmentShotCalls),1,'one attack from a held fresh A press');
    await press(0,false);
    await page.evaluate(()=>{
      fire=equipmentOriginalFire;
      delete navigator.getGamepads;
      deploy(false,mode);
      windWarning=0;$('windWarning').hidden=true;
      units[0].hp=Math.floor(units[0].max*.5);
      resetSupply();sync();
    });
  }
}

async function exerciseOfflineVoice(page, size) {
  await page.locator('#settingsSetup').click();
  const voice=page.locator('#combatVoiceEnabled');
  const slider=page.locator('#combatVoiceVolume');
  assert.ok(await voice.isVisible());
  assert.equal(await slider.inputValue(),'50');
  const bounds=await slider.boundingBox();
  assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=size.width&&bounds.y+bounds.height<=size.height);
  await slider.fill('42');
  assert.equal(await page.locator('#combatVoicePercent').textContent(),'42%');
  const theme=await page.evaluate(()=>musicVolume);
  await page.waitForFunction(async()=> (await navigator.serviceWorker.getRegistration())?.active?.state==='activated',null,{timeout:60000});
  const release=new URL(page.url());
  if(!await page.evaluate(()=>Boolean(navigator.serviceWorker.controller))){
    // A new navigation uses the active worker even when Chromium bypasses it on reload.
    const controlled=new URL(release);
    controlled.searchParams.set('check','controlled');
    await page.goto(controlled.href,{waitUntil:'load'});
    const registration=await page.evaluate(async()=>{
      const worker=await navigator.serviceWorker.getRegistration();
      return {controller:navigator.serviceWorker.controller?.scriptURL??null,scope:worker?.scope,active:worker?.active?.state};
    });
    assert.ok(registration.controller,'Fresh navigation must use the active release worker: '+JSON.stringify(registration));
  }
  await page.context().setOffline(true);
  try {
    release.searchParams.set('check','offline');
    const shell=await page.goto(release.href,{waitUntil:'load'});
    assert.equal(shell.status(),200,'The worker must serve the release shell offline');
    assert.ok(await page.evaluate(()=>!!navigator.serviceWorker.controller));
    assert.ok(await page.evaluate(async()=>!!await caches.match('./assets/images/ground/scouter/chassis.png?v='+gameBuild.version)));
    assert.ok(await page.evaluate(async()=>!!await caches.match('./assets/images/aircraft/viper-rotor.png?v='+gameBuild.version)));
    assert.deepEqual(await page.evaluate(()=>[phase3Forces.factions.length,phase3Forces.enemyUnits.length,playerChassis.length]),[10,18,6]);
    await page.waitForFunction(()=>document.querySelector('#titleStart').classList.contains('shown'));
    await page.locator('#titleStart').click();
    await page.waitForFunction(()=>document.querySelector('#titleScreen').hidden);
    await page.locator('#settingsSetup').click();
    assert.equal(await slider.inputValue(),'42');
    await page.evaluate(()=>selectBattleSoundtrack('Highlands'));
    await page.waitForFunction(()=>playingTheme==='highlands'&&audio.state==='running');
    const highlands=await page.evaluate(async()=>{
      const live=themeSource, buffer=live.buffer;
      await audio.suspend();
      await audio.resume();
      const result={duration:buffer.duration,channels:buffer.numberOfChannels,sameSource:live===themeSource,loop:live.loop};
      const frames=buffer.length;
      const context=new OfflineAudioContext(2,2*frames+1,buffer.sampleRate);
      const source=context.createBufferSource();
      source.buffer=buffer;source.loop=true;
      source.connect(context.destination);source.start();
      const rendered=await context.startRendering();
      result.repeated=[0,1].every(channel=>{
        const pcm=rendered.getChannelData(channel);
        for(let i=0;i<frames;i++)if(pcm[i]!==pcm[i+frames])return false;
        return pcm[2*frames]===pcm[0];
      });
      return result;
    });
    assert.ok(Math.abs(highlands.duration-21.386145)<.002);
    assert.deepEqual({...highlands,duration:undefined},{
      duration:undefined,channels:2,sameSource:true,loop:true,repeated:true
    });
    console.log('Offline Highlands stereo decode and two sample-aligned loop cycles at '+size.width+'x'+size.height);
    await page.evaluate(()=>selectBattleSoundtrack());
    await page.waitForFunction(()=>playingTheme==='main-theme');
    const voiceStart=Date.now();
    await page.evaluate(()=>{
      combatComputer.clear();
      combatComputer.announce('fixture','Wind twenty six kilometers per hour, moving left.',3);
    });
    await page.waitForFunction(()=>combatMusicDucked&&audio.state==='running');
    console.log('Offline Kristin first playback at '+size.width+'x'+size.height+': '+(Date.now()-voiceStart)+' ms');
    await page.screenshot({path:path.join(output,'offline-voice-settings-'+size.width+'x'+size.height+'.png')});
    await voice.uncheck();
    assert.equal(await page.evaluate(()=>combatMusicDucked),false);
    assert.equal(await page.evaluate(()=>musicVolume),theme);
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ironOrbitCombatVoice'))),{enabled:false,volume:42});
  }finally{
    await page.context().setOffline(false);
    if(await voice.isVisible()){
      await voice.check();
      await page.evaluate(()=>showCommandScreen('commandHome','newSetup'));
    }
  }
}


async function exerciseBalanceLab(page,size){
  const lab=page.locator('#commandBalanceLab');
  await page.evaluate(()=>setMenuCombatProfile(false));
  await page.locator('#newSetup').click();
  assert.equal(await page.locator('#openBalanceLab').isVisible(),false);
  await page.evaluate(()=>{setMenuCombatProfile(true);showCommandScreen('commandMode');});
  if(size.width===1112)await page.locator('#openBalanceLab').tap();
  else await page.locator('#openBalanceLab').click();
  assert.ok(await lab.isVisible());
  assert.equal(await lab.evaluate(el=>{
    const panel=el.querySelector('.balance-lab').getBoundingClientRect();
    const start=el.querySelector('#balanceStart').getBoundingClientRect();
    return panel.left>=0&&panel.right<=innerWidth&&start.top>=0&&start.bottom<=innerHeight;
  }),true);
  await page.locator('#balanceBattle').fill('11');
  await page.locator('#balanceSeed').fill('1440');
  await page.locator('#balanceBiome').selectOption('Desert');
  await page.locator('#balanceFormation').fill('stalker,jackal,enforcer,spectre');
  const editor=page.locator('#balanceJSON');
  const original=JSON.parse(await editor.inputValue());
  const tuned=JSON.parse(JSON.stringify(original));
  tuned.arcade.damage=.91;
  await editor.fill(JSON.stringify(tuned));
  await page.locator('#balanceValidate').click();
  assert.match(await page.locator('#balanceDiff').textContent(),/arcade\.damage.*0\.91/);
  await page.locator('#balancePreset').fill('lab-test');
  await page.locator('#balanceSave').click();
  await page.locator('#balanceDefaults').click();
  await page.locator('#balanceLoad').click();
  assert.equal(JSON.parse(await editor.inputValue()).arcade.damage,.91);
  await page.screenshot({path:path.join(output,'balance-lab-'+size.width+'x'+size.height+'.png')});
  await page.locator('#balanceStart').click();
  const snapshot=()=>page.evaluate(()=>{
    if(!arcade?.lab||!inMatch)throw Error('Lab battle did not deploy');
    return {biome,round,units:units.map(unit=>[unit.enemyUnitId??unit.vehicleId,unit.x,unit.max]),wind};
  });
  const first=await snapshot();
  assert.equal(first.round,11);
  assert.equal(first.biome,'Desert');
  assert.deepEqual(first.units.slice(1,5).map(unit=>unit[0]),['stalker','jackal','enforcer','spectre']);
  assert.ok(await page.evaluate(()=>{
    const before=localStorage.getItem('ironOrbitArcadeBest.development');
    const checkpointBefore=localStorage.getItem(manualSaveKey);
    return arcadeRecord(77)===77&&localStorage.getItem('ironOrbitArcadeBest.development')===before&&
      !saveCheckpoint()&&localStorage.getItem(manualSaveKey)===checkpointBefore;
  }));
  await page.evaluate(()=>{leaveMatch();showCommandScreen('commandMode');});
  await page.locator('#openBalanceLab').click();
  await page.locator('#balanceRepeat').click();
  assert.deepEqual(await snapshot(),first);
  await page.evaluate(()=>{
    leaveMatch();
    $('mode').value='arcade';
    setMenuCombatProfile(true);
    deploy(false,'scorpion-test');
    cancelAI();resetAtmosphere();
    terrain.fill(408);terrainRevision++;
    const scorpion=units[1];
    scorpion.quadLost=16;
    turn=1;combatRound=4;
    enforcerMotion={unit:scorpion,from:scorpion.x,to:scorpion.x-10,age:31};
    busy=true;
    tickCombatAction();
    if(turn!==0||combatRound!==5||busy||shots.length)
      throw Error('Destroyed Scorpion cannon consumed the player turn');
  });
  await page.evaluate(()=>{leaveMatch();setMenuCombatProfile(false);$('mode').value='arcade';startArcade();});
  assert.equal(await page.evaluate(()=>Boolean(arcade.lab)||combatBalanceRules().arcade.damage!==1),false);
}

async function exerciseSeededCampaign(page){
  const results=[],failures=[];
  const arcadeLab=process.env.IRON_ORBIT_ARCADE_BALANCE==='1';
  const balance=arcadeLab||process.env.IRON_ORBIT_BALANCE==='1';
  const development=process.env.IRON_ORBIT_BALANCE_PROFILE==='development';
  const fixtures=arcadeLab?[
    ...Array.from({length:15},(_,i)=>[i+1,144200+i,'arcade',i%2?'learning':'practiced']),
    ...Array.from({length:6},(_,i)=>[1,144300+i,'arcade',i%2?'practiced':'learning',true])
  ]:balance?[
    ...Array.from({length:12},(_,i)=>[i+1,138100+i,'campaign',i%2?'practiced':'learning']),
    ...Array.from({length:15},(_,i)=>[i+1,138200+i,'arcade',i%2?'learning':'practiced']),
    ...Array.from({length:6},(_,i)=>[1,138300+i,'arcade',i%2?'practiced':'learning',true]),
    [1,138411,'campaign','practiced',true],[1,138412,'campaign','learning',true]
  ]:[[3,135031],[3,135032],[3,135033],[4,135041],[4,135042],[4,135043]];
  for(const [level,seed,operation='campaign',skill='practiced',progression=false] of fixtures){
    try{
    const result=await page.evaluate(async ({level,seed,operation,skill,progression,balance,arcadeLab,development})=>{
      const native={frame:requestAnimationFrame,set:setTimeout,clear:clearTimeout,random:Math.random,draw,fire,impact,
        airAttack:startAircraftAttack,airImpact:applyAircraftImpact,fortressAttack:launchFortressAttack,orbital:launchOrbital};
      const reports=[], arsenalUse={}, attacks=[];
      let attack=null, shieldUses=0;
      const beginAttack=(side,kind)=>{attack={side,kind,hit:false,playerArmour:0};attacks.push(attack);};
      startAircraftAttack=function(...args){beginAttack('enemy','aircraft');return native.airAttack(...args);};
      launchFortressAttack=function(...args){beginAttack('enemy','fortress');return native.fortressAttack(...args);};
      launchOrbital=function(...args){
        const launched=native.orbital(...args);
        if(launched)beginAttack('player','orbital');
        return launched;
      };
      applyAircraftImpact=function(shot,contact){
        const before=units[0].hp;
        const result=native.airImpact(shot,contact);
        if(attack?.kind==='aircraft'){
          attack.hit||=Boolean(contact.unit&&aircraftTeamHostile(shot.aircraft,contact.unit));
          attack.playerArmour+=Math.max(0,before-units[0].hp);
        }
        return result;
      };
      let playerAttempts=0, enemyAttempts=0, playerHits=0, enemyHits=0, playerDamage=0, enemyDamage=0;
      let roundEnemyAttacks=0,maxEnemyAttacks=0,equipmentUsed=0, supplyRequests=0;
      let startingArmour=0, startFrame=0, startingFormation=[];
      const snapshotFormation=()=>units.filter(unit=>unit.ai).map(unit=>{
        const id=unit.enemyUnitId??unit.vehicleId;
        const design=phase3Forces.enemyUnit(id);
        return {id:id??(unit.max===1?'fortress':'legacy'),faction:unit.factionId,
          weight:design?.weightClass,max:unit.max,orbital:orbitalDamageAt(unit,unit.x,units[0])};
      });
      const economy={expeditions:0,salvageArmour:0,salvageAmmo:0,refits:0,refitArmour:0,refitAmmo:0,jams:0,failures:0};
      const delivery=deliverScavengerRecovery,refit=deliverEmergencyResupply,jam=applyElectronicInterference,component=applyComponentDamage;
      const currentAmmo=pilot=>pilot?.ammo?.slice(1).reduce((total,count)=>total+count,0)??0;
      deliverScavengerRecovery=function(expedition){
        const pilot=units[expedition.pilot],before=pilot?.hp??0,ammo=currentAmmo(pilot);
        const result=delivery(expedition);
        economy.expeditions++;economy.salvageArmour+=(pilot?.hp??0)-before;economy.salvageAmmo+=currentAmmo(pilot)-ammo;
        return result;
      };
      deliverEmergencyResupply=function(){
        const result=refit();
        if(result&&emergencyResupply.recovered){
          economy.refits++;economy.refitArmour+=emergencyResupply.recovered.armour;
          economy.refitAmmo+=emergencyResupply.recovered.ammunition.reduce((total,entry)=>total+entry.rounds,0);
        }
        return result;
      };
      applyElectronicInterference=function(...args){const result=jam(...args);if(result)economy.jams++;return result;};
      applyComponentDamage=function(unit,...args){
        const count=unit.failedSystems?.length??0;
        const result=component(unit,...args);
        economy.failures+=(unit.failedSystems?.length??0)-count;
        return result;
      };
      fire=function(slot){
        const unit=units[turn],accepted=!fireBlockReason(unit,slot);
        if(accepted){
          beginAttack(unit.ai?'enemy':'player',unit.enemyUnitId??unit.vehicleId??'ballistic');
          if(unit.ai){enemyAttempts++;roundEnemyAttacks++;}else{playerAttempts++;maxEnemyAttacks=Math.max(maxEnemyAttacks,roundEnemyAttacks);roundEnemyAttacks=0;}
          const key=(unit.ai?'enemy:':'player:')+gun(unit,slot)[0];arsenalUse[key]=(arsenalUse[key]??0)+1;
        }
        return native.fire(slot);
      };
      impact=function(shot,direct,structure){
        const actor=units[turn], before=units.map(unit=>unit.hp);
        const result=native.impact(shot,direct,structure);
        const hit=units.some((unit,index)=>unit!==actor&&unit.hp<before[index])||!!structure;
        if(attack){
          attack.hit||=Boolean(hit||direct&&direct!==actor);
          if(attack.side==='enemy')attack.playerArmour+=Math.max(0,before[0]-units[0].hp);
        }
        if(hit){if(actor.ai)enemyHits++;else playerHits++;}
        playerDamage+=Math.max(0,before[0]-units[0].hp);
        enemyDamage+=units.slice(1).reduce((total,unit,index)=>total+Math.max(0,before[index+1]-unit.hp),0);
        return result;
      };
      const timers=new Map();
      const counts={shots:0,air:0,mobility:0,vehicle:0,recovery:0,reserve:0};
      let now=performance.now(), timerId=0, rng=seed, idle=0;
      const random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
      const snapshot=()=>typeof combatStallSnapshot==='function'?combatStallSnapshot():{
        round:combatRound,turn,busy,over,scan:windWarning,shots:shots.length,
        air:aircraftAction?.phase,aim:!!enemyAim,timer:pendingAI?.remaining,
        health:units.map(unit=>unit.hp)
      };
      // Wait for the animation callback already on the native queue to run.
      window.requestAnimationFrame=()=>0;
      await new Promise(resolve=>native.frame.call(window,resolve));
      Math.random=random;
      last=now;acc=0;
      salvageSeed[0]=seed^0xb1240f;
      scavengerFlightSeed[0]=seed^0x91b0af35;
      ammoUpgradeSeed[0]=seed^0xa72639ef;
      shieldSalvageSeed[0]=seed^0xb40c7431;
      groundArrivalSeed[0]=seed^0xa85b1127;
      window.setTimeout=(callback,delay=0,...args)=>{
        timers.set(--timerId,{due:now+delay,callback,args});
        return timerId;
      };
      window.clearTimeout=id=>id<0?timers.delete(id):native.clear.call(window,id);
      draw=()=>{};
      try{
        leaveMatch();
        setMenuCombatProfile(arcadeLab&&development);
        $('mode').value=operation;
        $('chassis').value=String(seed%6);
        if(operation==='campaign'){
          startLegacyCampaignFixture();
          if(balance&&!progression)campaign.length=12;
          round=level;
          $('map').value=campaignMissionWorld(level);
          deploy(true,'campaign');
        }else {
          startArcade();
          if(level!==1){
            round=level;
            if(arcadeLab)arcade.recent=campaignBiomes.slice(0,Math.min(4,arcadeCycle(level)-1));
            deploy(true,'arcade');
          }
        }
        startingArmour=units[0].hp;startingFormation=snapshotFormation();
        let priorTurn=-1, priorRound=-1;
        const frames=arcadeLab&&progression?240000:16000;
        for(let frame=0;frame<frames;frame++){
          now+=70;
          for(const [id,entry] of [...timers]){
            if(entry.due>now||!timers.delete(id))continue;
            entry.callback(...entry.args);
          }
          loop(now);
          if(!arcadeLab&&frame%60===0)native.draw();
          if(over&&!battlePresentationActive()&&!reserveDeployment){
            const victory=units[0].hp>0;
            reports.push({level:round,world:biome,fortress:isFortressBattle(),rounds:combatRound,victory,
              startingArmour,armour:units[0].hp,ammo:units[0].ammo.slice(1),frames:frame-startFrame,formation:startingFormation});
            if(!progression||!victory||round===(operation==='arcade'?(arcadeLab?15:5):campaign.length)){
              return {level,seed,operation,skill,progression,reports,counts,playerAttempts,enemyAttempts,playerHits,enemyHits,
                playerDamage,enemyDamage,maxEnemyAttacks,equipmentUsed,shieldUses,supplyRequests,economy,arsenalUse,
                attackSummary:['player','enemy'].map(side=>{
                  const actions=attacks.filter(attack=>attack.side===side);
                  return {side,count:actions.length,hits:actions.filter(attack=>attack.hit).length,
                    damage:actions.reduce((sum,attack)=>sum+attack.playerArmour,0),
                    peak:Math.max(0,...actions.map(attack=>attack.playerArmour))};
                })};
            }
            if(units[0].pendingAmmoUpgrade)$('ammoUpgradeCards').querySelector('button:not(:disabled)')?.click();
            $('resultAction').click();
            if(operation==='campaign'&&!$('story').hidden)$(skill==='learning'?'storyA':'storyB').click();
            startingArmour=units[0].hp;startingFormation=snapshotFormation();startFrame=frame;
            continue;
          }
          if(aircraftAction)counts.air++;
          if(stalkerMotion||jackalMotion||enforcerMotion||heavyMotion)counts.mobility++;
          if(units[turn]?.vehicleId&&(enemyAim||shots.length))counts.vehicle++;
          if(scavengerQueue.length)counts.recovery++;
          if(reserveDeployment?.phase==='selection'){authorizeReserve();counts.reserve++;}
          if(turn!==priorTurn||combatRound!==priorRound){idle=0;priorTurn=turn;priorRound=combatRound;}
          if(!over&&!reserveDeployment&&!busy&&!windWarning&&!units[turn].ai){
            const player=units[turn], aircraft=aircraftCollisionBody()?.unit;
            const living=units.filter(unit=>unit.hp>0);
            const enemies=[...living.filter(unit=>unit!==player),...(aircraft?[aircraft]:[])];
            if(balance&&skill==='practiced'){
              if(player.hp<=player.max*.58&&activateEquipment(player,'armour'))equipmentUsed++;
              if(enemies.length>=2&&activateEquipment(player,'shield')){equipmentUsed++;shieldUses++;}
              if(authorizeEmergencyResupply())supplyRequests++;
            }
            if(balance&&isFortressBattle()&&orbitalAvailable(player)){
              const target=fortressStructures().filter(part=>fortressHP(part.id)>0&&!fortressPartProtected(part))
                .sort((a,b)=>fortressHP(a.id)-fortressHP(b.id))[0];
              if(target&&launchOrbital(target.x))continue;
            }
            if(balance&&isFortressBattle()&&missionOutcome()==='active'){
              const bodies=collisionBodies(),[min,max]=aimRange(player),terrainTop=Math.min(...terrain);
              let best;
              for(let angle=min;angle<=max;angle+=skill==='learning'?6:3){
                for(let power=20;power<=maxFiringPower(player);power+=5){
                  const hit=predictAIContact({unit:player,min,max,bodies,terrainTop},angle,power);
                  const score=fortressStructures().reduce((sum,part)=>{
                    if(fortressHP(part.id)<=0||fortressPartProtected(part))return sum;
                    const center=fortressDamageCenter(part);
                    const distance=Math.hypot(center.x-hit.x,center.y-hit.y);
                    const amount=hit.structure===part?railMortar[1]:railMortar[1]*Math.max(0,1-distance/splashReach(railMortar[2]));
                    return sum+fortressAdjustedDamage(part,amount,fortressShielded())*(part.id==='shield'?1.45:1);
                  },0);
                  if(hit.kind!=='exit'&&(!best||score>best.score))best={angle,power,score};
                }
              }
              if(best){setAimAngle(player,best.angle);player.power=best.power;fire(0);counts.shots++;continue;}
            }
            if(enemies.length){
              const [min,max]=aimRange(player),weapons=arsenal(player);
              const aim=chooseBallisticAttack({unit:player,living,enemies,min,max,powerLimit:maxFiringPower(player),
                profile:{...aiProfiles[skill==='learning'?'Easy':'Hard'],error:0,thrift:skill==='learning'?28:7},weapons,bodies:collisionBodies(),terrainTop:Math.min(...terrain)});
              if(aim){
                const error=balance?(skill==='learning'?3.3:.7):0;
                setAimAngle(player,aim.angle+(random()-.5)*error,[min,max]);
                player.power=clamp(aim.power+(random()-.5)*error,5,maxFiringPower(player));
                fire(aim.slot);counts.shots++;
              }
            }
          }
          // A watchdog fails the test with the state. It never changes game state or skips turns.
          if(++idle>650&&!over)throw Error('Campaign battle stalled '+JSON.stringify({level,seed,counts,state:snapshot()}));
        }
        throw Error('Campaign battle did not reach a complete outcome '+JSON.stringify({level,seed,counts,state:snapshot()}));
      }catch(error){
        throw Error('Campaign simulation '+level+'/'+seed+' '+error.stack+' '+JSON.stringify(snapshot()));
      }finally{
        draw=native.draw;Math.random=native.random;fire=native.fire;impact=native.impact;
        startAircraftAttack=native.airAttack;applyAircraftImpact=native.airImpact;
        launchFortressAttack=native.fortressAttack;launchOrbital=native.orbital;
        deliverScavengerRecovery=delivery;deliverEmergencyResupply=refit;
        applyElectronicInterference=jam;applyComponentDamage=component;
        window.requestAnimationFrame=native.frame;window.setTimeout=native.set;window.clearTimeout=native.clear;
        native.frame.call(window,loop);
      }
    },{level,seed,operation,skill,progression,balance,arcadeLab,development});
    console.log('BALANCE_RESULT '+JSON.stringify(result));
    results.push(result);
    }catch(error){
      console.error(error);failures.push(error);
    }
  }
  if(failures.length)throw new AggregateError(failures,results.length+' of '+fixtures.length+' seeded fixtures completed');
}

async function exerciseOrbitalUnitSymbols(page,size){
  const paths=await page.evaluate(()=>{
    $('mode').value='fortress-test';
    setMenuCombatProfile(true);
    deploy(false,'fortress-test');
    return document.querySelector('#orbitalMechMarker path').getAttribute('d');
  });
  assert.equal(paths,'M6 1h4v4H6zM3 6h10l1 6H2zm-2 1h2m10 0h2M5 12l-2 6h3l2-6m3 0 2 6h-3l-2-6');
  await page.waitForFunction(()=>inMatch&&!windWarning);
  for(const [type,marker] of [['talon','Fighter'],['viper','Helicopter']]){
    const markers=await page.evaluate(type=>{
      if(orbitalAim)cancelOrbitalTargeting();
      const player=units[0];
      player.orbitalCharge=100;
      if(!units.some(unit=>unit.vehicleId)){
        units.push({...configureGroundOpponent({ai:true,angle:135,power:65,credits:100},'scouter'),x:430});
        units.push({...units[0],ai:true,x:560});
      }
      const aircraft=spawnCombatAircraft(type,battleProfile,W);
      Object.assign(aircraft,{x:640,y:160,legs:1});
      aircraftSupport.active=aircraft;
      sync();
      $('orbitalControl').click();
      setOrbitalTarget(260);
      return [...$('orbitalMapContacts').querySelectorAll('use')].map(icon=>{
        const name=icon.getAttribute('href');
        const symbol=name?.startsWith('#')&&document.getElementById(name.slice(1));
        return {name,y:Number(icon.getAttribute('y')),team:icon.getAttribute('class'),
          resolves:symbol?.namespaceURI==='http://www.w3.org/2000/svg'&&symbol.localName==='symbol'};
      });
    },type);
    assert.deepEqual(markers.filter(icon=>!icon.resolves).map(icon=>icon.name),[],
      'Every tactical map contact must reference an existing SVG symbol');
    const air=markers.find(icon=>icon.name==='#orbital'+marker+'Marker');
    const vehicle=markers.find(icon=>icon.name==='#orbitalVehicleMarker');
    assert.ok(air?.team==='hostile'&&vehicle?.team==='hostile'&&air.y<vehicle.y,JSON.stringify(markers));
    assert.ok(markers.some(icon=>icon.name==='#orbitalTurretMarker'&&icon.team==='hostile'));
    assert.deepEqual(markers.filter(icon=>icon.name==='#orbitalMechMarker').map(icon=>icon.team),['friendly','hostile']);
    await page.locator('#orbitalMap').screenshot({quality:75,path:path.join(output,'orbital-'+type+'-contacts-'+size.width+'.jpg')});
  }
  const coverage=await page.evaluate(()=>{
    units[0].x=220;
    units.find(unit=>unit.vehicleId).x=335;
    const targets=[0,640,190,280];
    const stroke=g.stroke;
    return targets.map(x=>{
      setOrbitalTarget(x);
      const analysis=analyzeOrbitalTarget(x),canvasColors=[];
      g.stroke=function(...args){canvasColors.push(this.strokeStyle);return stroke.apply(this,args);};
      try{drawOrbital();}finally{g.stroke=stroke;}
      return {
        friendly:analysis.friendly.length>0,
        hostile:!!(analysis.hostile.length||analysis.structures.length),
        map:getComputedStyle($('orbitalMapReticle').querySelector('circle')).stroke,
        canvas:canvasColors.at(-1),
        warning:$('orbitalFriendlyStatus').dataset.risk
      };
    });
  });
  assert.deepEqual(coverage,[
    {friendly:false,hostile:false,map:'rgb(165, 243, 255)',canvas:'#a5f3ff',warning:'false'},
    {friendly:false,hostile:true,map:'rgb(255, 119, 126)',canvas:'#ff777e',warning:'false'},
    {friendly:true,hostile:false,map:'rgb(255, 226, 117)',canvas:'#ffe275',warning:'true'},
    {friendly:true,hostile:true,map:'rgb(255, 226, 117)',canvas:'#ffe275',warning:'true'}
  ]);
  console.log('Orbital crosshairs follow all four strike coverage states at '+size.width+'x'+size.height);
}

async function exerciseGroundedMechWrecks(page){
  await page.evaluate(()=>{
    setMenuCombatProfile(true);
    $('map').value='Highlands';
    deploy(false,'scorpion-test');
  });
  await page.waitForFunction(()=>inMatch&&!windWarning);
  for(const surface of ['flat','slope','crater']){
    const frames=await page.evaluate(surface=>{
      const unit=units[1], old=units[0], x=640;
      cancelAI();
      for(let column=0;column<W;column++){
        const dx=column-x;
        terrain[column]=surface==='flat'?393:surface==='slope'?clamp(393+dx*.28,225,454):
          372+66*Math.max(0,1-dx*dx/(83*83));
      }
      terrainRevision++;
      effects=[];particles=[];damageLabels=[];
      units[1]={...unit,x,hp:unit.max,angle:surface==='slope'?35:145,quadLost:0,quadDebris:[]};
      units[0]=old;
      const mech=units[1], damageY=ground(x)-18;
      const capture=()=>{
        componentEffectsRemaining=40;
        draw();
        const tile=document.createElement('canvas');tile.width=258;tile.height=205;
        const sx=C.width/W,sy=C.height/H;
        tile.getContext('2d').drawImage(C,(x-126)*sx,(ground(x)-157)*sy,258*sx,205*sy,0,0,258,205);
        return tile.toDataURL('image/jpeg',.78).split(',')[1];
      };
      const advanceVisuals=ticks=>{
        mechVisualTick+=ticks;
        effects=effects.filter(effect=>(effect.age+=ticks)<effect.life);
        particles=particles.filter(part=>(part.life-=ticks)>0);
      };
      draw();
      const max=mech.hp;
      applyMechHitPoints(mech,Math.ceil(max*.38));
      applyComponentDamage(mech,max,x-26,damageY,true);
      const entry=mech.quadDebris[0];
      if(!entry||entry.index===4)throw Error('Expected a detached Scorpion leg');
      advanceVisuals(19);
      const detach=capture(), frozen=JSON.stringify(entry);
      applyMechHitPoints(mech,mech.hp);
      const collapse=spectreCollapses.get(mech);
      if(!collapse||collapse.parts.length!==12)throw Error('Previously detached leg was duplicated');
      advanceVisuals(28);
      const falling=capture();
      advanceVisuals(68);
      const settled=capture();
      for(const part of collapse.parts){
        const pose=spectreFragmentPose(collapse,part,96);
        const [key,,,w,h,,px,py,flip]=part.sprite;
        const outline=spriteSupportOutline(quadImages.get('scorpion'),quadRig.scorpion[key].slice(0,4));
        const support=terrainSpriteSupport(ground,outline,pose.x,w*.25,h*.25,pose.angle,px,py,flip,collapse.facing);
        if(Math.abs(support-pose.y)>1e-8)throw Error('Floating or buried Scorpion fragment '+key);
      }
      if(frozen!==JSON.stringify(entry))throw Error('Detached component moved with destruction');
      return {detach,falling,settled};
    },surface);
    for(const [stage,frame] of Object.entries(frames)){
      fs.writeFileSync(path.join(output,'scorpion-'+surface+'-'+stage+'.jpg'),Buffer.from(frame,'base64'));
      for(let i=0;i<frame.length;i+=1000)console.log('WRECK_IMAGE '+surface+'-'+stage+' '+frame.slice(i,i+1000));
    }
  }
  const audited=await page.evaluate(()=>{
    const audited=[];
    for(const id of ['stalker','jackal','enforcer','juggernaut','hellfire','spectre','scorpion','executor','leviathan']){
      deploy(false,(id==='enforcer'?'scorpion':id)+'-test');cancelAI();
      const unit=units[1];
      // Enforcer is deployed through Campaign and Arcade, with no standalone DEV option.
      if(id==='enforcer')Object.assign(unit,{enemyUnitId:id,t:2,ammo:[999,2]});
      if(unit.enemyUnitId!==id)throw Error('Wrong mech fixture '+id);
      terrain=terrain.map((_,x)=>clamp(385+(x-unit.x)*.22,230,450));
      terrainRevision++;
      draw();
      const prior=unit.hp, base=ground(unit.x);
      if(id==='enforcer'){
        const face=aimFacing(unit,unit.angle);
        enforcerShieldDamage(unit,60,unit.x+face*33,base-52);
      }else{
        unit.hp=Math.ceil(prior*.30);
        applyComponentDamage(unit,prior,unit.x+23,base-(id==='jackal'||id==='stalker'?62:36),true);
      }
      mechVisualTick+=24;
      draw();
      if(unit.hp>0)applyMechHitPoints(unit,unit.hp);
      draw();
      mechVisualTick+=100;
      draw();
      audited.push(id);
    }
    leaveMatch();
    deploy(false,'scorpion-test');
    for(let t=0;t<6;t++){
      const player=units[0];
      Object.assign(player,{t,failedSystems:['port','power'],hp:100,max:100});
      draw();
      player.hp=0;
      draw();
      audited.push(types[t][0]);
    }
    return audited;
  });
  const atmosphericEffects=await page.evaluate(()=>{
    const previous={biome,wind,reducedWindMotion,mechVisualTick};
    const smoke=cinematicSmokeTexture(0), calls=[];
    const ctx={globalAlpha:1,save(){},restore(){},drawImage(image,x){if(image===smoke)calls.push(x);},
      beginPath(){},moveTo(){},lineTo(){},stroke(){}};
    try{
      reducedWindMotion={matches:false};
      mechVisualTick=38;biome='Highlands';componentEffectsRemaining=40;
      wind=-.02;drawComponentCombustion(ctx,100,100,6,0);
      wind=.02;drawComponentCombustion(ctx,100,100,6,0);
      biome='Lunar frontier';drawComponentCombustion(ctx,100,100,6,0);
      const atmospheric=calls.length===2&&calls[1]>calls[0];
      calls.length=0;
      reducedWindMotion={matches:true};biome='Highlands';
      drawComponentCombustion(ctx,100,100,6,0);mechVisualTick+=13;
      drawComponentCombustion(ctx,100,100,6,0);
      return atmospheric&&calls.length===2&&calls[0]===calls[1];
    }finally{({biome,wind,reducedWindMotion,mechVisualTick}=previous);}
  });
  assert.equal(atmosphericEffects,true,'component smoke follows wind, stops in vacuum and is static with reduced motion');
  assert.equal(audited.length,15);
  console.log('Slope wreck and component rendering audited across '+audited.join(', '));
  console.log('Scorpion independently detached, collapsed and settled on flat, sloped and cratered terrain.');
}


async function exerciseDestructionContact(page){
  await page.evaluate(()=>{
    setMenuCombatProfile(true);
    $('map').value='Highlands';
    deploy(false,'scorpion-test');
  });
  await page.waitForFunction(()=>inMatch&&!windWarning);
  const failures=[];
  for(const [index,id] of ['vanguard','marauder','titan','longbow','phantom','behemoth',
    'stalker','jackal','enforcer','juggernaut','hellfire','spectre','scorpion','executor','leviathan'].entries()){
    if(process.env.IRON_ORBIT_WRECK_BASELINE==='1'&&id!=='behemoth')continue;
    try{
    const cases=await page.evaluate(({id,index})=>{
      const layouts=['flat','uphill','downhill','bottom','wall','fatal','later'];
      const seats={stalker:4,jackal:3,enforcer:2,juggernaut:5,hellfire:1,spectre:0,scorpion:3,executor:5,leviathan:5};
      const result=[];
      const clip=document.createElement('canvas');clip.width=225;clip.height=225;
      const ctx=clip.getContext('2d',{willReadFrequently:true});
      const board=document.createElement('canvas');board.width=225*3;board.height=247*2;
      const storyboard=board.getContext('2d');
      const evidence=[];
      const x=640;
      for(const layout of layouts)for(const facing of [-1,1]){
        const player=index<6;
        const faction=player?null:phase3Forces.factions[(layouts.indexOf(layout)*2+(facing>0?1:0))%4];
        const mover=id==='stalker'||id==='jackal';
        const vacuum=facing<0;
        reducedWindMotion={matches:layout==='wall'&&vacuum};
        mode='local';missionState=null;
        biome=vacuum?'Lunar frontier':(layout==='uphill'?'Volcanic':'Highlands');
        gravity=biomeGravity(biome);wind=vacuum?0:.012;
        resetMechVisuals();
        shots=[];effects=[];resetDamageLabels();particles=[];busy=false;over=false;
        resetAircraftSupport();resetOrbital();restoreGroundHazards();cancelAI();defeatedThisAttack.clear();
        terrain=Array.from({length:W},(_,column)=>{
          const dx=column-x;
          if(layout==='uphill'||layout==='downhill')return clamp(387+dx*(layout==='uphill'?-.36:.36),220,445);
          if(layout==='bottom'||layout==='wall')return 363+66*Math.max(0,1-((dx-(layout==='wall'?54:0))/87)**2);
          return 391;
        });
        terrainRevision++;
        const target={t:player?index:seats[id],x,facing,angle:facing>0?30:150,power:40,
          hp:100,max:100,ammo:[999,2,2,2,1],credits:0,ai:!player,...(player?{}:{enemyUnitId:id,factionId:faction.id})};
        const shooter={t:5,x:195,facing:1,angle:36,power:65,ai:false,hp:330,max:330,credits:0,ammo:[999,2,2,2,1]};
        units=player?[target,shooter]:[shooter,target];
        turn=units.indexOf(shooter);
        if(mover&&layout==='wall')target[id+'Altitude']=72;
        if(!reducedWindMotion.matches&&facing<0){
          if(id==='enforcer')enforcerShieldDamage(target,60,x-31,ground(x)-48);
          else{
            target.hp=24;target.failedSystems=['starboard'];
            applyComponentDamage(target,100,x+24,mechBaseY(target)-22,true);
          }
          if(target.hp<=0){target.hp=1; target.heavyLost=0; target.heavyDebris=[];}
        }
        const recorded=[];
        const variant=layout+'-'+(facing>0?'right':'left');
        const baseBefore=ground(x);
        const deathField=[];
        const render=(label)=>{
          const aim=drawAimReference;
          drawAimReference=()=>{};
          try{draw();}finally{drawAimReference=aim;}
          ctx.clearRect(0,0,225,225);
          const sx=C.width/W,sy=C.height/H;
          const span=mover&&layout==='wall'?273:225;
          ctx.drawImage(C,(x-112)*sx,(baseBefore-span+70)*sy,225*sx,span*sy,0,0,225,225);
          if(label){
            const labels=['Before','Fatal impact','Mid-collapse','Terrain impact','Settled','Persistent effects'];
            const cell=labels.indexOf(label), xx=cell%3*225,yy=Math.floor(cell/3)*247;
            storyboard.fillStyle='#101922';storyboard.fillRect(xx,yy,225,247);
            storyboard.drawImage(clip,xx,yy);
            storyboard.fillStyle='#c7f6ff';storyboard.font='11px monospace';
            storyboard.fillText(id+' · '+variant+(faction?' · '+faction.appearance.code:''),xx+5,yy+236);
            storyboard.fillText(label,xx+5,yy+246);
          }
          recorded.push(clip.toDataURL('image/jpeg',.76).split(',')[1]);
        };
        render('Before');
        const debrisKeys=['quadDebris','heavyDebris','stalkerArmDebris','jackalArms','enforcerDebris'];
        const detached=Object.fromEntries(debrisKeys.filter(key=>target[key]!==undefined)
          .map(key=>[key,JSON.stringify(target[key])]));
        // The late deformation case starts with an intact surface. Only the
        // fatal-crater case uses a low-angle explosive impact on the ground.
        target.hp=1;
        const revision=terrainRevision;
        if(layout==='fatal'){
          const shot=launch(shooter,40,75,1,1);
          const groundX=x+(facing>0?37:-37);
          Object.assign(shot,{x:groundX,y:ground(groundX)-8,vx:0,vy:10,age:8});
          step(shot);
        }else{
          const shot=launch(shooter,40,75,0,1);
          Object.assign(shot,{x,y:mechBaseY(target)-160,vx:0,vy:12,age:8});
          for(let tick=0;tick<20&&step(shot);tick++){}
        }
        if(target.hp>0||(terrainRevision!==revision)!==(layout==='fatal'))
          throw Error('Wrong fatal projectile or terrain result '+id+' '+layout+' '+facing);
        if(mover&&layout==='wall'&&wreckOrigins.get(target)?.y>baseBefore-35)
          throw Error('Jump-capable target was not killed while airborne: '+id);
        const tactical=drawTacticalLabel;
        let drawnDeadLabel=false;
        drawTacticalLabel=(unit,...args)=>{drawnDeadLabel||=unit===target;return tactical(unit,...args);};
        try{render('Fatal impact');}finally{drawTacticalLabel=tactical;}
        if(drawnDeadLabel)throw Error('Destroyed unit retained its tactical armour panel');

        for(let tick=1;tick<=210;tick++){
          tickMechVisuals();tickJackalWrecks();tickDamageLabels();
          effects=effects.filter(effect=>++effect.age<effect.life);
          particles=particles.filter(part=>part.life-->0);
          for(const p of particles){p.x+=p.vx;p.y+=p.vy;p.vy+=.12;}
          const label={22:'Mid-collapse',52:'Terrain impact',110:'Settled',165:'Persistent effects'}[tick];
          if(tick===165){
            const combustion=drawWreckCombustion;
            let hullFires=0;
            drawWreckCombustion=(...args)=>{hullFires++;return combustion(...args);};
            try{render(label);}finally{drawWreckCombustion=combustion;}
            if(!hullFires)throw Error('Settled wreck has no persistent damage effects');
            if(damageLabels.some(label=>label.unit===target))throw Error('Damage label outlived its display window');
          }else if(label||tick%8===0)render(label);
          if(layout==='later'&&tick===120){
            const later=launch(shooter,40,75,1,1);
            Object.assign(later,{x,y:ground(x)-8,vx:0,vy:10,w:1,age:8});
            const settledRevision=terrainRevision;
            step(later);
            if(terrainRevision===settledRevision)throw Error('Second projectile did not excavate the settled wreck area');
          }
          if(tick===150||tick===210){
            const mask=document.createElement('canvas');mask.width=W;mask.height=H;
            const before=g, wear=drawMechWear, combustion=drawWreckCombustion, component=drawComponentCombustion;
            const flash=drawWreckFlash,dust=drawWreckLanding;
            g=mask.getContext('2d',{willReadFrequently:true});
            drawMechWear=drawWreckCombustion=drawComponentCombustion=drawWreckFlash=drawWreckLanding=()=>{};
            try{mech(target,units.indexOf(target),true);}
            finally{g=before;drawMechWear=wear;drawWreckCombustion=combustion;drawComponentCombustion=component;
              drawWreckFlash=flash;drawWreckLanding=dust;}
            const left=x-130,width=260,data=mask.getContext('2d').getImageData(left,0,width,H).data;
            const gaps=[];
            for(let xx=0;xx<width;xx++)for(let yy=H-1;yy>=0;yy--){
              if(data[(yy*width+xx)*4+3]<64)continue;
              gaps.push(ground(left+xx)-yy);break;
            }
            if(!gaps.length)throw Error('Empty wreck mask '+id);
            const gap=Math.min(...gaps);
            const collapse=mechanicalWrecks.get(target);
            const core=collapse?.parts.find(part=>part.role==='hull');
            if(!core?.rest)throw Error('No articulated hull pose '+id);
            const y=wreckSettling.get(core)?.y;
            const support=core.footprint(core.rest.angle);
            const clearance=support.map(([dx,dy])=>ground(core.rest.x+dx)-y-dy);
            const bearing=wreckBearing(ground,support,core.rest.x);
            const vertical=support.map(([,dy])=>dy);
            const torsoHeight=Math.max(...vertical)-Math.min(...vertical);
            const standingHeight=player?mechSpriteHeight:(id==='stalker'?stalkerHeight:
              id==='jackal'?jackalHeight:siegeSpecs[id]?.height??heavyMechs[id]?.height??110);
            const pivotGap=core.rest.y-y;
            const movingAfterCrater=layout==='later'&&tick<210;

            const flags=[];
            if(!Number.isFinite(y)||(!movingAfterCrater&&
                (Math.min(...clearance)<-0.5||pivotGap>6||bearing.contacts<2||!bearing.balanced&&bearing.coverage<.14)))
              flags.push('unsupported, airborne or buried torso');
            if(torsoHeight>standingHeight*.77)flags.push('standing torso silhouette');
            const foldedLegs=collapse.parts.filter(part=>part.role==='limb'&&
              part.rest&&(part.peakTurn>.32||reducedWindMotion.matches)&&
              Math.abs(part.rest.x-(collapse.x+collapse.facing*part.x))>4).length;
            if(foldedLegs<2)flags.push('collapse lacks independently rotated components');
            const detachedCount=collapse.parts.filter(part=>part.role!=='hull'&&part.rest&&wreckSettling.get(part)).length;
            if(detachedCount<2)flags.push('missing independent collapsed components');
            const sorted=gaps.toSorted((a,b)=>a-b);
            deathField.push({tick,closestGap:Math.round(gap*10)/10,
              medianGap:Math.round(sorted[Math.floor(sorted.length/2)]*10)/10,columns:gaps.length,
              torsoHeight:Math.round(torsoHeight*10)/10,bearing,detachedCount,foldedLegs,flags});
          }
        }
        if(Object.entries(detached).some(([key,record])=>record!==JSON.stringify(target[key])))
          throw Error('Detached component records changed '+id);
        result.push({layout,facing,faction:faction?.id??null,vacuum,gravity:environmentDefinitions[biome].gravity,
          reduced:reducedWindMotion.matches,checks:deathField,crater:Math.round((ground(x)-baseBefore)*10)/10});
        evidence.push({variant,board:board.toDataURL('image/jpeg',.83).split(',')[1],recorded});
      }
      reducedWindMotion=undefined;
      return {result,evidence};
    },{id,index});
    assert.equal(new Set(cases.result.map(scenario=>scenario.faction)).size,index<6?1:4);
    console.log('WRECK_MATRIX '+JSON.stringify({id,cases:cases.result}));
    for(const {variant,board,recorded} of cases.evidence){
      const name=id+'-'+variant;
      fs.writeFileSync(path.join(output,name+'-contact-sheet.jpg'),Buffer.from(board,'base64'));
      for(const [index,frame] of recorded.entries())
        fs.writeFileSync(path.join(output,name+'-frame-'+String(index).padStart(3,'0')+'.jpg'),Buffer.from(frame,'base64'));
    }
    if(process.env.IRON_ORBIT_WRECK_BASELINE!=='1'){
      for(const scenario of cases.result)for(const check of scenario.checks)
        assert.ok(check.flags.length===0&&check.closestGap>=-6&&check.closestGap<=7,JSON.stringify({id,layout:scenario.layout,facing:scenario.facing,check}));
    }
    }catch(error){console.error(id,error);failures.push(error);}
  }
  if(failures.length)throw new AggregateError(failures,'Destruction contact fixture failures');
  await exerciseCommandAircraftWithdrawal(page);
}

async function exerciseCommandAircraftWithdrawal(page){
  const victories=await page.evaluate(()=>{
    const results=[];
    for(const operation of ['campaign','arcade'])for(const phase of ['approach','hover','attack','departure']){
      leaveMatch();$('mode').value=operation;
      if(operation==='campaign'){
        startLegacyCampaignFixture();round=campaignFortressChapter(campaign.length);
        $('map').value=campaignMissionWorld(round);
      }else{startArcade();round=5;}
      deploy(true,operation);cancelAI();windWarning=0;
      const player=units[0],craft=spawnCombatAircraft(phase==='hover'?'viper':'talon',battleProfile,W);
      Object.assign(craft,{x:phase==='approach'?W+17:phase==='departure'?180:550,y:170});
      const originalX=craft.x,hp=player.hp;
      aircraftSupport.active=craft;
      if(phase!=='hover')aircraftAction={unit:craft,phase:phase==='attack'?'attack':'flight',
        to:phase==='departure'?-130:440,departing:phase==='departure',tick:5,
        projectile:phase==='attack'?{x:player.x,y:ground(player.x)-60,vx:0,vy:14}:null};
      busy=Boolean(aircraftAction);
      missionState.commandUnlocked=true;missionState.health.command=1;
      const command=fortressStructures().find(part=>part.id==='command');
      damageFortress(player,command.x,ground(command.x),part=>({
        amount:part.id==='command'?100:0,direct:true
      }));
      if(missionOutcome()!=='victory'||aircraftAction)throw Error('Combat remained active: '+phase);
      finish();
      if(!over||!fortressVictoryAnimating()||craft.x!==originalX||!fortressAircraftWithdrawal)
        throw Error('Withdrawal or fortress cinematic failed to start: '+phase);
      const paint=drawAircraftBody;
      let rendered=0;
      drawAircraftBody=(...args)=>{rendered++;return paint(...args);};
      try{draw();}finally{drawAircraftBody=paint;}
      if(!rendered)throw Error('Surviving aircraft disappeared: '+phase);
      for(let tick=0;tick<260;tick++)tickFortressAircraftWithdrawal();
      if(fortressAircraftWithdrawal||!(craft.x<0||craft.x>W)||player.hp!==hp||aircraftSupport.wrecks.length||beginAircraftTurn(()=>0))
        throw Error('Aircraft failed to depart harmlessly: '+phase);
      results.push(operation+' '+phase);
    }
    leaveMatch();$('mode').value='arcade';startArcade();round=5;deploy(true,'arcade');
    cancelAI();windWarning=0;
    const pilot=units[0],command=fortressStructures().find(part=>part.id==='command');
    missionState.commandUnlocked=true;missionState.health.command=1;
    const bomber=spawnCombatAircraft('harbinger',battleProfile,W);
    Object.assign(bomber,{x:command.x,y:135,hp:1,legs:1});
    aircraftSupport.active=bomber;pilot.orbitalCharge=100;
    if(!launchOrbital(command.x))throw Error('Could not authorize the fortress orbital fixture');
    for(let tick=0;tick<orbital.impactVisual;tick++)tickOrbital();
    if(missionOutcome()!=='victory'||fortressAircraftWithdrawal||
       !aircraftSupport.wrecks.some(wreck=>wreck.aircraftId==='harbinger'&&wreck.salvagePilot===0))
      throw Error('The fatal strike lost simultaneous aircraft destruction or salvage');
    return results;
  });
  assert.equal(victories.length,8);
  console.log('Fortress cinematic and visible aircraft withdrawal passed for '+victories.join(', '));
}


async function exerciseFactionInsignias(page,size){
  const marks=await page.evaluate(()=>{
    const sheet=document.createElement('canvas');
    sheet.width=340;sheet.height=98;
    const ctx=sheet.getContext('2d');
    ctx.fillStyle='#0e1827';ctx.fillRect(0,0,sheet.width,sheet.height);
    const names=[];
    for(const [index,{id,palette}] of expansionFactionBlueprints.entries()){
      if(!Object.hasOwn(liveryInsignias,id))throw Error('Missing insignia '+id);
      const faction=phase3Forces.faction(id);
      const marker=strategyInsignia(id);
      const pixels=marker.getContext('2d').getImageData(0,0,marker.width,marker.height).data;
      if(pixels[3]!==0||!pixels.some((value,i)=>i%4===3&&value>225))throw Error('Invalid alpha mask '+id);
      const x=10+index*66;
      ctx.save();ctx.translate(x,8);ctx.scale(2,2);drawFactionInsignia(ctx,faction,palette.primary);ctx.restore();
      ctx.drawImage(marker,x+15,58,18,18);
      ctx.fillStyle='#edf4fc';ctx.font='12px monospace';ctx.fillText(faction.appearance.code,x+17,90);
      names.push(id);
    }
    return {names,jpeg:sheet.toDataURL('image/jpeg',.90).split(',')[1]};
  });
  assert.equal(marks.names.length,5);
  fs.writeFileSync(path.join(output,'faction-approved-'+size.width+'x'+size.height+'.jpg'),Buffer.from(marks.jpeg,'base64'));
  if(process.env.CI==='true')console.log('FACTION_INSIGNIA_PREVIEW '+marks.jpeg);
}

async function exerciseFactionLiveries(page,size,runGroup=(_name,action)=>action(page,async()=>{})){
  const fixtures=[
    ['mechs',['stalker','jackal','enforcer','juggernaut','hellfire','spectre','scorpion','executor','leviathan']],
    ['vehicles',['scouter','rampart','barrage','thunderbolt']],
    ['aircraft',['talon','wraith','harbinger','viper']],
    ['fortress',['fortress-test']]
  ];
  for(const [group,allIds] of fixtures){
    // Each batch bounds decoded sprites, mask canvases and JPEG serialization.
    const batchSize=page?allIds.length:3;
    for(let start=0;start<allIds.length;start+=batchSize){
      const ids=allIds.slice(start,start+batchSize);
      await runGroup(group+'-'+ids[0],async (page,snapshot)=>{
    const frames=await page.evaluate(async ({group,ids,start})=>{
      const output=[];
      const makeCanvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
      const sample=(canvas,x,y,w,h,xDest,yDest)=>{
        const scaleX=C.width/W,scaleY=C.height/H;
        canvas.getContext('2d').drawImage(C,x*scaleX,y*scaleY,w*scaleX,h*scaleY,xDest,yDest,w,h);
      };
      const caption=(canvas,text,x,y)=>{
        const ctx=canvas.getContext('2d');
        ctx.font='bold 12px monospace';ctx.fillStyle='#f2fafc';ctx.fillText(text,x,y);
      };
      const drawWithoutLabels=()=>{
        const labels=[healthHUD,drawCombatAircraftStatus,drawFortressStatus];
        try{
          healthHUD=drawCombatAircraftStatus=drawFortressStatus=()=>{};
          draw();
        }finally{[healthHUD,drawCombatAircraftStatus,drawFortressStatus]=labels;}
      };
      const environments=['Highlands','Ruined city','Desert','Frozen','Lunar frontier'];
      for(const [index,id] of ids.entries()){
        try{
          $('map').value=environments[(start+index)%environments.length];
          deploy(false,group==='fortress'?id:group==='mechs'&&id!=='enforcer'?id+'-test':group==='vehicles'?'ground-test':'scorpion-test');
          cancelAI();
          while(battleAssetsPending)await new Promise(requestAnimationFrame);
          const [player,opponent]=units;
          await Promise.all([player,opponent].flatMap(unit=>unit?battleChassisAssets(unit.t).map(asset=>asset.ready):[]));
          if(group==='mechs'&&id==='enforcer')await loadEnemyArt(id);
          if(group==='aircraft'){
            preloadCombatAircraft(id);
            const pieces=[id+'-body',id+'-wreck',id==='viper'?'viper-rotor':'engine-exhaust'];
            await Promise.all(pieces.map(layer=>imageReady.get(combatAircraftImage(layer))));
          }
          if(group==='vehicles'){
            const spec=groundVehicles[id];
            const parts=[spec.base,...spec.extra,...spec.wheels.map((_,index)=>'wheel'+index)];
            if(id!=='barrage')parts.push('wreck');
            const images=parts.map(part=>loadGroundImage(id,part));
            if(spec.legs)images.push(loadGroundImage('shared','leg'));
            await Promise.all(images.map(image=>imageReady.get(image)));
          }
          const fortress=group==='fortress',tileW=fortress?750:178;
          const tileH=fortress?190:group==='mechs'?205:group==='aircraft'?146:109;
          const columns=fortress?3:6;
          const baseUnit=structuredClone(units[1]);
          if(group==='aircraft'){units=[units[0]];terrain.fill(393);terrainRevision++;}
          if(fortress)draw();
          const sheet=makeCanvas(tileW*columns,(tileH+19)*phase3Forces.factions.length), out=sheet.getContext('2d');
          out.fillStyle='#0a1723';out.fillRect(0,0,sheet.width,sheet.height);
          const detailW=230,detailH=156;
          const detailSheets=new Map(fortress?fortressStructures().map(part=>{
            const sheet=makeCanvas(detailW*3,(detailH+19)*phase3Forces.factions.length);
            const ctx=sheet.getContext('2d');
            ctx.fillStyle='#0a1723';ctx.fillRect(0,0,sheet.width,sheet.height);
            return [part,sheet];
          }):[]);
          for(const [row,faction] of phase3Forces.factions.entries()){
            for(let stage=0;stage<columns;stage++){
              const facing=stage>=3?1:-1,damage=stage%3,x=690;
              let unit;
              if(group==='aircraft'){
                unit=spawnCombatAircraft(id,battleProfile,W,faction.id,facing);
                Object.assign(unit,{x,y:186,legs:1});
                aircraftSupport.active=damage===2?null:unit;
                if(damage===1)unit.hp=Math.ceil(unit.max*.35);
                aircraftSupport.wrecks=damage===2?[{aircraftId:id,factionId:faction.id,
                  fromX:x,fromY:186,x,facing,ticks:combatAircraft[id].crash[0]+20}]:[];
              }else if(fortress){
                units[1].factionId=faction.id;
                for(const part of fortressStructures()){
                  const max=fortressMaxHealth(part);
                  missionState.health[part.id]=damage===0?max:damage===1?Math.ceil(max*.40):0;
                }
              }else{
                unit=Object.assign(structuredClone(baseUnit),{x,angle:facing===1?20:160,facing,factionId:faction.id,ai:true});
                if(group==='mechs'&&id==='enforcer')Object.assign(unit,{enemyUnitId:id,t:2,ammo:[999,2]});
                if(group==='vehicles'){
                  configureGroundOpponent(unit,id);
                  unit.factionId=faction.id;
                  prepareGroundVehicles([unit],true);
                }
                unit.hp=unit.max;
                units=[units[0],unit];
                terrain.fill(393);terrainRevision++;
                effects=[];particles=[];damageLabels=[];
                mechVisualTick+=120;
                draw();
                if(damage===1 && group==='mechs'){
                  if(id==='enforcer')enforcerShieldDamage(unit,60,x+facing*33,ground(x)-52);
                  unit.hp=Math.ceil(unit.max*.35);
                  const height=siegeMech(unit)?80:36;
                  applyComponentDamage(unit,unit.max,x+23,ground(x)-height,true);
                  if(unit.hp<=0)throw Error('Damaged fixture became a wreck: '+id);
                }
                if(damage===1 && group==='vehicles')unit.hp=Math.ceil(unit.max*.35);
                if(damage===2){
                  applyMechHitPoints(unit,unit.hp);
                  draw();
                  if(group==='vehicles')for(let age=0;age<groundVehicles[id].deathTicks+1;age++)tickGroundVehicles();
                  for(let age=0;age<5;age++){mechVisualTick+=30;draw();}
                  effects=[];particles=[];
                }
              }
              drawWithoutLabels();
              const bottom=ground(x);
              const y=fortress?H-220:group==='aircraft'?damage===2?bottom-93:104:bottom-tileH+19;
              const captionText=faction.appearance.code+' '+(fortress?'':facing===1?'R ':'L ')+['intact','damaged','wreck'][damage];
              sample(sheet,fortress?W-tileW-10:x-tileW/2,y,tileW,tileH,stage*tileW,row*(tileH+19));
              caption(sheet,captionText,stage*tileW+4,row*(tileH+19)+tileH+13);
              for(const [part,detail] of detailSheets){
                const art=fortressComponentArt(part,damage!==2);
                const frame=fortressFrame(part,damage===2?art:null);
                const left=clamp(frame.x+(frame.width-detailW)/2,0,W-detailW);
                const top=clamp(frame.y+frame.height-detailH+19,0,H-detailH);
                const dx=stage*detailW,dy=row*(detailH+19);
                sample(detail,left,top,detailW,detailH,dx,dy);
                caption(detail,captionText,dx+4,dy+detailH+13);
              }
            }
          }
          const addSheet=(name,frame)=>{
            output.push([name,frame.toDataURL('image/jpeg',.88).split(',')[1]]);
            frame.width=0;
          };
          addSheet(id,sheet);
          for(const [part,detail] of detailSheets)addSheet('fortress-'+part.id,detail);
        }catch(error){throw Error('Faction render for '+id+': '+(error.stack??String(error)),{cause:error});}
      }
      return output;
    },{group,ids,start});
    for(const [id,frame] of frames){
      fs.writeFileSync(path.join(output,'livery-'+id+'.jpg'),Buffer.from(frame,'base64'));
    }
      await snapshot(page,'livery-'+group);
      if(group==='fortress')await exerciseFactionLiveryChecks(page,size);
      });
    }
  }
}

async function exerciseFactionLiveryChecks(page,size){
  const replacement=await page.evaluate(async()=>{
    await Promise.all(['hellfire','spectre','scorpion','juggernaut'].map(loadEnemyArt));
    const frames=[
      ['hellfire','hull',heavyImages.get('hellfire0'),[638,425,319,425]],
      ['hellfire','limb',heavyImages.get('hellfire3'),[0,425,319,425]],
      ['spectre','quadruped',quadImages.get('spectre'),quadRig.spectre.body.slice(0,4)],
      ['scorpion','quadruped',quadImages.get('scorpion'),quadRig.scorpion.body.slice(0,4)],
      ['scorpion','quadruped',quadImages.get('scorpion'),quadRig.scorpion.bodyLeft.slice(0,4)]
    ];
    return frames.map(([profile,mask,image,rect])=>{
      if(!image?.naturalWidth||!rect)throw Error('Missing armor fixture '+profile+'/'+mask);
      const faction=phase3Forces.faction('obsidian-syndicate');
      const painted=liveryOverlay(image,rect,mask,faction,profile).canvas;
      const {width:w,height:h}=painted;
      const source=Object.assign(document.createElement('canvas'),{width:w,height:h});
      const ctx=source.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(image,...rect,0,0,w,h);
      // Compare the same canvas rasterization and premultiplied alpha round trip.
      const reference=ctx.getImageData(0,0,w,h);
      ctx.clearRect(0,0,w,h);
      ctx.putImageData(reference,0,0);
      const original=ctx.getImageData(0,0,w,h).data;
      const pixels=painted.getContext('2d').getImageData(0,0,w,h).data;
      const imprints=armorInsigniaRegistration(profile,mask,rect)??[];
      let selected=0,recoloured=0,bare=0,bareUnchanged=0,alphaStable=true;
      for(let p=0;p<pixels.length;p+=4){
        alphaStable&&=original[p+3]===pixels[p+3];
        const u=(p/4%w+.5)/w,v=(Math.floor(p/4/w)+.5)/h;
        const r=original[p],g=original[p+1],b=original[p+2];
        if(original[p+3]>225&&armorPigment(r,g,b)&&!protectedArmorDetails(profile,mask,rect,u,v,r,g,b)){
          selected++;
          if(pixels[p+2]>pixels[p])recoloured++;
        }else if(original[p+3]>=225&&r>40&&Math.max(r,g,b)-Math.min(r,g,b)<30&&
          !imprints.some(([cx,cy,sw,sh,,rw,rh])=>Math.abs(u-cx)<Math.max(sw,rw??0)&&Math.abs(v-cy)<Math.max(sh,rh??0))){
          bare++;
          if(r===pixels[p]&&g===pixels[p+1]&&b===pixels[p+2])bareUnchanged++;
        }
      }
      return {profile,mask,selected,recoloured,bare,bareUnchanged,alphaStable};
    });
  });
  for(const sample of replacement){
    assert.ok(sample.alphaStable&&sample.selected>200&&sample.recoloured/sample.selected>.95,
      'Source armour replacement: '+JSON.stringify(sample));
    assert.ok(sample.bare>100&&sample.bareUnchanged/sample.bare>.90,
      'Base alloy and hardware remain visible: '+JSON.stringify(sample));
  }
  console.log('LIVERY_REPLACEMENT '+JSON.stringify(replacement));
  const panelChecks=await page.evaluate(()=>{
    terrain.fill(391);terrainRevision++;
    const owner=units[0];
    const validate=(identity,key,action)=>{
      const strokes=[],texts=[],icons=[];
      const drawPoly=poly,fillText=g.fillText,drawMark=drawFactionInsignia;
      const labels=tacticalLabelBounds.slice();
      try{
        tacticalLabelBounds.length=0;
        poly=(points,fill,stroke)=>{strokes.push({points,stroke});return drawPoly(points,fill,stroke);};
        drawFactionInsignia=(ctx,faction,color)=>{icons.push({id:faction.id,color});return drawMark(ctx,faction,color);};
        g.fillText=function(text,x,y,...args){
          texts.push({text,color:this.fillStyle});
          return fillText.call(this,text,x,y,...args);
        };
        action();
        const record=tacticalLabelBounds.find(box=>box.owner===key);
        if(!record)throw Error('Expected tactical label '+identity);
        if(strokes[0]?.points.length!==11)throw Error('Missing complete contour and pointer '+identity);
        return {stroke:strokes[0].stroke,texts,icons,record:{width:record.width,height:record.height}};
      }finally{
        poly=drawPoly;g.fillText=fillText;drawFactionInsignia=drawMark;
        tacticalLabelBounds.splice(0,tacticalLabelBounds.length,...labels);
      }
    };
    const results=[];
    for(const faction of phase3Forces.factions){
      const host={...owner,ai:true,factionId:faction.id,x:570};
      const style=factionHudStyle(faction.id);
      const mech=validate(faction.id,host,()=>healthHUD(host,1));
      const compact=validate(faction.id,host,()=>drawTacticalLabel(host,570,255,'COMMAND · VULNERABLE',
        13,100,false,false,false,'',true,faction.id));
      for(const panel of [mech,compact]){
        if(panel.stroke!==style.color)throw Error('Incorrect outline for '+faction.id);
        if(panel.icons.length!==1||panel.icons[0].id!==faction.id||panel.icons[0].color!==style.color||
          panel.texts.some(text=>text.text.includes('HOSTILE')))throw Error('Incorrect faction name line for '+faction.id);
      }
      if(compact.record.height!==tacticalLabelHeight||mech.record.height>=mechLabelHeight||
        !compact.texts.some(text=>text.text.includes('VULNERABLE')&&text.color==='#ffb2b9'))
        throw Error('Changed layout or vulnerability warning');
      results.push(faction.id);
    }
    const leviathan={...owner,ai:true,enemyUnitId:'leviathan',factionId:'crimson-dominion',x:560};
    const boss=validate('leviathan',leviathan,()=>healthHUD(leviathan,1));
    if(!boss.texts.some(text=>text.text==='LEVIATHAN'&&text.color==='#ffffff'))
      throw Error('Missing white name for the unprefixed Leviathan chassis');
    const player=validate('player',owner,()=>healthHUD(owner,0));
    if(!['#ffd19a','#c09b60'].includes(player.stroke))throw Error('Changed player gold outline');
    return results;
  });
  assert.equal(panelChecks.length,await page.evaluate(()=>phase3Forces.factions.length));
  const perf=await page.evaluate(()=>{
    $('map').value='Highlands';
    deploy(false,'scorpion-test');cancelAI();resetAtmosphere();
    const unit=units[1], player=units[0], faction=unit.factionId;
    terrain.fill(390);terrainRevision++;
    const render=(id,participant=unit)=>{
      participant.factionId=id;
      mech(participant,1,true);
    };
    const measure=id=>{
      const start=performance.now();
      for(let i=0;i<400;i++)render(id);
      return (performance.now()-start)/400;
    };
    render(faction);
    const before=liveryCacheStats();
    render(faction,player);
    delete player.factionId;
    if(liveryCacheStats().builds!==before.builds)throw Error('Player artwork received a faction overlay');
    const rawMs=measure(null),paintedMs=measure(faction),cache=liveryCacheStats();
    if(cache.bytes>cache.limit||cache.builds<=0||cache.builds!==before.builds)throw Error('Livery cache failed reuse or memory bounds');
    units[1].factionId='helix-coalition';
    units[1].x=720;
    units.push({...unit,x:470,factionId:'crimson-dominion',angle:155});
    draw();
    return {rawMs,paintedMs,cache};
  });
  await page.screenshot({path:path.join(output,'livery-rivals-'+size.width+'.png')});
  await page.evaluate(()=>{
    biome='Lunar frontier';requestEnvironmentMaterials(biome);draw();
  });
  await page.waitForFunction(()=>environmentArt[biome]?.background?.image?.naturalWidth>0);
  await page.screenshot({path:path.join(output,'livery-rivals-dark-'+size.width+'.png')});

  const factions=await page.evaluate(()=>phase3Forces.factions.map(faction=>faction.id));
  for(const faction of factions){
    const preview=await page.evaluate(async faction=>{
      deploy(false,'fortress-test');cancelAI();resetAtmosphere();
      while(battleAssetsPending)await new Promise(requestAnimationFrame);
      units[1].factionId=faction;
      const part=fortressStructures().find(entry=>entry.id==='command');
      units[0].x=110;
      const aircraft=spawnCombatAircraft('viper',battleProfile,W,faction);
      Object.assign(aircraft,{x:240,y:205,legs:1});
      preloadCombatAircraft(aircraft.aircraftId);
      await imageReady.get(combatAircraftImage('viper-body'));
      aircraftSupport.active=aircraft;
      prepareTacticalLabels(units);
      draw();
      const outline=tacticalLabelBounds.find(box=>box.owner===part);
      if(!outline||outline.y<0||outline.x<0||outline.x+outline.width>W||outline.height!==tacticalLabelHeight)
        throw Error('Fortress command window clipped for '+faction);
      const labels=tacticalLabelBounds.filter(box=>fortressStructures().includes(box.owner));
      for(const [index,label] of labels.entries()){
        if(label.x<0||label.x+label.width>W||label.y<0||label.y+label.height>H)
          throw Error('Fortress label leaves the battlefield for '+faction);
        for(const earlier of labels.slice(0,index)){
          const width=Math.max(0,Math.min(label.x+label.width,earlier.x+earlier.width)-Math.max(label.x,earlier.x));
          const height=Math.max(0,Math.min(label.y+label.height,earlier.y+earlier.height)-Math.max(label.y,earlier.y));
          if(width*height>label.width*label.height*.22&&label.opacity>.66)
            throw Error('Fortress label overlap was not faded for '+faction);
        }
      }
      const preview=document.createElement('canvas');
      preview.width=1000;preview.height=Math.round(H*1000/W);
      preview.getContext('2d').drawImage(C,0,0,preview.width,preview.height);
      const fabric=document.createElement('canvas');
      fabric.width=400;fabric.height=160;
      const cloth=fabric.getContext('2d');
      const frame=fortressFrame(part),sx=C.width/W,sy=C.height/H;
      cloth.drawImage(C,(frame.x+frame.width*.42)*sx,(frame.y+frame.height*.33)*sy,
        frame.width*.18*sx,frame.height*.60*sy,8,6,180,148);
      const layer=foundationCache.layer;
      cloth.drawImage(layer,layer.width*.43,layer.height*.15,layer.width*.14,layer.height*.72,202,6,190,148);
      return {hud:preview.toDataURL('image/jpeg',.67).split(',')[1],
        banners:fabric.toDataURL('image/jpeg',.80).split(',')[1]};
    },faction);
    fs.writeFileSync(path.join(output,'livery-banners-'+faction+'.jpg'),Buffer.from(preview.banners,'base64'));
    fs.writeFileSync(path.join(output,'livery-hud-'+faction+'.jpg'),Buffer.from(preview.hud,'base64'));
    await page.screenshot({path:path.join(output,'faction-hud-'+faction+'.png')});
  }
  console.log('LIVERY_BENCHMARK '+JSON.stringify({size,...perf}));
}

async function exerciseShieldAttacks(page,size){
  for(const operation of ['campaign','arcade','fortress']){
    await page.evaluate(operation=>{
      if(inMatch)leaveMatch();
      $('mode').value=operation==='arcade'?'arcade':'campaign';
      if(operation==='campaign')startLegacyCampaignFixture();
      else if(operation==='arcade')startArcade();
      else deploy(false,'fortress');
    },operation);
    await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!busy);
    const frames=await page.evaluate(operation=>{
      const check=(condition,message)=>{if(!condition)throw Error(operation+': '+message);};
      const shotFrames={};
      const capture=name=>{
        draw();
        shotFrames[name]=C.toDataURL('image/png').split(',')[1];
      };
      const readHUD=()=>{
        let label='';
        const fillText=g.fillText;
        g.fillText=function(text,...args){label=text;return fillText.call(this,text,...args);};
        try{drawPlayerShieldStatus(units[0]);}finally{g.fillText=fillText;}
        return label;
      };
      cancelAI();
      combatComputer.clear();
      const lines=[];
      const announce=combatComputer.shield;
      combatComputer.shield=(line,...args)=>{lines.push(line);announce(line,...args);};
      try{
        let player=units[0];
        if(operation!=='fortress'){
          // Keep the swept approach clear across random Arcade biomes and formations.
          terrain.fill(420);
          player.x=190;
          units.slice(1).forEach((unit,index)=>{unit.x=380+index*110;});
        }
        player.equipment.shield=1;
        check(activateEquipment(player,'shield')&&readHUD()==='SHIELD 100%','initial shield label');
        const startHP=player.hp;
        const strength=()=>energyShieldStrength(player);
        const damageAreaY=()=>ground(player.x)-25*mechScale(player);
        const directShot=shot=>{
          const y=ground(player.x)-mechSpriteHeight*.35*mechScale(player);
          Object.assign(shot,{x:player.x+85,y,vx:-95,vy:0,age:1,airGravity:0});
          const contact=traceProjectile({x:player.x-10,y,age:2},shot.x,shot.y,
            shot.aircraft??units[turn],collisionBodies());
          check(contact?.unit===player,'swept shot intersects the player hull');
          check(!step(shot),'real projectile resolves on impact');
        };
        const groundShot=(actor,options={})=>{
          turn=units.indexOf(actor);
          const shot=options.defenseId?{w:0,slot:0,defenseId:options.defenseId}:
            launch(actor,150,55,0,-1,options.member??0);
          if(actor.vehicleId==='barrage')shotVisuals.set(shot,{member:options.member??0});
          if(options.splash)impact({...shot,x:player.x+4,y:damageAreaY()});
          else directShot(shot);
        };
        const airRun=actor=>{
          const originalFinish=finish;
          let completed=false;
          // Leave the production projectile and aircraft impact state machine in control.
          // Isolate the next scheduled ground turn from this set of independent attacks.
          finish=()=>{completed=true;};
          try{
            const action={unit:actor,tick:0,standalone:true};
            aircraftAction=action;
            const shot={aircraft:actor,kind:actor.aircraftId==='viper'?'rocket':'gun',facing:-1};
            const y=ground(player.x)-mechSpriteHeight*.35*mechScale(player);
            action.projectile=Object.assign(shot,{x:player.x+85,y,vx:-95,vy:0,age:1,airGravity:0});
            if(actor.aircraftId==='viper'){
              actor.facing=1;
              action.phase='turn';
              for(let frame=0;frame<24&&action.phase==='turn';frame++)tickAircraftAction();
              check(actor.facing===shot.facing&&action.phase==='attack','Viper turns before firing');
            }else startAircraftAttack(action,combatAircraft[actor.aircraftId]);
            const before=strength();
            tickAircraftAction();
            check(action.phase==='impact'&&strength()===before,'aircraft does not spend a charge between impacts');
            for(let frame=0;frame<14&&aircraftAction;frame++)tickAircraftAction();
            check(completed&&!aircraftAction,'aircraft action completes');
          }finally{finish=originalFinish;}
        };

        if(operation==='fortress'){
          const turret=units[1];
          const ids=fortressStructures().filter(part=>part.attack).map(part=>part.id);
          check(ids.length===3,'three fortress weapons are present');
          const attacks=[...ids,...ids];
          for(const [index,id] of attacks.entries()){
            groundShot(turret,{defenseId:id,splash:index===1});
            settleEquipmentAttack();
            check(player.hp===startHP&&(player.energyShield?.step??6)===index+1,id+' spends one charge');
          }
          for(const id of ids){
            player.hp=startHP;
            groundShot(turret,{defenseId:id});
            check(player.hp<startHP,id+' damages armour after shield collapse');
          }
          return shotFrames;
        }

        // Verify a partly used shield through the real checkpoint API.
        const enemy=units[1];
        groundShot(enemy);
        settleEquipmentAttack();
        check(player.energyShield.step===1&&player.hp===startHP,'mech direct hit at full strength');
        turn=0;
        check(saveCheckpoint()&&applyCheckpoint(readCheckpoint()),'partial shield checkpoint round trip');
        player=units[0];
        check(readHUD()==='SHIELD 83%'&&lines.length===2,'reload retains stage without replaying it');
        const restored=units.slice();
        const mech=restored[1];
        mech.factionId='obsidian-syndicate';
        const vehicleIDs=groundVehicleIds;
        const vehicles=vehicleIDs.map((id,index)=>{
          const unit={...mech,x:Math.min(W-85,player.x+200+index*90)};
          delete unit.enemyUnitId;
          configureGroundOpponent(unit,id);
          return unit;
        });
        units=[player,mech,...vehicles];
        const viper=spawnCombatAircraft('viper',battleProfile,W,'crimson-dominion');
        const verifyExempt=()=>{
          const before=strength(),count=lines.length;
          for(const vehicle of vehicles){
            hazardVisualTick++;
            const count=vehicle.vehicleId==='barrage'?12:1;
            for(let member=0;member<count;member++)groundShot(vehicle,{member,splash:member===1});
            settleEquipmentAttack();
            check(shieldVisuals.get(player).ripples.at(-1).tick===hazardVisualTick,vehicle.vehicleId+' renders an impact');
          }
          hazardVisualTick++;
          airRun(viper);
          check(shieldVisuals.get(player).ripples.at(-1).tick===hazardVisualTick,'Viper renders an impact');
          check(strength()===before&&lines.length===count&&player.hp===startHP,'exempt attacks preserve armour, shield stage and voice silence');
        };
        verifyExempt();
        capture('shield-exempt-viper');
        for(const [index,id] of ['talon','wraith','harbinger'].entries()){
          airRun(spawnCombatAircraft(id,battleProfile,W,'crimson-dominion'));
          check(player.energyShield.step===index+2&&player.hp===startHP,id+' spends one charge with no armour damage');
        }
        const changed=['SHIELD 100%','SHIELD 83%','SHIELD 67%','SHIELD 50%','SHIELD 33%','SHIELD 17%'];
        check(readHUD()===changed[4],'HUD follows fractional strength');
        groundShot(mech,{splash:true});
        settleEquipmentAttack();
        check(readHUD()===changed[5]&&player.hp===startHP,'mech splash at low strength');
        verifyExempt();
        hazardVisualTick++;
        groundShot(mech);
        groundShot(mech);
        settleEquipmentAttack();
        settleEquipmentAttack();
        check(!player.energyShield&&readHUD()==='SHIELD DEPLETED','final salvo spends last charge once');
        check(shieldVisuals.get(player).ripples.length>0&&player.hp===startHP,'last impact remains visible during collapse');
        capture('shield-collapse');
        const expected=['Energy shield active.','Shield strength at eighty-three percent.',
          'Shield strength at sixty-seven percent.','Shield strength at fifty percent.',
          'Shield strength at thirty-three percent.','Shield strength at seventeen percent.','Shield offline.'];
        check(JSON.stringify(lines)===JSON.stringify(expected),'every strength change announces exactly once');

        for(const actor of [mech,...vehicles]){
          player.hp=startHP;
          groundShot(actor);
          settleEquipmentAttack();
          check(player.hp<startHP,combatUnitName(actor)+' damages armour after shield collapse');
        }
        for(const id of combatAircraftIds){
          player.hp=startHP;
          airRun(spawnCombatAircraft(id,battleProfile,W));
          check(player.hp<startHP,id+' damages armour after shield collapse');
        }
        player.hp=startHP;
        units=restored;
        turn=0;
        const candidate=equipmentRecovery({equipment:{shield:0,armour:3,systems:2,orbital:2}},()=>0);
        deliverScavengerRecovery({pilot:0,route:[{cargo:{equipment:candidate,armour:0}}]});
        check(candidate==='shield'&&equipmentQuantity(player,'shield')===1,'scavenger docking delivers shield equipment');
        check(activateEquipment(player,'shield')&&readHUD()===changed[0],'recovered shield activates at full strength');
        return shotFrames;
      }finally{combatComputer.shield=announce;}
    },operation);
    for(const [name,frame] of Object.entries(frames))
      fs.writeFileSync(path.join(output,name+'-'+operation+'-'+size.width+'.png'),Buffer.from(frame,'base64'));
    console.log('Player shield checked in '+operation+' at '+size.width+'×'+size.height);
  }
}


async function exerciseVanguardPower(page,size){
  for(const [operation,environment] of [['campaign','Desert'],['arcade','Frozen']]){
    await page.evaluate(operation=>{
      if(inMatch)leaveMatch();
      $('chassis').value='0';
      $('mode').value=operation;
      if(operation==='campaign')startLegacyCampaignFixture();
      else startArcade();
    },operation);
    await page.waitForFunction(()=>inMatch&&!windWarning&&!busy&&!groundDeploymentPending());
    const before=await page.evaluate(environment=>{
      biome=environment;
      if(mode==='arcade')arcade.recent[arcade.recent.length-1]=biome;
      gravity=biomeGravity(biome);
      wind=-4*projectileTuning.windStep;
      terrain.fill(417);
      terrainRevision++;
      units[0].x=175;
      for(let i=1;i<units.length;i++)units[i].x=660+70*i;
      const player=units[0];
      player.power=92;
      player.angle=47;
      sync(0);
      const muzzle=mount(player);
      window.powerRecoveryLines=[];
      window.jumpReadiness=[];
      window.originalPowerVoice=combatComputer.tactical;
      combatComputer.tactical=(key,line,...args)=>{
        if(key.startsWith('player-power-restored'))powerRecoveryLines.push(line);
        if(key.startsWith('vanguard-jump-ready'))jumpReadiness.push([line,$('vanguardJump')?.dataset.ready]);
        originalPowerVoice(key,line,...args);
      };
      return {x:player.x,y:muzzle.y,gravity,wind,angle:player.angle};
    },environment);
    const card=page.locator('#vanguardJump');
    assert.ok(await card.isVisible());
    assert.ok(await card.isEnabled());
    assert.equal(await card.evaluate(el=>el.parentElement.nextElementSibling.querySelector('button').id),'equipmentCard');
    assert.ok(await card.evaluate(el=>el.getBoundingClientRect().right<=document.querySelector('#weaponCards').getBoundingClientRect().right));
    if(operation==='campaign')await card.tap();
    else await page.evaluate(()=>{
      for(let index=0;index<5;index++)controllerButton(5,$('combatConsole'),'combat');
      if(!vanguardJumpSelected)throw Error('RB did not select Jump');
      controllerButton(0,$('combatConsole'),'combat');
      if(shots.length)throw Error('Jump fired a shot');
    });
    await page.locator('#jumpExecute').click();
    await page.waitForFunction(()=>!busy&&vanguardAltitude(units[0])>0);
    const airborne=await page.evaluate(()=>{
      const player=units[0];
      const body=collisionBodies().find(body=>body.unit===player);
      if(!saveCheckpoint()||!applyCheckpoint(readCheckpoint()))throw Error('Airborne checkpoint failed');
      const restored=units[0];
      if(!vanguardAltitude(restored))throw Error('Airborne state was lost on load');
      return {x:restored.x,y:mount(restored).y,body:body.y,base:mechBaseY(restored),turn,power:restored.power,angle:restored.angle};
    });
    assert.equal(airborne.x,before.x);
    assert.ok(airborne.y<before.y-30&&airborne.base===airborne.body);
    assert.deepEqual([airborne.turn,airborne.power,airborne.angle],[0,92,before.angle]);
    await page.screenshot({path:path.join(output,'vanguard-jump-'+operation+'-'+size.width+'.png')});
    const damaged=await page.evaluate(()=>{
      finish();
      cancelAI();
      const player=units[0],enemy=units[turn];
      if(!enemy.ai||rotatingTurns.active!==turn)throw Error('Power fixture did not reach a hostile turn');
      player.hp=Math.ceil(player.max*.5)+1;
      impact({x:player.x,y:mechBaseY(player)-23,slot:0,w:gun(enemy,0)[4]},player);
      flushSystemsWarning();
      const before=player.powerRecoveryRound;
      if(!saveCheckpoint()||!applyCheckpoint(readCheckpoint()))throw Error('Power checkpoint failed');
      cancelAI();
      return {deadline:before,current:actorTurnClock(units[0]),max:maxFiringPower(units[0]),power:units[0].power};
    });
    assert.equal(damaged.deadline,damaged.current+3);
    assert.deepEqual([damaged.max,damaged.power],[75,92]);
    const nextPlayerTurn=()=>page.evaluate(()=>{
      cancelAI();
      do {
        const previous=turn;
        finish();
        cancelAI();
        if(turn===previous)throw Error('Turn did not advance: '+JSON.stringify(combatStallSnapshot()));
      }while(turn!==0);
    });
    await nextPlayerTurn();
    await page.waitForFunction(()=>!busy&&vanguardAltitude(units[0])===0);
    assert.equal(await card.isDisabled(),true);
    const hud=await page.evaluate(()=>{
      const indicator=$('powerInstrumentStatus');
      return {label:$('powerInstrument').querySelector('label span').textContent,status:indicator.textContent,
        fits:indicator.scrollWidth<=indicator.clientWidth};
    });
    assert.deepEqual(hud,{label:'WEAPON POWER',status:'WEAPON POWER LIMITED · 75%',fits:true});
    await page.screenshot({path:path.join(output,'vanguard-weapon-power-limited-'+operation+'-'+size.width+'.png')});
    const shot=await page.evaluate(()=>{
      const player=units[0];
      const initial=launch(player,player.angle,75,0,aimFacing(player,player.angle));
      const aim=referenceTrajectory(player,0);
      fire(0);
      const actual=shots[0];
      if(!actual)throw Error('Firing was not authorized');
      const simulated={...actual};
      advanceProjectile(simulated,wind,gravity);
      return {previous:player.previousAim.power,hud:Number($('power').max),
        reference:aim.key.power,matchingVelocity:Math.abs(actual.vx-initial.vx)<1e-9,
        wind:simulated.vx-actual.vx,gravity:simulated.vy-actual.vy,aim:player.angle};
    });
    assert.deepEqual([shot.previous,shot.hud,shot.reference,shot.matchingVelocity],[75,75,75,true]);
    assert.ok(Math.abs(shot.wind-before.wind)<1e-8&&Math.abs(shot.gravity-before.gravity)<1e-8);
    // Wait for the real shot to finish, then use the same turn settlement as the AI.
    await page.waitForFunction(()=>!shots.length&&turn!==0,null,{timeout:20000});
    await page.evaluate(()=>{cancelAI();enemyAim=null;busy=false;});
    await nextPlayerTurn();
    assert.deepEqual(await page.evaluate(()=>[maxFiringPower(units[0]),units[0].power,powerRecoveryLines.length]),[75,92,0]);
    assert.equal(await card.isDisabled(),true);
    await nextPlayerTurn();
    const restored=await page.evaluate(()=>{
      const player=units[0];
      initializeTurn();
      return {power:player.power,angle:player.angle,max:maxFiringPower(player),lines:powerRecoveryLines.slice()};
    });
    assert.deepEqual(restored,{power:92,angle:shot.aim,max:100,lines:['Weapon power restored.']});
    for(let cycle=0;cycle<4&&!await card.isEnabled();cycle++){
      await nextPlayerTurn();
      await page.waitForFunction(()=>!busy);
    }
    assert.ok(await card.isEnabled());
    assert.equal(await card.evaluate(el=>getComputedStyle(el).animationName),'vanguardJumpReady');
    assert.deepEqual(await page.evaluate(()=>{
      openPause();closePause();
      if(!saveCheckpoint()||!applyCheckpoint(readCheckpoint()))throw Error('Recharged Vanguard checkpoint failed');
      renderCards();
      return jumpReadiness;
    }),[['Jump jets ready.','true']]);
    await page.screenshot({path:path.join(output,'vanguard-power-restored-'+operation+'-'+size.width+'.png')});
    await page.evaluate(()=>{combatComputer.tactical=originalPowerVoice;});
    console.log('Vanguard jump and power recovery verified in '+operation+' at '+size.width+'×'+size.height);
  }
}


async function exerciseDirectionalParity(page,context) {
  const samples=await page.evaluate(async context=>{
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const settle=async()=>{for(let i=0;i<3;i++)await frame();};
    const navigate=navigateController, aim=adjustAim;
    const pad={id:'Directional parity test pad',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    const controls=controllerControls(controllerScope());
    const originalFocus=document.activeElement;
    const originalAngle=+$('angle').value, originalPower=+$('power').value;
    const samples=[];
    let actions=[], release=()=>{};
    function record(value){
      actions.push({value,time:performance.now()});
      if(actions.length===2)release();
    }
    navigateController=(scope,direction)=>{
      navigate(scope,direction);
      record([direction,controls.indexOf(document.activeElement)]);
    };
    adjustAim=(id,value)=>{
      aim(id,value);
      const longbow=context==='combat'&&id==='angle'&&units[turn].t===3&&!units[turn].ai;
      record([id,+$(id).value,...(longbow&&mechWeaponVisualAngle(units[turn])!==units[turn].angle?['barrel lag']:[])]);
    };
    navigator.getGamepads=()=>[pad];
    try{
      await settle();
      const run=async (direction,input,strength=1,precision=false)=>{
        if(context==='combat'){
          aim('angle',45);
          aim('power',50);
        }else (controls[1]??controls[0]).focus();
        actions=[];
        const right=input==='right-stick';
        release=()=>{
          pad.axes.fill(0);
          pad.buttons[direction]={pressed:false,value:0};
          pad.buttons[6]={pressed:false,value:0};
        };
        if(input==='dpad'||input==='both')pad.buttons[direction]={pressed:true,value:1};
        if(input!=='dpad'){
          if(direction===15)pad.axes[0]=strength;
          // Standard vertical axes use negative values for physical up.
          else pad.axes[right?3:1]=(direction===12?-1:1)*strength;
        }
        if(precision)pad.buttons[6]={pressed:true,value:1};
        const deadline=performance.now()+1600;
        while(actions.length<2&&performance.now()<deadline)await frame();
        release();
        await settle();
        samples.push({direction,input,strength,precision,actions:actions.map(item=>item.value),
          controlCount:controls.length,repeatAfter:actions[1]?.time-actions[0]?.time,
          angle:+$('angle').value,power:+$('power').value});
      };
      for(const direction of context==='combat'?[12,13]:[12,13,15]){
        for(const input of ['dpad','stick','both'])await run(direction,input);
      }
      if(context==='combat'){
        await run(12,'stick',.53);
        await run(12,'both',.53);
        await run(12,'stick',1,true);
        await run(12,'dpad',1,true);
        await run(12,'right-stick');
        await run(13,'right-stick');
      }
      return samples;
    }finally{
      release();
      navigateController=navigate;
      adjustAim=aim;
      if(context==='combat'){
        aim('angle',originalAngle);
        aim('power',originalPower);
      }
      originalFocus?.focus({preventScroll:true});
      delete navigator.getGamepads;
    }
  },context);
  for(const {direction,input,strength,precision,actions,controlCount,repeatAfter,angle,power} of samples){
    const focusStep=direction===12?-1:1;
    const combatStep=-focusStep*(precision?1:strength>.76?4:2);
    const right=input==='right-stick';
    const expected=[1,2].map(step=>context==='combat'?
      [right?'power':'angle',(right?50:45)+step*combatStep]:
      [direction,(1+step*focusStep+controlCount)%controlCount]);
    assert.deepEqual(actions,expected,context+' '+input+' direction '+direction+' with hold repeat');
    assert.ok(repeatAfter>=(context==='combat'?35:270),context+' '+input+' fired twice before the repeat delay');
    if(context==='combat')assert.equal(right?angle:power,right?45:50,'the other weapon instrument stays unchanged');
  }
}

async function exerciseOrbitalDirectionalParity(page) {
  const evidence=await page.evaluate(async()=>{
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const settle=async()=>{for(let i=0;i<4;i++)await frame();};
    const pad={id:'Orbital parity test pad',index:0,connected:true,mapping:'standard',
      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    const originalCharge=units[0].orbitalCharge;
    units[0].orbitalCharge=100;
    sync();
    $('orbitalControl').click();
    if(!orbitalAim)throw Error('Orbital parity fixture could not open targeting');
    navigator.getGamepads=()=>[pad];
    const positions=[];
    try{
      await settle();
      for(const [axis,digital,precision] of [[.5,false,false],[1,false,false],[0,true,false],[1,true,false],
          [1,false,true],[0,true,true],[1,true,true]]){
        const origin=Math.floor(W/2);
        setOrbitalTarget(origin);
        pad.axes[0]=axis;
        pad.buttons[15]={pressed:digital,value:Number(digital)};
        pad.buttons[6]={pressed:precision,value:Number(precision)};
        const start=await frame();
        let end=start;
        while(end-start<280)end=await frame();
        positions.push({distance:orbitalAim.x-origin,elapsed:end-start});
        pad.axes[0]=0;
        pad.buttons[15]={pressed:false,value:0};
        pad.buttons[6]={pressed:false,value:0};
        await settle();
      }
      return positions;
    }finally{
      delete navigator.getGamepads;
      cancelOrbitalTargeting();
      units[0].orbitalCharge=originalCharge;
      sync();
    }
  });
  const rates=evidence.map(({distance,elapsed})=>1000*distance/elapsed);
  assert.ok(rates[0]>40&&rates[0]<125,'partial stick deflection keeps fine orbital movement');
  for(const rate of rates.slice(1,4))assert.ok(rate>440&&rate<680,'full deflection follows the existing orbital speed curve');
  for(const {distance} of evidence.slice(4))assert.ok(distance>=3&&distance<=5,'precision mode moves one pixel per repeat');
}

async function exerciseAircraftCrashes(page,size) {
  const tag=size.width+'x'+size.height;
  for(const [index,id] of ['talon','wraith','harbinger','viper'].entries()){
    await page.evaluate(({id,index})=>{
      leaveMatch();
      $('mode').value='aircraft-test';
      $('aircraftSelect').value=id;
      $('map').value='Highlands';
      deploy(false,'aircraft-test');
      cancelAI();resetAtmosphere();
      terrain=Array.from({length:W},(_,x)=>370+Math.sin(x/93+index)*42);
      terrainRevision++;
      wind=index%2?.016:-.019;
      const target=spawnCombatAircraft(id,battleProfile,W);
      Object.assign(target,{x:590,y:145+index*4,facing:index%2?-1:1});
      aircraftSupport.active=target;
      if(index%2){
        target.hp=1;
        orbitalBeam={x:target.x,y:ground(target.x),age:orbital.impactVisual-1};
        tickOrbital();
        orbitalBeam=null;
      }else damageCombatAircraft(units[0],target.x,target.y,target.hp,true,40,.75);
      if(aircraftSupport.active||aircraftSupport.wrecks.length!==1)throw Error('Expected one crash for '+id);
      paused=true;
    },{id,index});
    await page.waitForFunction(id=>combatAircraftImage(id+'-body').naturalWidth>0&&combatAircraftImage(id+'-wreck').naturalWidth>0,id);
    const frame=async(stage,progress)=>{
      const position=await page.evaluate(({stage,progress})=>{
        const wreck=aircraftSupport.wrecks[0];
        const spec=combatAircraft[wreck.aircraftId],duration=spec.crash[0];
        if(stage==='descent')wreck.ticks=Math.round(duration*progress);
        else{
          const goal=duration+progress;
          for(let i=0;i<duration+240&&wreck.ticks<goal;i++)tickAircraftWrecks();
        }
        hazardVisualTick+=21;
        draw();
        const image=combatAircraftImage(wreck.aircraftId+'-wreck');
        const adjusted=aircraftWreckFooting(wreck,image,spec.width,spec.width*image.naturalHeight/image.naturalWidth);
        return {floor:adjusted.floor,ticks:wreck.ticks,max:duration+240,pending:aircraftCrashesPending(),effects:effects.length};
      },{stage,progress});
      await page.screenshot({path:path.join(output,'aircraft-'+id+'-'+stage+'-'+tag+'.png')});
      return position;
    };
    assert.equal((await frame('descent',.63)).pending,true);
    const contact=await frame('impact',7);
    const settled=await frame('wreck',240);
    assert.equal(settled.pending,false);
    assert.equal(settled.ticks,settled.max);
    assert.ok(contact.effects>0&&settled.effects<=8);
    assert.equal(settled.floor,contact.floor);
    assert.ok(await page.evaluate(id=>{
      const wreck=aircraftSupport.wrecks[0],spec=combatAircraft[id],image=combatAircraftImage(id+'-wreck');
      const height=spec.width*image.naturalHeight/image.naturalWidth;
      const old=aircraftWreckFooting(wreck,image,spec.width,height);
      for(let x=0;x<W;x++)terrain[x]+=14;
      terrainRevision++;
      const next=aircraftWreckFooting(wreck,image,spec.width,height);
      return Math.abs(next.floor-old.floor-14)<.01&&Math.abs(next.angle-old.angle)<.0001&&aircraftSupport.wrecks.length===1;
    },id),'wreck follows newly excavated support');
    await page.evaluate(()=>{paused=false;leaveMatch();});
  }
  console.log('Four rendered aircraft crashes passed with direct and orbital damage, terrain contact, bounded effects and settled wreckage at '+tag);
}

async function exerciseSpatialChart(page,size){
  const tag=size.width+'x'+size.height;
  const mount=async count=>page.evaluate(count=>{
    const panel=$('strategy'), cards=$('strategyCards');
    const irregular=[[49,42],[67,40],[47,60],[31,38],[54,21],[58,57],[40,57],[40,27],[58,27]];
    const nodes=Array.from({length:count},(_,index)=>({
      id:'fixture-'+index,title:'Survey reach '+(index+1),
      control:{owner:['crimson-dominion','helix-coalition',null][index%3],status:'Occupied'},
      activate:index!==count-1||count===9?()=>{}:null
    }));
    const locations=count===9?irregular.map(([x,y])=>({x,y})):strategySpread('galaxy',nodes);
    nodes.forEach((node,index)=>Object.assign(node,locations[index]));
    strategyChart('galaxy',nodes);
    cards.replaceChildren(...nodes.map(node=>{
      const element=strategyNode(node,strategyVisit);
      element.dataset.destination=node.id;
      element.addEventListener('focus',()=>strategyFocusLayout(element));
      return element;
    }));
    strategyPrepareLayout('galaxy',nodes,panel);
    cards.firstElementChild.focus({preventScroll:true});
    strategyDrawLayout(strategyLayout);
  },count);
  const assertNoOverlap=async count=>{
    const layout=await page.evaluate(()=>{
      const panel=$('strategy'),stage=panel.querySelector('.strategy-stage');
      const box=element=>{
        const {left,top,right,bottom}=element.getBoundingClientRect();
        return {left,top,right,bottom};
      };
      const captions=[...panel.querySelectorAll('.strategy-caption-placed')].map(box);
      const hud=[...panel.querySelectorAll('.strategy-header > *,#strategyIntel,.strategy-footer')].filter(e=>e.offsetWidth).map(box);
      const overlaps=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
      return {labelCount:captions.length,panel:box(panel),zoom:strategyLayout.zoom,
        labelsFit:captions.every((label,index)=>label.left>=1&&label.top>=1&&label.right<=innerWidth-1&&label.bottom<=innerHeight-1&&
          ![...hud,...captions.slice(0,index)].some(other=>overlaps(label,other))),
        matchesLeader:captions.length===$('strategyGeometry').querySelectorAll('.strategy-leader').length,
        wrapping:getComputedStyle(stage).width===innerWidth+'px'};
    });
    assert.ok(layout.labelsFit&&layout.matchesLeader&&layout.wrapping,JSON.stringify(layout));
    if(count<=12)assert.equal(layout.labelCount,count);
    else if(count===20)assert.ok(layout.labelCount>=3&&layout.labelCount<=count);
    else assert.ok(layout.zoom>1&&layout.labelCount>=3&&layout.labelCount<count,JSON.stringify(layout));
  };
  await page.evaluate(()=>Promise.all($('strategy').querySelector('.strategy-stage').getAnimations().map(animation=>animation.finished)));
  await assertNoOverlap(await page.locator('#strategyCards .strategy-node').count());

  await mount(9);
  for(const [key,destination] of [['ArrowRight',1],['ArrowDown',2],['ArrowLeft',3],['ArrowUp',4]]){
    await page.locator('[data-destination="fixture-0"]').focus();
    await page.keyboard.press(key);
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.destination),'fixture-'+destination);
  }
  const sample=await page.evaluate(async()=>{
    const original=navigator.getGamepads;
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const settle=async()=>{for(let i=0;i<4;i++)await frame();};
    const pad={id:'Spatial map test pad',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    navigator.getGamepads=()=>[pad];
    try{
      await settle();
      const steps=[[1,0,15],[0,1,13],[-1,0,14],[0,-1,12],[1,1],[-1,1],[-1,-1],[1,-1]];
      const results=[];
      for(const [x,y,button] of steps){
        const sources=button===undefined?['stick']:['dpad','stick'];
        for(const source of sources){
          $('strategyCards').firstElementChild.focus({preventScroll:true});
          const initial=document.activeElement;
          if(source==='dpad')pad.buttons[button]={pressed:true,value:1};
          else [pad.axes[0],pad.axes[1]]=[x*.8,y*.8];
          const until=performance.now()+900;
          while(initial===document.activeElement&&performance.now()<until)await frame();
          results.push(document.activeElement.dataset.destination);
          pad.axes.fill(0);
          if(button!==undefined)pad.buttons[button]={pressed:false,value:0};
          await settle();
        }
      }
      return results;
    }finally{
      navigator.getGamepads=original;
    }
  });
  assert.deepEqual(sample,[1,1,2,2,3,3,4,4,5,6,7,8].map(index=>'fixture-'+index));

  for(const count of [12,50,100]){
    await mount(count);
    await assertNoOverlap(count);
    const positions=await page.evaluate(()=>{
      const {points}=strategyLayout;
      const first=points.find(point=>point.available);
      const reached=new Set([first]),pending=[first];
      for(const point of pending)for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
        const next=strategyDestination(points,point,dx,dy);
        if(next&&!reached.has(next)){reached.add(next);pending.push(next);}
      }
      return {reached:reached.size,available:points.filter(point=>point.available).length,
        unavailable:points.at(-1).element.tagName==='DIV'};
    });
    assert.deepEqual(positions,{reached:count-1,available:count-1,unavailable:true});
    if(count===100){
      const panBefore=await page.evaluate(()=>[strategyLayout.panX,strategyLayout.panY]);
      // Drag a clear border of the map with the mouse.
      await page.mouse.move(size.width-5,size.height/2);
      await page.mouse.down();
      await page.mouse.move(size.width-130,size.height/2+45,{steps:5});
      await page.mouse.up();
      await page.waitForFunction(([x,y])=>strategyLayout.panX!==x||strategyLayout.panY!==y,panBefore);
      await assertNoOverlap(count);
      await page.screenshot({path:path.join(output,'strategic-100-sector-chart-'+tag+'.png')});
    }
  }
  await page.evaluate(()=>openSectorMap('galaxy'));
  console.log('Spatial inputs, label bounds and 12/50/100-sector reachability verified at '+tag);
}

async function exerciseFailedCampaignAutosave(page){
  const lastGood=await page.evaluate(()=>readCheckpoint('campaign').raw);
  assert.ok(lastGood);
  const expected=await page.evaluate(()=>{
    const pilot=units[0];
    const lost=pilot.t===0?1:0;
    campaign.lostChassis=[lost];
    pilot.hp-=17;
    pilot.ammo[1]=0;
    pilot.equipment={...pilot.equipment,shield:0};
    const {missionId}=campaignObjective.state;
    for(const survivor of units.filter(unit=>unit.objectiveAsset==='rescue'))applyMechHitPoints(survivor,survivor.hp);
    finish();
    return {missionId,lost,hp:pilot.hp,t:pilot.t,planet:activeSectorMission().planetId};
  });
  const result=page.locator('#resultAction');
  await result.waitFor();
  assert.equal(await page.locator('#resultMenu').isVisible(),false);
  assert.ok(await page.evaluate(async()=>{
    const original=navigator.getGamepads;
    const pad={id:'Campaign result guard',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    navigator.getGamepads=()=>[pad];
    const frames=async()=>{for(let i=0;i<8;i++)await new Promise(requestAnimationFrame);};
    try{
      await frames();
      pad.buttons[1]={pressed:true,value:1};
      await frames();
      return inMatch&&!$('result').hidden&&!$('confirmDialog').open;
    }finally{navigator.getGamepads=original;}
  }), 'Holding B cannot leave a campaign result');
  const failed=await page.evaluate(()=>readCheckpoint('campaign').state);
  assert.ok(['missions','system','sector','galaxy'].includes(failed.view));
  assert.ok(failed.campaign.sector.failed.includes(expected.missionId));
  assert.deepEqual(failed.campaign.lostChassis,[expected.lost]);
  assert.ok(!failed.campaign.sector.completed.includes(expected.missionId));
  assert.ok(!failed.campaign.refittedPlanets?.includes(expected.planet));
  assert.equal(failed.campaign.roster[expected.t].hp,expected.hp);
  assert.equal(failed.campaign.roster[expected.t].ammo[1],0);
  assert.equal(failed.campaign.roster[expected.t].equipment.shield,0);
  assert.match(await page.locator('#resultDetail').textContent(),/OPPORTUNITY LOST/);
  await result.click();
  await page.locator('#strategy:not([hidden])').waitFor();
  assert.ok(await page.evaluate(id=>{
    const mission=campaign.sector.missions.find(item=>item.id===id);
    return !sectorMissionAvailable(campaign.sector,mission)&&!deploySectorMission(mission);
  },expected.missionId),'The failed rescue cannot be deployed again');
  assert.ok(await page.evaluate(raw=>{
    localStorage.setItem(campaignSaveKey,raw);
    return applyCheckpoint(readCheckpoint('campaign'));
  },lastGood));
  await page.waitForFunction(()=>!battleAssetsPending);
}

async function exerciseConvoyCombatTurns(page){
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(()=>{
    const convoy=units.filter(unit=>unit.objectiveAsset==='convoy');
    // Isolate convoy scheduling while keeping the authored objective and real turn queue.
    units.slice(1).filter(unit=>!convoy.includes(unit)).forEach(unit=>{unit.hp=0;});
    convoy.forEach((unit,index)=>{unit.x=W-370+index*65;});
    combatRound=campaignObjective.rules.graceRounds+1;
    const finishTurn=finish, tickMotion=tickCampaignObjectiveMotion;
    const state=()=>({
      turn, round:combatRound, busy,
      positions:convoy.map(unit=>unit.x)
    });
    const probe=window.convoyTurnProbe={state, movements:[], settlements:[], pausedAt:null, attempts:0, salvo:null};
    finish=(...args)=>{
      const before=state();
      const start=probe.movements.at(-1)?.start;
      const ownsMovement=start?.turn===turn&&start.round===combatRound;
      const result=finishTurn(...args);
      if(ownsMovement&&(before.turn!==turn||before.round!==combatRound||over))
        probe.settlements.push({before,after:state(),motion:!!campaignObjectiveMotion});
      return result;
    };
    tickCampaignObjectiveMotion=()=>{
      const motion=campaignObjectiveMotion;
      if(paused||!motion?.turn)return tickMotion();
      let travel=probe.movements.at(-1);
      if(!travel||travel.complete){
        travel={start:state(),samples:[],complete:false};
        probe.movements.push(travel);
      }
      tickMotion();
      travel.complete=!campaignObjectiveMotion;
      travel.samples.push(state());
      if(probe.movements.length===1&&motion.age===12&&!probe.pausedAt){
        // A second settlement path must also be blocked during movement.
        probe.attempts++;
        finish();
        $('menuBack').click();
        probe.pausedAt={...state(),age:motion.age};
      }
    };
    const fireSalvo=fire;
    fire=(...args)=>{
      const before=state();
      const previousShots=shots;
      const result=fireSalvo(...args);
      if(before.turn===0&&previousShots!==shots&&shots.length)probe.salvo=before;
      return result;
    };
    probe.restore=()=>{
      finish=finishTurn;
      tickCampaignObjectiveMotion=tickMotion;
      fire=fireSalvo;
    };
    adjustAim('angle',5);
    adjustAim('power',minimumFiringPower);
  });
  try{
    await page.locator('#fire').click();
    await page.locator('#pauseMenu').waitFor();
    assert.equal(await page.locator('#fire').isDisabled(),true);
    await page.evaluate(async()=>{
      for(let i=0;i<8;i++)await new Promise(requestAnimationFrame);
    });
    const pause=await page.evaluate(()=>{
      const probe=window.convoyTurnProbe;
      return {expected:probe.pausedAt,actual:{...probe.state(),age:campaignObjectiveMotion?.age},
        settled:probe.settlements.length,attempts:probe.attempts,salvo:probe.salvo};
    });
    assert.equal(pause.attempts,1);
    assert.equal(pause.settled,0,'The active convoy must block both finish paths');
    assert.deepEqual(pause.actual,pause.expected,'Pause must freeze position, turn, round and movement age');
    assert.equal(pause.salvo.turn,0,'Started with a real player shot');
    await page.locator('#pauseResume').click();

    async function assertPlayerTurn(index){
      await page.waitForFunction(index=>window.convoyTurnProbe.movements[index]?.complete&&
        !busy&&!units[turn]?.ai&&!$('fire').disabled,index);
      const {travel,settlements,current}=await page.evaluate(index=>{
        const probe=window.convoyTurnProbe;
        return {travel:probe.movements[index],settlements:probe.settlements,current:probe.state()};
      },index);
      assert.equal(settlements.length,index+1,'Exactly one convoy settlement per completed move');
      for(const sample of travel.samples.slice(0,-1)){
        assert.equal(sample.turn,travel.start.turn,'Convoy retains the active turn while moving');
        assert.equal(sample.round,travel.start.round,'The round stays fixed while moving');
        assert.equal(sample.busy,true,'Combat remains locked while moving');
      }
      assert.equal(settlements[index].motion,false,'Movement is cleared before settlement');
      assert.equal(settlements[index].before.turn,travel.start.turn);
      assert.equal(settlements[index].before.round,travel.start.round);
      assert.equal(current.turn,0);
      assert.equal(current.round,travel.start.round+1);
      const distance=await page.evaluate(()=>campaignObjective.rules.travel);
      travel.start.positions.forEach((position,i)=>assert.equal(current.positions[i],position+distance));
      return travel.samples.length;
    }

    assert.equal(await assertPlayerTurn(0),72,'The animated convoy runs to completion');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>windMotionReduced());
    await page.locator('#fire').click();
    assert.equal(await assertPlayerTurn(1),1,'Reduced motion settles in one simulation tick');
    const phase=await page.evaluate(()=>{
      const probe=window.convoyTurnProbe;
      return {first:probe.movements[0].start.round,second:probe.movements[1].start.round,shot:probe.salvo};
    });
    assert.equal(phase.second,phase.first+1);
    assert.equal(phase.shot.turn,0,'The next player turn accepted a real shot');
    assert.equal(phase.shot.round,phase.second);
  }finally{
    await page.evaluate(()=>{
      window.convoyTurnProbe.restore();
      delete window.convoyTurnProbe;
      if(!applyCheckpoint(readCheckpoint()))throw Error('Could not restore convoy after combat test');
    });
    await page.emulateMedia({reducedMotion:'no-preference'});
  }
  console.log('Live convoy turn scheduling passed for normal motion, pause/resume and reduced motion.');
}

async function assertUnscrolled(page,selector){
  const issues=await page.locator(selector).evaluateAll(elements=>{
    const root=document.scrollingElement;
    const failures=[];
    if(root.scrollWidth>innerWidth+1||root.scrollHeight>innerHeight+1||scrollX||scrollY)failures.push('document scrolls '+JSON.stringify([root.scrollWidth,root.scrollHeight,innerWidth,innerHeight,scrollX,scrollY]));
    for(const element of elements){
      if(!element.getClientRects().length||getComputedStyle(element).visibility==='hidden')continue;
      const box=element.getBoundingClientRect(),name=element.id||element.className;
      if(box.top< -1||box.left< -1||box.right>innerWidth+1||box.bottom>innerHeight+1)failures.push(name+' outside viewport');
      if(element.scrollHeight>element.clientHeight+2||element.scrollWidth>element.clientWidth+2)
        failures.push(name+' content '+element.scrollWidth+'×'+element.scrollHeight+' within '+element.clientWidth+'×'+element.clientHeight);
      const controls=[...element.querySelectorAll('button:not([disabled]), select, input:not([type=hidden])')]
        .filter(control=>control.getClientRects().length&&getComputedStyle(control).visibility==='visible');
      for(const control of controls){
        // The transparent keyboard range delegates pointer input to the elevation dial.
        const hitRegion=control.id==='angle'?control.closest('.angle-surface'):control;
        const {left,right,top,bottom}=hitRegion.getBoundingClientRect();
        const x=(left+right)/2,y=(top+bottom)/2;
        if(!hitRegion.contains(document.elementFromPoint(x,y)))failures.push((control.id||control.textContent.trim())+' is covered');
      }
    }
    return failures;
  });
  const {width,height}=page.viewportSize();
  assert.deepEqual(issues,[],selector+' at '+width+'×'+height);
}

const wideStrategyViewports=[{width:1280,height:720},{width:1920,height:1080},{width:2560,height:1440}];

async function exerciseZeroScrollMenus(page,size){
  for(const viewport of size.width===1280?[size,...wideStrategyViewports]:[size]){
    await page.setViewportSize(viewport);
    await assertUnscrolled(page,'#commandHome');
    await page.locator('#newSetup').click();
    await assertUnscrolled(page,'#commandMode');
    await page.locator('[data-command-mode="arcade"]').click();
    await assertUnscrolled(page,'#commandChassis');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.locator('#settingsSetup').click();
    await assertUnscrolled(page,'#commandSettings');
    await page.locator('#commandSettings [data-command-back]').click();
    await page.locator('#openManual').click();
    const section=page.locator('#manualSection'),pageNumber=page.locator('#manualPageNumber');
    const options=viewport.height===720?await section.locator('option').count():1;
    for(let index=0;index<options;index++){
      await section.selectOption({index});
      await assertUnscrolled(page,'#fieldManual,#manualPage,#manualBody');
      const next=page.locator('#manualNext');
      if(await next.isEnabled()){
        await page.locator('#manualPage').focus();
        await page.keyboard.press('ArrowRight');
        assert.match(await pageNumber.textContent(),/^PAGE 2 OF /);
        await page.evaluate(()=>navigateController($('fieldManual'),14));
        assert.match(await pageNumber.textContent(),/^PAGE 1 OF /);
        await next.tap();
        assert.match(await pageNumber.textContent(),/^PAGE 2 OF /);
        await assertUnscrolled(page,'#fieldManual,#manualPage,#manualBody');
        while(await next.isEnabled()){
          await next.click();
          await assertUnscrolled(page,'#fieldManual,#manualPage,#manualBody');
        }
      }
    }
    await page.screenshot({path:path.join(output,'field-manual-'+viewport.width+'x'+viewport.height+'.png')});
    await page.locator('#closeManual').click();
  }
  await page.setViewportSize(size);
}

async function verifyStrategyCallouts(page,view){
  const result=await page.evaluate(async()=>{
    const panel=$('strategy'),layout=strategyLayout;
    const rect=element=>{
      const {left,top,right,bottom}=element.getBoundingClientRect();
      return [left,top,right,bottom];
    };
    const shown=point=>point.caption.classList.contains('strategy-caption-placed');
    const snapshot=()=>[...layout.points.map(point=>[point.caption.textContent,shown(point),
      point.x,point.y,point.caption.offsetLeft,point.caption.offsetTop,point.caption.offsetWidth,point.caption.offsetHeight,
      ...['x1','y1','x2','y2'].map(attribute=>point.leader?.getAttribute(attribute))]),
      [$('strategyIntel').style.left,$('strategyIntel').style.bottom]];
    const before=snapshot(),lines=layout.points.map(point=>point.leader);
    const hud=[...panel.querySelectorAll('.strategy-header > *,#strategyIntel,.strategy-footer')].map(rect);
    const visible=layout.points.filter(shown);
    const labels=visible.map(point=>rect(point.caption));
    const overlaps=([a,b,c,d],[x,y,z,w])=>a<z-.5&&c>x+.5&&b<w-.5&&d>y+.5;
    const ratings=layout.points.flatMap(point=>{
      const expected=point.node.completed?null:point.node.intel?.threat;
      const badge=point.caption.querySelector('.strategy-caption-threat');
      if(badge?.textContent!==(expected?'THREAT: '+expected.label:undefined)||
         (badge&&badge.style.getPropertyValue('--threat')!==expected?.color))return [point.node.id];
      return [];
    });
    const svg=rect($('strategyGeometry'));
    const disconnected=visible.filter((point,index)=>{
      const line=point.leader,[left,top,right,bottom]=labels[index];
      if(!line)return true;
      const x=svg[0]+Number(line.getAttribute('x2'))*(svg[2]-svg[0])/1000;
      const y=svg[1]+Number(line.getAttribute('y2'))*(svg[3]-svg[1])/600;
      return x<left-1.5||x>right+1.5||y<top-1.5||y>bottom+1.5||
        Math.min(Math.abs(x-left),Math.abs(x-right),Math.abs(y-top),Math.abs(y-bottom))>1.5;
    }).map(point=>point.node.id);
    const clipped=visible.filter((point,index)=>{
      const label=labels[index];
      return label[0]<0||label[1]<0||label[2]>innerWidth||label[3]>innerHeight||
        point.caption.scrollWidth>point.caption.clientWidth+1||
        [...hud,...labels.slice(0,index)].some(box=>overlaps(label,box));
    }).map(point=>point.node.id);
    const unlabeled=layout.points.filter(point=>point.node.intel?.threat&&!shown(point)).map(point=>[
      point.node.id,Math.round(point.x),Math.round(point.y),point.caption.offsetWidth,point.caption.offsetHeight]);
    const focus=document.activeElement;
    const choices=layout.points.filter(point=>point.available);
    const overflowing=[];
    const intelligence=$('strategyIntel');
    const checkIntelligence=({element,node})=>{
      element.focus({preventScroll:true});
      if(intelligence.scrollHeight>intelligence.clientHeight+2||intelligence.scrollWidth>intelligence.clientWidth+2)
        overflowing.push([node.id,intelligence.scrollHeight,intelligence.clientHeight]);
    };
    // Change both the contents and the height of the intelligence panel,
    // then send focus through the same handlers used by the controller.
    $('strategyIntel').append(Object.assign(document.createElement('p'),{textContent:'Operations intelligence. '.repeat(100)}));
    const unchanged=async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return JSON.stringify(snapshot())===JSON.stringify(before)&&lines.every((line,index)=>line===layout.points[index].leader);
    };
    let stable=await unchanged();
    for(const choice of choices)if(choice.element!==focus){
      checkIntelligence(choice);
      stable=(await unchanged())&&stable;
    }
    focus.blur();
    focus.focus({preventScroll:true});
    return {ratings,disconnected,clipped,unlabeled,overflowing,stable:(await unchanged())&&stable};
  });
  const viewport=page.viewportSize();
  assert.deepEqual(result,{ratings:[],disconnected:[],clipped:[],unlabeled:[],overflowing:[],stable:true},
    view+' callouts at '+viewport.width+'×'+viewport.height);
}

async function exerciseCampaignThreatReadouts(page,size) {
  await page.evaluate(async()=>{
    await loadCampaignSectorLibrary();
    newCampaign();
    campaign.environmentSeed=291;
    campaign.territorialRules=campaignTerritoryVersion;
    selectCampaignSector(campaignGalaxy.sectors[0]);
    openSectorMap('galaxy');
  });
  const viewports=size.width===1280?[size,...wideStrategyViewports]:[size];
  for(const view of ['galaxy','sector','system','missions','briefing']){
    const map=page.locator('#strategy[data-view="'+view+'"]');
    await map.waitFor();
    await page.waitForFunction(view=>{
      const scene=view==='missions'?document.querySelector('.strategy-surface'):$('strategyScene');
      return scene?.naturalWidth>0;
    },view);
    for(const viewport of viewports){
      await page.setViewportSize(viewport);
      await page.waitForFunction(()=>!strategyLayout?.frame&&(!strategyLayout||
        strategyLayout.width===$('strategy').clientWidth&&strategyLayout.height===$('strategy').clientHeight));
      await page.evaluate(()=>Promise.all($('strategy').querySelector('.strategy-stage').getAnimations().map(animation=>animation.finished)));
      await assertUnscrolled(page,view==='briefing'?'#strategyIntel,#briefingChassis,.strategy-footer':'#strategyIntel');
      if(view!=='briefing')await verifyStrategyCallouts(page,view);
      const result=await map.locator('.strategy-threat:not(.strategy-peak-threat)').evaluate(badge=>{
        const {top,bottom,left,right}=badge.getBoundingClientRect();
        const panel=$('strategyIntel').getBoundingClientRect(),owner=badge.querySelector('strong');
        const {sector}=campaign;
        const focus=document.activeElement.dataset.destination;
        const missions=strategyView==='sector'?sectorSystemMissions(sector,focus):
          strategyView==='system'?sector.missions.filter(mission=>mission.planetId===focus):
          strategyView==='missions'||strategyView==='briefing'?sector.missions.filter(mission=>
            mission.id===(focus??strategyMission)):sector.missions;
        const aggregate=['galaxy','sector','system'].includes(strategyView);
        const peak=$('strategyIntel').querySelector('.strategy-peak-threat');
        const rect=peak?.getBoundingClientRect();
        return {shown:owner.textContent,expected:campaignRemainingThreat(sector,missions)?.label,
          label:badge.textContent.trim(),color:getComputedStyle(owner).color,
          shownPeak:peak?.querySelector('strong').textContent,
          expectedPeak:aggregate?campaignThreatIntel(sector,missions).peakThreat?.label:undefined,
          fits:top>=panel.top&&bottom<=panel.bottom&&left>=panel.left&&right<=panel.right&&bottom<=innerHeight&&
            (!rect||rect.bottom<=panel.bottom&&rect.right<=panel.right)};
      });
      assert.ok(result.fits&&result.color!=='rgba(0, 0, 0, 0)',JSON.stringify(result));
      assert.match(result.label,/^THREAT LEVEL (LOW|MODERATE|HIGH|SEVERE|EXTREME)$/);
      assert.equal(result.shown,result.expected,view+' intelligence follows the selected destination');
      assert.equal(result.shownPeak,result.expectedPeak,view+' peak is shown only for locations');
      await page.screenshot({path:path.join(output,'threat-'+view+'-'+viewport.width+'x'+viewport.height+'.png')});
    }
    if(view!=='briefing')await page.evaluate(()=>controllerButton(0,controllerScope(),controllerContext(controllerScope())));
  }
  await page.setViewportSize(size);
  // The finished site stays visible and non-selectable while the pending site retains focus.
  await page.evaluate(()=>{
    const {sector}=campaign;
    sector.completed.push(...sectorSystemMissions(sector,strategySystem).map(mission=>mission.id));
    openSectorMap('sector');
  });
  const secured=page.locator('#strategyCards [data-completed]').first();
  assert.ok(await secured.count());
  assert.match(await secured.textContent(),/SECURED/);
  assert.equal(await secured.evaluate(element=>element.tagName),'DIV');
  if(size.width===1280)for(const seed of [57,2026]){
    await page.evaluate(seed=>{
      newCampaign();
      campaign.environmentSeed=seed;
      campaign.territorialRules=campaignTerritoryVersion;
      const completed=campaignGalaxy.sectors.find(sector=>sector.id==='blackstar-dominion');
      selectCampaignSector(completed);
      if(seed===2026)for(const mission of campaign.sector.missions)completeSectorMission(campaign.sector,mission,true);
      openSectorMap('galaxy');
    },seed);
    await page.evaluate(()=>Promise.all($('strategy').querySelector('.strategy-stage').getAnimations().map(animation=>animation.finished)));
    await verifyStrategyCallouts(page,'galaxy seed '+seed);
    const leaders=await page.evaluate(()=>{
      const vector=$('strategyGeometry'), toX=innerWidth/1000,toY=innerHeight/600;
      return strategyLayout.points.filter(point=>point.leader).map(point=>{
        const coordinate=end=>({x:Number(point.leader.getAttribute('x'+end))*toX,y:Number(point.leader.getAttribute('y'+end))*toY});
        return {id:point.node.id,a:coordinate(1),b:coordinate(2)};
      });
    });
    const blackstar=leaders.find(leader=>leader.id==='blackstar-dominion');
    assert.ok(blackstar,'Blackstar keeps its visible galactic label');
    const distance=Math.hypot(blackstar.a.x-blackstar.b.x,blackstar.a.y-blackstar.b.y);
    assert.ok(distance<180,'Blackstar leader is '+distance+'px at seed '+seed);
  }
  await page.evaluate(()=>leaveMatch());
}

async function exerciseRegionalCampaignCombat(page){
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(async()=>{
    await loadCampaignSectorLibrary();
    Math.random=sectorRandom(291);
  });
  async function deployRegion(id,hard){
    const plan=await page.evaluate(({id,hard})=>{
      leaveMatch();
      setMenuCombatProfile(false);
      newCampaign();
      campaign.environmentSeed=291;
      campaign.territorialRules=campaignTerritoryVersion;
      campaign.generationPolicy=campaignFortressRedistribution.version;
      campaign.lostChassis=[1,2,3,4,5];
      selectCampaignSector(campaignGalaxy.sectors.find(sector=>sector.id===id));
      const {sector}=campaign;
      const mission=hard?sector.missions.find(stage=>!stage.fortress&&stage.regional.roster.length>=2&&stage.regional.roster.length+stage.regional.vehicles.length>2&&
        stage.regional.roster.some(({id})=>phase3Forces.enemyUnit(id).weightClass==='heavy')&&
        campaignRemainingThreat(sector,[stage]).minimum>=campaignThreatBalance.ratings[3].minimum):sector.missions[0];
      if(!mission)throw Error('Missing seeded encounter for '+id);
      const planet=sector.planets.find(world=>world.id===mission.planetId);
      for(const prerequisite of sectorSystemMissions(sector,planet.systemId)){
        if(prerequisite===mission)break;
        completeSectorMission(sector,prerequisite,true);
      }
      strategySystem=planet.systemId;strategyPlanet=planet.id;strategyMission=mission.id;
      openSectorMap('briefing');
      return {roster:mission.regional.roster,vehicles:mission.regional.vehicles,accuracy:mission.regional.accuracy};
    },{id,hard});
    await page.locator('#strategyAction').click({timeout:45000});
    await page.waitForFunction(()=>inMatch&&!battleAssetsPending&&!windWarning&&!groundDeploymentPending()&&turn===0);
    if(!hard){
      const original=page.viewportSize();
      for(const viewport of [original,{width:1112,height:834},...wideStrategyViewports]){
        await page.setViewportSize(viewport);
        await assertUnscrolled(page,'#combatConsole,#weaponCards');
        await page.locator('#equipmentCard').click();
        await assertUnscrolled(page,'#equipmentInventory');
        await page.keyboard.press('Escape');
        await page.locator('#menuBack').click();
        await assertUnscrolled(page,'#pauseMenu');
        await page.keyboard.press('Escape');
      }
      await page.setViewportSize(original);
    }
    const deployed=await page.evaluate(()=>{
      const hostile=units.filter(unit=>unit.ai&&combatHostile(units[0],unit)&&!unit.objectiveAsset);
      return {roster:hostile.filter(unit=>unit.enemyUnitId&&!unit.objectiveReinforcement).map(unit=>({id:unit.enemyUnitId,faction:unit.factionId})),
        vehicles:hostile.filter(unit=>unit.vehicleId).map(unit=>({id:unit.vehicleId,faction:unit.factionId})),
        accuracy:regionalCombatAccuracy(hostile.find(unit=>unit.enemyUnitId)),
        player:units[0].t,aim:[units[0].angle,units[0].power,+$('weapon').value],checkpoint:saveCheckpoint()};
    });
    assert.deepEqual(deployed,{...plan,player:0,aim:[5,20,0],checkpoint:true});
    return plan;
  }
  async function playerAttack(){
    await page.evaluate(()=>{
      const unit=units[0],living=units.filter(unit=>unit.hp>0);
      const enemies=living.filter(target=>combatHostile(unit,target));
      const [min,max]=aimRange(unit);
      const shot=chooseBallisticAttack({unit,living,enemies,profile:aiProfiles.Hard,min,max,
        powerLimit:maxFiringPower(unit),weapons:arsenal(unit),bodies:collisionBodies(),terrainTop:Math.min(...terrain)});
      selectCombatWeapon(unit,shot.slot);
      setAimAngle(unit,shot.angle);
      unit.power=shot.power;
      sync(shot.slot);
    });
    await page.locator('#fire').click();
    await page.waitForFunction(()=>over||!busy&&turn===0&&shots.length===0&&!windWarning,
      null,{timeout:40000});
  }
  const low=await deployRegion('breadbasket',false);
  assert.equal(low.roster.length,1);
  assert.deepEqual(low.vehicles.map(vehicle=>vehicle.id),['barrage']);
  let shotsFired=0;
  while(shotsFired<6&&!await page.evaluate(()=>over)){
    await playerAttack();
    shotsFired++;
  }
  assert.ok(await page.evaluate(()=>over&&units[0].hp>0&&!units.some(unit=>unit.ai&&unit.hp>0&&combatHostile(units[0],unit))),
    'Vanguard won the low-threat opening without a reserve');
  await page.locator('#resultPanel').waitFor();
  await assertUnscrolled(page,'#resultPanel,#resultDetails');
  console.log('Standard Vanguard won the low-threat regional fixture in '+shotsFired+' live attacks.');
  const hard=await deployRegion('blackstar-dominion',true);
  assert.ok(hard.roster.length>low.roster.length);
  const formation=await page.evaluate(()=>rotatingGroundOpportunities().filter(isRotatingHostileSeat));
  assert.ok(formation.length>2,'The higher-threat encounter must span multiple player turns');
  const firstRound=await page.evaluate(()=>combatRound);
  const active=await page.evaluate(()=>{
    const history=[];
    const open=openNextRotatingTurn;
    openNextRotatingTurn=()=>{
      const seat=open();
      history.push({seat,round:combatRound,hostile:seat===rotatingAirSeat||seat>0&&isRotatingHostileSeat(seat)});
      return seat;
    };
    window.rotationProof={history,restore:()=>{openNextRotatingTurn=open;}};
    selectCombatWeapon(units[0],0);
    setAimAngle(units[0],5);
    units[0].power=20;
    sync(0);
    return rotatingTurns.active;
  });
  assert.equal(active,0);
  try{
    for(let i=0;i<2;i++){
      await page.locator('#fire').click();
      await page.waitForFunction(()=>over||!busy&&turn===0&&shots.length===0&&!windWarning,
        null,{timeout:40000});
      assert.ok(await page.evaluate(()=>!over&&rotatingTurns.active===0),'Combat returned control to the player');
      assert.ok(await page.locator('#fire').isEnabled(),'Fire is available after the hostile interval');
      if(i===0){
        const checkpoint=await page.evaluate(()=>{
          const before=JSON.stringify(rotatingTurns);
          const saved=saveCheckpoint();
          const record=readCheckpoint();
          const matched=JSON.stringify(record.state?.rotation)===before;
          const loaded=applyCheckpoint(record)&&JSON.stringify(rotatingTurns)===before;
          return {saved,matched,loaded};
        });
        assert.deepEqual(checkpoint,{saved:true,matched:true,loaded:true},'The cursor and turn allowance survived checkpoint restoration');
        await page.waitForFunction(()=>!battleAssetsPending);
      }
    }
    const trace=await page.evaluate(()=>window.rotationProof.history);
    const intervals=[];
    let hostile=[];
    for(const entry of trace){
      if(entry.hostile)hostile.push(entry.seat);
      if(entry.seat===0){intervals.push(hostile);hostile=[];}
    }
    assert.equal(intervals.length,2);
    assert.equal(intervals[0].length,2);
    assert.ok(intervals.every(seats=>seats.length<=2&&new Set(seats).size===seats.length));
    assert.equal(trace[0].round,firstRound);
    assert.notEqual(intervals[1][0],intervals[0][0],'The hostile rotation advances across player attacks');
  }finally{
    await page.evaluate(()=>{window.rotationProof.restore();delete window.rotationProof;});
  }
  await page.screenshot({path:path.join(output,'regional-high-threat-battle.png')});
}

async function exerciseDustneedleLegRendering(page,size) {
  await page.evaluate(()=>{leaveMatch();setMenuCombatProfile(true);showCommandScreen('commandMode');});
  await page.locator('[data-command-mode="stalker-test"]').click();
  await page.locator('#new').click();
  await page.waitForFunction(()=>inMatch&&!battleAssetsPending&&stalkerLayers.every(key=>stalkerImages.get(key)?.naturalWidth));
  const proof=await page.evaluate(()=>{
    const canvas=document.createElement('canvas'),sheet=document.createElement('canvas');
    canvas.width=canvas.height=570;
    const opaque=document.createElement('canvas');
    opaque.width=279;opaque.height=408;
    Object.assign(opaque,{complete:true,naturalWidth:opaque.width,naturalHeight:opaque.height});
    opaque.getContext('2d').fillRect(0,0,opaque.width,opaque.height);
    const layer=stalkerImages.get('near-leg'),battle=g;
    let gaps=0;
    try{
      stalkerImages.set('near-leg',opaque);
      g=canvas.getContext('2d');
      stalkerLeg('near-leg',.9,1,0,false,()=>76);
      // Stay inside the deformed strip. This gait lifts the bottom by
      // sin(.9)*16 stage pixels, even with the maximum downward follow.
      const pixels=g.getImageData(365,32,1,505).data;
      for(let offset=3;offset<pixels.length;offset+=4)if(pixels[offset]<240)gaps++;
    }finally{g=battle;stalkerImages.set('near-leg',layer);}
    const factions=phase3Forces.factions.filter(faction=>phase3Forces.canField(faction.id,'stalker'));
    const cases=['Stand','Walk right','Walk left','Jump','Land','Uphill','Downhill','Crater','Damaged'];
    sheet.width=cases.length*106;
    sheet.height=factions.length*114;
    const target=sheet.getContext('2d'),unit=units.find(isStalker);
    unit.x=730;
    try{
      for(const [row,faction] of factions.entries()){
        unit.factionId=faction.id;
        for(const [column,label] of cases.entries()){
          unit.angle=column===2||column===6?145:35;
          unit.facing=unit.angle>90?-1:1;
          unit.hp=label==='Damaged'?Math.floor(unit.max*.23):unit.max;
          unit.failedSystems=label==='Damaged'?['power']:undefined;
          unit.stalkerAltitude=label==='Jump'?100:0;
          stalkerMotion=label.startsWith('Walk')?{unit,phase:'walk',ticks:19,duration:50}:null;
          stalkerVisual(unit).landing=label==='Land'?mechVisualTick-8:undefined;
          terrain=Array.from({length:W},(_,x)=>410+(label==='Uphill'?-1:label==='Downhill'?1:0)*
            clamp((x-unit.x)*.55,-38,38)+(label==='Crater'?Math.max(0,26-Math.abs(x-unit.x)*.72):0));
          terrainRevision++;
          draw();
          const y=stalkerBase(unit);
          target.drawImage(C,unit.x-79,y-133,158,150,column*106,row*114,106,100);
          target.fillStyle='#bfe8f5';
          target.font='8px monospace';
          target.fillText(label+' · '+faction.appearance.code,column*106+2,row*114+110,102);
        }
      }
    }finally{leaveMatch();}
    return {gaps,count:factions.length,cases:cases.length,sheet:sheet.toDataURL('image/png').split(',')[1]};
  });
  assert.equal(proof.gaps,0,'No transparent horizontal gaps in the stretched leg');
  assert.ok(proof.count>=4&&proof.cases===9);
  fs.writeFileSync(path.join(output,'dustneedle-articulation-'+size.width+'.png'),Buffer.from(proof.sheet,'base64'));
}

async function assertCampaignControlHub(page) {
  const layout=await page.locator('#combatReadouts').evaluate(hub=>{
    const hud=$('campaignObjectiveHUD');
    const rect=element=>element.getBoundingClientRect();
    const inside=(outer,inner)=>inner.left>=outer.left-.5&&inner.right<=outer.right+.5&&
      inner.top>=outer.top-.5&&inner.bottom<=outer.bottom+.5;
    const items=[...hub.children].filter(child=>!child.hidden);
    const overlaps=items.some((item,index)=>items.slice(index+1).some(other=>rect(item).bottom>rect(other).top+.5));
    const textFits=items.flatMap(item=>item===hud?[...hud.children].filter(child=>!child.hidden):[item]).every(item=>{
      const range=document.createRange();
      range.selectNodeContents(item);
      const bounds=rect(item);
      return [...range.getClientRects()].every(text=>text.left>=bounds.left-.5&&text.right<=bounds.right+.5&&
        inside(rect(hub),text));
    });
    const heights=()=>[$('combatConsole').offsetHeight,$('c').getBoundingClientRect().height];
    const before=heights();
    if(!hud.hidden){
      hud.hidden=true;
      const after=heights();
      hud.hidden=false;
      if(after.some((size,index)=>size!==before[index]))return {expanded:true};
    }
    return {inHub:hud.parentElement===hub&&!hud.closest('.arena'),overlaps,textFits};
  });
  assert.deepEqual(layout,{inHub:true,overlaps:false,textFits:true});
  await assertUnscrolled(page,'#combatConsole,#combatReadouts');
}

async function exerciseCampaignMissionVariants(page,size){
  await page.locator('#openManual').click();
  const contents=page.locator('#manualSection');
  await contents.selectOption({label:'Campaign Mission Objectives'});
  const operations=await page.locator('#manualPage dt').allTextContents();
  assert.deepEqual([...operations].sort(),await page.evaluate(()=>
    Object.values(campaignObjectiveProfiles).map(({label})=>label).sort()));
  await contents.selectOption({label:'Manual Saves and Offline Play'});
  assert.match(await page.locator('#manualPage').innerText(),/Save and Exit/);
  await page.locator('#closeManual').click();
  const kinds=size.width===1280?Object.keys(await page.evaluate(()=>campaignObjectiveProfiles)):
    ['rescue','colony','convoy','infrastructure'];
  const captured=new Set(),buildingCaptures=new Set();
  for(const kind of kinds){
    const data=await page.evaluate(async kind=>{
      leaveMatch();
      await loadCampaignSectorLibrary();
      const definition=campaignGalaxy.sectors.find(sector=>sector.stages.some(stage=>
        stage.operation?.kind===kind&&(kind!=='infrastructure'||stage.operation.relay)));
      if(!definition)throw Error('Mission kind is not authored: '+kind);
      newCampaign();campaign.environmentSeed=147;
      selectCampaignSector(definition);
      const sector=campaign.sector;
      const mission=sector.missions.find(mission=>mission.operation?.kind===kind&&
        (kind!=='infrastructure'||mission.operation.relay));
      const planet=sector.planets.find(planet=>planet.id===mission.planetId);
      for(const prerequisite of sectorSystemMissions(sector,planet.systemId)){
        if(prerequisite===mission)break;
        completeSectorMission(sector,prerequisite,true);
      }
      strategySystem=planet.systemId;strategyPlanet=planet.id;strategyMission=mission.id;
      openSectorMap('briefing');
      return {id:mission.id,order:campaignMissionBriefing(sector,mission,planet).order};
    },kind);
    await page.locator('#briefingChassis button:enabled').first().waitFor();
    await assertUnscrolled(page,'#strategyIntel,#briefingChassis,.strategy-footer');
    assert.ok((await page.locator('#strategyIntel').innerText()).includes(data.order));
    if(kind==='rescue')await page.screenshot({path:path.join(output,'mission-rescue-briefing-'+size.width+'.png')});
    await page.locator('#strategyAction').click({timeout:45000});
    await page.waitForFunction(id=>inMatch&&!battleAssetsPending&&!windWarning&&
      !groundDeploymentPending()&&campaignObjective?.state.missionId===id,data.id);
    const tracksProgress=['rescue','colony','convoy','commander','infrastructure','hold'].includes(kind)||
      await page.evaluate(()=>Boolean(campaignObjective.rules.relay));
    assert.equal(await page.locator('#campaignObjectiveHUD').isVisible(),tracksProgress);
    if(tracksProgress)await assertCampaignControlHub(page);
    const assets=await page.evaluate(()=>{
      const fixtures=units.filter(unit=>unit.objectiveAsset);
      const {rules}=campaignObjective;
      if(rules.kind==='joint'&&!units.some(unit=>unit.ai&&battleFactionStatus(unit)==='friendly'))
        throw Error('Joint operation has no allied combatant');
      if(rules.kind==='contested'&&new Set(units.flatMap(unit=>unit.factionId?[unit.factionId]:[])).size!==2)
        throw Error('Contested operation has fewer than two participating factions');
      if(rules.kind==='rescue'&&fixtures.some(unit=>unit.x>=units[0].x))
        throw Error('Disabled mechs are not behind the player');
      for(const unit of fixtures){
        if(unit.objectiveObject){
          if(unit.structureType){
            const shared=modularFortressArt.get(unit.structureType);
            if(!shared?.operational.image.naturalWidth||!shared?.damaged.image.naturalWidth||!shared?.destroyed.image.naturalWidth)
              throw Error('Missing shared structure artwork: '+unit.structureType);
          }else{
            const frames=missionSpriteHandles.get(unit.objectiveObject);
            if(!frames?.every(frame=>frame.image.naturalWidth>0))throw Error('Missing decoded mission sprite: '+unit.objectiveObject);
          }
          if(!collisionBodies().some(body=>body.unit===unit&&body.pieces.length>4))
            throw Error('Missing objective collision geometry');
        }
        if(battleFactionStatus(unit)==='friendly'&&!analyzeOrbitalTarget(unit.x,units[0]).friendly.some(contact=>contact.unit===unit))
          throw Error('Missing protected objective strike warning');
      }
      if(!saveCheckpoint())throw Error('Could not save settled mission');
      const saved=readCheckpoint();
      if(!saved.state||saved.state.campaignObjective?.missionId!==activeSectorMission().id)
        throw Error('Could not validate saved mission: '+saved.error);
      if(['rescue','hold'].includes(rules.kind)){
        const before=JSON.stringify(campaignObjectiveProgress());
        if(!applyCheckpoint(saved)||before!==JSON.stringify(campaignObjectiveProgress()))
          throw Error('Mission objective did not survive checkpoint restore');
      }
      return fixtures.map(unit=>unit.objectiveObject).filter(Boolean);
    });
    if(kind==='rescue'&&size.width===1280){
      await page.setViewportSize({width:1920,height:1080});
      try{
        await assertCampaignControlHub(page);
        assert.match(await page.locator('#campaignObjectiveHUD').innerText(),/MINIMUM/);
        await page.screenshot({path:path.join(output,'mission-objective-desktop.png')});
      }finally{await page.setViewportSize(size);}
      await exerciseFailedCampaignAutosave(page);
    }
    assets.forEach(id=>captured.add(id));
    const structurePortraits=await page.evaluate(seen=>{
      const snapshots=[];
      const structures=units.filter(unit=>unit.structureType);
      for(const unit of structures){
        if(seen.includes(unit.structureType))continue;
        const initial=unit.hp;
        const {frame}=standaloneStructureFrame(unit);
        const left=Math.max(0,Math.floor(frame.x-10)),top=Math.max(0,Math.floor(frame.y-15));
        const width=Math.min(W-left,Math.ceil(frame.width+20)),height=Math.min(H-top,Math.ceil(frame.height+33));
        const sheet=document.createElement('canvas');
        sheet.width=width*3;
        sheet.height=height+18;
        const context=sheet.getContext('2d');
        [unit.max,Math.floor(unit.max*.51),0].forEach((hp,column)=>{
          unit.hp=hp;
          draw();
          context.drawImage(g.canvas,left*g.canvas.width/W,top*g.canvas.height/H,width*g.canvas.width/W,height*g.canvas.height/H,
            column*width,0,width,height);
          context.font='11px monospace';
          context.fillStyle='#f0f6ff';
          context.fillText(['OPERATIONAL','DAMAGED','DESTROYED'][column],column*width+5,height+13);
        });
        unit.hp=initial;
        snapshots.push([unit.structureType,sheet.toDataURL('image/png').split(',')[1]]);
      }
      return snapshots;
    },[...buildingCaptures]);
    for(const [type,bytes] of structurePortraits){
      buildingCaptures.add(type);
      fs.writeFileSync(path.join(output,'shared-structure-'+type+'-'+size.width+'.png'),Buffer.from(bytes,'base64'));
    }
    const live=await page.screenshot({path:path.join(output,'mission-'+kind+'-live-'+size.width+'.png')});
    if(process.env.CI==='true'&&size.width===1280&&['rescue','convoy','infrastructure'].includes(kind)){
      const preview=await page.evaluate(async data=>{
        const source=new Image();
        source.src='data:image/png;base64,'+data;
        await source.decode();
        const canvas=document.createElement('canvas');
        canvas.width=690;canvas.height=Math.round(source.height*690/source.width);
        canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
        return canvas.toDataURL('image/jpeg',.65).split(',')[1];
      },live.toString('base64'));
      fs.writeFileSync(path.join(output,'mission-preview-'+kind+'.jpg'),Buffer.from(preview,'base64'));
    }
    if(assets.length){
      const armour=await page.evaluate(()=>{
        const props=units.filter(unit=>unit.objectiveObject);
        const saved=props.map(unit=>unit.hp);
        props.forEach(unit=>{unit.hp=0;});
        draw();
        return saved;
      });
      await page.screenshot({path:path.join(output,'mission-'+kind+'-wreck-'+size.width+'.png')});
      await page.evaluate(armour=>units.filter(unit=>unit.objectiveObject).forEach((unit,index)=>{unit.hp=armour[index];}),armour);
    }
    if(kind==='convoy'){
      try{
        for(const viewport of size.width===1280?[size,{width:1112,height:834},...wideStrategyViewports]:[size]){
          await page.setViewportSize(viewport);
          await assertCampaignControlHub(page);
          const readout=await page.locator('#campaignObjectiveHUD').innerText();
          assert.match(readout,/CONVOY · 0\/3 INTERCEPTED\s+NEXT ESCAPE ~12 ROUNDS/);
          await page.screenshot({path:path.join(output,'convoy-objective-'+viewport.width+'.png')});
        }
      }finally{await page.setViewportSize(size);}
      if(size.width===1280)await exerciseConvoyCombatTurns(page);
    }
    await page.waitForFunction(()=>!battleAssetsPending);
    const outcome=await page.evaluate(({kind,assets})=>{
      if(assets.length){
        const target=units.find(unit=>unit.objectiveObject);
        const {x,y,height}=missionObjectPose(target);
        target.hp=1;
        impact({x,y:y-height*.48,w:0,slot:0,damage:40},target);
        if(target.hp>0)throw Error('Projectile did not destroy '+target.objectiveObject);
      }
      const {rules}=campaignObjective;
      if(kind==='hold')combatRound=rules.rounds+1;
      else if(kind==='rescue'){
        const other=units.filter(unit=>unit.objectiveAsset==='rescue').slice(1);
        for(const unit of other)applyMechHitPoints(unit,unit.hp);
      }else if(kind==='colony'||kind==='infrastructure'){
        // Restore the first protected asset if the authored threshold requires all.
        const protectedUnits=units.filter(unit=>unit.objectiveAsset==='protected');
        if(protectedUnits.filter(unit=>unit.hp>0).length<rules.survivors)
          protectedUnits[0].hp=protectedUnits[0].max;
      }
      for(const unit of units.slice(1)){
        if(!missionUnitLive(unit)||!combatHostile(units[0],unit))continue;
        if(kind==='commander'&&!unit.objectiveCommander||kind==='hold'||
           unit.objectiveAsset==='relay')continue;
        applyMechHitPoints(unit,unit.hp);
      }
      finish();
      return campaignObjective.state.outcome;
    },{kind,assets});
    if(kind==='hold'){
      assert.equal(outcome,'defeat','Losing the holdout relay fails the mission even after the round limit');
      assert.ok(await page.evaluate(()=>applyCheckpoint(readCheckpoint())));
      await page.waitForFunction(()=>!battleAssetsPending);
      assert.equal(await page.evaluate(()=>{
        combatRound=campaignObjective.rules.rounds+1;
        finish();
        return campaignObjective.state.outcome;
      }),'victory','The intact relay wins once the final defensive round completes');
    }else assert.equal(outcome,'victory','Expected live result for '+kind);
  }
  assert.equal(captured.size,9);
  console.log('Campaign objectives, rendered assets and manual checkpoint validation passed at '+size.width+'×'+size.height+'.');
}

async function exerciseSectorAtlas(page,includeSectors=true){
  const definitions=await page.evaluate(()=>{
    window.atlasReturn={
      campaign,view:strategyView,system:strategySystem,planet:strategyPlanet,mission:strategyMission,
      selections:[...strategySelections]
    };
    strategySelections.clear();
    return campaignGalaxy.sectors.map(definition=>definition.id);
  });
  const tiles=[],systems=[];
  const viewport=page.viewportSize();
  const tag=viewport.width+'x'+viewport.height;
  try{
    for(const id of definitions){
      const expected=await page.evaluate(id=>{
        const definition=campaignGalaxy.sectors.find(record=>record.id===id);
        campaign={...atlasReturn.campaign,sector:generateSector(147,definition,phase3Forces),
          sectorArchive:[],strategyFocus:{}};
        if(id==='mining-conflict'){
          // Simulate the star-chart fields still stored in older checkpoints.
          campaign.sector.systems[0]={...campaign.sector.systems[0],name:'The Approach',x:29,y:59};
        }
        strategySystem=undefined;
        strategyPlanet=undefined;
        strategyMission=undefined;
        openSectorMap('sector');
        return {title:campaign.sector.name,region:definition.chart.region,count:definition.systems.length,
          art:new URL(strategyAsset(definition.chart.background),location.href).pathname,
          routes:definition.routes.map(([a,b])=>id+'/'+a+' '+id+'/'+b),
          names:definition.systems.map(system=>system.name),
          playable:campaign.sector.systems.map(system=>system.id)};
      },id);
      await page.waitForFunction(art=>{
        const scene=$('strategyScene');
        return scene.naturalWidth>0&&new URL(scene.src).pathname===art&&
          [...$('strategyCards').querySelectorAll('img')].every(image=>image.complete&&image.naturalWidth>0)&&
          !$('strategy').querySelector('.strategy-stage').getAnimations().length;
      },expected.art);
      const record=await page.evaluate(()=>{
        const panel=$('strategy');
        const captions=[...panel.querySelectorAll('.strategy-caption-placed')].map(caption=>caption.getBoundingClientRect());
        const panels=[...panel.querySelectorAll('.strategy-header > *,#strategyIntel,.strategy-footer')]
          .filter(element=>element.offsetWidth).map(element=>element.getBoundingClientRect());
        const fits=(a,b)=>a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1;
        return {
          title:$('strategyTitle').textContent,
          positions:[...$('strategyCards').children].map(element=>[element.style.getPropertyValue('--point-x'),
            element.style.getPropertyValue('--point-y')]),
          buttons:[...$('strategyCards').querySelectorAll('button')].map(element=>element.dataset.destination),
          names:[...panel.querySelectorAll('#strategyCards .strategy-label')].map(element=>element.textContent),
          decorative:[...panel.querySelectorAll('#strategyCards .strategy-unavailable')].every(element=>element.tagName==='DIV'&&element.tabIndex===-1),
          routes:[...panel.querySelectorAll('#strategyGeometry [data-route]')].map(edge=>edge.dataset.route),
          captions:captions.length,
          clear:captions.every((caption,index)=>caption.left>=0&&caption.top>=0&&caption.right<=innerWidth&&caption.bottom<=innerHeight&&
            [...panels,...captions.slice(0,index)].every(other=>fits(caption,other)))
        };
      });
      assert.equal(record.title,expected.title,id);
      assert.equal(record.positions.length,expected.count,id+' stellar count');
      assert.equal(record.captions,expected.count,id+' shows every system designation');
      assert.deepEqual(record.routes,expected.routes,id+' authored routes');
      assert.deepEqual(record.buttons,expected.playable,id+' mission availability');
      assert.deepEqual(record.names,expected.names,id+' canonical system designations');
      assert.ok(record.decorative&&record.clear,id+' survey markers and callouts');
      if(includeSectors){
        const rendered=await page.screenshot({path:path.join(output,'sector-atlas-'+id+'.png')});
        tiles.push({title:expected.title+'  /  '+expected.region,data:rendered.toString('base64'),
          positions:JSON.stringify(record.positions)});
      }

      for(const systemId of record.buttons){
        const destination=page.locator('#strategyCards button[data-destination="'+systemId+'"]');
        const locked=await destination.getAttribute('data-status')==='locked';
        await destination.click();
        let originalSector;
        if(locked){
          assert.equal(await page.evaluate(()=>strategyView),'sector',systemId+' stays on the sector chart before unlock');
          assert.match(await page.locator('#strategyIntel').innerText(),/prerequisites required|fortress locked/i);
          originalSector=await page.evaluate(systemId=>{
            const sector=campaign.sector;
            const snapshot=structuredClone(sector);
            const missions=sectorSystemMissions(sector,systemId);
            const required=new Set(missions.flatMap(mission=>sectorPrerequisiteMissions(sector,mission)));
            for(const mission of required)
              if(!sectorResolution(sector).includes(mission.id)&&!completeSectorMission(sector,mission,true))
                throw Error('Could not resolve atlas prerequisite '+mission.id);
            openSectorMap('sector');
            return snapshot;
          },systemId);
          assert.notEqual(await destination.getAttribute('data-status'),'locked');
          await destination.click();
        }
        await page.locator('#strategy[data-view="system"]').waitFor();
        const orbit=await page.evaluate(()=>{
          const model=strategySectorGeography(campaign.sector).systems.find(record=>record.id===strategySystem);
          const system=strategySystemPositions(campaign.sector,model);
          const pictures=[...$('strategyObjects').querySelectorAll('.strategy-system-star')];
          return {stars:pictures.length,expected:model.companion?2:1,
            orbits:$('strategyGeometry').querySelectorAll('.strategy-orbit').length,
            bodies:system.centers.length,
            scenic:system.centers.filter(({planet})=>planet.decorative).every(({planet})=>{
              const element=[...$('strategyCards').children].find(node=>node.dataset.destination===planet.id);
              return element?.tagName==='DIV'&&element.tabIndex===-1;
            })};
        });
        assert.equal(orbit.stars,orbit.expected,systemId);
        assert.equal(orbit.orbits,orbit.bodies,systemId);
        assert.ok(orbit.scenic&&orbit.bodies>=1,systemId);
        await page.waitForFunction(()=>[...$('strategyObjects').querySelectorAll('img')].every(image=>image.naturalWidth>0));
        await page.waitForFunction(()=>[...$('strategyCards').querySelectorAll('img')].every(image=>image.naturalWidth>0)&&
          !$('strategy').querySelector('.strategy-stage').getAnimations().length);
        const presentation=await page.evaluate(()=>{
          const panel=$('strategy');
          const boxes=selector=>[...panel.querySelectorAll(selector)].map(node=>node.getBoundingClientRect());
          const stars=boxes('.strategy-system-star'), bodies=boxes('.strategy-disc');
          const labels=boxes('.strategy-caption-placed');
          const controls=[...panel.querySelectorAll('#strategyCards button')];
          const hud=boxes('.strategy-header > *,#strategyIntel,.strategy-footer');
          const fits=box=>box.left>=1&&box.top>=1&&box.right<=innerWidth-1&&box.bottom<=innerHeight-1;
          const overlaps=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
          const framed=[...panel.querySelectorAll('.strategy-orbit')].every(orbit=>{
            const matrix=orbit.getScreenCTM();
            return Array.from({length:72},(_,index)=>{
              const angle=index*Math.PI/36;
              return new DOMPoint(orbit.cx.baseVal.value+orbit.rx.baseVal.value*Math.cos(angle),
                orbit.cy.baseVal.value+orbit.ry.baseVal.value*Math.sin(angle)).matrixTransform(matrix);
            }).every(({x,y})=>x>=1&&y>=1&&x<=innerWidth-1&&y<=innerHeight-1);
          });
          return {title:$('strategyTitle').textContent,dominant:stars[0].width>Math.max(...bodies.map(box=>box.width))*1.35,
            framed:framed&&[...stars,...bodies].every(fits),
            separated:[...stars,...bodies].every((box,index,all)=>all.slice(index+1).every(other=>
              Math.hypot(box.x+box.width/2-other.x-other.width/2,box.y+box.height/2-other.y-other.height/2)>=
              (box.width+other.width)/2)),
            hitTargets:controls.every(button=>{
              const box=button.getBoundingClientRect();
              const target=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
              return box.width>=44&&box.height>=44&&button.contains(target);
            }),
            labels:labels.length,
            clear:labels.every((box,index)=>fits(box)&&![...hud,...labels.slice(0,index)].some(other=>overlaps(box,other)))};
        });
        assert.deepEqual({...presentation,title:undefined},{title:undefined,dominant:true,framed:true,separated:true,
          hitTargets:true,labels:orbit.bodies,clear:true},systemId+' at '+tag);
        const screenshot=await page.screenshot({path:path.join(output,'system-'+systemId.replace('/','-')+'-'+tag+'.png')});
        systems.push({title:presentation.title,data:screenshot.toString('base64')});
        await page.keyboard.press('Escape');
        assert.equal(await page.evaluate(()=>document.activeElement.dataset.destination),systemId);
        if(originalSector)await page.evaluate(snapshot=>{
          campaign.sector=snapshot;
          openSectorMap('sector');
        },originalSector);
        if(orbit.stars===2&&id==='mining-conflict')
          await page.evaluate(()=>{window.atlasBinary=campaign.sector.id;});
      }
    }
    assert.equal(systems.length,47);
    if(includeSectors)assert.equal(new Set(tiles.map(tile=>tile.positions)).size,20,'Each region has a different stellar composition');
    assert.equal(await page.evaluate(()=>window.atlasBinary),'mining-conflict');
    const writeSheet=async(tiles,name,marker)=>{
    const sheet=await page.evaluate(async tiles=>{
      const width=480,height=Math.round(480*innerHeight/innerWidth),gap=12,label=30;
      const columns=4,rows=Math.ceil(tiles.length/columns);
      const canvas=document.createElement('canvas');
      canvas.width=columns*width+(columns+1)*gap;
      canvas.height=rows*(height+label)+(rows+1)*gap;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#081523';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      const images=await Promise.all(tiles.map(tile=>new Promise((resolve,reject)=>{
        const image=new Image();
        image.onload=()=>resolve(image);
        image.onerror=reject;
        image.src='data:image/png;base64,'+tile.data;
      })));
      for(const [index,{title}] of tiles.entries()){
        const x=gap+index%columns*(width+gap),y=gap+Math.floor(index/columns)*(height+label+gap);
        ctx.fillStyle='#d2edf6';
        ctx.font='600 17px system-ui';
        ctx.fillText(title,x+4,y+22);
        ctx.drawImage(images[index],x,y+label,width,height);
      }
      const preview=document.createElement('canvas');
      preview.width=1152;
      preview.height=Math.round(canvas.height*preview.width/canvas.width);
      preview.getContext('2d').drawImage(canvas,0,0,preview.width,preview.height);
      return {png:canvas.toDataURL().split(',')[1],preview:preview.toDataURL('image/jpeg',.69).split(',')[1]};
    },tiles);
    fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(sheet.png,'base64'));
    fs.writeFileSync(path.join(output,name+'.jpg'),Buffer.from(sheet.preview,'base64'));
    };
    if(includeSectors)await writeSheet(tiles,'campaign-sector-atlas-contact-sheet','SECTOR_ATLAS_PREVIEW');
    await writeSheet(systems.slice(0,24),'campaign-system-contact-sheet-'+tag,'SYSTEM_ATLAS_PREVIEW_'+tag);
    await writeSheet(systems.slice(24),'campaign-library-02-systems-'+tag,'LAUNCH_ATLAS_PREVIEW_'+tag);
    console.log('Rendered every sector and both mission systems per sector. Validated routes, focus, orbital bodies and binary stars.');
  }finally{
    await page.evaluate(()=>{
      const snapshot=atlasReturn;
      ({campaign,system:strategySystem,planet:strategyPlanet,mission:strategyMission}=snapshot);
      strategySelections.clear();
      for(const [key,value] of snapshot.selections)strategySelections.set(key,value);
      delete window.atlasReturn;
      openSectorMap(snapshot.view);
    });
  }
}

async function exerciseSectorCampaign(page,size) {
  await page.evaluate(()=>{
    leaveMatch();
    setMenuCombatProfile(false);
    Math.random=window.sectorRandomFixture??=sectorRandom(147);
    window.sectorPlayback=[];
    const start=AudioBufferSourceNode.prototype.start;
    const stop=AudioBufferSourceNode.prototype.stop;
    const observed=new WeakMap();
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer){
        const data=this.buffer.getChannelData(0);
        const item={duration:this.buffer.duration,audible:data.some(sample=>Math.abs(sample)>.005),stopped:false,at:performance.now(),
          briefing:this.buffer.sampleRate===22050&&!$('strategy').hidden&&$('strategy').dataset.view==='briefing'};
        observed.set(this,item);
        window.sectorPlayback.push(item);
      }
      return start.apply(this,args);
    };
    AudioBufferSourceNode.prototype.stop=function(...args){
      const item=observed.get(this);
      if(item)item.stopped=true;
      return stop.apply(this,args);
    };
  });
  await page.locator('#newSetup').click();
  await chooseNewCampaign(page,true);
  const tag=size.width+'x'+size.height;
  const shot=async name=>{
    if(!['battlefield','hangar','reserve','friendly-direct','friendly-splash','neutral-direct','neutral-splash','fortress-tactical'].includes(name)){
      if(name.startsWith('planetary-operations')){
        await page.waitForFunction(()=>document.querySelector('img.strategy-surface')?.naturalWidth>0);
      }else await page.waitForFunction(()=>$('strategyScene').naturalWidth>800);
      await page.waitForFunction(()=>[...$('strategy').querySelectorAll('img[src]')].every(image=>image.complete&&image.naturalWidth>0));
      await page.evaluate(()=>Promise.all($('strategy').querySelector('.strategy-stage').getAnimations().map(animation=>animation.finished)));
    }
    const recorded=await page.screenshot({path:path.join(output,'sector-'+name+'-'+tag+'.png')});
    if((size.width===1920||['briefing','reserve','friendly-direct','friendly-splash','neutral-direct','neutral-splash'].includes(name)||size.width===1280&&(name.startsWith('planetary-operations')||['liberation','fortress-tactical','battlefield','completed-galaxy','campaign-victory'].includes(name)))){
      const preview=await page.evaluate(data=>new Promise(resolve=>{
        const source=new Image();
        source.onload=()=>{
          const canvas=document.createElement('canvas');
          canvas.width=570;canvas.height=Math.round(570*source.height/source.width);
          canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
          resolve(canvas.toDataURL('image/jpeg',.58).split(',')[1]);
        };
        source.src='data:image/png;base64,'+data;
      }),recorded.toString('base64'));
      fs.writeFileSync(path.join(output,'sector-preview-'+name+'-'+tag+'.jpg'),Buffer.from(preview,'base64'));
    }
  };
  const screen=async view=>{
    await page.locator('#strategy[data-view="'+view+'"]').waitFor();
    const layout=await page.evaluate(()=>{
      const panel=$('strategy');
      const dims=element=>{
        const {left,top,right,bottom}=element.getBoundingClientRect();
        return {left,top,right,bottom};
      };
      const controls=controllerControls(panel);
      return {width:innerWidth,height:innerHeight,overflow:getComputedStyle(panel).overflowX,
        frame:dims(panel),intel:dims($('strategyIntel')),controls:controls.map(dims)};
    });
    assert.equal(layout.overflow,'clip','decorative star charts cannot create a horizontal scroll region');
    for(const box of [layout.frame,layout.intel,...layout.controls])
      assert.ok(box.left>=-1&&box.right<=layout.width+1&&box.top>=-1&&box.bottom<=layout.height+1,
        view+' fits viewport: '+JSON.stringify(layout));
  };
  const press=button=>page.evaluate(button=>controllerButton(button,controllerScope(),controllerContext(controllerScope())),button);
  await screen('galaxy');
  if(size.width===1280&&size.height===800)await exerciseCampaignExit(page);
  if(size.height===800||size.width===1920)await exerciseSpatialChart(page,size);
  await page.locator('#strategyCards [data-destination="breadbasket"]').focus();
  await shot('galaxy');
  await press(0);
  await screen('sector');
  await shot('map');
  assert.ok(await page.evaluate(()=>{
    const nodes=[...$('strategyCards').children];
    const controls=controllerControls($('strategy'));
    return nodes.length===3&&nodes.filter(node=>node.tagName==='BUTTON').length===2&&controls.length===2&&
      nodes.filter(node=>node.classList.contains('strategy-unavailable')).every(node=>node.tagName!=='BUTTON'&&node.tabIndex===-1)&&
      nodes.every(node=>node.style.getPropertyValue('--faction'))&&
      [...$('strategy').querySelectorAll('canvas')].every(icon=>getComputedStyle(icon).backgroundColor==='rgba(0, 0, 0, 0)'&&
        icon.clientWidth===icon.clientHeight);
  }),'unavailable locations are decorative and faction marks are square and transparent');
  await press(1);
  await screen('galaxy');
  await page.keyboard.press('Enter');
  await screen('sector');
  const sector=await page.evaluate(()=>JSON.parse(JSON.stringify(campaign.sector)));
  let survivor, refitVoiceVerified=false;
  for(let index=0;index<sector.missions.length;index++){
    const destination=await page.evaluate(()=>strategyView);
    if(destination==='sector'){
      await press(0);
      await screen('system');
    }
    if(destination!=='briefing'&&destination!=='missions'){
      if(index===0){
        await shot('systems');
        assert.ok(await page.evaluate(()=>{
          const planet=campaign.sector.planets.find(item=>item.id===campaign.sector.missions[0].planetId);
          const button=document.activeElement;
          return button.matches('.strategy-planet')&&
            button.style.getPropertyValue('--faction')===strategyColor(planet.owner)&&
            $('strategyIntel').textContent.includes(planet.name)&&
            !($('strategyIntel').textContent.includes(campaign.sector.missions[0].objective));
        }),'system focus reports the real planet and its faction without a mission objective');
      }
      await press(0);
      await screen('missions');
      if(index===0){
        assert.ok(await page.evaluate(()=>{
          const stage=$('strategy').querySelector('.strategy-surface');
          const world=campaign.sector.planets.find(planet=>planet.id===strategyPlanet);
          const missions=campaign.sector.missions.filter(mission=>mission.planetId===world.id);
          const map=[...$('strategyCards').children];
          const frame=stage;
          if(!frame)return false;
          const unlocked=map.filter(node=>node.dataset.status==='available');
          const legal=missions.filter(mission=>sectorMissionAvailable(campaign.sector,mission)).map(mission=>mission.id);
          return !!stage.dataset.orbitalAsset&&!$('strategyScene').getAttribute('src')&&map.length===missions.length&&
            map.every(node=>node.querySelector('.strategy-site-symbol'))&&unlocked.length===legal.length&&
            unlocked.some(node=>node===document.activeElement)&&
            map.every(node=>node.matches('button')===
              (legal.includes(node.dataset.destination)||node.dataset.status==='locked'))&&
            $('strategyProgressLabel').textContent==='Planet progress'&&
            $('strategyProgressCount').textContent==='0 / '+missions.length;
        }),'Planetary map renders shaded terrain, geographic mission nodes, per-planet progress and only accessible focus');
        await shot('planetary-operations');
      }
      await press(0);
      await screen('briefing');
    }
    if(destination==='missions'){
      const focused=await page.evaluate(()=>document.activeElement?.dataset.destination);
      const enabled=page.locator('#strategyCards button[data-destination]');
      assert.ok(await enabled.count()>0,'A post-battle mission map must contain a playable destination');
      await page.locator('#strategyCards button[data-destination="'+focused+'"]').focus();
      await press(0);
      await screen('briefing');
    }
    const mission=await page.evaluate(()=>campaign.sector.missions.find(item=>item.id===strategyMission));
    const missionRound=sector.missions.findIndex(item=>item.id===mission.id)+1;
    assert.ok(missionRound>0);
    const missionSpeech=await page.evaluate(mission=>{
      const planet=campaign.sector.planets.find(world=>world.id===mission.planetId);
      return campaignMissionBriefing(campaign.sector,mission,planet);
    },mission);
    assert.ok((await page.locator('#strategyIntel').textContent()).includes(missionSpeech.story));
    await page.waitForFunction(()=>environmentArt[biome]?.readyForBattle||Object.values(environmentArt).some(art=>art.readyForBattle));
    if(index===0){
      const duration=await page.evaluate(async text=>{
        const manifest=await fetch(kristinVoiceRoot+'manifest.json?v='+gameBuild.version).then(r=>r.json());
        return manifest.clips[combatVoiceKey(text)][1]/manifest.sampleRate;
      },missionSpeech.lines[0]);
      const audible=async n=>page.waitForFunction(({duration,n})=>window.sectorPlayback.filter(
        mark=>Math.abs(mark.duration-duration)<.01&&mark.audible).length===n,{duration,n});
      await audible(1);
      await page.locator('.strategy-transmission[data-voice="playing"]').waitFor();
      const briefingAction=page.locator('#strategyAction');
      assert.equal(await briefingAction.textContent(),'Ⓐ DEPLOY');
      assert.equal(await briefingAction.isDisabled(),false);
      assert.equal(await briefingAction.evaluate(button=>getComputedStyle(button).getPropertyValue('--frame').trim()),'#ffd358');
      await shot('briefing');
      await verifyPublicChassisLabels(page,'#briefingChassis',[0,4]);
      assert.equal(await page.locator('#strategySave').count(),0,'Briefing has no strategic save control');
      await page.locator('#briefingChassis button').nth(1).hover();
      const styling=await page.evaluate(()=>[...$('briefingChassis').children].map(card=>{
        const canvas=card.querySelector('canvas'),art=getComputedStyle(canvas),button=getComputedStyle(card);
        return {name:card.dataset.chassis,width:card.getBoundingClientRect().width,opacity:Number(art.opacity),disabled:card.disabled,
          artBackground:art.backgroundColor,artBorder:art.borderTopWidth,artShadow:art.boxShadow,
          background:button.backgroundColor,shadow:button.boxShadow,selected:card.getAttribute('aria-pressed')==='true'};
      }));
      for(const style of styling){
        const expected={...style,opacity:style.selected?1:.88,artBackground:'rgba(0, 0, 0, 0)',artBorder:'0px',
          artShadow:'none',background:'rgba(0, 0, 0, 0)',shadow:'none'};
        assert.ok(style.width>80,JSON.stringify(style));
        assert.deepEqual(style,expected,'Holographic chassis styling');
      }
      assert.equal(styling.filter(card=>card.selected).length,1);
      await page.keyboard.press('Escape');
      await screen('missions');
      assert.ok(await page.evaluate(duration=>window.sectorPlayback.some(mark=>
        Math.abs(mark.duration-duration)<.01&&mark.stopped),duration));
      await press(1);
      await screen('system');
      await page.locator('#strategyCards button').first().tap();
      await screen('missions');
      await page.locator('#strategyCards button').first().tap();
      await screen('briefing');
      await audible(2);
      await page.waitForFunction(()=>$('strategyScene').naturalWidth>800);
    }
    const refitNotice=page.locator('#briefingRefitNotice');
    assert.equal(await refitNotice.textContent(),'Surviving units refit when all planetary objectives are complete.');
    assert.ok(await refitNotice.evaluate(element=>{
      const {left,top,width,height}=element.getBoundingClientRect();
      return element===document.elementFromPoint(left+width/2,top+height/2);
    }),'The refit notice is visible above the environment artwork');
    if(index>0){
      const losses=await page.evaluate(()=>campaign.lostChassis.map(seat=>{
        const invested=campaignRecoveryInvestment(campaign,seat);
        return {seat,invested,percent:Math.floor(100*invested/campaignRecoveryCost(seat))};
      }));
      assert.equal(await page.locator('#briefingChassis button:disabled').count(),losses.length);
      for(const {seat,invested,percent} of losses){
        const card=page.locator('#briefingChassis [data-briefing-chassis="'+seat+'"]');
        assert.equal(await card.isDisabled(),true);
        assert.equal(await card.locator('.briefing-chassis-state').textContent(),
          invested?'RECONSTRUCTING · '+percent+'%':'OUT OF COMMISSION');
        assert.equal(await card.locator('.reconstruction-segments [data-filled]').count(),invested);
      }
    }
    if(index===0){
      // Start a fresh transmission immediately before controller confirmation.
      await page.keyboard.press('Escape');
      await screen('missions');
      await page.locator('#strategyCards button[data-destination="'+mission.id+'"]').focus();
      await press(0);
      await screen('briefing');
      await page.locator('.strategy-transmission[data-voice="playing"]').waitFor();
      assert.equal(await page.locator('#strategyAction').isDisabled(),false);
    }
    await page.waitForFunction(()=>$('strategyAction').disabled===false,null,{timeout:45000});
    assert.equal(await page.locator('#strategyAction').textContent(),'Ⓐ DEPLOY');
    const activeVoice=index===0?await page.evaluate(()=>window.sectorPlayback.findLastIndex(clip=>clip.briefing&&clip.audible&&!clip.stopped)):null;
    await press(0);
    if(index===0)assert.ok(await page.evaluate(i=>window.sectorPlayback[i]?.stopped,activeVoice),'Controller deploy stops the active briefing recording');
    assert.equal(await page.locator('#commandChassis').isVisible(),false,'Campaign deploys directly from the briefing');
    await page.waitForFunction(target=>inMatch&&round===target&&!windWarning&&!groundDeploymentPending(),missionRound).catch(async error=>{
      const state=await page.evaluate(()=>({round,inMatch,busy,paused,windWarning,groundDeploymentPending:groundDeploymentPending(),
        view:strategyView,screen:commandScreen,selectedChassis:briefingChassisSelection?.t,
        activeMission:activeSectorMission()?.id})).catch(error=>({diagnosticsUnavailable:error.message}));
      throw new Error('Campaign deployment did not finish for '+mission.id+': '+JSON.stringify(state),{cause:error});
    });
    assert.equal(await page.evaluate(()=>campaign.sector.missions[round-1].id),mission.id);
    if(mission.fortress&&size.width===1280&&size.height===800)await shot('fortress-tactical');
    if(index===0){
      await page.waitForFunction(()=>environmentArt[biome]?.ready&&environmentArt[biome].background?.image.naturalWidth);
      await shot('battlefield');
      await exerciseDirectionalParity(page,'combat');
      if(size.width===1280&&size.height===800)await exerciseOrbitalDirectionalParity(page);
      if(size.width===1280&&size.height===800){
        for(const [relation,sample] of [['friendly','direct'],['friendly','splash'],['neutral','direct'],['neutral','splash']]){
          const undo=await page.evaluate(({relation,sample})=>{
            const actor=units[0],escort=units[1],mission=activeSectorMission();
            const saved={angle:actor.angle,power:actor.power,facing:actor.facing,x:escort.x,wind,gravity,
              participants:mission.participants??null};
            mission.participants=[{id:escort.factionId,relation}];
            wind=0;gravity=projectileTuning.referenceGravity;
            actor.angle=10;actor.power=75;actor.facing=1;
            const forecast=aimPrediction(launch(actor,actor.angle,actor.power,0,1),actor,
              collisionBodies().filter(body=>body.unit===actor)).contact;
            if(!forecast||forecast.kind!=='terrain')throw Error('Could not locate a terrain impact for the aiming fixture');
            const start=sample==='direct'?actor.x+70:forecast.x+25;
            const end=sample==='direct'?forecast.x:forecast.x+110;
            for(let x=start;x<Math.min(W-30,end);x+=3){
              escort.x=x;
              if(friendlyTrajectoryRisk(actor,0)&&tacticalAimCache.predicted?.contact.kind===(sample==='direct'?'mech':'terrain')){
                sync();
                return saved;
              }
            }
            throw Error('Could not place a friendly in '+sample+' coverage');
          },{relation,sample});
          await page.waitForFunction(expected=>friendlyAimReadout?.text.startsWith(expected.toUpperCase()+' FIRE RISK'),relation);
          if(relation==='neutral'&&sample==='direct'){
            const labels=await page.evaluate(()=>{
              const actor=units[0], unit=units[1], factionId=unit.factionId;
              const vehicle={t:2,x:unit.x,hp:50,max:50,ai:true,factionId,vehicleId:'rampart'};
              const aircraft={x:Math.max(60,Math.min(W-60,unit.x)),y:145,hp:50,max:50,ai:true,
                aircraftId:'talon',factionId,facing:1};
              const drawPoly=poly,drawText=g.fillText,drawInsignia=drawFactionInsignia;
              const previousAircraft=aircraftSupport.active, previousAim=orbitalAim;
              let captured;
              poly=function(points,fill,stroke){captured.outline=stroke;drawPoly(points,fill,stroke);};
              g.fillText=function(text,...args){captured.text.push(text);drawText.call(this,text,...args);};
              drawFactionInsignia=function(...args){captured.insignia=true;return drawInsignia(...args);};
              const record=draw=>{
                prepareTacticalLabels(units);
                captured={text:[],insignia:false};
                draw();
                return captured;
              };
              try{
                const groundUnit=record(()=>healthHUD(unit,1));
                const tank=record(()=>healthHUD(vehicle,2));
                aircraftSupport.active=aircraft;
                const plane=record(()=>drawCombatAircraftStatus());
                aircraftSupport.active=previousAircraft;
                orbitalAim={x:unit.x,acquired:true};
                const strike=analyzeOrbitalTarget(unit.x,actor);
                updateOrbitalIntelligence();
                return {groundUnit,tank,plane,expected:neutralTacticalColor,
                  orbitalRisk:orbitalAim.friendlyRisk,orbitalColor:orbitalAim.color,
                  warned:strike.neutral.some(contact=>contact.unit===unit)&&$('orbitalFriendlyStatus').textContent.includes('NEUTRAL')};
              }finally{
                poly=drawPoly;g.fillText=drawText;drawFactionInsignia=drawInsignia;
                aircraftSupport.active=previousAircraft;orbitalAim=previousAim;
              }
            });
            for(const label of [labels.groundUnit,labels.tank,labels.plane]){
              assert.ok(label.text.includes('NEUTRAL')&&label.insignia,JSON.stringify(label));
              assert.equal(label.outline,labels.expected);
            }
            assert.ok(labels.warned&&labels.orbitalRisk);
            assert.equal(labels.orbitalColor,'#ffe275');
          }
          await shot(relation+'-'+sample);
          await page.evaluate(saved=>{
            Object.assign(units[0],{angle:saved.angle,power:saved.power,facing:saved.facing});
            units[1].x=saved.x;wind=saved.wind;gravity=saved.gravity;
            if(saved.participants)activeSectorMission().participants=saved.participants;
            else delete activeSectorMission().participants;
            sync();
          },undo);
        }
      }
      await page.evaluate(()=>{
        const other=units[1],dead=units[0];
        const spare=remainingReserves().find(t=>t!==dead.t);
        campaign.roster[spare]=campaignInitialLoadout(campaign,spare);
        campaign.roster[spare].equipment={...equipmentInventory(),armour:0,shield:2};
        dead.equipment={...equipmentInventory(),orbital:1,armour:1,shield:1};
        dead.orbitalCharge=0;
        dead.orbitalUsed=false;
        if(!activateEquipment(dead,'orbital'))throw Error('Could not consume the active chassis power cell');
        deliverScavengerRecovery({pilot:0,route:[{cargo:{equipment:'armour',upgradeSlot:1,armour:0}}]});
        applyMechHitPoints(dead,dead.hp);
        finish();
        if(!other||!reserveDeployment)throw Error('The loss did not call the reserves');
        for(let tick=0;tick<310&&reserveDeployment?.phase==='loss';tick++)tickBattleEnding();
      });
      assert.deepEqual(await page.locator('#reserveCards button').evaluateAll(cards=>
        cards.map(card=>Number(card.dataset.chassis))),[0,4]);
      assert.equal(await page.locator('#reserveCards button:not(:disabled)').count(),1);
      assert.match(await page.locator('#reserveRefitNotice').textContent(),/Surviving units refit when all planetary objectives are complete/);
      assert.match(await page.locator('#reserveEquipment').textContent(),/Energy Shield ×2/);
      await shot('reserve');
      await page.locator('#reserveDeploy').click();
      await page.waitForFunction(()=>!reserveDeployment&&units[0].hp>0);
      survivor=await page.evaluate(()=>units[0].t);
      assert.deepEqual(await page.evaluate(()=>{
        const archived=campaign.destroyedInventory[campaign.lostChassis[0]];
        return [units[0].equipment.shield,units[0].equipment.armour,units[0].ammoUpgrades[1]??0,
          archived.equipment.shield,archived.equipment.armour,archived.equipment.orbital,archived.ammoUpgrades[1]];
      }),[2,0,0,1,2,0,1]);
    }
    if(index===1){
      assert.equal(await page.evaluate(()=>units[0].t),survivor);
      const restored=await page.evaluate(()=>{
        if(!saveCheckpoint())return {reason:'manual checkpoint was not written'};
        const checkpoint=readCheckpoint();
        if(!checkpoint.state)return {reason:checkpoint.error};
        const saved=JSON.stringify(campaign.sector), savedLosses=campaign.lostChassis.length;
        return {loaded:restore(),sector:JSON.stringify(campaign.sector)===saved,
          reserves:campaign.lostChassis.length===savedLosses,round};
      });
      assert.deepEqual(restored,{loaded:true,sector:true,reserves:true,round:missionRound},
        'Manual reload retains sector, environmental choices and reserves');
      await page.waitForFunction(()=>!battleAssetsPending||battlefieldLoad?.failed);
      assert.equal(await page.evaluate(()=>battlefieldLoad?.failed??false),false,
        'Restored battle artwork is ready: '+JSON.stringify(await page.evaluate(()=>battlefieldLoadingSnapshot())));
    }
    await page.evaluate(()=>{
      cancelAI();resetAtmosphere();groundArrival=groundArrivalEnd;
      if(missionState){
        missionState.commandUnlocked=true;
        missionState.health.command=1;
        const command=fortressStructures().find(part=>part.id==='command');
        damageFortress(units[0],command.x,ground(command.x),part=>({amount:part.id==='command'?100:0,direct:true}));
      }else for(const unit of units.slice(1))applyMechHitPoints(unit,unit.hp);
      finish();
    });
    await page.locator('#resultAction').waitFor();
    const reward=page.locator('#ammoUpgradeCards button:not(:disabled)').first();
    if(await reward.isVisible())await reward.click();
    assert.equal(await page.evaluate(()=>campaign.sector.completed.length),index+1);
    const manualBefore=await page.evaluate(()=>localStorage.getItem(campaignSaveKey));
    const playbackStart=await page.evaluate(()=>window.sectorPlayback.length);
    const planetComplete=await page.evaluate(planetId=>campaign.sector.missions.filter(mission=>mission.planetId===planetId)
      .every(mission=>campaign.sector.completed.includes(mission.id)),mission.planetId);
    await page.locator('#resultAction').click();
    let resumed=await page.evaluate(()=>readCheckpoint('campaign').state);
    assert.ok(resumed?.strategic&&resumed.campaign.sector.completed.includes(mission.id),'Battle resolution autosaves the completed mission');
    const priorCheckpoint=JSON.parse(manualBefore);
    if(resumed.view==='recommission'){
      priorCheckpoint.campaign.progression.recovery.introduced=true;
      priorCheckpoint.campaign.progression.recoveryExplained=true;
    }
    assert.deepEqual(resumed,priorCheckpoint,'Continuing saves the introduction without reapplying rewards');
    if(planetComplete){
      assert.ok(await page.evaluate(id=>campaign.refittedPlanets.includes(id)&&
        campaign.lostChassis.every(chassis=>!campaign.roster[chassis]&&campaign.destroyedInventory[chassis])&&
        Object.values(campaign.roster).every(record=>!record.energyShield&&!(record.failedSystems?.length)),mission.planetId));
    }
    if(resumed.view==='recommission'){
      const {materials}=resumed.campaign.progression;
      const selected=await page.evaluate(()=>recoverySelection);
      const due=await page.evaluate(target=>campaignRecoveryCost(target)-campaignRecoveryInvestment(campaign,target),selected);
      const spend=Math.min(materials,due,2);
      assert.ok(await page.locator('#strategyAux').isHidden());
      for(let i=0;i<spend;i++){
        await page.locator('#strategyAction').click();
        assert.equal(await page.evaluate(()=>campaign.progression.materials),materials-i-1);
      }
      await page.waitForFunction(()=>strategyView!=='recommission');
      resumed=await page.evaluate(()=>readCheckpoint('campaign').state);
      assert.equal(resumed.campaign.progression.materials,materials-spend);
    }
    if(planetComplete){
      if(!refitVoiceVerified){
        refitVoiceVerified=true;
        const durations=await page.evaluate(async()=>{
          const index=await fetch(kristinVoiceRoot+'manifest.json?v='+gameBuild.version).then(response=>response.json());
          return ['Planet secured.','Full combat refit complete.'].map(text=>
            index.clips[combatVoiceKey(text)][1]/index.sampleRate);
        });
        await page.waitForFunction(({playbackStart,durations})=>{
          const played=window.sectorPlayback.slice(playbackStart).filter(item=>item.audible);
          const secured=played.findIndex(item=>Math.abs(item.duration-durations[0])<.005);
          return secured>=0&&played.slice(secured+1).some(item=>Math.abs(item.duration-durations[1])<.005&&
            item.at-played[secured].at>=durations[0]*1000-130);
        },{playbackStart,durations});
      }
    }
    const current=sector.planets.find(target=>target.id===mission.planetId);
    const expectedReturn=await page.evaluate(current=>{
      const sector=campaign.sector;
      const pending=sector.missions.filter(item=>!sectorResolution(sector).includes(item.id));
      const offered=pending.filter(item=>sectorMissionAvailable(sector,item));
      const world=offered.find(item=>item.planetId===current.id);
      const system=offered.find(item=>sector.planets.find(planet=>planet.id===item.planetId).systemId===current.systemId);
      if(world)return {view:'missions',target:world.id};
      if(system)return {view:'system',target:system.planetId};
      return {view:pending.length?'sector':'galaxy'};
    },current);
    await screen(expectedReturn.view);
    assert.equal(resumed.view,expectedReturn.view);
    if(expectedReturn.target)assert.equal(await page.evaluate(()=>document.activeElement?.dataset.destination),expectedReturn.target);
    if(expectedReturn.view==='missions')await shot('planetary-operations-continued');
    if(expectedReturn.view!=='galaxy'){
      const completed=page.locator('#strategyCards [data-completed]').first();
      if(await completed.count())assert.equal(await completed.evaluate(node=>node.tabIndex),-1);
    }
    assert.ok(await page.evaluate(()=>{
      if(!['system','system-report'].includes(strategyView))return true;
      const missions=sectorSystemMissions(campaign.sector,strategySystem);
      const done=missions.filter(mission=>campaign.sector.completed.includes(mission.id)).length;
      return $('strategyProgress').children.length===missions.length&&
        $('strategyProgress').querySelectorAll('.secured').length===done&&
        $('strategyProgressCount').textContent===done+' / '+missions.length;
    }),'system segments count only the selected system');
    if(index===0&&size.width===1280&&size.height===800){
      const original=await page.evaluate(()=>JSON.stringify(campaign.sector.completed));
      if(expectedReturn.view==='missions'){await press(1);await screen('system');}
      if(expectedReturn.view==='system'||expectedReturn.view==='missions')await press(1);
      await screen('sector');
      await press(1);
      await screen('galaxy');
      await page.locator('#strategyCards [data-destination="trade-blockade"]').click();
      await screen('sector');
      assert.equal(await page.evaluate(()=>campaign.sector.completed.length),0);
      await press(1);
      await screen('galaxy');
      await page.locator('#strategyCards [data-destination="breadbasket"]').click();
      await screen('sector');
      assert.equal(await page.evaluate(()=>JSON.stringify(campaign.sector.completed)),original);
      await press(0);
      await screen('system');
    }
  }
  assert.ok(await page.evaluate(()=>campaign.sector.liberated&&campaign.sector.planets.every(planet=>planet.owner==='player')));
  await page.waitForFunction(async()=>{
    if(window.liberationClipDuration===undefined){
      const manifest=await fetch(kristinVoiceRoot+'manifest.json?v='+gameBuild.version).then(response=>response.json());
      window.liberationClipDuration=manifest.clips[combatVoiceKey(sectorVoiceBriefings.liberation[0])][1]/manifest.sampleRate;
    }
    return window.sectorPlayback.some(clip=>clip.audible&&Math.abs(clip.duration-window.liberationClipDuration)<.01);
  });
  await page.waitForFunction(()=>campaignLibraryLoaded&&$('strategyCards').children.length===20);
  const finishedSector=page.locator('#strategyCards [data-completed]');
  assert.equal(await finishedSector.count(),1,'Liberated sectors remain visible');
  assert.equal(await finishedSector.evaluate(node=>node.tabIndex),-1);
  assert.equal(await page.locator('#strategyCards button').count(),19);
  assert.notEqual(await page.evaluate(()=>document.activeElement?.dataset.destination),await finishedSector.getAttribute('data-destination'));
  await finishedSector.evaluate(node=>node.click());
  await screen('galaxy');
  if(size.width===1280&&size.height===800){
    await shot('completed-galaxy');
    await page.evaluate(()=>{
      const done=campaignGalaxy.sectors.filter(item=>item.available!==false).map(item=>item.id);
      campaign.liberatedSectors=done.filter(id=>id!==done.at(-1));
      if(campaignLiberationProgress(campaign).victory)throw Error('Declared victory with a sector unfinished');
      campaign.liberatedSectors=done;
      if(campaignLiberationProgress(campaign).victory)throw Error('An old sector flag overrode an unfinished archived sector');
      for(const archived of campaign.sectorArchive){
        for(let pending=sectorOperations(archived).available[0];pending;pending=sectorOperations(archived).available[0])
          if(!completeSectorMission(archived,pending,true))throw Error('Cannot resolve '+pending.id);
        if(sectorOperations(archived).status!=='secured')throw Error('Archive remains unfinished: '+archived.id);
      }
      openSectorMap(campaignResultDestination(campaign).view);
    });
    await screen('campaign-victory');
    assert.equal(await page.locator('#strategyTitle').textContent(),'Campaign victory');
    await shot('campaign-victory');
    await press(1);
    await screen('campaign-victory');
    await press(0);
    await page.locator('#commandHome').waitFor();
  }
  console.log('Galactic route, navigation, actual briefing audio with navigation and cancellation, reserve, checkpoint and five mission outcomes passed at '+tag);
}

async function exerciseBriefingArtworkFallback(page,size,catalog) {
  const scenarios=[
    {world:'Highlands',id:'highlands',label:'no-thumbnail'},
    {world:'Frozen',id:'arctic-research-colony-01',label:'missing-thumbnail'}
  ];
  for (const {world,id,label} of scenarios) {
    const entry=catalog.find(art=>art.id===id);
    if(entry)await page.route('**/'+entry.directory+'/thumbnail.webp*',route=>route.abort());
    const requested=[];
    const onRequest=request=>{
      const url=new URL(request.url());
      if(url.pathname.includes('/assets/environments/'))requested.push(url.pathname);
    };
    page.on('request',onRequest);
    const original=await page.evaluate(({world,id})=>{
      leaveMatch();
      $('mode').value='campaign';
      newCampaign();
      round=1;
      campaign.route[0]=world;
      campaign.environments[0]=id;
      briefing(true);
      return new URL(environmentDefinitions[world].background,location.href).pathname;
    },{world,id});
    await page.waitForFunction(original=>{
      const image=briefingSceneRequest?.image;
      if (!image?.naturalWidth || new URL(image.src).pathname!==original) return false;
      const reference=document.createElement('canvas');
      reference.width=1100;reference.height=360;
      const expected=reference.getContext('2d');
      drawEnvironmentCover(expected,image,1100,360);
      const pixels=context=>Array.from(context.getImageData(44,80,4,4).data).join(',');
      return pixels($('scene').getContext('2d'))===pixels(expected);
    },original);
    page.off('request',onRequest);
    const thumbnail=entry&&'/assets/environments/'+entry.directory+'/thumbnail.webp';
    assert.deepEqual(requested,entry?[thumbnail,thumbnail,original]:[original]);
    await page.screenshot({path:path.join(output,'briefing-'+label+'-'+size.width+'x'+size.height+'.png')});
  }
  console.log('Briefing loaded and painted the original biome panorama with absent and unavailable thumbnails.');
}

async function exerciseEnvironmentPack(page,size,requests){
  const catalog=await page.evaluate(()=>campaignEnvironmentCatalog.filter(art=>!art.roles));
  assert.deepEqual(requests,[],'title and Mission Control request no authored bitmap');
  for(const entry of catalog){
    const start=performance.now();
    await page.evaluate(({biome:world,id})=>{
      leaveMatch();
      $('mode').value='campaign';
      newCampaign();
      round=1;
      campaign.route[0]=world;
      campaign.environments[0]=id;
      $('map').value=world;
      briefing(true);
    },entry);
    await page.waitForFunction(()=>briefingSceneRequest?.image.naturalWidth>0);
    assert.ok(requests.at(-1).includes('/'+entry.directory+'/thumbnail.webp'));
    const startRequests=requests.length;
    await page.evaluate(()=>{ $('story').hidden=true; deploy(false,'campaign'); });
    await page.waitForFunction(id=>environmentArt[biome]?.definition.id===id&&
      environmentArt[biome]?.background?.image.naturalWidth&&
      environmentArt[biome]?.materials&&cachedTerrain?.materials===environmentArt[biome].materials,entry.id);
    const metrics=await page.evaluate(()=>{
      cancelAI();resetAtmosphere();groundArrival=groundArrivalEnd;
      const art=environmentArt[biome];
      const ctrl=$('fire').getBoundingClientRect();
      const decoded=[art.background,...Object.values(art.materials),...art.weather]
        .reduce((total,{image})=>total+image.naturalWidth*image.naturalHeight*4,0);
      const x=500;
      // Compare the same cut in every material with enough depth above the soft floor.
      terrain.fill(394);
      terrainRevision++;
      const floor=ground(x);
      if(!excavateTerrain(x,floor,38,0,1,'mortar','Rail Mortar'))throw Error('No crater');
      placeGroundHazard('Inferno Shell',690,ground(690));
      draw();
      return {decoded,environments:Object.keys(environmentArt),world:biome,gravity,
        expectedGravity:biomeGravity(biome),hasGrass:Boolean(art.materials.grass),
        fireVisible:ctrl.width>0&&ctrl.bottom<=innerHeight+1,crater:ground(x)>floor};
    });
    assert.deepEqual(metrics.environments,[entry.biome]);
    assert.equal(metrics.gravity,metrics.expectedGravity);
    assert.equal(metrics.hasGrass,Boolean(entry.grassHeight));
    assert.ok(metrics.fireVisible,entry.id+' Fire control must fit '+size.width+'x'+size.height);
    assert.ok(metrics.crater,entry.id+' crater must deepen the selected terrain column');
    assert.ok(metrics.decoded<16*1024*1024,'decoded asset estimate '+metrics.decoded);
    assert.ok(requests.slice(startRequests).every(url=>url.includes('/'+entry.directory+'/')));
    console.log(entry.id+' '+size.width+'x'+size.height+': '+Math.round(performance.now()-start)+
      ' ms including briefing, '+Math.round(metrics.decoded/1024)+' KiB estimated RGBA');
    await page.screenshot({path:path.join(output,entry.id+'-'+size.width+'x'+size.height+'.png')});
    if(entry.grassHeight){
      assert.equal(await page.evaluate(()=>{
        const art=environmentArt[biome];
        const layer=document.createElement('canvas');
        layer.width=W;layer.height=H;
        const ctx=layer.getContext('2d',{willReadFrequently:true});
        const target=g;
        try{
          g=ctx;
          drawTerrainGrass(art.materials.grass.image,art.definition.grassHeight);
        }finally{g=target;}
        const pixels=x=>{
          let total=0;
          for(let column=x-12;column<=x+12;column++){
            const data=ctx.getImageData(column,Math.round(ground(column))-4,1,3).data;
            for(let i=3;i<data.length;i+=4)if(data[i]>5)total++;
          }
          return total;
        };
        if(pixels(500)!==0||pixels(690)!==0||pixels(620)<=5)return false;
        const loss=terrainVegetationLoss(terrain);
        if(!loss.length||!saveCheckpoint())return false;
        const id=environmentArt[biome].definition.id;
        leaveMatch();
        return restore()&&environmentArt[biome].definition.id===id&&
          JSON.stringify(loss)===JSON.stringify(terrainVegetationLoss(terrain));
      }),true,'environment ID and grass loss restored by a manual checkpoint');
    }
  }
  await exerciseBriefingArtworkFallback(page,size,catalog);
  const fallback=catalog.find(entry=>entry.biome==='Desert');
  // Install routes before any images decode so WebKit cannot reuse a warmed bitmap.
  const fresh=await page.context().browser().newPage({viewport:size,serviceWorkers:'block'});
  try{
    const blocked=[];
    for(const file of ['background.webp','surface-tile.webp']){
      await fresh.route('**/'+fallback.directory+'/'+file+'*',route=>{
        blocked.push(file);
        return route.abort();
      });
    }
    await fresh.goto(page.url(),{waitUntil:'load'});
    await fresh.evaluate(({biome,id})=>requestEnvironmentMaterials(biome,id),fallback);
    await fresh.waitForFunction(()=>environmentArt.Desert?.background?.image.src.includes('/desert/mining-background.webp')&&
      environmentArt.Desert?.materials?.surface?.image.src.includes('/desert/surface-tile.webp'));
    assert.deepEqual(blocked.sort(),['background.webp','background.webp','surface-tile.webp','surface-tile.webp'],
      'Each failed environment asset receives one retry before its biome fallback renders');
  }finally{
    await fresh.close();
  }
  await page.evaluate(()=>leaveMatch());
  assert.deepEqual(await page.evaluate(()=>Object.keys(environmentArt)),[]);
  assert.ok(await page.evaluate(()=>briefingSceneRequest===null&&cachedTerrain===null));
}

async function exerciseExpandedBriefings(page) {
  await page.locator('#newSetup').click();
  await chooseNewCampaign(page);
  await page.waitForFunction(()=>campaignLibraryLoaded&&$('strategyCards').children.length===20);
  assert.equal(await page.locator('#strategyCards button').count(),20);
  await page.waitForFunction(()=>$('strategyScene').naturalWidth>0);
  await page.evaluate(()=>Promise.all($('strategy').querySelector('.strategy-stage').getAnimations().map(animation=>animation.finished)));
  const captions=page.locator('#strategyCards .strategy-caption-placed');
  const missing=await page.locator('#strategyCards .strategy-node').evaluateAll(nodes=>nodes.filter(node=>
    !node.querySelector('.strategy-caption-placed')).map(node=>({id:node.dataset.destination,
    label:node.querySelector('.strategy-label').textContent,x:node.style.getPropertyValue('--point-x'),
    y:node.style.getPropertyValue('--point-y')})));
  assert.equal(await captions.count(),20,'Every launch sector label is visible '+JSON.stringify(missing));
  const overlaps=await captions.evaluateAll(labels=>{
    const boxes=labels.map(label=>label.getBoundingClientRect());
    return boxes.flatMap((box,i)=>boxes.slice(i+1).flatMap((other,j)=>
      box.left<other.right&&box.right>other.left&&box.top<other.bottom&&box.bottom>other.top?
        [[labels[i].innerText,labels[i+j+1].innerText]]:[]));
  });
  assert.deepEqual(overlaps,[],'The launch galaxy keeps all 20 sector labels readable');
  await page.screenshot({path:path.join(output,'expanded-galactic-operations.png')});
  await page.evaluate(async()=>{
    const manifest=await fetch(kristinVoiceRoot+'manifest.json?v='+gameBuild.version).then(response=>response.json());
    window.expansionManifest=manifest;
    window.expansionPlayback=[];
    const start=AudioBufferSourceNode.prototype.start, stop=AudioBufferSourceNode.prototype.stop;
    const started=new WeakMap();
    AudioBufferSourceNode.prototype.start=function(...args){
      if(window.expansionExpected&&this.buffer?.length===window.expansionExpected){
        const item={length:this.buffer.length,rate:this.buffer.sampleRate,
          audible:this.buffer.getChannelData(0).some(sample=>Math.abs(sample)>.005),
          music:!!themeSource&&audio.state==='running',stopped:false};
        started.set(this,item);
        expansionPlayback.push(item);
      }
      return start.apply(this,args);
    };
    AudioBufferSourceNode.prototype.stop=function(...args){
      const item=started.get(this);
      if(item)item.stopped=true;
      return stop.apply(this,args);
    };
  });
  const plan=await page.evaluate(()=>campaignGalaxy.sectors.filter(definition=>definition.expanded||definition.library===2)
    .flatMap(definition=>definition.stages.map((stage,index)=>({id:definition.id,index}))));
  for(const [position,stage] of plan.entries()){
    const briefing=await page.evaluate(({id,index})=>{
      combatComputer.clear();
      newCampaign();
      campaign.environmentSeed=151;
      selectCampaignSector(campaignGalaxy.sectors.find(definition=>definition.id===id));
      const sector=campaign.sector;
      const mission=sector.missions[index],planet=sector.planets.find(world=>world.id===mission.planetId);
      function meetPrerequisites(target){
        for(const prerequisite of sectorPrerequisiteMissions(sector,target)){
          if(sectorResolution(sector).includes(prerequisite.id))continue;
          meetPrerequisites(prerequisite);
          if(!completeSectorMission(sector,prerequisite))throw Error('Cannot resolve '+prerequisite.id);
        }
      }
      meetPrerequisites(mission);
      if(!sectorMissionAvailable(sector,mission))throw Error('Cannot reach '+mission.id);
      const operations=sectorOperations(sector,sector.missions.filter(item=>item.planetId===planet.id));
      strategySystem=planet.systemId;
      const narrative=campaignMissionBriefing(sector,mission,planet);
      const key=combatVoiceKey(narrative.lines[0]);
      expansionExpected=expansionManifest.clips[key][1];
      openSectorMap('system');
      return {text:narrative.story,key,planetId:planet.id,missionId:mission.id,
        available:operations.available.map(item=>item.id),locked:operations.locked.map(item=>item.id)};
    },stage);
    // Use the supported keyboard path for the rapid briefing sweep. Separate
    // gameplay checks cover pointer and touch navigation through both charts.
    const destination=page.locator('#strategy[data-view="system"] #strategyCards button[data-destination="'+briefing.planetId+'"]');
    await destination.focus();
    await page.keyboard.press('Enter');
    const missionCards=page.locator('#strategy[data-view="missions"] #strategyCards');
    await missionCards.waitFor();
    const buttons=await missionCards.locator('button').evaluateAll(nodes=>
      nodes.map(button=>({id:button.dataset.destination,status:button.dataset.status})));
    assert.deepEqual(buttons.filter(button=>button.status==='available').map(button=>button.id),
      briefing.available,'all eligible missions are deployable in '+briefing.planetId);
    assert.deepEqual(buttons.filter(button=>button.status==='locked').map(button=>button.id),
      briefing.locked,'locked missions are independently inspectable in '+briefing.planetId);
    assert.equal(buttons.length,briefing.available.length+briefing.locked.length);
    await missionCards.locator('button[data-destination="'+briefing.missionId+'"]').focus();
    await page.keyboard.press('Enter');
    await page.locator('#strategy[data-view="briefing"]').waitFor();
    assert.ok((await page.locator('#strategyIntel').textContent()).includes(briefing.text));
    await page.waitForFunction(count=>expansionPlayback.length===count,position+1);
    assert.equal(await page.evaluate(index=>expansionPlayback[index].audible&&
      expansionPlayback[index].rate===22050&&expansionPlayback[index].music,position),true,briefing.key);
    await page.keyboard.press('Escape');
    await page.locator('#strategy[data-view="missions"]').waitFor();
    assert.equal(await page.evaluate(index=>expansionPlayback[index].stopped,position),true,briefing.key+' cancels on exit');
  }
  assert.equal(plan.length,110);
  console.log('All 110 expanded briefings played audible atlas buffers with music, exactly once per visit, then stopped on navigation.');
}

async function exerciseHolographicArtwork(page,logPreview=true) {
  const proof=await page.evaluate(async()=>{
    const statuses=['operational','damaged','destroyed','stage-25','stage-50'];
    const sheet=document.createElement('canvas');
    sheet.width=1200;sheet.height=850;
    const ctx=sheet.getContext('2d');
    ctx.fillStyle='#0c1b29';
    ctx.fillRect(0,0,sheet.width,sheet.height);
    const metrics=[];
    for(const [t,chassis] of types.entries()){
      const row=[];
      for(const [i,status] of statuses.entries()){
        const preview=briefingChassisArtwork(t,status==='damaged'?2:0,status,true);
        await preview.artworkReady;
        const {data}=preview.getContext('2d').getImageData(0,0,preview.width,preview.height);
        let first=preview.height,last=-1;
        for(let y=0;y<preview.height;y++)for(let x=0;x<preview.width;x++){
          if(data[(y*preview.width+x)*4+3]<80)continue;
          first=Math.min(first,y);last=y;
        }
        row.push({height:last-first+1,baseline:preview.height-last});
        const x=i*225+75, y=t*134+30;
        ctx.drawImage(preview,x,y,224,120);
        ctx.strokeStyle='#3a677a';
        ctx.beginPath();ctx.moveTo(x+12,y+118);ctx.lineTo(x+211,y+118);ctx.stroke();
        if(t===0){
          ctx.font='bold 16px system-ui';ctx.fillStyle='#9bdcf1';
          ctx.fillText(status.replace('stage-','Reconstruction '),x+24,21);
        }
      }
      ctx.font='bold 14px system-ui';ctx.fillStyle='#d6eaff';
      ctx.fillText(chassis[0].split(' ').slice(1).join(' '),12,102+t*134);
      metrics.push(row);
    }
    return {metrics,png:sheet.toDataURL('image/png').split(',')[1],preview:sheet.toDataURL('image/jpeg',.52).split(',')[1]};
  });
  for(const [t,row] of proof.metrics.entries()){
    assert.ok(row.every(state=>state.height>0&&state.baseline>=2&&state.baseline<=12),JSON.stringify({t,row}));
    assert.ok(row[2].height<row[0].height*.65,'Collapsed height for seat '+t);
    assert.ok(Math.abs(row[1].height-row[0].height)<=6,'Damage preserves standing height for seat '+t);
    assert.ok(row[2].height<row[3].height&&row[3].height<row[4].height&&row[4].height<row[0].height,
      'Reconstruction rises gradually from the wreck to the standing silhouette for seat '+t);
  }
  fs.writeFileSync(path.join(output,'holographic-chassis-comparison.png'),Buffer.from(proof.png,'base64'));
  if(logPreview)for(const [index,chunk] of proof.preview.match(/.{1,8000}/g).entries())
    console.log('CHASSIS-SCALE '+index+' '+chunk);
}

async function exerciseLongbowArt(page,view) {
  await page.evaluate(()=>{
    leaveMatch();
    newCampaign();
    selectCampaignSector(campaignGalaxy.sectors.find(sector=>sector.id==='frontier-defense'));
    const mission=campaign.sector.missions.find(mission=>mission.id.endsWith('/infrastructure'));
    const planet=campaign.sector.planets.find(planet=>planet.id===mission.planetId);
    if(!sectorMissionAvailable(campaign.sector,mission))throw Error('Cannot reach '+mission.id);
    strategySystem=planet.systemId;strategyPlanet=planet.id;strategyMission=mission.id;
    delete campaign.progression; // Legacy saves owned all six chassis.
    campaign.lostChassis=[1];
    campaign.inventoryVersion=1;
    campaign.roster={...campaign.roster,
      0:{...campaignInitialLoadout(campaign,0),equipment:{shield:3,armour:2,systems:1,orbital:1}},
      3:{...campaignInitialLoadout(campaign,3),equipment:{shield:0,armour:1,systems:0,orbital:2}}};
    openSectorMap('briefing');
  });
  if(view.width===1280&&view.height===800)await exerciseHolographicArtwork(page);
  const label=view.width+'x'+view.height;
  const card=t=>page.locator('#briefingChassis button[data-briefing-chassis="'+t+'"]');
  const owned=[0,4,1,3,2,5];
  for(let count=1;count<=6;count++){
    await page.evaluate(seats=>{
      delete campaign.progression;
      campaign.lostChassis=seats.includes(1)?[1]:[];
      campaign.progression={owned:seats};
      renderBriefingChassis(campaign.sector.missions.find(mission=>mission.id===strategyMission));
    },owned.slice(0,count));
    await verifyPublicChassisLabels(page,'#briefingChassis',owned.slice(0,count));
    await assertUnscrolled(page,'#briefingChassis,#briefingRefitNotice,#strategyIntel,.strategy-footer');
    if(view.width===1280&&view.height===800&&[1,4,6].includes(count))
      await page.screenshot({path:path.join(output,'campaign-roster-'+count+'-'+label+'.png')});
  }
  const wrecks=await page.evaluate(async seats=>{
    const mission=campaign.sector.missions.find(item=>item.id===strategyMission);
    const priorLost=campaign.lostChassis;
    campaign.lostChassis=seats;
    renderBriefingChassis(mission);
    const cards=[...$('briefingChassis').children];
    try{
      return await Promise.all(cards.map(async card=>{
        const t=+card.dataset.chassis,art=card.querySelector('canvas');
        await art.artworkReady;
        const artStyle=getComputedStyle(art);
        return {seat:t,source:art.dataset.artSource===chassisArt[t].wreck,
          visible:art.dataset.artReady==='true'&&art.getBoundingClientRect().width>0,
          fit:artStyle.objectFit,bottom:['50% 100%','center bottom'].includes(artStyle.objectPosition),
          locked:card.disabled&&card.textContent.includes('OUT OF COMMISSION')&&card.querySelector('meter').value===0};
      }));
    }finally{
      campaign.lostChassis=priorLost;
      delete campaign.progression;
      openSectorMap('briefing');
    }
  },owned);
  assert.deepEqual(wrecks,owned.map(seat=>({seat,source:true,visible:true,fit:'contain',bottom:true,locked:true})));
  assert.equal(await card(1).isDisabled(),true);
  await card(0).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await card(2).getAttribute('aria-pressed'),'true','Directional selection skips the destroyed chassis');
  await exerciseDirectionalParity(page,'briefing');
  await card(0).focus();
  await page.waitForFunction(()=>{
    const canvases=[...$('briefingChassis').querySelectorAll('canvas')];
    return canvases.length===6&&canvases.every(canvas=>canvas.dataset.artReady==='true'&&
      canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
        .data.some((value,index)=>index%4===3&&value>16));
  });
  await page.waitForFunction(()=>$('strategyScene').complete&&$('strategyScene').naturalWidth>800);
  await page.evaluate(()=>Promise.all($('strategy').querySelector('.strategy-stage').getAnimations().map(animation=>animation.finished)));
  await page.waitForFunction(()=>$('strategyAction').disabled===false,null,{timeout:45000});
  await card(4).focus();
  await card(4).locator('canvas[data-art-ready]').waitFor();
  await card(4).screenshot({path:path.join(output,'shiverveil-briefing-'+label+'.png')});
  await card(0).focus();
  const referenceFrame=await page.screenshot({path:path.join(output,'dawn-ix-briefing-'+label+'.png')});
  const referencePreview=await page.evaluate(data=>new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>{
      const canvas=document.createElement('canvas');
      canvas.width=720;canvas.height=Math.round(720*image.height/image.width);
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      resolve(canvas.toDataURL('image/jpeg',.65).split(',')[1]);
    };
    image.src='data:image/png;base64,'+data;
  }),referenceFrame.toString('base64'));
  console.log('DAWN_BRIEFING_PREVIEW '+label+' '+referencePreview);
  const stores=page.locator('#briefingChassis .briefing-stores:visible');
  async function checkStores(seat,expected){
    assert.equal(await stores.count(),1);
    assert.equal(await stores.evaluate(row=>row.parentElement.dataset.chassis),String(seat));
    assert.deepEqual(await stores.locator('[data-store]').evaluateAll(items=>items.map(item=>
      [item.dataset.store,item.querySelector('b').textContent,Boolean(item.querySelector('svg'))])),expected);
    assert.ok(await stores.evaluate(row=>{
      const bounds=row.getBoundingClientRect(),bar=row.previousElementSibling.getBoundingClientRect();
      return bounds.top>=bar.bottom&&bounds.left>=row.parentElement.getBoundingClientRect().left&&
        bounds.right<=row.parentElement.getBoundingClientRect().right;
    }),'Selected equipment fits directly below the armour bar');
  }
  await checkStores(0,[['shield','3',true],['armour','2',true],['systems','1',true],['orbital','1',true]]);
  await card(3).click();
  await checkStores(3,[['armour','1',true],['orbital','2',true]]);
  assert.equal(await stores.locator('[data-store=armour]').getAttribute('title'),'Armour Repair Kit ×1');
  assert.equal(await page.locator('.strategy-footer [data-store]').count(),0);
  await assertUnscrolled(page,'#briefingChassis,#briefingRefitNotice,#strategyIntel,.strategy-footer');
  await page.evaluate(()=>{
    $('combatVoiceEnabled').checked=false;
    $('combatVoiceEnabled').dispatchEvent(new Event('change'));
    openSectorMap('briefing');
  });
  await page.locator('.strategy-transmission[data-voice="unavailable"]').waitFor();
  assert.equal(await page.locator('#strategyAction').textContent(),'Ⓐ DEPLOY');
  assert.equal(await page.locator('#strategyAction').isEnabled(),true);
  await page.evaluate(()=>{
    $('combatVoiceEnabled').checked=true;
    $('combatVoiceEnabled').dispatchEvent(new Event('change'));
    const announce=combatComputer.announce;
    try{
      combatComputer.announce=()=>{};
      openSectorMap('briefing');
    }finally{combatComputer.announce=announce;}
  });
  await page.locator('.strategy-transmission[data-voice="unavailable"]').waitFor();
  assert.equal(await page.locator('#strategyAction').textContent(),'Ⓐ DEPLOY');
  assert.equal(await page.locator('#strategyAction').isEnabled(),true);
  await card(3).click();
  await page.locator('#strategyAction').click({timeout:45000});
  await page.waitForFunction(()=>inMatch&&units[0]?.t===3&&!battleAssetsPending&&!windWarning&&!groundDeploymentPending());
  assert.equal(await page.evaluate(()=>units[0].equipment.orbital),2,'Deployment loads the selected chassis inventory');
  const record=async(index,title)=>page.evaluate(({index,title})=>{
    const sheet=window.longbowEvidence??=document.createElement('canvas');
    if(!index){sheet.width=720;sheet.height=340;}
    const context=sheet.getContext('2d');
    const x=index%3*240,y=Math.floor(index/3)*170;
    const pilot=units[0],left=clamp(pilot.x-132,0,W-264);
    const top=clamp(ground(pilot.x)-139,0,H-166);
    context.drawImage(C,left*C.width/W,top*C.height/H,264*C.width/W,166*C.height/H,x,y,240,151);
    context.fillStyle='#07131e';context.fillRect(x,y+151,240,19);
    context.fillStyle='#e1eff4';context.font='12px monospace';context.fillText(title,x+9,y+165);
  },{index,title});
  for(const [index,angle] of [15,65,115,165].entries()){
    await page.evaluate(angle=>{
      units[0].angle=angle;units[0].facing=aimFacing(units[0],angle);
      units[0].energyShield={step:0,version:2};
      const muzzle=muzzleVector(units[0],angle,units[0].facing);
      const joint=mount(units[0],angle,units[0].facing);
      if(Math.abs(Math.hypot(muzzle.x-joint.x,muzzle.y-joint.y)-(joint.len+2))>.001)
        throw Error('Longbow muzzle does not match the mounted cannon');
      draw();
    },angle);
    await record(index,'Elevation '+angle+'°');
    await page.screenshot({path:path.join(output,'longbow-'+angle+'-'+label+'.png')});
  }
  await page.evaluate(()=>{
    const pilot=units[0];
    setAimAngle(pilot,45);
    pilot.power=65;
    fire(0);
    if(shots.length!==1||firingVisual?.unit!==pilot)throw Error('Longbow firing did not start exactly one shot');
    draw();
  });
  await record(4,'Rail Mortar firing');
  await page.screenshot({path:path.join(output,'longbow-firing-'+label+'.png')});
  await page.waitForFunction(()=>!shots.length);
  await page.evaluate(()=>{
    cancelAI();
    const pilot=units[0];
    applyMechHitPoints(pilot,pilot.hp);
    excavateTerrain(pilot.x,ground(pilot.x),31,0,1,'mortar','Rail Mortar');
    for(let tick=0;tick<170;tick++)tickMechVisuals();
    draw();
  });
  await record(5,'Settled wreck');
  await page.screenshot({path:path.join(output,'longbow-wreck-'+label+'.png')});
  const sheet=await page.evaluate(()=>window.longbowEvidence.toDataURL('image/png').split(',')[1]);
  fs.writeFileSync(path.join(output,'longbow-contact-'+label+'.png'),Buffer.from(sheet,'base64'));
  const preview=await page.evaluate(()=>window.longbowEvidence.toDataURL('image/jpeg',.64).split(',')[1]);
  console.log('LONGBOW_PREVIEW '+label+' '+preview);
  await page.evaluate(()=>leaveMatch());
  await page.locator('#newSetup').click();
  await page.locator('[data-command-mode="arcade"]').click();
  await page.locator('#hangarThumbnails button').nth(4).click();
  await page.waitForFunction(()=>{
    const canvas=$('preview');
    return +$('chassis').value===4&&canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
      .data.some((value,index)=>index%4===3&&value>80);
  });
  await page.locator('#preview').screenshot({path:path.join(output,'shiverveil-arcade-'+label+'.png')});
  await page.locator('#new').click();
  await page.waitForFunction(()=>inMatch&&mode==='arcade'&&units[0]?.t===4&&!battleAssetsPending&&!windWarning&&!groundDeploymentPending());
  for(const angle of [10,45,80,100,135,170]){
    await page.evaluate(angle=>{
      const pilot=units[0];
      pilot.x=Math.round(W/2);
      const facing=angle<=90?1:-1;
      pilot.angle=angle;
      pilot.facing=facing;
      const live=mount(pilot,mechWeaponVisualAngle(pilot,facing),facing);
      const muzzle=mountedMuzzleVector(live);
      const projectile=launch(pilot,angle,65,0,facing);
      if(Math.hypot(projectile.x-muzzle.x,projectile.y-muzzle.y)>1e-7)
        throw Error('Shiverveil launch separates from the barrel at '+angle+' degrees');
      draw();
    },angle);
    if(view.width===1280&&[45,135].includes(angle)){
      await page.screenshot({path:path.join(output,'shiverveil-combat-'+angle+'.png')});
    }
  }
}

async function exerciseExpandedBattle(page,definitionId) {
  await page.evaluate(id=>{
    newCampaign();
    campaign.environmentSeed=151;
    selectCampaignSector(campaignGalaxy.sectors.find(sector=>sector.id===id));
    const world=campaign.sector.planets.find(planet=>planet.id===campaign.sector.missions[0].planetId);
    strategySystem=world.systemId;
    openSectorMap('system');
  },definitionId);
  await page.locator('#strategyCards button').first().click();
  await page.locator('#strategy[data-view="missions"] #strategyCards button').click();
  await page.evaluate(async()=>{
    const name=campaign.sector.planets.find(planet=>planet.id===campaign.sector.missions[0].planetId);
    const index=await fetch(kristinVoiceRoot+'manifest.json?v='+gameBuild.version).then(response=>response.json());
    const [start,count,bank]=index.clips[index.destinations[name.id].key];
    const decoder=new OfflineAudioContext(1,1,index.sampleRate);
    const encoded=await fetch(kristinVoiceRoot+index.banks[bank].file+'?v='+gameBuild.version).then(response=>response.arrayBuffer());
    const expected=(await decoder.decodeAudioData(encoded)).getChannelData(0).subarray(start,start+count);
    const prefix=index.clips['computer online'][1]+Math.round(.13*index.sampleRate);
    const play=AudioBufferSourceNode.prototype.start;
    window.testSpokenDestination=null;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(inMatch&&this.buffer?.sampleRate===index.sampleRate&&this.buffer.length>prefix+count){
        const samples=this.buffer.getChannelData(0).subarray(prefix,prefix+count);
        if(samples.every((sample,i)=>sample===expected[i])){
          window.testSpokenDestination=name.id;
          AudioBufferSourceNode.prototype.start=play;
        }
      }
      return play.apply(this,args);
    };
  });
  await page.locator('#strategyAction').click({timeout:45000});
  await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending()&&!battleAssetsPending&&!busy&&turn===0);
  await page.waitForFunction(()=>testSpokenDestination===activeSectorPlanet().id);
  if(definitionId==='trade-blockade'){
    assert.ok(await page.evaluate(()=>{
      const ally=units.find(unit=>battleFactionStatus(unit)==='friendly');
      const foes=units.filter(unit=>combatHostile(units[0],unit));
      const readout=tacticalReadouts.get(ally);
      return ally?.ai&&foes.length>0&&!combatHostile(ally,units[0])&&combatHostile(ally,foes[0])&&
        readout?.role.startsWith('FRIENDLY')&&tacticalFriendly(ally)&&!tacticalFriendly(foes[0]);
    }));
    await page.screenshot({path:path.join(output,'trade-blockade-friendly-escort.png')});
  }
  // Controlled spacing makes the full combat test repeatable. Units, armour,
  // projectiles, wind, enemy turns and victory mechanics remain live.
  await page.evaluate(()=>{
    terrain.fill(412);terrainRevision++;
    units.forEach((unit,index)=>{unit.x=220+165*index;});
    sync();
  });
  let fired=0;
  for(;fired<22;fired++){
    const attack=await page.evaluate(()=>{
      if(over||battleEnding)return false;
      const unit=units[0],living=units.filter(pilot=>pilot.hp>0),enemies=living.filter(pilot=>combatHostile(unit,pilot));
      if(!enemies.length)return false;
      const [min,max]=aimRange(unit);
      const result=chooseBallisticAttack({unit,living,enemies,profile:aiDifficulty(),
        min,max,powerLimit:maxFiringPower(unit),weapons:arsenal(unit),bodies:collisionBodies(),terrainTop:Math.min(...terrain)});
      setAimAngle(unit,result.angle,[min,max]);
      unit.power=result.power;
      fire(result.slot);
      return shots.length>0;
    });
    if(!attack)break;
    await page.waitForFunction(()=>over||battleEnding||turn===0&&!busy&&!windWarning&&shots.length===0,{},{timeout:35000});
  }
  await page.locator('#resultAction').waitFor({timeout:35000});
  assert.ok(fired>=2);
  assert.equal(await page.evaluate(()=>campaign.sector.completed[0]),definitionId+'/entry');
  await page.screenshot({path:path.join(output,'expanded-'+definitionId+'-live-victory.png')});
  console.log(definitionId+' opening battle reached victory in '+fired+' live player attacks with normal enemy retaliation.');
  await page.evaluate(()=>leaveMatch());
}

async function traceExpansionPortrait(page,surface,stage) {
  if(process.env.IRON_ORBIT_PORTRAIT_DIAGNOSTICS!=='1')return;
  const {execFileSync}=require('node:child_process');
  const rows=execFileSync('ps',['-eo','pid=,ppid=,rss=,comm='],{encoding:'utf8'})
    .trim().split('\n').map(line=>line.trim().split(/\s+/,4));
  const descendants=new Set([String(process.pid)]);
  for(let added=true;added;){
    added=false;
    for(const [pid,parent] of rows){
      if(descendants.has(parent)&&!descendants.has(pid)){descendants.add(pid);added=true;}
    }
  }
  const rss=rows.filter(([pid])=>descendants.has(pid)).map(([, ,rss,name])=>[name,Number(rss)]);
  const state=await page.evaluate(()=>({
    requests:imageLoads.size,decodedBytes:imageCacheBytes,active:imageRequestsActive,
    environments:Object.values(environmentArt).map(art=>art.definition.id),
    detachedOwners:[...imageLoads.values()].filter(({image})=>!image.isConnected&&image.parentElement).length,
    voice:combatComputer.voiceCacheUsage(),
    scene:document.querySelectorAll('#strategy img').length,terrain:!!cachedTerrain,
    heap:performance.memory?.usedJSHeapSize
  }));
  console.log('PORTRAIT_RESOURCES '+JSON.stringify({surface:surface?.id,stage,rss,state}));
}

async function exerciseExpandedPortraits(page,inspect=false) {
  const surfaces=await page.evaluate(()=>campaignEnvironmentCatalog.filter(art=>art.portrait&&!art.roles)
    .map(({id,biome,portrait,title})=>({id,biome,portrait,title})));
  for(const surface of surfaces){
    console.log('Rendering expanded portrait and battlefield for '+surface.id);
    await traceExpansionPortrait(page,surface,'start');
    const uri=await page.evaluate(({id,biome,portrait,title})=>{
      newCampaign();
      selectCampaignSector(campaignGalaxy.sectors[0]);
      const sector=campaign.sector;
      const mission=sector.missions[0], planet=sector.planets.find(world=>world.id===mission.planetId);
      const profile=Object.keys(planetVisualProfiles).find(key=>planetVisualProfiles[key].portrait===portrait);
      planet.biome=biome;
      planet.name=title;
      planet.visual={...planet.visual,profile};
      mission.artwork=id;
      campaign.route[0]=biome;
      campaign.environments[0]=id;
      strategySystem=planet.systemId;
      openSectorMap('system');
      return strategyAsset(portrait);
    },surface);
    await page.waitForFunction(url=>[...$('strategyCards').querySelectorAll('img')]
      .some(image=>image.src===new URL(url,location.href).href&&image.naturalWidth>0),uri);
    await page.locator('#strategyCards button').first().click();
    await page.locator('#strategy[data-view="missions"] #strategyCards button').click();
    await page.locator('#strategy[data-view="briefing"]').waitFor();
    await page.waitForFunction(()=>$('strategyScene').naturalWidth>0);
    await page.keyboard.press('Escape');
    await page.locator('#strategy[data-view="missions"]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#strategy[data-view="system"]').waitFor();
    await page.waitForFunction(url=>$('strategyScene').naturalWidth>0&&[...$('strategyCards').querySelectorAll('img')]
      .some(image=>image.src===new URL(url,location.href).href&&image.naturalWidth>0),uri);
    await traceExpansionPortrait(page,surface,'before orbital screenshot');
    const attachedOwners=await page.evaluate(()=>[...imageLoads.values()].filter(({image})=>
      !image.isConnected&&image.parentElement).map(({url})=>url));
    assert.deepEqual(attachedOwners,[],'Cached portraits and star layers do not retain detached strategic map elements');
    const orbit=await page.screenshot({path:path.join(output,'orbit-'+surface.portrait+'.png')});
    await page.locator('#strategyCards button').first().click();
    await page.locator('#strategy[data-view="missions"] #strategyCards button').click();
    await page.locator('#strategyAction').click({timeout:45000});
    await page.waitForFunction(id=>inMatch&&!battleAssetsPending&&environmentArt[biome]?.definition.id===id&&
      environmentArt[biome]?.materials&&cachedTerrain?.materials&&!windWarning&&!groundDeploymentPending(), surface.id);
    assert.equal(await page.evaluate(()=>battlefieldPlanetName(biome)),surface.title);
    await page.evaluate(()=>{
      const point=490,y=ground(point);
      if(!excavateTerrain(point,y,46,0,1,'mortar','Rail Mortar'))throw Error('New terrain did not deform');
      draw();
    });
    await traceExpansionPortrait(page,surface,'before battlefield screenshot');
    const battlefield=await page.screenshot({path:path.join(output,'battlefield-'+surface.portrait+'.png')});
    if(inspect){
      const preview=await page.evaluate(async shots=>{
        const images=shots.map(data=>{
          const image=new Image();
          image.src='data:image/png;base64,'+data;
          return image;
        });
        const canvas=document.createElement('canvas');
        canvas.width=720;canvas.height=225;
        try{
          await Promise.all(images.map(image=>image.decode()));
          const context=canvas.getContext('2d');
          images.forEach((image,index)=>context.drawImage(image,index*360,0,360,225));
          return canvas.toDataURL('image/jpeg',.73).split(',')[1];
        }finally{
          for(const image of images)image.removeAttribute('src');
          canvas.width=canvas.height=0;
        }
      },[orbit.toString('base64'),battlefield.toString('base64')]);
      console.log('EXPANSION_PREVIEW '+surface.portrait+' '+preview);
    }
    await page.evaluate(()=>leaveMatch());
    assert.deepEqual(await page.evaluate(()=>({
      priorEnvironment:Object.keys(environmentArt), terrain:!!cachedTerrain,
      artworkBudget:imageCacheBytes<=imageLoadPolicy.decodedBytes
    })),{priorEnvironment:[],terrain:false,artworkBudget:true},surface.id+' releases inactive battlefield artwork');
    await traceExpansionPortrait(page,surface,'released');
  }
  assert.equal(surfaces.length,8);
  console.log('Captured eight matching orbital portraits and eight actual battlefields after crater excavation, including the reserved Rust preview.');
}

async function exerciseCompleteEnvironmentCatalog(page){
  const entries=await page.evaluate(async()=>{
    const entries=[...campaignArt.values()];
    // Decode every new panorama and thumbnail with at most two live images.
    for(const art of entries.filter(entry=>entry.allocationOnly)){
      for(const [url,width,height] of [[art.background,1672,941],[art.thumbnail,480,270]]){
        const image=new Image();
        image.src=url;
        await image.decode();
        if(image.naturalWidth!==width||image.naturalHeight!==height)throw Error('Artwork resolution '+url);
      }
    }
    return entries.map(art=>{
      const profile=Object.values(planetVisualProfiles).find(record=>record.surface.includes(art.id));
      return {id:art.id,biome:art.biome,title:art.title,allocationOnly:art.allocationOnly,
        portraitUrl:strategyAsset(profile.portrait)};
    });
  });
  assert.equal(entries.length,197);
  for(const biomeName of new Set(entries.map(art=>art.biome))){
    const legacy=entries.filter(art=>art.biome===biomeName&&!art.allocationOnly);
    const added=entries.filter(art=>art.biome===biomeName&&art.allocationOnly);
    const scenes=[added.find(art=>/night|twilight|dusk|aurora|moonlit/i.test(art.id))??added[0],added.at(-1)];
    const rows=[...legacy,...new Set(scenes)], captures=[];
    assert.equal(legacy.length,8);
    for(const entry of rows){
      await page.evaluate(({biome:world,id})=>{
        leaveMatch();
        newCampaign();
        round=1;
        campaign.route[0]=world;
        campaign.environments[0]=id;
        $('map').value=world;
        deploy(false,'campaign');
      },entry);
      await page.waitForFunction(id=>inMatch&&!battleAssetsPending&&environmentArt[biome]?.definition.id===id&&
        environmentArt[biome].materials&&cachedTerrain?.materials,entry.id).catch(async error=>{
        const details=await page.evaluate(()=>({inMatch,biome,pending:battleAssetsPending,
          environment:environmentArt[biome]?.definition.id??null,materials:!!cachedTerrain?.materials}))
          .catch(error=>({diagnosticsUnavailable:error.message}));
        throw new Error('Could not render '+entry.id+': '+JSON.stringify(details),{cause:error});
      });
      const appearance=await page.evaluate(()=>{
        resetAtmosphere();
        groundArrival=groundArrivalEnd;
        const {definition,materials}=environmentArt[biome];
        const layer=document.createElement('canvas');
        layer.width=W;layer.height=H;
        const ctx=layer.getContext('2d',{willReadFrequently:true});
        const target=g;
        // At the common edge of reflected tiles, neighboring texels should
        // share the same source edge with no abrupt material seam.
        function seam(asset,x,width) {
          ctx.clearRect(0,0,W,H);
          drawEnvironmentTiles(asset.image,width);
          const pixels=ctx.getImageData(x-1,0,2,Math.min(H,250)).data;
          let sum=0;
          for(let i=0;i<pixels.length;i+=8)for(let channel=0;channel<3;channel++)sum+=Math.abs(pixels[i+channel]-pixels[i+4+channel]);
          return sum/(pixels.length/8*3);
        }
        let grass=true, surfaceSeam, geologySeam;
        const craterX=490,scorchX=690;
        for(let x=0;x<W;x++)terrain[x]=398+16*Math.sin(x/82)+6*Math.cos(x/32);
        terrainRevision++;
        const before=ground(craterX);
        if(!excavateTerrain(craterX,before,46,0,1,'mortar','Rail Mortar'))throw Error('No crater');
        placeGroundHazard('Inferno Shell',scorchX,ground(scorchX));
        try{
          g=ctx;
          surfaceSeam=seam(materials.surface,256,256);
          geologySeam=seam(materials.geology,720,720);
          if(materials.grass){
            ctx.clearRect(0,0,W,H);
            drawTerrainGrass(materials.grass.image,definition.grassHeight);
            const alpha=x=>{
              const area=ctx.getImageData(x-10,Math.round(ground(x))-26,20,52).data;
              return area.some((value,i)=>i%4===3&&value>12);
            };
            grass=!alpha(craterX)&&!alpha(scorchX)&&[300,350,790].some(alpha);
          }
        }finally{g=target;}
        draw();
        const fire=$('fire').getBoundingClientRect();
        return {height:innerHeight,surfaceSeam,geologySeam,grass,
          crater:ground(craterX)>before,fireVisible:fire.height>0&&fire.bottom<=innerHeight+1,
          cacheBytes:imageCacheBytes};
      });
      assert.ok(appearance.crater&&appearance.grass&&appearance.fireVisible,entry.id+' '+JSON.stringify(appearance));
      assert.ok(appearance.surfaceSeam<12&&appearance.geologySeam<12,entry.id+' material seam '+JSON.stringify(appearance));
      assert.ok(appearance.cacheBytes<=64*1024*1024,entry.id+' decoded cache limit');
      const battlefield=await page.screenshot({type:'jpeg',quality:84});
      captures.push({name:entry.title??entry.id,portrait:entry.portraitUrl,shot:battlefield.toString('base64')});
      console.log('ENVIRONMENT_RENDER '+entry.id+' '+JSON.stringify(appearance));
    }
    const sheet=await page.evaluate(async rows=>{
      function image(src){
        return new Promise((resolve,reject)=>{
          const asset=new Image();
          asset.onload=()=>resolve(asset);
          asset.onerror=()=>reject(Error('Contact sheet source could not be decoded'));
          asset.src=src;
        });
      }
      const canvas=document.createElement('canvas');
      canvas.width=1152;canvas.height=Math.ceil(rows.length/2)*252;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#101820';ctx.fillRect(0,0,canvas.width,canvas.height);
      for(const [index,row] of rows.entries()){
        const [portrait,battle]=await Promise.all([image(row.portrait),image('data:image/jpeg;base64,'+row.shot)]);
        const x=(index%2)*576,y=Math.floor(index/2)*252;
        const battlefieldHeight=228;
        const width=Math.round(battle.width*battlefieldHeight/battle.height);
        ctx.drawImage(battle,x+118+Math.floor((452-width)/2),y+20,width,battlefieldHeight);
        ctx.drawImage(portrait,x+14,y+77,93,93);
        ctx.fillStyle='#edf4fc';ctx.font='14px monospace';
        ctx.fillText(row.name,x+14,y+17,548);
      }
      return canvas.toDataURL('image/png').split(',')[1];
    },captures);
    fs.writeFileSync(path.join(output,'environment-contact-'+biomeName.toLowerCase().replace(/ /g,'-')+'.png'),
      Buffer.from(sheet,'base64'));
  }
  console.log('Decoded all 197 environment panoramas and thumbnails. Rendered the original 56 and new samples in every biome with paired portraits, craters, terrain seams and grass.');
}

async function exerciseOrbitalArtwork(scenario,engine) {
  const storageState=await scenario('orbital-artwork-catalog',async (browser,snapshot)=>{
  const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,serviceWorkers:'block'});
  const errors=[],requests=[];
  try{
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{
    const pathname=new URL(request.url()).pathname;
    if(pathname.includes('/strategic/orbital/'))requests.push(pathname);
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
  await page.locator('#titleStart').click();
  await page.locator('#newSetup').click();
  await chooseNewCampaign(page,true);
  await page.waitForFunction(()=>campaignLibraryLoaded);
  assert.deepEqual(requests,[],'New campaign initialization does not preload orbital artwork');
  await page.evaluate(()=>{
    const saved=campaign;
    const focus=strategySelections.get('galaxy::');
    try{
      for(const seed of [0,1,5,20,147,291,313,721]){
        newCampaign();
        campaign.environmentSeed=seed;
        selectCampaignSector(campaignGalaxy.sectors[0]);
        openSectorMap('galaxy');
        const nodes=[...$('strategyCards').children];
        const missing=nodes.filter(node=>!node.querySelector('.strategy-caption-placed'));
        if(nodes.length!==20||missing.length)throw Error('Missing sector labels for seed '+seed+': '+
          missing.map(node=>node.dataset.destination).join(', '));
      }
    }finally{
      campaign=saved;
      strategySelections.set('galaxy::',focus);
      openSectorMap('galaxy');
    }
  });
  await exerciseControllerMapSaving(page);
  const checkSelection=async view=>{
    const selected=page.locator('#strategy[data-view="'+view+'"] #strategyCards [data-selected]');
    await selected.waitFor();
    await page.waitForFunction(()=>{
      const active=document.querySelector('#strategyCards [data-selected]');
      if(!active)return false;
      const art=getComputedStyle(active.querySelector('.strategy-disc'));
      return Math.abs(parseFloat(art.scale)-Number(active.style.getPropertyValue('--strategy-selected-scale')))<.001;
    });
    const state=await selected.evaluate(button=>{
      const disc=button.querySelector('.strategy-disc');
      const style=getComputedStyle(disc);
      const ring=getComputedStyle(disc,'::after');
      const bounds=disc.getBoundingClientRect(),wrapper=button.getBoundingClientRect();
      return {one:button.parentElement.querySelectorAll('[data-selected]').length===1,
        centered:Math.abs(bounds.x+bounds.width/2-wrapper.x-wrapper.width/2)<1&&
          Math.abs(bounds.y+bounds.height/2-wrapper.y-wrapper.height/2)<1,
        active:button.matches('button')&&button===document.activeElement,
        scale:parseFloat(style.scale),brightness:Number(style.filter.match(/[0-9.]+/)?.[0]),
        ring:ring.borderTopStyle,animation:ring.animationName,duration:ring.animationDuration,
        reduced:matchMedia('(prefers-reduced-motion:reduce)').matches};
    });
    assert.ok(state.one&&state.centered&&state.active,view+' '+JSON.stringify(state));
    assert.ok(state.scale>=1&&state.scale<=1.226,view+' '+JSON.stringify(state));
    assert.equal(state.ring,'solid');
    {
      assert.ok(state.brightness>=1.24&&state.brightness<=1.84);
      assert.equal(state.animation,state.reduced?'none':'galaxy-selection-ring');
      if(!state.reduced)assert.equal(state.duration,'1s');
      const leader=page.locator('#strategyGeometry .strategy-leader-selected');
      if(await leader.count())assert.ok(await leader.evaluate(line=>parseFloat(getComputedStyle(line).strokeWidth)>2));
      assert.equal(await page.locator('#strategyCards button:not([data-selected]) .strategy-disc').evaluateAll(
        markers=>markers.every(marker=>getComputedStyle(marker).animationName==='none'&&
          getComputedStyle(marker,'::after').animationName==='none')),true);
    }
    if(!state.reduced)await page.screenshot({path:path.join(output,'strategic-selection-'+view+'-1280x800.png')});
  };
  const checkGalaxyPulse=async()=>{
    const select=page.locator('#strategyCards button:not([data-selected])').first();
    await select.focus();
    const sync=await page.evaluate(()=>{
      const selected=document.activeElement;
      const marker=selected.querySelector('.strategy-disc'),label=selected.querySelector('.strategy-label');
      const pulses=[marker,label].map(node=>node.getAnimations().find(item=>item.animationName?.startsWith('galaxy-selection')));
      if(pulses.some(item=>!item))return null;
      const began=Math.abs(pulses[0].startTime-pulses[1].startTime)<16;
      const current=Math.max(...pulses.map(item=>item.currentTime??0));
      const sample=time=>{
        for(const effect of pulses){effect.pause();effect.currentTime=time;}
        return [marker,label].map(node=>Number(getComputedStyle(node).filter.match(/[0-9.]+/)?.[0]));
      };
      const peak=sample(0),trough=sample(500);
      for(const effect of pulses)effect.play();
      return {began,current,peak,trough};
    });
    assert.ok(sync&&sync.began&&sync.current<750,JSON.stringify(sync));
    assert.ok(sync.peak.every((brightness,index)=>brightness>sync.trough[index]+.35));
    assert.ok(sync.trough[0]>=1.24&&sync.trough[1]>=1.05);
  };
  const openDestinations=async view=>{
    await page.locator('#strategy[data-view="'+view+'"] #strategyCards button').first().click();
  };
  await page.evaluate(()=>{
    const world=campaign.sector.planets.find(planet=>planet.id===campaign.sector.missions[0].planetId);
    world.operations={orientation:'above',sites:{[campaign.sector.missions[0].id]:{x:21,y:30}}};
  });
  await page.keyboard.press('Escape');
  await page.locator('#confirmAccept').click();
  await page.locator('#commandHome').waitFor();
  const saved=await page.evaluate(()=>localStorage.getItem(campaignSaveKey));
  await page.locator('#resume').click();
  await page.locator('#strategy[data-view=galaxy]').waitFor();
  assert.deepEqual(await page.evaluate(()=>campaign.sector),JSON.parse(saved).campaign.sector,
    'An existing campaign keeps its world assignments and legacy site data');
  await page.emulateMedia({reducedMotion:'reduce'});
  await checkSelection('galaxy');
  await page.screenshot({path:path.join(output,'galactic-selection-reduced-motion-1280x800.png')});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await checkGalaxyPulse();
  const selectionPreview=await page.screenshot({type:'jpeg',quality:58});
  const selectionTile=await page.evaluate(data=>new Promise(resolve=>{
    const capture=new Image();
    capture.onload=()=>{
      const canvas=document.createElement('canvas');
      canvas.width=640;canvas.height=400;
      canvas.getContext('2d').drawImage(capture,0,0,640,400);
      resolve(canvas.toDataURL('image/jpeg',.68).split(',')[1]);
    };
    capture.src='data:image/jpeg;base64,'+data;
  }),selectionPreview.toString('base64'));
  for(const chunk of selectionTile.match(/.{1,1600}/g))console.log('GALAXY_SELECTION '+chunk);
  for(const view of ['galaxy','sector','system']){
    await checkSelection(view);
    await openDestinations(view);
  }
  assert.equal(await page.locator('#strategy[data-view=system] img.strategy-body[src*="/strategic/orbital/"]').count(),0);
  await checkSelection('missions');
  await page.waitForFunction(()=>document.querySelector('.strategy-surface')?.naturalWidth>0);
  assert.ok(await page.evaluate(()=>document.querySelector('.strategy-surface').dataset.orbitalAsset===
    strategyPlanetGeography(campaign.sector,activeSectorPlanet()??campaign.sector.planets.find(world=>world.id===strategyPlanet),[],
      planetVisual(campaign.sector,campaign.sector.planets.find(world=>world.id===strategyPlanet))).view.assetId));
  const variants=await page.evaluate(()=>Object.keys(strategicOrbitalArt));
  const contactSheet=await page.evaluateHandle(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1056;canvas.height=890;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#07131e';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.font='14px monospace';ctx.fillStyle='#e7f2f7';
    return canvas;
  });
  for(const [index,portrait] of variants.entries()){
    await page.evaluate(portrait=>{
      const sector=campaign.sector,world=sector.planets.find(planet=>planet.id===strategyPlanet);
      window.reconBase??=structuredClone(sector);
      const base=reconBase.missions.find(mission=>mission.planetId===world.id);
      const missions=Array.from({length:8},(_,i)=>({...base,id:base.id+'/orbital-layout-'+i,
        title:['Secure the ridge outpost','Liberate the worker settlements','Recover the mineral relay',
          'Reopen the commercial port','Protect the research colony','Recover reserve fuel',
          'Clear the command garrison','Disable the defense stronghold'][i],fortress:i===7}));
      world.operations={portrait};
      sector.missions=[...missions,...reconBase.missions.filter(mission=>mission.planetId!==world.id)];
      sector.completed=[missions[0].id];
      openSectorMap('missions');
    },portrait);
    await page.waitForFunction(portrait=>{
      const image=document.querySelector('.strategy-surface');
      return image?.dataset.orbitalAsset==='orbital-'+portrait&&image.naturalWidth>0&&strategyLayout?.points.length===8;
    },portrait);
    const sizes=index%5===0?[[1280,800],[1280,720],[1112,834],[1920,1080]]:[[1280,800]];
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height&&
        strategyLayout?.width===$('strategy').clientWidth&&strategyLayout?.height===$('strategy').clientHeight,
        {width,height});
      const geometry=await page.evaluate(async()=>{
        const stage=$('strategy').querySelector('.strategy-stage');
        await Promise.all(stage.getAnimations().map(animation=>animation.finished));
        await new Promise(requestAnimationFrame);
        const img=stage.querySelector('.strategy-surface'),bounds=img.getBoundingClientRect();
        const scale=Math.max(bounds.width/img.naturalWidth,bounds.height/img.naturalHeight);
        const sourceWidth=img.naturalWidth*scale,sourceHeight=img.naturalHeight*scale;
        const box=(element)=>{const {left,top,right,bottom}=element.getBoundingClientRect();return {left,top,right,bottom};};
        const points=strategyLayout.points.map(point=>({status:point.element.dataset.status,active:point.element.matches('button'),
          u:point.node.u,v:point.node.v,x:point.x,y:point.y,disc:box(point.element),caption:box(point.caption),
          shown:point.caption.classList.contains('strategy-caption-placed')}));
        return {projected:points.every(point=>Math.abs(point.x-(bounds.width-sourceWidth)/2-point.u*sourceWidth)<1&&
          Math.abs(point.y-(bounds.height-sourceHeight)/2-point.v*sourceHeight)<1),
          pins:points,art:img.dataset.orbitalAsset,scene:stage.querySelector('#strategyScene').getAttribute('src'),
          intel:box($('strategyIntel')),original:img.currentSrc};
      });
      const label=portrait+' '+width+'×'+height;
      const intersection=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
      assert.equal(geometry.scene,null,label+' must not use an underlaid portrait');
      assert.match(geometry.original,/\/assets\/images\/strategic\/orbital\//,label);
      assert.ok(geometry.projected,label+' markers must follow the actual cover transform '+JSON.stringify(geometry));
      assert.deepEqual(geometry.pins.map(pin=>pin.status),['secured',...Array(6).fill('available'),'locked'],label);
      assert.deepEqual(geometry.pins.map(pin=>pin.active),[false,...Array(7).fill(true)],label);
      for(const [i,pin] of geometry.pins.entries()){
        assert.ok(pin.shown&&pin.caption.left>=0&&pin.caption.right<=width+.5&&pin.caption.top>=0&&pin.caption.bottom<=height+.5,
          label+' marker '+i+' must have a visible, in-bounds caption');
        assert.ok(!intersection(pin.caption,geometry.intel),label+' caption touches intelligence panel');
        for(const other of geometry.pins.slice(i+1)){
          assert.ok(!intersection(pin.disc,other.disc),label+' marker overlap');
          assert.ok(!intersection(pin.caption,other.caption),label+' caption overlap');
        }
      }
      const recorded=await page.screenshot({path:path.join(output,'orbital-'+portrait+'-'+width+'x'+height+'.png')});
      if(width===1280&&height===800)await contactSheet.evaluate(async (canvas,{portrait,index,screenshot})=>{
        const image=new Image();
        image.src='data:image/png;base64,'+screenshot;
        await image.decode();
        const x=index%4*264,y=Math.floor(index/4)*178;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(image,x,y,256,160);
        ctx.fillText(portrait,x+6,y+173);
        image.removeAttribute('src');
      },{portrait,index,screenshot:recorded.toString('base64')});
    }
  }
  assert.equal(new Set(requests).size,20,'Only on-demand orbital sources were requested');
  const evidence=await contactSheet.evaluate(canvas=>{
    const encoded=canvas.toDataURL('image/jpeg',.77).split(',')[1];
    canvas.width=0;
    return encoded;
  });
  await contactSheet.dispose();
  fs.writeFileSync(path.join(output,'orbital-full-catalog-contact.jpg'),Buffer.from(evidence,'base64'));
  for(const chunk of evidence.match(/.{1,1500}/g))console.log('ORBITAL_CONTACT '+chunk);

  await snapshot(page,'orbital-catalog-complete');
  assert.deepEqual(errors,[]);
  return await page.context().storageState();
  }finally{await page.close();}
  });
  await scenario('orbital-artwork-live-aim',async browser=>{
  const errors=[];
  const battle=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,serviceWorkers:'block',storageState});
  battle.on('pageerror',error=>errors.push(error.message));
  try{
    await battle.goto('http://127.0.0.1:'+server.address().port+'/index.html');
    await battle.locator('#titleStart').click();
    await battle.locator('#resume').click();
    await battle.waitForFunction(()=>campaignLibraryLoaded);
    for(const view of ['galaxy','sector','system','missions'])
      await battle.locator('#strategy[data-view="'+view+'"] #strategyCards button').first().click();
    // The orbital test uses a legacy full roster to exercise Horizon Pike.
    await battle.evaluate(()=>{delete campaign.progression;openSectorMap('briefing');});
    await battle.locator('#briefingChassis [data-chassis="3"]').click();
    await battle.locator('#strategyAction').click();
    await battle.waitForFunction(()=>inMatch&&units[0]?.t===3&&!battleAssetsPending&&!windWarning&&!groundDeploymentPending());
    await exerciseDirectionalParity(battle,'combat');
    await exerciseLiveLongbowAim(battle);
    assert.deepEqual(errors,[]);
    console.log('All 20 lazy orbital artworks, crop-safe objective positions, label separation, archived campaign and deployment validated.');
  }finally{await battle.close();}
  });
}

async function exerciseStellarActivity(browser){
  const page=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block',reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'load'});
    await page.locator('#titleStart').click();
    await page.waitForFunction(()=>$('titleScreen').hidden);
    await page.evaluate(async()=>{
      await loadCampaignSectorLibrary();
      newCampaign();
      campaign.environmentSeed=291;
      const definition=campaignGalaxy.sectors.find(sector=>sector.id==='mining-conflict');
      selectCampaignSector(definition);
      const binary=campaign.sector.systems.find(system=>system.companion);
      if(!binary)throw Error('Missing playable binary system');
      strategySystem=binary.id;
      openSectorMap('system');
      window.stellarSample=async()=>{
        const elements=[...document.querySelectorAll('.strategy-system-star')];
        const location=()=>JSON.stringify([...elements,...document.querySelectorAll('.strategy-node,.strategy-caption-placed')]
          .map(element=>{const box=element.getBoundingClientRect();return [box.x,box.y,box.width,box.height];}));
        const vectors=()=> $('strategyGeometry').innerHTML;
        const style=()=>elements.map(element=>{
          const marker=getComputedStyle(element);
          const surface=getComputedStyle(element.querySelector('.strategy-star-surface'));
          return {rotation:surface.transform,angleDuration:surface.animationDuration,
            surface:surface.animationName,corona:getComputedStyle(element,'::before').animationName,
            prominence:getComputedStyle(element,'::after').animationName,
            flareOpacity:getComputedStyle(element,'::after').opacity,
            light:getComputedStyle(element.querySelector('.strategy-star-activity')).animationName,
            phase:marker.getPropertyValue('--stellar-phase'),color:marker.getPropertyValue('--stellar-color')};
        });
        const original=strategyDrawLayout;
        let layouts=0;
        strategyDrawLayout=(...args)=>{layouts++;return original(...args);};
        const before={location:location(),vectors:vectors(),style:style()};
        const frames=[];
        try{
          const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
          let last=await frame();
          for(let i=0;i<24;i++){
            const now=await frame();
            frames.push(now-last);last=now;
          }
        }finally{strategyDrawLayout=original;}
        frames.sort((a,b)=>a-b);
        return {layouts,stable:before.location===location()&&before.vectors===vectors(),
          before:before.style,after:style(),median:frames[12],p95:frames[22]};
      };
    });
    for(const viewport of [{width:1280,height:800},{width:1112,height:834},...wideStrategyViewports]){
      await page.setViewportSize(viewport);
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.waitForFunction(()=>strategyLayout?.width===$('strategy').clientWidth&&
        strategyLayout?.height===$('strategy').clientHeight&&!strategyLayout.frame&&
        $('strategyScene').naturalWidth>0&&[...document.querySelectorAll('.strategy-star-surface')].every(image=>image.naturalWidth>0)&&
        !$('strategy').querySelector('.strategy-stage').getAnimations().length);
      const active=await page.evaluate(()=>window.stellarSample());
      assert.equal(active.layouts,0);
      assert.equal(active.stable,true);
      assert.equal(active.before.length,2);
      assert.notEqual(active.before[0].angleDuration,active.before[1].angleDuration);
      assert.notEqual(active.before[0].phase,active.before[1].phase);
      for(const [index,star] of active.before.entries()){
        assert.match(star.color,/^#[0-9a-f]{6}$/i);
        assert.deepEqual([star.surface,star.corona,star.light,star.prominence],
          ['stellar-surface-turn','stellar-corona','stellar-luminosity','stellar-prominence']);
        assert.notEqual(active.after[index].rotation,star.rotation);
      }
      const size=viewport.width+'x'+viewport.height;
      await page.screenshot({path:path.join(output,'stellar-binary-'+size+'.png')});
      if(size==='1280x800'){
        const clip=await page.evaluate(()=>{
          const boxes=[...document.querySelectorAll('.strategy-system-star')].map(star=>star.getBoundingClientRect());
          const x=Math.max(0,Math.floor(Math.min(...boxes.map(box=>box.left))-24));
          const y=Math.max(0,Math.floor(Math.min(...boxes.map(box=>box.top))-24));
          return {x,y,width:Math.ceil(Math.max(...boxes.map(box=>box.right))+24)-x,
            height:Math.ceil(Math.max(...boxes.map(box=>box.bottom))+24)-y};
        });
        const crop=await page.screenshot({clip,type:'jpeg',quality:70});
        console.log('STELLAR_PREVIEW '+crop.toString('base64'));
        const originalPhase=await page.evaluate(()=>{
          const star=document.querySelector('.strategy-system-star');
          const previous=star.style.getPropertyValue('--stellar-flare-phase');
          const cycle=parseFloat(star.style.getPropertyValue('--stellar-flare-cycle'));
          star.style.setProperty('--stellar-flare-phase',(-cycle*.77)+'s');
          return previous;
        });
        await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.strategy-system-star'),'::after').opacity)>.05);
        const prominence=await page.screenshot({clip,type:'jpeg',quality:70,path:path.join(output,'stellar-prominence-'+size+'.jpg')});
        console.log('STELLAR_PROMINENCE '+prominence.toString('base64'));
        await page.evaluate(previous=>document.querySelector('.strategy-system-star').style.setProperty('--stellar-flare-phase',previous),originalPhase);
      }
      await page.emulateMedia({reducedMotion:'reduce'});
      const reduced=await page.evaluate(()=>window.stellarSample());
      assert.equal(reduced.layouts,0);
      assert.equal(reduced.stable,true);
      assert.ok(reduced.after.every(star=>[star.surface,star.corona,star.light,star.prominence].every(name=>name==='none')&&
        star.rotation==='none'&&star.flareOpacity==='0'));
      console.log('STELLAR_PERF '+JSON.stringify({size,animated:{median:active.median,p95:active.p95},
        reduced:{median:reduced.median,p95:reduced.p95}}));
    }
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>openSectorMap('sector'));
    assert.equal(await page.locator('.strategy-system-star').count(),0);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}

async function exerciseLiveLongbowAim(page){
  await page.evaluate(()=>{
    cancelAI();
    // The opening battle normally restricts aiming to the direction where
    // its hostiles deployed. Put living opponents on both sides for this
    // visual test so each facing uses the real allowed angle range.
    units[0].x=W/2;
    if(!units[2])units.push({...units[1],ammo:[...units[1].ammo]});
    units[1].x=220;
    units[2].x=W-220;
    focusCombatSurface();
    adjustAim('angle',35);
    adjustAim('power',65);
    window.verifyLongbowAim=()=>{
      const unit=units[0],angle=unit.angle;
      const mountPoint=mount(unit,mechWeaponVisualAngle(unit),unit.facing);
      const muzzle=mountedMuzzleVector(mountPoint);
      const origin=referenceTrajectory(unit,0).points[0];
      if(Math.abs(angle*Math.PI/180-mountPoint.r)>1e-8||Math.hypot(origin[0]-muzzle.x,origin[1]-muzzle.y)>1e-8)
        throw Error('Longbow rendered aim detached from reference at '+angle);
    };
    window.longbowFired=[];
    const original=fire, drawWeapon=drawChassisWeapon, discharge=drawWeaponDischarge;
    fire=(...args)=>{
      const unit=units[0],profile=gun(unit,0);
      verifyLongbowAim();
      const expected=referenceTrajectory(unit,0).points[0];
      original(...args);
      if(!firingVisual||profile[0]!=='Rail Mortar')return;
      const shot=shots[0],visual=firingVisual,origAge=visual.age;
      let mounted,painted;
      drawChassisWeapon=(image,point,frame)=>{
        if(Math.abs(point.x-unit.x)<95)mounted=mountedMuzzleVector(point);
        return drawWeapon(image,point,frame);
      };
      drawWeaponDischarge=effect=>{painted=effect.muzzle;return discharge(effect);};
      try{
        const origin=shot&&Math.hypot(expected[0]-shot.x,expected[1]-shot.y)<1e-8;
        draw();
        const flashAtLaunch=mounted&&painted&&Math.hypot(mounted.x-painted.x,mounted.y-painted.y)<1e-8;
        visual.age=4;painted=null;mounted=null;
        draw();
        const flashAtRecoil=mounted&&painted&&Math.hypot(mounted.x-painted.x,mounted.y-painted.y)<1e-8;
        const recoilMoved=painted&&Math.hypot(expected[0]-painted.x,expected[1]-painted.y)>1;
        longbowFired.push({origin,flashAtLaunch,flashAtRecoil,recoilMoved,facing:unit.facing});
      }finally{
        visual.age=origAge;
        drawChassisWeapon=drawWeapon;
        drawWeaponDischarge=discharge;
      }
    };
  });
  for(const [index,[facing,angle,key,mode]] of [[1,35,'ArrowLeft','key'],[-1,145,'ArrowRight','pad'],
      [1,55,'ArrowLeft','stick']].entries()){
    await page.evaluate(angle=>{adjustAim('angle',angle);focusCombatSurface();},angle);
    for(let tick=0;tick<4;tick++){
      await page.keyboard.press(key);
      await page.evaluate(()=>verifyLongbowAim());
    }
    if(mode==='key'){
      await page.keyboard.down(key);
      await page.keyboard.press('Space');
      await page.keyboard.up(key);
    }else{
      await page.evaluate(async mode=>{
        const frame=()=>new Promise(requestAnimationFrame);
        const pad={id:'Longbow live aiming',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
          buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
        navigator.getGamepads=()=>[pad];
        for(let i=0;i<6;i++)await frame();
        if(mode==='pad')pad.buttons[13]={pressed:true,value:1};
        else pad.axes[1]=-.85;
        const before=units[0].angle;
        for(let i=0;i<45&&before===units[0].angle;i++)await frame();
        if(before===units[0].angle)throw Error(mode+' did not adjust Longbow before firing');
        pad.buttons[0]={pressed:true,value:1};
        for(let i=0;i<15&&!busy;i++)await frame();
        delete navigator.getGamepads;
      },mode);
    }
    const shots=await page.evaluate(()=>longbowFired);
    assert.equal(shots.length,index+1,mode+' fires exactly once');
    assert.deepEqual(shots.at(-1),{origin:true,flashAtLaunch:true,flashAtRecoil:true,recoilMoved:true,facing},mode);
    await page.screenshot({path:path.join(output,'longbow-live-aim-'+mode+'.png')});
    if(index<2)await page.evaluate(()=>{
      cancelAI();busy=false;shots=[];firingVisual=null;sync(0);focusCombatSurface();
    });
  }
  console.log('Longbow matched the selected elevation, reference, launch and recoiling muzzle flash with keyboard and gamepad input.');
}

async function exerciseBattlefieldLoading(browser) {
  const page=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    const timer=window.setTimeout.bind(window);
    // Exercise real browser requests with shorter diagnostic transfer deadlines.
    window.setTimeout=(fn,delay,...args)=>timer(fn,delay===6500?650:delay===35000?6000:delay,...args);
  });
  const held=[];
  let fault='normal',requests=0,optionalRouteFailures=0;
  await page.route('**/assets/images/vanguard-body.png?*',async route=>{
    requests++;
    if(fault==='stall'){held.push(route);return;}
    if(fault==='fail'){await route.abort('failed');return;}
    if(fault==='delay')await new Promise(resolve=>setTimeout(resolve,90));
    await route.continue();
  });
  await page.route('**/assets/environments/**/background.webp?*',async route=>{
    if(fault==='optional'&&optionalRouteFailures<2){
      optionalRouteFailures++;
      await route.abort('failed');
    }else await route.continue();
  });
  const cleanup=()=>Promise.all(held.splice(0).map(route=>route.abort().catch(()=>{})));
  try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
    await page.locator('#titleStart').click();
    await page.waitForFunction(()=>$('titleScreen').hidden&&!$('menu').hidden);
    await page.locator('#newSetup').click();
    await page.locator('[data-command-mode="campaign"]').click();
    await page.locator('#strategyAux').click();
    await page.waitForFunction(()=>campaignLibraryLoaded&&strategyView==='galaxy'&&readCheckpoint('campaign').state?.view==='galaxy');
    await page.evaluate(()=>{
      if(!readCheckpoint('campaign').raw)throw Error('Campaign intro did not autosave');
      window.openLoadingFixture=(kind,chassis)=>{
        if(inMatch)leaveMatch();
        for(const definition of campaignGalaxy.sectors){
          selectCampaignSector(definition);
          const mission=campaign.sector.missions.find(entry=>kind==='charter'?
            campaign.sector.planets.find(planet=>planet.id===entry.planetId)?.name==='Charter II'&&!entry.fortress:
            kind==='fortress'?entry.fortress:entry.operation?.kind===kind);
          if(!mission)continue;
          if(mission.fortress)campaign.sector.completed=sectorPrerequisiteMissions(campaign.sector,mission).map(item=>item.id);
          round=campaign.sector.missions.indexOf(mission)+1;
          enterPlanetaryOperation(campaign,mission.planetId);
          $('chassis').value=chassis;
          $('map').value=campaign.route[round-1];
          deploy(true,'campaign');
          return true;
        }
        return false;
      };
      window.loadingCampaignSave=readCheckpoint('campaign').raw;
      let fixtureRequest=0;
      window.clearLoadingFixtureChassis=t=>{
        const asset=chassisAssets[t]?.[0];
        if(asset&&imageLoads.delete(asset.url))imageCacheBytes-=asset.bytes;
        chassisAssets[t]=undefined;
        // WebKit can keep the decoded title image after its LRU entry is removed.
        chassisArt[t].body=chassisArt[t].body.replace(/&fixture=\d+$/,'')+'&fixture='+(++fixtureRequest);
      };
    });
    fault='stall';
    assert.equal(await page.evaluate(()=>{
      clearLoadingFixtureChassis(0);
      const entered=openLoadingFixture('charter','0');
      wind=.017;
      showWindWarning();
      return entered;
    }),true);
    await page.locator('#deploymentRetry').waitFor();
    const blocked=await page.evaluate(()=>({
      snapshot:battlefieldLoadingSnapshot(),hash:JSON.stringify([terrain,units,campaign]),
      save:readCheckpoint('campaign').raw===loadingCampaignSave,scan:windWarning>0
    }));
    assert.equal(blocked.snapshot.phase,'Deployment interrupted');
    const release=await page.evaluate(()=>({release:gameBuild.version,build:gameBuild.build}));
    assert.deepEqual({release:blocked.snapshot.release,build:blocked.snapshot.build},release);
    assert.ok(Array.isArray(blocked.snapshot.pending));
    assert.ok(blocked.snapshot.assetEvents.some(event=>event.event==='retry'&&event.url.includes('vanguard-body')));
    assert.ok(blocked.snapshot.blocked.some(url=>url.includes('vanguard-body')));
    assert.ok(blocked.save&&blocked.scan&&requests>=2);
    assert.equal(await page.locator('#windWarningValue').textContent(),'28 km/h');
    assert.equal(await page.locator('#planetBriefingValue').textContent(),'CHARTER II');
    await page.screenshot({path:path.join(output,'charter-ii-deployment-recovery.png')});
    await cleanup();
    fault='delay';
    await page.locator('#deploymentRetry').click();
    await page.waitForFunction(()=>!battleAssetsPending&&!windWarning&&!groundDeploymentPending());
    assert.deepEqual(await page.evaluate(()=>({hash:JSON.stringify([terrain,units,campaign]),
      seed:battlefieldSeed,saved:readCheckpoint('campaign').raw===loadingCampaignSave})),
      {hash:blocked.hash,seed:blocked.snapshot.seed,saved:true});

    fault='fail';
    await page.evaluate(()=>clearLoadingFixtureChassis(0));
    assert.equal(await page.evaluate(()=>openLoadingFixture('assault','0')),true);
    await page.locator('#deploymentReturn').waitFor();
    await page.locator('#deploymentReturn').click();
    await page.waitForFunction(()=>!inMatch&&!battleAssetsPending);
    assert.ok(await page.evaluate(()=>readCheckpoint('campaign').raw===loadingCampaignSave));
    assert.equal(await page.evaluate(()=>imageRequestsActive<=imageLoadPolicy.concurrent),true);

    fault='stall';
    assert.equal(await page.evaluate(()=>{clearLoadingFixtureChassis(0);return openLoadingFixture('rescue','0');}),true);
    await page.locator('#deploymentDetails').waitFor();
    await page.locator('#deploymentDetails').click();
    assert.equal(await page.locator('#deploymentIssue').isVisible(),true);
    const oldScope=await page.evaluate(()=>battlefieldLoadingSnapshot().ticket);
    await page.locator('#deploymentReturn').click();
    await page.waitForFunction(()=>!inMatch);
    const memory=[];
    for(const [kind,chassis] of [['colony','4'],['rescue','0'],['convoy','4'],['fortress','0']]){
      fault=kind==='colony'?'optional':'delay';
      assert.equal(await page.evaluate(({kind,chassis})=>openLoadingFixture(kind,chassis),{kind,chassis}),true);
      await cleanup();
      await page.waitForFunction(()=>!battleAssetsPending&&!windWarning&&!groundDeploymentPending());
      const result=await page.evaluate(()=>{
        const snapshot=battlefieldLoadingSnapshot();
        cancelAI();
        if(missionState){
          for(const id of Object.keys(missionState.health))missionState.health[id]=0;
          settleFortressAttack();
        }else{
          for(const unit of units.slice(1))if(!unit.objectiveAsset||unit.objectiveAsset==='convoy')unit.hp=0;
        }
        finish();
        for(let i=0;i<310&&(battleEnding||fortressVictoryAnimating());i++){
          tickBattleEnding();tickFortressVisuals();mechVisualTick++;
        }
        return {over,scope:snapshot?.ticket,queue:imageRequestsActive,retained:environmentArt[biome]?.definition?.id,
          count:Object.keys(environmentArt).length,world:biome,memory:snapshot?.memory};
      });
      if(!result.over)throw Error('Simulated '+kind+' did not finish '+JSON.stringify(result));
      memory.push({world:result.world,...result.memory});
      assert.ok(result.over&&result.scope>oldScope&&result.queue<=5&&result.count<=1,JSON.stringify(result));
    }
    await page.waitForFunction(()=>imageRequestsActive===0&&imageQueue.length===0);
    assert.ok(optionalRouteFailures>0,'An optional panorama request failed during an otherwise playable deployment');
    const cache=await page.evaluate(()=>({entries:imageLoads.size,maxEntries:imageLoadPolicy.entries,
      decoded:imageCacheBytes,budget:imageLoadPolicy.decodedBytes}));
    assert.ok(cache.entries<=cache.maxEntries&&cache.decoded<=cache.budget,JSON.stringify(cache));
    assert.ok(new Set(memory.map(entry=>entry.world)).size>1,JSON.stringify(memory));
    assert.deepEqual(errors,[]);
    console.log('Repeated deployment cache and heap samples '+JSON.stringify(memory));
    console.log('Stalled, failed and delayed battlefield artwork, in-place retry, cancellation and repeated Campaign deployments passed.');
  }finally{await cleanup();await page.close();}
}

async function verifyMobilityVoiceAssets(page){
  const count=await page.evaluate(async()=>{
    const root='./assets/audio/kristin/';
    const version='?v='+gameBuild.version;
    const manifest=await fetch(root+'manifest.json'+version).then(response=>response.json());
    const lines=Object.entries(sectorVoiceCallouts).filter(([key])=>/^(mobility|guideMobility|refitMaterials|refitProgress|refitComplete|refitIntro)/.test(key))
      .map(([,line])=>line).concat(['Jump jets ready.','Jump jets offline.',sectorVoiceCallouts.refit]);
    const decoder=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,manifest.sampleRate);
    const banks=new Map();
    for(const line of lines){
      const clip=manifest.clips[combatVoiceKey(line)]??manifest.fragments[combatVoiceKey(line)];
      if(!clip)throw Error('Missing recorded line: '+line);
      const [offset,length,id]=clip;
      if(!banks.has(id)){
        const bytes=await fetch(root+manifest.banks[id].file+version).then(response=>response.arrayBuffer());
        banks.set(id,(await decoder.decodeAudioData(bytes)).getChannelData(0));
      }
      const samples=banks.get(id);
      if(offset+length>samples.length||!samples.subarray(offset,offset+length).some(value=>Math.abs(value)>.004))
        throw Error('Silent or invalid recorded line: '+line);
    }
    return lines.length;
  });
  assert.equal(count,26);
  await page.evaluate(()=>{
    combatComputer.clear();
    combatComputer.announce('verification-mobility','Jump initiated.',3);
  });
  await page.waitForFunction(()=>combatComputer.announcementState('verification-mobility')==='playing');
  console.log('All mobility and reconstruction lines decode with audible samples, and Jump initiated played.');
}

async function mobilityReviewFrame(page,name){
  const image=await page.screenshot({path:path.join(output,name+'.png')});
  if(process.env.IRON_ORBIT_REVIEW_FRAMES!=='1'||!['build0183-hover-target','build0183-jump-0-1280x800','build0183-mid-jump',
      'build0183-recommission-multiple-1280x800','build0183-recommission-50-1280x800'].includes(name))return;
  const thumbnail=await page.evaluate(async encoded=>{
    const image=new Image();
    image.src='data:image/png;base64,'+encoded;
    await image.decode();
    const canvas=document.createElement('canvas');
    canvas.width=480;canvas.height=300;
    canvas.getContext('2d').drawImage(image,0,0,480,300);
    return canvas.toDataURL('image/jpeg',.62).split(',')[1];
  },image.toString('base64'));
  for(const part of thumbnail.match(/.{1,1400}/g))console.log('VISUAL183 '+name+' '+part);
}

async function exerciseTacticalMobility(scenario){
  const sizes=[[1280,800],[1280,720],[1112,834],[1920,1080],[2560,1440]];
  for(const [index,[width,height]] of sizes.entries()){
    await scenario('tactical-mobility-'+width+'x'+height,async (browser,snapshot)=>{
    const page=await browser.newPage({viewport:{width,height},hasTouch:width===1112,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    try{
      await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
      await page.locator('#titleStart').click();
      if(index===0)await verifyMobilityVoiceAssets(page);
      const seat=[0,4,1,0,4][index];
      await page.locator('#newSetup').click();
      await page.locator('[data-command-mode="arcade"]').click();
      await page.locator('#hangarThumbnails button').nth(seat).click();
      await page.locator('#new').click();
      await page.waitForFunction(seat=>inMatch&&mode==='arcade'&&units[0]?.t===seat&&
        !$('fire').disabled&&!battleAssetsPending&&!windWarning&&!groundDeploymentPending(),seat);
      await page.evaluate(()=>{
        terrain.fill(397);
        units[0].x=Math.round(W*.40);
        for(let i=1;i<units.length;i++)units[i].x=Math.round(W*.92)+(i-1)*42;
        const from=units[0].x;
        for(let x=from+72;x<from+110;x++)terrain[x]-=22*Math.sin(Math.PI*(x-from-72)/38);
        terrainRevision++;
        sync();
      });
      await snapshot(page,'arcade-deployment');
      const initial=await page.evaluate(()=>({x:units[0].x,turn,round:combatRound,angle:units[0].angle,power:units[0].power,ammo:[...units[0].ammo]}));
      const jump=page.locator('#vanguardJump');
      const panel=page.locator('#combatConsole');
      const arena=page.locator('#match .arena');
      const ballistic=page.locator('#ballisticConsole');
      const originalPanel=await panel.boundingBox(), originalArena=await arena.boundingBox();
      const ballisticRect=()=>ballistic.evaluate(el=>{
        const {x,y,width,height}=el.getBoundingClientRect();
        return {x,y,width,height};
      });
      const originalBallistic=await ballisticRect();
      const checkDocked=async()=>{
        const current=await panel.boundingBox(), consoleBox=await page.locator('#jumpConsole').boundingBox();
        assert.deepEqual(current,originalPanel,'Jump must preserve the combat panel footprint');
        assert.deepEqual(await arena.boundingBox(),originalArena,'Jump must preserve battlefield size');
        // Absolute inset zero fills the wrapper's padding box; its 1px outer
        // border is outside both the ballistic and tactical controls.
        assert.deepEqual(await ballisticRect(),originalBallistic,'Inert ballistic grid preserves its geometry');
        assert.ok(['x','y','width','height'].every(key=>Math.abs(consoleBox[key]-originalBallistic[key])<=1),
          'Jump must replace the ballistic controls exactly '+JSON.stringify({consoleBox,originalBallistic,current}));
        assert.ok(await page.evaluate(()=>{
          const box=document.querySelector('#match .arena').getBoundingClientRect();
          return document.querySelector('#match .arena').contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
        }),'Battlefield is unobstructed');
      };
      if(width===1112)await jump.tap();else await jump.click();
      assert.equal(await page.locator('#jumpMarkers [aria-pressed="true"]').getAttribute('aria-label'),'Hover here');
      assert.equal(await page.evaluate(()=>fire(0)),undefined);
      assert.equal(await page.evaluate(()=>shots.length),0);
      if(index===0)await mobilityReviewFrame(page,'build0183-hover-target');
      await assertUnscrolled(page,'#combatConsole,#jumpConsole');
      await checkDocked();
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#jumpConsole').isHidden(),true);
      assert.equal(await page.evaluate(()=>Boolean(units[0].vanguardJump)),false);
      if(width===1112)await jump.tap();else await jump.click();
      if(index===0){
        await page.evaluate(async()=>{
          const pad={id:'Jump controller',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
            buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
          navigator.getGamepads=()=>[pad];
          const frames=async()=>{for(let i=0;i<7;i++)await new Promise(requestAnimationFrame);};
          await frames();
          pad.buttons[15]={pressed:true,value:1};
          await frames();
          pad.buttons[15]={pressed:false,value:0};
          await frames();
          delete navigator.getGamepads;
        });
      }else await page.keyboard.press('ArrowRight');
      assert.ok(await page.evaluate(()=>jumpTargeting.choices[jumpTargeting.selected].x>units[0].x));
      // Choose a long flight over the ridge with a pointer, away from shortcut buttons.
      const map=page.locator('#jumpMap');
      const box=await map.boundingBox();
      const px=await page.evaluate(()=>jumpTargeting.mapX(units[0].x+195)/800);
      const point={position:{x:px*box.width,y:box.height*.35}};
      if(width===1112)await map.tap(point);else await map.click(point);
      const planned=await page.evaluate(()=>{
        const {unit,choices,selected}=jumpTargeting;
        return {selected:choices[selected].x,maximum:Math.max(...choices.map(choice=>Math.abs(choice.x-unit.x)))/W,
          range:tacticalJumpProfile(unit).range,count:choices.length};
      });
      assert.ok(Math.abs(planned.selected-initial.x-195)<4);
      assert.ok(planned.count>50,JSON.stringify(planned));
      assert.ok(await page.locator('#jumpContacts .hostile').count());
      assert.equal(await page.locator('#jumpChassis').textContent(),
        await page.evaluate(()=>unitDisplayName(playerUnitIds[units[0].t])));
      await page.keyboard.press('ArrowUp');
      assert.equal(await page.evaluate(()=>jumpTargeting.choices[jumpTargeting.selected].x),planned.selected+1);
      await page.keyboard.press('ArrowDown');
      await assertUnscrolled(page,'#jumpConsole,#jumpMap,#jumpConsole aside');
      await checkDocked();
      assert.ok(planned.maximum<=planned.range&&planned.selected>initial.x);
      await mobilityReviewFrame(page,'build0183-jump-'+seat+'-'+width+'x'+height);
      await page.locator('#jumpExecute').click();
      await page.waitForFunction(()=>vanguardJumpMotion?.phase==='relocate'&&vanguardAltitude(units[0])>5);
      if(index===0){
        await page.waitForFunction(x=>units[0].x>x+40,initial.x);
        await mobilityReviewFrame(page,'build0183-mid-jump');
      }
      await page.waitForFunction(()=>!busy&&!vanguardJumpMotion);
      const actual=await page.evaluate(()=>({x:units[0].x,turn,round:combatRound,angle:units[0].angle,power:units[0].power,ammo:[...units[0].ammo],
        grounded:Math.abs(mechBaseY(units[0])-groundedMechSupport(units[0]))<.01,ready:vanguardJumpRemaining(units[0]),
        origin:launch(units[0],units[0].angle,units[0].power,0).x}));
      assert.deepEqual([actual.x,actual.turn,actual.round,actual.angle,actual.power,actual.ammo,actual.grounded],
        [planned.selected,initial.turn,initial.round,initial.angle,initial.power,initial.ammo,true]);
      assert.ok(Math.abs(actual.origin-actual.x)<140);
      assert.equal(actual.ready,seat===1?4:3);
      const fireStatus=await page.evaluate(()=>({reason:fireBlockReason(units[turn],+$('weapon').value),
        slot:$('weapon').value,air:activeRotatingAirTurn(),busy,paused,turn,windWarning,power:units[turn].power}));
      assert.equal(await page.locator('#fire').isEnabled(),true,JSON.stringify(fireStatus));
      if(width===1112)await page.locator('#fire').tap();else await page.locator('#fire').click();
      await page.waitForFunction(()=>shots.length>0&&units[0].hasFired);
      assert.deepEqual(errors,[]);
    }finally{await page.close();}
    });
  }
  console.log('Three flight profiles, Hover default, cancellation, controller aim, live movement, no extra turn, and four viewports passed.');
}

async function exerciseRosterPresentation(browser,engine) {
  const baseline=process.env.IRON_ORBIT_ROSTER_BASELINE==='1';
  const sizes=[[1280,800],[1280,720],[1112,834],[1920,1080],[2560,1440]];
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const tag=engine===webkit?'webkit':'chromium';
  const capture=async(name)=>{
    const frame=await page.screenshot({path:path.join(output,(baseline?'before-':'after-')+tag+'-'+name+'.png')});
    if(process.env.IRON_ORBIT_ROSTER_FRAMES==='1'&&['two-1280x800','six-1280x800','recommission-1280x800','relay-battle'].includes(name)){
      const small=await page.evaluate(async bytes=>{
        const image=new Image();
        image.src='data:image/png;base64,'+bytes;
        await image.decode();
        const canvas=document.createElement('canvas');
        canvas.width=400;canvas.height=250;
        canvas.getContext('2d').drawImage(image,0,0,400,250);
        return canvas.toDataURL('image/jpeg',.6).split(',')[1];
      },frame.toString('base64'));
      for(const part of small.match(/.{1,1300}/g))console.log('REVIEW184 '+name+' '+part);
    }
  };
  const spriteBounds=selector=>page.locator(selector).evaluateAll(art=>art.map(canvas=>{
    const {width,height}=canvas;
    const {data}=canvas.getContext('2d').getImageData(0,0,width,height);
    let left=width,right=-1,top=height,bottom=-1;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      if(data[(y*width+x)*4+3]<80)continue;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=y;
    }
    const box=canvas.getBoundingClientRect(), scale=Math.min(box.width/width,box.height/height);
    const name=canvas.closest('button').querySelector('.briefing-chassis-name').getBoundingClientRect();
    return {left,right,top,bottom,width,height,span:(bottom-top+1)*scale,
      share:(bottom-top+1)*scale/box.height,groundGap:name.top-(box.bottom-(height-bottom)*scale),
      boxed:box.bottom<=name.top+1,stage:canvas.dataset.reconstructionStage??null};
  }));
  const waitForArt=()=>page.waitForFunction(()=>{
    const art=[...$('briefingChassis').querySelectorAll('canvas')];
    return art.length>0&&art.every(canvas=>canvas.dataset.artReady==='true'&&canvas.getBoundingClientRect().width>0);
  });
  const showRoster=(count,state='operational')=>page.evaluate(({count,state})=>{
    campaign.progression.owned=[0,4,1,2,3,5].slice(0,count);
    campaign.lostChassis=state==='operational'?[]:[4,1,2];
    campaign.progression.reconstruction=state==='partial'?{4:2,1:5}:{};
    openSectorMap('briefing');
  },{count,state});
  try {
    await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
    await page.locator('#titleStart').click();
    await page.locator('#newSetup').waitFor();
    const encounter=await page.evaluate(async()=>{
      Math.random=sectorRandom(184);
      $('combatVoiceEnabled').checked=false;
      $('combatVoiceEnabled').dispatchEvent(new Event('change'));
      await loadCampaignSectorLibrary();
      newCampaign();
      createCampaignProgression(campaign,true);
      mode='campaign';
      selectCampaignSector(campaignGalaxy.sectors[0]);
      const mission=campaign.sector.missions.find(entry=>!entry.fortress&&sectorMissionAvailable(campaign.sector,entry));
      const planet=campaign.sector.planets.find(entry=>entry.id===mission.planetId);
      strategyMission=mission.id;
      strategySystem=planet.systemId;
      strategyPlanet=planet.id;
      return {mission:mission.id,planet:planet.id};
    });
    for(const [width,height] of baseline?[sizes[0]]:sizes){
      await page.setViewportSize({width,height});
      const metrics=[];
      for(let count=1;count<=6;count++){
        await showRoster(count);
        await waitForArt();
        await page.waitForFunction(()=>[...$('briefingChassis').querySelectorAll('canvas')].every(c=>
          !('rosterArtScale' in c)||Math.abs(c.width-c.clientWidth*Math.min(devicePixelRatio,2))<=2));
        assert.equal(await page.locator('#briefingChassis button').count(),count);
        const art=await spriteBounds('#briefingChassis canvas');
        assert.ok(art.every(item=>item.boxed&&item.span>0&&item.groundGap>=0),JSON.stringify({width,height,count,art}));
        if(!baseline){
          assert.ok(art.every(item=>item.left>0&&item.right<item.width-1&&item.top>0
            &&item.bottom<item.height-1&&item.groundGap<13),JSON.stringify({width,height,count,art}));
          await assertUnscrolled(page,'#strategyIntel,#briefingChassis,.strategy-footer');
          if(width===1280&&height===800&&count<=2)
            assert.ok(art.every(item=>item.share>=.90&&item.share<=.96),JSON.stringify(art));
        }
        metrics.push(art[0].span);
        if(count===2&&width===1280&&height===800||count===4&&width===1280&&height===800||count===6){
          await capture((count===2?'two':count===4?'four':'six')+'-'+width+'x'+height);
        }
      }
      if(!baseline)assert.ok(metrics[1]>=metrics[5],JSON.stringify({width,height,metrics}));
      console.log('ROSTER184 '+JSON.stringify({width,height,standingHeights:metrics}));
    }
    await page.setViewportSize({width:1280,height:800});
    await showRoster(6,'mixed');
    await waitForArt();
    const mixed=await spriteBounds('#briefingChassis canvas');
    assert.ok(mixed[1].span<mixed[0].span*.75);
    await capture('mixed-1280x800');
    await showRoster(6,'partial');
    await waitForArt();
    const partial=await spriteBounds('#briefingChassis canvas');
    assert.deepEqual([partial[1].stage,partial[2].stage],['stage-25','stage-50']);
    assert.ok(partial[1].span>mixed[1].span&&partial[2].span>mixed[2].span);
    await capture('partial-1280x800');

    await page.evaluate(()=>{
      const pad={id:'Roster Gamepad',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      window.rosterPad=pad;
      navigator.getGamepads=()=>[pad];
    });
    await page.evaluate(async()=>{
      const frame=()=>new Promise(requestAnimationFrame);
      for(let i=0;i<8;i++)await frame();
      rosterPad.buttons[15]={pressed:true,value:1};
      for(let i=0;i<8;i++)await frame();
      rosterPad.buttons[15]={pressed:false,value:0};
    });
    assert.equal(await page.evaluate(()=>briefingChassisSelection.t),3,'D-pad skips disabled chassis in acquisition order');

    await page.evaluate(({planet})=>{
      campaign.progression.materials=4;
      if(!queueCampaignRecovery(campaign,{view:'galaxy'},0,{refit:true,planetId:planet}))throw Error('Cannot open recovery');
      openSectorMap('recommission');
    },encounter);
    await waitForArt();
    if(!baseline)await assertUnscrolled(page,'#strategyIntel,#briefingChassis,.strategy-footer');
    await capture('recommission-1280x800');
    if(!baseline)await exerciseHolographicArtwork(page,false);

    // Apply the exact same saved artwork identifier to an active Desert operation.
    const relay='desert-ochre-night-pump-09';
    const textures=await page.evaluate(async({relay,mission,planet})=>{
      delete campaign.progression.recovery;
      const entry=campaign.sector.missions.find(item=>item.id===mission);
      entry.artwork=relay;
      const world=campaign.sector.planets.find(item=>item.id===planet);
      world.biome='Desert';
      const battleIndex=campaign.sector.missions.indexOf(entry);
      campaign.route[battleIndex]='Desert';
      campaign.environments[battleIndex]=relay;
      const definition=environmentArtwork('Desert',relay);
      strategyMission=entry.id;
      strategySystem=world.systemId;
      strategyPlanet=world.id;
      openSectorMap('briefing');
      const preview=new Image();
      preview.src=definition.thumbnail;
      await preview.decode();
      return {id:definition.id,thumbnail:[preview.naturalWidth,preview.naturalHeight],
        surface:definition.materials.surface,geology:definition.materials.geology};
    },{relay,...encounter});
    assert.equal(textures.id,relay);
    assert.deepEqual(textures.thumbnail,[480,270]);
    assert.match(textures.surface,/industrial-refinery-01\/surface-tile\.webp/);
    assert.match(textures.geology,/industrial-refinery-01\/geology-strip\.webp/);
    await page.waitForFunction(()=>$('strategyScene').naturalWidth===1672&&$('strategyScene').src.includes('ochre-night-pump-09'));
    await page.locator('#strategyAction').click();
    await page.waitForFunction(()=>inMatch&&!battleAssetsPending&&environmentArt.Desert?.background?.image.naturalWidth===1672);
    await page.waitForFunction(()=>!windWarning&&!groundDeploymentPending());
    console.log('BATTLE184 '+JSON.stringify(await page.evaluate(()=>[mechSpriteHeight,...mechSpriteWidths])));
    await capture('relay-battle');
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
}

async function exerciseCampaignRecovery(scenario) {
  for(const [width,height] of [[1280,800],[1280,720],[1112,834],[1920,1080]]){
    await scenario('campaign-recovery-'+width+'x'+height,async (browser,snapshot)=>{
    // This fixture exercises checkpoint storage, while the startup suite tests
    // service-worker activation and offline resume in its own browser.
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    try{
      await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
      await page.locator('#titleStart').click();
      await page.waitForFunction(()=>$('titleScreen').hidden&&!$('menu').hidden);
      await page.locator('#newSetup').waitFor();
      const fixture=await page.evaluate(async()=>{
        await loadCampaignSectorLibrary();
        newCampaign();
        createCampaignProgression(campaign,true);
        selectCampaignSector(campaignGalaxy.sectors[0]);
        campaign.lostChassis=[0,1];
        campaign.progression.materials=9;
        const mission=campaign.sector.missions.find(item=>!item.fortress);
        campaign.sector.completed=campaign.sector.missions.filter(item=>item!==mission&&item.planetId===mission.planetId).map(item=>item.id);
        $('chassis').value='2';
        round=campaign.sector.missions.indexOf(mission)+1;
        enterPlanetaryOperation(campaign,mission.planetId);
        deploy(true,'campaign');
        cancelAI();resetAtmosphere();
        for(const enemy of units.slice(1))enemy.hp=0;
        if(campaignObjective)campaignObjective.state.outcome='victory';
        over=true;resultScreen();
        return {view:readCheckpoint('campaign').state?.view,planet:mission.planetId};
      });
      assert.equal(fixture.view,'recommission');
      await page.locator('#resultAction').click();
      const roster=page.locator('#briefingChassis');
      const action=page.locator('#strategyAction');
      const first=roster.locator('[data-chassis="0"]');
      const second=roster.locator('[data-chassis="1"]');
      await page.waitForFunction(()=>document.activeElement.id==='strategyAction');
      await page.waitForFunction(()=>[...$('briefingChassis').querySelectorAll('canvas')].every(canvas=>canvas.dataset.artReady));
      assert.equal(await action.textContent(),'Ⓐ APPLY MATERIAL');
      assert.equal(await first.locator('.reconstruction-segments i').count(),9);
      assert.equal(await page.locator('#strategyBack').isDisabled(),true);
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>strategyView),'recommission');
      await assertUnscrolled(page,'#briefingChassis,#strategyIntel,.strategy-footer');
      await snapshot(page,'recommission-roster');
      await mobilityReviewFrame(page,'build0183-recommission-multiple-'+width+'x'+height);
      await page.keyboard.press('Enter');
      assert.equal(await first.locator('[data-filled]').count(),1);
      assert.equal(await page.evaluate(()=>readCheckpoint('campaign').state.campaign.progression.recovery.allocated[0]),1);
      await page.evaluate(()=>applyCheckpoint(readCheckpoint('campaign')));
      await action.tap();
      assert.equal(await first.locator('[data-filled]').count(),2);
      assert.match(await first.innerText(),/REFIT LIMIT REACHED/);
      assert.equal(await second.getAttribute('aria-pressed'),'true');
      await action.click();
      assert.equal(await second.locator('[data-filled]').count(),1);
      await action.click();
      await page.waitForFunction(()=>strategyView!=='recommission');
      assert.equal(await page.evaluate(()=>campaign.progression.materials),6);
      for(const [stage,prior] of [[25,2],[50,4],[100,8]]){
        await page.evaluate(({prior,stage})=>{
          const world='fixture-planet-'+stage;
          campaign.lostChassis=[0];
          campaign.progression.reconstruction={0:prior};
          campaign.progression.materials=6;
          if(!queueCampaignRecovery(campaign,{view:'galaxy'},0,{refit:true,planetId:world}))throw Error('Cannot open fresh fixture refit');
          if(!saveStrategicCampaign({view:'recommission'}))throw Error('Cannot save fixture refit');
          openSectorMap('recommission');
        },{stage,prior});
        assert.equal(await roster.locator('button').count(),1);
        await action.click();
        if(stage===100){
          await first.getByText(/OPERATIONAL/).waitFor();
          assert.ok(await page.evaluate(()=>campaignChassisAvailable(campaign,0)&&campaign.progression.materials===5));
          assert.equal(await first.locator('[data-filled]').count(),9);
        }else{
          const art=first.locator('[data-reconstruction-stage="stage-'+stage+'"][data-art-ready]');
          await art.waitFor();
          assert.equal(await first.locator('[data-filled]').count(),prior+1);
        }
        await assertUnscrolled(page,'#briefingChassis,#strategyIntel,.strategy-footer');
        await mobilityReviewFrame(page,'build0183-recommission-'+stage+'-'+width+'x'+height);
        if(stage!==100)await action.click();
        await page.waitForFunction(()=>strategyView==='galaxy');
      }
      const stages=await page.evaluate(async()=>{
        const pieces=playerUnitIds.flatMap((_,seat)=>[campaignReconstructionArt(seat,.25),campaignReconstructionArt(seat,.5)]);
        await Promise.all(pieces.map(art=>art.artworkReady));
        return pieces.filter(art=>art.dataset.artReady==='true').length;
      });
      assert.equal(stages,12);
      const positions=await page.evaluate(async ()=>{
        const mission=campaign.sector.missions[0];
        round=1;enterPlanetaryOperation(campaign,mission.planetId);
        $('chassis').value='0';deploy(true,'campaign');
        cancelAI();resetAtmosphere();
        const [player,enemy]=units;
        player.x=205;enemy.x=520;
        const rescue=[
          missionAssetUnit('rescue',90,{t:4,enemyUnitId:'stalker',factionId:'local-militia',armour:.63}),
          missionAssetUnit('rescue',158,{t:3,enemyUnitId:'jackal',factionId:'local-militia',armour:.40})
        ];
        const facility=missionAssetUnit('protected',270,{object:'colony_grain_storage',factionId:'local-militia'});
        units=[player,...rescue,facility,enemy];
        terrain=Array(W).fill(H-105);
        missionState=null;
        cancelAI();
        const start=performance.now();
        while(battleAssetsPending&&performance.now()-start<15000)await new Promise(requestAnimationFrame);
        draw();paused=true;
        return {
          boxes:tacticalLabelBounds.map(({x,y,width,height})=>[x,y,width,height]),
          overlaps:tacticalLabelBounds.some((a,i)=>tacticalLabelBounds.slice(i+1).some(b=>tacticalLabelOverlap(a,b)>0)),
          clipped:tacticalLabelBounds.some(box=>box.x<0||box.y<(tacticalHUD.top+tacticalHUD.height)/battlefieldProjection()||
            box.x+box.width>W||box.y+box.height>H)
        };
      });
      assert.equal(positions.boxes.length,5,JSON.stringify(positions));
      assert.ok(!positions.overlaps&&!positions.clipped,JSON.stringify(positions));
      await page.screenshot({path:path.join(output,'crowded-rescue-bubbles-'+width+'.png')});

      assert.deepEqual(errors,[]);
    }finally{await page.close();}
    });
  }
  console.log('Planetary refit, save/resume, one material per action, per-chassis caps, surplus, all approved art and four viewport layouts passed.');
}


async function exerciseFortressFoundations(browser,shieldReview=false) {
  const sizes = [{width:1280,height:800},{width:1112,height:834},...(shieldReview?[]:[{width:1920,height:1080}])];
  const scenarios = shieldReview ? [
    ['campaign','command',0,5,3980],['campaign','orbital',2,6,3980],['arcade','power',4,7,3942]
  ] : [
    ['campaign','command',0,4],['campaign','airbase',2,6],['arcade','power',4,7]
  ];
  for (const viewport of sizes) {
    const page = await browser.newPage({viewport,deviceScaleFactor:1});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    try {
      await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
      await page.locator('#titleStart').click();
      await page.waitForFunction(()=>$('titleScreen').hidden&&!$('menu').hidden);
      await page.evaluate(()=>loadCampaignSectorLibrary());
      for (const [operation,archetype,threat,count,seed=3942] of scenarios) {
        await page.evaluate(({operation,archetype,threat,seed,shieldReview})=>{
          if(inMatch)leaveMatch();
          const plan = buildFortressPlan(archetype,threat,seed,shieldReview?fortressModuleVersion:1);
          $('chassis').value='0';
          if(operation==='campaign'){
            newCampaign();
            createCampaignProgression(campaign,true);
            selectCampaignSector(campaignGalaxy.sectors[0]);
            const mission=campaign.sector.missions.find(entry=>entry.fortress);
            campaign.sector.completed=sectorPrerequisiteMissions(campaign.sector,mission).map(item=>item.id);
            round=campaign.sector.missions.indexOf(mission)+1;
            enterPlanetaryOperation(campaign,mission.planetId);
            const select=sectorFortressPlan;
            try {
              sectorFortressPlan=()=>plan;
              deploy(true,operation);
            } finally { sectorFortressPlan=select; }
          }else{
            $('mode').value='arcade';
            startArcade();
            for(round=2;round<5;round++)selectArcadeBiome();
            arcade.wins=4;
            const select=nextArcadeFortress;
            try {
              nextArcadeFortress=()=>({archetype,threat,planSeed:seed,planVersion:plan.version});
              deploy(true,operation);
            } finally { nextArcadeFortress=select; }
          }
        },{operation,archetype,threat,seed,shieldReview});
        await page.waitForFunction(()=>{
          if(battleAssetsPending)return false;
          const insignia=phase3Forces.faction(fortressFactionId())?.insignia?.tactical;
          return Object.entries(fortressFoundationPack.modules).every(([id,module])=>
            fortressArt.get(id)?.naturalWidth===module.width)&&
            (!insignia||factionInsigniaImages.get(insignia)?.naturalWidth);
        });
        if(shieldReview){
          assert.equal(await page.evaluate(()=>fortressStructures().length),count);
          await page.evaluate(()=>{
            cancelAI();
            resetAtmosphere();
            draw();
            paused=true;
          });
          await page.screenshot({path:path.join(output,'shield-'+archetype+'-'+viewport.width+'-active.png')});
          const firstRound=await page.evaluate(()=>{
            const snapshot=structuredClone(missionState.modules);
            const initial={round:combatRound,protection:!missionState.commandUnlocked,shield:fortressShielded()};
            paused=false;turn=1;busy=false;
            takeFortressTurn(units[1]);
            if(fortressAiming)launchFortressAttack();
            const fired=shots[0]?.defenseId==='command-gun';
            if(shots.length)step(shots[0]);
            mechVisualTick+=3;draw();paused=true;
            missionState.modules=snapshot;
            fortressInstallationsPending=false;
            shots=[];busy=false;turn=0;
            fortressWeaponPoses.clear();
            return {...initial,fired};
          });
          assert.deepEqual(firstRound,{round:1,protection:true,shield:true,fired:true});
          await page.screenshot({path:path.join(output,'command-round-one-'+archetype+'-'+viewport.width+'.png')});
          const sample=await page.evaluate(()=>{
            paused=false;
            turn=0;
            const before=missionState.commandUnlocked;
            const dome=fortressDome(foundationBounds());
            const [x,y]=shieldDomePoint(dome,Math.PI/2);
            const projectile={x,y:y-17,vx:0,vy:22,age:8,w:0,slot:0};
            const advanced=step(projectile);
            const contact=projectile.shieldContact===true&&shieldRipples.some(entry=>entry.contact);
            mechVisualTick+=7;
            draw();
            paused=true;
            return {before,online:fortressShielded(),advanced,contact,deck:dome.y===fortressDeck};
          });
          assert.deepEqual(sample,{before:false,online:true,advanced:true,contact:true,deck:true});
          await assertUnscrolled(page,'#combatConsole,#missionPanel');
          await page.screenshot({path:path.join(output,'shield-'+archetype+'-'+viewport.width+'-impact.png')});
          if(viewport.width===1280){
            const image=await page.screenshot({type:'jpeg',quality:48});
            for(const [index,segment] of image.toString('base64').match(/.{1,8000}/g).entries())
              console.log('SHIELD-IMPACT '+archetype+' '+index+' '+segment);
          }
          const collapse=await page.evaluate(()=>{
            const generator=fortressStructures().find(part=>part.id==='shield');
            const coverage=fortressStructures().every(part=>fortressShieldFrames(part).every(frame=>
              [frame.x,frame.x+frame.width].every(x=>shieldRoofY(fortressDome(foundationBounds()),x)<frame.y)));
            const exposed=!fortressPartShielded(generator);
            const body=structureBodies().find(body=>body.structure===generator);
            const band=body.pieces[0];
            const x=body.x+(band[0][0]+band[1][0])/2,y=body.y+band[0][1];
            missionState.health.shield=1;
            const stopped=!step({x,y:y-12,vx:0,vy:23,age:9,w:0,slot:0});
            const start=fortressShieldCollapse;
            mechVisualTick=start+7;
            draw();
            return coverage&&exposed&&stopped&&fortressHP('shield')===0&&
              start!==null&&!fortressShielded()&&!missionState.commandUnlocked;
          });
          assert.equal(collapse,true);
          await page.screenshot({path:path.join(output,'shield-'+archetype+'-'+viewport.width+'-collapse.png')});
          if(viewport.width===1280){
            const image=await page.screenshot({type:'jpeg',quality:48});
            for(const [index,segment] of image.toString('base64').match(/.{1,8000}/g).entries())
              console.log('SHIELD-COLLAPSE '+archetype+' '+index+' '+segment);
          }
          for(const weapon of ['gun','missile']){
            const fired=await page.evaluate(key=>{
              paused=false;
              cancelAI();
              resetAtmosphere();
              shots=[];
              fortressAiming=null;
              turn=1;
              busy=false;
              if(key==='missile')combatRound++;
              if(key==='missile'){
                for(const part of fortressStructures())if(part.id!=='command')missionState.health[part.id]=0;
                settleFortressAttack();
              }
              mechVisualTick+=shieldCollapseTicks;
              const earlier=missionState.modules.tick;
              takeFortressTurn(units[1]);
              if(fortressAiming)launchFortressAttack();
              const part=fortressCommandWeapons[key];
              const info=fortressWeaponPose(part);
              const start=fortressMuzzle(part,info.angle);
              const count=shots.length;
              const rosterOK=missionState.modules.commandDefense?.selected===key&&
                missionState.modules.tick===earlier+1;
              const art=commandDefensePose(part,info.angle).key;
              const loaded=modularFortressArt.get(part.donor)?.[art]?.image.naturalWidth>0;
              const launchOK=shots.every(shot=>shot.x===start.x&&shot.y===start.y);
              const projectile=shots[0];
              if(projectile)step(projectile);
              mechVisualTick+=3;
              draw();
              paused=true;
              return {count,rosterOK,loaded,launchOK};
            },weapon);
            assert.deepEqual(fired,{count:weapon==='gun'?3:2,rosterOK:true,loaded:true,launchOK:true});
            await page.screenshot({path:path.join(output,'command-defense-'+archetype+'-'+viewport.width+'-'+weapon+'.png')});
            if(viewport.width===1280&&archetype==='power'){
              const image=await page.screenshot({type:'jpeg',quality:44});
              for(const [index,segment] of image.toString('base64').match(/.{1,8000}/g).entries())
                console.log('COMMAND-DEFENSE '+weapon+' '+index+' '+segment);
            }
          }
          await page.evaluate(()=>{paused=false;});
          assert.deepEqual(errors,[]);
          continue;
        }
        const actual = await page.evaluate(()=>{
          draw();
          const {start,end,artStart,artEnd,tiles}=modularFortressFoundation;
          const parts=fortressStructures();
          const context=foundationCache.layer.getContext('2d');
          const bounds=foundationBounds();
          const samples=[start+8,end-8,...tiles.slice(1).map(tile=>tile.x)];
          const contactY=fortressDeck-bounds.y;
          const before=context.getImageData(0,0,bounds.width,bounds.height).data;
          const visible=samples.every(x=>context.getImageData(Math.round(x-bounds.x),Math.ceil(contactY)+5,1,1).data[3]>220);
          const collisions=[start+.5,end-.5].map(x=>
            traceProjectile({x,y:425,age:6},x,380,units[0],structureBodies())?.kind);
          const snapshot=JSON.stringify(modularFortressFoundation);
          const health={...missionState.health};
          for(const id of Object.keys(health))missionState.health[id]=Math.max(1,Math.floor(health[id]*.31));
          draw();
          const damaged=context.getImageData(0,0,bounds.width,bounds.height).data;
          const stateStable=JSON.stringify(modularFortressFoundation)===snapshot;
          const damageVisible=damaged.some((value,index)=>value!==before[index]);
          missionState.health=health;
          draw();
          return {count:parts.length,visible,collisions,damageVisible,stateStable,
            inBounds:artStart>=units[0].x+90&&artEnd<W};
        });
        const file='foundation-'+operation+'-'+count+'-'+viewport.width+'.png';
        await page.screenshot({path:path.join(output,file)});
        assert.deepEqual(actual,{count,visible:true,collisions:['foundation','foundation'],
          damageVisible:true,stateStable:true,inBounds:true});
        if(viewport.width===1280){
          const sample=await page.evaluate(()=>{
            const canvas=document.createElement('canvas');
            canvas.width=780;
            canvas.height=228;
            const scale=C.width/W;
            canvas.getContext('2d').drawImage(C,265*scale,190*scale,835*scale,278*scale,0,0,780,228);
            return canvas.toDataURL('image/jpeg',.65).split(',')[1];
          });
          for(const [index,chunk] of sample.match(/.{1,8000}/g).entries())
            console.log('FOUNDATION-CONTACT '+count+' '+index+' '+chunk);
        }
        assert.deepEqual(errors,[]);
      }
    } finally {
      await page.close();
    }
  }
  console.log(shieldReview?'Campaign and Arcade rendered the protected dome, swept projectile ripples and generator collapse at both handheld viewports.':
    'Four-, six- and seven-component foundations rendered and blocked swept shots in Campaign and Arcade at handheld, tablet and desktop viewports.');
}

async function exerciseAdaptiveBattlefields(browser) {
  for(const viewport of [{width:1280,height:800},{width:1112,height:834},{width:1920,height:1080}]){
    const page=await browser.newPage({viewport,hasTouch:true});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    try{
      await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
      await page.locator('#titleStart').click();
      await page.waitForFunction(()=>$('titleScreen').hidden&&!$('menu').hidden);
      await page.evaluate(async()=>{
        await loadCampaignSectorLibrary();
        newCampaign();
        createCampaignProgression(campaign,true);
        for(const definition of campaignGalaxy.sectors){
          selectCampaignSector(definition);
          const mission=campaign.sector.missions.find(entry=>entry.operation?.kind==='colony');
          if(!mission)continue;
          const planet=campaign.sector.planets.find(item=>item.id===mission.planetId);
          strategySystem=planet.systemId;
          strategyPlanet=planet.id;
          strategyMission=mission.id;
          return;
        }
        throw Error('No colony defense found');
      });
      const snapshot=await page.evaluate(()=>structuredClone(campaign));
      for(const presentation of ['standard','adaptive']){
        await page.evaluate(({snapshot,presentation})=>{
          if(inMatch)leaveMatch();
          campaign=structuredClone(snapshot);
          const mission=campaign.sector.missions.find(entry=>entry.operation?.kind==='colony');
          round=campaign.sector.missions.indexOf(mission)+1;
          enterPlanetaryOperation(campaign,mission.planetId);
          $('chassis').value='0';
          const original=selectBattlefieldLayout, random=Math.random;
          let seed=627;
          Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
          selectBattlefieldLayout=(...args)=>presentation==='standard'?'standard':original(...args);
          try{deploy(true,'campaign');}
          finally{selectBattlefieldLayout=original;Math.random=random;}
        },{snapshot,presentation});
        await page.waitForFunction(()=>!battleAssetsPending&&!windWarning&&!groundDeploymentPending());
        const result=await page.evaluate(()=>{
          const saved=structuredClone(checkpoint());
          const facilities=units.filter(unit=>unit.objectiveAsset==='protected');
          const bodies=collisionBodies();
          const construction=facilities.every(unit=>bodies.some(body=>body.unit===unit)&&!unit.structureScale);
          const size=g.getTransform().a*(1/battlefieldProjection());
          const scaleValid=Math.abs(size-C.width/1100)<.01&&terrain.length===W;
          const known=validCheckpoint(saved);
          const mainTarget=units.find(unit=>!unit.objectiveAsset&&unit.ai&&combatHostile(units[0],unit));
          const reachable=deploymentCanEngage(units[0],mainTarget,bodies,Math.min(...terrain));
          const forwardFacilities=facilities.filter(unit=>unit.x>units[0].x&&unit.x<mainTarget.x).length;
          const separation=Math.abs(mainTarget.x-units[0].x)/W;
          const sites=[...units].sort((a,b)=>a.x-b.x);
          const corridor=terrain.slice(sites[0].x,sites.at(-1).x);
          const grade=Math.max(...corridor.slice(1).map((height,index)=>Math.abs(height-corridor[index])));
          return {layout:battlefieldLayout,facilities:facilities.length,construction,scaleValid,known,reachable,grade,forwardFacilities,separation};
        });
        assert.equal(result.facilities,3);
        assert.equal(result.forwardFacilities,2);
        assert.ok(result.separation>=.30,JSON.stringify(result));
        assert.ok(result.construction&&result.scaleValid&&result.known&&result.reachable,JSON.stringify(result));
        assert.equal(result.layout==='standard',presentation==='standard');
        if(presentation==='adaptive')assert.ok(result.grade<=.43,'Site shoulders form one traversable grade: '+result.grade);
        await assertUnscrolled(page,'#combatConsole,#campaignObjectiveHUD');
        await page.screenshot({path:path.join(output,'colony-'+presentation+'-'+viewport.width+'.png')});
        if(viewport.width===1280){
          const image=await page.screenshot({type:'jpeg',quality:44});
          for(const [index,segment] of image.toString('base64').match(/.{1,8000}/g).entries())
            console.log('COLONY-LAYOUT '+presentation+' '+index+' '+segment);
        }
        if(presentation==='adaptive'){
          assert.ok(await page.evaluate(()=>{
            const saved=structuredClone(checkpoint()),width=W;
            return applyCheckpoint({state:saved})&&W===width&&terrain.every((height,index)=>height===saved.terrain[index]);
          }),'Adaptive checkpoint keeps its world dimensions and terrain');
        }
      }
      assert.deepEqual(errors,[]);
    }finally{await page.close();}
  }
  console.log('Standard and adaptive three-facility colony defense rendered at Steam Deck, iPad and desktop viewports with reachable targets and valid checkpoints.');
}

async function exerciseModularFortresses(scenario, engine) {
  const deck={width:1280,height:800},tablet={width:1112,height:834};
  const passes=engine===webkit?
    [{size:deck,scenery:true,combat:false},{size:deck,scenery:false,combat:true},{size:tablet,scenery:false,combat:true}]:
    [{size:deck,scenery:true,combat:true},{size:tablet,scenery:false,combat:true}];
  for (const {size,scenery,combat} of passes) {
    const phase=combat?'combat':'scenery';
    await scenario('modular-fortresses-'+phase+'-'+size.width+'x'+size.height,async (browser,snapshot)=>{
    const page=await browser.newPage({viewport:size,deviceScaleFactor:1,hasTouch:true});
    const errors=[], contactFrames=[];
    page.on('pageerror',error=>{errors.push(error.stack??error.message);console.error(error.stack);});
    page.on('response',response=>{
      if (response.status()>=400&&response.url().includes('/assets/fortress/')) errors.push(response.url());
    });
    try {
      await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'load'});
      await page.locator('#titleStart').click();
      await page.waitForFunction(()=>$('titleScreen').hidden&&!$('menu').hidden);
      const archetypes=await page.evaluate(()=>Object.keys(fortressArchetypes));
      const capturedRigs=new Set();
      if(scenery){
        const scenes=await page.evaluate(async ()=>{
          await loadCampaignSectorLibrary();
          const representative=new Map();
          for(const entry of campaignFortressRedistribution.missions)representative.set(entry.site.biome,entry);
          return [...representative.values()];
        });
        assert.equal(scenes.length,7);
        for(const scene of scenes){
          await page.evaluate(({missionId})=>{
            if(inMatch)leaveMatch();
            setMenuCombatProfile(false);
            newCampaign();
            createCampaignProgression(campaign,true);
            campaign.generationPolicy=campaignFortressRedistribution.version;
            const definition=campaignGalaxy.sectors.find(item=>missionId.startsWith(item.id+'/'));
            selectCampaignSector(definition);
            const mission=campaign.sector.missions.find(item=>item.id===missionId);
            campaign.sector.completed=sectorPrerequisiteMissions(campaign.sector,mission).map(item=>item.id);
            const planet=campaign.sector.planets.find(body=>body.id===mission.planetId);
            strategySystem=planet.systemId;
            strategyPlanet=planet.id;
            strategyMission=missionId;
            $('combatVoiceEnabled').checked=false;
            $('combatVoiceEnabled').dispatchEvent(new Event('change'));
            openSectorMap('briefing');
          },scene);
          await page.waitForFunction(id=>{
            const image=$('strategyScene');
            return image.complete&&image.naturalWidth>0&&image.src.includes('/'+id+'/background.webp');
          },scene.preferredArtwork);
          await page.locator('#strategyAction').click({timeout:45000});
          await page.waitForFunction(id=>inMatch&&!battleAssetsPending&&missionState?.background===id,scene.preferredArtwork);
          assert.equal(await page.evaluate(()=>biome),scene.site.biome);
          const loaded=await page.evaluate(()=>{
            const art=environmentArt[biome];
            return {background:art?.background?.image.src,width:art?.background?.image.naturalWidth,
              profile:art?.definition.id,gravity,expectedGravity:biomeGravity(biome)};
          });
          assert.ok(loaded.width>0&&loaded.background.includes('/'+scene.preferredArtwork+'/background.webp')&&
            loaded.profile===scene.preferredArtwork&&loaded.gravity===loaded.expectedGravity,JSON.stringify(loaded));
          if(scene.site.biome==='Lunar frontier')assert.ok(await page.evaluate(()=>!hasAtmosphericWind(biome)&&!aircraftSupport.active));
          await page.screenshot({path:path.join(output,'campaign-siege-'+scene.preferredArtwork+'.png')});
        }
        await snapshot(page,'campaign-fortress-scenery');
        if(!combat)return;
        await page.evaluate(()=>{
          leaveMatch();
          $('combatVoiceEnabled').checked=true;
          $('combatVoiceEnabled').dispatchEvent(new Event('change'));
        });
      }
      if (size.width===1280) {
        const lines=await page.evaluate(()=>[...Object.values(modularFortressBriefings),...Object.values(modularFortressWarnings)]);
        for (const [index,line] of lines.entries()) {
          const key='fortress-recording-'+index;
          await page.evaluate(({key,line})=>{
            combatComputer.clear();
            combatComputer.announce(key,line,4,true);
          },{key,line});
          await page.waitForFunction(key=>combatComputer.announcementState(key)==='playing'&&combatMusicDucked,key);
        }
        await page.evaluate(()=>combatComputer.clear());
      }
      for (const archetype of archetypes) {
        await page.evaluate(archetype=>{
          if(inMatch)leaveMatch();
          setMenuCombatProfile(false);
          $('chassis').value='0';
          const original=fortressPlanForMission;
          try {
            fortressPlanForMission=()=>buildFortressPlan(archetype,archetype==='command'?4:2,3942);
            deploy(false,'fortress');
          } finally { fortressPlanForMission=original; }
        },archetype);
        await page.waitForFunction(()=>missionState?.plan&&!battleAssetsPending);
        const rendered=await page.evaluate(()=>{
          cancelAI();
          resetAtmosphere();
          sync();
          draw();
          const assets=[...modularFortressArt.entries()].flatMap(([type,records])=>
            Object.entries(records).map(([state,{image}])=>[type,state,image.naturalWidth,image.complete]));
          const parts=fortressStructures();
          return {assets,labels:tacticalLabelBounds.filter(label=>parts.includes(label.owner)).length,installed:parts.length};
        });
        assert.ok(rendered.assets.length>=rendered.installed*3);
        assert.ok(rendered.assets.every(([, ,width,complete])=>width>0&&complete),JSON.stringify(rendered));
        assert.ok(rendered.labels>=1,'Combat bubbles must render in '+archetype);
        await assertUnscrolled(page,'#combatConsole,#missionPanel');
        await snapshot(page,'archetype-'+archetype);
        const intact=await page.screenshot({path:path.join(output,'modular-'+archetype+'-'+size.width+'-intact.png')});
        if(size.width===1280&&engine===chromium)contactFrames.push([archetype,intact.toString('base64')]);
        const sprites=await page.evaluate(captured=>{
          const panels=[];
          for(const part of fortressStructures()){
            if(!part.rule.rig||captured.includes(part.type))continue;
            const full=fortressHP(part.id),frame=fortressFrame(part);
            const left=Math.max(0,Math.floor(frame.x-frame.width*.15)),top=Math.max(0,Math.floor(frame.y-frame.height*.65));
            const width=Math.min(W-left,Math.ceil(frame.width*1.35)),height=Math.min(H-top,Math.ceil(frame.y+frame.height-top+16));
            const [min,max]=fortressFiringRange(part);
            const colors=['#e5faff','#ffcc9a'];
            const sheet=document.createElement('canvas');
            sheet.width=width*4;
            sheet.height=(height+18)*2;
            const context=sheet.getContext('2d');
            for(const [row,hp] of [full,Math.floor(full*.51)].entries()){
              missionState.health[part.id]=hp;
              [min,(min+max)/2,max,180].forEach((angle,column)=>{
                fortressWeaponPoses.set(part.id,{angle});
                draw();
                context.drawImage(g.canvas,left*g.canvas.width/W,top*g.canvas.height/H,width*g.canvas.width/W,height*g.canvas.height/H,
                  column*width,row*(height+18),width,height);
                context.fillStyle='#111923';
                context.fillRect(column*width,row*(height+18)+height,width,18);
                context.fillStyle=colors[row];
                context.font='11px monospace';
                context.fillText(angle+'° · '+(row?'DAMAGED':'INTACT'),column*width+4,row*(height+18)+height+13);
              });
            }
            missionState.health[part.id]=full;
            fortressWeaponPoses.delete(part.id);
            panels.push([part.type,sheet.toDataURL('image/png').split(',')[1]]);
            const standalone={x:315,t:0,hp:full,max:full,structureType:part.type,objectiveObject:part.type,angle:(min+max)/2};
            draw();
            drawCampaignMissionObject(standalone);
            const field=standaloneStructureFrame(standalone);
            const body=campaignMissionObjectBody(standalone);
            if(!body.pieces.length||field.part.rule!==part.rule)throw Error('Missing shared standalone rig for '+part.type);
            const crop=document.createElement('canvas');
            crop.width=Math.ceil(field.frame.width*1.55);
            crop.height=Math.ceil(field.frame.height*1.66);
            const cropLeft=field.frame.x-field.frame.width*.22,cropTop=field.frame.y-crop.height+field.frame.height+8;
            crop.getContext('2d').drawImage(g.canvas,cropLeft*g.canvas.width/W,cropTop*g.canvas.height/H,
              crop.width*g.canvas.width/W,crop.height*g.canvas.height/H,0,0,crop.width,crop.height);
            panels.push([part.type+'-standalone',crop.toDataURL('image/png').split(',')[1]]);
          }
          return panels;
        },[...capturedRigs]);
        for(const [name,digest] of sprites){
          if(!name.endsWith('-standalone'))capturedRigs.add(name);
          fs.writeFileSync(path.join(output,'fortress-articulation-'+name+'-'+size.width+'.png'),Buffer.from(digest,'base64'));
        }
        const fired=await page.evaluate(()=>{
          const command=fortressStructures().find(part=>part.id==='command');
          const actor=units[0];
          for(const support of fortressStructures())if(support!==command)missionState.health[support.id]=0;
          settleFortressAttack();
          if(!missionState.commandUnlocked)return false;
          missionState.health.command=Math.ceil(gun(actor,0)[1]/2);
          resetAtmosphere();
          wind=0;
          turn=0;
          initializeTurn();
          const [min,max]=selectedAimRange(actor);
          const bodies=collisionBodies();
          const options={unit:actor,min,max,bodies};
          const center=fortressDamageCenter(command);
          let solution;
          for(let angle=Math.max(21,min);angle<=Math.min(85,max);angle+=2){
            for(let power=30;power<=maxFiringPower(actor);power++){
              const contact=predictAIContact(options,angle,power);
              if(contact.structure!==command)continue;
              const distance=Math.hypot(contact.x-center.x,contact.y-center.y);
              if(!solution||distance<solution.distance)solution={angle,power,distance};
            }
          }
          if(!solution)return false;
          actor.power=solution.power;
          setAimAngle(actor,solution.angle);
          fire(0);
          return shots.length>0;
        });
        assert.ok(fired,'No real Vanguard shot to '+archetype);
        let resolved;
        try{
          await page.waitForFunction(()=>units[0].previousSalvo.some(path=>path.impact)||!shots.length);
          resolved=await page.evaluate(()=>({result:missionOutcome(),health:fortressHP('command'),
            started:fortressVictoryStart!==null,impact:units[0].previousSalvo.at(-1)?.impact,
            unlock:missionState.commandUnlocked,wind,paused,turn,busy}));
          assert.equal(resolved.health,0,archetype+' command impact '+JSON.stringify(resolved));
          assert.equal(resolved.impact,true,archetype+' projectile path records the impact');
          await page.waitForFunction(()=>missionOutcome()==='victory'&&fortressVictoryStart!==null);
        }catch(error){
          const stalled=await page.evaluate(()=>({hp:fortressHP('command'),unlocked:missionState.commandUnlocked,
            paths:units[0].previousSalvo.map(path=>({...path,points:path.points.slice(-5)})),shots:shots.length,
            busy,over,turn,wind,paused,battleAssetsPending,fortressVictoryStart}));
          throw Error(archetype+' projectile did not secure the fortress '+JSON.stringify(stalled),{cause:error});
        }
        await page.screenshot({path:path.join(output,'modular-'+archetype+'-'+size.width+'-impact.png')});
        assert.deepEqual(errors,[]);
      }
      assert.equal(capturedRigs.size,6,'Every articulated installation should have a capture');
      if (size.width===1280) {
        for(const operation of ['campaign','arcade']){
          const roundTrip=await page.evaluate(operation=>{
            leaveMatch();
            setMenuCombatProfile(false);
            $('chassis').value='0';
            if(operation==='campaign'){
              newCampaign();
              createCampaignProgression(campaign,true);
              selectCampaignSector(campaignGalaxy.sectors[0]);
              const mission=campaign.sector.missions.find(entry=>entry.fortress);
              campaign.sector.completed=sectorPrerequisiteMissions(campaign.sector,mission).map(item=>item.id);
              round=campaign.sector.missions.indexOf(mission)+1;
              enterPlanetaryOperation(campaign,mission.planetId);
            }else{
              $('mode').value='arcade';
              startArcade();
              // Advance the prior biome history exactly as the preceding four encounters would.
              for(round=2;round<5;round++)selectArcadeBiome();
              arcade.wins=4;
            }
            deploy(true,operation);
            cancelAI();resetAtmosphere();sync();
            const part=fortressStructures().find(node=>node.attack);
            damageFortress(units[0],part.x,fortressDamageCenter(part).y,node=>({amount:node===part?10:0,direct:true}));
            missionState.modules.tick=3;
            missionState.modules.nodes[part.id].ready=4;
            turn=0;
            const before=JSON.stringify({plan:missionState.plan,modules:missionState.modules,health:missionState.health,unlocked:missionState.commandUnlocked,turn});
            const artwork=missionState.background;
            const state=checkpoint();
            if(!validCheckpoint(state))throw Error('Invalid '+operation+' modular checkpoint fixture');
            const saved=saveCheckpoint();
            const restored=saved&&restore();
            cancelAI();resetAtmosphere();sync();
            const after=JSON.stringify({plan:missionState.plan,modules:missionState.modules,health:missionState.health,unlocked:missionState.commandUnlocked,turn});
            return {saved,restored,identical:before===after&&artwork===missionState.background,
              vehicles:units.some(unit=>unit.vehicleId),legacyAuthority:checkpoint().legacyFortressSettlement};
          },operation);
          assert.deepEqual(roundTrip,{saved:true,restored:true,identical:true,vehicles:false,legacyAuthority:undefined});
        }
        await page.waitForFunction(()=>!battleAssetsPending);
        await page.screenshot({path:path.join(output,'modular-restored-arcade-'+(engine===webkit?'webkit':'chromium')+'.png')});
      }
      if(contactFrames.length) {
        const rendered=await page.evaluate(async frames=>{
          const sheet=document.createElement('canvas');
          sheet.width=960;sheet.height=456;
          const context=sheet.getContext('2d');
          context.fillStyle='#111d29';
          context.fillRect(0,0,sheet.width,sheet.height);
          context.font='16px monospace';
          for(const [index,[archetype,bytes]] of frames.entries()){
            const image=new Image();
            image.src='data:image/png;base64,'+bytes;
            await image.decode();
            const x=index%3*320,y=Math.floor(index/3)*228;
            context.fillStyle='#e3f1ff';
            context.fillText(archetype.toUpperCase(),x+9,y+19);
            context.drawImage(image,x,y+24,320,200);
          }
          return sheet.toDataURL('image/jpeg',.62).split(',')[1];
        },contactFrames);
        fs.writeFileSync(path.join(output,'modular-contact-sheet.jpg'),Buffer.from(rendered,'base64'));
        for(const [index,chunk] of rendered.match(/.{1,8000}/g).entries())console.log('MODULAR-CONTACT '+index+' '+chunk);
      }
    } finally { await page.close(); }
    });
  }
  console.log('Six modular fortress archetypes rendered and real command-center hits ended the battle in '+(engine===webkit?'WebKit':'Chromium')+'.');
  console.log('Campaign and Arcade retained modular layout, installation damage, readiness, artwork and turn through a checkpoint round trip.');
}

async function exerciseVehicleTrainingPolish(browser,engine) {
  const trainingOnly=process.env.IRON_ORBIT_TRAINING_GUIDANCE==='1';
  const sizes=[[1280,800],[1112,834],[1920,1080],...(trainingOnly?[]:[[1280,720],[2560,1440]])];
  for(const [index,[width,height]] of sizes.entries()){
    const reduced=index===1||index===3;
    const page=await browser.newPage({viewport:{width,height},hasTouch:index===1,
      reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const tag=width+'x'+height;
    const screenshot=async name=>{
      if(engine!==chromium||index>=3)return;
      const file='build0181-'+name+'-'+tag+'.png';
      const png=await page.screenshot({path:path.join(output,file)});
      if(process.env.IRON_ORBIT_REVIEW_FRAMES!=='1'||index!==0&&name!=='equipment')return;
      const preview=await page.evaluate(async data=>{
        const image=new Image();
        image.src='data:image/png;base64,'+data;
        await image.decode();
        const canvas=document.createElement('canvas');
        canvas.width=480;
        canvas.height=Math.round(canvas.width*image.naturalHeight/image.naturalWidth);
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        return canvas.toDataURL('image/jpeg',.65).split(',')[1];
      },png.toString('base64'));
      for(const chunk of preview.match(/.{1,1400}/g))console.log('VISUAL181 '+file+' '+chunk);
    };
    const step=async selector=>{
      await page.locator(selector+'[data-training-highlight]').waitFor();
      assert.equal(await page.locator('[data-training-highlight]:visible').count(),1);
      const styles=await page.locator(selector).evaluate(element=>{
        const style=getComputedStyle(element),rect=element.getBoundingClientRect();
        return {animation:style.animationName,duration:style.animationDuration,outline:style.outlineStyle,
          width:rect.width,height:rect.height,inside:rect.x>=0&&rect.y>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight};
      });
      assert.ok(styles.inside&&styles.width>20&&styles.height>20&&styles.outline==='solid',JSON.stringify(styles));
      const overlay=page.locator('.training-guide-overlay:not([data-confirmed])');
      await overlay.waitFor();
      const marker=await overlay.evaluate(node=>{
        const chevron=node.querySelector('svg'),bounds=chevron.getBoundingClientRect();
        return {corners:node.querySelectorAll('.training-guide-corners i').length,
          animation:getComputedStyle(chevron).animationName,duration:getComputedStyle(chevron).animationDuration,
          pointer:getComputedStyle(node).pointerEvents,side:node.dataset.side,
          visible:bounds.left>=0&&bounds.right<=innerWidth&&bounds.top>=0&&bounds.bottom<=innerHeight};
      });
      assert.equal(marker.corners,4);
      assert.equal(marker.pointer,'none');
      assert.equal(marker.animation,reduced?'none':'training-chevron-pulse');
      if(!reduced)assert.equal(marker.duration,'1.1s');
      assert.ok(marker.visible&&marker.side,JSON.stringify(marker));
    };
    const click=selector=>index===1?page.locator(selector).tap():page.locator(selector).click();
    const input=(id,value)=>page.locator('#'+id).evaluate((control,value)=>{
      control.value=value;
      control.dispatchEvent(new Event('input',{bubbles:true}));
    },value);
    try{
      await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
      await click('#titleStart');
      await page.evaluate(()=>{
        const voice=$('combatVoiceEnabled');
        voice.checked=false;
        voice.dispatchEvent(new Event('change',{bubbles:true}));
      });
      await click('#newSetup');
      await click('[data-command-mode="campaign"]');
      await click('#strategyAction');
      await page.waitForFunction(()=>inMatch&&tutorialBattle&&!windWarning&&!battleAssetsPending);
      assert.equal(await page.evaluate(()=>$('weapon').value),'0');
      await step('#angleInstrument');
      await screenshot('elevation');
      if(index===0&&trainingOnly){
        const reminder=await page.evaluate(()=>{
          const voice=combatComputer,announce=voice.announce,idle=voice.announcementIdle,state=voice.announcementState;
          const calls=[];
          let playback='queued',now=performance.now();
          const advance=seconds=>{for(let i=0;i<seconds;i++)tickTrainingGuidance(now+=1000);};
          voice.announce=(...args)=>calls.push(args);
          voice.announcementIdle=()=>false;
          voice.announcementState=()=>playback;
          try{
            trainingGuidanceProgress();
            advance(24);
            if(calls.length)throw Error('Reminder tried to overlap a queued announcement');
            playback='playing';
            advance(3);
            playback='complete';
            voice.announcementIdle=()=>true;
            advance(10);
            if(calls.length)throw Error('Reminder replayed too early after delayed voice playback');
            paused=true;
            advance(45);
            paused=false;
            advance(12);
            advance(20);
            return {calls:calls.map(([key,phrase])=>[key.endsWith(':reminder'),phrase]),
              emphasis:tutorialGuidance.overlay.hasAttribute('data-emphasis')};
          }finally{voice.announce=announce;voice.announcementIdle=idle;voice.announcementState=state;trainingGuidanceProgress();}
        });
        assert.equal(reminder.calls.length,1);
        assert.ok(reminder.calls[0][0]&&reminder.calls[0][1]&&reminder.emphasis);
        await page.evaluate(()=>{
          const watch=new MutationObserver(()=>{
            if(document.querySelector('.training-guide-overlay[data-confirmed]')){
              window.sawTrainingConfirmation=true;
              watch.disconnect();
            }
          });
          watch.observe(document.body,{childList:true,subtree:true});
        });
      }
      if(index===0){
        await page.evaluate(async()=>{
          const pad={id:'Training guidance sample',index:0,mapping:'standard',connected:true,
            axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
          navigator.getGamepads=()=>[pad];
          const frames=async()=>{for(let i=0;i<8;i++)await new Promise(requestAnimationFrame);};
          await frames();
          pad.axes[0]=.75;
          await frames();
          pad.axes[0]=0;
          await frames();
          delete navigator.getGamepads;
        });
      }else await input('angle',44);
      await step('#powerInstrument');
      if(index===0&&trainingOnly)assert.equal(await page.evaluate(()=>window.sawTrainingConfirmation),true);
      await input('power',56);
      await step('#fire');
      await screenshot('fire');
      await assertUnscrolled(page,'#combatConsole');
      await click('#fire');
      await page.waitForFunction(()=>activeCampaignGuide()?.id==='correct'&&!busy);
      assert.equal(await page.locator('#fire[data-training-highlight]').count(),0);

      // Enter the second wave at its equipment lesson to cover its actual
      // inventory UI without repeating all six full combat waves in this job.
      await page.evaluate(()=>{
        campaign.progression.training={stage:'stores'};
        tutorialBattle=false;
        openSectorMap('tutorial');
      });
      await click('#strategyAction');
      await page.waitForFunction(()=>tutorialBattle&&!windWarning&&!battleAssetsPending);
      await page.evaluate(()=>{
        campaign.progression.training.step='equipment';
        refreshCampaignGuideHighlight();
        sync();
      });
      await step('#equipmentCard');
      assert.ok(!await page.locator('#angleInstrument').evaluate(el=>getComputedStyle(el).filter.includes('brightness(')));
      await click('#equipmentCard');
      if(!await page.locator('#equipmentInventory').isVisible())
        await click('#fire');
      await step('[data-equipment-item="armour"]');
      await screenshot('equipment');
      await assertUnscrolled(page,'#equipmentInventory');
      await click('[data-equipment-item="armour"]');
      if(!await page.locator('#equipmentInventory').isVisible())await click('#equipmentCard');
      await step('[data-equipment-item="shield"]');
      await click('[data-equipment-item="shield"]');
      await step('#resupplyAction');
      await page.evaluate(()=>leaveMatch());
      assert.equal(await page.locator('[data-training-highlight],[data-training-guided]').count(),0);

      if(trainingOnly){
        await click('#newSetup');
        await click('[data-command-mode="arcade"]');
        await click('#new');
        await page.waitForFunction(()=>inMatch&&mode==='arcade'&&!windWarning&&!battleAssetsPending);
        assert.equal(await page.locator('[data-training-guided],.training-guide-overlay:not([data-confirmed])').count(),0);
      }
      if(index<3&&!trainingOnly){
        await click('#settingsSetup');
        if(!await page.locator('#devMode').isChecked())await click('#devMode');
        await page.keyboard.press('Escape');
        await click('#newSetup');
        await click('[data-command-mode="ground-test"]');
        await click('[data-ground-vehicle="rampart"]');
        await click('#new');
        await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending());
        assert.equal(await page.locator('[data-training-highlight],[data-training-guided]').count(),0);
        await page.evaluate(()=>{
          const unit=units[1];
          unit.x=Math.round(W*.61);
          terrain.fill(378);
          terrainRevision++;
          window.tankBefore=groundVehicleBody(unit).y;
          for(const offset of [-32,0,32])excavateTerrain(unit.x+offset,ground(unit.x+offset),100,0,1,'mortar','Rail Mortar');
        });
        await page.waitForFunction(()=>groundVehicleBody(units[1]).y>window.tankBefore+14);
        await screenshot('rampart-excavated');
        await page.waitForFunction(()=>{
          const pose=vehicleTerrainPose(units[1]);
          return pose.x===pose.target.x&&Math.abs(pose.y-pose.target.y)<.1;
        });
        await screenshot('rampart-resting');
        assert.equal(await page.evaluate(()=>units[1].hp===units[1].max),true);
      }
      assert.deepEqual(errors,[],'BUILD 0179 '+tag+' '+engine.name());
      console.log('BUILD 0179 guided controls and viewport passed at '+tag+' in '+engine.name());
    }finally{await page.close();}
  }
}

async function exerciseReinforcementsAndExecutor(browser) {
  for(const [width,height] of [[1280,800],[1112,834],[1920,1080]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width===1112,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const capture=async name=>{
      const file='build0180-'+name+'-'+width+'x'+height+'.png';
      const png=await page.screenshot({path:path.join(output,file)});
      if(width!==1280)return;
      const preview=await page.evaluate(async data=>{
        const frame=new Image();
        frame.src='data:image/png;base64,'+data;
        await frame.decode();
        const canvas=document.createElement('canvas');
        canvas.width=480;canvas.height=300;
        canvas.getContext('2d').drawImage(frame,0,0,480,300);
        return canvas.toDataURL('image/jpeg',.60).split(',')[1];
      },png.toString('base64'));
      for(const chunk of preview.match(/.{1,1400}/g))console.log('VISUAL180 '+file+' '+chunk);
    };
    try{
      await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
      await page.locator('#titleStart').click();
      if(width===1280){
        const played=await page.evaluate(async()=>{
          const manifest=await fetch(kristinVoiceRoot+'manifest.json?v='+gameBuild.version).then(response=>response.json());
          const start=AudioBufferSourceNode.prototype.start, observed=[];
          const phrases=['reinforcementInbound','reinforcementLeft','reinforcementRight','reinforcementPod'];
          let expected;
          AudioBufferSourceNode.prototype.start=function(...args){
            const result=start.apply(this,args);
            if(expected&&audio.state==='running'&&this.buffer?.sampleRate===manifest.sampleRate&&
                this.buffer.length===expected.length&&this.buffer.getChannelData(0).some(sample=>Math.abs(sample)>.005))
              observed.push(expected.id);
            return result;
          };
          try{
            for(const id of phrases){
              const phrase=sectorVoiceCallouts[id];
              expected={id,length:manifest.clips[combatVoiceKey(phrase)][1]};
              combatComputer.clear();
              combatComputer.tactical(id,phrase,4);
              const deadline=performance.now()+10000;
              while(!observed.includes(id)&&performance.now()<deadline)await new Promise(requestAnimationFrame);
              if(!observed.includes(id))throw Error('No audible playback for '+phrase);
            }
            return observed;
          }finally{AudioBufferSourceNode.prototype.start=start;combatComputer.clear();}
        });
        assert.deepEqual(played,['reinforcementInbound','reinforcementLeft','reinforcementRight','reinforcementPod']);
      }
      await page.locator('#newSetup').click();
      await chooseNewCampaign(page);
      await page.evaluate(()=>{
        for(const definition of campaignGalaxy.sectors){
          selectCampaignSector(definition);
          const mission=campaign.sector.missions.find(entry=>entry.operation?.kind==='hold');
          if(!mission)continue;
          round=campaign.sector.missions.indexOf(mission)+1;
          enterPlanetaryOperation(campaign,mission.planetId);
          $('chassis').value='0';$('map').value=campaign.route[round-1];
          deploy(true,'campaign');
          return;
        }
        throw Error('No authored Hold the Line mission');
      });
      await page.waitForFunction(()=>inMatch&&!windWarning&&!battleAssetsPending&&!groundDeploymentPending());
      await page.evaluate(()=>{
        cancelAI();
        combatComputer.clear();
        $('combatVoiceEnabled').checked=false;
        $('combatVoiceEnabled').dispatchEvent(new Event('change'));
        campaignObjective.rules.reinforcements=[2,3];
        campaignObjective.rules.reinforcementArrival={side:'right',flankChance:0,methods:['ground','pod']};
        terrain.fill(405);terrainRevision++;
        units[0].x=Math.round(W*.22);
        units.slice(1).forEach((unit,index)=>unit.x=Math.round(W*(.40+.23*index/Math.max(1,units.length-2))));
        combatRound=2;
        if(!advanceCampaignObjectiveRound())throw Error('Round-two approach could not be staged');
      });
      await page.waitForFunction(()=>campaignObjective.state.incoming?.age>12);
      await capture('reinforcements-warning');
      assert.equal(await page.evaluate(()=>units.some(unit=>unit.objectiveReinforcement)),false);
      await page.waitForFunction(()=>reinforcementPresentation()?.ticks>=66);
      await capture('reinforcements-ground');
      await page.waitForFunction(()=>!campaignObjective.state.incoming&&units.filter(unit=>unit.objectiveReinforcement).length===1);
      await page.evaluate(()=>{
        cancelAI();
        units.find(unit=>unit.objectiveReinforcement).x=Math.round(W*.68);
        combatRound=3;
        if(!advanceCampaignObjectiveRound())throw Error('Round-three hostile pod could not be staged');
      });
      await page.waitForFunction(()=>reservePodArt&&reinforcementPresentation()?.ticks>=66);
      assert.ok(await page.evaluate(()=>{
        const unit=reinforcementPresentation().unit;
        const {x,atlasScale}=reserveFooting({...unit,x:campaignObjective.state.incoming.x},unit.t);
        return x-317.5*atlasScale>=0&&x+317.5*atlasScale<W;
      }));
      await capture('reinforcements-pod');
      await page.waitForFunction(()=>!campaignObjective.state.incoming&&units.filter(unit=>unit.objectiveReinforcement).length===2);
      assert.equal(await page.evaluate(()=>combatRound),3);

      await page.evaluate(()=>{leaveMatch();deploy(false,'executor-test');});
      await page.waitForFunction(()=>inMatch&&!windWarning&&!battleAssetsPending&&siegeRigs.has('executor'));
      const primary=await page.evaluate(()=>{
        cancelAI();
        const unit=units[1];
        unit.angle=135;unit.facing=-1;unit.power=63;
        const ready=weaponAvailable(unit,0);
        unit.hp=Math.floor(unit.max*.69);
        siegeImpactComponent(unit,unit.max,unit.x-42,ground(unit.x)-80,true);
        if(!siegeLost(unit,'weapon'))throw Error('Could not destroy the weapon arm');
        const legacy=JSON.parse(JSON.stringify(checkpoint()));
        legacy.units[1].ammo.length=1;
        if(!validCheckpoint(legacy)||!applyCheckpoint({state:legacy,raw:JSON.stringify(legacy)}))
          throw Error('Could not restore a one-weapon Executor checkpoint');
        return ready;
      });
      assert.equal(primary,true);
      await page.waitForFunction(()=>inMatch&&!battleAssetsPending&&siegeLost(units[1],'weapon'));
      const firing=await page.evaluate(()=>{
        cancelAI();
        const unit=units[1];
        turn=1;
        const expected=siegeMuzzle(unit,135,-1,1);
        const fallback=weaponAvailable(unit,1),remaining=unit.ammo[1];
        fire(1);
        const shot=shots[0];
        return {fallback,lost:!weaponAvailable(unit,0),ammo:remaining===unit.ammo[1],
          count:shots.length,muzzle:[expected.x,expected.y],launch:shot?[shot.x,shot.y]:null};
      });
      assert.ok(firing.fallback&&firing.lost&&firing.ammo,JSON.stringify(firing));
      assert.equal(firing.count,1);
      assert.deepEqual(firing.muzzle,firing.launch);
      // Draw the real shot's flash on the damaged rig without waiting for the
      // screenshot command to race the short-lived discharge frame.
      await page.evaluate(()=>{paused=true;firingVisual.age=2;draw();});
      await capture('executor-torso-fire');
      assert.deepEqual(errors,[]);
      console.log('BUILD 0180 arrivals and Executor fallback passed at '+width+'×'+height);
    }finally{await page.close();}
  }
}

async function exerciseCombatFactionConsole(scenario, engine) {
  const viewports = [{width:1280,height:800},{width:1280,height:720},{width:1112,height:834},
    {width:1920,height:1080},{width:2560,height:1440}];
  for (const size of viewports) {
    const name=size.width+'x'+size.height;
    await scenario('faction-console-'+name,async browser=>{
      const page=await browser.newPage({viewport:size,hasTouch:true,serviceWorkers:'block'});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      try {
        await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
        await page.locator('#titleStart').click();
        await page.waitForFunction(()=>$('titleScreen').hidden&&!$('menu').hidden);
        const ready=()=>page.waitForFunction(()=>inMatch&&!battleAssetsPending&&!windWarning&&!groundDeploymentPending());
        const layout=()=>page.evaluate(()=>{
          const selectors=['.arena','#factionInstrument','#angleInstrument','#powerInstrument','#combatReadouts',
            '#orbitalControl','#resupplyAction','#fire','#weaponCards'];
          const boxes=selectors.map(selector=>{
            const box=document.querySelector(selector).getBoundingClientRect();
            return {x:box.x,y:box.y,width:box.width,height:box.height,right:box.right};
          });
          const panel=$('factionInstrument'),icon=panel.firstElementChild;
          return {boxes,icon:icon.getBoundingClientRect().width/boxes[1].width,
            turnNameFits:$('turnFaction').scrollHeight<=$('turnFaction').clientHeight+1,
            focusable:panel.tabIndex>=0||panel.querySelector('[tabindex],button,a,input')!==null};
        });
        const actor=async (id,label)=>{
          await page.waitForFunction(id=>{
            const faction=phase3Forces.faction(id);
            const accent=faction.palette[faction.commanded?'accent':'primary'].toLowerCase();
            const expected='rgb('+accent.slice(1).match(/../g).map(value=>parseInt(value,16)).join(', ')+')';
            const applied=getComputedStyle($('combatConsole')).getPropertyValue('--console-faction').trim().toLowerCase();
            return applied===expected||applied===accent;
          },id,{timeout:5000});
          assert.equal(await page.locator('#combatConsole').getAttribute('data-faction'),id);
          assert.equal(await page.locator('#turnLabel').textContent(),label);
          assert.equal(await page.locator('#turnFaction').textContent(),await page.evaluate(id=>phase3Forces.faction(id).name,id));
        };
        const shot=async label=>{
          const canvas=page.locator('#factionInstrument canvas[data-art-ready]');
          await canvas.waitFor({timeout:10000});
          assert.ok(await canvas.evaluate(icon=>{
            const {width,height}=icon;
            const pixels=icon.getContext('2d').getImageData(0,0,width,height).data;
            let visible=false;
            for(let y=0;y<height;y++)for(let x=0;x<width;x++){
              if(!pixels[(y*width+x)*4+3])continue;
              if(x===0||y===0||x===width-1||y===height-1)return false;
              visible=true;
            }
            return visible;
          }),label+' insignia artwork is visible with a transparent margin');
          await page.screenshot({path:path.join(output,'faction-console-'+label+'-'+name+'-'+engine.name()+'.png'),
            animations:'disabled'});
          if(process.env.IRON_ORBIT_REVIEW_FRAMES==='1'&&name==='1280x800'){
            const preview=await page.screenshot({type:'jpeg',quality:50,clip:{x:0,y:600,width:1280,height:200}});
            for(const data of preview.toString('base64').match(/.{1,1400}/g))console.log('HUD_REVIEW '+label+' '+data);
          }
        };
        await page.locator('#newSetup').click();
        await page.locator('[data-command-mode="arcade"]').click();
        await page.locator('#new').click();
        await ready();
        await actor('iron-orbit','YOUR TURN');
        const baseline=await layout();
        assert.ok(Math.abs(baseline.boxes[1].width-baseline.boxes[1].height)<1);
        assert.ok(Math.abs(baseline.boxes[1].height-baseline.boxes[2].height)<1);
        assert.ok(baseline.icon>=.75&&baseline.icon<=.81);
        assert.equal(baseline.focusable,false);
        for(let index=1;index<7;index++){
          assert.ok(baseline.boxes[index].right<=baseline.boxes[index+1].x+1,'Instruments stay separate');
        }
        if(name==='1280x800'||name==='1920x1080')await shot('iron-orbit');
        await assertUnscrolled(page,'#combatConsole,#combatReadouts,#turnIdentity').catch(error=>{
          console.error('Faction console boxes at '+name,baseline.boxes);
          throw error;
        });
        if(name==='1280x800') {
          const select=async (id,role='ground')=>page.evaluate(({id,role})=>{
            cancelAI();
            turn=1;
            if(role==='vehicle')configureGroundOpponent(units[turn],'rampart');
            else delete units[turn].vehicleId;
            units[turn].factionId=id;
            sync();
            draw();
          },{id,role});
          for(const id of ['iron-marauders','obsidian-syndicate','crimson-dominion']){
            await select(id);
            await actor(id,'HOSTILE TURN');
            assert.deepEqual((await layout()).boxes,baseline.boxes,'Faction changes never move the controls');
            assert.ok(await page.locator('#fire').isDisabled());
            await shot(id);
          }
          // On the same roster, the aircraft must override its ground dispatcher.
          await select('bastion-authority','vehicle');
          await actor('bastion-authority','HOSTILE TURN');
          assert.deepEqual(await page.evaluate(()=>{
            aircraftAction={unit:spawnCombatAircraft('talon',battleProfile,W,'zenith-ascendancy'),phase:'attack'};
            try {
              updateCombatStatus();
              return [$('combatConsole').dataset.faction,$('turnLabel').textContent];
            }finally{
              aircraftAction=null;
              updateCombatStatus();
            }
          }),['zenith-ascendancy','HOSTILE TURN']);
          await actor('bastion-authority','HOSTILE TURN');
          await page.evaluate(()=>{
            turn=0;
            updateCombatStatus();
            const badge=$('factionInstrument'), artwork=badge.firstElementChild;
            const pulse=badge.getAnimations()[0];
            if(!pulse||pulse.effect.getTiming().duration!==500)throw Error('Turn transition did not pulse once');
            shots=[{}];
            for(let i=0;i<4;i++)updateCombatStatus();
            shots=[];
            if(badge.getAnimations()[0]!==pulse||badge.firstElementChild!==artwork)
              throw Error('A routine combat refresh restarted the pulse or replaced artwork');
          });
          await actor('iron-orbit','YOUR TURN');
          await page.emulateMedia({reducedMotion:'reduce'});
          await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
          await select('axiom-directorate');
          await actor('axiom-directorate','HOSTILE TURN');
          assert.equal(await page.locator('#factionInstrument').evaluate(badge=>badge.getAnimations().length),0);
          await page.evaluate(()=>{
            mode='local';
            delete units[turn].factionId;
            units[turn].ai=false;
            updateCombatStatus();
          });
          assert.equal(await page.locator('#turnLabel').textContent(),'COMMANDER 2 TURN');
          assert.equal(await page.locator('#turnFaction').textContent(),'Local Command');
          await page.evaluate(()=>{units[turn].ai=true;updateCombatStatus();});
          assert.equal(await page.locator('#turnLabel').textContent(),'LOCAL AI 2 TURN');

          await page.evaluate(()=>{
            leaveMatch();
            newCampaign();
            createCampaignProgression(campaign);
            campaign.progression.training={stage:'relations'};
            prepareCampaignGuide();
            tutorialBattle=true;
            $('map').value='Highlands';
            deploy(false,'campaign');
          });
          await ready();
          await actor('iron-orbit','YOUR TURN');
          assert.equal(await page.locator('#orbitalLabel').textContent(),'LOCKED');
          assert.ok(await page.locator('#angleInstrument').getAttribute('data-training-highlight')!==null);
          await assertUnscrolled(page,'#combatConsole,#combatReadouts,#turnIdentity');
          await shot('tutorial');
          await page.evaluate(()=>{campaign.progression.training.step='done';refreshCampaignGuideHighlight();});
          for (const [id,label] of [['local-militia','FRIENDLY TURN'],['frontier-collective','NEUTRAL TURN']]) {
            await page.evaluate(id=>{
              cancelAI();
              turn=units.findIndex(unit=>unit.factionId===id);
              sync();
              draw();
            },id);
            await actor(id,label);
            await shot(id);
          }

          await page.evaluate(()=>{
            leaveMatch();
            deploy(false,'fortress-test');
          });
          await ready();
          await page.evaluate(()=>{
            turn=1;
            cancelAI();
            takeFortressTurn(units[turn]);
            updateCombatStatus();
          });
          await actor('crimson-dominion','FORTRESS TURN');
          await shot('fortress');
        }
        assert.deepEqual(errors,[]);
      }finally{await page.close();}
    });
  }
}

async function exerciseShieldAndArcadeResults(scenario,engine){
  const sizes=[{width:1280,height:800},{width:1280,height:720},{width:1112,height:834},
    {width:1920,height:1080},{width:2560,height:1440}];
  for(const viewport of sizes){
    const tag=viewport.width+'x'+viewport.height;
    await scenario('shield-and-results-'+tag,async browser=>{
      const page=await browser.newPage({viewport,hasTouch:true,reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      const capture=label=>page.screenshot({path:path.join(output,'build0189-'+label+'-'+tag+'-'+engine.name()+'.png')});
      const ready=()=>page.waitForFunction(()=>inMatch&&mode==='arcade'&&!battleAssetsPending&&!windWarning&&!groundDeploymentPending());
      const reports=page.locator('#result');
      const play=page.locator('#resultAction');
      const menu=page.locator('#resultMenu');
      const focus=()=>page.evaluate(()=>document.activeElement.id);
      try{
        await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
        await page.locator('#titleStart').click();
        await page.locator('#newSetup').click();
        await page.locator('[data-command-mode="arcade"]').click();
        await page.locator('#new').click();
        await ready();
        if(viewport.height===800){
          const shield=await page.evaluate(async()=>{
            cancelAI();
            const [player,unit]=units;
            Object.assign(unit,{enemyUnitId:'leviathan',t:2,max:1500,hp:1500,x:Math.round(W*.69),angle:156});
            player.t=0;player.x=Math.round(W*.24);
            await preloadSiegeMechs('leviathan');
            turn=0;busy=false;
            terrain.fill(Math.round(H*.76));terrainRevision++;
            window.shieldRenderSample=unit=>{
              const paint=drawPlayerEnergyShield, ellipse=g.ellipse;
              let frame,result;
              drawPlayerEnergyShield=(candidate,points)=>{
                if(candidate!==unit)return paint(candidate,points);
                frame={candidate,points,arcs:[],impacts:[]};
                result=frame;
                try{return paint(candidate,points);}
                finally{frame=null;}
              };
              g.ellipse=function(x,y,rx,ry,angle,start,end){
                if(frame){
                  const {a,d,e,f}=this.getTransform();
                  if(start===Math.PI&&end===2*Math.PI)frame.arcs.push({x:e/a+x,y:f/d+y,rx,ry});
                  else if(start===0&&end===2*Math.PI)frame.impacts.push([x,y]);
                }
                return ellipse.apply(this,arguments);
              };
              try{combatShake=null;draw();}
              finally{g.ellipse=ellipse;drawPlayerEnergyShield=paint;}
              if(!result)return null;
              const {points,arcs:[arc],impacts}=result;
              const base=mechBaseY(unit);
              const covered=points.every(([px,py])=>Math.hypot(
                (Math.abs(px-unit.x)+5)/arc.rx,Math.max(0,base-py+5)/arc.ry)<=1+1e-8);
              return {base,center:ground(unit.x),arc,covered,count:points.length,impact:impacts[0]};
            };
            const flat=window.shieldRenderSample(unit);
            player.orbitalCharge=100;player.orbitalUsed=false;player.hasFired=false;
            if(!launchOrbital(unit.x))throw Error('Could not launch orbital terrain fixture');
            orbitalBeam.age=orbital.impactVisual-1;
            tickOrbital();
            const crater=window.shieldRenderSample(unit);
            return {flat,crater,leviathanAlive:unit.hp>0,shield:shieldAbsorption(unit)};
          });
          const attached=sample=>{
            assert.ok(sample?.covered&&sample.count>=8,JSON.stringify(sample));
            assert.ok(Math.abs(sample.arc.y-sample.base)<.0001,JSON.stringify(sample));
          };
          attached(shield.flat);attached(shield.crater);
          assert.equal(shield.flat.base,shield.flat.center);
          assert.ok(shield.crater.center-shield.crater.base>8,JSON.stringify(shield.crater));
          assert.ok(shield.crater.impact&&shield.leviathanAlive&&shield.shield===.20);
          await page.evaluate(()=>{
            // Capture the deformed terrain after the beam and impact glow.
            orbitalBeam.age=orbital.finish-1;
            tickOrbital();
            effects=effects.filter(effect=>effect.profile!==orbitalEffect);
            draw();
          });
          await capture('leviathan-orbital-crater');
          const eroded=await page.evaluate(()=>{
            const unit=units[1];
            orbitalBeam=null;busy=false;cancelAI();
            for(const x of [unit.x-29,unit.x+29,unit.x])
              excavateTerrain(x,ground(x),56,4);
            return window.shieldRenderSample(unit);
          });
          attached(eroded);
          assert.ok(eroded.base>shield.crater.base+4);
          const grounded=await page.evaluate(()=>{
            const player=units[0];
            turn=0;busy=false;player.hasFired=false;
            player.energyShield={step:0,version:2};
            const floor=ground(player.x);
            for(let x=Math.round(player.x)-70;x<=player.x+70;x++)terrain[x]=floor+.22*(x-player.x);
            terrainRevision++;
            return window.shieldRenderSample(player);
          });
          attached(grounded);
          assert.ok(Math.abs(grounded.base-grounded.center)>3);
          await capture('player-shield-uneven-terrain');
          // Step the production animation with full motion in a single frame.
          const moving=await page.evaluate(()=>{
            const preferredMotion=reducedWindMotion;
            reducedWindMotion={matches:false};
            try{
              const [player,attacker]=units;
              const absorb=shieldAdjustedDamage(player,50,player.x+41,mechBaseY(player)-55,attacker);
              const before=window.shieldRenderSample(player);
              if(!startVanguardJump(player,{hover:48}))throw Error('Could not start shielded hover');
              for(let tick=0;tick<8;tick++)tickVanguardJump();
              const takeoff=window.shieldRenderSample(player);
              for(let tick=0;vanguardJumpMotion&&tick<120;tick++)tickVanguardJump();
              const hover=window.shieldRenderSample(player);
              for(let step=0;step<6;step++)advanceEnergyShield(player);
              const collapse=window.shieldRenderSample(player);
              hazardVisualTick+=31;
              const expired=window.shieldRenderSample(player);
              return {absorb,before,takeoff,hover,collapse,expired};
            }finally{reducedWindMotion=preferredMotion;}
          });
          for(const phase of ['before','takeoff','hover','collapse'])attached(moving[phase]);
          assert.equal(moving.absorb,0);
          assert.ok(moving.takeoff.base<moving.before.base&&moving.hover.base<moving.takeoff.base);
          assert.ok([moving.before,moving.hover,moving.collapse].every(sample=>sample.impact));
          for(const sample of [moving.before,moving.collapse])
            assert.ok(sample.impact.every((position,index)=>Math.abs(position-moving.hover.impact[index])<.01));
          assert.equal(moving.expired,null);
        }
        const endRun=async won=>{
          const state=await page.evaluate(won=>{
            cancelAI();turn=0;busy=false;orbitalBeam=null;vanguardJumpMotion=null;
            resetAtmosphere();resetAircraftSupport();
            const [pilot,opponent]=units;
            pilot.hp=won?pilot.max:0;
            delete pilot.vanguardJump;
            opponent.hp=won?0:opponent.max;
            units.length=2;
            if(!won){
              units.push({...opponent,hp:0,x:opponent.x-85});
              arcade.lostChassis=types.map((_,i)=>i).filter(i=>i!==pilot.t);
            }
            finish();
            for(let tick=0;battleEnding&&tick<500;tick++)tickBattleEnding();
            // A subsequent settlement and repeated report paints cannot add credit.
            finish();resultScreen();resultScreen();
            return {token,wins:arcade.wins,enemies:arcade.enemies,fortresses:arcade.fortresses};
          },won);
          await reports.waitFor();
          return state;
        };
        const completed=await endRun(true);
        assert.deepEqual([completed.wins,completed.enemies,completed.fortresses],[1,1,0]);
        assert.equal(await menu.isHidden(),true);
        assert.match(await play.textContent(),/^NEXT (BATTLE|MISSION)$/);
        if(viewport.height===800){
          await play.click();
          await ready();
          assert.equal(await page.evaluate(()=>round),2);
        }else{
          await page.evaluate(()=>startArcade());
          await ready();
        }
        const defeat=await endRun(false);
        assert.equal(defeat.enemies,viewport.height===800?2:1);
        assert.equal(await play.textContent(),'Ⓐ PLAY AGAIN');
        assert.equal(await menu.textContent(),'Ⓑ MAIN MENU');
        assert.equal(await focus(),'resultAction');
        await assertUnscrolled(page,'#resultPanel,#resultDetails,.result-actions');
        const [first,second]=await Promise.all([play.boundingBox(),menu.boundingBox()]);
        assert.ok(first.x+first.width<second.x&&Math.abs(first.y-second.y)<=1&&Math.min(first.height,second.height)>=44);
        await capture('arcade-final');
        const returned=()=>page.waitForFunction(()=>!inMatch&&!arcade&&!$('commandHome').hidden&&requestedTheme===mainTheme);
        if(viewport.height===800){
          await page.keyboard.press('ArrowRight');
          assert.equal(await focus(),'resultMenu');
          await page.keyboard.press('ArrowLeft');
          assert.equal(await focus(),'resultAction');
          await page.keyboard.press('Tab');
          assert.equal(await focus(),'resultMenu');
          await page.keyboard.press('Shift+Tab');
          assert.equal(await focus(),'resultAction');
          await play.click({clickCount:2});
          await ready();
          assert.deepEqual(await page.evaluate(()=>({round,wins:arcade.wins,enemies:arcade.enemies,
            fortresses:arcade.fortresses,deployments:arcade.deployments,best:arcadeRecord(0),token})),
            {round:1,wins:0,enemies:0,fortresses:0,deployments:1,best:1,token:defeat.token+2});
          await endRun(false);
          await page.evaluate(()=>{
            const pad={id:'Arcade results standard pad',connected:true,mapping:'standard',index:0,
              axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
            window.arcadeResultPad=pad;navigator.getGamepads=()=>[pad];
          });
          await page.waitForFunction(()=>controllerOrdnanceMode);
          await page.evaluate(()=>arcadeResultPad.buttons[15]={pressed:true,value:1});
          await page.waitForFunction(()=>document.activeElement.id==='resultMenu');
          await page.evaluate(()=>arcadeResultPad.buttons[15]={pressed:false,value:0});
          await page.evaluate(()=>arcadeResultPad.buttons[1]={pressed:true,value:1});
        }else if(viewport.height===720)await page.keyboard.press('Escape');
        else if(viewport.width===1112)await menu.tap();
        else if(viewport.width===1920)await menu.click();
        else{
          await page.keyboard.press('ArrowRight');
          await page.keyboard.press('Enter');
        }
        await returned();
        const records=await page.evaluate(()=>({
          best:arcadeRecord(0,'standard'), last:JSON.parse(localStorage.getItem('ironOrbitArcadeLast.standard'))
        }));
        assert.equal(records.best,1);
        assert.equal(records.last.best,1);
        assert.equal(records.last.wins,0);
        assert.equal(records.last.enemies,1);
        assert.equal(records.last.fortresses,0);
        assert.equal(records.last.deployments,1);
        assert.deepEqual(errors,[]);
      }finally{await page.close();}
    });
  }
  console.log('Leviathan terrain support and impact alignment, equipped hover and expiration, and final Arcade navigation passed.');
}

async function exerciseCampaignOutcomeMaps(scenario,engine){
  for(const viewport of [{width:1280,height:800},{width:1280,height:720},{width:1920,height:1080}]){
    const tag=viewport.width+'x'+viewport.height;
    await scenario('campaign-outcomes-'+tag,async browser=>{
      const page=await browser.newPage({viewport,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      const marker=id=>page.locator('#strategyCards [data-destination="'+id+'"]');
      const view=name=>page.waitForFunction(name=>strategyView===name&&!$('strategy').hidden,name,{timeout:10000});
      const capture=async label=>{
        await page.waitForFunction(()=>{
          const art=strategyView==='missions'?$('strategy').querySelector('.strategy-surface'):$('strategyScene');
          return art?.naturalWidth>0&&art.getBoundingClientRect().width>0&&
            getComputedStyle(art).visibility==='visible';
        });
        return page.screenshot({path:path.join(output,'campaign-outcomes-'+label+'-'+tag+'-'+engine.name()+'.png')});
      };
      try {
        await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
        await page.locator('#titleStart').click();
        await page.waitForFunction(()=>$('titleScreen').hidden&&!$('menu').hidden);
        const ids=await page.evaluate(async()=>{
          $('combatVoiceEnabled').checked=false;
          $('combatVoiceEnabled').dispatchEvent(new Event('change'));
          await loadCampaignSectorLibrary();
          newCampaign();
          campaign.environmentSeed=188;
          createCampaignProgression(campaign,true);
          selectCampaignSector(campaignGalaxy.sectors.find(sector=>sector.id==='silent-frontier'));
          openSectorMap('sector');
          const defense=campaign.sector.missions.find(mission=>mission.operation?.kind==='colony');
          const fortress=campaign.sector.missions.find(mission=>mission.fortress);
          const world=id=>campaign.sector.planets.find(planet=>planet.id===id);
          return {defense:defense.id,vellan:defense.planetId,fortress:fortress.id,ternvault:fortress.planetId,
            dorsa:world(fortress.planetId).systemId,avarra:world(defense.planetId).systemId};
        });
        await view('sector');
        assert.equal(await marker(ids.dorsa).getAttribute('data-status'),'locked');
        assert.equal(await page.evaluate(()=>document.activeElement.dataset.destination),ids.avarra);
        await marker(ids.dorsa).locator('.strategy-caption').click();
        await view('sector');
        assert.match(await page.locator('#strategyIntel').innerText(),/Fortress locked/i);
        assert.match(await page.locator('#strategyIntel').innerText(),/Vellan/);
        assert.equal(await page.locator('#strategyHint').textContent(),'Prerequisites required');
        await assertUnscrolled(page,'#strategyIntel,.strategy-footer');
        await capture('locked-fortress');

        // An old save can refer straight to a locked-only system and planet.
        await page.evaluate(ids=>{
          strategySystem=ids.dorsa;strategyPlanet=ids.ternvault;strategyMission=ids.fortress;
          openSectorMap('briefing');
        },ids);
        await view('sector');
        assert.equal(await page.evaluate(()=>document.activeElement.dataset.destination),ids.avarra);
        await marker(ids.dorsa).focus();
        await page.evaluate(()=>controllerButton(0,controllerScope(),controllerContext(controllerScope())));
        await view('sector');
        assert.match(await page.locator('#strategyIntel').innerText(),/Fortress locked/i);

        // The mouse must use its own hit target after a controller selects another node.
        await marker(ids.avarra).locator('.strategy-caption').click();
        await view('system');
        await capture('available');
        if(viewport.height===800){
          await page.evaluate(ids=>{
            campaign.sector.planets.find(planet=>planet.id===ids.ternvault).systemId=ids.avarra;
            openSectorMap('system');
          },ids);
          assert.equal(await marker(ids.ternvault).getAttribute('data-status'),'locked');
          await marker(ids.ternvault).locator('.strategy-disc').click();
          await view('system');
          assert.match(await page.locator('#strategyIntel').innerText(),/Fortress locked/i);
          await page.evaluate(ids=>{
            campaign.sector.planets.find(planet=>planet.id===ids.ternvault).systemId=ids.dorsa;
            openSectorMap('system');
          },ids);
        }
        await marker(ids.vellan).locator('.strategy-disc').click();
        await view('missions');
        await page.keyboard.press('Escape');
        await view('system');
        await marker(ids.vellan).focus();
        await page.keyboard.press('Enter');
        await view('missions');
        await marker(ids.defense).locator('.strategy-caption').tap();
        await view('briefing');
        assert.equal(await page.evaluate(()=>strategyMission),ids.defense);
        if(viewport.height!==800){
          await assertUnscrolled(page,'#strategyIntel,.strategy-footer');
          assert.deepEqual(errors,[]);
          return;
        }

        await page.locator('#strategyAction').click({timeout:45000});
        await page.waitForFunction(()=>inMatch&&!battleAssetsPending&&!windWarning&&!groundDeploymentPending(),null,{timeout:45000});
        const battle=await page.evaluate(()=>{
          cancelAI();
          const protectedUnits=units.filter(unit=>unit.objectiveAsset==='protected');
          if(!protectedUnits.length)throw Error('The colony fixture requires defendable facilities');
          for(const unit of protectedUnits)applyMechHitPoints(unit,unit.hp);
          units[0].hp-=17;
          units[0].ammo[1]=1;
          const expected={hp:units[0].hp,ammo:[...units[0].ammo],equipment:equipmentInventory(units[0].equipment)};
          finish();
          for(let tick=0;battleEnding&&tick<350;tick++)tickBattleEnding();
          return expected;
        });
        await page.getByRole('heading',{name:'MISSION FAILED'}).waitFor({timeout:30000});
        assert.match(await page.locator('#resultDetail').textContent(),/OPPORTUNITY LOST/);
        const saved=()=>page.evaluate(id=>{
          const {state}=readCheckpoint('campaign');
          const run=state.campaign,pilot=run.roster[run.activeChassis];
          return {roster:{hp:pilot.hp,ammo:pilot.ammo,equipment:pilot.equipment},failed:run.sector.failed.includes(id),
            victory:run.sector.completed.includes(id),view:state.view,materials:run.progression.materials};
        },ids.defense);
        const outcome={roster:battle,failed:true,victory:false,view:'system',materials:0};
        assert.deepEqual(await saved(),outcome);
        await page.evaluate(()=>{resultScreen();resultScreen();});
        assert.deepEqual(await saved(),outcome,'Rendering the debrief cannot duplicate rewards');
        await page.locator('#resultAction').click();
        await view('system');
        const closed=marker(ids.vellan);
        assert.equal(await closed.getAttribute('data-status'),'closed');
        assert.equal(await closed.evaluate(node=>node.tagName),'DIV');
        assert.match((await closed.locator('.strategy-caption').innerText()).trim(),/^Vellan$/i);
        assert.equal(await closed.locator('small,.strategy-insignia,.strategy-completion').count(),0);
        assert.equal(await page.locator('#strategyProgress i.resolved').count(),1);
        assert.notEqual(await page.evaluate(()=>document.activeElement.dataset.destination),ids.vellan);
        await page.keyboard.press('ArrowDown');
        assert.notEqual(await page.evaluate(()=>document.activeElement.dataset.destination),ids.vellan);
        await assertUnscrolled(page,'#strategyIntel,.strategy-footer');
        await capture('closed-and-playable');

        await page.reload();
        await page.locator('#titleStart').click();
        await page.locator('#resume').click();
        await view('system');
        assert.equal(await closed.getAttribute('data-status'),'closed');
        assert.deepEqual(await saved(),outcome);
        await page.evaluate(id=>{
          const sector=campaign.sector;
          const outstanding=sectorPrerequisiteMissions(sector,sector.missions.find(mission=>mission.id===id))
            .filter(mission=>!sectorResolution(sector).includes(mission.id));
          if(!outstanding.every(mission=>completeSectorMission(sector,mission,true)))throw Error('Could not resolve fortress gate');
          openSectorMap('sector');
        },ids.fortress);
        assert.equal(await marker(ids.dorsa).getAttribute('data-status')==='locked',false);
        await marker(ids.dorsa).locator('.strategy-disc').tap();
        await view('system');
        await marker(ids.ternvault).locator('.strategy-caption').click();
        await view('missions');
        await marker(ids.fortress).focus();
        await page.evaluate(()=>controllerButton(0,controllerScope(),controllerContext(controllerScope())));
        await view('briefing');

        // Exercise the secured marker alongside another playable world.
        const secured=await page.evaluate(()=>{
          selectCampaignSector(campaignGalaxy.sectors.find(sector=>sector.id==='breadbasket'));
          const sector=campaign.sector;
          const mission=sector.missions[0];
          if(!completeSectorMission(sector,mission,true))throw Error('Could not secure the fixture objective');
          const planet=sector.planets.find(world=>world.id===mission.planetId);
          strategySystem=planet.systemId;
          openSectorMap('system');
          return planet.id;
        });
        await view('system');
        assert.match(await marker(secured).locator('.strategy-caption').innerText(),/SECURED/);
        assert.equal(await marker(secured).locator('.strategy-completion').count(),1);
        await capture('secured');
        assert.deepEqual(errors,[]);
      }finally{await page.close();}
    });
  }
}

async function exerciseExpansionSessions(engine,mode,scenario) {
  const size={width:1280,height:800};
  const validations={
    briefings:exerciseExpandedBriefings,
    portraits:page=>exerciseExpandedPortraits(page,engine===chromium),
    battle:page=>exerciseExpandedBattle(page,engine===chromium?'trade-blockade':'lost-colony'),
    chassis:page=>exerciseLongbowArt(page,size)
  };
  assert.ok(mode==='1'||Object.hasOwn(validations,mode),'Unknown expansion validation: '+mode);
  for(const [phase,validate] of Object.entries(validations)){
    if(mode!=='1'&&phase!==mode)continue;
    console.log('Validating expanded Campaign '+phase+' in a fresh '+engine.name()+' browser');
    await scenario('expanded-campaign-'+phase,async browser=>{
    const errors=[];
    const page=await browser.newPage({viewport:size,deviceScaleFactor:1,hasTouch:true});
    try{
      page.on('pageerror',error=>{errors.push(error.message);console.error(error.stack);});
      page.on('response',response=>{if(response.status()>=400)errors.push(response.status()+' '+response.url());});
      await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'load'});
      await page.locator('#titleStart').waitFor();
      if(phase==='briefings'){
        await page.waitForFunction(()=>[...document.querySelector('.title-surface').children].some(node=>node.getAnimations().length));
        await page.screenshot({path:path.join(output,'title-planetary-impacts.png')});
      }
      await page.locator('#titleStart').click();
      await page.waitForFunction(()=>$('titleScreen').hidden);
      if(phase!=='briefings')assert.ok(await page.evaluate(()=>loadCampaignSectorLibrary()));
      await validate(page);
      assert.deepEqual(errors,[],'Expanded Campaign '+phase+' reported page or resource errors');
    }finally{
      await page.close();
    }
    });
  }
}

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const engine=process.env.IRON_ORBIT_BROWSER==='webkit'?webkit:chromium;
  let sharedBrowser;
  const mode=Object.entries(process.env)
    .filter(([key,value])=>key.startsWith('IRON_ORBIT_')&&value==='1')
    .map(([key])=>key.slice('IRON_ORBIT_'.length).toLowerCase().replaceAll('_','-')).sort().join('-')||'full';
  const scenario=async (name,action)=>{
    if(engine===webkit)return runWebKitScenario(engine,output,mode+'-'+name,action);
    sharedBrowser??=await engine.launch({headless:true});
    return action(sharedBrowser,async()=>{});
  };
  try {
    if(expansionMode){
      const expansionScenario=engine===webkit?scenario:async (_name,action)=>{
        const browser=await engine.launch({headless:true});
        try{return await action(browser);}
        finally{await browser.close();}
      };
      await exerciseExpansionSessions(engine,expansionMode,expansionScenario);
      return;
    }
    if(process.env.IRON_ORBIT_SHIELD_ARCADE==='1'){
      await exerciseShieldAndArcadeResults(scenario,engine);
      return;
    }
    if(process.env.IRON_ORBIT_CAMPAIGN_OUTCOMES==='1'){
      await exerciseCampaignOutcomeMaps(scenario,engine);
      return;
    }
    if(process.env.IRON_ORBIT_COMBAT_FACTION_HUD==='1'){
      await exerciseCombatFactionConsole(scenario,engine);
      return;
    }
    if(process.env.IRON_ORBIT_REINFORCEMENT_POLISH==='1'){
      await scenario('reinforcements-executor',browser=>exerciseReinforcementsAndExecutor(browser));
      return;
    }
    if(process.env.IRON_ORBIT_VEHICLE_TRAINING_POLISH==='1'||process.env.IRON_ORBIT_TRAINING_GUIDANCE==='1'){
      await scenario('vehicle-training',browser=>exerciseVehicleTrainingPolish(browser,engine));
      return;
    }
    if(process.env.IRON_ORBIT_BUILD_READINESS==='1'){
      await scenario('force-readiness',browser=>exerciseForceReadiness(browser,engine));
      if(engine===chromium)await scenario('build-upgrade',exerciseBuildUpgrade);
      return;
    }
    if(process.env.IRON_ORBIT_BATTLEFIELD_LOADING==='1'){
      await scenario('battlefield-loading',browser=>exerciseBattlefieldLoading(browser));
      return;
    }
    if(process.env.IRON_ORBIT_TACTICAL_MOBILITY==='1'){
      await exerciseTacticalMobility(scenario);
      await exerciseCampaignRecovery(scenario);
      return;
    }
    if(process.env.IRON_ORBIT_CAMPAIGN_RECOVERY==='1'){
      await exerciseCampaignRecovery(scenario);
      return;
    }
    if(process.env.IRON_ORBIT_BATTLEFIELD_LAYOUTS==='1'){
      await scenario('adaptive-battlefields',browser=>exerciseAdaptiveBattlefields(browser));
      return;
    }
    if(process.env.IRON_ORBIT_FORTRESS_SHIELDS==='1'){
      await scenario('fortress-shields',browser=>exerciseFortressFoundations(browser,true));
      return;
    }
    if(process.env.IRON_ORBIT_FORTRESS_FOUNDATIONS==='1'){
      await scenario('fortress-foundations',browser=>exerciseFortressFoundations(browser));
      return;
    }
    if(process.env.IRON_ORBIT_MODULAR_FORTRESSES==='1'){
      await exerciseModularFortresses(scenario,engine);
      return;
    }
    if(process.env.IRON_ORBIT_ORBITAL_ART_ONLY==='1'){
      await exerciseOrbitalArtwork(scenario,engine);
      await scenario('stellar-activity',browser=>exerciseStellarActivity(browser));
      return;
    }
    if(process.env.IRON_ORBIT_ROSTER_PRESENTATION==='1'){
      await scenario('roster-presentation',browser=>exerciseRosterPresentation(browser,engine));
      return;
    }
    if(process.env.IRON_ORBIT_TRAINING_WELCOME==='1'){
      await scenario('training-welcome',browser=>exerciseTrainingWelcome(browser));
      return;
    }
    if(process.env.IRON_ORBIT_CAMPAIGN_STARTUP==='1'){
      await scenario('training-welcome',browser=>exerciseTrainingWelcome(browser));
      await exerciseCampaignStartup(scenario,engine);
      return;
    }
    for(const size of [{width:1280,height:800},{width:1280,height:720},{width:1112,height:834},{width:1024,height:768},{width:1920,height:1080}]){
      if((process.env.IRON_ORBIT_PROGRESSION_ONLY==='1'||process.env.IRON_ORBIT_QUADRUPEDS_ONLY==='1'||process.env.IRON_ORBIT_SIEGE_ONLY==='1'||process.env.IRON_ORBIT_MOBILITY_ONLY==='1'||process.env.IRON_ORBIT_VFX_ONLY==='1'||process.env.IRON_ORBIT_FACTIONS_ONLY==='1')&&size.height!==800&&size.width!==1112)continue;
      if(process.env.IRON_ORBIT_RESERVES_ONLY==='1' && size.height!==800 && size.width!==1112)continue;
      if(process.env.IRON_ORBIT_VIEWPORT_ONLY==='1'&&size.height!==800&&size.width!==1112)continue;
      if(process.env.IRON_ORBIT_REGIONAL_COMBAT_ONLY==='1'&&size.height!==800)continue;
      if(process.env.IRON_ORBIT_VANGUARD_POWER_ONLY==='1'&&size.height!==800&&size.width!==1112)continue;
      if(process.env.IRON_ORBIT_BALANCE_LAB_ONLY==='1'&&[1024,1920].includes(size.width))continue;
      if(process.env.IRON_ORBIT_VALLEY_ONLY==='1'&&[1024,1920].includes(size.width))continue;
      if(process.env.IRON_ORBIT_SHIELD_ATTACKS_ONLY==='1'&&size.height!==800&&size.width!==1112)continue;
      if(process.env.IRON_ORBIT_CONTROL_HUB_ONLY==='1'&&size.height!==800&&size.width!==1112)continue;
      if(catalogOnly&&(engine===webkit?size.width!==1112:size.width!==1280||size.height!==800))continue;
      if(environmentPack&&(engine===webkit?size.width!==1112:size.width===1024))continue;
      const stop=await scenario('viewport-'+size.width+'x'+size.height,async browser=>{
      const errors=[];
      const options={viewport:size,deviceScaleFactor:1,hasTouch:true,
        ...(environmentPack?{serviceWorkers:'block'}:{})};
      const audioContext=process.env.IRON_ORBIT_KRISTIN_ONLY==='1'?await browser.newContext(options):null;
      const reserveContext=process.env.IRON_ORBIT_RESERVES_ONLY==='1'?await browser.newContext(options):null;
      const browserContext=audioContext??reserveContext;
      const page=browserContext?await browserContext.newPage():await browser.newPage(options);
      let failure;
      try{
      const environmentRequests=[];
      if(environmentPack)page.on('request',request=>{
        if(/assets\/environments\/[^/]+\/[^/]+\/[^/]+\.webp/.test(request.url()))
          environmentRequests.push(request.url());
      });
      await page.addInitScript(()=>{
        window.startLegacyCampaignFixture=()=>{
          newCampaign();
          campaign.choices[0]='rescue';
          $('map').value=campaignMissionWorld(1);
          $('story').hidden=true;
          deploy();
        };
      });
      page.on('pageerror',error=>{errors.push(error.message);console.error(error.stack);});
      page.on('response',response=>{if(response.status()>=400)errors.push(response.status()+' '+response.url());});
      await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'load'});
      await page.waitForFunction(()=>!document.querySelector('#newSetup').disabled&&
        document.querySelector('#titleStart').classList.contains('shown'),null,{timeout:30000});
      if(size.width===1280&&size.height===800){
        await page.waitForFunction(()=>[...document.querySelector('.title-surface').children].some(node=>node.getAnimations().length));
        await page.screenshot({path:path.join(output,'title-planetary-impacts.png')});
      }
      await page.locator('#titleStart').click();
      await page.waitForFunction(()=>document.querySelector('#titleScreen').hidden,{timeout:5000});
      if(catalogOnly){
        await page.locator('#newSetup').click();
        await chooseNewCampaign(page);
        await page.waitForFunction(()=>campaignLibraryLoaded&&strategyView==='galaxy');
        await exerciseControllerMapSaving(page);
        await exerciseSectorAtlas(page,engine===chromium);
        if(engine===chromium){
          await page.setViewportSize({width:1920,height:1080});
          await exerciseSectorAtlas(page,false);
          await page.setViewportSize(size);
        }
        await exerciseCompleteEnvironmentCatalog(page);
        assert.deepEqual(errors,[]);
        return true;
      }
      if(environmentPack){
        if(process.env.IRON_ORBIT_SECTOR_ONLY!=='1')await exerciseEnvironmentPack(page,size,environmentRequests);
        if(process.env.IRON_ORBIT_ENVIRONMENT_ONLY!=='1'){
          await exerciseSectorCampaign(page,size);
          if(size.height===800||size.width===1112)await exerciseAircraftCrashes(page,size);
          if(size.width===1280&&size.height===800)await exerciseCommandAircraftWithdrawal(page);
        }
        assert.deepEqual(errors,[]);
        return false;
      }
      if(process.env.IRON_ORBIT_VALLEY_ONLY==='1'){
        await exerciseValleyAndFooting(page,size);
        assert.deepEqual(errors,[]);
        return false;
      }
      if(process.env.IRON_ORBIT_CONTROL_HUB_ONLY==='1'){
        await exerciseControlHub(page,size);
        assert.deepEqual(errors,[]);
        return false;
      }
      if(process.env.IRON_ORBIT_BALANCE_LAB_ONLY==='1'){
        await exerciseBalanceLab(page,size);
        assert.deepEqual(errors,[]);
        return false;
      }
      if(process.env.IRON_ORBIT_AIRCRAFT_WINDOWS_ONLY==='1'){
        await exerciseTrackAndWindows(page);
        await exerciseMaximumFormation(page);
        await page.setViewportSize({width:1280,height:800});
        await exerciseCompactFortressWindows(page);
        await exerciseCommandAircraftWithdrawal(page);
        assert.deepEqual(errors,[]);
        return true;
      }
      if(process.env.IRON_ORBIT_VANGUARD_POWER_ONLY==='1'){
        await exerciseVanguardPower(page,size);
        return false;
      }
      if(process.env.IRON_ORBIT_SHIELD_ATTACKS_ONLY==='1'){
        await exerciseShieldAttacks(page,size);
        return false;
      }
      if(process.env.IRON_ORBIT_VIEWPORT_ONLY==='1'){
        await exerciseZeroScrollMenus(page,size);
        await exerciseCampaignThreatReadouts(page,size);
        assert.deepEqual(errors,[]);
        return false;
      }
      if(process.env.IRON_ORBIT_REGIONAL_COMBAT_ONLY==='1'){
        await exerciseRegionalCampaignCombat(page);
        assert.deepEqual(errors,[]);
        return false;
      }
      if(process.env.IRON_ORBIT_MISSION_VARIANTS==='1'){
        if(size.height===800||size.width===1112){
          await exerciseCampaignMissionVariants(page,size);
          await exerciseDustneedleLegRendering(page,size);
        }
        assert.deepEqual(errors,[]);
        return false;
      }
      if(process.env.IRON_ORBIT_LIVERY_ONLY==='1'){
        if([1280,1112,1920].includes(size.width)&&size.height!==720){
          await exerciseFactionInsignias(page,size);
          if(size.width===1280&&engine===chromium)await exerciseFactionLiveries(page,size);
        }
        return false;
      }
      if(process.env.IRON_ORBIT_WRECK_CONTACT==='1'){
        await exerciseDestructionContact(page);
        return true;
      }
      if(process.env.IRON_ORBIT_MECH_FX==='1'){
        await exerciseGroundedMechWrecks(page);
        return true;
      }
      if(process.env.IRON_ORBIT_CAMPAIGN_STALLS==='1'||process.env.IRON_ORBIT_ARCADE_BALANCE==='1'){
        await exerciseSeededCampaign(page);
        return true;
      }
      if(process.env.IRON_ORBIT_ORBITAL_SYMBOLS==='1'){
        if(size.height===800||size.width===1112)await exerciseOrbitalUnitSymbols(page,size);
        assert.deepEqual(errors,[]);
        return false;
      }
      if(process.env.IRON_ORBIT_FACTIONS_ONLY==='1'){
        await page.evaluate(()=>{
          $('mode').value='campaign';startLegacyCampaignFixture();
          round=3;$('map').value='Highlands';
          const random=Math.random;Math.random=()=>.06;
          try{deploy(true,'campaign');}finally{Math.random=random;}
        });
        await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending());
        const state=await page.evaluate(()=>{
          const ids=battleFactionIds(units);
          const [attacker,target]=units.slice(1,3);
          const enemies=units.length;
          if(!saveCheckpoint()||!restore())return {saved:false};
          terrain.fill(410);terrainRevision++;
          units[0].x=80;
          units[1].x=470;units[2].x=690;
          for(const [index,unit] of units.slice(3).entries())unit.x=890+index*75;
          turn=1;cancelAI();
          const rival=units[2];
          recordHostileThreat(units[1],rival,Math.ceil(units[1].max*.52),units[1].max);
          takeAITurn(units[1],false,true);
          return {saved:true,ids,restored:battleFactionIds(units),heads:units.length===enemies,
            rivals:combatHostile(attacker,target),aimed:aiLastAim.get(units[1])?.target===rival,
            rivalHealth:rival.hp,position:rival.x};
        });
        assert.ok(state.saved&&state.heads&&state.rivals&&state.aimed);
        assert.equal(state.ids.length,2);
        assert.deepEqual(state.restored,state.ids);
        await page.waitForFunction(()=>!shots.length||units[2].hp<units[2].max,null,{timeout:20000});
        assert.ok(await page.evaluate(state=>units[2].hp<state.rivalHealth,state),'live hostile-versus-hostile impact');
        await page.screenshot({path:path.join(output,'rival-factions-'+size.width+'.png')});
        for(const [chassis,name] of ['vanguard','marauder','titan','longbow','phantom','behemoth'].entries()){
          for(const angle of [0,48,90,132,180]){
            const coverage=await page.evaluate(({chassis,angle})=>{
              cancelAI();turn=0;
              const player=units[0];
              player.t=chassis;player.x=260;
              player.energyShield={step:0,version:2};
              terrain.fill(410);terrainRevision++;
              setAimAngle(player,angle,[0,180]);resetMechWeaponPoses();
              const points=[];
              mech(player,0,true,points);
              const floor=mechBaseY(player);
              const [rx,ry]=playerShieldRadii(points,player.x,floor);
              const covered=points.every(([x,y])=>
                Math.hypot((Math.abs(x-player.x)+5)/rx,Math.max(0,floor-y+5)/ry)<=1+1e-9);
              draw();
              return {covered,count:points.length,angle:player.angle,shield:shieldAbsorption(player)};
            },{chassis,angle});
            assert.deepEqual(coverage,{covered:true,count:8,angle,shield:1},name+' at '+angle+' degrees');
            if([0,90,132].includes(angle))
              await page.screenshot({path:path.join(output,'player-shield-'+name+'-'+angle+'-'+size.width+'.png')});
          }
        }
        console.log('All six player shields enclose both rendered sprites at five aim angles at '+size.width+'x'+size.height);
        return false;
      }
      if(process.env.IRON_ORBIT_VFX_ONLY==='1'){
        await page.evaluate(()=>setMenuCombatProfile(true));
        const capture=async (label,spec)=> {
          const {full,crop}=await page.evaluate(({label,...spec})=>{
            const unit=units[1];cancelAI();paused=false;
            if(spec.jet){
              if(spec.begin){
                terrain.fill(410);terrainRevision++;
                unit.x=730;units[0].x=68;turn=1;combatRound=5;
                if(spec.jet==='stalker'){
                  delete unit.stalkerAltitude;delete unit.stalkerNextJump;stalkerMotion=null;
                  busy=false;beginStalkerTurn(unit,()=>spec.roll);
                }else{
                  delete unit.jackalAltitude;delete unit.jackalNextJump;jackalMotion=null;
                  busy=false;let rolls=[.1,spec.roll];beginJackalTurn(unit,()=>rolls.shift()??.6);
                }
              }
              const motion=spec.jet==='stalker'?stalkerMotion:jackalMotion;
              if(!motion)throw Error('No jump motion for '+label);
              const tick=spec.jet==='stalker'?tickStalkerMotion:tickJackalMotion;
              for(let index=motion.ticks??motion.age;index<Math.ceil(motion.duration*spec.progress);index++)tick();
              mechVisualTick+=9;
            }else if(spec.vehicle){
              applyMechHitPoints(unit,unit.hp);
              for(let i=0;i<groundVehicle(unit).deathTicks+2;i++)tickGroundVehicles();
              mechVisualTick+=69;
            }else if(spec.turret){
              const part=fortressStructures().find(part=>part.attack);
              missionState.health[part.id]=0;unit.x=part.x;
              mechVisualTick+=69;
            }
            draw();paused=true;
            const tile=document.createElement('canvas');tile.width=270;tile.height=220;
            const x=clamp(unit.x-135,0,W-270),y=clamp(ground(unit.x)-(spec.jet?205:110),0,H-220);
            const sx=C.width/W,sy=C.height/H;
            tile.getContext('2d').drawImage(C,x*sx,y*sy,270*sx,220*sy,0,0,270,220);
            return {full:C.toDataURL('image/png').split(',')[1],crop:tile.toDataURL('image/jpeg',.69).split(',')[1]};
          },{...spec,label});
          fs.writeFileSync(path.join(output,label+'-'+size.width+'.png'),Buffer.from(full,'base64'));
          if(size.width===1280&&process.env.CI==='true')
            for(let i=0;i<crop.length;i+=4000)console.log('VFX '+label+' '+crop.slice(i,i+4000));
        };
        for(const id of ['stalker','jackal']){
          await page.locator('#newSetup').click();
          await page.locator('[data-command-mode="'+id+'-test"]').click();
          await page.locator('#new').click();
          await page.waitForFunction(()=>inMatch&&!windWarning);
          await capture(id+'-takeoff',{jet:id,begin:true,roll:.6,progress:.38});
          await capture(id+'-relocation',{jet:id,progress:.61});
          await capture(id+'-landing',{jet:id,progress:.87});
          await capture(id+'-hover',{jet:id,begin:true,roll:.2,progress:1});
          await page.evaluate(()=>{paused=false;leaveMatch();});
        }
        for(const id of ['scouter','rampart','barrage','thunderbolt']){
          await page.locator('#newSetup').click();
          await page.locator('[data-command-mode="ground-test"]').click();
          await page.locator('[data-ground-vehicle="'+id+'"]').click();
          await page.locator('#new').click();
          await page.waitForFunction(()=>inMatch&&!windWarning&&!groundDeploymentPending());
          await capture(id+'-wreck',{vehicle:true});
          await page.evaluate(()=>{paused=false;leaveMatch();});
        }
        await page.evaluate(()=>deploy(false,'fortress'));
        await page.waitForFunction(()=>inMatch&&!windWarning);
        await capture('fortress-turret-wreck',{turret:true});
        return false;
      }

      if(process.env.IRON_ORBIT_KRISTIN_ONLY==='1'){
        await page.waitForFunction(async()=> (await navigator.serviceWorker.getRegistration())?.active?.state==='activated',null,{timeout:60000});
        const controlled=await page.context().newPage();
        controlled.on('pageerror',error=>errors.push(error.message));
        const url=new URL(page.url());
        for(let attempt=0;attempt<3;attempt++){
          url.searchParams.set('kristin',String(attempt));
          await controlled.goto(url.href,{waitUntil:'load'});
          if(await controlled.evaluate(()=>Boolean(navigator.serviceWorker.controller)))break;
        }
        assert.ok(await controlled.evaluate(()=>Boolean(navigator.serviceWorker.controller)),
          'A fresh document must be controlled before disconnecting the network');
        await controlled.bringToFront();
        await controlled.waitForFunction(()=>document.querySelector('#titleStart').classList.contains('shown'));
        await controlled.locator('#titleStart').click();
        await controlled.waitForFunction(()=>audio?.state==='running');
        await controlled.locator('#settingsSetup').click();
        const ready=controlled.getByText('All game assets available offline.',{exact:true});
        if(!await ready.isVisible())await controlled.locator('#prepareOffline').click();
        await ready.waitFor({timeout:120000});
        await controlled.keyboard.press('Escape');
        // Cut the origin connection while allowing the browser to dispatch its service-worker fetch.
        serverOffline=true;
        try{
          const played=await controlled.evaluate(async()=>{
            combatComputer.clear();
            if(playingTheme)await selectBattleSoundtrack();
            const root='./assets/audio/kristin/', version='?v='+gameBuild.version;
            const manifest=await fetch(root+'manifest.json'+version).then(r=>r.json())
              .catch(error=>{throw Error('Offline Kristin index could not be read: '+error.message);});
            const decoder=new OfflineAudioContext(1,1,manifest.sampleRate);
            const reference=new Map();
            async function expectedSpeech(phrase,destination,salvage=false){
              const parts=await Promise.all(kristinSequence(manifest,phrase,destination,salvage).map(async ({key,gap})=>{
                const [start,length,bank]=manifest.clips[key]??manifest.fragments[key];
                if(!reference.has(bank))reference.set(bank,fetch(root+manifest.banks[bank].file+version).then(r=>{
                  if(!r.ok)throw Error('Missing offline bank: '+bank);
                  return r.arrayBuffer();
                }).then(bytes=>decoder.decodeAudioData(bytes)).catch(error=>{
                  throw Error('Offline Kristin bank '+bank+': '+error.message);
                }));
                const pcm=(await reference.get(bank)).getChannelData(0);
                if(pcm.length!==manifest.banks[bank].frames)throw Error('Decoded sample count differs: '+bank);
                return {samples:pcm.subarray(start,start+length),gap:Math.round(gap*manifest.sampleRate)};
              }));
              const expected=new Float32Array(parts.reduce((sum,part,i)=>
                sum+part.samples.length+(i===parts.length-1?0:part.gap),0));
              let offset=0;
              for(const part of parts){expected.set(part.samples,offset);offset+=part.samples.length+part.gap;}
              return expected;
            }
            const cases=[
              {ids:['crimson-dominion','crimson-dominion'],report:'Two hostile units detected. Crimson Dominion.'},
              {ids:['obsidian-syndicate','crimson-dominion','crimson-dominion','obsidian-syndicate'],
                report:'Four hostile units detected. Crimson Dominion and Obsidian Syndicate.'},
              {ids:['iron-marauders'],report:'One hostile unit detected. Iron Marauders.'},
              {ids:[],report:'Weapon power reduced.',powerReduced:true},
              {ids:[],report:'Weapon power disrupted.',powerDisrupted:true},
              {ids:[],report:'Weapon power restored.',powerRecovery:true},
              {ids:[],report:'Jump jets ready.',jumpReady:true},
              {ids:[],report:'One round recovered. Twenty three armor recovered. Two systems recovered.',salvage:true},
              {ids:[],report:'Obsidian Syndicate and Crimson Dominion.',composed:true},
              {ids:[],report:'Helix Coalition.',composed:true}
            ];
            const expansionNames=expansionFactionBlueprints.map(({id,name})=>{
              const source=manifest.factions[id];
              if(!source||!manifest.clips[source.end]||!manifest.clips[source.lead])
                throw Error('Missing approved faction recordings for '+id);
              return name;
            });
            for(const [index,name] of expansionNames.entries())
              cases.push({ids:[],report:name+' and '+expansionNames[(index+1)%expansionNames.length]+'.',composed:true});
            const progressionPhrases=['tutorialIntro','tutorialAim','tutorialBattle','tutorialSupport','trainingStores','trainingCombined','trainingRelations','trainingOrbital','trainingRefit','tutorialComplete',
              'chassisAcquired','newUnitAcquired','recommissionAvailable','recommissionComplete','opportunityLost','campaignVictory','campaignLost'];
            for(const key of progressionPhrases)cases.push({ids:[],report:sectorVoiceCallouts[key],composed:true});
            cases.push({ids:[],report:'Iron Orbit.',composed:true},{ids:[],report:'Iron Orbit and Crimson Dominion.',composed:true});
            const original=audio.createBufferSource;
            let check,starts=0;
            audio.createBufferSource=function(){
              const source=original.call(this);
              const start=source.start;
              source.start=function(...args){
                const clip=source.buffer?.getChannelData(0);
                if(clip&&!source.loop)starts++;
                if(check&&clip?.length===check.expected.length&&clip.every((sample,i)=>sample===check.expected[i])){
                  if(check.startOnly){
                    const result=start.apply(this,args);
                    check.startOnly();check=null;
                    return result;
                  }
                  const current=check,analyser=audio.createAnalyser(),mute=audio.createGain();
                  mute.gain.value=0;
                  source.connect(analyser);analyser.connect(mute);mute.connect(audio.destination);
                  const samples=new Float32Array(analyser.fftSize);
                  let audible=false;
                  const timer=setInterval(()=>{
                    analyser.getFloatTimeDomainData(samples);
                    audible ||= samples.some(value=>Math.abs(value)>.0001);
                  },16);
                  source.addEventListener('ended',()=>{
                    clearInterval(timer);analyser.disconnect();mute.disconnect();
                    if(audible)current.resolve();else current.reject(Error('Silent playback: '+current.phrase));
                  },{once:true});
                }
                return start.apply(this,args);
              };
              return source;
            };
            try{
              for(const {ids,report,powerReduced,powerDisrupted,powerRecovery,jumpReady,composed,salvage} of cases){
                biome='Highlands';wind=0;mode='campaign';campaign=null;
                units=[{hp:100,ai:false},...ids.map(factionId=>({hp:100,ai:true,factionId})),
                  {hp:0,ai:true,factionId:'helix-coalition'}];
                const phrase=powerReduced||powerDisrupted||powerRecovery||jumpReady||composed||salvage?report:
                  'Computer online. Planet Veridian four. Gravity one gee. Atmosphere detected. Wind calm. '+report;
                const expected=await expectedSpeech(phrase,undefined,salvage);
                const before=starts;
                await new Promise((resolve,reject)=>{
                  const timeout=setTimeout(()=>reject(Error('No completed playback: '+phrase)),22000);
                  check={phrase,expected,resolve:()=>{clearTimeout(timeout);resolve();},
                    reject:error=>{clearTimeout(timeout);reject(error);}};
                  if(powerReduced){
                    combatComputer.failures(units[0],['Weapon power']);
                  }else if(powerDisrupted){
                    if(!applyElectronicInterference(units[0],()=>.98))throw Error('Power interference did not start');
                  }else if(powerRecovery){
                    const pilot=units[0];
                    pilot.failedSystems=['power'];
                    pilot.powerRecoveryRound=combatRound;
                    updatePlayerPowerRecovery(pilot);
                    updatePlayerPowerRecovery(pilot);
                  }else if(jumpReady){
                    const pilot=units[0];
                    terrain=Array(W).fill(420);
                    turn=0;
                    Object.assign(pilot,{t:0,x:180,max:100,vanguardJump:{height:80,airborne:false,readyRound:combatRound,announceReady:true}});
                    const wasInMatch=inMatch;
                    inMatch=true;
                    try{
                      announceVanguardJumpReady(pilot);
                      announceVanguardJumpReady(pilot);
                    }finally{inMatch=wasInMatch;}
                  }else if(salvage)combatComputer.cargo(units[0],{ammo:1,armour:23,systems:2});
                  else if(composed){
                    combatComputer.announce('composed:'+report,report,2);
                    combatComputer.announce('composed:'+report,report,2);
                  }
                  else combatComputer.deploy();
                });
                await new Promise(resolve=>setTimeout(resolve,350));
                if(starts-before!==1)throw Error('Unexpected separate announcement: '+report);
              }
              let destinations=0;
              for(const [id,{name}] of Object.entries(manifest.destinations)){
                const destination={id,name};
                const phrase='Computer online.';
                const expected=await expectedSpeech(phrase,destination);
                const startup=manifest.clips['computer online'][1];
                if(!expected.subarray(startup+1).some(sample=>Math.abs(sample)>.005))throw Error('Silent designation '+id);
                combatComputer.clear();
                const before=starts;
                await new Promise((resolve,reject)=>{
                  const timeout=setTimeout(()=>reject(Error('No designation playback: '+id)),8000);
                  check={phrase:id,expected,startOnly:()=>{clearTimeout(timeout);resolve();}};
                  combatComputer.announce('designation:'+id,phrase,2,false,false,destination);
                });
                if(starts-before!==1)throw Error('Duplicate designation: '+id);
                destinations++;
              }
              combatComputer.clear();
              return {reports:cases.map(({report})=>report),destinations,cache:combatComputer.voiceCacheUsage()};
            }finally{audio.createBufferSource=original;}
          });
          assert.equal(played.reports.length,34);
          assert.equal(played.reports.filter(text=>text==='New combat unit acquired. Available for deployment.').length,1);
          assert.equal(played.destinations,48);
          assert.ok(played.cache.bytes<=8*1024*1024);
          console.log('Offline playback completed for '+played.reports.join(' ')+
            ' All '+played.destinations+' designation sources matched decoded PCM. Retained bank bytes: '+played.cache.bytes);
        }finally{serverOffline=false;}
        await audioContext.close();
        return true;
      }
      if(process.env.IRON_ORBIT_MOBILITY_ONLY==='1'){
        await page.evaluate(()=>setMenuCombatProfile(true));
        await page.locator('#newSetup').click();
        await page.locator('[data-command-mode="stalker-test"]').click();
        await page.locator('#new').click();
        await page.waitForFunction(()=>inMatch&&!windWarning);
        await exerciseStalkerManeuvers(page,'stalker-test');
        await page.setViewportSize(size);
        assert.ok(await page.evaluate(()=>{
          const player=units[0];
          player.energyShield={step:0,version:2};
          turn=1;combatRound=4;
          if(!applyElectronicInterference(player,()=>0))return false;
          turn=0;
          if(!saveCheckpoint()||!applyCheckpoint(readCheckpoint()))return false;
          return systemOffline(units[0],'targeting');
        }));
        await page.screenshot({path:path.join(output,'targeting-disruption-'+size.width+'.png')});
        assert.ok(await page.evaluate(()=>{
          const enemy=units[1];
          enemy.x=730;enemy.stalkerAltitude=80;enemy.hp=Math.floor(enemy.max*.29);
          damageMobility(enemy,enemy.max,stalkerBase(enemy)-55);
          if(enemy.jetDamage!==2)return false;
          for(let tick=0;tick<24;tick++)tickGroundedJumpJets();
          return !enemy.stalkerAltitude&&jetMultiplier(enemy)===0;
        }));
        await page.screenshot({path:path.join(output,'jump-jets-offline-'+size.width+'.png')});
        await page.evaluate(()=>{leaveMatch();setMenuCombatProfile(false);});
        await exerciseJackal(page);
        return false;
      }
      if(process.env.IRON_ORBIT_SIEGE_ONLY==='1'){
        await page.evaluate(()=>setMenuCombatProfile(true));
        const images=[];
        for(const id of ['executor','leviathan']){
          await page.locator('#newSetup').click();
          await page.locator('[data-command-mode="'+id+'-test"]').click();
          await page.locator('#new').click();
          await page.waitForFunction(id=>inMatch&&mode===id+'-test'&&units[1]?.enemyUnitId===id&&!windWarning,id);
          const capture=async stage=>{
            await page.screenshot({path:path.join(output,id+'-'+size.width+'-'+stage+'.png')});
            if(size.width!==1280||!['intact','damaged','wreck'].includes(stage))return;
            images.push(await page.evaluate(()=>{
              const unit=units[1], tile=document.createElement('canvas');
              tile.width=200;tile.height=165;
              const x=Math.min(W-240,Math.max(0,unit.x-120)),y=Math.max(0,ground(unit.x)-176);
              const sx=C.width/W,sy=C.height/H;
              tile.getContext('2d').drawImage(C,x*sx,y*sy,240*sx,198*sy,0,0,200,165);
              return tile.toDataURL('image/jpeg',.8);
            }));
          };
          await capture('intact');
          assert.ok(await page.evaluate(()=>{
            const unit=units[1], spec=siegeMech(unit);
            const label=tacticalLabelBounds.find(box=>box.owner===unit);
            return label&&(label.y+label.height<=ground(unit.x)-spec.height||
              label.x+label.width<unit.x-spec.width/2||label.x>unit.x+spec.width/2);
          }),id+' health label clears the mech silhouette');
          await page.evaluate(()=>{units[0].power=55;fire(0);});
          await page.waitForFunction(()=>turn===0&&!busy||over,null,{timeout:30000});
          assert.ok(await page.evaluate(()=>units[1].hasFired),id+' completed a live enemy turn');
          for(const angle of [35,145]){
            const slots=id==='leviathan'?3:1;
            for(let slot=0;slot<slots;slot++){
              const positions=await page.evaluate(({angle,slot})=>{
                const unit=units[1];
                turn=1;cancelAI();unit.ammo[slot]=slot?effectiveAmmoCapacity(unit,slot):999;unit.power=50;
                unit.x=W*.52;units[0].x=W*(angle<90?.84:.16);units[0].hp=units[0].max;
                setAimAngle(unit,angle,[0,180]);
                fire(slot);
                return shots.map((shot,index)=>{
                  const ports=heavySalvo(unit,slot);
                  const p=siegeMuzzle(unit,angle,unit.facing,slot,angle,ports[index]?.port);
                  return {dx:Math.abs(p.x-shot.x),dy:Math.abs(p.y-shot.y)};
                });
              },{angle,slot});
              assert.equal(positions.length,slot===1?6:1);
              assert.ok(positions.every(p=>p.dx<1e-6&&p.dy<1e-6),id+' shot uses the registered muzzle');
              if(slot===0||slot===1)await capture('fire-'+angle+'-'+slot);
              await page.waitForFunction(()=>turn===0&&!busy&&!windWarning,null,{timeout:30000});
            }
          }
          const damage=await page.evaluate(()=>{
            const unit=units[1], previous=g;
            const frame=document.createElement('canvas');frame.width=W;frame.height=H;
            try{
              g=frame.getContext('2d',{willReadFrequently:true});
              const frames=[];
              for(const angle of [35,145])for(const ratio of [1,.66,.46,.22]){
                unit.angle=angle;unit.hp=Math.ceil(unit.max*ratio);g.clearRect(0,0,W,H);
                drawSiegeMech(unit);
                const pixels=g.getImageData(0,0,W,H).data;
                frames.push(pixels.some((value,index)=>index%4===3&&value>0));
              }
              const hp=unit.max;unit.hp=Math.ceil(hp*.65);
              damageHeavyMounts(unit,hp,unit.x,ground(unit.x)-80,true);
              return frames;
            } finally {g=previous;}
          });
          assert.ok(damage.every(Boolean),id+' draws across every damage stage and facing');
          await capture('damaged');
          await page.waitForTimeout(1300);
          assert.ok(await page.evaluate(()=>{
            const unit=units[1],spec=siegeMech(unit),rig=siegeRigs.get(unit.enemyUnitId);
            const settled=u=>JSON.stringify(u.heavyDebris.flatMap(entry=>entry.pieces.map(piece=>
              siegeFragmentPose(rig,spec,piece,1,ground))));
            const before=settled(unit);
            unit.x+=60;unit.angle=35;unit.facing=1;
            if(!saveCheckpoint()||!applyCheckpoint(readCheckpoint()))return false;
            return before===settled(units[1]);
          }),id+' retains settled debris through movement, facing change and checkpoint reload');
          assert.ok(await page.evaluate(()=>{
            const [player,enemy]=units;
            player.ammo[1]=0;
            salvageRandom=()=>.05;
            const previous=enemy.hp;
            enemy.hp=Math.ceil(enemy.max*.48);
            damageHeavyMounts(enemy,previous,enemy.x+12,ground(enemy.x)-22,true);
            if(enemy.hp!==0)return false;
            resolveBattleSalvage(player);
            return scavengerQueue.some(expedition=>expedition.route.some(stop=>stop.wreck===1));
          }),id+' grounded wreck queues Scavenger recovery');
          await page.waitForTimeout(300);
          await capture('collapse');
          await page.waitForTimeout(1050);
          await capture('wreck');
          console.log(id+' verified at '+size.width+'×'+size.height);
          await page.evaluate(()=>leaveMatch());
        }
        await page.locator('#newSetup').click();
        await page.locator('[data-command-mode="stalker-test"]').click();
        await page.locator('#new').click();
        await page.waitForFunction(()=>inMatch&&units[1]?.enemyUnitId==='stalker'&&!windWarning);
        await page.evaluate(()=>{
          const unit=units[1];
          unit.hp=Math.floor(unit.max*.24);
          unit.failedSystems=['starboard'];
          updateStalkerDamage(unit);
        });
        await page.waitForTimeout(900);
        assert.ok(await page.evaluate(()=>{
          const unit=units[1], record=unit.stalkerArmDebris;
          if(!record)return false;
          const before=JSON.stringify(stalkerArmDebrisPose(record,1));
          unit.x+=45;unit.angle=35;unit.facing=1;unit.stalkerAltitude=15;
          if(!saveCheckpoint()||!applyCheckpoint(readCheckpoint()))return false;
          const restored=units[1];
          if(before!==JSON.stringify(stalkerArmDebrisPose(restored.stalkerArmDebris,1)))return false;
          applyMechHitPoints(restored,restored.hp);
          return before===JSON.stringify(stalkerArmDebrisPose(restored.stalkerArmDebris,1));
        }),'Stalker debris survives movement, turning, jumping, checkpoint reload and destruction');
        if(size.width===1280&&process.env.CI==='true'){
          // A small evidence preview can be reviewed from the CI log when
          // the artifact ZIP is inaccessible to the local runner.
          const preview=await browser.newPage();
          const sheet=await preview.evaluate(async files=>{
            const canvas=document.createElement('canvas');
            canvas.width=600;canvas.height=330;
            const context=canvas.getContext('2d');
            for(const [index,src] of files.entries()){
              const image=new Image();image.src=src;await image.decode();
              context.drawImage(image,index%3*200,Math.floor(index/3)*165,200,165);
            }
            return canvas.toDataURL('image/jpeg',.68).split(',')[1];
          },images);
          for(let offset=0;offset<sheet.length;offset+=4000)console.log('SIEGE PREVIEW '+sheet.slice(offset,offset+4000));
          await preview.close();
        }
        return false;
      }
      if(process.env.IRON_ORBIT_QUADRUPEDS_ONLY==='1'){
        await page.evaluate(()=>setMenuCombatProfile(true));
        for(const id of ['spectre','scorpion']){
          await page.locator('#newSetup').click();
          await page.locator('[data-command-mode="'+id+'-test"]').click();
          await page.locator('#new').click();
          await page.waitForFunction(id=>inMatch&&units[1]?.enemyUnitId===id&&!windWarning,id);
          const inspect=()=>page.evaluate(()=>{
            const unit=units[1], previous=g;
            const frame=document.createElement('canvas');frame.width=W;frame.height=H;
            try{
              g=frame.getContext('2d');
              drawQuadMech(unit);
              return g.getImageData(0,0,W,H).data.some((value,index)=>index%4===3&&value>0);
            }finally{g=previous;}
          });
          const capture=stage=>page.screenshot({path:path.join(output,id+'-'+size.width+'-'+stage+'.png')});
          await page.waitForFunction(id=>quadRig&&quadImages.get(id)?.naturalWidth>0,id);
          for(const surface of ['flat','uphill','downhill','shallow','deep','ledge']){
            const poses=await page.evaluate(surface=>{
              const unit=units[1], original={x:unit.x,angle:unit.angle,terrain:terrain.slice()};
              const center=545;
              const height=x=>{
                const d=x-center;
                switch(surface){
                  case 'uphill':return 420-.28*d;
                  case 'downhill':return 420+.28*d;
                  case 'shallow':return 402+Math.max(0,24-Math.abs(d)*.30);
                  case 'deep':return 370+Math.max(0,95-Math.abs(d)*1.1);
                  case 'ledge':return Math.abs(d)<8?382:454;
                  default:return 416;
                }
              };
              unit.x=center;
              for(let x=0;x<W;x++)terrain[x]=clamp(height(x),310,470);
              terrainRevision++;
              quadSupportMotion.delete(unit);
              const checks=[];
              for(const angle of [35,145]){
                unit.angle=angle;
                drawQuadMech(unit);
                const frame=quadLiveFrames.get(unit);
                const rig=quadLegRigs[unit.enemyUnitId];
                const gaps=frame.legs.map(parts=>{
                  const joint=(part,u,v)=>{
                    const [,x,y,w,h,rotation,px,py,flip]=part;
                    const dx=(u-px)*w*flip,dy=(v-py)*h;
                    return [x+dx*Math.cos(rotation)-dy*Math.sin(rotation),y+dx*Math.sin(rotation)+dy*Math.cos(rotation)];
                  };
                  const [upper,lower,foot]=parts;
                  const knee=joint(upper,rig.upper[4],rig.upper[5]);
                  const ankle=joint(lower,rig.lower[4],rig.lower[5]);
                  return Math.max(Math.hypot(knee[0]-lower[1],knee[1]-lower[2]),
                    foot?Math.hypot(ankle[0]-foot[1],ankle[1]-foot[2]):0);
                });
                checks.push(gaps.length===4&&gaps.every(gap=>gap<.00001)&&quadCollisionBody(unit).y===mechBaseY(unit));
              }
              draw();
              window.restoreQuadTerrain=()=>{
                terrain.splice(0,terrain.length,...original.terrain);
                unit.x=original.x;unit.angle=original.angle;
                quadSupportMotion.delete(unit);
                terrainRevision++;
              };
              return checks;
            },surface);
            assert.deepEqual(poses,[true,true],id+' connected on '+surface+' in both directions');
            await capture('terrain-'+surface);
            await page.evaluate(()=>window.restoreQuadTerrain());
          }
          if(size.width===1280&&process.env.CI==='true'){
            const preview=await page.evaluate(()=>{
              const unit=units[1],oldContext=g,oldAngle=unit.angle;
              const sheet=document.createElement('canvas');sheet.width=600;sheet.height=170;
              const tile=document.createElement('canvas');tile.width=W;tile.height=H;
              const canvas=sheet.getContext('2d');
              canvas.fillStyle='#182431';canvas.fillRect(0,0,600,170);
              const base=mechBaseY(unit);
              try{
                g=tile.getContext('2d');g.imageSmoothingEnabled=true;
                for(const [index,angle] of [35,145].entries()){
                  unit.angle=angle;
                  g.clearRect(0,0,W,H);drawQuadMech(unit);
                  canvas.drawImage(tile,unit.x-72,base-100,144,110,index*300,0,260,165);
                }
              }finally{unit.angle=oldAngle;g=oldContext;}
              return sheet.toDataURL('image/jpeg',.65).split(',')[1];
            });
            for(let offset=0;offset<preview.length;offset+=3000)console.log('QUAD_POSE '+id+' '+preview.slice(offset,offset+3000));
          }

          const coverage=await page.evaluate(()=>{
            const unit=units[1], previous=g;
            const frame=document.createElement('canvas');frame.width=W;frame.height=H;
            const damageFrames=[];
            try{
              g=frame.getContext('2d',{willReadFrequently:true});
              for(const angle of [35,145]){
                unit.angle=angle;
                for(const ratio of [1,.68,.40,.18]){
                  unit.hp=Math.ceil(unit.max*ratio);
                  g.clearRect(0,0,W,H);
                  drawQuadMech(unit);
                  const rgba=g.getImageData(0,0,W,H).data;
                  let count=0, hash=0;
                  for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]){
                    count++;
                    hash=(Math.imul(hash,31)+rgba[i]+3*rgba[i+1]+7*rgba[i+2])>>>0;
                  }
                  damageFrames.push({count,hash});
                }
              }
              quadDamageCache.clear();
              const read=CanvasRenderingContext2D.prototype.getImageData;
              try{
                CanvasRenderingContext2D.prototype.getImageData=()=>{throw Error('test readback failure');};
                g.clearRect(0,0,W,H);
                drawQuadMech(unit);
              }finally{CanvasRenderingContext2D.prototype.getImageData=read;quadDamageCache.clear();}
              const fallback=g.getImageData(0,0,W,H).data.some((value,index)=>index%4===3&&value>0);
              const hit=traceProjectile({x:unit.x,y:ground(unit.x),age:30},unit.x,ground(unit.x)-150,
                units[0],collisionBodies(),-Infinity);
              return {damageFrames,fallback,projectile:hit?.unit===unit,
                orbital:orbitalUnitContacts(unit.x,units[0]).some(contact=>contact.unit===unit)};
            }finally{g=previous;unit.hp=unit.max;unit.angle=145;}
          });
          assert.ok(coverage.damageFrames.every(({count})=>count>0),id+' draws all damage stages on both sides');
          for(const index of [0,4])assert.equal(new Set(coverage.damageFrames.slice(index,index+4).map(frame=>frame.hash)).size,4);
          assert.ok(coverage.fallback&&coverage.projectile&&coverage.orbital,id+' handles readback failure and collision');
          assert.ok(await inspect(),id+' draws intact');
          await capture('intact');
          await page.evaluate(()=>{units[0].power=55;fire(0);});
          await page.waitForFunction(()=>turn===0&&!busy||over,null,{timeout:25000});
          assert.ok(await page.evaluate(()=>units[1].hasFired),id+' returns control after its attack');
          for(const angle of [35,145]){
            await page.evaluate(angle=>{
              const unit=units[1];unit.angle=angle;unit.facing=angle<90?1:-1;
              unit.hp=Math.ceil(unit.max*.36);damageQuadComponent(unit,unit.max,unit.x+12,ground(unit.x)-20,true);
            },angle);
            assert.ok(await inspect(),id+' draws damaged at '+angle);
            await capture('damage-'+angle);
          }
          const restored=await page.evaluate(()=>{
            if(!saveCheckpoint())return {error:'Save command was blocked'};
            const checkpoint=readCheckpoint();
            if(!checkpoint.state)return {error:checkpoint.error};
            const factionId=checkpoint.state.units[1].factionId;
            return {ok:applyCheckpoint(checkpoint),factionId};
          });
          assert.deepEqual(restored,{ok:true,factionId:'crimson-dominion'},id+' keeps its faction across checkpoint reload');

          assert.ok(await inspect(),id+' draws after restore');
          const debris=await page.evaluate(()=>JSON.stringify(units[1].quadDebris));
          const sparksRendered=await page.evaluate(id=>{
            const originalParticles=particles, originalContext=g;
            const start=particles.length;
            applyMechHitPoints(units[1],units[1].hp);
            if(id!=='spectre')return true;
            const sparkLayer=document.createElement('canvas');
            sparkLayer.width=W;sparkLayer.height=H;
            try{
              particles=particles.slice(start);
              g=sparkLayer.getContext('2d',{willReadFrequently:true});
              drawImpactSparks();
              return particles.length===16&&particles.every(spark=>Number.isFinite(spark.size)&&spark.size>0)&&
                g.getImageData(0,0,W,H).data.some((value,index)=>index%4===3&&value>0);
            }finally{particles=originalParticles;g=originalContext;}
          },id);
          assert.ok(sparksRendered,'Spectre destruction sparks paint visible pixels');
          if(id==='spectre'){
            assert.ok(await page.evaluate(expected=>{
              const unit=units[1],collapse=spectreCollapses.get(unit);
              const missing=unit.quadDebris.reduce((count,part)=>count+(part.index===4?1:2),0);
              return missing>0&&JSON.stringify(unit.quadDebris)===expected&&
                collapse?.parts.length===12-missing&&effects.length>0;
            },debris), 'Spectre collapse retains its detached leg and starts separate effects');
            await capture('collapse');
          }
          await page.waitForTimeout(1100);
          assert.ok(await inspect(),id+' draws grounded wreck');
          await capture('wreck');
          await page.evaluate(()=>leaveMatch());
        }
        await page.evaluate(()=>deploy(false,'fortress'));
        await page.waitForFunction(()=>inMatch&&!windWarning&&!busy&&turn===0);
        const fortress=await page.evaluate(()=>{
          const [pilot]=units;
          const before=units.length===2&&isFortressBattle()&&fortressStructures().length>0;
          pilot.energyShield={step:2};
          const legacy=saveCheckpoint()&&applyCheckpoint(readCheckpoint())&&
            shieldAbsorption(units[0])===.50&&units[0].energyShield.version===2;
          units[0].energyShield={step:0,version:2};
          const absorbed=[];
          for(let hit=0;hit<6;hit++){
            absorbed.push(shieldAbsorption(units[0]));
            const victim=units[0],attacker=units[1];
            shieldAdjustedDamage(victim,10,victim.x,ground(victim.x)-30,attacker);
            shieldAdjustedDamage(victim,10,victim.x,ground(victim.x)-25,attacker);
            settleEquipmentAttack();
          }
          units[0].power=52;
          return {before,legacy,absorbed,offline:!units[0].energyShield};
        });
        assert.deepEqual(fortress,{before:true,legacy:true,absorbed:[1,5/6,4/6,3/6,2/6,1/6],offline:true});
        await page.waitForFunction(()=>!fireBlockReason(units[0],0));
        assert.ok(await page.evaluate(()=>{
          fire(0);
          return shots.length>0;
        }),'The restored fortress accepts a real player shot after assets finish loading');
        await page.waitForFunction(()=>turn===0&&!busy&&!windWarning,null,{timeout:30000});
        await page.screenshot({path:path.join(output,'fortress-no-escorts-'+size.width+'.png')});
        return false;
      }
      if(process.env.IRON_ORBIT_PROGRESSION_ONLY==='1'){
        if(size.width===1280&&size.height===800)for(const operation of ['campaign','arcade']){
          for(const seed of [72,209]){
            await page.evaluate(({operation,seed})=>{
              if(inMatch)leaveMatch();
              let n=seed;
              Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/2**32);
              $('mode').value=operation;
              if(operation==='campaign')startLegacyCampaignFixture();else startArcade();
            },{operation,seed});
            for(let level=1;level<=3;level++){
              console.log('Progression',operation,seed,level);
              await page.waitForFunction(level=>round===level&&!windWarning&&!groundDeploymentPending(),level);
              await page.evaluate(()=>{units[0].power=55;fire(0);});
              await page.waitForFunction(()=>turn===0&&!busy&&!windWarning||over,null,{timeout:25000}).catch(async error=>{
                console.error(await page.evaluate(()=>({mode,round,turn,busy,shots:shots.length,enemyAim:!!enemyAim,aircraftAction:!!aircraftAction,windWarning,notice,hp:units.map(u=>u.hp)}))
                  .catch(diagnosticError=>({diagnosticsUnavailable:diagnosticError.message})));
                throw error;
              });
              if(level===3)break;
              await page.evaluate(()=>{for(const u of units.slice(1))u.hp=0;finish();});
              await page.locator('#resultAction').click();
            }
          }
        }
        await page.evaluate(()=>{leaveMatch();setMenuCombatProfile(true);});
        for(const id of ['juggernaut','hellfire']){
          await page.locator('#newSetup').click();
          await page.locator('[data-command-mode="'+id+'-test"]').click();
          await page.locator('#new').click();
          await page.waitForFunction(id=>inMatch&&units[1]?.enemyUnitId===id&&!windWarning,id);
          await page.screenshot({path:path.join(output,id+'.png')});
          await page.evaluate(()=>{units[0].power=55;fire(0);});
          await page.waitForFunction(()=>turn===0&&!busy||over,null,{timeout:25000});
          const state=await page.evaluate(()=>({fired:units[1].hasFired,saved:saveCheckpoint()}));
          assert.ok(state.fired&&state.saved, id+' attacks and saves in DEV');
          await page.evaluate(()=>leaveMatch());
        }
        return false;
      }
      if(process.env.IRON_ORBIT_ENFORCER_ONLY==='1'){
        await page.locator('#newSetup').click();
        await chooseNewCampaign(page);
        await deployFromGalacticOperations(page);
        await page.waitForFunction(()=>inMatch&&!groundDeploymentPending()&&!windWarning);
        const original=await page.evaluate(()=>{
          const random=Math.random;
          Math.random=()=>.89;
          try{startLegacyCampaignFixture();}finally{Math.random=random;}
          return units.findIndex(isEnforcer);
        });
        assert.ok(original>0,'Enforcer deploys through normal Campaign setup');
        await page.waitForFunction(()=>!groundDeploymentPending()&&!windWarning);
        await page.evaluate(id=>{units[id].x=580;sync();draw();},original);
        await page.screenshot({path:path.join(output,'enforcer-mounted-shield.png')});
        const result=await page.evaluate(id=>{
          const unit=units[id], side=aimFacing(unit,unit.angle);
          const blocked=shieldAdjustedDamage(unit,24,unit.x+side*32,ground(unit.x)-54,units[0]);
          const overflow=shieldAdjustedDamage(unit,24,unit.x+side*32,ground(unit.x)-54,units[0]);
          applyMechHitPoints(unit,Math.round(unit.max*.6));
          draw();
          return {blocked,overflow,saved:saveCheckpoint(),shield:enforcerShield(unit)};
        },original);
        assert.deepEqual(result,{blocked:0,overflow:3,saved:true,shield:0});
        await page.screenshot({path:path.join(output,'enforcer-exposed-arm.png')});
        const restored=await page.evaluate(id=>{
          const ok=applyCheckpoint(readCheckpoint())&&isEnforcer(units[id])&&enforcerShield(units[id])===0;
          applyMechHitPoints(units[id],units[id].hp);draw();return ok;
        },original);
        assert.ok(restored,'detached shield persists across checkpoints');
        await page.screenshot({path:path.join(output,'enforcer-wreck.png')});
        return true;
      }
      if(process.env.IRON_ORBIT_RESERVES_ONLY==='1'){
        await exerciseReserves(page,size,'arcade');
        await page.evaluate(()=>{leaveMatch();});
        await exerciseReserves(page,size,'campaign');
        console.log('Arcade and Campaign reserves passed '+size.width+'×'+size.height);
        await reserveContext.close();
        return false;
      }
      if(process.env.IRON_ORBIT_COMBINED_ARMS_ONLY==='1'){
        await exerciseJackal(page);
        await exerciseStalker(page);
        await exerciseGroundVehicles(page);
        await exerciseCombatAircraft(page);
        await exerciseStandardArcade(page);
        await exerciseCombinedCampaign(page);
        await exerciseMaximumFormation(page);
        console.log('Combined arms: all eight DEV picks, Standard Arcade and Campaign rosters, aircraft rendering, checkpoints and recovery passed. Maximum normal formations and visible aircraft stops passed at Steam Deck and iPad viewport sizes.');
        return true;
      }
      // Cache storage and audio decoding are viewport-independent. Run the offline case once.
      if(size.width===1280&&size.height===800)await exerciseOfflineVoice(page,size);
      if (size.width===1280 && size.height===800) {
        const operation=page.locator('[data-command-mode="fortress-test"]');
        await page.locator('#newSetup').click();
        assert.equal(await operation.isVisible(),false);
        await page.evaluate(()=>{sessionProfile='development';showCommandScreen('commandMode');});
        await operation.click();
        await page.evaluate(()=>{
          let seed=7441;
          Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
        });
        await page.locator('#new').click();
        await page.waitForFunction(()=>mode==='fortress-test' && inMatch);
        assert.equal(await page.evaluate(()=>isFortressBattle() && !!missionState && !saveCheckpoint()),true);
        await exerciseFortressCombat(page,'shield');
        await page.evaluate(()=>{
          // Repro fixture: find a generated layout with power in the reported slot.
          for(let i=0;i<64;i++){
            deploy(false,'fortress-test');
            if(fortressStructures()[1].id==='power')return;
          }
          throw Error('Could not generate second-slot power fixture');
        });
        await exerciseFortressCombat(page,'power');
        await page.evaluate(()=>deploy(false,'fortress-test'));
      } else {
        await page.evaluate(()=>deploy(false,'fortress'));
      }
      await page.evaluate(()=>{
        windWarning=0;$('windWarning').hidden=true;
        units[0].hp=Math.floor(units[0].max*.5);
        window.fixtureX=()=>clamp(units[0].x+(units[0].x<W/2?68:-68),52,W-52);
        resetSupply();sync();
      });
      await page.waitForFunction(()=>!!document.querySelector('#resupplyAction')&&
        document.querySelector('#match')&&!document.querySelector('#match').hidden);
      await page.waitForTimeout(250);
      if(size.width===1280&&size.height===800){
        assert.ok(await page.evaluate(()=>missionState.layoutOrder?.length===7 && fortressStructures()[0].attack && missionState.shield.ry>0));
        await page.screenshot({path:path.join(output,'randomized-fortress-dome.png')});
      }
      if((size.width===1280&&size.height===800)||size.width>=1112)await exerciseEquipment(page,size);
      const fixture=await page.evaluate(()=>{
        const unit=units[0], x=clamp(unit.x+(unit.x<W/2?68:-68),52,W-52), floor=ground(x);
        return {x,floor, W};
      });
      if(size.width===1280||size.width===1112){
        await page.evaluate(()=>{resetSupply();sync();});
        const before=await page.evaluate(()=>({turn,hp:units[0].hp,ammo:JSON.stringify(units[0].ammo),shots:shots.length}));
        if(size.height===800){
          await page.evaluate(()=>{
            navigator.getGamepads=()=>[{id:'Chromium test gamepad',index:0,mapping:'standard',connected:true,
              axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}];
          });
          await page.locator('.resupply-gamepad').waitFor({state:'visible'});
          assert.ok(await page.locator('.resupply-gamepad').isVisible());
          await page.evaluate(()=>adjustAim('power',62));
          await page.screenshot({path:path.join(output,'controller-x-resupply-and-cyan-aim.png')});
          await page.evaluate(()=>controllerButton(2,$('combatConsole'),'combat'));
          await page.evaluate(()=>{delete navigator.getGamepads;setControllerOrdnanceMode(false);});
        }
        else if(size.width===1112)await page.locator('#resupplyAction').tap();
        else await page.locator('#resupplyAction').click();
        await page.waitForFunction(()=>emergencyResupply.state==='en-route');
        const requested=await page.evaluate(()=>({turn,hp:units[0].hp,ammo:JSON.stringify(units[0].ammo),shots:shots.length,state:emergencyResupply.state,rounds:emergencyResupply.travelRounds}));
        assert.ok(requested.rounds===1||requested.rounds===2,'authorization stores one/two round travel duration');
        assert.deepEqual({turn:requested.turn,hp:requested.hp,ammo:requested.ammo,shots:requested.shots},before,
          'touch/mouse authorization does not consume a firing turn or fire a weapon');
        assert.deepEqual(await page.evaluate(()=>({
          disabled:$('resupplyAction').disabled, focused:document.activeElement===C
        })),{disabled:true,focused:true},'committed logistics is status-only and focus returns to combat');
        await page.evaluate(()=>{resetSupply();sync();});
      }
      const stages=[
        ['available',()=>page.evaluate(()=>{mode='fortress';resetSupply();updateEmergencyResupplyControl();})],
        ['en-route',()=>page.evaluate(()=>{emergencyResupply={...makeEmergencyResupply(),state:'en-route',authorized:true,travelRounds:2,remainingRounds:2};updateEmergencyResupplyControl();})],
        ['transport-inbound',()=>page.evaluate(({x,floor,W})=>{emergencyResupply={...makeEmergencyResupply(),state:'transport-inbound',authorized:true,travelRounds:1,transportTicks:57,transportStartX:W+110,transportX:W*.7,transportTargetX:x+108,transportDir:1,podX:x,podY:floor*.35};updateEmergencyResupplyControl();},fixture)],
        ['refit-in-progress',()=>page.evaluate(({x,floor})=>{emergencyResupply={...makeEmergencyResupply(),state:'refit-in-progress',authorized:true,travelRounds:1,remainingRounds:1,transportTicks:90,serviceTicks:48,podX:x,podY:floor-22};updateEmergencyResupplyControl();},fixture)],
        ['refit-complete',()=>page.evaluate(({x,floor})=>{emergencyResupply={...makeEmergencyResupply(),state:'refit-complete',authorized:true,consumed:true,travelRounds:2,transportTicks:110,serviceTicks:48,podX:x,podY:floor-22,recovered:{armour:24,ammunition:[{weapon:'Inferno Shell',rounds:1}],systems:['Targeting computer']}};updateEmergencyResupplyControl();},fixture)],
      ];
      for(const [name,setStage] of stages){
        await setStage();
        const state=await page.evaluate(()=>{
          const button=$('resupplyAction'),r=button.getBoundingClientRect(),c=$('combatConsole').getBoundingClientRect();
          return {text:$('resupplyState').textContent,detail:$('resupplyDetail').textContent,
            button:{left:r.left,top:r.top,right:r.right,bottom:r.bottom},console:{left:c.left,top:c.top,right:c.right,bottom:c.bottom},
            flash:getComputedStyle(button).animationName,
            textFits:['resupplyState','resupplyDetail'].every(id=>$(id).scrollWidth<=$(id).clientWidth),
            scale:31*refitCraftScale(units[0]),
            mechHeight:mechSpriteHeight*mechScale(units[0]),
            fireLeft:$('fire').getBoundingClientRect().left,
            sameSize:r.width===$('fire').getBoundingClientRect().width&&r.height===$('fire').getBoundingClientRect().height,
            battleHidden:$('match').hidden};
        });
        assert.ok(state.button.left>=0&&state.button.right<=size.width&&state.button.top>=0&&state.button.bottom<=size.height,
          name+' control fully inside '+size.width+'x'+size.height+' '+JSON.stringify(state));
        assert.ok(state.button.left>=state.console.left&&state.button.right<=state.console.right&&
          state.button.top>=state.console.top&&state.button.bottom<=state.console.bottom,'control remains inside existing console');
        assert.ok(state.sameSize&&Math.abs(state.fireLeft-state.button.right-6)<.1,'matched controls sit side by side');
        assert.ok(state.textFits,'status and countdown fit without horizontal clipping');
        assert.equal(state.flash,name==='available'?'combat-ready-flash':'none');
        assert.ok(state.scale/state.mechHeight>=.4&&state.scale/state.mechHeight<=.5);
        if(name==='en-route')assert.deepEqual([state.text,state.detail],['EN ROUTE','2 ROUNDS']);
        if(name==='available'){
          await page.emulateMedia({reducedMotion:'reduce'});
          assert.equal(await page.locator('#resupplyAction').evaluate(el=>getComputedStyle(el).animationName),'none');
          await page.emulateMedia({reducedMotion:'no-preference'});
        }
        assert.ok(!state.battleHidden,'combat remains visible');
        await page.screenshot({path:path.join(output,`${name}-${size.width}x${size.height}.png`)});
      }
      if(size.width===1280&&size.height===800){
        await page.evaluate(()=>{biome=Object.keys(environmentDefinitions).find(name=>environmentDefinitions[name].atmosphere==='vacuum');wind=0;hud();emergencyResupply={...makeEmergencyResupply(),state:'transport-inbound',authorized:true,travelRounds:1,transportTicks:57,transportStartX:W+110,transportX:W*.7,transportTargetX:fixtureX()+108,transportDir:1,podX:fixtureX(),podY:ground(fixtureX())*.35};updateEmergencyResupplyControl();});
        assert.equal(await page.evaluate(()=>wind),0,'airless resupply deployment preserves vacuum wind');
        await page.screenshot({path:path.join(output,'transport-inbound-vacuum-1280x800.png')});
      }
      if(size.width===1280&&size.height===800){
        for(const [name,setStage] of stages.slice(3)){
          await setStage();
          await page.screenshot({path:path.join(output,name+'-vacuum-1280x800.png')});
        }
      }
      if(size.width===1280&&size.height===800)await exerciseScavenger(page);
      if(size.width===1280||size.width===1112)await exerciseAmmoUpgrade(page,size);
      if(size.width===1280&&size.height===800){
        await exerciseRandomizedDeployment(page);
        await exerciseGroundVehicles(page);
        await exerciseCombatAircraft(page);
        console.log('All eight DEV picks, ground turret recovery, bounded sorties and Viper rotor contrast passed.');
        await exerciseHighHitHazards(page);
        await exerciseBallisticCalibration(page);
      }
      }catch(error){
        failure=error;
        throw error;
      }finally{
        try{await (browserContext??page).close();}
        catch(error){if(!failure)throw error;}
        if(!failure)assert.deepEqual(errors,[],'Viewport reported page or resource errors');
      }
      });
      if(engine===webkit&&process.env.IRON_ORBIT_LIVERY_ONLY==='1'&&size.width===1280&&size.height===800){
        await exerciseFactionLiveries(null,size,(name,action)=>scenario('faction-livery-'+name,async (browser,snapshot)=>{
          const page=await browser.newPage({viewport:size,deviceScaleFactor:1,hasTouch:true});
          const errors=[];
          page.on('pageerror',error=>errors.push(error.message));
          try{
            await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
            await page.locator('#titleStart').click();
            await page.waitForFunction(()=>$('titleScreen').hidden);
            await action(page,snapshot);
            assert.deepEqual(errors,[]);
          }finally{await page.close();}
        }));
      }
      if(stop)break;
    }
    if(process.env.IRON_ORBIT_LIVERY_ONLY==='1')console.log('Faction contact sheets and renderer benchmark passed at 1280×800.');
    else if(process.env.IRON_ORBIT_SIEGE_ONLY!=='1' && process.env.IRON_ORBIT_ENFORCER_ONLY!=='1' && process.env.IRON_ORBIT_COMBINED_ARMS_ONLY!=='1' && process.env.IRON_ORBIT_RESERVES_ONLY!=='1')console.log('ER-81 stages and console validated at five viewports; captured console and craft stages, title impacts and an adaptive fortress dome.');
  } finally {try{await sharedBrowser?.close();}finally{server.close();}}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
