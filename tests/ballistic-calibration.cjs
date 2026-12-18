'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const referenceOnly = process.argv[2] === '--measure';
const root = referenceOnly && process.argv[3] ? process.argv[3] : path.join(__dirname,'..');
const vmContext = vm.createContext({assert, console, URLSearchParams, location:{search:''}, referenceOnly});
const run = source => vm.runInContext(source, vmContext);
for(const name of ['config','atmosphere','collision','terrain','combat','ai']){
  run(readFileSync(path.join(root,'js',name+'.js'),'utf8'));
}

run(`
const W=1100,H=510;
let terrain=Array(W).fill(400), biome='Highlands', units=[];
let wind=0, gravity=biomeGravity(biome);
const unit=(x,angle,power)=>({x,t:0,angle,power,hp:100,facing:angle>90?-1:1});
const close=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,a+' != '+b);
function fly(actor,atmosphere=gravity,breeze=wind){
  const oldGravity=gravity, oldWind=wind;
  gravity=atmosphere;wind=breeze;
  const shot=launch(actor,actor.angle,actor.power,0,aimFacing(actor,actor.angle));
  let apex=shot.y, hit;
  while(!projectileExpired(shot)){
    const {x,y}=shot;
    advanceProjectile(shot);
    apex=Math.min(apex,shot.y);
    hit=traceProjectile(shot,x,y,actor,[]);
    if(hit)break;
  }
  gravity=oldGravity;wind=oldWind;
  return {hit,ticks:shot.age,apex,impactAngle:Math.atan2(shot.vy,Math.abs(shot.vx))*180/Math.PI};
}

const reports=[];
for(const [angle,power] of [[10,25],[38,55],[65,75],[80,90]]){
  const actor=unit(100,angle,power);
  units=[actor];
  const guide=referenceTrajectory(actor,0);
  const live=fly(actor);
  reports.push({angle,power,guide:guide.impact?.[0],live:live.hit?.x,ticks:live.ticks,
    environments:['Lunar frontier','Desert','Highlands','Ruined city'].map(name=>fly(actor,biomeGravity(name),0).hit?.x),
    winds:[-.018,0,.018].map(breeze=>fly(actor,gravity,breeze).hit?.x)});
  if(!referenceOnly){
    assert.ok(guide.impact && live.hit);
    close(guide.impact[0],live.hit.x);
    close(guide.impact[1],live.hit.y);
  }
}
console.log(JSON.stringify(reports));
if(!referenceOnly){
  for(const angle of [8,30,60,75]){
    let previous=0;
    for(const power of [5,12,25,40,55,70]){
      const right=unit(90,angle,power),left=unit(W-90,180-angle,power);
      units=[right];const a=fly(right);
      units=[left];const b=fly(left);
      assert.ok(a.hit&&b.hit);
      close(a.hit.x,W-b.hit.x);
      close(a.hit.y,b.hit.y);
      assert.ok(a.hit.x-right.x>previous);
      previous=a.hit.x-right.x;
    }
  }
  const actor=unit(140,61,50);
  units=[actor];
  const gravities=[.5,.82,1,1.15].map(value=>value*projectileTuning.referenceGravity);
  const byGravity=gravities.map(value=>fly(actor,value,0));
  assert.ok(byGravity.every(result=>result.hit));
  for(let i=1;i<byGravity.length;i++){
    const [prior,next]=byGravity.slice(i-1,i+1);
    assert.ok(prior.ticks>next.ticks && prior.apex<next.apex && prior.hit.x>next.hit.x);
    assert.ok(prior.impactAngle<next.impactAngle);
  }
  const windGap=angle=>{
    actor.angle=angle;
    const head=fly(actor,gravity,-.018),tail=fly(actor,gravity,.018),calm=fly(actor,gravity,0);
    assert.ok(head.hit.x<calm.hit.x && calm.hit.x<tail.hit.x);
    assert.deepEqual([windConditions(-.018).arrow,windConditions(.018).arrow],['←','→']);
    return tail.hit.x-head.hit.x;
  };
  assert.ok(windGap(65)>windGap(20),'longer flights accumulate larger wind displacement');
  assert.equal(hasAtmosphericWind('Lunar frontier'),false);
  actor.angle=65;
  const cached=referenceTrajectory(actor,0);
  biome='Lunar frontier';gravity=biomeGravity(biome);
  assert.equal(referenceTrajectory(actor,0),cached);
  assert.equal(battleWindConditions().vacuum,true);
  actor.power++;
  assert.notEqual(referenceTrajectory(actor,0),cached);
  const edge=unit(1050,10,100);
  units=[edge];
  assert.equal(referenceTrajectory(edge,0).impact,null);
  assert.equal(referenceTrajectory(edge,0).points.at(-1)[0],W);
  // Synthetic low gravity isolates the former prediction cutoff without changing any planet.
  gravity=.07;wind=0;
  const vertical=unit(550,90,100);
  units=[vertical];
  const long=fly(vertical);
  assert.ok(long.ticks>450 && long.ticks<projectileTuning.maxAge);
  const ai=predictAIContact({unit:vertical,min:0,max:180,bodies:[],terrainTop:400},90,100);
  assert.equal(ai.kind,'terrain');
  close(ai.x,long.hit.x);close(ai.y,long.hit.y);
  const cutoff={x:550,y:300,age:projectileTuning.maxAge};
  assert.equal(projectileExpired(cutoff),false);
  cutoff.age++;
  assert.equal(projectileExpired(cutoff),true);
}
`);

if(!referenceOnly){
  const game = readFileSync(path.join(root,'js/game.js'),'utf8');
  const tickCombat = game.match(/^function tickCombatAction\(\)\{[\s\S]*?^\}/m)[0];
  const loop = game.match(/function loop\(now=0\)\{[^\n]+/)[0];
  run(`
    let last=0,acc=0,inMatch=true,paused=false,busy=true,over=false,missionState=null;
    let damageLabels=[],effects=[],particles=[];
    let shots,turn=0,combatRound=1,token=1,stalkerMotion=null,jackalMotion=null,fortressAiming=null;
    let ticks;
    for(const name of ['tickAtmosphere','tickEnvironmentWeather','tickMechVisuals','tickScavenger',
      'tickSupply','tickEmergencyResupply','tickReserveDeployment','tickJackalWrecks','sampleCombatStall','syncBattleCanvas','draw','drawAtmosphere','drawCombatNotice','requestAnimationFrame']){
      globalThis[name]=()=>{};
    }
    // Keep a free-flight projectile alive to isolate the game loop's fixed-step cadence.
    step=shot=>{advanceProjectile(shot,.007,.23);ticks++;return true;};
    let heavyMotion=null,enforcerMotion=null,battleEnding=null,reserveDeployment=null;
    `+tickCombat+loop+`
    const playback=hz=>{
      last=0;acc=0;ticks=0;
      const simulatedShot={x:100,y:140,vx:11,vy:-12,age:0};
      shots=[simulatedShot];
      for(let time=1000/hz;time<2005;time+=1000/hz)loop(time);
      loop(2005);
      return [ticks,simulatedShot.x,simulatedShot.y,simulatedShot.age];
    };
    assert.equal(playback(60)[0],120);
    assert.equal(playback(60)[3],120);
    assert.deepEqual(playback(30),playback(60));
    assert.deepEqual(playback(120),playback(60));
  `);
  console.log('Perfect-condition contact, left/right symmetry, power, gravity, wind, boundaries, long AI flight and 30/60/120 Hz playback passed.');
}
