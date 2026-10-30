import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Runs against the dev server, whose local Maypop host frames the app as Maypop
// does; outside a host the SDK never becomes ready. Each run starts with no saved
// data. Workers load this file again, and inherit the directory through the env.
process.env.LIVINGDEX_E2E_DATA ||= mkdtempSync(join(tmpdir(), "livingdex-e2e-"));
const port = 4175;
const sizes = {
  phone: { ...devices["Pixel 7"], defaultBrowserType: "chromium" as const },
  desktop: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
};

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    // No service worker, the app's or the SDK's, may carry one run into the next.
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
  projects: Object.entries(sizes).flatMap(([size, device]) =>
    (["dark", "light"] as const).map((colorScheme) => ({
      name: `${size}-${colorScheme}`,
      use: { ...device, colorScheme },
    })),
  ),
  webServer: {
    command: `pnpm dev --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    env: { MAYPOP_DATA: process.env.LIVINGDEX_E2E_DATA },
    // Another server would bring its own saved data.
    reuseExistingServer: false,
  },
});
