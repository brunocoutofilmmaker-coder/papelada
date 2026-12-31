// Guarda a app no aparelho para abrir sem internet. Só toca nos seus próprios ficheiros.
const V = 'papelada-1', QR = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
const FILES = ['./', 'index.html', 'app.js', 'lib.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(async c => { await c.addAll(FILES); await c.add(new Request(QR, { mode: 'cors' })).catch(() => { }); }).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('papelada-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Internet primeiro, para receber correções; cópia guardada se não houver rede
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !(e.request.url.startsWith(self.registration.scope) || e.request.url === QR)) return;
  if (e.request.url === QR) { e.respondWith(caches.match(QR).then(r => r || fetch(e.request).then(n => { if (n.ok) { const k = n.clone(); caches.open(V).then(c => c.put(QR, k)); } return n; }))); return; }
  e.respondWith(fetch(e.request).then(n => { if (n.ok) { const k = n.clone(); caches.open(V).then(c => c.put(e.request, k)); } return n; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
