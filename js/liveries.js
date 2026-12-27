'use strict';

// These faces are bare or low-chroma in the source. Coloured armour on all
// articulated layers is selected by its source pigment instead of a tint radius.
const armorPanels=Object.freeze({
  stalker:{hull:[
    [[.214,.183],[.35,.198],[.46,.265],[.44,.334],[.255,.314],[.168,.255]],
    [[.53,.175],[.72,.191],[.847,.227],[.76,.265],[.604,.245]]
  ]},
  executor:{hull:[
    [[.03,.34],[.15,.206],[.319,.167],[.311,.234],[.205,.25],[.122,.385]],
    [[.628,.138],[.715,.099],[.886,.143],[.976,.257],[.832,.229],[.728,.36],[.635,.344]],
    [[.378,.325],[.496,.269],[.563,.312],[.511,.455],[.423,.439]]
  ],upper:[[[.21,.20],[.75,.14],[.87,.43],[.60,.62],[.23,.49]]]},
  command:{structure:[
    [[.135,.516],[.414,.433],[.409,.90],[.085,.913]],
    [[.586,.433],[.867,.516],[.919,.913],[.591,.90]]
  ],wreck:[
    [[.099,.634],[.377,.344],[.376,.788],[.107,.824]],
    [[.508,.350],[.822,.631],[.854,.842],[.531,.793]]
  ]},
  power:{structure:[
    [[.338,.167],[.558,.167],[.555,.698],[.342,.698]],
    [[.613,.303],[.768,.303],[.770,.707],[.612,.705]]
  ],wreck:[
    [[.316,.421],[.516,.404],[.535,.698],[.332,.725]],
    [[.642,.217],[.823,.219],[.822,.737],[.645,.722]]
  ]},
  radar:{structure:[
    [[.241,.539],[.674,.545],[.828,.936],[.126,.943]]
  ],wreck:[[[.257,.479],[.52,.543],[.643,.814],[.144,.82]]]},
  shield:{structure:[
    [[.158,.70],[.351,.61],[.38,.913],[.112,.926]],
    [[.428,.625],[.582,.625],[.652,.945],[.356,.945]],
    [[.652,.61],[.835,.703],[.887,.922],[.625,.916]]
  ],wreck:[[[.15,.596],[.815,.555],[.867,.807],[.105,.825]]]},
  turretA:{upper:[[[.127,.17],[.39,.08],[.58,.10],[.574,.33],[.429,.55],[.116,.60]]],
    structure:[[[.207,.54],[.72,.54],[.83,.943],[.126,.943]]],
    wreck:[[[.137,.235],[.36,.066],[.545,.086],[.516,.666],[.188,.670]]]},
  turretB:{upper:[[[.127,.17],[.39,.08],[.58,.10],[.574,.33],[.429,.55],[.116,.60]]],
    structure:[[[.207,.54],[.72,.54],[.83,.943],[.126,.943]]],
    wreck:[[[.164,.197],[.377,.058],[.584,.11],[.569,.64],[.181,.665]]]},
  artillery:{upper:[[[.146,.206],[.422,.10],[.552,.13],[.548,.375],[.374,.60],[.124,.59]]],
    structure:[[[.175,.539],[.726,.513],[.859,.946],[.113,.946]]],
    wreck:[[[.256,.416],[.464,.256],[.64,.294],[.689,.696],[.323,.762]]]}
});

const liveryInsignias=Object.freeze({
  'crimson-dominion':['M3 4 12 1 21 4v10l-9 8-9-8z M2 6l8 4 2-4 2 4 8-4-3 7-4 1-3 5-3-5-4-1z', 'evenodd'],
  'obsidian-syndicate':['M12 0l3 9 8 3-8 3-3 9-3-9-8-3 8-3z M12 5l1 6 6 1-6 1-1 6-1-6-6-1 6-1z', 'evenodd'],
  'iron-marauders':['M3 5l4-2 2-2h6l2 2 4 2v9l-4 2-2 7-3-4-3 4-2-7-4-2z M6 9l5 2-1 3-4-2z M18 9l-5 2 1 3 4-2z', 'evenodd'],
  'helix-coalition':['M12 1 22 7v10l-10 6L2 17V7z M7 17c-1-5 9-6 10-11m-10 12c0-4 9-5 10-11M9 9h6m-7 3h8m-7 3h6'],
  'axiom-directorate':['M12 1 12.4 2.9 12.9 16.1 20.8 19.4 23.5 21.8 20.1 21.8 14.3 17.7 12.9 17.7 12.5 18.6 14.2 18.6 14.8 21.1 16 21.3 16.8 22.6 7.2 22.6 8 21.3 9.2 21.1 9.8 18.6 11.5 18.6 11.1 17.7 9.7 17.7 3.9 21.8 .5 21.8 3.2 19.4 11.1 16.1 11.6 2.9Z M10.9 4.7 10.8 9.7 5.9 17.6 4 18.4 2.9 17.6Z M13.1 4.7 21.1 17.6 20 18.4 18.1 17.6 13.2 9.7Z','evenodd',.42],
  'zenith-ascendancy':['M.5 2.7 10.4 10.8 10 13.5 2.6 8.9Z M3.2 10.7 9.8 14.5 9.2 18.2 8 15.5 4.4 13.6Z M23.5 2.7 21.4 8.9 14 13.5 13.6 10.8Z M20.8 10.7 19.6 13.6 16 15.5 14.8 18.2 14.2 14.5Z M12 7.4 13.8 18.2 12 21.1 10.2 18.2Z','evenodd',.42],
  'bastion-authority':['M2.8 3 6.8 2 6.8 4.6 9.8 3.8 9.8 1.1 14.2 1.1 14.2 3.8 17.2 4.6 17.2 2 21.2 3 21.2 8.2 12 5.8 2.8 8.2Z M2.8 9.7 5.8 9 5.8 17.1 6.7 17.8 6.7 8.7 12 7.3 17.3 8.7 17.3 17.8 18.2 17.1 18.2 9 21.2 9.7 21.2 17.1 13.8 23 13.8 12.7 10.2 12.7 10.2 23 2.8 17.1Z','evenodd',.42],
  'frontier-collective':['M5.4 6.5 12 2.1 18.6 6.5 18.6 11.2 12 6.8 5.4 11.2Z M.6 15.5 10.8 8.7 10.8 13.5 .6 20.4Z M23.4 15.5 13.2 8.7 13.2 13.5 23.4 20.4Z M6.4 17.7 9.8 15.4 12 16.8 14.2 15.4 17.6 17.7 12 21.4Z','evenodd',.42],
  'local-militia':['M2 2.7 6 2.3 6 2.6 9.8 1.9 9.2 2.7 15.8 2.5 15 3.2 17.3 2.3 20.1 2.2 18.9 3.8 21 2.3 22.4 2.3 22.1 15.3 20.3 16.8 22.4 15.9 22.3 20.6 21.6 21 21.5 21.5 17.7 21.7 17.6 21.4 14.1 22.1 14.7 21.4 10.3 21.6 11.3 20.8 8.9 21.6 2.6 21.9 4.2 19.9 1.4 21.4 1.4 17 2.1 15.5 1.4 15.9 1.4 12.6 2.9 11.4 1.4 12.3 1.4 3.6Z M4 6.6 5.5 8.1 6.7 8.1 7.8 7 7.8 5.9 6.1 4.4 Q8.4 4 9.5 6.1 Q10 7 9.4 8.7 L11.7 11.1 10.5 12.3 8 9.8 Q4.2 11 4 6.6Z M13.1 12.7 18.3 17.7 18.3 18.1 17 19.4 16.6 19.4 11.9 13.9Z M5.7 17.7 15 8.1 13.8 6.5 13.8 5.8 15.3 4.3 15.8 4.3 20.1 8.3 20.1 9 19 10.2 18.3 10.2 16.7 9 7.6 19.5 7 19.5 5.7 18.4Z','evenodd',0],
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
  stalker:{hull:[[.676,.219,.112,.057,-.20]]},
  jackal:{hull:[[.287,.303,.076,.12,.15]]},
  enforcer:{hull:[[.344,.428,.116,.114,.07,.072,.073]],
    plate:[[.658,.462,.31,.24,0,.247,.171]],
    limb:[[.586,.239,.131,.089,.06,.085,.067,true]]},
  juggernaut:{hull:[[.490,.383,.132,.124,.04]],
    damaged:[[.902,.355,.119,.151,.12,.077,.125]],
    wreck:[[.705,.391,.078,.131,-.05,.054,.095]]},
  hellfire:{hull:[[.304,.282,.136,.072,.04,.083,.051]]},
  spectre:{quadruped:[[.356,.393,.138,.129,-.10,.083,.090]]},
  scorpion:{quadruped:[[.448,.666,.135,.20,-.06,.101,.144]]},
  executor:{hull:[[.759,.219,.117,.098,-.13]]},
  leviathan:{hull:[[.920,.381,.100,.112,.06,.066,.092]]},
  scouter:{vehicle:[[.331,.550,.119,.114,-.10,.078,.091]],
    wreck:[[.513,.715,.074,.061,.03,.050,.042]]},
  rampart:{vehicle:[[.266,.482,.103,.134,.04,.069,.105]],
    plate:[[.529,.603,.132,.148,.04,.104,.114]],
    wreck:[[.388,.382,.075,.078,.23,.056,.064]]},
  barrage:{vehicle:[[.404,.339,.115,.112,.03,.078,.096]],
    wreck:[[.412,.233,.099,.107,.02,.062,.079],[.721,.343,0,0,0,.032,.047]]},
  thunderbolt:{vehicle:[[.311,.451,.111,.128,.03,.071,.098]],
    wreck:[[.511,.563,.091,.083,.03,.063,.061]]},
  talon:{wing:[[.727,.694,.122,.111,.26,.092,.093],[.776,.364,0,0,0,.046,.073]]},
  wraith:{wing:[[.675,.523,.110,.100,.16,.073,.075]]},
  harbinger:{wing:[[.413,.450,.078,.074,.18,.048,.062]]},
  viper:{helicopter:[[.660,.513,.056,.083,-.16,.041,.054],[.910,.443,0,0,0,.027,.043]]},
  command:{cloth:[[.509,.533,.082,.181,-.018,.060,.121]]},
  'command-wreck':{cloth:[[.439,.449,.059,.179,0,.037,.136]]},
  foundation:{cloth:[[.500,.434,.056,.277,0,.046,.238]]},
  radar:{structure:[[.52,.72,.22,.18,-.09]]},
  power:{structure:[[.44,.445,.16,.15,-.035]]},
  shield:{structure:[[.50,.824,.12,.13,.01]]},
  turretA:{upper:[[.322,.251,.105,.16,-.05]]},
  turretB:{upper:[[.323,.263,.103,.16,-.04]]},
  artillery:{upper:[[.354,.310,.10,.13,-.18]]},
});

const fortressFabric=Object.freeze({
  command:[[.442,.392],[.574,.392],[.570,.816],[.511,.849],[.446,.820]],
  'command-wreck':[[.397,.247],[.488,.269],[.474,.772],[.431,.819],[.397,.742]],
  foundation:[[.453,.203],[.548,.208],[.547,.671],[.500,.806],[.452,.666]]
});

function insideArmorPolygon(contour,u,v){
  let inside=false;
  for(let i=0,j=contour.length-1;i<contour.length;j=i++){
    const [x,y]=contour[i],[px,py]=contour[j];
    if((v<y)!==(v<py)&&u<x+(v-y)*(px-x)/(py-y))inside=!inside;
  }
  return inside;
}

function onBannerFabric(profile,u,v){
  const contour=fortressFabric[profile];
  if(!contour)return false;
  return insideArmorPolygon(contour,u,v);
}

const factionInsigniaPaths=new Map(),factionInsigniaImages=new Map();
function drawFactionInsignia(ctx,faction,colour){
  const source=faction.insignia?.tactical;
  if(source&&typeof Image!=='undefined'){
    let image=factionInsigniaImages.get(source);
    if(!image){
      image=new Image();
      image.src=source;
      factionInsigniaImages.set(source,image);
    }
    if(image.complete&&image.naturalWidth)ctx.drawImage(image,0,0,24,24);
    return;
  }
  const id=faction.insignia?.simplified;
  const key=Object.hasOwn(liveryInsignias,id)?id:'generic';
  const [drawing,fillRule,strokeWidth=1.16]=liveryInsignias[key];
  let path=factionInsigniaPaths.get(key);
  if(!path){path=new Path2D(drawing);factionInsigniaPaths.set(key,path);}
  ctx.fillStyle=ctx.strokeStyle=colour;
  ctx.lineJoin='round';
  if(fillRule)ctx.fill(path,fillRule);
  if(strokeWidth){ctx.lineWidth=strokeWidth;ctx.stroke(path);}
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

function armorPigment(r,g,b){
  const red=r-Math.max(g,b);
  return r>=31 && red>=Math.max(10,r*.26) && g-b<=red*.30+2;
}

function protectedArmorDetails(profile,mask,rect,u,v,r,g,b){
  // Yellow lamps and safety paint are materials of their own. The atlas
  // registrations below also retain red optics and exposed missile noses.
  if(r>62&&r-g>7&&g-b>(r-g)*.83+10)return true;
  if(profile==='stalker'&&mask==='hull'&&u>.712&&v>.275&&v<.366)return true;
  if(profile==='barrage'&&mask==='plate'&&u>.565&&v<.77)return true;
  if((profile==='turretA'||profile==='turretB')&&mask==='upper'&&u<.285&&v>.185&&v<.35)return true;
  if(profile==='artillery'&&mask==='upper'&&u<.277&&v>.278&&v<.45)return true;
  if(profile==='hellfire'){
    const x=rect[0]+u*rect[2],y=rect[1]+v*rect[3];
    return y<74&&((x>92&&x<161)||(x>539&&x<616));
  }
  if(profile==='leviathan'&&(mask==='hull'||mask==='wreck')&&u>.245&&u<.337&&v>.13&&v<.193)return true;
  if(profile==='juggernaut'&&mask==='limb'&&r>210&&g>r*.34&&b<r*.35)return true;
  return false;
}

function repairArmorInsignia(original,w,h,col,row,[cx,cy,,,,rx,ry,darkInk]){
  const p=(row*w+col)*4;
  const u=(col+.5)/w-cx,v=(row+.5)/h-cy;
  if(Math.abs(u)>rx||Math.abs(v)>ry)return null;
  const r=original[p],g=original[p+1],b=original[p+2];
  // Dark scrapes and exposed fasteners belong to the plate. Reconstruct the
  // printed paint from neighbouring texture only where the old ink is visible.
  if(armorPigment(r,g,b)||Math.min(r,g,b)<(darkInk?25:52)||Math.max(r,g,b)-Math.min(r,g,b)>97)return null;
  const samples=[];
  for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,1],[-1,1],[1,-1]]){
    for(const reach of [.25,.45,.67,.90,1.15]){
      const x=col+Math.round(dx*rx*w*reach),y=row+Math.round(dy*ry*h*reach);
      if(x<0||x>=w||y<0||y>=h)continue;
      const q=(y*w+x)*4;
      if(original[q+3]>215&&armorPigment(original[q],original[q+1],original[q+2])){
        samples.push([original[q],original[q+1],original[q+2]]);
        break;
      }
    }
  }
  if(!samples.length)return null;
  samples.sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]);
  const grain=(g%13)-6;
  return samples[Math.floor(samples.length/2)].map(channel=>channel+grain);
}

function armorTexture(pixels,w,h,rect,maskName,faction,profile,repairs,stamp){
  const rgba=pixels.data,original=repairs.length?rgba.slice():rgba;
  const panels=armorPanels[profile]?.[maskName];
  const primary=factionRGB(faction.palette.primary);
  const average=.213*primary[0]+.715*primary[1]+.072*primary[2];
  const reflectance=faction.appearance?.paintLight??0;
  const accent=factionRGB(faction.palette.accent).map(channel=>Math.round(195+channel*.21));
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const p=(row*w+col)*4;
    if(!rgba[p+3])continue;
    const u=(col+.5)/w,v=(row+.5)/h;
    let r=original[p],g=original[p+1],b=original[p+2];
    if(profile==='command'&&onBannerFabric(maskName==='wreck'?'command-wreck':'command',u,v)||
        protectedArmorDetails(profile,maskName,rect,u,v,r,g,b))continue;
    let repair=null;
    for(const site of repairs){
      repair=repairArmorInsignia(original,w,h,col,row,site);
      if(repair)break;
    }
    if(repair)[r,g,b]=repair;
    const light=.213*r+.715*g+.072*b;
    const neutral=Math.max(r,g,b)-Math.min(r,g,b)<52;
    const paint=armorPigment(r,g,b)||neutral&&light>30&&panels?.some(contour=>insideArmorPolygon(contour,u,v));
    const ink=stamp?stamp[p+3]/255*.91*Math.min(1,light/47):0;
    if(!paint&&!ink)continue;
    // Keep source luminance and use the faction pigment's chroma. Deep panel
    // seams and baked specular highlights retain their original tonal range.
    // Pale paint lifts illuminated plate midtones while holding deep seams and specular detail.
    const paintLight=reflectance?light+reflectance*(1-(2*light/255-1)**2):light;
    const chroma=Math.min(1.04,light/40,(255-light)/89);
    for(let c=0;c<3;c++){
      const dyed=paint?paintLight+(primary[c]-average)*chroma:[r,g,b][c];
      rgba[p+c]=dyed*(1-ink)+accent[c]*(.66+light/525)*ink;
    }
  }
}

function bannerTexture(pixels,w,h,faction,profile,repairs,stamp){
  const rgba=pixels.data,original=repairs.length?rgba.slice():rgba;
  const primary=factionRGB(faction.palette.primary);
  const accent=factionRGB(faction.palette.accent).map(c=>Math.round(221+c*.11));
  for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const p=(row*w+col)*4,u=(col+.5)/w,v=(row+.5)/h;
    const alpha=rgba[p+3]/255;
    if(!alpha)continue;
    const fabric=onBannerFabric(profile,u,v);
    const originalMark=fabric&&repairs.some(([cx,cy,,,,rx,ry])=>
      Math.max(Math.abs(u-cx)/rx,Math.abs(v-cy)/ry)<1);
    const [r,g,b,repair]=originalMark?replacePrintedPigment(original,w,h,col,row,profile):
      [rgba[p],rgba[p+1],rgba[p+2],0];
    const light=.213*r+.715*g+.072*b;
    const pigment=originalRedPaint(r,g,b)&&fabric;
    const ink=stamp&&pigment?stamp[p+3]/255*.95*Math.max(.61,Math.min(1,(light+13)/71)):0;
    const dye=pigment?.98:0,paintAlpha=Math.max(repair,dye);
    const total=ink+paintAlpha*(1-ink);
    for(let c=0;c<3;c++){
      const printed=light*.54+primary[c]*(.47+light/480);
      const substrate=repair&&!dye?[r,g,b][c]:printed;
      rgba[p+c]=total?(substrate*paintAlpha*(1-ink)+accent[c]*(.68+light/590)*ink)/total:0;
    }
    rgba[p+3]=255*alpha*total;
  }
}

function armorInsigniaRegistration(profile,maskName,rect){
  const sites=factionPaintSites[profile];
  if(profile==='juggernaut'&&maskName==='hull'&&rect[2]>190)return sites.damaged;
  if(profile==='enforcer'&&maskName==='limb'&&rect[0]!==194)return null;
  return sites?.[maskName];
}

function liveryOverlay(source,rect,maskName,faction,profile=liveryProfile,reflected=false){
  let id=liveryImages.get(source);
  if(id===undefined){id=++liveryImageId;liveryImages.set(source,id);}
  const key=[id,...rect,maskName,faction.id,profile??'',reflected].join('/');
  if(liveryCache.has(key)){
    const cached=liveryCache.get(key);liveryCache.delete(key);liveryCache.set(key,cached);
    return cached;
  }
  const [x,y,width,height]=rect,ratio=Math.min(1,(maskName==='limb'?224:384)/Math.max(width,height));
  const canvas=document.createElement('canvas');
  const w=canvas.width=Math.max(1,Math.round(width*ratio));
  const h=canvas.height=Math.max(1,Math.round(height*ratio));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,x,y,width,height,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h),rgba=pixels.data;
  const registrations=armorInsigniaRegistration(profile,maskName,rect);
  const cloth=maskName==='cloth';
  const sites=insigniaSurface(registrations??[],rgba,w,h);
  const repairs=registrations?.filter(site=>site[5])??[];
  let stamp;
  if(sites.some(site=>site[2])){
    ctx.clearRect(0,0,w,h);
    tracePaintedInsignias(ctx,faction,sites,w,h,reflected);
    stamp=ctx.getImageData(0,0,w,h).data;
  }
  if(!cloth)armorTexture(pixels,w,h,rect,maskName,faction,profile,repairs,stamp);
  else bannerTexture(pixels,w,h,faction,profile,repairs,stamp);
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

function factionPaintedSprite(ctx,source,mask,rect){
  const faction=liveryIdentity;
  if(!mask||!faction?.appearance)return null;
  try{
    const {a,b,c,d}=ctx.getTransform();
    return liveryOverlay(source,rect,mask,faction,liveryProfile,a*d-b*c<0).canvas;
  }catch{return null;}
}

function paintFactionLayer(ctx,source,mask,...args){
  const width=source.naturalWidth||source.width,height=source.naturalHeight||source.height;
  const cropped=args.length===8;
  const rect=cropped?args.slice(0,4):[0,0,width,height];
  const [x,y,w=width,h=height]=cropped?args.slice(4):args;
  const painted=factionPaintedSprite(ctx,source,mask,rect);
  if(!painted||mask==='cloth')ctx.drawImage(source,...args);
  if(painted)ctx.drawImage(painted,x,y,w,h);
}
