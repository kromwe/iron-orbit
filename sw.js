'use strict';

const CACHE = 'iron-orbit-297-ipad-v13';
const PREVIOUS_CACHES = [
  'iron-orbit-28-ipad-v1', 'iron-orbit-28-ipad-v2', 'iron-orbit-28-ipad-v3',
  'iron-orbit-28-ipad-v4', 'iron-orbit-29-ipad-v5', 'iron-orbit-291-ipad-v6',
  'iron-orbit-292-ipad-v7', 'iron-orbit-293-ipad-v8', 'iron-orbit-294-ipad-v9', 'iron-orbit-295-ipad-v10', 'iron-orbit-296-ipad-v11', 'iron-orbit-2961-ipad-v12',
];
const RELEASE = '2.9.7';
const CHECKED_FILES = {
  // SHA-256 of the deployed bytes. See ARCHITECTURE.md.
  './index.html': 'sha256-ypF0z2jNWZ7kC2CWHKANhsRbeUGXKEhp5Lnw7k9/teg=',
  './manifest.webmanifest': 'sha256-HvYH1uKhytDEx+gtH6AD9V2Y9wb+xjE0QPF9fucfdjw=',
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
  './css/game.css': 'sha256-mS6pO6KsH40FvQI+4BXNp28K0sE32dFn8zHWp0WDSm0=',
  './js/config.js': 'sha256-FL/7JALlVbzmeDgTLjjzCns4maMAhQf+Bmbycj0+gp4=',
  './js/story.js': 'sha256-kmQb03kCo9fNuAx/SV+vnO1ZSR1qy4dYQGlNKIpht1M=',
  './js/storage.js': 'sha256-ERxxV+Usad7Od5QeZtSjwz32CyQANL1xvDOQlRcnccg=',
  './js/collision.js': 'sha256-S9gjwggFUHIKXjiVfnrt3j8tsC0QxsnHe61T/xHXakM=',
  './js/terrain.js': 'sha256-E+I0d5Mjq9PH3HmNs5F6V63MvX7EuZkKZwzsz20YuXo=',
  './js/combat.js': 'sha256-bwRCwuDzS9kP5SeGr+dGcykEKRYueiVn+gvjiuTNTo0=',
  './js/ai.js': 'sha256-wBm/ig44NL0CK40ZDCix7gDKyoU70J+5Kman4ym30sY=',
  './js/mech-damage.js': 'sha256-/V7eDAT3/d5c4yhPvEwKrOOG3JW7r1gGgDocaNOD3ZE=',
  './js/rendering.js': 'sha256-XpmVtY1iI6c2D9OpAUszjE38FjIPSZkVizyIrS2arSg=',
  './js/supply.js': 'sha256-n7C73yytaUPZ9sjYXfSo3pqO4LPXIv0H8x94J4JPSjE=',
  './js/ui.js': 'sha256-WAlCXBKOe8e6fvn3jx9dCzcC0BNkJbwrYWFoXRWIc9A=',
  './js/game.js': 'sha256-FE0TW04PqClPY+VamdWSw4kPVAe4v9JBCEHZKjudSdE=',
  './js/audio.js': 'sha256-3NLFuhsRIZLz7qNVPdypl1QeaxWnMlqsCqCjt5wcD94=',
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
