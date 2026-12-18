'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({assert});
vm.runInContext(fs.readFileSync(__dirname+'/../js/controller.js','utf8'),context);
vm.runInContext(`
const nodes=new Map(), actions=[];
const $=id=>{
  if(!nodes.has(id))nodes.set(id,{id,value:50});
  return nodes.get(id);
};
let orbitalAim={x:500};
function cycleReserveChassis(delta){actions.push(['reserve',delta]);}
function cycleCommandChassis(delta){actions.push(['hangar',delta]);}
function adjustAim(control,value){actions.push([control,value]);}
function setOrbitalTarget(value){actions.push(['orbital',value]);}
navigateController=(scope,direction)=>actions.push([scope.id,direction]);
const suite=[
  ['titleScreen','menu',15,['titleScreen',15]],
  ['commandHome','menu',13,['commandHome',13]],
  ['strategy','menu',14,['strategy',14]],
  ['equipmentInventory','menu',12,['equipmentInventory',12]],
  ['reserveOverlay','reserve',15,['reserve',1]],
  ['commandChassis','menu',14,['hangar',-1]],
  ['result','capacity-reward',15,['result',15]],
  ['result','menu',13,['result',13]],
  ['pauseMenu','menu',15,['pauseMenu',15]],
  ['fieldManual','menu',14,['fieldManual',14]],
  ['confirmDialog','menu',13,['confirmDialog',13]],
  ['combatConsole','combat',15,['angle',52]],
  ['combatConsole','combat',12,['power',52]],
  ['combatConsole','combat',13,['power',48]],
  ['combatConsole','orbital',14,['orbital',488]],
  ['combatConsole','locked',15,null]
];
const axes={12:[0,-.9],13:[0,.9],14:[-.9,0],15:[.9,0]};
for(const [scope,context,direction,expected] of suite){
  const buttons=Array(17).fill(false);
  buttons[direction]=true;
  const [x,y]=axes[direction];
  for(const sample of [gamepadDirection(buttons,0,0),gamepadDirection([],x,y),gamepadDirection(buttons,x,y)]){
    actions.length=0;
    routeGamepadDirection($(scope),context,sample,false);
    assert.deepEqual(actions,expected?[expected]:[],scope+' '+context);
  }
}
`,context);
console.log('Directional parity across strategic and battle contexts, analog dead zones and simultaneous inputs passed.');
