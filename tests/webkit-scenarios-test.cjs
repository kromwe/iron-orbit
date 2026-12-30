'use strict';

const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {isConfirmedCrash,runWebKitScenario} = require('./webkit-scenarios.cjs');

const closed = () => new Error('page.evaluate: Target page, context or browser has been closed');
const crash = {type:'page-crash'};

function fixture() {
  const launches=[];
  const engine={
    async launchServer() {
      const server=new EventEmitter();
      const child={pid:0,exitCode:null,signalCode:null};
      Object.assign(server,{process:()=>child,wsEndpoint:()=>String(launches.length),
        async close(){server.closed=true;server.emit('close',0,null);},
        async kill(){server.killed=true;}});
      launches.push(server);
      return server;
    },
    async connect(endpoint) {
      const server=launches[Number(endpoint)-1];
      const browser=new EventEmitter();
      const context=new EventEmitter();
      const page=Object.assign(new EventEmitter(),{viewportSize:()=>({width:1280,height:800}),url:()=>'/',
        context:()=>context,
        async close(){if(page.closeError)throw page.closeError;page.emit('close');}});
      Object.assign(context,{pages:()=>[page],newPage:async()=>page,async close(){context.emit('close');}});
      Object.assign(browser,{newContext:async()=>context,newPage:async()=>page,
        async close(){browser.closed=true;context.emit('close');browser.emit('disconnected');}});
      server.browser=browser;
      return browser;
    }
  };
  return {launches,engine};
}

(async()=>{
  const output=fs.mkdtempSync(path.join(os.tmpdir(),'iron-orbit-webkit-'));
  try{
    assert.equal(isConfirmedCrash(closed(),null,[]),false);
    assert.equal(isConfirmedCrash(closed(),crash,['Real application error']),false);
    assert.equal(isConfirmedCrash(Object.assign(closed(),{name:'TimeoutError'}),crash,[]),false);
    assert.equal(isConfirmedCrash(new Error('Could not read the battle state',{cause:closed()}),crash,[]),true);
    assert.equal(isConfirmedCrash(new Error('Diagnostics found a closed target',{cause:Object.assign(closed(),{name:'TimeoutError'})}),crash,[]),false);
    assert.equal(isConfirmedCrash(new Error('wrapper',{cause:new assert.AssertionError({message:closed().message})}),crash,[]),false);
    const success=fixture();
    const file=path.join(output,'evidence.png');
    await runWebKitScenario(success.engine,output,'one-crash',async browser=>{
      const page=await browser.newPage();
      fs.writeFileSync(file,String(success.launches.length));
      if(success.launches.length===1){page.emit('crash');throw closed();}
    });
    assert.equal(success.launches.length,2);
    assert.ok(success.launches.every(server=>server.closed&&server.browser.closed));
    const evidence=path.join(output,'webkit-diagnostics','one-crash');
    assert.equal(fs.readFileSync(path.join(evidence,'attempt-1-artifacts/evidence.png'),'utf8'),'1');
    assert.equal(fs.readFileSync(file,'utf8'),'2');
    const report=JSON.parse(fs.readFileSync(path.join(evidence,'attempt-1.json'),'utf8'));
    assert.equal(report.retry,true);
    assert.equal(report.failure.type,'page-crash');
    assert.ok(report.events.some(event=>event.kind==='browser-exit'&&event.closing));
    assert.ok(report.samples.some(sample=>sample.label==='after-close'));
    const exit=fixture();
    await runWebKitScenario(exit.engine,output,'browser-exit',async()=>{
      if(exit.launches.length===1){
        exit.launches[0].emit('close',null,'SIGKILL');
        throw closed();
      }
    });
    assert.equal(exit.launches.length,2);
    assert.ok(exit.launches.every(server=>server.closed&&server.browser.closed));
    const broken=fixture();
    await assert.rejects(runWebKitScenario(broken.engine,output,'persistent-crash',async browser=>{
      const page=await browser.newPage();
      page.emit('crash');
      throw closed();
    }),/has been closed/);
    assert.equal(broken.launches.length,2);
    assert.ok(broken.launches.every(server=>server.closed));
    const assertion=fixture();
    await assert.rejects(runWebKitScenario(assertion.engine,output,'assertion-failure',async browser=>{
      const page=await browser.newPage();
      try{
        page.emit('crash');
        assert.fail('Target page, context or browser has been closed');
      }finally{
        page.closeError=closed();
        await page.close();
      }
    }),{code:'ERR_ASSERTION'});
    assert.equal(assertion.launches.length,1);
    assert.equal(assertion.launches[0].closed,true);
    const unknown=fixture();
    await assert.rejects(runWebKitScenario(unknown.engine,output,'unconfirmed-close',async()=>{throw closed();}),/closed/);
    assert.equal(unknown.launches.length,1);
    assert.equal(unknown.launches[0].closed,true);
    const stuck=fixture();
    await runWebKitScenario(stuck.engine,output,'hung-close',async()=>{
      stuck.launches[0].close=()=>new Promise(()=>{});
    },{closeMs:25});
    assert.equal(stuck.launches.length,1);
    assert.equal(stuck.launches[0].killed,true);
    const stuckReport=JSON.parse(fs.readFileSync(path.join(output,'webkit-diagnostics/hung-close/attempt-1.json'),'utf8'));
    assert.ok(stuckReport.events.some(event=>event.kind==='browser-force-stopped'));
    const unableToClose=fixture();
    await assert.rejects(runWebKitScenario(unableToClose.engine,output,'failed-close',async()=>{
      const server=unableToClose.launches[0];
      server.close=async()=>{throw Error('Graceful close error');};
      server.kill=async()=>{throw Error('Force stop error');};
    }),/WebKit could not be shut down/);
    assert.equal(unableToClose.launches.length,1);
    console.log('WebKit retries only confirmed crashes once, preserves first-attempt artifacts, and closes both attempts.');
  }finally{fs.rmSync(output,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
