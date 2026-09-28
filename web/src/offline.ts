let started = false;

/**
 * Registers the service worker, in the built app only: under the dev server a
 * worker would serve stale modules over the top of hot reload.
 *
 * App calls this once the first box's sprites are in. On a first visit the
 * worker's install downloads everything, and started any earlier it would
 * queue the box on screen behind that.
 */
export function startOffline() {
  if (started || !import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  started = true;

  // A deploy installs a new worker in the background. Once it takes over, the
  // page on screen is from the old deploy and its lazy game chunks are gone, so
  // reload onto the new one. Not on first install, when there was no old one.
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController) location.reload();
  });

  navigator.serviceWorker.register("/sw.js").then((registration) => {
    // A home-screen app resumes from the background without navigating, which
    // is when the browser would otherwise look for an update.
    document.addEventListener("visibilitychange", () => {
      // Offline the check fails, which is fine: it runs again next time.
      if (document.visibilityState === "visible")
        registration.update().catch(() => {});
    });
  });
}
