// Service worker for the built app, so it installs as a home-screen app and
// works with no signal. The dev server never registers it (see main.tsx).
//
// VERSION and PRECACHE are prepended at build time by the plugin in
// vite.config.ts: PRECACHE is every file the build emits, VERSION a hash of
// their contents. A changed file changes this script's bytes, which is what
// tells the browser there is an update to install.

/* global VERSION, PRECACHE */

const CACHE = `livingdex-${VERSION}`;

// Everything up front, sprites included (~11 MB once). The app is used beside
// a console, often away from Wi-Fi, and a box of blank cells is no use there;
// caching only the sprites already seen would leave most boxes blank.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("livingdex-") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Only this origin. A sprite's upstream fallback URL goes to the network as
  // normal.
  if (url.origin !== self.location.origin) return;

  // Cache first for everything, the page included: on one bar of signal a
  // network-first page would sit blank for as long as the request takes.
  // Nothing goes stale, because a deploy arrives as a new worker with its own
  // cache, and main.tsx reloads onto it once it takes over.
  const lookup = request.mode === "navigate" ? "/" : request;
  event.respondWith(
    caches
      .match(lookup, { cacheName: CACHE })
      .then((hit) => hit ?? fetch(request)),
  );
});
