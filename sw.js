'use strict';

const CACHE = 'iron-orbit-294-ipad-v9';
const PREVIOUS_CACHES = [
  'iron-orbit-28-ipad-v1', 'iron-orbit-28-ipad-v2', 'iron-orbit-28-ipad-v3',
  'iron-orbit-28-ipad-v4', 'iron-orbit-29-ipad-v5', 'iron-orbit-291-ipad-v6',
  'iron-orbit-292-ipad-v7', 'iron-orbit-293-ipad-v8',
];
const RELEASE = '2.9.4';
const CHECKED_FILES = {
  // SHA-256 of the deployed bytes. See ARCHITECTURE.md.
  './index.html': 'sha256-t+AONaabx9OgXwcUinfslvX7+agNGnoO7AIEVKf0K/8=',
  './manifest.webmanifest': 'sha256-VKAkVqNyOTTGS+XRXMsP9RfYvZlu9Aah8KAlqRqYGzU=',
  './css/game.css': 'sha256-iyyrsru147lCCmABfbikxPKt4Ek5IzZ7Xo784JumN/4=',
  './js/config.js': 'sha256-FL/7JALlVbzmeDgTLjjzCns4maMAhQf+Bmbycj0+gp4=',
  './js/story.js': 'sha256-kmQb03kCo9fNuAx/SV+vnO1ZSR1qy4dYQGlNKIpht1M=',
  './js/storage.js': 'sha256-ZCGVRPS20xcwyuA5ckzC8Qxa7Lwg9dSwSLdEO2v5mro=',
  './js/collision.js': 'sha256-zAzzssadzsYi/1NBS7OWnbJ/5ni3wIRc4kuVlRXzHGg=',
  './js/terrain.js': 'sha256-E+I0d5Mjq9PH3HmNs5F6V63MvX7EuZkKZwzsz20YuXo=',
  './js/combat.js': 'sha256-bwRCwuDzS9kP5SeGr+dGcykEKRYueiVn+gvjiuTNTo0=',
  './js/ai.js': 'sha256-wBm/ig44NL0CK40ZDCix7gDKyoU70J+5Kman4ym30sY=',
  './js/mech-damage.js': 'sha256-l0NJrlwUtrAOe/xES1M6bX2aXUTkrVPRdtykDwNeO1k=',
  './js/rendering.js': 'sha256-5Xe0MibE/DslLCctTb0nLQ2cia3jEaOvEwG3jPs0sTc=',
  './js/supply.js': 'sha256-TQDtejJLoNvVb5OEiZU8C85JRxg3GPFE0nIRakiE8KQ=',
  './js/ui.js': 'sha256-o7iBgUX1TeJYR5cbvElLHWlx2SfbnOZD+AvabiNZjs4=',
  './js/game.js': 'sha256-39JTF7TPO+K4+jyiX1cYeloVBH2lcfxoTIej/yHwBf4=',
  './js/audio.js': 'sha256-Cvsgy0pQo6HN36ZtMJWVhvI56v+dSlLcDWXc4/FfoSc=',
  './js/register-sw.js': 'sha256-60T8saBsgLozle/ye9s5bP6Fu8igSs7RAvzgiNkSkL8=',
};
const STATIC_ASSETS = [
  './icon.png',
  './icon512.png',
  './assets/images/xr-01-vanguard.png',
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
