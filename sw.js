/* BudgetBloom service worker — app-shell cache for offline use. */
const CACHE = 'budgetbloom-v2.0.0';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css',
  './js/main.js',
  './js/db.js',
  './js/ui.js',
  './js/seed.js',
  './js/views/auth.js',
  './js/views/home.js',
  './js/views/money.js',
  './js/views/calendar.js',
  './js/views/documents.js',
  './js/views/perks.js',
  './js/views/legal.js',
  './js/views/connect.js',
  './js/views/legacy.js',
  './js/views/plans.js',
  './js/views/profile.js',
  './js/views/founder.js',
  './js/views/admin.js',
  './js/views/legalpages.js',
  './icons/icon-192x192.png',
  './icons/icon-512x512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).then((res) => {
        if (res.ok && new URL(e.request.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
