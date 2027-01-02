'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const storage = new Map();
const context = vm.createContext({assert, URLSearchParams, location:{search:''}, matchMedia:()=>({matches:false}),
  localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}});
const run = script => vm.runInContext(script, context);
const modules = ['config','atmosphere','collision','terrain','combat','mech-damage','rendering','supply','campaign-objectives','field-manual'];
for (const file of modules) run(readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'));
run(`
const W=1100,H=510;
let terrain=Array(W).fill(400),units=[],turn=0,wind=0,effects=[],over=false,paused=false;
function beep() {}
function playWindWarning() {}
function sync() {}
assert.equal(menuCombatProfile(),'standard');
setMenuCombatProfile(true);
assert.equal(menuCombatProfile(),'development');
sessionProfile=undefined;
assert.equal(menuCombatProfile(),'development');
setMenuCombatProfile(false);
sessionProfile=undefined;
assert.equal(menuCombatProfile(),'standard');
assert.equal(checkpointCombatProfile(undefined),'development');
assert.equal(checkpointCombatProfile('standard'),'standard');
const manual=manualWeaponEntries();
assert.equal(manual.size,25);
const guide=manualWeapons();
for(const [name,weapon] of manual) {
  assert.ok(weaponProfiles[name] && guide.includes('<h4>'+name+'</h4>'));
  assert.equal(weapon.length,5);
}
assert.ok(fieldManualSections.some(([title])=>title==='Fortress Assault'));
const handbook=new Map(fieldManualSections);
const objectiveGuide=handbook.get('Campaign Mission Objectives')();
for(const {label} of Object.values(campaignObjectiveProfiles))assert.ok(objectiveGuide.includes('<dt>'+label+'</dt>'),label);
assert.match(handbook.get('Campaign and Arcade')(), /20 sectors and 115 missions/);
assert.match(handbook.get('Manual Saves and Offline Play')(), /Save and Exit/);
assert.match(handbook.get('Manual Saves and Offline Play')(), /Download for Offline Play/);
assert.deepEqual(Object.keys(controlProfiles).sort(),['gamepad','web-desktop','web-touch']);
// Continuous landing coverage is independent of HUD width and marker count.
for(const t of [0,1,4]){
  const unit={x:550,t,hp:200,max:200,angle:45};
  units=[unit];
  const reach=Math.floor(W*tacticalJumpProfile(unit).range);
  const choices=tacticalJumpChoices(unit);
  const columns=new Set(choices.map(c=>c.x));
  assert.ok(choices.some(c=>c.hover));
  for(const dx of [-137,-45,-1,1,45,137])assert.ok(columns.has(unit.x+dx));
  assert.ok(choices.every(c=>Math.abs(c.x-unit.x)<=reach));
  terrain[unit.x+137]=100;
  assert.equal(tacticalJumpLanding(unit,unit.x+137),null);
  terrain.fill(400);
}
const chassisGuide=manualChassis();
for(let t=0;t<types.length;t++){
  const [name,base]=types[t];
  assert.ok(chassisGuide.includes(name)&&chassisGuide.includes(chassisMaxHealth(t,'standard')+' ARMOUR'));
  assert.equal(chassisMaxHealth(t,'development'),base);
  assert.equal(chassisMaxHealth(t,'standard'),base*3);
  const ordinaryLoadout=JSON.stringify(arsenal({t}));
  for(const profile of Object.keys(combatProfiles)){
    const max=chassisMaxHealth(t,profile);
    for(const [fraction,stage] of [[1,0],[.9,1],[.75,2],[.5,3],[.25,4],[0,5]]){
      assert.equal(damageLevel({hp:max*fraction,max}),stage);
    }
    units=[{x:40,t,ai:false,hp:Math.floor(max*.35),max,ammo:arsenal({t}).map((weapon,slot)=>slot?0:weapon[3])}];
    assert.equal(ordinaryLoadout,JSON.stringify(arsenal(units[0])));
    supply={state:'waiting',delay:1,x:0,y:0,dir:1};
    Math.random=()=>.25;
    tickSupply();
    assert.equal(supply.state,'waiting','legacy aircraft state remains inert in both combat profiles');
    assert.equal(interceptableSupply(),null,'shoot-to-resupply interception is removed');
    const prior=units[0].hp;
    assert.equal(collectSupply(),false);
    assert.equal(units[0].hp,prior,'a projectile cannot deliver emergency resupply');
    const signature=chassisWeaponSlots[t].at(-1);
    assert.equal(arsenal(units[0])[signature][3],1);
    assert.equal(units[0].ammo[signature],0,'no ammunition is awarded by shooting a transport');
    assert.ok(units[0].ammo.slice(1).every((value,i)=>value>=0&&value<=arsenal(units[0])[i+1][3]));
  }
}
`);
console.log('Combat profiles, 6 chassis, 25 weapons, damage thresholds, resupply and Field Manual coverage passed.');

