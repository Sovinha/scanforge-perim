const CACHE_NAME = 'scanforge-perim-pwa-v2';
const STATIC_ASSETS = ['/manifest.json', '/icon-perim.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Never intercept API, navigation HTML, or Next.js static chunks so deploys never go stale
  if (
    req.method !== 'GET' ||
    req.mode === 'navigate' ||
    req.url.includes('/api/') ||
    req.url.includes('/_next/')
  ) {
    return;
  }
  event.respondWith(
    fetch(req).catch(() => caches.match(req))
  );
});
