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
const ctx = vm.createContext({$, performance:{now:()=>650}, setTimeout:(fn,ms)=>timers.push([fn,ms]), windMotionReduced:()=>false,
  document:{addEventListener:(key,fn)=>handlers.set(key,fn),querySelectorAll:()=>[]},crypto:{}});
ctx.crypto.getRandomValues = values => values;
vm.runInContext(read('js/config.js'),ctx);
vm.runInContext(read('js/command.js'),ctx);
vm.runInContext('bindCommandInterface()',ctx);
assert.equal($('titleStart').disabled,true);
assert.equal($('titleBuild').textContent,'v2.23.2.3 | BUILD 0193');
assert.equal($('pauseBuild').textContent,$('titleBuild').textContent);
assert.match($('settingsCommit').textContent,/^[a-f0-9]{40}$/);
assert.equal($('settingsCache').textContent,'v192');
$('titleStart').click();
assert.equal($('menu').hidden,true);
assert.equal(timers[0][1],350,'title artwork time overlaps deferred startup');
timers.shift()[0]();
assert.equal(focused,'titleStart');
assert.equal($('titleScreen').hidden,false);
assert.equal(timers.length,0,'cinematic has no automatic dismissal');
vm.runInContext('handleCommandController(0,commandControllerScope())',ctx);
assert.equal(timers[0][1],240);
timers.shift()[0]();
assert.equal($('titleScreen').hidden,true);
assert.equal(focused,'newSetup');
const fortressTest = {hidden:true};
$('commandMode').querySelector = selector => selector.includes('fortress-test') ? fortressTest : null;
$('newSetup').click();
assert.equal(fortressTest.hidden,true,'Fortress Test stays hidden in Standard');
vm.runInContext("sessionProfile='development'",ctx);
vm.runInContext("showCommandScreen('commandMode')",ctx);
assert.equal(fortressTest.hidden,false,'Fortress Test is exposed in DEV');
vm.runInContext("sessionProfile='standard'",ctx);
assert.equal($('commandMode').hidden,false);
vm.runInContext('returnCommandScreen()',ctx);
assert.equal($('commandMode').hidden,true);
assert.equal(focused,'newSetup');

const mounted = read('index.html');
assert.doesNotMatch(mounted,/commandDifficulty|commandDeploy|confirmChassis|deploymentSequence|skipDeployment/);
assert.match(mounted,/hangarThumbnails/);
const gaugeTicks=mounted.match(/class="gauge-ticks" d="([^"]+)"/)[1];
assert.match(gaugeTicks,/^(?:M\d+\.\d+ \d+\.\d+L\d+\.\d+ \d+\.\d+)+$/);
assert.match(gaugeTicks,/M43\.00 22\.16L44\.50 24\.76/);
assert.match(gaugeTicks,/M89\.00 22\.16L87\.50 24\.76/);
assert.match(mounted,/<option value="aircraft-test" hidden>Aircraft Test<\/option>/);
assert.match(mounted,/<input type="hidden" id="diff" value="Medium">/);
vm.runInContext(read('js/story.js'),ctx);
vm.runInContext(read('js/ai.js'),ctx);
vm.runInContext(`
  let mode='campaign', round=1;
  let inMatch=false;
  function deploy() {}
  $('diff').value = 'Hard';
  newCampaign();
  if (campaign.startingDifficulty !== 'Medium' || aiDifficulty() !== aiProfiles.Medium) throw Error('new campaign defaults to Normal');
  $('diff').value = 'Easy';
  startArcade();
  mode='arcade';
  if (arcade.startingDifficulty !== 'Medium' || aiDifficulty() !== aiProfiles.Medium) throw Error('new Arcade defaults to Normal');
  const lunar=campaignBiomes.find(name=>environmentDefinitions[name].id==='lunar');
  arcade.recent=campaignBiomes.filter(name=>name!==lunar);
  round=2;
  if(selectArcadeBiome()!==lunar)throw Error('Lunar is eligible from battle two');
  round=1;
  for(let i=0;i<50;i++)if(selectArcadeBiome()===lunar)throw Error('Opening battle cannot be lunar');
  round=7;
  if (aiDifficulty() !== aiProfiles.Hard) throw Error('Normal progression should still reach Hard');
  round=1;
  arcade.startingDifficulty='Hard';
  if (aiDifficulty() !== aiProfiles.Hard) throw Error('legacy Hard should remain Hard');
`,ctx);

const firedSlots = [];
let ordnanceClicks = 0;
const focusedOrdnance = {
  matches: selector => selector.includes('button'),
  closest: () => null,
  getClientRects: () => [{}],
  click: () => {ordnanceClicks++;},
};
$('combatConsole').closest = () => null;
$('combatConsole').querySelectorAll = () => [focusedOrdnance];
$('weapon').value = '2';
ctx.document.activeElement = focusedOrdnance;
ctx.fire = slot => firedSlots.push(slot);
vm.runInContext(read('js/controller.js'),ctx);
for (const [x,y,expected] of [[-.8,0,14],[.8,0,15],[0,-.8,12],[0,.8,13],[0,.2,undefined]]) {
  assert.equal(vm.runInContext(`controllerMenuStick('menu',...controllerLeftAxes([], ${x}, ${y}),false)`,ctx),expected);
}

for (const context of ['locked','combat']) {
  vm.runInContext(`controllerButton(0,$('combatConsole'),'${context}')`,ctx);
}
assert.deepEqual(firedSlots,[2],'only normal combat A invokes the selected weapon');
assert.equal(ordnanceClicks,0,'combat A must not activate retained ordnance focus');
const logistics=$('resupplyAction');
logistics.disabled=false;
logistics.matches=selector=>selector.includes('button');
logistics.getClientRects=()=>[{}];
logistics.closest=()=>null;
logistics.focus=()=>{ctx.document.activeElement=logistics;};
let logisticsCalls=0;
logistics.click=()=>{logisticsCalls++;};
$('combatConsole').querySelectorAll=()=>[focusedOrdnance,logistics];
ctx.emergencyResupply={state:'available'};
vm.runInContext("navigateController($('combatConsole'),13)",ctx);
assert.equal(ctx.document.activeElement,logistics,'logistics action participates in controller navigation');
vm.runInContext("controllerButton(0,$('combatConsole'),'combat')",ctx);
assert.equal(logisticsCalls,1,'A authorizes only when the logistics action is intentionally focused');
assert.deepEqual(firedSlots,[2],'logistics authorization does not fire a weapon');
ctx.document.activeElement=focusedOrdnance;
vm.runInContext("controllerButton(2,$('combatConsole'),'combat')",ctx);
assert.equal(logisticsCalls,2,'X authorizes resupply without requiring button focus');
logistics.disabled=true;
vm.runInContext("controllerButton(2,$('combatConsole'),'combat')",ctx);
assert.equal(logisticsCalls,2,'unavailable X has no action');
ctx.openPause=()=>{};
vm.runInContext("controllerButton(1,$('combatConsole'),'combat')",ctx);
assert.equal(logisticsCalls,2,'B does not activate committed logistics');
vm.runInContext("controllerButton(0,$('combatConsole'),'combat')",ctx);
assert.equal(logisticsCalls,2,'A does not activate committed logistics');
assert.deepEqual(firedSlots,[2,2],'next A fires the selected weapon');

(async()=>{
  const listeners = {};
  const previousCache='iron-orbit-22322-ipad-v191';
  const currentCache='iron-orbit-22323-ipad-v192';
  const sharedCache='iron-orbit-content-v1';
  const oldVersion='2.23.2.2', release='2.23.2.3';
  const oldShell=new Map(), shell=new Map(), content=new Map();
  const stores=new Map([[previousCache,oldShell],[currentCache,shell],[sharedCache,content]]);
  const deleted = [];
  const lazyPath='assets/environments/arctic/research-colony-01/background.webp';
  const relayPath='assets/environments/desert/ochre-night-pump-09/background.webp';
  const scope = 'https://example.test/iron-orbit/';
  const requestLog=[];
  let online=true;
  const makeCache=store=>({
    addAll:async requests=>requests.forEach(req=>{
      assert.ok(online,'install requires network access');
      store.set(req.url,new Response('installed '+req.url));
    }),
    match:async url=>store.get(url)?.clone?.()??store.get(url),
    put:async(url,response)=>store.set(url,response),
    keys:async()=>[...store.keys()].map(url=>new Request(url)),
    delete:async request=>store.delete(request.url)
  });
  let openClients=[],activations=0;
  const context={URL,Request,Response,fetch:async request=>{
    assert.ok(online,'the offline revisit must be cached');
    assert.match(request.integrity,/^sha256-/);
    requestLog.push(new URL(request.url).pathname);
    return new Response('verified '+request.url);
  },self:{registration:{scope},clients:{matchAll:async()=>openClients},skipWaiting:async()=>{activations++;},
      addEventListener:(type,fn)=>listeners[type]=fn},
    caches:{open:async name=>{
      assert.ok(stores.has(name),'unexpected cache '+name);
      return makeCache(stores.get(name));
    },delete:async name=>{deleted.push(name);return stores.delete(name);}}};
  const worker=read('sw.js');
  const lifecycle=type=>new Promise((resolve,reject)=>listeners[type]({waitUntil:promise=>promise.then(resolve,reject)}));
  function requestPath(path,version=release,mode='cors'){
    let pending;
    const background=[];
    const url=new URL(path,scope);
    if(mode!=='navigate')url.searchParams.set('v',version);
    listeners.fetch({request:{url:url.href,method:'GET',mode},
      respondWith:promise=>{pending=promise;},waitUntil:promise=>background.push(promise)});
    if(pending)return Promise.all([pending,...background]).then(([response])=>response);
  }

  // Recreate BUILD 0185's cache routing with the preceding shell identifiers.
  // Keep terrain unchanged and simulate a stale relay digest to exercise replacement.
  const previousWorker=worker.replace("const CACHE = '"+currentCache+"';","const CACHE = '"+previousCache+"';")
    .replace("const RELEASE = '"+release+"';","const RELEASE = '"+oldVersion+"';")
    .replace("  '"+previousCache+"',\n",'')
    .replace(/(night-pump-09\/background\.webp': ')sha256-[^']+/,
      '$1sha256-'+Buffer.from('db379875311b09d5d9dee7fdcaf9719e4ee026b34223f7c58c43f213ef7a1c6e','hex').toString('base64'));
  vm.runInNewContext(previousWorker,{...context});
  await lifecycle('install');
  assert.ok(oldShell.has(scope+'js/collision.js?v='+oldVersion));
  assert.equal([...content.keys()].some(url=>url.includes(lazyPath)),false);
  await Promise.all([requestPath(lazyPath,oldVersion),requestPath(lazyPath,oldVersion)]);

  await requestPath(relayPath,oldVersion);
  vm.runInNewContext(worker,context);
  await lifecycle('install');
  assert.ok(shell.has(scope+'index.html'));
  assert.ok(shell.has(scope+'js/controller.js?v='+release));
  assert.ok(shell.has(scope+'js/collision.js?v='+release));
  assert.equal(shell.has(scope+'js/collision.js?v='+oldVersion),false);
  assert.equal(deleted.length,0,'the new install leaves the prior shell available');
  assert.ok(stores.has(previousCache));
  const client={id:'current',url:scope};
  async function requestActivation(from,windows){
    openClients=windows;
    let answer;
    await new Promise((resolve,reject)=>listeners.message({data:{type:'activate-release',from},source:client,
      ports:[{postMessage:reply=>{answer=reply;}}],waitUntil:promise=>promise.then(resolve,reject)}));
    return answer.accepted;
  }
  assert.equal(await requestActivation('0192',[client,{id:'other',url:scope}]),false);
  assert.equal(await requestActivation('0193',[client]),false);
  assert.equal(await requestActivation('0192',[client]),true);
  assert.equal(activations,1);
  assert.equal(requestLog.some(name=>name.includes('/assets/audio/')),false,'audio stays off the install path');
  assert.equal(requestPath(lazyPath,oldVersion),undefined);
  const obsolete=scope+'assets/audio/obsolete.wav?content=old';
  content.set(obsolete,new Response('obsolete'));
  await lifecycle('activate');
  assert.ok(deleted.includes(previousCache),'activation retires the BUILD 0192 shell');
  assert.equal(stores.has(previousCache),false);
  assert.ok(stores.has(currentCache)&&stores.has(sharedCache));
  const siegeSprite='assets/fortress/heavy_artillery/operational.png';
  assert.equal(requestLog.some(name=>name.includes('/assets/fortress/')),false,'siege assets stay off the install path');
  const newBackdrop='assets/fortress/environments/fortress-lunar-solcar-horizon-02/background.webp';
  await Promise.all([requestPath(siegeSprite),requestPath(newBackdrop),requestPath(relayPath)]);
  assert.equal(requestLog.filter(name=>name.endsWith(relayPath)).length,2,'Changed relay artwork fetches under its new digest');
  assert.equal(requestLog.filter(name=>name.endsWith(siegeSprite)).length,1);
  online=false;
  assert.match(await (await requestPath(siegeSprite)).text(),/verified/);
  assert.match(await (await requestPath(newBackdrop)).text(),/verified/);
  assert.equal(await (await requestPath(relayPath)).text(),'verified '+scope+relayPath+'?v='+release);
  assert.match(await (await requestPath('index.html',release,'navigate')).text(),/installed .*index\.html/);
  assert.match(await (await requestPath('js/collision.js')).text(),/v=2\.23\.2\.3$/);
  assert.match(await (await requestPath(lazyPath)).text(),/verified/);
  assert.equal(requestLog.filter(name=>name.endsWith(lazyPath)).length,1,'unchanged art survives the upgrade');
  assert.equal(content.has(obsolete),false);
  assert.ok(deleted.includes('iron-orbit-22102-ipad-v157'));
  assert.ok(deleted.includes('iron-orbit-22101-ipad-v156'));
  assert.ok(deleted.includes('iron-orbit-2203-ipad-v149'));
  assert.ok(deleted.includes('iron-orbit-2202-ipad-v148'));
  assert.ok(deleted.includes('iron-orbit-2201-ipad-v147'));
  assert.ok(deleted.includes('iron-orbit-219101-ipad-v144'));
  assert.ok(deleted.includes('iron-orbit-2191-ipad-v127'));
  assert.ok(deleted.includes('iron-orbit-2192-ipad-v128'));
  assert.ok(deleted.includes('iron-orbit-2193-ipad-v129'));
  assert.ok(deleted.includes('iron-orbit-2194-ipad-v130'));
  assert.ok(deleted.includes('iron-orbit-21941-ipad-v131'));
  assert.ok(deleted.includes('iron-orbit-2195-ipad-v132'));
  assert.ok(deleted.includes('iron-orbit-21951-ipad-v133'));
  assert.ok(deleted.includes('iron-orbit-2190-ipad-v126'));
  assert.ok(deleted.includes('iron-orbit-2183-ipad-v125'));
  assert.ok(deleted.includes('iron-orbit-21821-ipad-v124'));
  assert.ok(deleted.includes('iron-orbit-2182-ipad-v123'));
  assert.ok(deleted.includes('iron-orbit-2181-ipad-v122'));
  assert.ok(deleted.includes('iron-orbit-2180-ipad-v121'));
  assert.ok(deleted.includes('iron-orbit-21711-ipad-v120'));
  assert.ok(deleted.includes('iron-orbit-2171-ipad-v119'));
  assert.ok(deleted.includes('iron-orbit-21701-ipad-v118'));
  assert.ok(deleted.includes('iron-orbit-2170-ipad-v117'));
  assert.ok(deleted.includes('iron-orbit-21643-ipad-v116'));
  assert.ok(deleted.includes('iron-orbit-21642-ipad-v115'));
  assert.ok(deleted.includes('iron-orbit-21641-ipad-v114'));
  assert.ok(deleted.includes('iron-orbit-2164-ipad-v113'));
  assert.ok(deleted.includes('iron-orbit-21633-ipad-v112'));
  assert.ok(deleted.includes('iron-orbit-21632-ipad-v111'));
  assert.ok(deleted.includes('iron-orbit-21631-ipad-v110'));
  assert.ok(deleted.includes('iron-orbit-2163-ipad-v109'));
  assert.ok(deleted.includes('iron-orbit-21621-ipad-v108'));
  assert.ok(deleted.includes('iron-orbit-2198-ipad-v139'));
  assert.ok(deleted.includes('iron-orbit-21981-ipad-v140'));
  assert.ok(deleted.includes('iron-orbit-2199-ipad-v141'));
  assert.ok(deleted.includes('iron-orbit-21971-ipad-v138'));
  assert.ok(deleted.includes('iron-orbit-2197-ipad-v137'));
  assert.ok(deleted.includes('iron-orbit-21962-ipad-v136'));
  assert.ok(deleted.includes('iron-orbit-21961-ipad-v135'));
  assert.ok(deleted.includes('iron-orbit-2196-ipad-v134'));
  assert.ok(deleted.includes('iron-orbit-2162-ipad-v107'));
  assert.ok(deleted.includes('iron-orbit-216-ipad-v106'));
  assert.ok(deleted.includes('iron-orbit-215131-ipad-v105'));
  assert.ok(deleted.includes('iron-orbit-21513-ipad-v104'));
  assert.ok(deleted.includes('iron-orbit-215121-ipad-v103'));
  assert.ok(deleted.includes('iron-orbit-21512-ipad-v102'));
  assert.ok(deleted.includes('iron-orbit-215115-ipad-v101'));
  assert.ok(deleted.includes('iron-orbit-215114-ipad-v100'));
  assert.ok(deleted.includes('iron-orbit-215113-ipad-v99'));
  assert.ok(deleted.includes('iron-orbit-215112-ipad-v98'));
  assert.ok(deleted.includes('iron-orbit-215111-ipad-v97'));
  console.log('Title gating, controller start, focus restoration and BUILD 0192 to 0193 offline cache upgrade passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});

