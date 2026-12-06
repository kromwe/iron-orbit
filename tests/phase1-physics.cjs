const {existsSync, readFileSync}=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const assert=require('node:assert/strict');
function engine(root){
  const nodes={weapon:{value:'0'},diff:{value:'Medium'}};
  const storage=new Map();
  const c=vm.createContext({console, nodes, storage, performance, location:{search:""}, URLSearchParams, clearTimeout() {}, matchMedia:()=>({matches:false}), document:{getElementById:k=>nodes[k]??={classList:{remove(){}},style:{}}}, window:{}, setTimeout:cb=>{c.aiCallback=cb; return 1;}, localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)}});
  const evalIn=source=>vm.runInContext(source,c);
  for(const file of ['config','atmosphere','collision','terrain','combat','ai','rendering','storage']){
    const source = path.join(root, 'js', file + '.js');
    if (existsSync(source)) evalIn(readFileSync(source,'utf8'));
  }
  const mechDamage = path.join(root, 'js/mech-damage.js');
  if (existsSync(mechDamage)) evalIn(readFileSync(mechDamage, 'utf8'));
  evalIn(`const W=1100,H=510; let g;
    let terrain=Array(W).fill(400),units=[],turn=0,wind=0,gravity=.19,shots=[],particles=[],effects=[],damageLabels=[],busy=false,over=false,round=1,mode='local',biome='Highlands',token=0,notice='',supply=null,campaign=null,combatRound=1,inMatch=true,paused=false,acc=0,last=0;
    const $=id=>document.getElementById(id);
    function beep(){} function playWeaponSound(){} function sync(){} function clearResupplyNotice(){} function hitSupply(){return false} function interceptableSupply(){return null} function makeSupply(){return {state:'waiting'}} function showMatch(){}
    function mechAt(x,t,angle,power,ai=false){return {x,t,angle,power,ai,hp:types[t][1],max:types[t][1],ammo:arsenal({t}).map(w=>w[3]),credits:0}}
    function seedRandom(s){Math.random=()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/2**32);}
  `);
  return evalIn;
}
const baselineRoot = process.argv[2];
if (!baselineRoot) {
  console.error('Usage: node tests/phase1-physics.cjs /path/to/v2.8.4-checkout');
  process.exit(1);
}
const old = engine(baselineRoot);
const next = engine(path.resolve(__dirname, '..'));
// Ignore arena edges and units for the flat Vanguard range comparison.
const measure=(evalIn,angle,power,factor,wind,modern)=>evalIn(`(() => {
  let shot=launch(mechAt(65,0,${angle},${power}),${angle},${power},0);
  gravity=${modern?.23:.19}*${factor};wind=${wind};
  while(shot.y<400 && shot.age<701) {
    ${modern?'advanceProjectile(shot)':'shot.vx+=wind;shot.vy+=gravity;shot.x+=shot.vx;shot.y+=shot.vy;shot.age++;'}
  }
  return [Math.round(shot.x-65),shot.age];
})()`);
console.log('Flat Vanguard ranges in px from chassis, at angle/power; both wind extremes and calm [range,ticks]');
for(const [factor,angle,power] of [[1.15,10,100],[1.15,45,100],[1,35,65],[1,35,100],[1,70,100],[.82,60,50],[.5,45,50],[.5,80,100]]){
 const before=[-.055,0,.055].map(w=>measure(old,angle,power,factor,w,false));
 const after=[-.018,0,.018].map(w=>measure(next,angle,power,factor,w,true));
 console.log({factor,angle,power,before,after});
}
next(`(() => {
 let samples=0;
 const check=(x,m)=>{if(!x)throw Error(m);};
 for(const [name,world] of Object.entries(worlds)){
  gravity=biomeGravity(name);check(gravity===.23*world[1],'gravity');
  for(const windValue of [-.018,0,.018])for(const type of [0,1,2,3,4,5])for(const side of [1,-1])for(const angle of [10,45,75])for(const power of [5,50,100]){
   wind=windValue*side;
   const a=side===1?angle:180-angle;
   const u=mechAt(side===1?65:1035,type,a,power);
   const s=launch(u,a,power,0);const original={...s};
   for(let i=0;i<20;i++)advanceProjectile(s);
   const n=20;
   check(Math.abs(s.x-original.x-n*original.vx-wind*n*(n+1)/2)<1e-8,'x trajectory');
   check(Math.abs(s.y-original.y-n*original.vy-gravity*n*(n+1)/2)<1e-8,'y trajectory');
   samples++;
  }
 }
 // Rendering receives a recorder in place of the Canvas context.
 function guide(){
   const commands=[];
   g=new Proxy({}, {get:(_,k)=>(...args)=>commands.push([k,...args]),set:()=>true});
   drawAimReference();return commands;
 }
 const checkGuide=(u,a,p)=>{
  units=[u];u.angle=a;u.power=p;
  const begin=launch(u,a,p,0);
  const commands=guide();
  const start=commands.find(x=>x[0]==='moveTo'),end=commands.find(x=>x[0]==='lineTo');
  check(start[1]===begin.x&&start[2]===begin.y,'guide origin');
  const delta=[end[1]-start[1],end[2]-start[2]];
  check(Math.abs(delta[0]*(begin.vy+projectileTuning.guideGravity)-delta[1]*begin.vx)<1e-9,'guide initial direction under neutral gravity');
  return {length:referenceTrajectory(u,0).points.reduce((length,point,i,points)=>i ? length+Math.hypot(point[0]-points[i-1][0],point[1]-points[i-1][1]) : 0,0),commands};
 };
 for(let t=0;t<6;t++)for(const a of [25,155]){
   const u=mechAt(500,t,a,20);
   const short=checkGuide(u,a,20), long=checkGuide(u,a,85);
   check(long.length>short.length,'guide power');
   wind=-wind;gravity=biomeGravity('Lunar frontier');
   check(JSON.stringify(guide())===JSON.stringify(long.commands),'guide wind/gravity');
   busy=true;check(!guide().length,'hide flight');busy=false;
   over=true;check(!guide().length,'hide end');over=false;
   u.ai=true;check(!guide().length,'hide AI');u.ai=false;
   inMatch=false;check(!guide().length,'hide menu');inMatch=true;
 }
 // Spread shots retain offsets, central launch and the same ammo cost.
 let count=0;
 for(let t=0;t<6;t++){
   const attacker=mechAt(65,t,35,80);units=[attacker];turn=0;
   const slot=arsenal(attacker).findIndex(w=>w[4]===2);
   if(slot<0)continue;
   const ammo=attacker.ammo[slot],central=launch(attacker,35,80,slot);
   fire(slot);check(shots.length===3&&JSON.stringify(shots[1])===JSON.stringify(central)&&attacker.ammo[slot]===ammo-1,'spread');
   busy=false;count++;
 }
 check(count>0,'spread coverage');
 // Opponent positions restrict aim and keep the central spread pellet at the displayed muzzle.
 for(let t=0;t<6;t++)for(const side of [1,-1]) {
   const u=mechAt(500,t,side===1?150:30,70);
   const opponent=mechAt(500+300*side,1,45,70);
   units=[u,opponent];turn=0;
   setAimAngle(u,u.angle);
   check(u.angle===90&&u.facing===side&&mount(u).dir===side,'vertical facing at boundary');
   check(launch(u,90,70,0).vx===0,'vertical integration');
   const slot=arsenal(u).findIndex(w=>w[4]===2);
   if(slot!==-1){
     const central=launch(u,90,70,slot);
     fire(slot);
     check(shots.length===3&&JSON.stringify(shots[1])===JSON.stringify(central),'spread center at boundary');
     check(shots.every(shot=>side*shot.vx>=0),'spread crossed restricted angle');
     busy=false;
   }
   const other=mechAt(500-300*side,1,45,70);units.push(other);
   const opposite=side===1?120:60;
   setAimAngle(u,opposite);setAimAngle(u,90);
   check(u.facing===-side,'middle mech lost its last vertical orientation');
   other.hp=0;
   normalizeAimAngles();
   check(u.facing===side&&u.angle===90,'facing did not update after opponent destruction');
 }
 // Restore a v2.8.4-shaped save and round trip a v2.9 save.
 const imported={terrain,units:[mechAt(65,0,35,80),mechAt(1035,1,135,65)],turn:0,wind:-.055,gravity:.19*worlds['Ruined city'][1],round:1,mode:'local',biome:'Ruined city',over:false,combatRound:1,campaign:null,supply:{state:'waiting'},difficulty:'Hard'};
 storage.set('ironOrbit2Manual',JSON.stringify(imported));restore();
 check(Math.abs(wind+.018)<1e-10&&gravity===biomeGravity('Ruined city')&&units[0].angle===35,'legacy restore');
 saveCheckpoint();const current=JSON.parse(storage.get('ironOrbit2Manual'));
 check(JSON.stringify(Object.keys(imported).sort())===JSON.stringify(Object.keys(current).filter(key => !['weapon','windDuration','windRounds','combatProfile','combatProfileVersion','terrainScars'].includes(key)).sort()),'save schema');
 check(current.windDuration===5&&current.windRounds===0,'legacy wind duration migration');
 check(current.combatProfile==='development'&&current.combatProfileVersion===1,'legacy combat profile migration');
 restore();check(wind===current.wind&&gravity===current.gravity,'current restore');
 console.log(samples+' exact trajectory cases, guide direction/length/visibility, '+count+' spread loadouts, save migration');
})()`);
const scores = next(`(() => {
 const grades={Easy:{hits:0,trials:0},Medium:{hits:0,trials:0},Hard:{hits:0,trials:0}};
 for(const name of Object.keys(worlds))for(const w of [-.018,0,.018])for(const side of [-1,1])
 for(const distance of [240,970])for(const level of Object.keys(grades))for(const seed of [1,40001,90210]){
   terrain.fill(400);gravity=biomeGravity(name);wind=w;busy=false;over=false;turn=0;token++;mode='local';biome=name;
   units=[mechAt(side>0?65:1035,0,45,65,true),mechAt(side>0?65+distance:1035-distance,1,135,65)];
   nodes.diff.value=level;
   seedRandom(seed);
   schedule();aiCallback();if(!shots.length)throw Error('AI did not fire');
   if(side>0?units[0].angle>90:units[0].angle<90) throw Error('AI angle outside its legal range');
   for(let n=0;n<701&&shots.length;n++)shots=shots.filter(step);
   grades[level].trials++;if(units[1].hp<units[1].max)grades[level].hits++;
 }
 return grades;
})()`);
console.log('AI flat-map actual damage trials',scores);
assert.ok(scores.Hard.hits>scores.Medium.hits && scores.Medium.hits>scores.Easy.hits && scores.Hard.hits>scores.Hard.trials*.85);
const impactFixture = `(() => {
 const output=[];
 for(let type=0;type<6;type++)for(let slot=0;slot<4;slot++){
   terrain.fill(410);turn=0;effects=[];damageLabels=[];particles=[];seedRandom(333);
   units=[mechAt(400,type,45,60),mechAt(515,1,135,60)];
   impact({x:500,y:400,slot,w:gun(units[0],slot)[4]});
   output.push([gun(units[0],slot),units.map(u=>[u.hp,u.credits]),effects.map(({groundImpact,profile,...effect})=>effect),damageLabels,particles]);
 }
 return JSON.stringify(output);
})()`;
const originalImpacts = JSON.parse(old(impactFixture));
const revisedImpacts = JSON.parse(next(impactFixture));
const multipliers = next('Object.fromEntries(Object.entries(weaponProfiles).map(([name, p]) => [name, p.splash]))');
for (const [i, revised] of revisedImpacts.entries()) {
  const [weapon, health, effect, labels, particles] = revised;
  const [name, damage, radius] = weapon;
  const original = originalImpacts[i];
  const expectedWeapon = original[0].slice();
  if (expectedWeapon[0] === 'Orbital Strike') expectedWeapon[0] = 'Titan Breaker';
  assert.deepEqual(weapon, expectedWeapon);
  assert.deepEqual(effect, original[2]);
  assert.deepEqual(particles, original[4]);
  if (multipliers[name] === 1) assert.deepEqual(revised, original);
  const distance = Math.hypot(15, 15);
  const expected = Math.min(100, Math.round(damage * multipliers[name] * (1 - distance / (radius + 22))));
  const selfDamage = Math.max(0, Math.round(damage * multipliers[name] * (1 - Math.hypot(100, 15) / (radius + 22))));
  assert.deepEqual(health, [[next(`types[${Math.floor(i / 4)}][1]`) - selfDamage, expected], [100 - expected, 0]]);
  assert.deepEqual(labels.map(label => label.hit), selfDamage ? [selfDamage, expected] : [expected]);
}
console.log('24 impact fixtures checked, including exact default/spread damage, effects, and particle RNG');
// Search a fixed set of real launch angles and powers over seeded deployment terrain.
function reach(evalIn,modern){
 return evalIn(`(() => {
  let trials=0,reachable=0;const unreachable={};
  for(const [name,world] of Object.entries(worlds))
  for(const w of [-1,0,1])for(const t of [0,1,2,3,4,5])for(const side of [-1,1])
  for(const seed of [7,19,313,9123]){
   seedRandom(seed);
   const phase=rnd(0,6), second=rnd(0,6);
   const h=Array.from({length:W},(_,x)=>clamp(345+65*Math.sin(x/125+phase)+36*Math.sin(x/53+second)+15*Math.sin(x/23),175,455));
   terrain=h;units=[mechAt(side===1?65:1035,t,45,65),mechAt(side===1?1035:65,1,135,65)];
   for(const u of units)for(let x=u.x-24;x<=u.x+24;x++)terrain[x]=terrain[u.x];
   wind=w*${modern?.018:.055};gravity=${modern?.23:.19}*world[1];
   const target=units[1];
   ${modern?'const bodies=collisionBodies(), top=Math.min(...terrain);':''}
   let found=false;trials++;
   search: for(let angle=5;angle<=85;angle+=2)for(let power=30;power<=100;power+=2){
    const shot=launch(units[0],side===1?angle:180-angle,power,0);
    for(let tick=0;tick<701;tick++){
     ${modern?'const fromX=shot.x,fromY=shot.y;advanceProjectile(shot);':'shot.vx+=wind;shot.vy+=gravity;shot.x+=shot.vx;shot.y+=shot.vy;shot.age++;if(shot.x<0||shot.x>=W||shot.y>H||shot.age>700)break;'}
     const hit=${modern?'traceProjectile(shot,fromX,fromY,units[0],bodies,top)':'shot.y>=ground(shot.x)||units.some(u=>u.hp>0&&shot.age>5&&Math.abs(u.x-shot.x)<18&&Math.abs(ground(u.x)-28-shot.y)<25)'};
     ${modern?'if(!hit&&projectileExpired(shot))break;':''}
     if(!hit)continue;
     if(hit.unit===target||Math.hypot(target.x-(hit.x??shot.x),ground(target.x)-25-(hit.y??shot.y))<69){
      found=true;reachable++;break search;
     }
     break;
    }
   }
   if(!found)unreachable[name]=(unreachable[name]||0)+1;
  }
  return {trials,reachable,unreachable};
 })()`);
}
const reachBefore=reach(old,false),reachAfter=reach(next,true);
console.log('970 px seeded procedural terrain reach', {before:reachBefore,after:reachAfter});
assert.equal(reachAfter.reachable,reachAfter.trials);
