'use strict';

if ('serviceWorker' in navigator && window.isSecureContext) {
  const workers=navigator.serviceWorker;
  workers.register('./sw.js',{updateViaCache:'none'}).then(registration=>{
    if(!registration)return;
    const menuNotice=document.getElementById('menuUpdate');
    const pauseNotice=document.getElementById('pauseUpdate');
    const root=document.documentElement;
    const canRestart=()=>!document.hidden&&!document.querySelector('dialog[open]')&&
      ['match','strategy','story'].every(id=>document.getElementById(id).hidden)&&
      (!document.getElementById('titleScreen').hidden||
       !document.getElementById('menu').hidden&&!document.getElementById('commandHome').hidden)&&
      (typeof deploymentTimer==='undefined'||deploymentTimer===null)&&
      (typeof gamepadActionHeld!=='function'||!gamepadActionHeld());
    let activating=false, waitingWorker, lastCheck=0, checkTimer, checkedAtSafeScreen=false;
    const setBuilding=active=>{
      root.toggleAttribute('data-updating-release',active);
      document.body.inert=active;
    };
    document.addEventListener('keydown',event=>{
      if(!activating)return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },true);

    function inspectWaiting(){
      const waiting=registration.waiting;
      if(waiting!==waitingWorker){
        waitingWorker=waiting;
        checkedAtSafeScreen=false;
      }
      if(!waiting||!workers.controller||activating)return;
      const ready=canRestart();
      if(!ready)checkedAtSafeScreen=false;
      menuNotice.hidden=pauseNotice.hidden=false;
      pauseNotice.textContent='Update ready. It will install when you return to Mission Control.';
      if(!ready)return;
      if(checkedAtSafeScreen)return;
      checkedAtSafeScreen=true;
      activating=true;
      setBuilding(true);
      menuNotice.textContent='Installing update…';
      const channel=new MessageChannel();
      const decline=()=>{
        clearTimeout(timeout);
        channel.port1.close();
        activating=false;
        setBuilding(false);
        menuNotice.textContent='Update ready. Close other Iron Orbit windows and return to Mission Control.';
      };
      const timeout=setTimeout(decline,8000);
      channel.port1.onmessage=event=>{
        if(event.data?.accepted!==true){decline();return;}
        clearTimeout(timeout);
        channel.port1.close();
        // The page remains inert until its new controller takes over.
      };
      waiting.postMessage({type:'activate-release',from:gameBuild.build},[channel.port2]);
    }

    workers.addEventListener('controllerchange',()=>{
      if(activating&&registration.active===workers.controller){
        window.location.reload();
        return;
      }
      inspectWaiting();
    });

    function watchInstallation(){
      const installing=registration.installing;
      if(!installing)return;
      const changed=()=>{
        if(installing.state==='installed'||installing.state==='redundant'){
          installing.removeEventListener('statechange',changed);
          inspectWaiting();
        }
      };
      installing.addEventListener('statechange',changed);
      changed();
    }
    function checkRelease(){
      if(document.hidden||navigator.onLine===false)return;
      checkedAtSafeScreen=false;
      inspectWaiting();
      if(Date.now()-lastCheck<60000||registration.waiting||registration.installing)return;
      lastCheck=Date.now();
      registration.update().then(inspectWaiting).catch(()=>{});
    }
    const safeObserver=new MutationObserver(inspectWaiting);
    for(const id of ['titleScreen','menu','commandHome','match','strategy','story'])
      safeObserver.observe(document.getElementById(id),{attributes:true,attributeFilter:['hidden']});
    registration.addEventListener('updatefound',watchInstallation);
    document.addEventListener('visibilitychange',checkRelease);
    window.addEventListener('online',checkRelease);
    window.addEventListener('focus',checkRelease);
    window.addEventListener('pagehide',()=>clearInterval(checkTimer));
    window.addEventListener('pageshow',()=>{
      clearInterval(checkTimer);
      checkTimer=setInterval(checkRelease,300000);
      checkRelease();
    });
    watchInstallation();
    checkRelease();
    checkTimer=setInterval(checkRelease,300000);

    const panel=document.getElementById('offlineAssets');
    const button=document.getElementById('prepareOffline');
    const status=document.getElementById('offlineAssetStatus');
    if(panel&&button&&status){
      const requestStatus=()=>{
        const active=workers.controller??registration.active;
        panel.hidden=!active;
        active?.postMessage({type:'offline-status'});
      };
      workers.addEventListener('message',event=>{
        if(event.data?.type!=='offline-assets'||event.source!==(workers.controller??registration.active))return;
        const {message,completed,total}=event.data;
        button.disabled=message==='ready'||message==='preparing';
        status.textContent=message==='ready'?'All game assets available offline.':
          message==='error'?'Offline download could not finish. Retry while online.':
          message==='preparing'?(total?'Downloading '+completed+' / '+total:'Preparing download…'):
          completed+' / '+total+' assets stored. Download the rest for full offline play.';
      });
      button.onclick=()=> (workers.controller??registration.active)?.postMessage({type:'offline-prepare'});
      workers.addEventListener('controllerchange',requestStatus);
      workers.ready.then(requestStatus);
    }
  }).catch(console.warn);
}
