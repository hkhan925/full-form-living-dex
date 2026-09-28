import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

// The built app only. Under the dev server a worker would serve stale modules
// over the top of hot reload.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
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

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
