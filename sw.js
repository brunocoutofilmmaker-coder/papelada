// Guarda a app no aparelho para abrir sem internet. Só toca nos seus próprios ficheiros.
const V = 'papelada-6', L = 'papelada-leitores', CDN = 'https://cdn.jsdelivr.net/npm/';
const FILES = ['./', 'index.html', 'app.js', 'app.css', 'lib.js', 'vendor/pdf-lib.min.js', 'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs', 'manifest.webmanifest', 'logo.svg', 'teste-qr.png', 'papelada.svg', 'logo.png', 'vendor/inter-400.woff', 'vendor/inter-600.woff', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const ZX = CDN + 'zxing-wasm@3.1.3/dist/', QR = [ZX + 'iife/reader/index.js', ZX + 'reader/zxing_reader.wasm'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('papelada-') && x !== V && x !== L).map(x => caches.delete(x)))).then(() => self.clients.claim()).then(() => caches.open(L)).then(c => Promise.all(QR.map(u => c.match(u).then(r => r || c.add(new Request(u, { mode: 'cors' })))))).catch(() => { })));
self.addEventListener('fetch', e => {
  const u = e.request.url; if (e.request.method !== 'GET') return;
  // Leitores com versão fixa: ficam guardados depois da primeira vez
  if (u.startsWith(CDN)) { e.respondWith(caches.open(L).then(c => c.match(u).then(r => r || fetch(e.request).then(n => { if (n.ok && n.type === 'cors') { const k = n.clone(); e.waitUntil(c.put(u, k)); } return n; })))); return; }
  // Ficheiros da app: internet primeiro, para receber correções; cópia guardada se não houver rede
  if (u.startsWith(self.registration.scope)) e.respondWith(fetch(u, { cache: 'no-cache' }).then(n => { if (n.ok) { const k = n.clone(); e.waitUntil(caches.open(V).then(c => c.put(e.request, k))); } return n; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
