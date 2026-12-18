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
vm.runInContext(read('js/config.js'),ctx);
vm.runInContext(read('js/command.js'),ctx);
vm.runInContext('bindCommandInterface()',ctx);
assert.equal($('titleStart').disabled,true);
assert.equal($('titleBuild').textContent,'v2.20.1 | BUILD 0148');
assert.equal($('pauseBuild').textContent,$('titleBuild').textContent);
assert.match($('settingsCommit').textContent,/^[a-f0-9]{40}$/);
assert.equal($('settingsCache').textContent,'v147');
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
vm.runInContext(`
  const axesByDirection={12:[0,-.82],13:[0,.82],14:[-.82,0],15:[.82,0]};
  for(const direction of gamepadDirections){
    const [x,y]=axesByDirection[direction];
    const buttons=Array(17).fill(false);
    buttons[direction]=true;
    if(gamepadDirection(buttons,0,0)!==direction||gamepadDirection([],x,y)!==direction)
      throw Error('D-pad and stick select different directions');
    if(gamepadDirection(buttons,x,y)!==direction)throw Error('coalesced directions must match');
    const inputs=[()=>gamepadDirection(buttons,0,0),()=>gamepadDirection([],x,y),
      ()=>gamepadDirection(buttons,x,y)];
    const counts=inputs.map(input=>{
      const state={};
      return [0,55,155,290,300,405].map(now=>repeatGamepadDirection(state,input(),now));
    });
    if(counts.some(count=>String(count)!=='true,false,false,true,false,true'))
      throw Error('D-pad and stick must repeat at the same rate without doubling');
  }
  if(gamepadDirection([],0,.19)!==undefined)throw Error('stick drift must not cause an action');
`,ctx);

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
  const cached = new Map();
  const deleted = [];
  const lazyPath='assets/environments/arctic/research-colony-01/background.webp';
  let network=0;
  let online=true;
  const scope = 'https://example.test/iron-orbit/';
  vm.runInNewContext(read('sw.js'),{URL,Request,Response,fetch:async request=>{
    assert.ok(online,'the offline revisit must be cached');
    assert.equal(new URL(request.url).pathname,'/iron-orbit/'+lazyPath);
    assert.match(request.integrity,/^sha256-/);
    network++;
    return new Response('authored panorama');
  },
    self:{registration:{scope},addEventListener:(type,fn)=>listeners[type]=fn},
    caches:{open:async name=>{
      assert.equal(name,'iron-orbit-2201-ipad-v147');
      return {addAll:async requests=>requests.forEach(req=>cached.set(req.url,req)),
        match:async url=>cached.get(url)?.clone?.()??cached.get(url),
        put:async(url,response)=>cached.set(url,response)};
    },delete:async name=>deleted.push(name)}});
  await new Promise(resolve=>listeners.install({waitUntil:promise=>promise.then(resolve)}));
  for (const path of ['assets/images/command/title-background.webp','assets/images/command/title-carrier.png','assets/images/command/title-logo.png','assets/images/command/mission-control.jpg','assets/images/command/campaign.jpg','assets/images/command/arcade.jpg','assets/images/command/hangar.jpg','assets/audio/main-theme.wav','assets/audio/highlands.wav','assets/audio/lunar.wav','assets/audio/urban.wav','assets/audio/volcanic.wav','css/command.css','js/command.js','js/deployment.js','js/force-registry.js','js/liveries.js','js/ground-vehicles.js','assets/images/ground/scouter/chassis.png']) {
    const url = scope+path+'?v=2.20.1';
    assert.match(cached.get(url).integrity,/^sha256-/);
    let pending;
    listeners.fetch({request:{url,method:'GET',mode:'cors'},respondWith:promise=>{pending=promise;}});
    assert.equal((await pending).url,cached.get(url).url);
    let oldIntercepted = false;
    listeners.fetch({request:{url:scope+path+'?v=2.15.3.2.1',method:'GET'},
      respondWith(){oldIntercepted=true;}});
    assert.equal(oldIntercepted,false);
  }
  const lazyURL=scope+lazyPath+'?v=2.20.1';
  assert.equal(cached.has(lazyURL),false);
  async function requestArt(){
    let pending;
    listeners.fetch({request:{url:lazyURL,method:'GET',mode:'cors'},
      respondWith:promise=>{pending=promise;}});
    return (await pending).text();
  }
  assert.equal(await requestArt(),'authored panorama');
  online=false;
  assert.equal(await requestArt(),'authored panorama');
  assert.equal(network,1);
  assert.equal(deleted.length,0,'install leaves previous cache available');
  await new Promise(resolve=>listeners.activate({waitUntil:promise=>promise.then(resolve)}));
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
  console.log('Title gating, controller start, focus restoration and mocked offline upgrade passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});

