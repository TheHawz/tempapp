// Service worker: cachea la app para que funcione offline (p.ej. en el gym).
// Sube CACHE_VERSION cuando cambies archivos para forzar la actualización.
const CACHE_VERSION = 'v2';
const CACHE = `tempapp-${CACHE_VERSION}`;

const SHELL = [
  './',
  'index.html',
  'style.css',
  'manifest.json',
  'vendor/alpine.min.js',
  'vendor/js-yaml.min.mjs',
  'presets.yml',
  'icons/icon.svg',
  'icons/logo.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'js/app.js',
  'js/engine.js',
  'js/flatten.js',
  'js/flattenPath.js',
  'js/parseWorkoutText.js',
  'js/phaseHierarchy.js',
  'js/presets.js',
  'js/sound.js',
  'js/workoutBuilder.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate: responde desde caché al instante y actualiza en segundo plano.
// Sirve también para Google Fonts (se cachean la primera vez que se piden).
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(e.request, { ignoreSearch: true });
      const network = fetch(e.request)
        .then((res) => {
          if (res && (res.ok || res.type === 'opaque')) cache.put(e.request, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
