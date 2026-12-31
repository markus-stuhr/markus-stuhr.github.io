// Offline im Supermarkt: erst Netz (max. 3 s), sonst die gespeicherte Fassung.
const CACHE = 'pizza-2';
const DATEIEN = ['./', 'style.css?v=2', 'zeichnen.js?v=2', 'rezept.js?v=2', 'app.js?v=2', 'manifest.json', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN))); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pizza-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/pizza/')) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const alt = await cache.match(e.request, { ignoreSearch: e.request.mode === 'navigate' });
    const netz = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    if (!alt) return netz;
    netz.catch(() => {});
    return Promise.race([netz.catch(() => alt), new Promise(r => setTimeout(r, 3000, alt))]);
  })());
});
