// Service Worker for PWA offline functionality
// Cache name includes a version — update this on each deploy to bust stale caches
const CACHE_NAME = 'telugu-astrology-v6';
const urlsToCache = ['/', '/manifest.json'];
// The saved-PDF list must never be cached, so deletions show up immediately.
const NETWORK_ONLY_PREFIXES = ['/api/drive/'];

// Dashboard pages and React Server Component payloads are never cached.
// v6 also purges the old /login entry stored by v5.
function isPrivatePage(url, request) {
  if (url.pathname === '/dashboard' || url.pathname.startsWith('/dashboard/')) return true;
  if (url.searchParams.has('_rsc')) return true;
  return Boolean(request.headers && request.headers.get && request.headers.get('RSC'));
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(urlsToCache))
  );
});

function cacheable(response) {
  return response.ok && !response.redirected && response.type === 'basic';
}

function putInCache(request, response) {
  const clone = response.clone();
  caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Network only: other origins, non-GET requests and saved-PDF APIs.
  if (url.origin !== self.location.origin) return;
  if (request.method !== 'GET') return;
  if (NETWORK_ONLY_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;
  if (isPrivatePage(url, request)) return;

  // Calculator APIs: network-first, cached copy when offline
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (cacheable(response)) putInCache(request, response);
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // HTML pages: Network-first so deployments take effect immediately.
  // Redirected and error responses are never cached.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (cacheable(response)) putInCache(request, response);
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Static assets: Cache-first
  event.respondWith(
    caches.match(request).then((cached) => {
      return cached || fetch(request).then((response) => {
        if (cacheable(response)) putInCache(request, response);
        return response;
      });
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    ).then(() => self.clients.claim())
  );
});
