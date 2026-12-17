'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const context=vm.createContext({assert,URLSearchParams,location:{search:''}});
for(const file of ['config','force-registry','ground-vehicles','ai']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'),context);
}
vm.runInContext(`
const W=1100;let combatRound=4;
const player={x:70,hp:100,max:100};
const a={x:500,hp:100,max:100,ai:true,factionId:'crimson-dominion'};
const ally={x:570,hp:100,max:100,ai:true,factionId:a.factionId};
const rival={x:820,hp:100,max:100,ai:true,factionId:'iron-marauders'};
const units=[player,a,ally,rival];
assert.equal(encounterFactions(1,3,()=>0).length,1);
assert.equal(encounterFactions(7,1,()=>0).length,1);
assert.equal(new Set(encounterFactions(7,3,()=>0)).size,2);
assert.equal(encounterFactions(7,3,()=>.8).length,1);
assert.ok(combatHostile(a,rival)&&combatHostile(a,player)&&!combatHostile(a,ally));
a.tacticalTarget=tacticalUnitKey(player);
recordHostileThreat(a,ally,70,100);
assert.equal(a.tacticalThreat,undefined);
recordHostileThreat(a,rival,2,100);
assert.equal(chooseFactionTarget(a,[player,rival],()=>0),player);
recordHostileThreat(a,rival,40,100);
assert.equal(chooseFactionTarget(a,[player,rival],()=>0),rival);
assert.ok(validTacticalThreat(JSON.parse(JSON.stringify(a)),units.length,combatRound));
assert.equal(chooseFactionTarget(a,[player],()=>0),player);
const fresh=factionTargetScore(a,rival);
combatRound+=3;
assert.ok(factionTargetScore(a,rival)<fresh);
a.tacticalTarget=tacticalUnitKey(rival);
invalidateTacticalTarget(rival);
assert.equal(a.tacticalTarget,undefined);
assert.ok(!a.tacticalThreat[tacticalUnitKey(rival)]);
assert.ok(attackUtility(a,ally,30,aiProfiles.Normal??aiProfiles.Medium)<0);
a.hp=0;
recordHostileThreat(a,rival,20,20);
assert.ok(factionTargetScore(ally,rival)>factionTargetScore(ally,player));
a.hp=100;
a.factionId=ally.factionId='helix-coalition';
const baseline=factionTargetScore(a,rival);
ally.tacticalTarget=tacticalUnitKey(rival);
assert.ok(Math.abs(factionTargetScore(a,rival)-baseline-6)<1e-9);

`,context);
console.log('Faction counts, ally protection, threat escalation, target loss, checkpoint state and allied loss passed.');
