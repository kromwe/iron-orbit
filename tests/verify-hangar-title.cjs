const assert = require('node:assert/strict');
const {chromium} = require('playwright');
(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--no-sandbox']});
try {
const page=await browser.newPage({serviceWorkers:'block'});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.goto('http://localhost:8122/iron-orbit/index.html');
await page.waitForFunction(()=>battleArtReady);
for(const [width,height] of [[1280,800],[1280,720],[1112,834],[1024,768]]) {
 await page.setViewportSize({width,height});
 await page.waitForFunction(()=>[...document.querySelectorAll('.title-surface i')].some(node=>node.getAnimations().length),null,{timeout:5000});
 assert.ok(await page.evaluate(()=>document.querySelector('.title-surface').parentElement.classList.contains('title-space')));
 console.log('Animated title surface at '+width+'x'+height);
}
const samples=await page.evaluate(async()=>{
 const bursts=[...document.querySelectorAll('.title-surface i')];
 const points=new Set();
 let max=0;
 for(let i=0;i<22;i++){
   const active=bursts.filter(node=>node.getAnimations().length);
   max=Math.max(max,active.length);
   for(const node of active) points.add(node.style.left+' '+node.style.top);
   await new Promise(resolve=>setTimeout(resolve,250));
 }
 return {points:points.size,max};
});
assert.ok(samples.points>=2 && samples.max<=5,JSON.stringify(samples));
await page.evaluate(()=>{$('titleScreen').hidden=true;showCommandScreen('commandChassis');});
for(const [width,height] of [[1280,800],[1280,720],[1112,834],[1024,768]]) {
 await page.setViewportSize({width,height});
 for(let t=0;t<6;t++) {
   const result=await page.evaluate(t=>{
     $('chassis').value=t;refreshHangar();
     const expected=chassisWeaponSlots[t].map(slot=>{
       const [name,damage,,ammo,cat]=arsenal({t})[slot];
       const count=weaponProjectileCount(cat);
       return name+' · '+damage+' DMG'+(count>1?' × '+count:'')+' · '+(slot?ammo+'/'+ammo:'Unlimited');
     });
     const rows=[...$('hangarLoadout').children];
     const deploy=$('new').getBoundingClientRect();
     return {expected,actual:rows.map(row=>row.textContent),symbols:new Set(rows.map(row=>row.querySelector('svg')?.innerHTML)).size,
       fits:rows.every(row=>{const r=row.getBoundingClientRect();return r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&row.scrollWidth<=row.clientWidth+1;}),
       deploy:deploy.bottom<=innerHeight};
   },t);
   assert.deepEqual(result.actual,result.expected);assert.equal(result.symbols,5);assert.ok(result.fits&&result.deploy,JSON.stringify({width,height,t,result}));
 }
 console.log('Six hangar loadouts, category symbols, ammo, damage and bounds at '+width+'x'+height);
}
await page.evaluate(()=>deploy(false,'campaign'));
await page.waitForFunction(()=>inMatch && !$('fire').disabled);
await page.evaluate(()=>{
 for(let t=0;t<6;t++) {
   units[0].t=t;units[0].ammo=arsenal(units[0]).map(w=>w[3]);sync(0);
   const cards=[...$('weaponCards').querySelectorAll('.weaponCard')];
   const names=cards.map(card=>card.querySelector('strong').textContent);
   const counts=cards.map(card=>card.querySelector('b').textContent);
   if(names.join('|')!==chassisWeaponSlots[t].map(slot=>gun(units[0],slot)[0]).join('|') || counts.join('|')!=='∞|2/2|2/2|2/2|1/1')
     throw Error('Combat categories or capacity do not match for chassis '+t);
 }
 units[0].t=1;units[0].ammo=[999,2,2,0,1];sync(0);
 if(!saveCheckpoint()) throw Error('Checkpoint save failed');
 units[0].ammo[3]=2;
 if(!restore() || units[0].ammo[3]!==0) throw Error('Spent Inferno Shell was replenished');
});
console.log('Combat categories and capacities for all chassis and spent Inferno Shell checkpoint passed.');
assert.deepEqual(errors,[]);
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
