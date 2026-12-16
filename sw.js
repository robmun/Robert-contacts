// Werken zonder internet. Met verbinding haalt de app alles gewoon vers op (en bewaart een kopie);
// zonder verbinding gebruikt hij de laatst bewaarde kopie van de app-bestanden.
// Je contacten zelf staan al in de browser (IndexedDB); daar doet dit bestand niets mee.
const CACHE = 'contacten-app';  // 26.12.38
const SHELL = ['contacten.html', 'verjaardagen.html', 'kaart.html', 'aanvullen.html', 'opschonen.html', 'linkedin.html', 'herstel.html', 'logboek.html',
  'index.html', 'common.js', 'nav.js', 'stijl.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'leaflet-bundel.js', 'leaflet-bundel.css',
  'laden.js', 'doorsturen.js', 'privacy.html', 'contacten.js', 'verjaardagen.js', 'kaart.js', 'aanvullen.js', 'opschonen.js', 'linkedin.js', 'herstel.js', 'logboek.js', 'qr.js'];
const EXTERN = [];   // de kaartbibliotheek (Leaflet) staat sinds 26.12.37 in de app zelf

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// Zelfde bestand met een ander ?v=… telt als hetzelfde bestand: er wordt steeds de nieuwste kopie bewaard
const keyOf = url => url.origin === self.location.origin ? url.origin + url.pathname : url.href;

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin;
  if (!own && !EXTERN.includes(url.hostname)) return;          // Google en de rest: gewoon via internet
  if (own && url.pathname.endsWith('/versie.json')) return;    // versiecontrole altijd vers
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') cache.put(keyOf(url), res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await cache.match(keyOf(url));
      if (hit) return hit;
      if (req.mode === 'navigate') { const start = await cache.match(new URL('contacten.html', self.registration.scope).href); if (start) return start; }
      throw err;
    }
  })());
});
