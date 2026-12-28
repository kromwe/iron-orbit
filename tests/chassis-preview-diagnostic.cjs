'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium,webkit}=require('playwright');
const environmentPack=process.env.IRON_ORBIT_ENVIRONMENT_PACK==='1';
const expansionOnly=process.env.IRON_ORBIT_EXPANSION_ONLY==='1';
const catalogOnly=process.env.IRON_ORBIT_ENVIRONMENT_CATALOG==='1';
const root=path.resolve(__dirname,'..');
const output=process.env.IRON_ORBIT_SCREENSHOT_DIR||path.join(root,'test-artifacts','emergency-resupply');
fs.mkdirSync(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.wav':'audio/wav','.flac':'audio/flac','.webmanifest':'application/manifest+json'};
let serverOffline=false;
const server=http.createServer((req,res)=>{
  if(serverOffline){req.socket.destroy();return;}
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.stat(file,(err,stat)=>{
    if(err||!stat.isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
    fs.createReadStream(file).pipe(res);
  });
});

async function exerciseHolographicArtwork(page) {
  const proof=await page.evaluate(async()=>{
    const statuses=['operational','damaged','destroyed','stage-25','stage-50'];
    const sheet=document.createElement('canvas');
    sheet.width=1200;sheet.height=850;
    const ctx=sheet.getContext('2d');
    ctx.fillStyle='#0c1b29';
    ctx.fillRect(0,0,sheet.width,sheet.height);
    const metrics=[];
    for(const [t,chassis] of types.entries()){
      const row=[];
      for(const [i,status] of statuses.entries()){
        const preview=briefingChassisArtwork(t,status==='damaged'?2:0,status,true);
        await preview.artworkReady;
        const {data}=preview.getContext('2d').getImageData(0,0,preview.width,preview.height);
        let first=preview.height,last=-1;
        for(let y=0;y<preview.height;y++)for(let x=0;x<preview.width;x++){
          if(data[(y*preview.width+x)*4+3]<80)continue;
          first=Math.min(first,y);last=y;
        }
        row.push({height:last-first+1,baseline:preview.height-last});
        const x=i*225+75, y=t*134+30;
        ctx.drawImage(preview,x,y,224,120);
        ctx.strokeStyle='#3a677a';
        ctx.beginPath();ctx.moveTo(x+12,y+118);ctx.lineTo(x+211,y+118);ctx.stroke();
        if(t===0){
          ctx.font='bold 16px system-ui';ctx.fillStyle='#9bdcf1';
          ctx.fillText(status.replace('stage-','Reconstruction '),x+24,21);
        }
      }
      ctx.font='bold 14px system-ui';ctx.fillStyle='#d6eaff';
      ctx.fillText(chassis[0].split(' ').slice(1).join(' '),12,102+t*134);
      metrics.push(row);
    }
    return {metrics,png:sheet.toDataURL('image/png').split(',')[1],preview:sheet.toDataURL('image/jpeg',.52).split(',')[1]};
  });
  for(const [t,row] of proof.metrics.entries()){
    assert.ok(row.every(state=>state.height>0&&state.baseline>=2&&state.baseline<=12),JSON.stringify({t,row}));
    assert.ok(row[2].height<row[0].height*.65,'Collapsed height for seat '+t);
    assert.ok(Math.abs(row[1].height-row[0].height)<=6,'Damage preserves standing height for seat '+t);
    assert.ok([row[3],row[4]].every(stage=>Math.abs(stage.height-row[0].height)<=8),'Reconstruction shares standing scale for seat '+t);
  }
  fs.writeFileSync(path.join(output,'holographic-chassis-comparison.png'),Buffer.from(proof.png,'base64'));
  for(const [index,chunk] of proof.preview.match(/.{1,8000}/g).entries())
    console.log('CHASSIS-SCALE '+index+' '+chunk);
}

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
    await page.locator('#titleStart').click();
    await page.evaluate(async()=>{
      await loadCampaignSectorLibrary();
      newCampaign();
      selectCampaignSector(campaignGalaxy.sectors.find(sector=>sector.id==='frontier-defense'));
      const mission=campaign.sector.missions.find(mission=>mission.id.endsWith('/infrastructure'));
      const planet=campaign.sector.planets.find(planet=>planet.id===mission.planetId);
      strategySystem=planet.systemId;
      strategyPlanet=planet.id;
      strategyMission=mission.id;
      delete campaign.progression;
      campaign.lostChassis=[1];
      openSectorMap('briefing');
    });
    await exerciseHolographicArtwork(page);
    const card=page.locator('#briefingChassis [data-chassis="4"]');
    await card.focus();
    await card.locator('canvas[data-art-ready]').waitFor();
    const screenshot=await card.screenshot({path:path.join(output,'shiverveil-briefing.png')});
    for(const [index,chunk] of screenshot.toString('base64').match(/.{1,8000}/g).entries())
      console.log('SHIVERVEIL '+index+' '+chunk);
  }finally{
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
