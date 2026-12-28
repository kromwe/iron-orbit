'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({assert,console,URLSearchParams,location:{search:''}});
for(const script of ['config','collision','combat'])
  vm.runInContext(readFileSync(join(__dirname,'../js',script+'.js'),'utf8'),context);
vm.runInContext(`
const W=1100,H=510,terrain=Array(W).fill(410);
let mechVisualTick=0,wind=0,gravity=0,turn=0,reduced=false;
const windMotionReduced=()=>reduced;
const playWeaponSound=()=>{};
const interceptableSupply=()=>null;
const units=[{t:1,x:100,hp:100,angle:42,facing:1},{t:0,x:900,hp:100,angle:140,facing:-1}];
const pilot=units[0], delays=[3,15];
pilot.ai=true;
const salvo=delays.map((launchDelay,member)=>{
  const shot={x:150,y:80,vx:2,vy:0,age:0,slot:4,w:missileSwarm.category,launchDelay};
  shotVisuals.set(shot,{member:member+1,profile:{}});
  return shot;
});
beginMechWeaponSalvo(pilot,salvo.length);
for(mechVisualTick=1;mechVisualTick<=16;mechVisualTick++){
  for(const shot of salvo)step(shot);
  assert.equal(mechWeaponVisualAngle(pilot),42);
}
assert.equal(mechWeaponPoses.get(pilot).start,16+mechWeaponRecoilTicks);
assert.deepEqual(salvo.map(shot=>shot.age),[13,1]);
mechVisualTick=16+mechWeaponRecoilTicks+mechWeaponReturnTicks/2;
assert.equal(mechWeaponVisualAngle(pilot),21);
mechVisualTick+=mechWeaponReturnTicks/2;
assert.equal(mechWeaponVisualAngle(pilot),0);
assert.equal(pilot.angle,42);
aimMechWeapon(pilot,0);
mechVisualTick+=mechWeaponAimTicks/2;
assert.equal(mechWeaponVisualAngle(pilot),21);
mechVisualTick+=mechWeaponAimTicks/2;
assert.equal(mechWeaponVisualAngle(pilot),42);
for(const id of [undefined,'stalker','jackal']){
  const enemy={...units[1],enemyUnitId:id,ai:true};
  const launchAngle=enemy.angle;
  beginMechWeaponSalvo(enemy,0);
  assert.equal(mechWeaponVisualAngle(enemy,-1),140);
  mechVisualTick+=mechWeaponRecoilTicks+mechWeaponReturnTicks;
  assert.equal(mechWeaponVisualAngle(enemy,-1),180);
  assert.equal(enemy.angle,launchAngle);
}
beginMechWeaponSalvo(pilot,0);
mechVisualTick+=mechWeaponRecoilTicks+1;
reduced=true;
assert.equal(mechWeaponVisualAngle(pilot),0);
resetMechWeaponPoses();
assert.equal(mechWeaponVisualAngle(pilot),42);
pilot.ai=false;
beginMechWeaponSalvo(pilot,0);
assert.equal(mechWeaponVisualAngle(pilot),42,'human weapon stays at its firing angle');
for(const [facing,x,expected] of [[1,100,0],[-1,900,180]]){
  for(const id of ['stalker','jackal','enforcer','scorpion','executor']){
    const enemy={t:0,x,hp:100,angle:135,ai:true,enemyUnitId:id};
    initializeEnemyWeaponOrientation(enemy,{x:500});
    assert.deepEqual([enemy.facing,enemy.angle,mechWeaponVisualAngle(enemy)],[facing,expected,expected]);
  }
}
const savedEnemy={...units[1],ai:true,angle:137};
units[1]=savedEnemy;
normalizeAimAngles();
assert.equal(savedEnemy.angle,137,'normalization does not overwrite the saved enemy mount position');
reduced=false;
const longbow={t:3,x:500,hp:100,ai:false,angle:5,facing:1,power:70};
const equalMuzzle=(one,two)=>assert.ok(Math.abs(one.x-two.x)<1e-8&&Math.abs(one.y-two.y)<1e-8);
for(const angles of [Array.from({length:171},(_,i)=>5+i),Array.from({length:171},(_,i)=>175-i)]){
  for(const next of angles){
    const from=visualWeaponElevation(longbow,longbow.facing);
    setAimAngle(longbow,next,[5,175]);
    aimMechWeapon(longbow,from);
    const facing=longbow.facing;
    assert.equal(mechWeaponVisualAngle(longbow,facing),next,'Longbow lagged at '+next+' degrees');
    const rendered=mount(longbow,mechWeaponVisualAngle(longbow,facing),facing);
    const muzzle=muzzleVector(longbow,next,facing);
    equalMuzzle({x:rendered.x+Math.cos(rendered.r)*(rendered.len+2),
      y:rendered.y-Math.sin(rendered.r)*(rendered.len+2)},muzzle);
    equalMuzzle(launch(longbow,next,longbow.power,0,facing),muzzle);
    mechVisualTick++;
  }
}
const shiverveil={t:4,x:500,hp:100,ai:false,angle:5,facing:1,power:70};
for(const next of [5,25,49,85,95,125,155,175]){
  setAimAngle(shiverveil,next,[5,175]);
  aimMechWeapon(shiverveil,0);
  const {facing}=shiverveil;
  const bearing=mechWeaponVisualAngle(shiverveil,facing);
  assert.equal(bearing,next);
  const rendered=mount(shiverveil,bearing,facing);
  const {dx,dy}=chassisMountGeometry(4);
  const offset=shiverveilBoreOffset(rendered.r,facing);
  equalMuzzle({x:rendered.x-offset.x,y:rendered.y-offset.y},
    {x:shiverveil.x+facing*dx,y:groundedMechSupport(shiverveil,shiverveil.x,facing)-dy});
  equalMuzzle(mountedMuzzleVector(rendered),launch(shiverveil,next,70,0,facing));
}
console.log('Mech weapons return after the final live launch, re-aim smoothly and preserve authoritative angles and projectile ticks.');
`,context);
