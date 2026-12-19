'use strict';

const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {portraitToOrbital}=require('../docs/design/orbital-art-pack-01.json');

const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file));
const worker=read('sw.js').toString();
const context=vm.createContext({assert,URLSearchParams,location:{search:''},portraitToOrbital});
for(const file of ['environment-catalog','config','campaign-content','strategic-chart','sector-campaign'])
  vm.runInContext(read('js/'+file+'.js').toString(),context,{filename:file});

assert.equal(Object.keys(portraitToOrbital).length,20);
assert.equal(Object.keys(portraitToOrbital).filter(id=>id.startsWith('moon-')).length,4);
const originals=JSON.parse(read('docs/design/galactic-interface-art-pack-01.json')).assets;
assert.deepEqual(Object.keys(portraitToOrbital).sort(),
  originals.filter(asset=>['planet','moon'].includes(asset.kind)).map(asset=>asset.id).sort());
assert.equal(fs.readdirSync(path.join(root,'assets/images/strategic/orbital')).length,20);
for(const record of Object.values(portraitToOrbital)){
  const src='assets/images/strategic/'+record.registryPath;
  const image=read(src);
  assert.equal(image.subarray(8,12).toString(),'WEBP',src);
  assert.equal(image.length,record.runtimeBytes,src);
  assert.equal(createHash('sha256').update(image).digest('hex'),record.sha256,src);
  const original=read(record.sourcePortraitPath);
  const blob=createHash('sha1').update('blob '+original.length+'\0').update(original).digest('hex');
  assert.equal(blob,record.sourcePortraitGitBlob,record.sourcePortraitPath);
  assert.ok(worker.includes("'./"+src+"': 'sha256-"+Buffer.from(record.sha256,'hex').toString('base64')+"'"));
  assert.ok(!worker.slice(0,worker.indexOf('const CHECKED_FILES')).includes(src),src+' must stay out of startup assets');
}

vm.runInContext(`
for(const [portrait,record] of Object.entries(portraitToOrbital)){
  const registered=strategicOrbitalArt[portrait];
  assert.equal(strategicArtFiles[registered.assetId],record.registryPath);
  assert.equal(registered.width,record.nativeWidth);
  assert.equal(registered.height,record.nativeHeight);
  assert.equal(JSON.stringify(registered.landmarks),JSON.stringify(record.landmarks));
  const sector={id:'test'}, planet={id:'legacy/unchanged',
    kind:portrait.startsWith('moon-')?'moon':'planet',
    operations:{sites:{'mission/0':{x:21,y:22}},orientation:'above'}};
  const visual={seed:1729,portrait:planet.kind==='moon'?'lunar-gray':portrait,
    moonPortrait:planet.kind==='moon'?portrait:undefined};
  const missions=Array.from({length:8},(_,i)=>({id:'mission/'+i,title:'Settlement '+i}));
  const original=strategyPlanetGeography(sector,planet,missions,visual);
  assert.equal(original.view,registered);
  assert.ok(original.sites.every(site=>registered.landmarks.some(([u,v])=>site.u===u&&site.v===v)));
  assert.equal(new Set(original.sites.map(site=>site.u+','+site.v)).size,8);
  assert.deepEqual(strategyPlanetGeography(sector,JSON.parse(JSON.stringify(planet)),missions,visual),original);
  planet.operations.background='galaxy';
  planet.operations.portrait='not-registered';
  assert.equal(strategyPlanetGeography(sector,planet,missions,visual).view,registered);
  planet.operations.background='orbital-moon-gray';
  assert.equal(strategyPlanetGeography(sector,planet,missions,visual).view.assetId,'orbital-moon-gray');
  for(const [w,h] of [[1280,800],[1280,720],[1112,834],[1024,768],[1920,1080]]){
    const crop=strategyOrbitalCover(registered,w,h);
    assert.ok(crop.width>=w-.01&&crop.height>=h-.01);
    assert.ok(Math.abs(crop.x+(crop.width-w)/2)<1e-7&&Math.abs(crop.y+(crop.height-h)/2)<1e-7);
    assert.ok(original.sites.every(site=>{
      const x=crop.x+crop.width*site.u,y=crop.y+crop.height*site.v;
      return x>=22&&x<=w-22&&y>=22&&y<=h-22;
    }),portrait+' '+w+'x'+h);
  }
}
const focused={x:90,y:90,available:true,visualRadius:26};
const distant={x:200,y:200,available:true,visualRadius:26};
assert.equal(strategySelectionScale(focused,[focused,distant],[]),1.225);
const nearby={x:149,y:90,available:true,visualRadius:26};
const ratio=strategySelectionScale(focused,[focused,nearby],[]);
assert.ok(ratio>=1&&ratio<1.225);
assert.ok(ratio*52<=Math.hypot(focused.x-nearby.x,focused.y-nearby.y)-2+1e-9);
assert.equal(strategySelectionScale({...focused,available:false},[],[]),1);
assert.equal(strategyPlanetGeography({}, {id:'unmapped'}, [], {}).view,undefined);
`,context);
console.log('Twenty native WebPs match approved bytes and portraits. Covered cache registration, saved site identity, overrides and eight-source placement at five sizes.');
