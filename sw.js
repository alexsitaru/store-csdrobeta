const CACHE_NAME = 'csdrobeta-v6';
const APP_SHELL = [
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      var old = keys.filter(function (k) { return k !== CACHE_NAME; });
      return Promise.all(old.map(function (k) { return caches.delete(k); })).then(function () {
        return self.clients.claim();
      }).then(function () {
        // Actualizare peste o versiune veche: reincarca paginile deschise, o singura data.
        if (!old.length) return;
        return self.clients.matchAll({ type: 'window' }).then(function (cs) {
          cs.forEach(function (c) { try { c.navigate(c.url); } catch (e) {} });
        });
      });
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  // Paginile (HTML): intai de pe retea, ca sa vada mereu versiunea noua.
  // Din memorie doar daca nu e internet.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(function (response) {
          if (response && response.ok && !response.redirected) {
            var copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
          }
          return response;
        })
        .catch(function () {
          return caches.match(req).then(function (c) { return c || caches.match('./'); });
        })
    );
    return;
  }

  // Imagini, iconite, manifest: din memorie, reimprospatate in fundal.
  event.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req)
        .then(function (response) {
          if (response && response.ok && !response.redirected) {
            var copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
          }
          return response;
        })
        .catch(function () { return cached; });
      return cached || network;
    })
  );
});
