const C = 'yba-v2';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/manifest.json'])));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))));
  self.clients.claim();
});
const store = (r, res) => { if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); } return res; };
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const p = new URL(r.url).pathname;
  if (p === '/api/img' || p === '/api/icon') {
    e.respondWith(caches.match(r).then(h => h || fetch(r).then(res => store(r, res))));
  } else {
    e.respondWith(fetch(r).then(res => store(r, res)).catch(() => caches.match(r)));
  }
});
