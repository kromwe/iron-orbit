'use strict';

const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {mkdir, mkdtemp, rm, writeFile} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {once} = require('node:events');
const {setTimeout: delay} = require('node:timers/promises');

const executable = path.resolve(process.argv[2] || '');
async function until(probe, label, diagnose, attempts = 150) {
  for (let n = 0; n < attempts; n++) {
    const result = await probe();
    if (result) return result;
    await delay(100);
  }
  const detail = diagnose ? '\n' + JSON.stringify(await diagnose(),null,2) : '';
  throw Error('Timed out: ' + label + detail);
}

async function launch(home, label, check) {
  const stage = message => console.log('[' + label + '] ' + message);
  stage('Launching Electron');
  const process = spawn(executable, ['--remote-debugging-port=0',
    '--remote-debugging-address=127.0.0.1', '--host-resolver-rules=MAP * ~NOTFOUND'], {
    env: {...global.process.env, XDG_CONFIG_HOME: home}, stdio: ['ignore', 'ignore', 'pipe']
  });
  let stderr = '';
  const closed = once(process, 'close');
  process.stderr.on('data', data => { stderr += data; });
  let ws;
  try {
    const port = await until(() => {
      if (process.exitCode !== null) throw Error(stderr);
      return stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1];
    }, 'Chromium debugging port');
    const target = await until(async() => {
      const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      return pages.find(page => page.type === 'page' && page.url.startsWith('orbit://game/'));
    }, 'game page');
    stage('Attaching DevTools');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await Promise.race([
      once(ws, 'open'),
      closed.then(([code, signal]) => { throw Error('Electron exited before CDP attached: ' + (signal || code)); })
    ]);
    let id = 0;
    const rendererErrors = [];
    const pending = new Map();
    const disconnected = Error('DevTools WebSocket closed');
    ws.addEventListener('message', ({data}) => {
      const message = JSON.parse(data);
      pending.get(message.id)?.(message);
      if (message.method === 'Runtime.exceptionThrown') {
        const detail = message.params.exceptionDetails;
        rendererErrors.push(detail.exception?.description || detail.text);
      }
      if (message.method === 'Network.responseReceived' && message.params.response.status >= 400 &&
          message.params.response.url.startsWith('orbit://game/')) {
        const {status,url} = message.params.response;
        rendererErrors.push(status + ' ' + url);
      }
    });
    ws.addEventListener('close', () => {
      for (const complete of pending.values()) complete(null);
    });
    function call(method, params = {}, action = method) {
      return new Promise((resolve, reject) => {
        if (ws.readyState !== WebSocket.OPEN) {
          reject(disconnected);
          return;
        }
        const next = ++id;
        function complete(response, error) {
          clearTimeout(timer);
          pending.delete(next);
          if (error) reject(error);
          else if (!response) reject(disconnected);
          else if (response.error) reject(Error(action + ': ' + response.error.message));
          else resolve(response.result);
        }
        const timer = setTimeout(() => complete(null, Error('CDP timeout: ' + action)), 5000);
        pending.set(next, complete);
        try {
          ws.send(JSON.stringify({id: next, method, params}));
        } catch (error) {
          complete(null,error);
        }
      });
    }
    async function evaluate(expression) {
      const response = await call('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
      if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || 'Evaluation failed');
      return response.result.value;
    }
    async function click(selector, {quit = false} = {}) {
      stage('Click ' + selector);
      const query = JSON.stringify(selector);
      const [x, y] = await until(() => evaluate(`(() => {
        const element=document.querySelector(${query});
        if (!document.hasFocus() || !element || element.matches(':disabled') || !element.getClientRects().length) return false;
        const r=element.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        return element.contains(document.elementFromPoint(x,y)) && [x,y];
      })()`), 'focused, clickable ' + selector);
      const mouse = type => call('Input.dispatchMouseEvent',
        {type, x, y, button:'left', clickCount:1}, type + ' ' + selector);
      await mouse('mousePressed');
      const release = mouse('mouseReleased');
      if (!quit) {
        try { await release; }
        catch (error) { throw Error('Mouse release for ' + selector + ': ' + error.message, {cause:error}); }
        stage('Completed ' + selector);
        return;
      }
      // Exit can destroy the DevTools target during the mouseup handler.
      // Accept that disconnect only if the actual application exits successfully.
      try {
        const outcome = await Promise.race([release.then(() => 'acknowledged'), closed.then(() => 'process exited')]);
        stage('Exit mouse release: ' + outcome);
      } catch (error) {
        if (error !== disconnected) throw error;
        stage('Exit mouse release: DevTools closed before acknowledgement');
      }
      const [code, signal] = await Promise.race([closed, delay(4000, [null, 'timeout'])]);
      assert.equal(signal, null, 'Quit must exit without a signal or timeout');
      assert.equal(code, 0, 'Quit button exits successfully');
      stage('Electron exited with code 0');
    }
    async function screenshot(clip) {
      const {data} = await call('Page.captureScreenshot',{format:'png',...(clip?{clip:{...clip,scale:1}}:{})});
      return data;
    }
    await call('Runtime.enable');
    await call('Network.enable');
    stage('Checking renderer readiness and focus');
    await call('Page.bringToFront');
    await until(() => evaluate("document.readyState==='complete' && document.hasFocus()"), 'focused renderer');
    await until(() => evaluate("typeof battleArtReady !== 'undefined' && battleArtReady"), 'local art loaded');
    assert.equal(await evaluate("location.origin === 'orbit://game' && typeof require === 'undefined' && typeof process === 'undefined'"), true);
    assert.equal(await evaluate("navigator.serviceWorker?.controller == null"), true);
    assert.equal(await evaluate("fetch('https://example.com/').then(()=>false,()=>true)"), true);
    stage('Renderer ready; isolation and offline checks passed');
    await check(evaluate,click,stage,screenshot,rendererErrors);
    assert.deepEqual(rendererErrors,[],'No packaged renderer errors or failed local assets');
  } catch (error) {
    console.error('[' + label + '] Electron stderr tail: ' + stderr.slice(-4000));
    throw error;
  } finally {
    ws?.close();
    if (process.exitCode === null && process.signalCode === null) { process.kill(); await closed; }
  }
}

const screenshotDirectory = global.process.env.IRON_ORBIT_SMOKE_SCREENSHOTS;

function strategicArtworkState(view) {
  const screen = $('strategy');
  const selector = view === 'missions' ? '.strategy-stage > .strategy-surface' : '#strategyScene';
  const image = screen.querySelector(selector);
  const system = strategySectorGeography(campaign.sector).systems.find(item => item.id === strategySystem);
  const planet = campaign.sector.planets.find(item => item.id === strategyPlanet);
  const mission = campaign.sector.missions.find(item => item.id === strategyMission);
  const source = {
    galaxy: () => strategyAsset('galaxy'),
    sector: () => strategyAsset(strategySectorGeography(campaign.sector).chart?.background ?? 'region-meridian'),
    system: () => strategyAsset(system?.background ?? 'region-violet'),
    missions: () => {
      if (!planet) return '';
      const missions = campaign.sector.missions.filter(item => item.planetId === planet.id);
      const orbital = strategyPlanetGeography(campaign.sector,planet,missions,planetVisual(campaign.sector,planet)).view;
      return orbital ? strategyAsset(orbital.assetId) : '';
    },
    briefing: () => planet && mission ? strategyBattleArtwork(planet.biome,mission.artwork,mission.fortress) : ''
  }[view]();
  const expected = source ? new URL(source,location.href).href : '';
  const actual = image?.currentSrc || image?.getAttribute('src') || '';
  const picture = image?.getBoundingClientRect();
  const visibility = image?.checkVisibility({opacityProperty:true,visibilityProperty:true}) ?? false;
  const transition = screen.querySelector('.strategy-stage').getAnimations().length;
  return {
    view, actualView:screen.dataset.view, title:$('strategyTitle').textContent,
    sector:campaign.sector.id, selector, expected, actual, complete:image?.complete ?? false,
    naturalWidth:image?.naturalWidth ?? 0, naturalHeight:image?.naturalHeight ?? 0,
    box:picture?.toJSON(), viewport:[innerWidth,innerHeight], visible:!screen.hidden && visibility, transition,
    ready:screen.dataset.view === view && !screen.hidden && visibility && !transition &&
      image?.complete && image.naturalWidth > 0 && image.naturalHeight > 0 &&
      picture?.left <= 1 && picture?.top <= 1 && picture?.right >= innerWidth-1 && picture?.bottom >= innerHeight-1 &&
      actual === expected && actual.startsWith('orbit://game/assets/') &&
      (view !== 'missions' || !$('strategyScene').hasAttribute('src'))
  };
}

function strategicLayoutIssues() {
  const strategy = $('strategy');
  const issues = [];
  const root = document.scrollingElement;
  if (scrollX || scrollY || root.scrollWidth > innerWidth+1 || root.scrollHeight > innerHeight+1)
    issues.push('The document scrolls');
  const view = strategy.dataset.view;
  const visible = element => element.checkVisibility({visibilityProperty:true}) && element.getClientRects().length;
  const inside = ({left,right,top,bottom}) => left >= -1 && top >= -1 && right <= innerWidth+1 && bottom <= innerHeight+1;
  const panels = [...strategy.querySelectorAll('.strategy-header,#strategyIntel,.strategy-footer,#briefingChassis')].filter(visible);
  for (const panel of panels) {
    if (!inside(panel.getBoundingClientRect()) || panel.scrollWidth > panel.clientWidth+2 || panel.scrollHeight > panel.clientHeight+2)
      issues.push('Clipped panel: ' + (panel.id || panel.className));
  }
  const labels = [...strategy.querySelectorAll('.strategy-caption-placed')].filter(visible);
  for (const label of labels) {
    if (!inside(label.getBoundingClientRect()) || label.scrollWidth > label.clientWidth+1 ||
        label.scrollHeight > label.clientHeight+1) issues.push('Clipped label: ' + label.textContent);
  }
  for (const control of strategy.querySelectorAll('#strategyCards button,#briefingChassis button,#strategyAction')) {
    if (!visible(control)) continue;
    const bounds = control.getBoundingClientRect();
    const hit = document.elementFromPoint(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
    if (!inside(bounds) || (!control.disabled && !control.contains(hit)))
      issues.push('Clipped or covered control: ' + (control.dataset.destination || control.getAttribute('aria-label') || control.textContent));
  }
  const intel = $('strategyIntel');
  if (!intel.querySelector('h2')?.textContent.trim() || parseFloat(getComputedStyle(intel.querySelector('h2')).fontSize) < 19)
    issues.push('Missing or undersized intelligence heading');
  for (const line of intel.querySelectorAll('dd,.strategy-threat strong,.strategy-copy')) {
    if (parseFloat(getComputedStyle(line).fontSize) < 14) issues.push('Undersized intelligence: ' + line.textContent);
  }
  return {view, issues};
}

async function verifyStrategicScreen(view, evalIn, screenshot, stage, rendererErrors) {
  const probe = () => evalIn('(' + strategicArtworkState + ')(' + JSON.stringify(view) + ')');
  const artwork = await until(async() => {
    const state = await probe();
    return state.ready && state;
  }, 'visible ' + view + ' strategic artwork', async() => ({...await probe(), rendererErrors}));
  const query = JSON.stringify(artwork.selector);
  await evalIn('document.querySelector(' + query + ').decode()');
  const layout = await evalIn('(' + strategicLayoutIssues + ')()');
  assert.deepEqual(layout.issues,[],view + ' viewport at 1280×800');
  if (screenshotDirectory)
    await writeFile(path.join(screenshotDirectory,'strategic-' + view + '.png'),await screenshot(),'base64');
  // Verify composition at the top centre between the heading and progress readouts.
  // Pausing animations keeps the two captures comparable without changing chart geometry.
  const clip = {x:520,y:6,width:220,height:160};
  await evalIn(`window.smokeAnimations = $('strategy').getAnimations({subtree:true})
    .filter(animation => animation.playState === 'running');
    smokeAnimations.forEach(animation => animation.pause());`);
  try {
    const painted = await screenshot(clip);
    await evalIn('document.querySelector(' + query + ').style.visibility="hidden"');
    assert.notEqual(await screenshot(clip),painted,view + ' artwork contributes visible pixels: ' + artwork.actual);
  } finally {
    await evalIn('document.querySelector(' + query + ').style.removeProperty("visibility"); ' +
      'smokeAnimations.forEach(animation => animation.play()); delete window.smokeAnimations');
  }
  stage(view + ' rendered at 1280×800 with ' + artwork.actual);
}

async function audible(evalIn, analyser, label) {
  const peak = await until(() => evalIn(`(() => {
    const analyser=window[${JSON.stringify(analyser)}];
    if (!analyser || audio?.state !== 'running') return false;
    const samples=new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(samples);
    const peak=Math.max(...samples.map(Math.abs));
    return peak>0.0001 && peak;
  })()`),label);
  assert.ok(Number.isFinite(peak),label);
}

(async() => {
  const home = await mkdtemp(path.join(tmpdir(), 'iron-orbit-smoke-'));
  try {
    if (screenshotDirectory) await mkdir(screenshotDirectory,{recursive:true});
    let checkpoint;
    await launch(home,'first launch',async(evalIn, click, stage, screenshot, rendererErrors) => {
      assert.equal(await evalIn("innerWidth===1280 && innerHeight===800 && document.title.includes('2.23.2')"), true);
      assert.equal(await evalIn("typeof navigator.getGamepads === 'function'"),true);
      stage('Checking fullscreen and startup audio');
      await until(() => evalIn("!!themeSource && audio.state==='running' && !$('titleStart').disabled"), 'startup audio and title');
      await evalIn('window.smokeMusicAnalyser=audio.createAnalyser(); themeGain.connect(smokeMusicAnalyser)');
      await audible(evalIn,'smokeMusicAnalyser','nonzero main theme samples');
      await click('#titleStart');
      await until(() => evalIn("!$('menu').hidden"), 'Mission Control after title transition');
      await click('#openManual');
      assert.equal(await evalIn("$('fieldManual').open && $('manualPage').textContent.includes('Campaign')"),true);
      await click('#closeManual');
      const deploy = async mode => {
        await click('#newSetup');
        await click('[data-command-mode="'+mode+'"]');
        if(mode!=='campaign')await click('#new');
      };
      await evalIn("$('menuMusicVolume').value=36; $('menuMusicVolume').dispatchEvent(new Event('input'))");
      stage('Starting Arcade');
      await evalIn(`(() => {
        const descriptor=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
        const nativeTimer=window.setTimeout;
        const old=chassisAssets[0]?.[0];
        if(old&&imageLoads.delete(old.url))imageCacheBytes-=old.bytes;
        chassisAssets[0]=undefined;
        window.setTimeout=(fn,ms,...args)=>nativeTimer(fn,ms===6500?350:ms===35000?4000:ms,...args);
        Object.defineProperty(HTMLImageElement.prototype,'src',{
          ...descriptor,set(value){
            if(String(value).includes('/vanguard-body.png'))return;
            descriptor.set.call(this,value);
          }
        });
        window.releaseSmokeImageStall=()=>{
          Object.defineProperty(HTMLImageElement.prototype,'src',descriptor);
          window.setTimeout=nativeTimer;
        };
      })()`);
      await deploy('arcade');
      await until(()=>evalIn("$('deploymentIssue').open && !$('deploymentRetry').hidden"),'stalled local image reports a recoverable deployment');
      assert.equal(await evalIn(`battlefieldLoadingSnapshot().blocked.some(url=>url.includes('vanguard-body')) &&
        battlefieldLoadingSnapshot().assetEvents.some(event=>event.event==='retry')`),true);
      const arcadeDeploymentSeed=await evalIn('battlefieldSeed');
      await evalIn('releaseSmokeImageStall()');
      await click('#deploymentRetry');
      await until(()=>evalIn("!battleAssetsPending&&!$('deploymentIssue').open"),'retry the same local Arcade battlefield');
      assert.equal(await evalIn('battlefieldSeed'),arcadeDeploymentSeed);
      await until(() => evalIn("inMatch && mode==='arcade' && !!themeSource && themeSource.loop && audio.state==='running'"), 'Arcade and local audio');
      await audible(evalIn,'smokeMusicAnalyser','nonzero Arcade soundtrack samples');
      await click('#menuBack');
      await click('#pauseMain');
      if (await evalIn("$('confirmDialog').open")) await click('#confirmAccept');
      await until(() => evalIn('!inMatch'), 'main menu');
      stage('Starting an expanded Campaign sector');
      await deploy('campaign');
      await until(()=>evalIn("strategyView==='tutorial' && ! $('strategyAux').hidden"),'introductory briefing');
      assert.deepEqual(await evalIn('campaign.progression.owned'),[0]);
      await click('#strategyAux');
      assert.deepEqual(await evalIn('campaign.progression.owned'),[0,4]);
      await until(()=>evalIn("campaignLibraryLoaded && $('strategy').dataset.view==='galaxy' && ! $('strategy').hidden"),
        'packaged Campaign library and Galactic Operations');
      assert.equal(await evalIn(`Boolean(campaign.artworkPlan) &&
        Object.keys(campaign.artworkPlan.missions).length===95 &&
        new Set(Object.values(campaign.artworkPlan.missions)).size===95 &&
        !campaign.artworkPlan.shortages`),true);
      assert.deepEqual(await evalIn(`[campaignGalaxy.sectors.length,
        $('strategyCards').querySelectorAll('button[data-destination]').length,
        readCheckpoint('campaign').state?.view]`),[20,20,'galaxy'],
        'All twenty sectors are selectable and a new Campaign autosaves');

      await evalIn(`window.smokePad={id:'Steam Deck smoke test',index:0,mapping:'standard',connected:true,
        buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]};
        Object.defineProperty(navigator,'getGamepads',{value:()=>[smokePad]});`);
      await until(()=>evalIn('controllerOrdnanceMode'),'controller detected');
      const pad = (button, axes = [0,0]) => evalIn(`(async() => {
        const frames=async()=>{for (let n=0;n<4;n++) await new Promise(requestAnimationFrame);};
        const button=${JSON.stringify(button)};
        if (button!==null) smokePad.buttons[button]={pressed:true,value:1};
        smokePad.axes.splice(0,2,...${JSON.stringify(axes)});
        await frames();
        if (button!==null) smokePad.buttons[button]={pressed:false,value:0};
        smokePad.axes.fill(0);
        await frames();
      })()`);
      const screen = view => verifyStrategicScreen(view,evalIn,screenshot,stage,rendererErrors);
      await screen('galaxy');
      const direction = await evalIn(`(() => {
        const {points,selected}=strategyLayout;
        for(const [button,x,y] of [[12,0,-1],[13,0,1],[14,-1,0],[15,1,0]]) {
          const destination=strategyDestination(points,selected,x,y);
          if(destination)return {button,x,y,from:selected.node.id,to:destination.node.id};
        }
      })()`);
      assert.ok(direction,'A cardinal controller move is available from the initial sector');
      await pad(direction.button);
      assert.equal(await evalIn('document.activeElement.dataset.destination'),direction.to,'D-pad focuses the spatial neighbour');
      await evalIn(`$('strategyCards').querySelector('[data-destination="'+${JSON.stringify(direction.from)}+'"]').focus({preventScroll:true})`);
      await pad(null,[direction.x*.85,direction.y*.85]);
      assert.equal(await evalIn('document.activeElement.dataset.destination'),direction.to,'Left stick focuses the same spatial neighbour');

      await click('#strategyCards button[data-destination="trade-blockade"]');
      await until(()=>evalIn("!$('strategy').hidden && $('strategy').dataset.view==='sector' && campaign.sector.id==='trade-blockade'"),
        'named Trade Blockade sector');
      await pad(1);
      await until(()=>evalIn("!$('strategy').hidden && $('strategy').dataset.view==='galaxy'"), 'controller B returns to the galaxy');
      assert.equal(await evalIn('document.activeElement.dataset.destination'),'trade-blockade','The previous sector retains focus');
      await pad(1);
      await until(()=>evalIn("$('confirmDialog').open"), 'Galactic Operations exit confirmation');
      assert.deepEqual(await evalIn(`[$('confirmTitle').textContent,$('confirmAccept').textContent,document.activeElement.value]`),
        ['Are you sure you want to quit the campaign?','Save and Exit','cancel']);
      await pad(1);
      assert.equal(await evalIn("!$('confirmDialog').open && document.activeElement.dataset.destination==='trade-blockade'"),
        true,'Controller B dismisses the confirmation and restores sector focus');
      await pad(1);
      await click('#confirmAccept');
      await until(()=>evalIn("!$('menu').hidden && !$('resume').hidden && !$('resume').disabled"), 'Resume Campaign after Save and Exit');
      assert.deepEqual(await evalIn(`[readCheckpoint('campaign').state?.view,readCheckpoint('campaign').state?.campaign.sector.id]`),
        ['galaxy','trade-blockade'],'Confirmed map exit persists the chosen Campaign sector');
      await click('#resume');
      await until(()=>evalIn("!$('strategy').hidden && $('strategy').dataset.view==='galaxy'"), 'Resume Campaign reopens Galactic Operations');
      assert.equal(await evalIn('document.activeElement.dataset.destination'),'trade-blockade','Resuming restores the saved sector selection');

      await pad(0);
      await screen('sector');
      await pad(0);
      await screen('system');
      await pad(0);
      await screen('missions');
      await evalIn(`window.smokeVoiceAnalyser=audio.createAnalyser();
        window.smokeVoiceStart=AudioBufferSourceNode.prototype.start;
        window.smokeVoiceStop=AudioBufferSourceNode.prototype.stop;
        window.smokeBriefingClip=null;
        AudioBufferSourceNode.prototype.start=function(...args){
          if (combatMusicDucked && this.buffer && this!==themeSource) {
            this.connect(smokeVoiceAnalyser);
            if(strategyView==='briefing' && !$('strategy').hidden) {
              const clip={source:this,stopped:false,ended:false};
              smokeBriefingClip=clip;
              this.addEventListener('ended',()=>{clip.ended=true;});
            }
          }
          return smokeVoiceStart.apply(this,args);
        };
        AudioBufferSourceNode.prototype.stop=function(...args){
          if(smokeBriefingClip?.source===this)smokeBriefingClip.stopped=true;
          return smokeVoiceStop.apply(this,args);
        };`);
      await pad(0);
      stage('Playing the expanded Kristin briefing from the local atlas');
      await until(()=>evalIn("campaign.sector.id==='trade-blockade' && $('strategyVoiceState')?.textContent==='Transmitting'"),
        'local Kristin briefing playback',()=>evalIn(`({state:$('strategyVoiceState')?.textContent, context:audio?.state,
          voiceCache:combatComputer.voiceCacheUsage(), view:strategyView, mission:strategyMission})`));
      await audible(evalIn,'smokeVoiceAnalyser','nonzero Kristin briefing samples');
      assert.ok(await evalIn('combatComputer.voiceCacheUsage().banks>0'),'Playback used packaged voice banks');


      await screen('briefing');
      const first = await evalIn(`(() => {
        const cards=[...$('briefingChassis').querySelectorAll('button:not(:disabled)')];
        const focused=document.activeElement.dataset.briefingChassis;
        return {count:cards.length,focused,selected:cards.find(card=>card.getAttribute('aria-pressed')==='true')?.dataset.briefingChassis};
      })()`);
      assert.equal(first.count,2);
      assert.equal(first.focused,first.selected,'The integrated briefing focuses its selected chassis');
      await pad(15);
      const selected = await evalIn('briefingChassisSelection.t');
      assert.notEqual(selected,Number(first.selected),'Controller right selects another chassis in the briefing');
      // The presentation checks above can take longer than one transmission.
      // Replay the briefing from the mission map to verify a live interruption.
      await pad(1);
      await until(()=>evalIn("strategyView==='missions'"),'return to the mission map');
      await evalIn('smokeBriefingClip=null');
      await pad(0);
      await until(()=>evalIn("strategyView==='briefing' && !$('strategy').hidden"),'reopen the same briefing');
      await evalIn(`$('briefingChassis').querySelector('[data-briefing-chassis="${selected}"]').focus();`);
      await until(()=>evalIn("smokeBriefingClip && !smokeBriefingClip.ended && $('strategyVoiceState')?.textContent==='Transmitting'"),
        'active briefing recording before deploy');
      assert.equal(await evalIn("!inMatch && !$('strategyAction').disabled"),true,'Deploy remains available during narration');
      await pad(0);
      assert.equal(await evalIn("smokeBriefingClip.stopped"),true,'A stops the active briefing recording');
      await until(() => evalIn(`inMatch && mode==='campaign' && !$('fire').disabled && $('strategy').hidden &&
        $('commandChassis').hidden && units[0].t===${selected}`), 'direct Campaign deployment with the selected chassis');
      await evalIn(`combatComputer.announce('packaged-mobility-test','Jump initiated.',3);`);
      await until(()=>evalIn("combatComputer.announcementState('packaged-mobility-test')==='playing'"),
        'local tactical mobility recording');
      await audible(evalIn,'smokeVoiceAnalyser','nonzero tactical mobility voice samples');
      await evalIn('AudioBufferSourceNode.prototype.start=smokeVoiceStart; AudioBufferSourceNode.prototype.stop=smokeVoiceStop');
      await audible(evalIn,'smokeMusicAnalyser','nonzero Campaign soundtrack samples');
      stage('Checking controller orbital targeting');
      await evalIn('units[0].orbitalCharge=100;sync();');
      stage('Checking mouse weapon selection with a connected controller');
      await click('#weaponCards [data-weapon-slot="1"]');
      assert.equal(await evalIn(`$('weapon').value==='1' &&
        document.querySelector('#weaponCards [data-weapon-slot="1"]').getAttribute('aria-pressed')==='true' &&
        document.activeElement===$('c') && !$('weaponIntel')`),true,'Mouse selects and highlights weapon, then focuses battlefield');
      await click('#weaponCards [data-weapon-slot="0"]');
      assert.equal(await evalIn("$('weapon').value"),'0');
      await evalIn("smokePad.buttons[3].pressed=true");
      await until(() => evalIn("!!orbitalAim && !$('orbitalConsole').hidden"), 'controller opens orbital targeting');
      await evalIn("smokePad.buttons[3].pressed=false");
      await delay(180);
      await evalIn("smokePad.buttons[1].pressed=true");
      await until(() => evalIn("!orbitalAim"), 'controller cancels orbital targeting');
      assert.equal(await evalIn("$('menuBack').hidden && !$('menuBack').getClientRects().length"),
        true, 'Touch Pause is hidden while the controller is connected');
      // Poll released buttons in the combat context before sending a new Menu press.
      await evalIn(`smokePad.buttons.forEach(button => { button.pressed=false; button.value=0; });
        smokePad.axes.fill(0);
        new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
      stage('Opening Pause with controller Menu');
      await evalIn("smokePad.buttons[9].pressed=true");
      await until(() => evalIn("paused && $('pauseMenu').open && !!$('pauseMenu').getClientRects().length"),
        'controller opens Pause');
      await evalIn("smokePad.buttons[9].pressed=false");
      stage('Saving the Campaign checkpoint');
      await evalIn("setAimAngle(units[0],36); units[0].power=61; sync(chassisWeaponSlots[units[0].t][1]);");
      await click('#pauseSave');
      assert.equal(await evalIn("$('pauseStatus').textContent"), 'GAME SAVED');
      checkpoint = await evalIn(`({raw:readCheckpoint('campaign').raw,legacy:localStorage.getItem(manualSaveKey),
        sector:campaign.sector.id,chassis:units[0].t,aim:[units[0].angle,units[0].power,+$('weapon').value]})`);
      assert.ok(checkpoint.raw && !JSON.parse(checkpoint.raw).strategic,'A manual battle checkpoint replaces the map autosave');
      assert.equal(checkpoint.legacy,null,'Campaign checkpoints use the Campaign slot');
      await click('#pauseMain');
      await until(() => evalIn('!inMatch'), 'saved exit to main menu');
      await click('#steamDeckExit',{quit:true});
    });
    await launch(home,'restart',async(evalIn, click, stage) => {
      stage('Checking persisted checkpoint and music volume');
      assert.equal(await evalIn("readCheckpoint('campaign').raw"),checkpoint.raw);
      assert.equal(await evalIn("$('menuMusicPercent').textContent"),'36%');
      await until(() => evalIn("!$('titleStart').disabled"), 'title prompt');
      await click('#titleStart');
      await until(() => evalIn("!$('menu').hidden"), 'Mission Control after title transition');
      stage('Restoring the saved Campaign battle');
      await click('#resume');
      await until(() => evalIn("inMatch && mode==='campaign' && turn===0 && !battleAssetsPending"), 'restored saved battle');
      assert.deepEqual(await evalIn('[campaign.sector.id,units[0].t]'),[checkpoint.sector,checkpoint.chassis]);
      assert.deepEqual(await evalIn("[units[0].angle,units[0].power,+$('weapon').value]"),checkpoint.aim,
        'Resuming restores the exact aiming settings and weapon');
      await click('#menuBack');
      await click('#pauseMain');
      if (await evalIn("$('confirmDialog').open")) await click('#confirmAccept');
      await until(() => evalIn('!inMatch'), 'main menu after restore');
      await click('#newSetup');
      await click('[data-command-mode="campaign"]');
      await until(()=>evalIn("$('confirmDialog').open && $('confirmTitle').textContent==='START NEW CAMPAIGN?'"),
        'replace Campaign confirmation');
      await click('#confirmDialog [value="cancel"]');
      assert.equal(await evalIn("readCheckpoint('campaign').raw"),checkpoint.raw,'Cancelling a new Campaign preserves the save');
      await click('#commandMode [data-command-back]');
      await click('#steamDeckExit',{quit:true});
    });
    console.log('Linux package passed offline startup, all five Campaign screens at 1280×800, audible music and Kristin, Arcade and Campaign deployment, controller navigation and orbital targeting, map autosave, battle checkpoint restart, and pointer exit.');
  } finally {
    await rm(home,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);global.process.exitCode=1});
