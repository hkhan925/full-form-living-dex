// Service worker for the built app, so it installs as a home-screen app and
// works with no signal. The dev server never registers it (see offline.ts).
//
// VERSION, SHELL, SPRITES and SHINY are prepended at build time by the plugin
// in vite.config.ts: SHELL is every built file but the sprites, SPRITES every
// sprite URL but the shiny ones, SHINY those, and VERSION a hash of all of it.
// A changed file changes this script's bytes, which is what tells the browser
// there is an update to install.

/* global VERSION, SHELL, SPRITES, SHINY */

// The app is cached per deploy. Sprites have a cache of their own that outlives
// deploys: each URL carries a hash of its file, so a URL already cached is
// already right, and a deploy fetches only sprites that are new or changed.
const SHELL_CACHE = `livingdex-${VERSION}`;
const SPRITE_CACHE = "livingdex-sprites";

const href = (url) => new URL(url, self.location).href;

/** Caches the sprites in `urls` that are not cached yet. */
async function fill(urls) {
  const cache = await caches.open(SPRITE_CACHE);
  const have = new Set((await cache.keys()).map((request) => request.url));
  const missing = urls.filter((url) => !have.has(href(url)));
  // At most 16 at a time, leaving room for the box on screen. One add
  // each, not addAll: if the signal drops, what arrived is kept and the
  // next attempt fetches only the rest.
  let next = 0;
  const worker = async () => {
    while (next < missing.length) await cache.add(missing[next++]);
  };
  await Promise.all(Array.from({ length: 16 }, worker));
}

// Everything up front, sprites included (~8 MB the first time). The app is used
// beside a console, often away from Wi-Fi, and a box of blank cells is no use
// there; caching only the sprites already seen would leave most boxes blank.
// Shiny sprites wait until the app asks for them (offline.ts).
self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)),
      fill(SPRITES),
    ]).then(() => self.skipWaiting()),
  );
});

self.addEventListener("message", (event) => {
  if (typeof event.data?.shiny !== "boolean") return;
  if (event.data.shiny) {
    event.waitUntil(fill(SHINY));
    return;
  }
  const shiny = new Set(SHINY.map(href));
  event.waitUntil(
    caches.open(SPRITE_CACHE).then(async (cache) => {
      for (const request of await cache.keys()) {
        if (shiny.has(request.url)) await cache.delete(request);
      }
    }),
  );
});

self.addEventListener("activate", (event) => {
  const wanted = new Set([...SPRITES, ...SHINY].map(href));
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("livingdex-") && key !== SHELL_CACHE && key !== SPRITE_CACHE)
          await caches.delete(key);
      }
      const sprites = await caches.open(SPRITE_CACHE);
      for (const request of await sprites.keys()) {
        if (!wanted.has(request.url)) await sprites.delete(request);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Cache first for everything, the page included: on one bar of signal a
  // network-first page would sit blank for as long as the request takes.
  // Nothing goes stale, because a deploy arrives as a new worker with its own
  // shell cache, and offline.ts reloads onto it once it takes over.
  const lookup = request.mode === "navigate" ? "/" : request;
  const cacheName = url.pathname.startsWith("/sprites/") ? SPRITE_CACHE : SHELL_CACHE;
  event.respondWith(caches.match(lookup, { cacheName }).then((hit) => hit ?? fetch(request)));
});
