'use strict';

// Each mask registers paintable plates in local sprite coordinates. Mask
// ellipses are softly feathered and also constrained by source opacity.
const factionArmorMasks = Object.freeze({
  hull:{plates:[[.45,.38,.32,.21],[.70,.63,.19,.16]],anchor:[.49,.43]},
  quadruped:{plates:[[.39,.40,.25,.22],[.70,.49,.23,.20]],anchor:[.47,.46]},
  upper:{plates:[[.51,.38,.32,.22],[.31,.58,.14,.19]],anchor:[.51,.42]},
  wing:{plates:[[.42,.48,.29,.18],[.68,.65,.20,.15]],anchor:[.53,.53]},
  helicopter:{plates:[[.52,.53,.30,.20],[.75,.54,.18,.11]],anchor:[.50,.53]},
  vehicle:{plates:[[.48,.40,.36,.18],[.71,.58,.19,.14]],anchor:[.49,.43]},
  plate:{plates:[[.48,.43,.30,.28]],anchor:[.48,.43]},
  limb:{plates:[[.49,.46,.25,.26]],anchor:null},
  structure:{plates:[[.49,.70,.36,.20]],anchor:null},
  cloth:{plates:[[.50,.58,.155,.50]],anchor:null},
  wreck:{plates:[[.45,.56,.31,.23],[.68,.47,.21,.21]],anchor:[.48,.55]},
});

const liveryInsignias=Object.freeze({
  'crimson-dominion':['M3 4 12 1 21 4v10l-9 8-9-8z M2 6l8 4 2-4 2 4 8-4-3 7-4 1-3 5-3-5-4-1z', 'evenodd'],
  'obsidian-syndicate':['M12 0l3 9 8 3-8 3-3 9-3-9-8-3 8-3z M12 5l1 6 6 1-6 1-1 6-1-6-6-1 6-1z', 'evenodd'],
  'iron-marauders':['M3 5l4-2 2-2h6l2 2 4 2v9l-4 2-2 7-3-4-3 4-2-7-4-2z M6 9l5 2-1 3-4-2z M18 9l-5 2 1 3 4-2z', 'evenodd'],
  'helix-coalition':['M12 1 22 7v10l-10 6L2 17V7z M7 17c-1-5 9-6 10-11m-10 12c0-4 9-5 10-11M9 9h6m-7 3h8m-7 3h6'],
  generic:['M12 2 21 7v10l-9 5-9-5V7z M7 12h10m-5-5v10', 'evenodd']
});
const liveryCache=new Map(),liveryImages=new WeakMap();
const liveryMemoryLimit=12*1024*1024;
let liveryMemory=0,liveryImageId=0,liveryIdentity=null,liveryProfile=null,liveryBuilds=0;

function factionRGB(color){
  return [1,3,5].map(index=>parseInt(color.slice(index,index+2),16));
}

const factionHudStyles=new Map();

function factionHudStyle(id){
  if(!id)return null;
  if(factionHudStyles.has(id))return factionHudStyles.get(id);
  const faction=phase3Forces.faction(id);
  if(!faction?.appearance)return null;
  const primary=factionRGB(faction.palette.primary);
  const contrast=rgb=>{
    const linear=rgb.map(value=>{
      const v=value/255;
      return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
    });
    // The critical-armour backdrop is the lighter of the two panel fills.
    return (.2126*linear[0]+.7152*linear[1]+.0722*linear[2]+.05)/.064;
  };
  let rgb=primary;
  for(let blend=0;contrast(rgb)<5&&blend<1;blend+=.025)
    rgb=primary.map(channel=>Math.round(channel+(255-channel)*blend));
  const style={color:'#'+rgb.map(channel=>channel.toString(16).padStart(2,'0')).join(''),
    code:faction.appearance.code,faction};
  factionHudStyles.set(id,style);
  return style;
}

function drawFactionHudRole(ctx,style,label,x,y,width){
  ctx.textAlign='left';ctx.fillStyle=style.color;
  ctx.save();ctx.translate(x,y-8);ctx.scale(8/24,8/24);
  drawFactionInsignia(ctx,style.faction,style.color);
  ctx.restore();
  const critical=label.endsWith(' · CRITICAL');
  const role=critical?label.slice(0,-11):label;
  ctx.fillText(role,x+11,y,width-11);
  if(critical){
    ctx.fillStyle='#ffcb91';
    ctx.fillText(' · CRITICAL',x+11+ctx.measureText(role).width,y);
  }
  ctx.textAlign='center';
}

function factionContrastIssues(registry,sectors){
  const issues=[];
  const distance=(a,b)=>Math.hypot(...factionRGB(a).map((component,index)=>component-factionRGB(b)[index]));
  for(const [sector,ids] of Object.entries(sectors)){
    const records=[...new Set(ids)].map(id=>registry.faction(id));
    if(records.some(record=>!record))throw Error('Unknown faction in sector '+sector);
    for(let i=0;i<records.length;i++)for(let j=i+1;j<records.length;j++){
      const [a,b]=[records[i],records[j]];
      const distinctPattern=a.appearance?.pattern!==b.appearance?.pattern;
      const distinctBadge=a.appearance?.code!==b.appearance?.code&&a.insignia?.simplified!==b.insignia?.simplified;
      if(!distinctBadge||(!distinctPattern&&distance(a.palette.primary,b.palette.primary)<85&&
          distance(a.palette.secondary,b.palette.secondary)<65&&distance(a.palette.accent,b.palette.accent)<65))
        issues.push({sector,factions:[a.id,b.id]});
    }
  }
  return issues;
}

function withFactionLivery(id,draw,profile=null){
  const previous=liveryIdentity,previousProfile=liveryProfile;
  liveryIdentity=id?phase3Forces.faction(id):null;
  liveryProfile=profile;
  try{return draw();}
  finally{liveryIdentity=previous;liveryProfile=previousProfile;}
}

function liveryCacheStats(){
  return {entries:liveryCache.size,bytes:liveryMemory,limit:liveryMemoryLimit,builds:liveryBuilds};
}

// Normalized registrations in the approved source layers. Each insignia sits
// on a single painted surface. The second aircraft marking is overpainted
// using its original panel colour rather than adding a second new emblem.
const factionPaintSites=Object.freeze({
  stalker:{hull:[[.53,.36,.145,.086,-.13]]},
  jackal:{hull:[[.55,.32,.16,.145,.09]]},
  enforcer:{hull:[[.51,.36,.15,.12,-.06]],plate:[[.50,.48,.21,.18,0]]},
  juggernaut:{hull:[[.49,.40,.17,.15,.13]]},
  hellfire:{hull:[[.48,.42,.16,.13,-.11]]},
  spectre:{quadruped:[[.48,.61,.14,.19,.01]]},
  scorpion:{quadruped:[[.448,.666,.135,.20,-.06,.101,.144]]},
  executor:{hull:[[.46,.41,.18,.16,-.09]]},
  leviathan:{hull:[[.46,.39,.16,.14,.05]],plate:[[.49,.46,.20,.18,-.07]]},
  scouter:{vehicle:[[.56,.41,.16,.19,-.11]]},
  rampart:{vehicle:[[.51,.43,.15,.17,-.08]]},
  barrage:{vehicle:[[.53,.45,.15,.18,-.05]]},
  thunderbolt:{vehicle:[[.48,.42,.15,.18,.07]]},
  talon:{wing:[[.708,.694,.144,.112,.26,.106,.105],[.77,.356,0,0,0,.052,.079]]},
  wraith:{wing:[[.668,.521,.124,.105,.16,.071,.084]]},
  harbinger:{wing:[[.413,.452,.087,.092,.18,.052,.070]]},
  viper:{helicopter:[[.66,.514,.067,.099,-.16,.045,.075],[.909,.446,0,0,0,.028,.057]]},
  command:{cloth:[[.509,.533,.082,.181,-.018,.060,.121]]},
  foundation:{cloth:[[.500,.434,.056,.277,0,.046,.238]]},
  radar:{structure:[[.57,.705,.19,.16,-.09]]},
  power:{structure:[[.44,.445,.16,.15,-.035]]},
  shield:{structure:[[.50,.819,.12,.13,.01]]},
  turretA:{upper:[[.322,.251,.105,.16,-.05]]},
  turretB:{upper:[[.323,.263,.103,.16,-.04]]},
  artillery:{upper:[[.354,.310,.10,.13,-.18]]},
});

const fortressFabric=Object.freeze({
  command:[[.442,.392],[.574,.392],[.570,.816],[.511,.849],[.446,.820]],
  foundation:[[.453,.203],[.548,.208],[.547,.671],[.500,.806],[.452,.666]]
});

function onBannerFabric(profile,u,v){
  const contour=fortressFabric[profile];
  if(!contour)return false;
  let inside=false;
  for(const [i,[x,y]] of contour.entries()){
    const [px,py]=contour[(i+contour.length-1)%contour.length];
    if((v<y)!==(v<py)&&u<x+(v-y)*(px-x)/(py-y))inside=!inside;
  }
  return inside;
}

const factionInsigniaPaths=new Map();
function drawFactionInsignia(ctx,faction,colour){
  const id=faction.insignia?.simplified;
  const key=Object.hasOwn(liveryInsignias,id)?id:'generic';
  const [drawing,fillRule]=liveryInsignias[key];
  let path=factionInsigniaPaths.get(key);
  if(!path){path=new Path2D(drawing);factionInsigniaPaths.set(key,path);}
  ctx.fillStyle=ctx.strokeStyle=colour;
  ctx.lineWidth=1.16;ctx.lineJoin='round';
  if(fillRule)ctx.fill(path,fillRule);
  ctx.stroke(path);
}

function paintPattern(pattern,u,v){
  if(pattern==='chevron')return Math.abs(u-.50)<.10+v*.13;
  if(pattern==='split')return u+.55*v>.67;
  if(pattern==='bands')return ((u+.28*v)*6)%1>.73;
  return (u>.55&&v<.56)||(u<.43&&v>.56);
}

function originalRedPaint(r,g,b){
  return r>65&&r>g*1.36&&r>b*1.28&&g<b*1.43+9;
}

function insigniaSurface(sites,rgba,w,h){
  return sites?.filter(([u,v,mw,mh])=>!mw||[-.36,0,.36].every(du=>[-.36,0,.36].every(dv=>{
    const col=Math.floor((u+du*mw)*w),row=Math.floor((v+dv*mh)*h);
    return rgba[(row*w+col)*4+3]>=210;
  })))??[];
}

function tracePaintedInsignias(ctx,faction,sites,w,h,reflected){
  for(const [u,v,mw,mh,turn] of sites){
    if(!mw)continue;
    ctx.save();ctx.translate(u*w,v*h);
    ctx.rotate(turn);ctx.scale((reflected?-1:1)*mw*w/24,mh*h/24);
    ctx.translate(-12,-12);drawFactionInsignia(ctx,faction,'#fff');ctx.restore();
  }
}

function replacePrintedPigment(original,w,h,col,row,fabric){
  const p=(row*w+col)*4;
  const r=original[p],g=original[p+1],b=original[p+2],L=.213*r+.715*g+.072*b;
  const fabricDye=(red,green,blue)=>originalRedPaint(red,green,blue)&&(!fabric||green<red*.59);
  if(fabricDye(r,g,b)||L<(fabric?48:64))return [r,g,b,0];
  // Only sample the neighbouring red paint on the registered panel. Bright
  // scratches elsewhere, serial lettering and bare metal lie outside it.
  for(const distance of (fabric?[.025,.050,.082,.12,.16,.22]:[.025,.050,.082])){
    const dx=Math.max(1,Math.round(w*distance)),dy=Math.max(1,Math.round(h*distance));
    for(const [ox,oy] of [[-dx,0],[dx,0],[0,dy],[0,-dy],[-dx,dy],[dx,dy]]){
      const x=col+ox,y=row+oy;
      if(x<0||x>=w||y<0||y>=h||fabric&&!onBannerFabric(fabric,(x+.5)/w,(y+.5)/h))continue;
      const q=(y*w+x)*4;
      if(original[q+3]>210&&fabricDye(original[q],original[q+1],original[q+2])){
        const grain=(original[p+1]%11)-5;
        return [original[q]+grain,original[q+1]+grain,original[q+2]+grain,.97];
      }
    }
  }
  return [r,g,b,0];
}

function liveryOverlay(source,rect,maskName,faction,profile=liveryProfile,reflected=false){
  let id=liveryImages.get(source);
  if(id===undefined){id=++liveryImageId;liveryImages.set(source,id);}
  const key=[id,...rect,maskName,faction.id,profile??'',reflected].join('/');
  if(liveryCache.has(key)){
    const cached=liveryCache.get(key);liveryCache.delete(key);liveryCache.set(key,cached);
    return cached;
  }
  const mask=factionArmorMasks[maskName];
  const [x,y,width,height]=rect,ratio=Math.min(1,384/Math.max(width,height));
  const canvas=document.createElement('canvas');
  const w=canvas.width=Math.max(1,Math.round(width*ratio));
  const h=canvas.height=Math.max(1,Math.round(height*ratio));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,x,y,width,height,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h),rgba=pixels.data;
  const unitSites=factionPaintSites[profile];
  const registrations=unitSites?.[maskName];
  const generic=!unitSites||maskName==='wreck'&&unitSites.cloth===undefined;
  const sites=insigniaSurface(registrations??(generic&&mask.anchor?[[...mask.anchor,.132,.14,0]]:[]),rgba,w,h);
  const repairs=registrations?.filter(site=>site[5])??[];
  const original=repairs.length?rgba.slice():rgba;
  let stamp;
  if(sites.some(site=>site[2])){
    ctx.clearRect(0,0,w,h);
    tracePaintedInsignias(ctx,faction,sites,w,h,reflected);
    stamp=ctx.getImageData(0,0,w,h).data;
  }
  const primary=factionRGB(faction.palette.primary),secondary=factionRGB(faction.palette.secondary);
  const accent=factionRGB(faction.palette.accent).map(c=>Math.round(221+c*.11));
  const pigmentSurface=maskName==='wing'||maskName==='helicopter'||profile==='scorpion'&&maskName==='quadruped';
  const cloth=maskName==='cloth';
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const p=(row*w+col)*4,u=(col+.5)/w,v=(row+.5)/h;
    const alpha=rgba[p+3]/255;
    if(!alpha)continue;
    const fabric=cloth&&onBannerFabric(profile,u,v);
    const originalMark=(!cloth||fabric)&&repairs.some(([cx,cy,,,,rx,ry])=>{
      const dx=Math.abs(u-cx)/rx,dy=Math.abs(v-cy)/ry;
      return cloth?Math.max(dx,dy)<1:dx*dx+dy*dy<1;
    });
    const [r,g,b,repair]=originalMark?replacePrintedPigment(original,w,h,col,row,fabric?profile:null):
      [rgba[p],rgba[p+1],rgba[p+2],0];
    const L=.213*r+.715*g+.072*b;
    let coverage=0;
    for(const [cx,cy,rx,ry] of mask.plates){
      const radius=((u-cx)/rx)**2+((v-cy)/ry)**2;
      coverage=Math.max(coverage,Math.min(1,(1-radius)*2.6));
    }
    const pigment=originalRedPaint(r,g,b);
    const chroma=Math.max(r,g,b)-Math.min(r,g,b);
    const light=Math.max(0,Math.min(1,(L-27)/36,(244-L)/43));
    const lamp=Math.max(0,Math.min(1,(138-chroma)/49));
    const material=cloth?pigment&&fabric:(pigmentSurface||originalMark)&&pigment;
    const stripe=!cloth&&paintPattern(faction.appearance.pattern,u,v);
    const paint=stripe?secondary:primary;
    const ink=stamp&&(!cloth||pigment&&fabric)?stamp[p+3]/255*.95*Math.max(.61,Math.min(1,(L+13)/71)):0;
    const dye=material?.98:cloth?0:coverage*light*lamp*(stripe?.50:.79);
    const paintAlpha=Math.max(repair,dye);
    const total=ink+paintAlpha*(1-ink);
    for(let c=0;c<3;c++){
      const printed=cloth||pigmentSurface&&pigment?L*.54+paint[c]*(.47+L/480):L*.59+paint[c]*(.18+L/420);
      const substrate=repair&&!dye?[r,g,b][c]:printed;
      rgba[p+c]=total?(substrate*paintAlpha*(1-ink)+accent[c]*(.68+L/590)*ink)/total:0;
    }
    rgba[p+3]=255*alpha*total;
  }
  ctx.putImageData(pixels,0,0);
  const bytes=w*h*4;
  while(liveryMemory+bytes>liveryMemoryLimit&&liveryCache.size){
    const first=liveryCache.keys().next().value;
    liveryMemory-=liveryCache.get(first).bytes;liveryCache.delete(first);
  }
  const entry={canvas,bytes};
  liveryCache.set(key,entry);liveryMemory+=bytes;liveryBuilds++;
  return entry;
}

function paintFactionLayer(ctx,source,mask,...args){
  ctx.drawImage(source,...args);
  const faction=liveryIdentity;
  if(!mask||!faction?.appearance)return;
  const nativeWidth=source.naturalWidth||source.width,nativeHeight=source.naturalHeight||source.height;
  const cropped=args.length===8;
  const rect=cropped?args.slice(0,4):[0,0,nativeWidth,nativeHeight];
  const [x,y,w=nativeWidth,h=nativeHeight]=cropped?args.slice(4):args;
  let painted;
  try{
    const {a,b,c,d}=ctx.getTransform();
    painted=liveryOverlay(source,rect,mask,faction,liveryProfile,a*d-b*c<0);
  }catch{return;}
  ctx.drawImage(painted.canvas,x,y,w,h);
}
