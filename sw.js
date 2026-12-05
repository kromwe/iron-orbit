'use strict';

const CACHE = 'iron-orbit-2961-ipad-v12';
const PREVIOUS_CACHES = [
  'iron-orbit-28-ipad-v1', 'iron-orbit-28-ipad-v2', 'iron-orbit-28-ipad-v3',
  'iron-orbit-28-ipad-v4', 'iron-orbit-29-ipad-v5', 'iron-orbit-291-ipad-v6',
  'iron-orbit-292-ipad-v7', 'iron-orbit-293-ipad-v8', 'iron-orbit-294-ipad-v9', 'iron-orbit-295-ipad-v10', 'iron-orbit-296-ipad-v11',
];
const RELEASE = '2.9.6.1';
const CHECKED_FILES = {
  // SHA-256 of the deployed bytes. See ARCHITECTURE.md.
  './index.html': 'sha256-8olTrDMnCdhKcFkr2tGc6+DkbKQVa7ko36fva6liEnc=',
  './manifest.webmanifest': 'sha256-MNiSt0OaUTEq/GKE72m92O0u+BAisCX13Cg8MWsaq+k=',
  './assets/audio/Iron_theme.wav': 'sha256-GTTKeBpu7lWEAJmqHLdhOv4TC5TBqGA869paJH/+CHs=',
  './assets/images/vanguard-body.png': 'sha256-TVkN9MFKwS6BMEsEZyZc+6qBMZQsiKaELBkc6IVPPgs=',
  './assets/images/vanguard-weapon.png': 'sha256-47B64k1eNDCcQbmdfikm4rS1eEHd4p7AcjJZaccezJQ=',
  './assets/images/vanguard-wreck.png': 'sha256-pbyvwzuiKuOIBbP1VhcNkh6Z0bjrvhRbXRTi/FuReng=',
  './css/game.css': 'sha256-mS6pO6KsH40FvQI+4BXNp28K0sE32dFn8zHWp0WDSm0=',
  './js/config.js': 'sha256-FL/7JALlVbzmeDgTLjjzCns4maMAhQf+Bmbycj0+gp4=',
  './js/story.js': 'sha256-kmQb03kCo9fNuAx/SV+vnO1ZSR1qy4dYQGlNKIpht1M=',
  './js/storage.js': 'sha256-ERxxV+Usad7Od5QeZtSjwz32CyQANL1xvDOQlRcnccg=',
  './js/collision.js': 'sha256-S9gjwggFUHIKXjiVfnrt3j8tsC0QxsnHe61T/xHXakM=',
  './js/terrain.js': 'sha256-E+I0d5Mjq9PH3HmNs5F6V63MvX7EuZkKZwzsz20YuXo=',
  './js/combat.js': 'sha256-bwRCwuDzS9kP5SeGr+dGcykEKRYueiVn+gvjiuTNTo0=',
  './js/ai.js': 'sha256-wBm/ig44NL0CK40ZDCix7gDKyoU70J+5Kman4ym30sY=',
  './js/mech-damage.js': 'sha256-ahmhwdAt0eDb+2Y6ByeaPKHH3HT+c0zClv07WrEWaDA=',
  './js/rendering.js': 'sha256-Sf78LzuMIaEXI71YW91ymUAP2iF3aM3Neh0hu9VAUt0=',
  './js/supply.js': 'sha256-n7C73yytaUPZ9sjYXfSo3pqO4LPXIv0H8x94J4JPSjE=',
  './js/ui.js': 'sha256-twnQWDa4JXa+2+SrbfjbvkCMIW0ycTdjF5DL+Z0VehE=',
  './js/game.js': 'sha256-HKfhFqGoGhaOsRSvNuQknWdMSmbCGf2e8rJE+wJPadI=',
  './js/audio.js': 'sha256-TKGqPZco3I08VvIcMHmBlbzLOq35ipjuKYkqUO9Z3dc=',
  './js/register-sw.js': 'sha256-60T8saBsgLozle/ye9s5bP6Fu8igSs7RAvzgiNkSkL8=',
};
const STATIC_ASSETS = [
  './icon.png',
  './icon512.png',
  './assets/images/m-06-marauder.png',
  './assets/images/h-09-titan.png',
  './assets/images/a-77-longbow.png',
  './assets/images/s-13-phantom.png',
  './assets/images/d-88-behemoth.png',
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
