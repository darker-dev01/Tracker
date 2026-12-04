/* MyTrack service worker · cache-first para recursos, network-first para navegación */
const CACHE_PREFIX = 'mytrack';
const CACHE_VERSION = 'v1.0.1';
const STATIC_CACHE = CACHE_PREFIX + '-static-' + CACHE_VERSION;
const RUNTIME_CACHE = CACHE_PREFIX + '-runtime-' + CACHE_VERSION;

const CORE_ASSETS = [
  './',
  './index.html',
  './app.js',
  './data.js',
  './ai-engines.js',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

const CDN_ASSETS = [
  'https://cdn.jsdelivr.net/npm/react@18.3.1/umd/react.production.min.js',
  'https://cdn.jsdelivr.net/npm/react-dom@18.3.1/umd/react-dom.production.min.js',
  'https://cdn.jsdelivr.net/npm/lucide@0.468.0/dist/umd/lucide.min.js',
  'https://cdn.jsdelivr.net/npm/@babel/standalone@7.26.4/babel.min.js',
  'https://cdn.tailwindcss.com/3.4.16',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(function (cache) {
      return cache.addAll(CORE_ASSETS);
    }).then(function () {
      return Promise.allSettled(CDN_ASSETS.map(function (url) {
        return caches.open(STATIC_CACHE).then(function (cache) {
          return cache.add(new Request(url, { mode: 'cors', credentials: 'omit' }));
        });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key.indexOf(CACHE_PREFIX + '-') === 0 && key !== STATIC_CACHE && key !== RUNTIME_CACHE;
      }).map(function (key) {
        return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function isHttpRequest(request) {
  try {
    const url = new URL(request.url);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (error) {
    return false;
  }
}

function isApiRequest(request) {
  return request.method !== 'GET' || /\/chat\/completions\/?$/i.test(new URL(request.url).pathname);
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (!isHttpRequest(request) || isApiRequest(request)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(function (response) {
        const copy = response.clone();
        caches.open(RUNTIME_CACHE).then(function (cache) { cache.put(request, copy); });
        return response;
      }).catch(function () {
        return caches.match(request).then(function (cached) {
          return cached || caches.match('./index.html') || caches.match('./');
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cached) {
      const network = fetch(request).then(function (response) {
        if (response && (response.ok || response.type === 'opaque')) {
          const copy = response.clone();
          caches.open(RUNTIME_CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        return cached;
      });
      return cached || network;
    })
  );
});
