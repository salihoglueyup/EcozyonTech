/* Ecozyon Tech service worker — small hand-rolled offline shell (no Workbox).
 * Strategy:
 *  - navigations: network-first, fall back to cached page, then /offline.html
 *  - /api/*: never cached (live data, including signed-in admin responses)
 *  - hashed build files: cache-first, their name changes with their content
 *  - everything else: cached copy at once, refreshed behind for next time
 * The build writes VERSION, so a release starts a fresh cache by itself. */
const VERSION = '__VERSION__';
const CACHE = `ecozyon-${VERSION}`;
const HASHED = /^\/assets\/[^/]+-[\w-]{8}\.\w+$/;
const PRECACHE = [
  '/',
  '/offline.html',
  '/offline.css',
  '/manifest.webmanifest',
  '/icon.svg',
  '/favicon.svg',
  // Self-hosted latin base fonts (same-origin now) so the offline shell and the
  // first offline-viewed page render in-brand; latin-ext is runtime-cached.
  '/fonts/inter-latin.woff2',
  '/fonts/space-grotesk-latin.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Keeps good answers only: an error page must not replace a working copy.
function fetchAndKeep(request) {
  return fetch(request).then((res) => {
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(request, copy));
    }
    return res;
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never touch cross-origin (analytics, embeds…)
  if (url.pathname.startsWith('/api/')) return;

  // Page navigations: try the network, fall back to cache, then offline shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetchAndKeep(request).catch(() => caches.match(request).then((cached) => cached || caches.match('/offline.html'))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached && HASHED.test(url.pathname)) return cached;
      const fresh = fetchAndKeep(request);
      if (!cached) return fresh;
      event.waitUntil(fresh.catch(() => {}));
      return cached;
    }),
  );
});
