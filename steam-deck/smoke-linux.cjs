'use strict';

const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {mkdtemp, rm} = require('node:fs/promises');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {once} = require('node:events');
const {setTimeout: delay} = require('node:timers/promises');

const executable = path.resolve(process.argv[2] || '');
async function until(probe, label) {
  for (let n = 0; n < 150; n++) {
    const result = await probe();
    if (result) return result;
    await delay(100);
  }
  throw Error('Timed out: ' + label);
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
    const pending = new Map();
    const disconnected = Error('DevTools WebSocket closed');
    ws.addEventListener('message', ({data}) => {
      const message = JSON.parse(data);
      pending.get(message.id)?.(message);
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
      await evaluate(`document.querySelector(${query})?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})`);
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
    stage('Checking renderer readiness and focus');
    await call('Page.bringToFront');
    await until(() => evaluate("document.readyState==='complete' && document.hasFocus()"), 'focused renderer');
    await until(() => evaluate("typeof battleArtReady !== 'undefined' && battleArtReady"), 'local art loaded');
    assert.equal(await evaluate("location.origin === 'orbit://game' && typeof require === 'undefined' && typeof process === 'undefined'"), true);
    assert.equal(await evaluate("navigator.serviceWorker?.controller == null"), true);
    assert.equal(await evaluate("fetch('https://example.com/').then(()=>false,()=>true)"), true);
    stage('Renderer ready; isolation and offline checks passed');
    await check(evaluate,click,stage);
  } catch (error) {
    console.error('[' + label + '] Electron stderr tail: ' + stderr.slice(-4000));
    throw error;
  } finally {
    ws?.close();
    if (process.exitCode === null && process.signalCode === null) { process.kill(); await closed; }
  }
}

(async() => {
  const home = await mkdtemp(path.join(tmpdir(), 'iron-orbit-smoke-'));
  try {
    let checkpoint;
    await launch(home,'first launch',async(evalIn, click, stage) => {
      assert.equal(await evalIn("innerWidth===1280 && innerHeight===800 && document.title.includes('2.21.1.1')"), true);
      assert.equal(await evalIn("typeof navigator.getGamepads === 'function'"),true);
      stage('Checking fullscreen and startup audio');
      await until(() => evalIn("!!themeSource && audio.state==='running' && !$('titleStart').disabled"), 'startup audio and title');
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
      await deploy('arcade');
      await until(() => evalIn("inMatch && mode==='arcade' && !!themeSource && themeSource.loop && audio.state==='running'"), 'Arcade and local audio');
      await click('#menuBack');
      await click('#pauseMain');
      if (await evalIn("$('confirmDialog').open")) await click('#confirmAccept');
      await until(() => evalIn('!inMatch'), 'main menu');
      stage('Starting an expanded Campaign sector');
      await deploy('campaign');
      await until(()=>evalIn("campaignLibraryLoaded && $('strategyCards').querySelectorAll('button').length===20"),
        'local campaign library with twelve sectors');
      for(const view of ['galaxy','sector','system','missions','briefing']){
        await until(()=>evalIn("!$('strategy').hidden && $('strategy').dataset.view==="+JSON.stringify(view)+
          " && $('strategyScene').naturalWidth>800"),'visible '+view+' strategic artwork');
        if(view==='briefing'){
          stage('Playing the expanded Kristin briefing from the local atlas');
          await until(()=>evalIn("campaign.sector.id==='trade-blockade' && $('strategyVoiceState')?.textContent==='Transmitting'"),
            'local Kristin briefing playback');
        }
        const selector=view==='galaxy'?'#strategyCards button:nth-child(3)':view==='briefing'?'#strategyAction':'#strategyCards button';
        await click(selector);
      }
      await click('#new');
      await until(() => evalIn("inMatch && mode==='campaign' && !$('fire').disabled"), 'Campaign ready');
      stage('Checking controller orbital targeting');
      await evalIn(`window.smokePad={id:'Smoke test',index:0,mapping:'standard',connected:true,
        buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]};
        Object.defineProperty(navigator,'getGamepads',{value:()=>[smokePad]});
        units[0].orbitalCharge=100;sync();`);
      await until(() => evalIn("controllerOrdnanceMode"), 'controller weapon mode');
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
      await click('#pauseSave');
      assert.equal(await evalIn("$('pauseStatus').textContent"), 'GAME SAVED');
      checkpoint = await evalIn('localStorage.getItem(manualSaveKey)');
      assert.ok(checkpoint);
      await click('#pauseMain');
      await until(() => evalIn('!inMatch'), 'saved exit to main menu');
      await click('#steamDeckExit',{quit:true});
    });
    await launch(home,'restart',async(evalIn, click, stage) => {
      stage('Checking persisted checkpoint and music volume');
      assert.equal(await evalIn('localStorage.getItem(manualSaveKey)'),checkpoint);
      assert.equal(await evalIn("$('menuMusicPercent').textContent"),'36%');
      await until(() => evalIn("!$('titleStart').disabled"), 'title prompt');
      await click('#titleStart');
      await until(() => evalIn("!$('menu').hidden"), 'Mission Control after title transition');
      stage('Restoring the saved Campaign battle');
      await click('#resume');
      await until(() => evalIn("inMatch && mode==='campaign' && turn===0"), 'restored saved battle');
      await click('#menuBack');
      await click('#pauseMain');
      if (await evalIn("$('confirmDialog').open")) await click('#confirmAccept');
      await until(() => evalIn('!inMatch'), 'main menu after restore');
      await click('#steamDeckExit',{quit:true});
    });
    console.log('Linux package passed local startup with DNS disabled, renderer isolation, blocked remote fetch, audio, Arcade and Campaign, controller orbital targeting, save, restart, and touch-accessible exit.');
  } finally {
    await rm(home,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);global.process.exitCode=1});
