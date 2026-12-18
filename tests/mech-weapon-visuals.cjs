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
console.log('Mech weapons return after the final live launch, re-aim smoothly and preserve authoritative angles and projectile ticks.');
`,context);
