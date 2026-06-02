/* ==========================================================================
   LOGISTICS CUSTOMER MANAGER - PWA SERVICE WORKER
   ========================================================================== */

const CACHE_NAME = 'princes-crm-cache-v3';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './styles/main.css',
  './js/storage.js',
  './js/customers.js',
  './js/followups.js',
  './js/quotes.js',
  './js/users.js',
  './js/app.js',
  './icon.svg',
  './manifest.json'
];

// Install Service Worker and cache all local asset structures
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[Service Worker] Pre-caching local assets');
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate Service Worker and clean up old caches if any
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheKeys => {
      return Promise.all(
        cacheKeys.map(key => {
          if (key !== CACHE_NAME) {
            console.log('[Service Worker] Removing old cache:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Intercept fetch requests and serve from cache if offline
self.addEventListener('fetch', event => {
  // Only handle GET requests and local/CDN assets
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        if (cachedResponse) {
          return cachedResponse;
        }

        // Fallback to network fetch
        return fetch(event.request).then(networkResponse => {
          // Do not cache external APIs or POST requests
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            return networkResponse;
          }

          // Cache newly requested local files dynamically
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, responseToCache);
          });

          return networkResponse;
        }).catch(() => {
          // Offline fallback (can link to an offline layout page if wanted)
          console.log('[Service Worker] Resource fetch failed - Client is offline');
        });
      })
  );
});
