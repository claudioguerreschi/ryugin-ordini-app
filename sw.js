/* Service Worker - Ryu Gin Ordini PWA */
'use strict';

const SHELL_CACHE = 'ryugin-shell-v10';
const IMG_CACHE = 'ryugin-img-v1';

const SHELL_ASSETS = [
  './',
  './index.html',
  './style.css?v=9',
  './menu.js?v=9',
  './app.js?v=10',
  './manifest.webmanifest',
  './icons/favicon.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      return cache.addAll(SHELL_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (k) {
            return k !== SHELL_CACHE && k !== IMG_CACHE;
          })
          .map(function (k) {
            return caches.delete(k);
          })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  /* Non intercettare mai il backend Google Apps Script */
  if (
    url.hostname.includes('script.google.com') ||
    url.hostname.includes('script.googleusercontent.com')
  ) {
    return;
  }

  /* Solo risorse della stessa origine */
  if (url.origin !== self.location.origin) {
    return;
  }

  /* Immagini dei piatti: cache-first, salva in cache al primo caricamento */
  if (url.pathname.includes('/img/') && url.pathname.endsWith('.jpg')) {
    event.respondWith(
      caches.open(IMG_CACHE).then(function (cache) {
        return cache.match(req).then(function (cached) {
          if (cached) return cached;
          return fetch(req).then(function (res) {
            if (res && res.ok) {
              cache.put(req, res.clone());
            }
            return res;
          });
        });
      })
    );
    return;
  }

  /* Navigazione HTML: network-first con fallback alla shell offline */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(function (res) {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then(function (cache) {
              cache.put('./index.html', copy);
            });
          }
          return res;
        })
        .catch(function () {
          return caches.match('./index.html');
        })
    );
    return;
  }

  /* Icone statiche: cache-first */
  if (url.pathname.includes('/icons/')) {
    event.respondWith(
      caches.match(req).then(function (cached) {
        return cached || fetch(req).then(function (res) {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then(function (cache) {
              cache.put(req, copy);
            });
          }
          return res;
        });
      })
    );
    return;
  }

  /* Codice app (CSS, JS, manifest): network-first con fallback offline in cache */
  event.respondWith(
    fetch(req)
      .then(function (res) {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return res;
      })
      .catch(function () {
        return caches.match(req);
      })
  );
});
