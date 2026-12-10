'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const read = file => readFileSync(join(__dirname,'..',file),'utf8');

const dialogs = new Map();
const handlers = new Map();
const timers = [];
let focused;
const $ = id => {
  if (!dialogs.has(id)) dialogs.set(id,{
    hidden:id === 'menu',
    value:'',
    classList:{add(){}},
    querySelector(){return null;},
    focus(){focused=id;},
    click(){if(!this.disabled)this.onclick?.();}
  });
  return dialogs.get(id);
};
const ctx = vm.createContext({$, setTimeout:(fn,ms)=>timers.push([fn,ms]), windMotionReduced:()=>false,
  document:{addEventListener:(key,fn)=>handlers.set(key,fn),querySelectorAll:()=>[]},crypto:{}});
ctx.crypto.getRandomValues = values => values;
vm.runInContext(read('js/command.js'),ctx);
vm.runInContext('bindCommandInterface()',ctx);
assert.equal($('titleStart').disabled,true);
$('titleStart').click();
assert.equal($('menu').hidden,true);
assert.equal(timers[0][1],1000);
timers.shift()[0]();
assert.equal(focused,'titleStart');
assert.equal($('titleScreen').hidden,false);
assert.equal(timers.length,0,'cinematic has no automatic dismissal');
vm.runInContext('handleCommandController(0,commandControllerScope())',ctx);
assert.equal(timers[0][1],240);
timers.shift()[0]();
assert.equal($('titleScreen').hidden,true);
assert.equal(focused,'newSetup');
$('newSetup').click();
assert.equal($('commandMode').hidden,false);
vm.runInContext('returnCommandScreen()',ctx);
assert.equal($('commandMode').hidden,true);
assert.equal(focused,'newSetup');

(async()=>{
  const listeners = {};
  const cached = new Map();
  const deleted = [];
  const scope = 'https://example.test/iron-orbit/';
  vm.runInNewContext(read('sw.js'),{URL,Request,Response,fetch:()=>Promise.reject(Error('offline')),
    self:{registration:{scope},addEventListener:(type,fn)=>listeners[type]=fn},
    caches:{open:async name=>{
      assert.equal(name,'iron-orbit-2131-ipad-v58');
      return {addAll:async requests=>requests.forEach(req=>cached.set(req.url,req)),
        match:async url=>cached.get(url)};
    },delete:async name=>deleted.push(name)}});
  await new Promise(resolve=>listeners.install({waitUntil:promise=>promise.then(resolve)}));
  for (const path of ['assets/images/command/title.jpg','assets/images/command/mission-control.jpg','assets/images/command/campaign.jpg','assets/images/command/arcade.jpg','assets/images/command/hangar.jpg','assets/audio/main-theme.wav','assets/audio/lunar.wav','assets/audio/urban.wav','assets/audio/volcanic.wav','css/command.css','js/command.js']) {
    const url = scope+path+'?v=2.13.1';
    assert.match(cached.get(url).integrity,/^sha256-/);
    let pending;
    listeners.fetch({request:{url,method:'GET',mode:'cors'},respondWith:promise=>{pending=promise;}});
    assert.equal(await pending,cached.get(url));
    let oldIntercepted = false;
    listeners.fetch({request:{url:scope+path+'?v=2.13',method:'GET'},
      respondWith(){oldIntercepted=true;}});
    assert.equal(oldIntercepted,false);
  }
  assert.equal(deleted.length,0,'install leaves previous cache available');
  await new Promise(resolve=>listeners.activate({waitUntil:promise=>promise.then(resolve)}));
  assert.ok(deleted.includes('iron-orbit-213-ipad-v57'));
  console.log('Title gating, controller start, focus restoration and mocked offline upgrade passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
