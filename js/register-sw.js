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

    showWaitingUpdate();
    const watchInstallation = () => {
      registration.installing?.addEventListener('statechange', showWaitingUpdate);
    };
    watchInstallation();
    registration.addEventListener('updatefound', watchInstallation);
  }).catch(console.warn);
}
