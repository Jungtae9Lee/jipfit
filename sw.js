// Cache only the app shell and illustrations. Measurements and photos live in IndexedDB.
const VERSION = 'jungtae9lee-pages-jipfit-v1.0.0';
self.importScripts('./assets/sprites.js');
const paths = [
  './',
  './index.html',
  './base.css',
  './app.css',
  './checklist.css',
  './measure.css',
  './icons.js',
  './main.js',
  './scene.js',
  './measure.js',
  './checklist.js',
  './manifest.webmanifest',
  './assets/sprites.js',
  './assets/font.woff2',
  './assets/mark.svg',
  './assets/icon192.png',
  './assets/icon512.png',
  './assets/maskable.png',
  ...Object.keys(SPRITES).map((k) => './assets/' + k + '.webp'),
];
const allowed = new Set(paths.map((p) => new URL(p, self.registration.scope).href));
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      const list = paths.slice();
      await Promise.all(
        Array.from({ length: 5 }, async () => {
          while (list.length) {
            const url = list.shift();
            try {
              const res = await fetch(url);
              if (
                res.ok &&
                !res.redirected &&
                (url === './' ||
                  !res.headers.get('content-type')?.includes('text/html') ||
                  url === './index.html')
              )
                await cache.put(url, res);
            } catch {}
          }
        }),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('jungtae9lee-pages-jipfit-') && key !== VERSION) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !allowed.has(req.url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      try {
        if (req.destination === 'image' || req.destination === 'font') {
          const img = await cache.match(req);
          if (img) return img;
        }
        const result = await fetch(req);
        if (result.ok && !result.redirected) await cache.put(req, result.clone()).catch(() => {});
        return result;
      } catch {
        return (await cache.match(req)) || Response.error();
      }
    })(),
  );
});
