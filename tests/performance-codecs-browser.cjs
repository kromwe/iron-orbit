'use strict';
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');

const directory=process.env.IRON_ORBIT_CODEC_DIR;
const probes=['main-theme','highlands','lunar','urban','volcanic','announcements'];
const mime={flac:'audio/flac',opus:'audio/ogg'};
const server=http.createServer((request,response)=>{
  const name=new URL(request.url,'http://localhost').pathname.slice(1);
  if(!name)return response.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Audio codec probe</title>');
  const [stem,codec]=name.split('.');
  if(!probes.includes(stem)||!Object.hasOwn(mime,codec))return response.writeHead(404).end();
  const file=path.join(directory,name);
  response.writeHead(200,{'Content-Type':mime[codec],'Content-Length':fs.statSync(file).size});
  fs.createReadStream(file).pipe(response);
});

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  for(const [name,engine] of Object.entries({chromium,webkit})){
    const browser=await engine.launch();
    try{
      const page=await browser.newPage();
      await page.goto('http://127.0.0.1:'+server.address().port+'/');
      const result=await page.evaluate(async probes=>{
        const context=new AudioContext();
        const result=[];
        for(const stem of probes)for(const codec of ['flac','opus']){
          const response=await fetch(stem+'.'+codec);
          if(!response.ok)throw Error('Codec sample request failed');
          const bytes=await response.arrayBuffer(),start=performance.now();
          try{
            const audio=await context.decodeAudioData(bytes);
            result.push({stem,codec,seconds:audio.duration,channels:audio.numberOfChannels,
              ms:performance.now()-start,audible:audio.getChannelData(0).some(n=>Math.abs(n)>.005)});
          }catch(error){result.push({stem,codec,error:error.message});}
        }
        await context.close();
        return result;
      },probes);
      console.log('CODEC '+JSON.stringify({name,result}));
    }finally{await browser.close();}
  }
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
