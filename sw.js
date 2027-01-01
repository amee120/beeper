/* Interval beeper: keeps the app's files on the phone, so that it opens with no
   connection. Every request is answered from the phone's copy first; when there
   is a connection, a fresh copy is fetched in the background for next time. */
var CACHE = 'beeper-732940e97fe2';
var FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(FILES.map(function (f) {
      return fetch(new Request(f, { cache: 'reload' })).then(function (r) {
        if (!r.ok) throw new Error(f + ' ' + r.status);
        return c.put(f, r);
      });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) {
      return k.indexOf('beeper-') === 0 && k !== CACHE;
    }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  var key = url.origin + url.pathname;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(key).then(function (hit) {
      return hit || (req.mode === 'navigate' ? c.match('./') : undefined);
    }).then(function (hit) {
      var fresh = fetch(req).then(function (r) {
        if (hit && r && r.ok && r.type === 'basic') return c.put(key, r.clone()).then(function () { return r; });
        return r;
      });
      if (hit) { e.waitUntil(fresh.catch(function () {})); return hit; }
      return fresh.catch(function () {
        return new Response('No connection, and this file is not saved on the phone.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
      });
    });
  }));
});
