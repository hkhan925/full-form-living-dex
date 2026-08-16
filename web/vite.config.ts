import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // The layouts live in ../data/layouts and are imported directly rather than
    // copied into public/ - one copy of the data, never stale after a rebuild.
    fs: { allow: [".."] },
  },
});
