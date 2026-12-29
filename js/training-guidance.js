'use strict';

const tutorialGuidance = {
  reminderMs:12000, pendingVoiceMs:8000, confirmationMs:250, emphasisMs:1100,
  chevronGap:15, margin:8,
  step:null, battle:null, voiceKey:'', cue:'', heard:false, voiceCompleted:false, waiting:0,
  idle:0, reminded:false, last:null, targets:[], bounds:null, frame:0
};

function trainingGuidanceOverlay(confirmed=false){
  const overlay=document.createElement('div');
  overlay.className='training-guide-overlay';
  overlay.setAttribute('aria-hidden','true');
  const corners=document.createElement('div');
  corners.className='training-guide-corners';
  for(let i=0;i<4;i++)corners.append(document.createElement('i'));
  overlay.append(corners);
  if(!confirmed){
    const ns='http://www.w3.org/2000/svg';
    const chevron=document.createElementNS(ns,'svg');
    chevron.setAttribute('viewBox','0 0 36 28');
    chevron.setAttribute('class','training-guide-chevron');
    const arrows=document.createElementNS(ns,'path');
    arrows.setAttribute('d','M3 3 18 13 33 3 M3 13 18 23 33 13');
    chevron.append(arrows);
    overlay.append(chevron);
  }else overlay.dataset.confirmed='';
  document.body.append(overlay);
  return overlay;
}

function trainingGuidanceBox(overlay,{left,top,right,bottom}){
  overlay.style.left=left+'px';
  overlay.style.top=top+'px';
  overlay.style.width=right-left+'px';
  overlay.style.height=bottom-top+'px';
}

function trainingGuidanceLayout(){
  const guide=tutorialGuidance;
  guide.frame=0;
  if(!guide.overlay||!guide.targets.length)return;
  const rects=guide.targets.filter(target=>target.isConnected).map(target=>target.getBoundingClientRect())
    .filter(rect=>rect.width&&rect.height);
  if(!rects.length){guide.overlay.hidden=true;return;}
  const bounds={left:Math.min(...rects.map(rect=>rect.left)),top:Math.min(...rects.map(rect=>rect.top)),
    right:Math.max(...rects.map(rect=>rect.right)),bottom:Math.max(...rects.map(rect=>rect.bottom))};
  guide.bounds=bounds;
  guide.overlay.hidden=false;
  trainingGuidanceBox(guide.overlay,bounds);
  const {left,top,right,bottom}=bounds,cx=(left+right)/2,cy=(top+bottom)/2;
  const gap=guide.chevronGap;
  const candidates=[
    ['above',cx,top-gap,0,-1],['below',cx,bottom+gap,0,1],
    ['left',left-gap,cy,-1,0],['right',right+gap,cy,1,0]
  ];
  const important=[...document.querySelectorAll('#campaignObjectiveHUD,#combatReadouts,#windWarning:not([hidden]),#equipmentInventory:not([hidden]) header')]
    .filter(node=>node.getClientRects().length).map(node=>node.getBoundingClientRect());
  const fits=([,x,y,dx,dy])=>{
    const area={left:x-22+Math.min(0,dx*29),right:x+22+Math.max(0,dx*29),
      top:y-22+Math.min(0,dy*29),bottom:y+22+Math.max(0,dy*29)};
    return area.left>=guide.margin&&area.top>=guide.margin&&area.right<=innerWidth-guide.margin&&
      area.bottom<=innerHeight-guide.margin&&!important.some(rect=>
        rect.left<area.right&&rect.right>area.left&&rect.top<area.bottom&&rect.bottom>area.top);
  };
  const within=( [,x,y])=>x>=22&&x<=innerWidth-22&&y>=22&&y<=innerHeight-22;
  const [side,x,y]=candidates.find(fits)??candidates.find(within)??candidates[0];
  guide.overlay.dataset.side=side;
  guide.overlay.style.setProperty('--training-chevron-x',Math.max(20,Math.min(innerWidth-20,x))-left+'px');
  guide.overlay.style.setProperty('--training-chevron-y',y-top+'px');
}

function queueTrainingGuidanceLayout(){
  if(!tutorialGuidance.frame)tutorialGuidance.frame=requestAnimationFrame(trainingGuidanceLayout);
}

function trainingGuidanceProgress(){
  tutorialGuidance.idle=0;
  tutorialGuidance.waiting=0;
  tutorialGuidance.last=null;
}

function trainingGuidanceShow(step,battle,targets,cue,confirmed){
  const guide=tutorialGuidance;
  const changed=guide.step!==step||guide.battle!==battle;
  const moved=targets.length!==guide.targets.length||targets.some((target,index)=>target!==guide.targets[index]);
  if(!changed&&!moved)return;
  const enteredControl=step&&(guide.selector===step.control||guide.selector===step.menuControl)&&
    guide.nextSelector!==guide.selector&&(guide.nextSelector===step.menuControl||guide.nextSelector===step.targetControl);
  if(guide.bounds&&(confirmed||!changed&&enteredControl)){
    guide.confirmation?.remove();
    const feedback=guide.confirmation=trainingGuidanceOverlay(true);
    trainingGuidanceBox(feedback,guide.bounds);
    setTimeout(()=>feedback.remove(),guide.confirmationMs);
  }
  if(changed){
    guide.step=step;guide.battle=battle;guide.cue=cue;guide.heard=!cue;guide.voiceCompleted=false;
    guide.voiceKey=cue?'guided-training:'+battle+':'+step.id:'';
    guide.reminded=false;
    clearTimeout(guide.emphasisTimer);
    guide.overlay?.removeAttribute('data-emphasis');
    combatComputer.discardQueued?.('guided-training:');
    if(cue)combatComputer.announce(guide.voiceKey,cue,2);
    trainingGuidanceProgress();
  }else if(guide.selector!==guide.nextSelector)trainingGuidanceProgress();
  guide.selector=guide.nextSelector;
  guide.targets=targets;
  guide.observer?.disconnect();
  if(!targets.length){
    guide.overlay?.remove();guide.overlay=null;guide.bounds=null;
    return;
  }
  guide.overlay??=trainingGuidanceOverlay();
  if(typeof ResizeObserver==='function'){
    guide.observer??=new ResizeObserver(queueTrainingGuidanceLayout);
    for(const target of targets)guide.observer.observe(target);
  }
  queueTrainingGuidanceLayout();
}

function tickTrainingGuidance(now){
  const guide=tutorialGuidance;
  if(!guide.step||!guide.targets.length)return;
  if(!inMatch||over){
    refreshCampaignGuideHighlight();
    return;
  }
  if(paused||document.hidden||windWarning||busy){guide.last=null;return;}
  if(guide.reminded||!guide.cue)return;
  const elapsed=guide.last===null?0:Math.max(0,Math.min(1000,now-guide.last));
  guide.last=now;
  const status=combatComputer.announcementState(guide.voiceKey);
  if(status==='playing'){
    guide.heard=false;
    guide.waiting=0;
    guide.idle=0;
    return;
  }
  if(status==='complete'&&!guide.voiceCompleted){
    // A bank can finish loading after the visual guidance started.
    guide.voiceCompleted=true;
    guide.heard=true;
    guide.idle=0;
    return;
  }
  if(!guide.heard){
    guide.waiting+=elapsed;
    if(status==='queued'&&guide.waiting<guide.pendingVoiceMs)return;
    guide.heard=true;
    return;
  }
  guide.idle+=elapsed;
  if(guide.idle<guide.reminderMs||!combatComputer.announcementIdle())return;
  guide.reminded=true;
  guide.overlay?.setAttribute('data-emphasis','');
  guide.emphasisTimer=setTimeout(()=>guide.overlay?.removeAttribute('data-emphasis'),guide.emphasisMs);
  combatComputer.announce(guide.voiceKey+':reminder',guide.cue,2);
}

if(typeof window!=='undefined'){
  window.addEventListener('resize',queueTrainingGuidanceLayout);
  document.getElementById('equipmentInventory').addEventListener('animationend',queueTrainingGuidanceLayout);
}
