'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {performance} = require('node:perf_hooks');

const context = vm.createContext({console, performance, location:{search:''},matchMedia:()=>({matches:false}),playWindWarning(){}, URLSearchParams});
const run = source => vm.runInContext(source, context);
for (const name of ['config','atmosphere','collision','terrain','combat','supply','ai','rendering']) {
  run(readFileSync(path.join(__dirname, '..', 'js', name + '.js'), 'utf8'));
}

const stats = {bodyCases: 0, terrainCases: 0};
run(`
const W=1100,H=510;
let terrain=Array(W).fill(400), units=[], turn=0, wind=0, gravity=0, shots=[];
let paused=false,busy=false,over=false,mode='local',round=1,biome='Highlands';
let damageLabels=[],effects=[],particles=[],notice='';
const $=()=>({value:'Hard'});
const check=(ok,message)=>{if(!ok) throw Error(message);};
const approx=(a,b)=>Math.abs(a-b)<1e-7;
function beep(){}
function playWeaponSound(){}
function sync(){}
function recordMechHit(){}
function fixture(x,t,angle){
  return {x,t,angle,facing:angle>90?-1:1,hp:145,max:145,credits:0,ammo:[999,2,2,1],power:80,ai:false};
}
function shotAt(x,y,vx=0,vy=0,age=10){
  return {x,y,vx,vy,age,slot:0,w:0};
}
function trace(x,y,toX,toY,shooter=null,age=10,aircraft=null) {
  return traceProjectile(shotAt(toX,toY,0,0,age),x,y,shooter,collisionBodies(),-Infinity,aircraft);
}
function centroid(piece){
  return piece.reduce(([x,y],[px,py])=>[x+px/piece.length,y+py/piece.length],[0,0]);
}
`);
context.stats = stats;

run(`
for(let t=0;t<6;t++)for(const facing of [-1,1]){
  const target=fixture(500,t,facing>0?35:145);
  units=[target];
  const [tx,ty]=centroid(mechHitPieces[t][0]);
  const torsoX=target.x+tx*facing,torsoY=ground(target.x)+ty;
  const front=trace(torsoX+100*facing,torsoY,torsoX-80*facing,torsoY);
  const rear=trace(torsoX-90*facing,torsoY,torsoX+85*facing,torsoY+2);
  check(front?.unit===target && rear?.unit===target,'Front/rear '+t+' '+facing);
  check(front.x!==torsoX-80*facing&&rear.x!==torsoX+85*facing,'Contact endpoint '+t);
  check(trace(torsoX,torsoY-145,torsoX,torsoY+2)?.unit===target,'Upper armor '+t);
  for(const leg of mechHitPieces[t].slice(1)){
    const [lx,ly]=centroid(leg),legX=target.x+lx*facing,legY=ground(target.x)+ly;
    check(trace(legX+125*facing,legY-5,legX,legY)?.unit===target,'Leg '+t);
  }
  check(trace(torsoX-125,287,torsoX+125,287)===null,'Above sprite '+t);
  const [leftLeg,rightLeg]=mechHitPieces[t].slice(1).map(centroid);
  const gap=(leftLeg[0]+rightLeg[0])/2;
  check(trace(target.x+gap*facing,398,target.x+gap*facing,397)===null,'Transparent leg gap '+t);
  check(trace(torsoX-100,torsoY,torsoX+80,torsoY,target,5)===null,'Muzzle immunity '+t);
  check(trace(torsoX-100,torsoY,torsoX+80,torsoY,fixture(50,0,45),2)?.unit===target,'Other mech immune '+t);
  target.hp=0;
  check(trace(torsoX-120,torsoY,torsoX+120,torsoY)===null,'Wreck collided '+t);
  stats.bodyCases+=10;
}

const shooter=fixture(60,0,45);
const target=fixture(500,1,135);
units=[shooter,target];
terrain[445]=300;
const ridge=trace(420,360,530,360,shooter);
check(ridge?.kind==='terrain'&&approx(ridge.x,444.4),'Ridge did not intercept swept shot');
check(approx(ridge.y,ground(ridge.x)),'Ridge contact off surface');
terrain.fill(400);
const highAngle = trace(500,180,500,460,shooter);
check(highAngle?.unit===target && highAngle.y<ground(target.x)-65,'High-angle upper contact');
const high=shotAt(500,250,0,180);
const previewContact=trace(500,250,500,430,shooter);
check(previewContact?.kind==='mech'&&!step(high)&&approx(previewContact.x,high.x)&&approx(previewContact.y,high.y),'AI/live contact disagreed');
check(target.hp===105,'Direct upper armor lost configured damage');

terrain.fill(400);supply={state:'active',x:400,y:130};shooter.hp=75;
const supplyShot=shotAt(290,130,235,0),noticesBefore=activeLogistics.length;
check(step(supplyShot)&&supply.state==='active'&&shooter.hp===75,'Combat fire cannot intercept a resupply transport');
check(activeLogistics.length===noticesBefore,'Shooting does not generate a resupply reward');
supply={state:'active',x:480,y:330};
terrain[390]=300;
const beforeSupply=shotAt(350,330,230,0);
check(!step(beforeSupply)&&supply.state==='active','Supply state cannot override terrain collision');
supply=null;terrain.fill(400);
target.hp=115;
const spread=[shotAt(380,345,200,0),shotAt(380,345,200,0),shotAt(380,345,200,0)];
resetDamageLabels();
const remainingSpread=spread.filter(step);
const track=damageLabelTracks.get(target);
check(remainingSpread.length===0&&target.hp===0&&damageLabels.length===1&&track.pending.length===2,'Spread did not resolve exactly once each');
const presented=new Set(damageLabels);
for(let frame=0;frame<400;frame++){
  tickDamageLabels();
  for(const label of damageLabels)presented.add(label);
}
check(presented.size===3&&damageLabelTracks.size===0,'All three impacts must display one label each');

units=[shooter,target];
for(const environment of Object.keys(worlds))for(const center of [0,20,400,1099])for(const radius of [32,95]){
  biome=environment;
  terrain=Array.from({length:W},(_,x)=>350+x*.07+12*Math.sin(x/22));
  const original=terrain.slice();
  const contact=ground(center);
  check(excavateTerrain(center,contact,radius,2),'No excavation');
  const first=terrain.slice();
  for(let n=0;n<24;n++)excavateTerrain(center+Math.min(8,W-1-center),ground(center),radius,4);
  check(terrain.every((y,x)=>y>=first[x]&&first[x]>=original[x]&&y<=H-8),'Terrain restored or capped incorrectly');
  check(terrain.filter(y=>y===H-8).length===0,'Hard floor plateau');
  check(terrain.slice(1).every((y,x)=>Math.abs(y-terrain[x])<12),'Terrain spike');
  if(center===400){
    const oldPad=ground(shooter.x);
    shooter.x=center;
    const soles=[-19,23].flatMap(offset=>[-2,0,2].map(spread=>ground(center+offset+spread)));
    const footing=Math.min(...soles);
    check(ground(shooter.x)>original[center]&&mount(shooter).y===footing-58,'Mech muzzle missed grounded sole support');
    shooter.x=60;
    check(ground(shooter.x)===oldPad,'Remote terrain changed');
  }
  stats.terrainCases++;
}
terrain.fill(400);
check(!excavateTerrain(500,200,48,0),'High airburst dug crater');
excavateTerrain(500,400,48,0);
const slopes=terrain.slice(475,526).map((y,i,array)=>i?y-array[i-1]:0);
check(Math.max(...slopes)>0&&Math.min(...slopes)<0&&terrain[500]>terrain[480]&&terrain[500]>terrain[520],'Crater contour');
`);

const timings = run(`
(() => {
  terrain=Array.from({length:W},(_,x)=>365+35*Math.sin(x/95)+18*Math.sin(x/27));
  units=Array.from({length:8},(_,i)=>fixture(65+970*i/7,i%6,i<4?45:135));
  units[0].ai=true;
  gravity=.23;
  const samples=[];
  for(let i=0;i<7;i++){
    busy=false;
    units[0].ammo=[999,2,2,1];
    const start=performance.now();
    takeAITurn(units[0]);
    samples.push(performance.now()-start);
  }
  return samples.sort((a,b)=>a-b);
})()
`);
assert.equal(stats.bodyCases, 120);
assert.equal(stats.terrainCases, 64);
console.log('120 chassis/facing contacts and misses, 64 terrain profiles, supply, spread, and earliest-contact checks passed.');
console.log('Eight-mech AI search median: ' + timings[3].toFixed(1) + ' ms in the Node VM.');

