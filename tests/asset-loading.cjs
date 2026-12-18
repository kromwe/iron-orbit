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
  console.log('Bounded image loading, critical priority, deduplication, failure and retry passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
