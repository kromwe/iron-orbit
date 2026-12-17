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
  wreck:{plates:[[.45,.56,.31,.23],[.68,.47,.21,.21]],anchor:[.48,.55]},
});

const liveryInsignias=Object.freeze({
  'crimson-dominion':'M3 4 12 1 21 4v10l-9 8-9-8z M2 6l8 4 2-4 2 4 8-4-3 7-4 1-3 5-3-5-4-1z',
  'obsidian-syndicate':'M12 0l3 9 8 3-8 3-3 9-3-9-8-3 8-3z M12 5l1 6 6 1-6 1-1 6-1-6-6-1 6-1z',
  'iron-marauders':'M3 5l4-2 2-2h6l2 2 4 2v9l-4 2-2 7-3-4-3 4-2-7-4-2z M6 9l5 2-1 3-4-2z M18 9l-5 2 1 3 4-2z',
  'helix-coalition':'M12 1 22 7v10l-10 6L2 17V7z M7 17c-1-5 9-6 10-11m-10 12c0-4 9-5 10-11M9 9h6m-7 3h8m-7 3h6',
  generic:'M12 2 21 7v10l-9 5-9-5V7z M7 12h10m-5-5v10'
});
const liveryCache=new Map(),liveryImages=new WeakMap();
const liveryMemoryLimit=12*1024*1024;
let liveryMemory=0,liveryImageId=0,liveryIdentity=null,liveryBuilds=0;

function factionRGB(color){
  return [1,3,5].map(index=>parseInt(color.slice(index,index+2),16));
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

function withFactionLivery(id,draw){
  const previous=liveryIdentity;
  liveryIdentity=id?phase3Forces.faction(id):null;
  try{return draw();}
  finally{liveryIdentity=previous;}
}

function liveryCacheStats(){
  return {entries:liveryCache.size,bytes:liveryMemory,limit:liveryMemoryLimit,builds:liveryBuilds};
}

function liveryBadge(faction){
  const canvas=document.createElement('canvas');canvas.width=90;canvas.height=42;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#12171e';ctx.fillRect(0,0,90,42);
  ctx.strokeStyle=faction.palette.accent;ctx.lineWidth=3;ctx.strokeRect(2,2,86,38);
  ctx.save();ctx.translate(7,7);ctx.scale(1.15,1.15);
  ctx.lineWidth=1.2;ctx.lineJoin='round';
  const shape=new Path2D(liveryInsignias[faction.insignia?.simplified]??liveryInsignias.generic);
  if(faction.insignia?.simplified!=='helix-coalition'){ctx.fillStyle=faction.palette.accent;ctx.fill(shape,'evenodd');}
  ctx.stroke(shape);ctx.restore();
  ctx.fillStyle='#f2ede6';ctx.font='bold 19px monospace';ctx.textAlign='center';
  ctx.fillText(faction.appearance.code,58,28,48);
  return canvas;
}

function paintPattern(pattern,u,v){
  if(pattern==='chevron')return Math.abs(u-.50)<.10+v*.13;
  if(pattern==='split')return u+.55*v>.67;
  if(pattern==='bands')return ((u+.28*v)*6)%1>.73;
  return (u>.55&&v<.56)||(u<.43&&v>.56);
}

function liveryOverlay(source,rect,maskName,faction){
  let id=liveryImages.get(source);
  if(id===undefined){id=++liveryImageId;liveryImages.set(source,id);}
  const key=[id,...rect,maskName,faction.id].join('/');
  if(liveryCache.has(key)){
    const cached=liveryCache.get(key);liveryCache.delete(key);liveryCache.set(key,cached);return cached;
  }
  const mask=factionArmorMasks[maskName];
  const [x,y,width,height]=rect, ratio=Math.min(1,384/Math.max(width,height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(width*ratio));canvas.height=Math.max(1,Math.round(height*ratio));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,x,y,width,height,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height), rgba=pixels.data;
  const anchor=mask.anchor&&[[0,0],[-.10,0],[.10,0],[0,.085],[0,-.085]]
    .map(([du,dv])=>[mask.anchor[0]+du,mask.anchor[1]+dv])
    .find(([u,v])=>[-.09,0,.09].every(du=>[-.038,0,.038].every(dv=>
      rgba[(Math.floor((v+dv)*canvas.height)*canvas.width+
        Math.floor((u+du)*canvas.width))*4+3]>=225)));
  const primary=factionRGB(faction.palette.primary),secondary=factionRGB(faction.palette.secondary);
  for(let row=0;row<canvas.height;row++)for(let col=0;col<canvas.width;col++){
    const p=(row*canvas.width+col)*4, u=(col+.5)/canvas.width,v=(row+.5)/canvas.height;
    let opacity=0;
    for(const [cx,cy,rx,ry] of mask.plates){
      const radius=((u-cx)/rx)**2+((v-cy)/ry)**2;
      opacity=Math.max(opacity,Math.min(1,(1-radius)*2.6));
    }
    const r=rgba[p],g=rgba[p+1],b=rgba[p+2], L=.213*r+.715*g+.072*b;
    const chroma=Math.max(r,g,b)-Math.min(r,g,b);
    // Leave shadowed joints, polished highlights and saturated lamps untouched.
    const light=Math.max(0,Math.min(1,(L-27)/36,(244-L)/43));
    const lamp=Math.max(0,Math.min(1,(138-chroma)/49));
    const stripe=paintPattern(faction.appearance.pattern,u,v);
    const paint=stripe?secondary:primary;
    for(let c=0;c<3;c++)rgba[p+c]=Math.max(0,Math.min(255,L*.59+paint[c]*(.18+L/420)));
    rgba[p+3]=rgba[p+3]*opacity*light*lamp*(stripe?.50:.79);
  }
  ctx.putImageData(pixels,0,0);
  const badge=anchor?liveryBadge(faction):null;
  const bytes=(canvas.width*canvas.height+(badge?badge.width*badge.height:0))*4;
  while(liveryMemory+bytes>liveryMemoryLimit&&liveryCache.size){
    const first=liveryCache.keys().next().value;
    liveryMemory-=liveryCache.get(first).bytes;liveryCache.delete(first);
  }
  const entry={canvas,badge,anchor,bytes};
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
  try{painted=liveryOverlay(source,rect,mask,faction);}
  catch{return;}
  ctx.drawImage(painted.canvas,x,y,w,h);
  if(painted.badge){
    const matrix=ctx.getTransform();
    const reflected=matrix.a*matrix.d-matrix.b*matrix.c<0;
    const size=Math.min(w*.25,h*.55);
    ctx.save();ctx.translate(x+w*painted.anchor[0],y+h*painted.anchor[1]);
    if(reflected)ctx.scale(-1,1);
    ctx.drawImage(painted.badge,-size/2,-size*.235,size,size*.47);
    ctx.restore();
  }
}
