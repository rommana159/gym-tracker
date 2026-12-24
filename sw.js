// Keeps a full copy of the app on the phone so it opens without signal.
// Raise VERSION here and in js/state.js whenever any file in app/ changes, or phones keep the old copy.
const VERSION = 'gym-4';
const FILES = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'licenses.txt',
  ...['app', 'state', 'db', 'logic', 'ui', 'body', 'body-data', 'exercises', 'muscles', 'workout', 'progress', 'settings'].map(f => `js/${f}.js`),
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-180.png'];

// One lost download would throw the whole update away, so try each file a few times.
async function save(cache, file) {
  for (let n = 1; ; n++) {
    try { return await cache.add(new Request(file, { cache: 'reload' })); }
    catch (err) { if (n === 5) throw err; await new Promise(ok => setTimeout(ok, n * 1000)); }
  }
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(f => save(c, f)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(n => n.startsWith('gym-') && n !== VERSION);
    await Promise.all(old.map(n => caches.delete(n)));
    await self.clients.claim();
    // Versions 1 and 2 can't refresh themselves, so refresh them from here. Later ones do it in app.js.
    if (old.includes('gym-1') || old.includes('gym-2')) for (const c of await self.clients.matchAll({ type: 'window' })) {
      const u = new URL(c.url); u.searchParams.set('v', VERSION); c.navigate(u.href).catch(() => {});
    }
  })());
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => (await c.match(e.request, { ignoreSearch: true }))
    || (e.request.mode === 'navigate' && await c.match('./')) || fetch(e.request)));
});
