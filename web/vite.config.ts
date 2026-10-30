import { readdirSync, readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { maypop } from "@basilica-digital/maypop-sdk/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vitest/config";
import type { Catalog } from "./src/catalog";

// National dex numbers per bucket. Wider means fewer files but more bytes for a
// box from a regional dex, whose entries are scattered across the national one.
const BUCKET_WIDTH = 25;

/**
 * The sprites in sprites/ as lazily loaded chunks of data URIs, as a Maypop build
 * may hold at most 200 files. Each sprite goes in the bucket of the lowest
 * national dex number whose catalogue entry shows it; shiny ones in buckets of
 * their own. `virtual:sprites` maps each path a catalogue names
 * ("/sprites/722.webp") to its bucket's loader, for src/sprites.ts.
 */
function sprites(): Plugin {
  const INDEX = "virtual:sprites";
  let spriteDir = "";
  let catalogDir = "";
  let buckets: Map<string, string[]> | undefined;

  const plan = (fail: (message: string) => never) => {
    if (buckets) return buckets;
    const catalogs = readdirSync(catalogDir)
      .filter((name) => name.endsWith(".json"))
      .map((name) => JSON.parse(readFileSync(join(catalogDir, name), "utf8")) as Catalog);

    const national = new Map<string, number>();
    for (const catalog of catalogs)
      for (const section of catalog.sections)
        if (section.dex === "national")
          for (const { species, dex_no } of section.entries)
            if (dex_no != null)
              national.set(species, Math.min(national.get(species) ?? dex_no, dex_no));

    const lowest = new Map<string, number>();
    for (const catalog of catalogs)
      for (const section of catalog.sections)
        for (const entry of section.entries) {
          const n = national.get(entry.species) ?? fail(`${entry.species} is in no national dex`);
          const looks = [...(entry.sexes ?? []), ...(entry.forms ?? [])];
          for (const path of [entry.sprite, entry.shiny, ...looks.map((l) => l.picture)])
            if (path) lowest.set(path, Math.min(lowest.get(path) ?? n, n));
        }

    const files = readdirSync(spriteDir, { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".webp"))
      .map((name) => `/sprites/${name.split(sep).join("/")}`);
    // `livingdex build` keeps the two in step, so a mismatch is a half-finished rebuild.
    const stray = files.filter((path) => !lowest.has(path));
    if (stray.length) fail(`no catalogue names ${stray.join(", ")}`);
    const onDisk = new Set(files);
    const missing = [...lowest.keys()].filter((path) => !onDisk.has(path));
    if (missing.length) fail(`catalogues name ${missing.join(", ")}, not in sprites/`);

    buckets = new Map();
    for (const [path, n] of [...lowest].sort(([a], [b]) => (a < b ? -1 : 1))) {
      const start = Math.floor((n - 1) / BUCKET_WIDTH) * BUCKET_WIDTH + 1;
      const kind = path.startsWith("/sprites/shiny/") ? "shiny" : "sprites";
      const name = `${kind}-${start}-${start + BUCKET_WIDTH - 1}`;
      if (!buckets.has(name)) buckets.set(name, []);
      buckets.get(name)!.push(path);
    }
    return buckets;
  };

  return {
    name: "livingdex-sprites",
    configResolved(config) {
      spriteDir = resolve(config.root, "sprites");
      catalogDir = resolve(config.root, "../data/catalog");
    },
    resolveId(id) {
      if (id === INDEX || id.startsWith(`${INDEX}/`)) return `\0${id}`;
    },
    load(id) {
      if (!id.startsWith(`\0${INDEX}`)) return;
      const fail = (message: string) => this.error(message);
      const all = plan(fail);

      if (id === `\0${INDEX}`) {
        for (const name of readdirSync(catalogDir)) this.addWatchFile(join(catalogDir, name));
        // Names without the shared "/sprites/" and ".webp", one string per bucket.
        const rows = [...all].map(([name, paths]) => {
          const names = paths.map((p) => p.slice("/sprites/".length, -".webp".length));
          return `  [() => import(${JSON.stringify(`${INDEX}/${name}`)}), ${JSON.stringify(names.join(" "))}],`;
        });
        return (
          `const buckets = [\n${rows.join("\n")}\n];\n` +
          "export const bucketOf = new Map(\n" +
          "  buckets.flatMap(([load, names]) =>\n" +
          '    names.split(" ").map((name) => ["/sprites/" + name + ".webp", load]),\n' +
          "  ),\n);\n"
        );
      }

      const paths = all.get(id.slice(`\0${INDEX}/`.length)) ?? fail(`${id} is no sprite bucket`);
      const uris: Record<string, string> = {};
      for (const path of paths) {
        const file = join(spriteDir, path.slice("/sprites/".length));
        this.addWatchFile(file);
        uris[path] = `data:image/webp;base64,${readFileSync(file).toString("base64")}`;
      }
      return `export default ${JSON.stringify(uris)};\n`;
    },
    watchChange(id) {
      if (id.startsWith(spriteDir) || id.startsWith(catalogDir)) buckets = undefined;
    },
  };
}

export default defineConfig({
  // maypop() is the local Maypop host, dev server only; e2e gives it a fresh MAYPOP_DATA.
  // Vitest would start it too, and lock the data directory against `pnpm dev`.
  plugins: [
    react(),
    sprites(),
    ...(process.env.VITEST ? [] : [maypop({ dataDirectory: process.env.MAYPOP_DATA })]),
  ],
  // jsdom so component behaviour (not just pure helpers) can be tested. e2e/ is
  // Playwright's. The setup file stands in for sprite loading in all but its own tests.
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test-setup.ts"],
  },
  // A sprite bucket is up to ~700 kB of data URIs, by design.
  build: { chunkSizeWarningLimit: 800 },
  server: {
    port: 5173,
    // The app imports ../data directly.
    fs: { allow: [".."] },
    // Bind mounts through a WSL2 VM drop file events; compose sets this.
    watch: process.env.VITE_POLL === "1" ? { usePolling: true, interval: 300 } : undefined,
  },
});
