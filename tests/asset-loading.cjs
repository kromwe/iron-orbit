'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const started=[];
class Image {
  set src(url){this.url=url;started.push(this);}
  succeed(){this.naturalWidth=64;this.naturalHeight=64;this.onload();}
  fail(){this.onerror();}
}
const context={Image,console,Error};
vm.runInNewContext(fs.readFileSync(__dirname+'/../js/asset-loading.js','utf8'),context);
const request=vm.runInContext('requestImageAsset',context);
(async()=>{
  for(let i=0;i<7;i++)request('/reserve-'+i,2);
  assert.equal(started.length,5);
  const selected=request('/current',0);
  assert.equal(request('/current',1),selected);
  started[0].succeed();
  assert.equal(started.at(-1).url,'/current');
  started.at(-1).fail();
  await assert.rejects(selected.ready,/Could not load/);
  const retry=request('/current',0);
  assert.notEqual(retry,selected);
  started[1].succeed();
  assert.equal(started.at(-1).url,'/current');
  started.at(-1).succeed();
  assert.equal(await retry.ready,retry.image);
  await verifyWorkerReadWhileStoring();
  console.log('Bounded image loading, priority, retries, and verified content delivery during a cache write passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});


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
