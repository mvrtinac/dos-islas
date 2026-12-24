/* Dos islas · service worker
   Red primero y caché de respaldo: con internet siempre baja lo más nuevo.
   Solo guarda archivos de la app; nunca datos ni fotos de Supabase (otro dominio).
   Al publicar cambios, subir el número de VERSION. */
var VERSION = 'dosislas-10';
var ARCHIVOS = ['./', './index.html', './manifest.json', './supabase-js.min.js', './grandstander.woff2', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(ARCHIVOS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('dosislas-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(function (c) {
    return fetch(e.request).then(function (r) {
      if (r.ok) e.waitUntil(c.put(e.request, r.clone()));
      return r;
    }).catch(function () {
      return c.match(e.request).then(function (r) {
        return r || (e.request.mode === 'navigate' ? c.match('./index.html') : Response.error());
      });
    });
  }));
});

/* Avisos. iOS exige mostrar siempre algo cuando llega uno. */
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data.json(); } catch (x) { /* aviso sin contenido */ }
  if (self.navigator.setAppBadge) self.navigator.setAppBadge().catch(function () { return null; });
  e.waitUntil(self.registration.showNotification('Dos islas', { body: d.texto || 'Hay algo nuevo en el mar', icon: './icon-192.png', tag: d.que || 'mar', renotify: true, data: { ir: d.ir || 'mar' } }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close(); var ir = (e.notification.data || {}).ir || 'mar';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    if (cs[0]) { cs[0].postMessage({ ir: ir }); return cs[0].focus(); }
    return self.clients.openWindow('./?ir=' + ir);
  }));
});
