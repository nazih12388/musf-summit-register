/**
 * Service Worker for MUSF Summit Register
 * Majlis Umariyya Wafy College
 *
 * Implements:
 * 1. Network-first strategy for index.html & HTML navigations (prevents stale app versions).
 * 2. Cache-first strategy for immutable hashed Vite assets (/assets/*).
 * 3. Immediate skipWaiting and clientsClaim.
 * 4. Cache bust and prompt for updates.
 */

const CACHE_NAME = 'musf-summit-v35';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/college-campus.jpg',
  '/college-poster.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Listen for message to skip waiting
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

const BYPASS_HOSTS = new Set([
  'firestore.googleapis.com',
  'firebase.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebasestorage.googleapis.com'
]);

function isCacheableStaticResponse(response) {
  return Boolean(response && response.status === 200 && response.type === 'basic');
}

function safeCachePut(request, response) {
  if (!isCacheableStaticResponse(response)) return;
  try {
    const copy = response.clone();
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.put(request, copy))
      .catch(() => {});
  } catch {
    // Ignore clone/cache errors on opaque or streaming responses
  }
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }

  // Immediately bypass Firebase/Firestore, crawlers (sitemap/robots/verification), and cross-origin calls
  if (
    BYPASS_HOSTS.has(url.hostname) ||
    url.origin !== self.location.origin ||
    url.pathname === '/sitemap.xml' ||
    url.pathname === '/robots.txt' ||
    url.pathname.startsWith('/google')
  ) {
    return;
  }

  // 1. Navigation requests & index.html: NETWORK-FIRST!
  // Ensures user always gets the latest deployed index.html with fresh asset hashes.
  if (event.request.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('/index.html')) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          safeCachePut(event.request, networkResponse);
          return networkResponse;
        })
        .catch(() => {
          return caches
            .match(event.request)
            .then((cached) => cached || caches.match('/index.html'))
            .then((res) => res || Response.error());
        })
    );
    return;
  }

  // 2. Hashed static Vite assets (/assets/*): CACHE-FIRST / STALE-WHILE-REVALIDATE
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request)
          .then((networkResponse) => {
            safeCachePut(event.request, networkResponse);
            return networkResponse;
          })
          .catch(() => Response.error());
      })
    );
    return;
  }

  // 3. Same-origin static files: Network with cache fallback
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return fetch(event.request)
        .then((networkResponse) => {
          safeCachePut(event.request, networkResponse);
          return networkResponse;
        })
        .catch(() => cached || Response.error());
    })
  );
});
