'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({assert});
for(const name of ['config','force-registry','liveries']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8'),context);
}
vm.runInContext(`
  const baseline=phase3Forces.factions;
  const synthetic=Array.from({length:120},(_,i)=>({
    ...baseline[i%4],id:'sector-test-'+i,name:'Sector Test '+i,
    appearance:{...baseline[i%4].appearance,code:'S'+i}
  }));
  const registry=createForceRegistry({factions:synthetic,units:enemyUnitDesigns,defaultRelationship:'hostile'});
  assert.equal(registry.factions.length,120);
  assert.equal(registry.relationship('sector-test-10','sector-test-119'),'hostile');
  assert.equal(registry.faction('sector-test-119').appearance.code,'S119');
  assert.equal(encounterFactions(8,6,()=>.01,registry).length,2);
  assert.equal(encounterFactions(2,6,()=>.01,registry).length,1);
  assert.equal(encounterFactions(8,6,()=>.01,registry,['sector-test-119'])[0],'sector-test-119');
  assert.equal(factionContrastIssues(phase3Forces,{home:baseline.map(f=>f.id)}).length,0);
  assert.equal(factionContrastIssues(registry,{home:['sector-test-0','sector-test-4']}).length,1);
  assert.equal(factionContrastIssues(registry,{outer:['sector-test-0','sector-test-1']}).length,0);
  assert.equal(new Set(baseline.map(f=>liveryInsignias[f.insignia.simplified])).size,4);

  let draws=0, reflections=0;
  const target={
    drawImage(){draws++},getTransform(){return {a:-1,d:1,b:0,c:0}},
    save(){},restore(){},translate(){},scale(x){if(x===-1)reflections++}
  };
  globalThis.Path2D=class {};
  globalThis.document={createElement:()=>({
    getContext(){return {
      drawImage(){},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4).fill(225)}},
      putImageData(){},fillRect(){},strokeRect(){},save(){},translate(){},scale(){},
      fill(){},stroke(){},restore(){},fillText(){}
    }}
  })};
  const source={width:384,height:192};
  paintFactionLayer(target,source,'hull',0,0);
  assert.equal(draws,1);
  assert.equal(liveryCacheStats().builds,0);
  withFactionLivery(baseline[0].id,()=>{
    paintFactionLayer(target,source,'hull',0,0);
    paintFactionLayer(target,source,'hull',10,20);
  });
  assert.equal(reflections,2);
  assert.equal(liveryCacheStats().builds,1);
  for(const faction of registry.factions)liveryOverlay(source,[0,0,384,192],'hull',faction);
  assert.ok(liveryCacheStats().bytes<=liveryCacheStats().limit);
  assert.ok(liveryCacheStats().entries<registry.factions.length);
  assert.equal(liveryCacheStats().builds,121);
  assert.throws(()=>withFactionLivery(baseline[0].id,()=>{throw Error('render failed')}),/render failed/);
  assert.equal(liveryIdentity,null);
`,context);
console.log('120 faction records, bounded lazy caching, sector contrast, original player art path and mirrored badges passed.');
