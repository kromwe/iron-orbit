const CACHE = 'iron-orbit-292-ipad-v7';
const PREVIOUS_CACHES = ['iron-orbit-28-ipad-v1', 'iron-orbit-28-ipad-v2', 'iron-orbit-28-ipad-v3', 'iron-orbit-28-ipad-v4', 'iron-orbit-29-ipad-v5', 'iron-orbit-291-ipad-v6'];
const PRECACHE = [
  './',
  './index.html',
  './css/game.css',
  './js/config.js',
  './js/story.js',
  './js/storage.js',
  './js/combat.js',
  './js/ai.js',
  './js/mech-damage.js',
  './js/rendering.js',
  './js/supply.js',
  './js/ui.js',
  './js/game.js',
  './js/audio.js',
  './js/register-sw.js',
  './manifest.webmanifest',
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

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => {
    return cache.addAll(PRECACHE.map(url => new Request(url, {cache: 'reload'})));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(Promise.all(PREVIOUS_CACHES.map(name => caches.delete(name)))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method === 'GET' && request.url.startsWith(self.registration.scope)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(request))
      .then(response => response || fetch(request)));
  }
});
