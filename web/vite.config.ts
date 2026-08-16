import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The layouts live in ../data/layouts and are imported directly rather than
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
