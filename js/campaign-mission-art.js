'use strict';

// Bounds are traced from the extracted intact alpha silhouette.
const campaignMissionArt=Object.freeze({
  colony_greenhouse:{name:'Agricultural Greenhouse',worldWidth:108,armour:153,aspect:140/410,
    panels:[[0,0.5,0.1,0.993],[0.1,0.414,0.2,0.993],[0.2,0.414,0.3,0.993],[0.3,0.336,0.4,0.993],[0.4,0.336,0.5,0.993],[0.5,0.264,0.6,0.993],[0.6,0.229,0.7,0.993],[0.7,0.407,0.8,0.993],[0.8,0.407,0.9,0.993],[0.9,0.471,1,0.993]]},
  colony_habitat:{name:'Civilian Habitat',worldWidth:104,armour:176,aspect:129/410,
    panels:[[0,0.372,0.1,0.992],[0.1,0.302,0.2,0.992],[0.2,0.302,0.3,0.992],[0.3,0.256,0.4,0.992],[0.4,0.295,0.5,0.992],[0.5,0.372,0.6,0.992],[0.6,0.271,0.7,0.992],[0.7,0.279,0.8,0.992],[0.8,0.186,0.9,0.992],[0.9,0.326,1,0.992]]},
  colony_grain_storage:{name:'Food Processing Facility',worldWidth:112,armour:163,aspect:127/410,
    panels:[[0,0.165,0.1,0.992],[0.1,0.039,0.2,0.992],[0.2,0.031,0.3,0.992],[0.3,0.039,0.4,0.992],[0.4,0.031,0.5,0.992],[0.5,0.244,0.6,0.992],[0.6,0.22,0.7,0.992],[0.7,0.094,0.8,0.992],[0.8,0.181,0.9,0.992],[0.9,0.339,1,0.992]]},
  industrial_ore_processor:{name:'Ore Processor',worldWidth:123,armour:187,aspect:161/410,
    panels:[[0,0.255,0.1,0.994],[0.1,0.186,0.2,0.994],[0.2,0.186,0.3,0.994],[0.3,0.261,0.4,0.994],[0.4,0.118,0.5,0.994],[0.5,0.118,0.6,0.994],[0.6,0.012,0.7,0.994],[0.7,0.46,0.8,0.994],[0.8,0.621,0.9,0.994],[0.9,0.702,1,0.994]]},
  industrial_fuel_refinery:{name:'Fuel Refinery',worldWidth:123,armour:198,aspect:167/410,
    panels:[[0,0.749,0.1,0.994],[0.1,0.234,0.2,0.994],[0.2,0.138,0.3,0.994],[0.3,0.138,0.4,0.994],[0.4,0.138,0.5,0.994],[0.5,0.389,0.6,0.994],[0.6,0.389,0.7,0.994],[0.7,0.024,0.8,0.994],[0.8,0.126,0.9,0.994],[0.9,0.743,1,0.994]]},
  industrial_comms_relay:{name:'Communications Relay',worldWidth:89,armour:153,aspect:234/410,
    panels:[[0,0.855,0.1,0.996],[0.1,0.474,0.2,0.996],[0.2,0.41,0.3,0.996],[0.3,0.423,0.4,0.996],[0.4,0.594,0.5,0.996],[0.5,0.611,0.6,0.996],[0.6,0.145,0.7,0.996],[0.7,0.154,0.8,0.996],[0.8,0.782,0.9,0.996],[0.9,0.816,1,0.996]]},
  convoy_cargo_truck:{name:'Covered Cargo Truck',worldWidth:75,aspect:146/410,
    panels:[[0,0.322,0.1,0.781],[0.1,0.116,0.2,0.911],[0.2,0.082,0.3,0.993],[0.3,0.007,0.4,0.911],[0.4,0.014,0.5,0.849],[0.5,0.014,0.6,0.877],[0.6,0.014,0.7,0.993],[0.7,0.014,0.8,0.979],[0.8,0.014,0.9,0.993],[0.9,0.007,1,0.747]]},
  convoy_fuel_tanker:{name:'Fuel Tanker',worldWidth:77,aspect:141/410,
    panels:[[0,0.319,0.1,0.794],[0.1,0.121,0.2,0.936],[0.2,0.092,0.3,0.993],[0.3,0.035,0.4,0.851],[0.4,0.014,0.5,0.872],[0.5,0.007,0.6,0.858],[0.6,0.014,0.7,0.993],[0.7,0.014,0.8,0.986],[0.8,0.007,0.9,0.993],[0.9,0.021,1,0.851]]},
  convoy_mining_truck:{name:'Mining Supply Truck',worldWidth:80,aspect:137/410,
    panels:[[0,0.292,0.1,0.803],[0.1,0.058,0.2,0.92],[0.2,0.051,0.3,0.993],[0.3,0.007,0.4,0.891],[0.4,0.088,0.5,0.839],[0.5,0.088,0.6,0.869],[0.6,0.088,0.7,0.993],[0.7,0.088,0.8,0.978],[0.8,0.088,0.9,0.993],[0.9,0.073,1,0.708]]},
});

const missionSpriteHandles=new Map();
const missionStructureFootprint=116;

function missionStructureWidth(unit){
  const rule=battlefieldStructureRegistry[unit.structureType];
  return (rule.worldWidth??missionObjectDefinition(unit.objectiveObject).worldWidth)*(unit.structureScale??1);
}

function missionStructureType(object){
  if(typeof battlefieldStructureRegistry==='undefined')return;
  return typeof object==='string'?(Object.hasOwn(campaignStructureAliases,object)?campaignStructureAliases[object]:Object.hasOwn(battlefieldStructureRegistry,object)?object:undefined):undefined;
}

function missionObjectDefinition(object){
  const known=Object.hasOwn(campaignMissionArt,object)?campaignMissionArt[object]:undefined;
  if(known||typeof battlefieldStructureRegistry==='undefined')return known;
  const rule=battlefieldStructureRegistry[missionStructureType(object)];
  if(rule)return {name:rule.name,worldWidth:rule.worldWidth??missionStructureFootprint,armour:rule.hp};
}

function standaloneStructureFrame(unit) {
  if(!unit.structureType||typeof battlefieldStructure==='undefined')return null;
  const part=battlefieldStructure(unit.structureType,unit.x,missionStructureWidth(unit));
  const state=fortressModuleHealthState(part,unit.hp,unit.max);
  const contacts=unit.structureFoundation==='none'?[0]:[-.43,-.215,0,.215,.43];
  const floor=Math.min(...contacts.map(ratio=>ground(clamp(unit.x+ratio*part.width,0,W-1))));
  return {part,state,floor,frame:fortressModuleFrame(part,state,floor)};
}

function loadLegacyMissionSprite(id){
  if(!Object.hasOwn(campaignMissionArt,id))return [];
  if(!missionSpriteHandles.has(id)){
    missionSpriteHandles.set(id,['intact','wreck'].map(frame=>
      loadImage('./assets/images/mission/'+id+'_'+frame+'.png?v='+gameBuild.version)));
  }
  return missionSpriteHandles.get(id).map(asset=>asset.ready);
}

function loadCampaignMissionArt(roster){
  const ticket=typeof battleAssetTicket==='number'?battleAssetTicket:undefined;
  const ids=new Set(roster.map(unit=>unit.objectiveObject).filter(Boolean));
  for(const id of missionSpriteHandles.keys())if(!ids.has(id))missionSpriteHandles.delete(id);
  const shared=roster.filter(unit=>unit.structureType);
  const types=[...new Set(shared.map(unit=>unit.structureType))];
  const legacy=roster.filter(unit=>unit.objectiveObject&&!unit.structureType);
  const ready=[...new Set(legacy.map(unit=>unit.objectiveObject))].flatMap(loadLegacyMissionSprite);
  if(types.length)ready.push(Promise.allSettled(loadBattlefieldStructureArt(types)).then(()=>{
    if(ticket!==undefined&&ticket!==battleAssetTicket)return;
    const fallback=shared.filter(unit=>{
      const images=modularFortressArt.get(unit.structureType);
      return ['operational','damaged','destroyed'].some(state=>!images?.[state]?.image.naturalWidth);
    });
    return Promise.allSettled([...new Set(fallback.map(unit=>unit.objectiveObject))].flatMap(loadLegacyMissionSprite));
  }));
  return ready;
}

function missionObjectPose(unit){
  const structure=standaloneStructureFrame(unit);
  if(structure)return {x:unit.x,y:structure.frame.y+structure.frame.height,width:structure.frame.width,
    height:structure.frame.height,angle:0,facing:1};
  const art=campaignMissionArt[unit.objectiveObject],width=art.worldWidth,height=width*art.aspect;
  const x=unit.x,foot=width*.37;
  const track=unit.objectiveAsset==='convoy';
  const left=ground(clamp(x-foot,0,W-1)),right=ground(clamp(x+foot,0,W-1));
  const maxPitch=track?campaignConvoyBalance.terrain.maxPitch:0;
  const angle=clamp(Math.atan2(right-left,foot*2),-maxPitch,maxPitch);
  const axleRise=Math.tan(angle)*foot;
  // A rigid wheelbase bridges a sharp crater lip instead of sinking into it.
  const y=track?Math.min(left+axleRise,right-axleRise):ground(clamp(x,0,W-1));
  return {x,y,width,height,angle,facing:track?-1:1};
}

function campaignMissionObjectBody(unit){
  const structure=standaloneStructureFrame(unit);
  if(structure){
    const {part,state,frame}=structure;
    const {structure:_,...body}=registeredTurretCollision(part,state,frame,unit.angle,3)??
      makeFortressCollisionBody(part,state,frame);
    return {...body,unit};
  }
  const {x,y,width,height,angle,facing}=missionObjectPose(unit);
  const cos=Math.cos(angle),sin=Math.sin(angle);
  const pieces=campaignMissionArt[unit.objectiveObject].panels.map(([l,t,r,b])=>{
    const panel=[[l,t],[r,t],[r,b],[l,b]];
    if(facing<0)panel.reverse();
    return panel.map(([u,v])=>{
      const localX=(u-.5)*width*facing,localY=(v-1)*height;
      return [localX*cos-localY*sin,localX*sin+localY*cos];
    });
  });
  return {unit,x,y,facing:1,pieces,width:width*cos+2*height*Math.abs(sin),
    height:height*cos+width*.5*Math.abs(sin)};
}

function drawCampaignMissionObject(unit){
  const structure=standaloneStructureFrame(unit);
  if(structure){
    const {part,state,frame,floor}=structure;
    const assets=modularFortressArt.get(part.type);
    const image=assets?.[state]?.image;
    if(image?.complete&&image.naturalWidth){
      if(unit.structureFoundation!=='none')drawTerrainStructureFoundation(frame,floor);
      paintBattlefieldStructure(part,frame,state,assets,image,{
        pose:{angle:unit.angle},tick:mechVisualTime(),motion:!windMotionReduced(),online:unit.hp>0
      });
      if(state!=='operational')drawWreckCombustion(g,part.x+frame.width*.12,frame.y+frame.height*.58,frame.width*.37,true);
      return;
    }
  }
  const pose=missionObjectPose(unit);
  const {x,y,width,height,angle,facing}=pose;
  const frame=missionSpriteHandles.get(unit.objectiveObject)?.[unit.hp>0?0:1]?.image;
  if(frame?.naturalWidth){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(facing,1);
    g.drawImage(frame,-width/2,-height,width,height);g.restore();
  }
  if(unit.hp<=0||unit.hp<unit.max*.30){
    drawWreckCombustion(g,x+width*.14,y-height*.34,width*.44,true);
  }
}

function drawTerrainStructureFoundation({x,width},floor){
  const bottom=floor;
  const pad=Math.min(7,width*.07);
  g.save();
  g.beginPath();
  g.moveTo(x+pad,bottom-2);
  g.lineTo(x+width-pad,bottom-2);
  for(const u of [.98,.75,.5,.25,.02]){
    const worldX=x+width*u;
    g.lineTo(worldX,Math.max(bottom+2,ground(clamp(worldX,0,W-1))));
  }
  g.closePath();
  g.fillStyle='#3c4144';
  g.fill();
  g.restore();
}

function drawCampaignObjectiveLabel(unit){
  const {x,y,height}=unit.objectiveObject?missionObjectPose(unit):
    {x:unit.x,y:mechBaseY(unit),height:mechSpriteHeight*mechScale(unit)};
  const name=(unit.objectiveAsset==='rescue'?'DISABLED '+unitIdentities[unit.enemyUnitId??playerUnitIds[unit.t]].callSign:
    missionObjectDefinition(unit.objectiveObject).name).toUpperCase();
  drawTacticalLabel(unit,x,y-height-8,name,unit.hp,unit.max,false,false,false,'HOSTILE');
}
