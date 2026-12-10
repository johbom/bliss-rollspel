/* Service worker: appen fungerar utan nät efter första besöket. Nätet först, kopian som reserv.
   Lägger du till en fil appen behöver: skriv in den i CORE och höj VERSION. Äventyren hämtas ur stories/index.json. */
const VERSION = '27';
const CACHE = 'bliss-rollspel-' + VERSION;
const CORE = ['./', 'index.html', 'rollspel.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-maskable.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'src/lexikon.js', 'src/mening.js', 'src/story.js', 'src/app.js',
  'vendor/blissmotor/bliss-data.js', 'vendor/blissmotor/glosses-sv.js', 'vendor/blissmotor/bliss-shapes.js', 'vendor/blissmotor/bliss-engine.js',
  'stories/index.json'];
self.addEventListener('install', (e) => {
  e.waitUntil(fetch('stories/index.json', { cache: 'no-cache' }).then((r) => r.json()).catch(() => [])
    .then((idx) => caches.open(CACHE).then((c) => c.addAll(CORE.concat(idx.map((s) => `stories/${s.id}.json`)).map((u) => new Request(u, { cache: 'no-cache' })))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('bliss-rollspel-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
