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
  const baseline=phase3Forces.factions.filter(faction=>!faction.commanded);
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
  assert.ok(baseline.every(f=>Object.hasOwn(liveryInsignias,f.insignia.simplified)));
  assert.equal(new Set(baseline.map(f=>liveryInsignias[f.insignia.simplified][0])).size,baseline.length);

  const luminance=hex=>factionRGB(hex).map(channel=>{
    const v=channel/255;
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  }).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
  assert.equal(new Set(baseline.map(f=>factionHudStyle(f.id).color)).size,baseline.length);
  for(const faction of baseline){
    const style=factionHudStyle(faction.id);
    assert.equal(style.code,faction.appearance.code);
    assert.ok((luminance(style.color)+.05)/(luminance('#311620')+.05)>=4.5);
  }
  assert.equal(factionHudStyle('unknown-faction'),null);

  const banner=new Uint8ClampedArray(100*100*4);
  for(let p=0;p<banner.length;p+=4)banner.set([143,37,43,255],p);
  banner.set([224,183,172,255],(44*100+50)*4);
  const restored=replacePrintedPigment(banner,100,100,50,44,'foundation');
  assert.ok(originalRedPaint(...restored.slice(0,3)));
  assert.equal(restored[3],.97,'even warm antialias pixels are reconstructed as the original fabric dye');
  assert.equal(onBannerFabric('foundation',.50,.44),true);
  assert.equal(onBannerFabric('foundation',.41,.44),false,'adjacent stone is excluded from banner dye');
  assert.equal(armorPigment(122,97,72),false,'warm bare steel is not a red armour surface');
  assert.equal(armorPigment(102,69,56),false,'a warm reflection is not red armour');
  assert.equal(armorPigment(218,51,32),true,'the recorded Spectre leg plate is red armour');
  const rgb=[157,37,45,255, 122,97,72,255, 224,137,14,255, 76,20,23,161];
  for(const faction of baseline){
    const data=Uint8ClampedArray.from(rgb);
    armorTexture({data},4,1,[0,0,4,1],'limb',faction,'hellfire',[],null);
    assert.deepEqual([...data.slice(4,12)],rgb.slice(4,12),'alloy and amber lamps retain their original pixels');
    assert.equal(data[15],161,'partially transparent material keeps source alpha');
    if(faction.id==='obsidian-syndicate')assert.ok(data[2]>data[0]&&data[14]>data[12]);
    if(faction.id==='helix-coalition')assert.ok(data[1]>data[0]&&data[13]>data[12]);
  }
  const testPigment=id=>{
    const data=new Uint8ClampedArray([190,67,54,255]);
    armorTexture({data},1,1,[0,0,1,1],'limb',phase3Forces.faction(id),'hellfire',[],null);
    return [...data.slice(0,3)].reduce((sum,channel)=>sum+channel,0);
  };
  assert.ok(testPigment('frontier-collective')-testPigment('local-militia')>120,'ivory paint is visibly lighter than militia drab');
  assert.equal(armorInsigniaRegistration('hellfire','hull',[638,425,319,425])[0][0],.304);
  assert.equal(armorInsigniaRegistration('juggernaut','hull',[65,260,263,237])[0][0],.902);
  const pigment=new Uint8ClampedArray(24*24*4);
  for(let p=0;p<pigment.length;p+=4)pigment.set([140,32,39,255],p);
  pigment.set([214,210,208,255],(12*24+12)*4);
  assert.ok(armorPigment(...repairArmorInsignia(pigment,24,24,12,12,[.52,.52,0,0,0,.15,.15])),
    'old insignia ink is reconstructed as armor pigment before the new stencil is applied');
  let draws=0, reflections=0, paths=0;
  const target={
    drawImage(){draws++},getTransform(){return {a:-1,d:1,b:0,c:0}},
    save(){},restore(){},translate(){},scale(x){if(x===-1)reflections++}
  };
  globalThis.Path2D=class {};
  globalThis.document={createElement:()=>({
    getContext(){return {
      drawImage(){},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4).fill(225)}},
      putImageData(){},clearRect(){},save(){},translate(){},rotate(){},scale(x){if(x<0)reflections++;},
      fill(){paths++;},stroke(){},restore(){},
      fillRect(){throw Error('Hardware insignias cannot use a rectangle');},
      strokeRect(){throw Error('Hardware insignias cannot use a border');},
      fillText(){throw Error('Hardware insignias cannot include lettering');}
    }}
  })};
  const source={width:384,height:192};
  paintFactionLayer(target,source,'hull',0,0);
  assert.equal(draws,1);
  assert.equal(liveryCacheStats().builds,0);
  withFactionLivery(baseline[0].id,()=>{
    paintFactionLayer(target,source,'hull',0,0);
    paintFactionLayer(target,source,'hull',10,20);
  },'stalker');
  assert.equal(draws,3,'painted sprites replace the original draw');
  assert.equal(reflections,1);
  assert.equal(paths,1,'mirrored draws reuse a cached stencil');
  assert.equal(liveryCacheStats().builds,1);
  for(const faction of registry.factions)liveryOverlay(source,[0,0,384,192],'hull',faction);
  assert.ok(liveryCacheStats().bytes<=liveryCacheStats().limit);
  assert.ok(liveryCacheStats().entries<registry.factions.length);
  assert.equal(liveryCacheStats().builds,121);
  assert.throws(()=>withFactionLivery(baseline[0].id,()=>{throw Error('render failed')}),/render failed/);
  assert.equal(liveryIdentity,null);
`,context);
console.log('120 faction records, bounded lazy caching, sector contrast, contrasting HUD colours, original player art path and mirrored painted insignias passed.');
