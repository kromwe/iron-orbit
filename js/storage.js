'use strict';

function save(){try{localStorage.setItem('ironOrbit2',JSON.stringify({terrain,units,turn,wind,gravity,round,mode,biome,over,combatRound,campaign,supply,difficulty:$('diff').value}))}catch(e){}}function restore(){try{let s=JSON.parse(localStorage.getItem('ironOrbit2'));if(!s||s.terrain.length!==W)throw 0;token++;({terrain,units,turn,wind,gravity,round,mode,biome,over}=s);campaign=s.campaign;supply=s.supply||makeSupply();if(supply.state==='active'&&!units.some(u=>!u.ai&&u.hp>0&&u.hp/u.max<=.35))supply=makeSupply();if(s.difficulty)$('diff').value=s.difficulty;combatRound=s.combatRound||1;gravity=biomeGravity(biome);wind=restoreWind(wind,s.gravity,biome);$('mode').value=mode;$('count').value=units.length;$('map').value=biome;$('chassis').value=units[0].t;shots=[];particles=[];effects=[];damageLabels=[];busy=false;notice='Saved battle restored';showMatch();sync();schedule()}catch(e){$('menuStatus').textContent='No saved battle available.'}}

// The saved gravity identifies the v2.8 scale without changing the save schema.
function restoreWind(savedWind, savedGravity, name) {
  if (!Number.isFinite(savedWind)) return 0;
  const legacyGravity = 0.19 * worlds[name][1];
  const {maxWindSteps, windStep} = projectileTuning;
  const maxWind = maxWindSteps * windStep;
  const windOnCurrentScale = savedGravity === legacyGravity ? savedWind * (maxWind / 0.055) : savedWind;
  const boundedWind = clamp(windOnCurrentScale, -maxWind, maxWind);
  return Math.round(boundedWind / windStep) * windStep;
}
