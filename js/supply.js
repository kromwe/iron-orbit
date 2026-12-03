'use strict';

let supplyAsset, supplyArt;
function loadSupplyArt() {
  supplyAsset = loadImage("./assets/images/supply-aircraft.png");
  supplyArt = supplyAsset.image;
}

let supply=null;
function makeSupply(){return {state:'waiting',delay:Math.floor(rnd(15,75)),x:0,y:0,dir:Math.random()<.5?1:-1,passes:0,message:'',ttl:0}}
function resetSupply(){supply=makeSupply()}
function tickSupply(){if(!supply)return;if(supply.ttl>0)supply.ttl--;if(supply.state==='waiting'&&units.some(u=>!u.ai&&u.hp>0&&u.hp/u.max<=.35)&&--supply.delay<=0){supply.state='active';supply.x=supply.dir>0?85:W-85;supply.y=rnd(100,150)}else if(supply.state==='active'){supply.x+=supply.dir*.65;if(supply.x>W-85||supply.x<85){supply.state='departed'}}}
function hitSupply(s){if(!supply||supply.state!=='active'||units[turn].ai||Math.abs(s.x-supply.x)>78||Math.abs(s.y-supply.y)>23)return false;let u=units[turn],pct=Math.floor(rnd(5,26)),heal=Math.min(u.max-u.hp,Math.round(u.max*pct/100));u.hp+=heal;let gains=[];arsenal(u).forEach((w,i)=>{if(!i)return;let add=Math.max(0,Math.min(w[3]-u.ammo[i],Math.floor(rnd(1,w[3]+1))));u.ammo[i]+=add;gains.push(w[0]+' +'+add)});supply.state='hit';supply.message='RESUPPLY ACQUIRED · P'+(turn+1)+' · +'+heal+' HP';supply.detail=gains.join(' / ');supply.ttl=240;notice=supply.message+' · '+supply.detail;effects.push({x:supply.x,y:supply.y,w:3,r:28,age:0,life:45});beep(660,.35);sync();return true}
function drawSupply(){if(!supply)return;g.save();if(supply.state==='active'){g.translate(supply.x,supply.y);g.save();g.scale(-supply.dir,1);if(supplyArt.complete&&supplyArt.naturalWidth){g.drawImage(supplyArt,-82,-27,164,54)}else{g.fillStyle='#7d9ba9';g.fillRect(-65,-12,130,24)}g.restore();g.font='bold 11px monospace';g.textAlign='center';g.fillStyle='#e5fff5';g.fillText('RS-74 / RESUPPLY',0,-34)}g.restore();if(supply.ttl>0){g.save();g.fillStyle='#081e2bdf';g.fillRect(W/2-330,75,660,49);g.textAlign='center';g.fillStyle='#9bffcb';g.font='bold 17px monospace';g.fillText(supply.message,W/2,95);g.font='12px monospace';g.fillText(supply.detail,W/2,113);g.restore()}}
