'use strict';

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js', {updateViaCache: 'none'}).then(registration => {
    const showWaitingUpdate = () => {
      if (!registration.active || !registration.waiting) return;
      for (const id of ['menuUpdate', 'pauseUpdate']) {
        const notice = document.getElementById(id);
        notice.textContent = 'Update ready. Save any progress, then close all Iron Orbit pages and reopen.';
        notice.hidden = false;
      }
    };

    const panel=document.getElementById('offlineAssets');
    const button=document.getElementById('prepareOffline');
    const status=document.getElementById('offlineAssetStatus');
    if(panel&&button&&status){
      const requestStatus=()=>{
        const active=navigator.serviceWorker.controller??registration.active;
        panel.hidden=!active;
        active?.postMessage({type:'offline-status'});
      };
      navigator.serviceWorker.addEventListener('message',event=>{
        if(event.data?.type!=='offline-assets')return;
        const {message,completed,total}=event.data;
        button.disabled=message==='ready'||message==='preparing';
        status.textContent=message==='ready'?'All game assets available offline.':
          message==='error'?'Offline download could not finish. Retry while online.':
          message==='preparing'?(total?'Downloading '+completed+' / '+total:'Preparing download…'):
          completed+' / '+total+' assets stored. Download the rest for full offline play.';
      });
      button.onclick=()=> (navigator.serviceWorker.controller??registration.active)?.postMessage({type:'offline-prepare'});
      navigator.serviceWorker.addEventListener('controllerchange',requestStatus);
      navigator.serviceWorker.ready.then(requestStatus);
    }
    showWaitingUpdate();
    const watchInstallation = () => {
      registration.installing?.addEventListener('statechange', showWaitingUpdate);
    };
    watchInstallation();
    registration.addEventListener('updatefound', watchInstallation);
  }).catch(console.warn);
}
