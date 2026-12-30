'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {inspect} = require('node:util');

function read(file) {
  try { return fs.readFileSync(file, 'utf8').trim(); }
  catch { return undefined; } // Process exited, or this host does not expose /proc.
}

function processesBelow(root) {
  const processes = [];
  const pending = root ? [root] : [];
  for (const pid of pending) {
    const status = read('/proc/' + pid + '/status');
    if (!status) continue;
    const value = name => status.match(new RegExp('^' + name + ':\\s+([^\\n]+)', 'm'))?.[1].trim();
    processes.push({pid, name:value('Name'), rssKiB:Number.parseInt(value('VmRSS'),10)||0,
      sharedKiB:Number.parseInt(value('RssShmem'),10)||0});
    const children = read('/proc/' + pid + '/task/' + pid + '/children');
    if (children) pending.push(...children.split(/\s+/).map(Number));
  }
  return processes;
}

function linuxSnapshot() {
  if (process.platform !== 'linux') return undefined;
  const cgroup = '/sys/fs/cgroup/memory.';
  let sharedMemory;
  try {
    const stats = fs.statfsSync('/dev/shm');
    sharedMemory = {availableBytes:stats.bavail*stats.bsize, capacityBytes:stats.blocks*stats.bsize};
  } catch {} // /dev/shm may not be mounted on a local runner.
  return {currentBytes:read(cgroup+'current'), peakBytes:read(cgroup+'peak'), limitBytes:read(cgroup+'max'),
    events:read(cgroup+'events'), sharedMemory};
}

function isConfirmedCrash(error, failure, pageErrors) {
  if (!failure || pageErrors.length) return false;
  let closedTarget=false;
  for (let cause = error; cause; cause = cause.cause) {
    if (cause.code === 'ERR_ASSERTION' || ['AssertionError','TimeoutError'].includes(cause.name)) return false;
    closedTarget ||= /Target crashed|Target page, context or browser has been closed|Browser (?:closed|disconnected)/i.test(cause.message);
  }
  return closedTarget;
}

const evidenceName = name => name.replace(/[^a-z0-9-]+/gi, '-');

function artifactFiles(output) {
  return new Map(fs.readdirSync(output,{withFileTypes:true}).filter(file=>file.isFile())
    .map(file=>[file.name,fs.statSync(path.join(output,file.name)).mtimeMs]));
}

function preserveArtifacts(output, destination, before) {
  for (const [name,mtime] of artifactFiles(output)) {
    if (before.get(name) !== mtime) fs.copyFileSync(path.join(output,name),path.join(destination,name));
  }
}

function safeRecord(action) {
  try { return action(); }
  catch (error) { console.warn('WebKit diagnostic could not be written: '+error.message); }
}

async function closeWithDeadline(close,label,limit) {
  let timer;
  try {
    await Promise.race([
      close(),
      new Promise((_resolve,reject)=>{
        timer=setTimeout(()=>reject(new Error(label+' did not close within '+limit+' ms')),limit);
      })
    ]);
  } finally { clearTimeout(timer); }
}

async function runWebKitScenario(engine, output, name, action, {sampleMs=4000,closeMs=10000}={}) {
  const directory = path.join(output,'webkit-diagnostics',evidenceName(name));
  for (let attempt=1; attempt<=2; attempt++) {
    const started = Date.now();
    const events = [],samples = [],resources = [],pageErrors = [],cleanupErrors = [];
    const before = artifactFiles(output);
    const record = (kind,detail={}) => events.push({ms:Date.now()-started,kind,...detail});
    let server,browser,browserProcess,timer,failure,error,result,closing=false;
    const stderr = [];
    const captureMemory = label => {
      const processes = processesBelow(browserProcess?.pid);
      samples.push({ms:Date.now()-started,label,node:process.memoryUsage(),hostFreeBytes:os.freemem(),
        linux:linuxSnapshot(),processes,browserRssKiB:processes.reduce((sum,entry)=>sum+entry.rssKiB,0)});
    };
    // Scenario finally blocks may close an already-crashed page. Preserve the
    // original operation error instead of replacing an assertion with a close error.
    const observeClose = (target,kind) => {
      const close=target.close.bind(target);
      target.close=async options=>{
        try { await closeWithDeadline(()=>close(options),kind,closeMs); }
        catch (error) {
          cleanupErrors.push(error);
          record(kind+'-close-error',{message:error.message});
        }
      };
    };
    const observedPages = new WeakSet();
    const watchPage = page => {
      if(observedPages.has(page))return;
      observedPages.add(page);
      observeClose(page,'page');
      record('page-open',{viewport:page.viewportSize()});
      page.on('crash',()=>{
        failure ??= {type:'page-crash',url:page.url(),viewport:page.viewportSize()};
        record('page-crash',failure);
        captureMemory('page-crash');
      });
      page.on('close',()=>record('page-close',{url:page.url(),closing}));
      page.on('pageerror',error=>{
        pageErrors.push(error.message);
        record('page-error',{message:error.message});
      });
    };
    const snapshot = async (page,label) => {
      captureMemory(label);
      const art = await page.evaluate(()=>{
        const canvases=[...document.querySelectorAll('canvas')];
        return {canvasCount:canvases.length, canvasPixels:canvases.reduce((sum,c)=>sum+c.width*c.height,0),
          imageCacheBytes:typeof imageCacheBytes==='number'?imageCacheBytes:undefined,
          images:typeof imageLoads==='undefined'?undefined:imageLoads.size,
          liveryCache:typeof liveryCacheStats==='function'?liveryCacheStats():undefined};
      });
      resources.push({label,...art});
    };
    try {
      captureMemory('before-launch');
      server=await engine.launchServer({headless:true});
      browserProcess=server.process();
      browserProcess.stderr?.on('data',chunk=>{
        stderr.push(chunk.toString().slice(-4000));
        if(stderr.length>40)stderr.shift();
      });
      server.on('close',(code,signal)=>{
        record('browser-exit',{code,signal,closing});
        if(!closing&&(signal||Number.isInteger(code)&&code!==0))failure??={type:'browser-exit',code,signal};
      });
      browser=await engine.connect(server.wsEndpoint());
      browser.on('disconnected',()=>record('browser-disconnected',{closing}));
      const contexts = new WeakSet();
      const watchContext = context => {
        if(contexts.has(context))return;
        contexts.add(context);
        observeClose(context,'context');
        record('context-open');
        context.on('page',watchPage);
        context.on('close',()=>record('context-close',{closing}));
        for(const page of context.pages())watchPage(page);
      };
      const newContext=browser.newContext.bind(browser),newPage=browser.newPage.bind(browser);
      browser.newContext=async options=>{
        const context=await newContext(options);
        watchContext(context);
        return context;
      };
      browser.newPage=async options=>{
        const page=await newPage(options);
        watchContext(page.context());
        watchPage(page);
        return page;
      };
      captureMemory('browser-ready');
      timer=setInterval(()=>captureMemory('running'),sampleMs);
      console.log('WebKit scenario '+name+' attempt '+attempt+' started');
      result=await action(browser,snapshot);
      if(cleanupErrors.length)throw cleanupErrors[0];
    } catch (cause) {
      error=cause;
      // The protocol can report a closed target just before Playwright emits
      // the crash or process-exit event. A generic closed-target error is not evidence.
      if(!failure&&/closed|crashed/i.test(error.message))
        await new Promise(resolve=>setTimeout(resolve,120));
      if(!failure&&(browserProcess?.signalCode||Number.isInteger(browserProcess?.exitCode)&&browserProcess.exitCode!==0))
        failure={type:'browser-exit',code:browserProcess.exitCode,signal:browserProcess.signalCode};
      captureMemory('failure');
    } finally {
      clearInterval(timer);
      closing=true;
      try {
        if(browser)await closeWithDeadline(()=>browser.close(),'WebKit connection',closeMs);
        if(server)await closeWithDeadline(()=>server.close(),'WebKit process',closeMs);
      } catch (cause) {
        record('close-error',{message:cause.message});
        try {
          await closeWithDeadline(()=>server.kill(),'WebKit force-stop',closeMs);
          record('browser-force-stopped');
          console.warn('Force-stopped WebKit after '+name+': '+cause.message);
        } catch (killError) {
          record('kill-error',{message:killError.message});
          error??=new AggregateError([cause,killError],'WebKit could not be shut down');
        }
      }
      captureMemory('after-close');
    }
    const retry=attempt===1&&error&&isConfirmedCrash(error,failure,pageErrors);
    const errorDetails=error&&inspect(error,{depth:4});
    const peak=samples.reduce((max,sample)=>Math.max(max,sample.browserRssKiB),0);
    console.log('WebKit scenario '+name+' attempt '+attempt+' '+(error?'failed':'passed')+
      ' in '+(Date.now()-started)+' ms, process-tree peak RSS '+peak+' KiB'+
      (failure?' '+JSON.stringify(failure):''));
    safeRecord(()=>{
      fs.mkdirSync(directory,{recursive:true});
      fs.writeFileSync(path.join(directory,'attempt-'+attempt+'.json'),JSON.stringify({
        name,attempt,failure,error:errorDetails,retry:Boolean(retry),events,samples,resources,stderr
      },null,2));
      if(error){
        const destination=path.join(directory,'attempt-'+attempt+'-artifacts');
        fs.mkdirSync(destination,{recursive:true});
        preserveArtifacts(output,destination,before);
      }
    });
    if(!error)return result;
    if(!retry)throw error;
    console.warn('Retrying '+name+' once in a fresh WebKit process after '+failure.type+'.\n'+errorDetails);
  }
}

module.exports={runWebKitScenario,isConfirmedCrash};
