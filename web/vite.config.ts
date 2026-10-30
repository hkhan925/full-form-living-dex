import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { maypop } from "@basilica-digital/maypop-sdk/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vitest/config";

const hashOf = (data: Buffer) => createHash("sha256").update(data).digest("hex").slice(0, 8);

/**
 * The service worker, plus the sprite URLs it depends on.
 *
 * Every sprite URL carries a hash of the file ("/sprites/722.webp?v=3f9a1c2e"),
 * so a URL never changes meaning. The browser and the worker can then keep a
 * sprite across deploys and fetch only ones that changed. The catalogues name
 * sprites without it; the build adds it as they are imported.
 *
 * dist/sw.js is web/sw.js prefixed with what to cache: SHELL (every other
 * built file), SPRITES and SHINY (the sprites under /sprites/shiny/). It is written after the build has written
 * everything, public/ included, so the lists are what is actually on disk.
 */
function offline(): Plugin[] {
  let root = "";
  let publicDir = "";
  let outDir = "";
  const versioned = new Map<string, string>();

  const spriteUrls: Plugin = {
    name: "livingdex-sprite-urls",
    apply: "build",
    // Before Vite's JSON plugin, so this sees the catalogue as written.
    enforce: "pre",
    configResolved(config) {
      root = config.root;
      publicDir = config.publicDir;
      outDir = resolve(config.root, config.build.outDir);
    },
    buildStart() {
      const dir = join(publicDir, "sprites");
      for (const name of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
        if (!name.endsWith(".webp")) continue;
        const path = `/sprites/${name.split(sep).join("/")}`;
        versioned.set(path, `${path}?v=${hashOf(readFileSync(join(dir, name)))}`);
      }
    },
    transform(code, id) {
      if (!/[\\/]data[\\/]catalog[\\/][^\\/]+\.json$/.test(id)) return;
      return {
        code: code.replace(/"(\/sprites\/[^"]+)"/g, (_, path: string) => {
          const url = versioned.get(path);
          if (!url) this.error(`${id} names ${path}, which is not in public/`);
          return JSON.stringify(url);
        }),
        map: null,
      };
    },
  };

  const serviceWorker: Plugin = {
    name: "livingdex-service-worker",
    apply: "build",
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          const path = join(dir, entry.name);
          if (entry.isDirectory()) walk(path);
          else files.push(`/${relative(outDir, path).split(sep).join("/")}`);
        }
      };
      walk(outDir);
      files.sort();

      const all = files.filter((f) => f.startsWith("/sprites/")).map((f) => versioned.get(f)!);
      const shiny = all.filter((url) => url.startsWith("/sprites/shiny/"));
      const sprites = all.filter((url) => !url.startsWith("/sprites/shiny/"));
      // _headers is Cloudflare's config, never served; sw.js is this.
      const shell = files.filter(
        (f) => !f.startsWith("/sprites/") && !f.startsWith("/_") && f !== "/sw.js",
      );
      const hash = createHash("sha256");
      for (const f of shell) hash.update(f).update(readFileSync(join(outDir, f)));
      // The sprite list too, though a changed sprite also changes a catalogue.
      hash.update(all.join("\n"));
      const version = hash.digest("hex").slice(0, 12);

      // Cloudflare Pages answers /index.html with a redirect to /, and Safari
      // will not show a page a service worker served from a redirected
      // response. So the page is cached, and served, as /.
      const urls = shell.map((f) => (f === "/index.html" ? "/" : f));
      writeFileSync(
        join(outDir, "sw.js"),
        `const VERSION = ${JSON.stringify(version)};\n` +
          `const SHELL = ${JSON.stringify(urls)};\n` +
          `const SPRITES = ${JSON.stringify(sprites)};\n` +
          `const SHINY = ${JSON.stringify(shiny)};\n\n` +
          readFileSync(join(root, "sw.js"), "utf8"),
      );
    },
  };

  return [spriteUrls, serviceWorker];
}

export default defineConfig({
  // maypop() is the local Maypop host, dev server only; e2e gives it a fresh MAYPOP_DATA.
  // Vitest would start it too, and lock the data directory against `pnpm dev`.
  plugins: [
    react(),
    offline(),
    ...(process.env.VITEST ? [] : [maypop({ dataDirectory: process.env.MAYPOP_DATA })]),
  ],
  // jsdom so component behaviour (not just pure helpers) can be tested. e2e/ is
  // Playwright's.
  test: { environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"] },
  server: {
    port: 5173,
    // The app imports ../data directly.
    fs: { allow: [".."] },
    // Bind mounts through a WSL2 VM drop file events; compose sets this.
    watch: process.env.VITE_POLL === "1" ? { usePolling: true, interval: 300 } : undefined,
  },
});
