// AVMT app-shell service worker (docs/ARCHITECTURE.md §4.2). The build plugin
// (src/pwa/build-plugin.ts) replaces the two placeholders below with the
// build's version hash and its 2D app-shell file list. AR chunks are never
// precached: offline AR is not claimed.
//
// - Install: precache the versioned 2D shell.
// - Activate: delete older shell caches, take control of open pages.
// - Navigations: network first, falling back to the cached shell offline.
//   The gallery is not cached; offline it gets a page that says so. The shell
//   would be blank there, since its relative URLs do not resolve in gallery/.
// - Other same-origin GETs: cache first for precached files, else network.
// - A waiting update activates only when the page asks (SKIP_WAITING).

const VERSION = '__AVMT_SW_VERSION__';
const PRECACHE = __AVMT_SW_PRECACHE__;
const PREFIX = 'avmt-shell-';
const CACHE = PREFIX + VERSION;
const SHELL = new URL('index.html', self.registration.scope).href;
const GALLERY = new URL('gallery', self.registration.scope).href;
const GALLERY_OFFLINE = new URL('gallery-offline.html', self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((path) => new Request(path, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    const offline = request.url.startsWith(GALLERY) ? GALLERY_OFFLINE : SHELL;
    event.respondWith(
      fetch(request).catch(() =>
        caches.open(CACHE).then((cache) => cache.match(offline)).then((response) => response || Response.error()),
      ),
    );
    return;
  }

  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(request, { ignoreSearch: true }))
      .then((cached) => cached || fetch(request)),
  );
});
