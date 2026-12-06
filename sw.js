'use strict';

const CACHE = 'iron-orbit-210-ipad-v21';
const PREVIOUS_CACHES = [
  'iron-orbit-28-ipad-v1', 'iron-orbit-28-ipad-v2', 'iron-orbit-28-ipad-v3',
  'iron-orbit-28-ipad-v4', 'iron-orbit-29-ipad-v5', 'iron-orbit-291-ipad-v6',
  'iron-orbit-292-ipad-v7', 'iron-orbit-293-ipad-v8', 'iron-orbit-294-ipad-v9', 'iron-orbit-295-ipad-v10', 'iron-orbit-296-ipad-v11', 'iron-orbit-2961-ipad-v12',
  'iron-orbit-297-ipad-v13',
  'iron-orbit-298-ipad-v14',
  'iron-orbit-299-ipad-v15',
  'iron-orbit-2991-ipad-v16',
  'iron-orbit-2910-ipad-v17',
  'iron-orbit-2910-ipad-v18',
  'iron-orbit-2911-ipad-v19',
  'iron-orbit-2912-ipad-v20',
];
const RELEASE = '2.10';
const CHECKED_FILES = {
  // SHA-256 of the deployed bytes. See ARCHITECTURE.md.
  './index.html': 'sha256-e1faUnbg30alHCzFudG2uYQXcbK97SmaOJeXMbIzSU0=',
  './manifest.webmanifest': 'sha256-HWoE+rTIc2HKHE8NqhoAVFAxAtBrHbbkNY+ftLK6NTM=',
  './assets/audio/Iron_theme.wav': 'sha256-GTTKeBpu7lWEAJmqHLdhOv4TC5TBqGA869paJH/+CHs=',
  './assets/images/vanguard-body.png': 'sha256-TVkN9MFKwS6BMEsEZyZc+6qBMZQsiKaELBkc6IVPPgs=',
  './assets/images/vanguard-weapon.png': 'sha256-47B64k1eNDCcQbmdfikm4rS1eEHd4p7AcjJZaccezJQ=',
  './assets/images/vanguard-wreck-clean.png': 'sha256-lu753MTXdsT/7e7LRqXSS0Kg4qcOqD808U/0UR48sYg=',
  './assets/images/chassis/marauder-body.png': 'sha256-A075EiZ7EhlmJRPgnORTZ9eTuHjZ87A+5r9c8ZCXHl4=',
  './assets/images/chassis/marauder-weapon.png': 'sha256-OVLMkU2FNW5oHkLbznmhiaEahzgW2cPZ+7h7XegqEGI=',
  './assets/images/chassis/marauder-wreck.png': 'sha256-AffEVQQY8CI3kcIxzGwSGWIf8NUy4epiqdplytCetJA=',
  './assets/images/chassis/titan-body.png': 'sha256-18VtpjS2nahe4htYwQ1KpS+ZqDxT1xcS0iQnmhkiE5Y=',
  './assets/images/chassis/titan-weapon.png': 'sha256-FEzhBMn40KZwfngFY4+/gcRsHb6BalSzvJJLezn4x9A=',
  './assets/images/chassis/titan-wreck.png': 'sha256-mjczcAdr5WccDA6+0+YRas+Tk0l3tlA36zohBgrIGIc=',
  './assets/images/chassis/longbow-body.png': 'sha256-eTkn0n8zYv/LrNd7H9sOg8YreztSDhYkraee1+BLGGU=',
  './assets/images/chassis/longbow-weapon.png': 'sha256-Yym0QmzitibozGilQXinyddohzFhBmYY3kPTneR/e24=',
  './assets/images/chassis/longbow-wreck.png': 'sha256-TdU6ODiO+gBZfwuX8MSWwW0FFSE+C3ZTEmLIaaFnv7o=',
  './assets/images/chassis/phantom-body.png': 'sha256-IWhuhnpG5UfvUsw+smgIoiguGNWys7Mh9lvOMQS46i8=',
  './assets/images/chassis/phantom-weapon.png': 'sha256-yjyOC1QLIE8avFAR4SLY1k4oG73/THxAD65UISLKGQE=',
  './assets/images/chassis/phantom-wreck.png': 'sha256-rnPXtKqoRtdwE+C7u71F/WeAtiBWV0AWb1FDAt0BX88=',
  './assets/images/chassis/behemoth-body.png': 'sha256-CWW7a7sk9UgsF0arTK45UWZV/3hZKlwlp6NXWZsXkXw=',
  './assets/images/chassis/behemoth-weapon.png': 'sha256-oldJJWy5Szb5wYzala3qq2bpmgUTS5NgRe/+JwYZLrI=',
  './assets/images/chassis/behemoth-wreck.png': 'sha256-6kPYIxEk805K5KMDynDSa5jX1g9WhwNDtgUV+E240Do=',
  './assets/images/weapons/apocalypse-cannon.png': 'sha256-qsPU619JM7pTVFJA6YI3H4E4SCJT1H0K0K0IpvJ6quE=',
  './assets/images/weapons/cluster-barrage.png': 'sha256-JUYikplXqzNkP1Etvl0GUFzkLvJcEjgZ77ekfjz3BO0=',
  './assets/images/weapons/cluster-submunition.png': 'sha256-YsGCYcwq6cWw9vbxUajwVZZtvzT2Tcy1dNzHuXoT9kA=',
  './assets/images/weapons/earthshaker.png': 'sha256-6uTChIN/ELPeL0pNZ0tRmSX5YYpZt7X9zL3BmUvN4lM=',
  './assets/images/weapons/emp-charge.png': 'sha256-wLu18iQNugvhM5cvNJSCu50tCobw+8+0J8j7FRyohoI=',
  './assets/images/weapons/fragmentation-bomb.png': 'sha256-grAyEBbGVwTHX/YBbOYxiuNXTzhsFym/oXjurKNPTac=',
  './assets/images/weapons/graviton-bomb.png': 'sha256-fEd/cOMN4ZWS3/FrAosao0RGLdKS8Mep/YGdCyrZc+Q=',
  './assets/images/weapons/hydra-rockets.png': 'sha256-Y5Y/hMdPR2owkauW7521Fd43EQ6lHwIB1w0C4Np7/YY=',
  './assets/images/weapons/hydra-submunition.png': 'sha256-KIY7Oh1JqHMizgSRNdsyIAllCAI1DW59Cbu8Z2O9QNU=',
  './assets/images/weapons/inferno-shell.png': 'sha256-j5F0tpl5bxAQjjeQq4utzBokz7m0THQwlUOaFXBusqM=',
  './assets/images/weapons/ion-lance.png': 'sha256-WPrZVXN4f8tvy9Z53Kr2orQg31PDY30ZaF+eHQlwfcs=',
  './assets/images/weapons/nova-grenade.png': 'sha256-nSasX6dxu6Pz+NJsX6eBYVp2h/jZj5KwSNSyp0NFykM=',
  './assets/images/weapons/orbital-strike.png': 'sha256-dQO/LFy5XLvkpxl7VFU/QQObO7H3EY8ax42BNs9K60w=',
  './assets/images/weapons/phantom-missile.png': 'sha256-HU1erbhvQzsQ/8pFGE3LPx9QSRAjtPEhtnFUM5VqCDM=',
  './assets/images/weapons/phase-bolt.png': 'sha256-djAtn+GFRKZbunOejGXP5WcqTcZSBMvsDvCAp9VqUOo=',
  './assets/images/weapons/precision-shell.png': 'sha256-8Edw7aZu4eDQ0O8mMN848yV7GDYUm92Kwz+3CZ10lFM=',
  './assets/images/weapons/pulse-rifle.png': 'sha256-74Q0/55ghYnU/9rJZ16bqJQ2v3bQdm1qgx1uo/0KDcc=',
  './assets/images/weapons/rail-mortar.png': 'sha256-mQPSO8Fu3oR4ekngXZi0EwwWPfZD2oHwgew9CqQmOKY=',
  './assets/images/weapons/seismic-bomb.png': 'sha256-nFezUcyFE6wqGU9pgzgNmfFhKgECG1ttr8Uip8HXbYM=',
  './assets/images/weapons/thunder-missile.png': 'sha256-0eEuh7+BC7SYVFnEg6S74ZIxvJ49yNflZYozc8D6FNU=',
  './assets/images/weapons/twin-siege-cannons.png': 'sha256-JKS2yCgUcP9MZgypURoRWSxJ8DBs7UBiNy3LS9JcQSo=',
  './assets/environments/desert/asset-manifest.json': 'sha256-htEccEvpJw9TmrAWo6vRiwwny9wxRsFFolJkuMx5CHw=',
  './assets/environments/desert/dust-1.png': 'sha256-lQV5A5p7YhCiDuyE5YOGFwZvs+Qb/jqr0Ep3XUCOZeE=',
  './assets/environments/desert/dust-2.png': 'sha256-OH17gxoDuaUnCuVZzvxq1CZF20C23IwbGaDciHlQFF0=',
  './assets/environments/desert/dust-3.png': 'sha256-60Huee82wkFnFJdRQMg/1Cp3cbr1Y4Bt1rC8D65wuAE=',
  './assets/environments/desert/geology-strip.webp': 'sha256-aQCascaKYkshtAJxEYA6HKFRLBRUcU3ird/sb+VjUfo=',
  './assets/environments/desert/mining-background.webp': 'sha256-54/1E+QPtrPJUu9UfvyKKzayFU3ixugjeX2t4NSPlHU=',
  './assets/environments/desert/mountain-background.webp': 'sha256-sKyDOyd5ajKjrXL0KTciBEUlKP92wceO723Y6baidt8=',
  './assets/environments/desert/refinery-background.webp': 'sha256-N4qR0wmQKr2NNT3RKLi1SE9g4snaNFAdBqKPszT5AEE=',
  './assets/environments/desert/scorched-rock.webp': 'sha256-/830Ie+F4jWx60xmMMjK0dynvzrNrW5JI757TSO4i2w=',
  './assets/environments/desert/surface-tile.webp': 'sha256-E5UVaePWV15JARBjG2UGSWt9X504oM31VVXfTE40QpA=',
  './css/game.css': 'sha256-ewt8rhPcDpXEpb/B3Fwn7R7GxJCKvop+WpkkxPZ0hAg=',
  './js/config.js': 'sha256-dWnrc/KSeogbNWj5vjgEwpp3deztYuqAyPtSroqCY0Q=',
  './js/story.js': 'sha256-9BmJudCeub4bRCBnRHZQYUkRR4Y4nZe3zYyYENXBSMI=',
  './js/storage.js': 'sha256-Li3I2/fe2BzVydrbyxamGPMkFFZHC+lupNz7SaWXqEI=',
  './js/collision.js': 'sha256-S9gjwggFUHIKXjiVfnrt3j8tsC0QxsnHe61T/xHXakM=',
  './js/atmosphere.js': 'sha256-nUMUw+JE/Oe/wwxdHmIXbkCAwVMzDAYzahHpRGq11dk=',
  './js/terrain.js': 'sha256-qS3Vf80J763gVJkV5jFM+U9uRaPvj9xWQb5a/Gs2dug=',
  './js/combat.js': 'sha256-H5HjIt9sSE4K3/CahYMCXIZtwngEHDUYqCAsm9kroK4=',
  './js/ai.js': 'sha256-75+xu6gO6wMMXG4GWwSTIsGO5qg+hNE954oDvJm548U=',
  './js/mech-damage.js': 'sha256-Lgub4L5sUI+7C7pojZ88Q1qHtHmpkqB6lEG9wH2Rrzw=',
  './js/rendering.js': 'sha256-9R4g4e1rj39fnDknkVxh7eAaRdIDAsdb63C1ulVKEEE=',
  './js/supply.js': 'sha256-Xks2x0/nw3S3LpZTvAlqMrLkFeXsuD4Q6bi+jEf7hsE=',
  './js/ui.js': 'sha256-d+FjMF9Ss26xZnOTJHS7LBN2n99wCigNaTcxZXC9JA8=',
  './js/field-manual.js': 'sha256-tK8nfd425DJhwrNwMNXMY/tRR9fuk8w3IQOTReFq0ws=',
  './js/game.js': 'sha256-ryJoARbriLP2VWm9eAdNVw6MUQLfBlCa/7Hzz2d6a/I=',
  './js/audio.js': 'sha256-33QvMV3vq2ML/0loLcXSraUFxjcS1oi46+D2tjNEGhI=',
  './js/register-sw.js': 'sha256-60T8saBsgLozle/ye9s5bP6Fu8igSs7RAvzgiNkSkL8=',
};
const STATIC_ASSETS = [
  './icon.png',
  './icon512.png',
  './assets/images/highlands.jpg',
  './assets/images/desert.jpg',
  './assets/images/ruined-city.jpg',
  './assets/images/lunar-frontier.jpg',
  './assets/images/supply-aircraft.png',
];
const scope = self.registration.scope;
const indexURL = new URL('./index.html', scope);
const files = new Map([
  ...Object.entries(CHECKED_FILES).map(([path, integrity]) => {
    const url = new URL(path, scope);
    if (url.pathname !== indexURL.pathname) url.searchParams.set('v', RELEASE);
    return [url.href, integrity];
  }),
  ...STATIC_ASSETS.map(path => [new URL(path, scope).href, '']),
]);

function releaseRequest(url, integrity) {
  return new Request(url, {cache: 'reload', integrity});
}

self.addEventListener('install', event => {
  // addAll commits the precache only after every request succeeds and passes its integrity check.
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll([...files].map(([url, integrity]) => releaseRequest(url, integrity)))));
});

// The default waiting lifecycle keeps the previous release in control until its pages close.
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all(PREVIOUS_CACHES.map(name => caches.delete(name))));
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const shell = request.mode === 'navigate' && url.origin === indexURL.origin &&
    (url.pathname === new URL(scope).pathname || url.pathname === indexURL.pathname);
  const key = shell ? indexURL.href : url.href;
  if (!files.has(key)) return;

  event.respondWith(caches.open(CACHE).then(cache => cache.match(key))
    .then(response => response || fetch(releaseRequest(key, files.get(key))))
    .catch(() => shell
      ? new Response('Iron Orbit could not load this release. Reopen while online to retry.', {status: 503})
      : Response.error()));
});
