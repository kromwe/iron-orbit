'use strict';

function arsenal(u){return [['Rail Mortar',40,48,999,0],...loadouts[u.t]]}function gun(u,w){return arsenal(u)[w]}

function newWind(){let prev=wind;do{wind=Math.round(rnd(-55,55))/1000}while(Math.abs(wind-prev)<.008)}

function ground(x){return terrain[clamp(Math.round(x),0,W-1)]}function launch(u,a,p,w){let m=mount(u,a),r=m.r;return {x:m.x+Math.cos(r)*(m.len+2),y:m.y-Math.sin(r)*(m.len+2),vx:Math.cos(r)*p*.135,vy:-Math.sin(r)*p*.135,w:gun(u,w)[4],slot:w,age:0}}function fire(w=+$('weapon').value){let u=units[turn];if(busy||over||!u.ammo[w])return;busy=true;u.hasFired=true;if(w)u.ammo[w]--;shots=gun(u,w)[4]===2?[-7,0,7].map(d=>launch(u,u.angle+d,u.power,w)):[launch(u,u.angle,u.power,w)];beep(150,.25);notice='Projectile away';sync()}

function impact(s){let [name,damage,r]=gun(units[turn],s.slot),w=s.w,total=0;for(let u of units){if(u.hp<=0)continue;let d=Math.hypot(u.x-s.x,ground(u.x)-25-s.y);if(d<r+22){let hit=Math.round(damage*(1-d/(r+22)));let actual=Math.min(u.hp,hit);u.hp-=actual;total+=actual;if(actual>0)damageLabels.push({x:u.x,y:Math.max(100,ground(u.x)-120),hit:actual,life:100,color:fxColors[w]});if(u!==units[turn])units[turn].credits+=actual;}}notice=name+' · '+total+' damage';for(let x=Math.max(0,Math.floor(s.x-r));x<Math.min(W,s.x+r);x++){let dy=Math.sqrt(Math.max(0,r*r-(x-s.x)**2));terrain[x]=Math.min(H-8,Math.max(terrain[x],s.y+dy*[.55,.75,.4,.45,1.25][w]))}effects.push({x:s.x,y:s.y,w,r,age:0,life:[38,65,28,65,75][w]});for(let i=0;i<[42,110,25,80,100][w];i++){let a=rnd(0,Math.PI*2),v=rnd(1,[5,9,5,8,7][w]);particles.push({x:s.x,y:s.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-2,life:rnd(18,60),size:rnd(1,w===1?7:4),w,smoke:(w===0||w===1||w===4)&&i%4===0});}beep([100,55,210,440,38][w],[.25,.65,.16,.5,.8][w]);}

function step(s){s.vx+=wind;s.vy+=gravity;s.x+=s.vx;s.y+=s.vy;s.age++;if(hitSupply(s))return false;if(s.x<0||s.x>=W||s.y>H||s.age>700)return false;if(s.y>=ground(s.x)||units.some(u=>u.hp>0&&s.age>5&&Math.abs(u.x-s.x)<18&&Math.abs(ground(u.x)-28-s.y)<25)){impact(s);return false}return true}

function mount(u,a=u.angle){let r=a*Math.PI/180,dir=Math.cos(r)>=0?1:-1,turret=[2,3,5].includes(u.t), offsets=[[25,58],[25,57],[10,83],[5,91],[25,57],[9,91]],o=offsets[u.t];return {x:u.x+dir*o[0],y:ground(u.x)-o[1],r,dir,turret,len:turret?24:25}}
