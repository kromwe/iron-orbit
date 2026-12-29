'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const started=[];
class Image {
  set src(url){this.url=url;started.push({image:this,url,success:this.onload,failure:this.onerror});}
  removeAttribute(){this.url=undefined;}
}
const timers=new Map();
let now=0,timerId=0;
function advance(ms){
  const target=now+ms;
  for(;;){
    const next=[...timers.entries()].sort((a,b)=>a[1].time-b[1].time)[0];
    if(!next||next[1].time>target)break;
    const [id,{time,callback}]=next;
    now=time;timers.delete(id);callback();
  }
  now=target;
}
const context={Image,console,Error,
  setTimeout:(callback,ms)=>{timers.set(++timerId,{time:now+ms,callback});return timerId;},
  clearTimeout:id=>timers.delete(id)};
vm.runInNewContext(fs.readFileSync(__dirname+'/../js/asset-loading.js','utf8'),context);
const run=code=>vm.runInContext(code,context);
const request=run('requestImageAsset');
const succeed=task=>{
  task.image.naturalWidth=64;task.image.naturalHeight=64;task.success();
};
(async()=>{
  const group=run('loadBattleAssetGroup')('retention-probe',()=>[Promise.resolve({decodedImage:true})]);
  assert.equal(await group,undefined,'Settled groups store readiness without retaining decoded results');
  assert.equal(run('battleAssetGroups.get("retention-probe")'),group);
  for(let i=0;i<7;i++)request('/reserve-'+i,2);
  assert.equal(started.length,5);
  const selected=request('/current',0);
  assert.equal(request('/current',1),selected);
  succeed(started[0]);
  assert.equal(started.at(-1).url,'/current');
  const stale=started.at(-1);
  stale.failure();
  assert.equal(started.at(-1).url,'/current');
  assert.equal(selected.attempts,2);
  stale.success();
  assert.equal(selected.settled,false,'a callback from an earlier attempt cannot settle its retry');
  started.at(-1).failure();
  await assert.rejects(selected.ready,/Could not load/);
  const retry=request('/current',0);
  if(started.at(-1).url!=='/current')succeed(started[1]);
  succeed(started.at(-1));
  assert.equal(await retry.ready,retry.image);

  const stalled=request('/never-answers',0);
  const later=request('/following-image',0);
  advance(35001);
  await assert.rejects(stalled.ready,/stalled|deadline/);
  await assert.rejects(later.ready,/stalled|deadline/);
  assert.equal(run('imageRequestsActive'),0);
  assert.equal(run('imageQueue.length'),0);
  assert.equal(timers.size,0,'no expired image retains a timer');
  const newMission=request('/ready-after-stall',0);
  succeed(started.at(-1));
  assert.equal(await newMission.ready,newMission.image);

  const image=new Image();
  const old=request('/removed-briefing',-1,image);
  const obsolete=started.at(-1);
  const next=request('/new-briefing',-1,image);
  await assert.rejects(old.ready,/replaced/);
  obsolete.failure();
  assert.equal(next.settled,false);
  succeed(started.at(-1));
  await next.ready;
  assert.equal(run('imageRequestsActive'),0);
  await verifyStalledSpriteRegistration();
  await verifyWorkerReadWhileStoring();
  await verifyWorkerReleasesStalledContent();
  console.log('Priority, bounded image retries, stale callbacks, queue expiry and service-worker request recovery passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});


async function verifyStalledSpriteRegistration(){
  let requests=0,aborted=false;
  context.AbortController=AbortController;
  context.fetch=(url,{signal})=>{
    requests++;
    if(requests===1)return new Promise((_,reject)=>{
      signal.addEventListener('abort',()=>{aborted=true;reject(Error('Transfer aborted'));});
    });
    return Promise.resolve({ok:true,json:()=>Promise.resolve({parts:{hull:1}})});
  };
  const load=run("loadBattleRegistration('/rig.json',0)");
  advance(6500);
  assert.equal((await load).parts.hull,1);
  assert.equal(requests,2);
  assert.equal(aborted,true);
  assert.equal(run('battleRegistrations.size'),0);
  assert.equal(timers.size,0);
}

async function verifyWorkerReadWhileStoring(){
  const scope='https://iron-orbit.example/';
  const handlers={};
  const cache=new Map();
  let finishWrite, startedWrite, networkRequests=0;
  const writing=new Promise(resolve=>{startedWrite=resolve;});
  const writeGate=new Promise(resolve=>{finishWrite=resolve;});
  const context={
    URL,Request,Response,
    self:{registration:{scope},addEventListener:(type,handler)=>{handlers[type]=handler;}},
    caches:{open:async()=>({
      match:async key=>cache.get(key)?.clone(),
      put:async(key,value)=>{
        startedWrite();
        await writeGate;
        cache.set(key,value.clone());
      }
    })},
    fetch:async request=>{
      networkRequests++;
      assert.match(request.integrity,/^sha256-/);
      return new Response('verified art');
    }
  };
  vm.runInNewContext(fs.readFileSync(__dirname+'/../sw.js','utf8'),context);
  const url=vm.runInContext('[...contentFiles.keys()][0]',context);
  const read=()=>{
    const event={request:new Request(url),waitUntil(task){this.background=task;},
      respondWith(task){this.response=task;}};
    handlers.fetch(event);
    return event;
  };
  const first=read();
  await writing;
  const second=read();
  const served=Promise.all([first.response,second.response]).then(responses=>Promise.all(responses.map(response=>response.text())));
  let timeout;
  try{
    const values=await Promise.race([served,new Promise((_,reject)=>{
      timeout=setTimeout(()=>reject(Error('The renderer waited for the cache write')),1000);
    })]);
    assert.deepEqual(values,['verified art','verified art']);
    assert.equal(cache.size,0);
    assert.equal(networkRequests,1);
  }finally{
    clearTimeout(timeout);
    finishWrite();
  }
  await Promise.all([first.background,second.background]);
  assert.equal(await (await read().response).text(),'verified art');
  assert.equal(networkRequests,1);
}

async function verifyWorkerReleasesStalledContent(){
  const scope='https://iron-orbit.example/';
  let calls=0,wasAborted=false;
  const context={URL,Request,Response,AbortController,
    setTimeout:(callback,ms)=>setTimeout(callback,Math.min(ms,15)),clearTimeout,
    self:{registration:{scope},addEventListener(){}},
    caches:{open:async()=>({match:async()=>null,put:async()=>{}})},
    fetch:request=>{
      calls++;
      if(calls===1)return new Promise((_,reject)=>{
        request.signal.addEventListener('abort',()=>{wasAborted=true;reject(Error('Network aborted'));});
      });
      return Promise.resolve(new Response('fresh verified artwork'));
    }};
  vm.runInNewContext(fs.readFileSync(__dirname+'/../sw.js','utf8'),context);
  const load=vm.runInContext('()=>loadContent([...contentFiles.keys()][0])',context);
  await assert.rejects(load(),/stalled|aborted/i);
  assert.equal(wasAborted,true);
  assert.equal(vm.runInContext('pendingContent.size',context),0);
  assert.equal(await (await load()).response.text(),'fresh verified artwork');
  assert.equal(calls,2);
}
