import { defineConfig, devices } from "@playwright/test";

// Runs against the built app (`pnpm build` first), so it sees what Pages serves.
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
    baseURL: "http://localhost:4173",
    // The worker would cache one run's build into the next.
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
    command: "pnpm preview --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
  },
});
