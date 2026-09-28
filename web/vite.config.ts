import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { defineConfig, type Plugin } from "vitest/config";
import react from "@vitejs/plugin-react";

/**
 * Writes dist/sw.js from web/sw.js, prefixed with the list of files to cache
 * and a hash of their contents. It runs after the build has written everything,
 * public/ included, so the list is whatever is actually on disk and cannot miss
 * a sprite or a lazy game chunk.
 */
function serviceWorker(): Plugin {
  let root = "";
  let outDir = "";
  return {
    name: "livingdex-service-worker",
    apply: "build",
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          const path = join(dir, entry.name);
          if (entry.isDirectory()) walk(path);
          else files.push(relative(outDir, path).split(sep).join("/"));
        }
      };
      walk(outDir);

      // _headers is Cloudflare's config, never served; sw.js is this.
      const precache = files
        .filter((f) => !f.startsWith("_") && f !== "sw.js")
        .sort();
      const hash = createHash("sha256");
      for (const f of precache) {
        hash.update(f);
        hash.update(readFileSync(join(outDir, f)));
      }
      const version = hash.digest("hex").slice(0, 12);

      // Cloudflare Pages answers /index.html with a redirect to /, and Safari
      // will not show a page a service worker served from a redirected
      // response. So the page is cached, and served, as /.
      const urls = precache.map((f) => (f === "index.html" ? "/" : "/" + f));
      writeFileSync(
        join(outDir, "sw.js"),
        `const VERSION = ${JSON.stringify(version)};\n` +
          `const PRECACHE = ${JSON.stringify(urls)};\n\n` +
          readFileSync(join(root, "sw.js"), "utf8"),
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), serviceWorker()],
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
