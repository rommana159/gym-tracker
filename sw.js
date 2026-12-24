// Keeps a full copy of the app on the phone so it opens without signal.
// Change VERSION whenever any file in app/ changes, or phones keep the old copy.
const VERSION = 'gym-2';
const FILES = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'licenses.txt',
  ...['app', 'state', 'db', 'logic', 'ui', 'body', 'body-data', 'exercises', 'muscles', 'workout', 'progress', 'settings'].map(f => `js/${f}.js`),
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('gym-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => (await c.match(e.request, { ignoreSearch: true }))
    || (e.request.mode === 'navigate' && await c.match('./')) || fetch(e.request)));
});
