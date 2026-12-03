'use strict';

const types=[['XR-01 Vanguard',110,'#c5d9e1'],['M-06 Marauder',100,'#809b65'],['H-09 Titan',145,'#a99bbd'],['A-77 Longbow',95,'#d7a45e'],['S-13 Phantom',85,'#69b9c6'],['D-88 Behemoth',155,'#b66e59']];const guns=[['Rail mortar',40,48,0],['Siege rocket',65,80,2],['Scatter pod',28,32,2],['Plasma charge',85,95,1],['Bunker breaker',120,42,1]];const loadouts=[
[['Pulse Rifle',58,38,2,3],['Nova Grenade',72,75,2,1],['Ion Lance',100,32,1,4]],
[['Hydra Rockets',25,38,2,2],['Fragmentation Bomb',70,82,2,1],['Inferno Shell',83,90,1,1]],
[['Twin Siege Cannons',32,45,2,2],['Thunder Missile',90,65,2,1],['Graviton Bomb',110,48,1,4]],
[['Precision Shell',78,32,2,0],['Cluster Barrage',30,42,2,2],['Orbital Strike',115,55,1,4]],
[['Phase Bolt',70,42,2,3],['EMP Charge',64,95,2,3],['Phantom Missile',92,45,1,1]],
[['Earthshaker',85,75,2,1],['Seismic Bomb',95,95,2,4],['Apocalypse Cannon',125,50,1,4]]];

const worlds={'Highlands':['VERIDIAN IV',1.0,'#101f3b','#9bb6bd','#536b65'],'Desert':['KHEPRI IX',.82,'#39283c','#e5a16b','#a97749'],'Ruined city':['NEXUS PRIME',1.15,'#182334','#8c8e9e','#62666a'],'Lunar frontier':['SELENE-7',.5,'#05091c','#28354c','#686b80']};

// Projectile units are Canvas pixels and 60 Hz simulation ticks.
const projectileTuning = {
  speedPerPower: 0.18,
  referenceGravity: 0.23,
  maxWindSteps: 18,
  windStep: 0.001,
  minWindChange: 0.003,
  maxAge: 700,
};

const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
