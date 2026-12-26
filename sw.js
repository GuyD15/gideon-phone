// Gideon PWA Service Worker (computers & phones)
// Network-first with cache: 'no-store' so returning users get updates immediately;
// falls back to the cached app shell only when offline.
const CACHE_NAME = 'gideon-phone-v4';
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './style.css?v=4',
  './app.js',
  './app.js?v=4',
  './ai.js',
  './ai.js?v=4',
  './voices.js',
  './voices.js?v=4',
  './knowledge.js',
  './knowledge.js?v=4',
  './skills.js',
  './skills.js?v=4',
  './queue.js',
  './queue.js?v=4',
  './manifest.webmanifest',
  './manifest.webmanifest?v=4',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(APP_SHELL.map((u) =>
        fetch(u, { cache: 'no-store' }).then((res) => (res && res.ok ? cache.put(u, res) : null)).catch(() => null)
      ))
    ).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => cached || caches.match('./index.html'))
      )
  );
});
