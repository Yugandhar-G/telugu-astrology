// Service Worker for PWA offline functionality
// Cache name includes a version — update this on each deploy to bust stale caches
const CACHE_NAME = 'telugu-astrology-v5';
// Dashboard pages are not precached: they need a session, so an install-time
// fetch would only store the /login redirect under dashboard keys.
const urlsToCache = ['/login', '/manifest.json'];
// Auth state and the saved-PDF list must never be cached (they would outlive logout).
const NETWORK_ONLY_PREFIXES = ['/api/auth/', '/api/drive/'];

// Logged-in pages and React Server Component payloads are never cached: a cached
// copy could be served after logout without passing the middleware session check.
// v5 also purges any dashboard entries stored by v4.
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

  // Network only: other origins, non-GET requests, auth and saved-PDF APIs.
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
  // Redirected (e.g. to /login) and error responses are never cached.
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
