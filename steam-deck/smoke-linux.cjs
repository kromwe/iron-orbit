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

async function launch(home, check) {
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
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await once(ws, 'open');
    let id = 0;
    const pending = new Map();
    ws.addEventListener('message', ({data}) => {
      const message = JSON.parse(data);
      pending.get(message.id)?.(message);
      pending.delete(message.id);
    });
    function call(method, params = {}) {
      const next = ++id;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pending.delete(next); reject(Error('CDP timeout: ' + method)); }, 5000);
        pending.set(next, ({result, error}) => {
          clearTimeout(timer);
          if (error) reject(Error(error.message)); else resolve(result);
        });
        ws.send(JSON.stringify({id: next, method, params}));
      });
    }
    async function evaluate(expression) {
      const response = await call('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
      if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || 'Evaluation failed');
      return response.result.value;
    }
    async function click(selector) {
      const [x, y] = await evaluate(`(() => {
        const element=document.querySelector(${JSON.stringify(selector)});
        element.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        const r=element.getBoundingClientRect();
        return [r.x+r.width/2,r.y+r.height/2];
      })()`);
      await call('Input.dispatchMouseEvent', {type:'mousePressed', x, y, button:'left', clickCount:1});
      await call('Input.dispatchMouseEvent', {type:'mouseReleased', x, y, button:'left', clickCount:1});
    }
    await until(() => evaluate("typeof battleArtReady !== 'undefined' && battleArtReady"), 'local art loaded');
    assert.equal(await evaluate("location.origin === 'orbit://game' && typeof require === 'undefined' && typeof process === 'undefined'"), true);
    assert.equal(await evaluate("navigator.serviceWorker?.controller == null"), true);
    assert.equal(await evaluate("fetch('https://example.com/').then(()=>false,()=>true)"), true);
    await check(evaluate,click);
    const exit = await Promise.race([closed,delay(4000,[null])]);
    assert.equal(exit[0],0,'Quit button exits successfully');
  } finally {
    ws?.close();
    if (process.exitCode === null) { process.kill(); await closed; }
  }
}

(async() => {
  const home = await mkdtemp(path.join(tmpdir(), 'iron-orbit-smoke-'));
  try {
    let checkpoint;
    await launch(home, async(evalIn, click) => {
      assert.equal(await evalIn("innerWidth===1280 && innerHeight===800 && document.title.includes('2.14.9')"), true);
      assert.equal(await evalIn("typeof navigator.getGamepads === 'function'"),true);
      await until(() => evalIn("!!themeSource && audio.state==='running' && !$('titleStart').disabled"), 'startup audio and title');
      await click('#titleStart');
      await until(() => evalIn("!$('menu').hidden"), 'Mission Control after title transition');
      await click('#openManual');
      assert.equal(await evalIn("$('fieldManual').open && $('manualPage').textContent.includes('Campaign')"),true);
      await click('#closeManual');
      const deploy = async mode => {
        await click('#newSetup');
        await click('[data-command-mode="'+mode+'"]');
        await click('#new');
      };
      await evalIn("$('menuMusicVolume').value=36; $('menuMusicVolume').dispatchEvent(new Event('input'))");
      await deploy('arcade');
      await until(() => evalIn("inMatch && mode==='arcade' && !!themeSource && themeSource.loop && audio.state==='running'"), 'Arcade and local audio');
      await click('#menuBack');
      await click('#pauseMain');
      if (await evalIn("$('confirmDialog').open")) await click('#confirmAccept');
      await until(() => evalIn('!inMatch'), 'main menu');
      await deploy('campaign');
      await until(() => evalIn("inMatch && mode==='campaign' && !$('fire').disabled"), 'Campaign ready');
      await evalIn(`window.smokePad={id:'Smoke test',index:0,mapping:'standard',connected:true,
        buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]};
        Object.defineProperty(navigator,'getGamepads',{value:()=>[smokePad]});
        units[0].orbitalCharge=100;sync();`);
      await delay(180);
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
      await evalIn("smokePad.buttons[9].pressed=true");
      await until(() => evalIn("paused && $('pauseMenu').open && !!$('pauseMenu').getClientRects().length"),
        'controller opens Pause');
      await evalIn("smokePad.buttons[9].pressed=false");
      await click('#pauseSave');
      assert.equal(await evalIn("$('pauseStatus').textContent"), 'GAME SAVED');
      checkpoint = await evalIn('localStorage.getItem(manualSaveKey)');
      assert.ok(checkpoint);
      await click('#pauseMain');
      await until(() => evalIn('!inMatch'), 'saved exit to main menu');
      await click('#steamDeckExit');
    });
    await launch(home, async(evalIn, click) => {
      assert.equal(await evalIn('localStorage.getItem(manualSaveKey)'),checkpoint);
      assert.equal(await evalIn("$('menuMusicPercent').textContent"),'36%');
      await until(() => evalIn("!$('titleStart').disabled"), 'title prompt');
      await click('#titleStart');
      await until(() => evalIn("!$('menu').hidden"), 'Mission Control after title transition');
      await click('#resume');
      await until(() => evalIn("inMatch && mode==='campaign' && turn===0"), 'restored saved battle');
      await click('#menuBack');
      await click('#pauseMain');
      if (await evalIn("$('confirmDialog').open")) await click('#confirmAccept');
      await until(() => evalIn('!inMatch'), 'main menu after restore');
      await click('#steamDeckExit');
    });
    console.log('Linux package passed local startup with DNS disabled, renderer isolation, blocked remote fetch, audio, Arcade and Campaign, controller orbital targeting, save, restart, and touch-accessible exit.');
  } finally {
    await rm(home,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);global.process.exitCode=1});
