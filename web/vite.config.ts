import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // jsdom so component behaviour (not just pure helpers) can be tested.
  test: { environment: "jsdom" },
  server: {
    port: 5173,
    // The catalogues live in ../data/catalog and are imported directly rather than
    // copied into public/ - one copy of the data, never stale after a rebuild.
    fs: { allow: [".."] },
    // Inside a container the source arrives over a bind mount, which does not
    // deliver filesystem events reliably through a WSL2 VM. Set by compose.
    watch:
      process.env.VITE_POLL === "1"
        ? { usePolling: true, interval: 300 }
        : undefined,
  },
});
