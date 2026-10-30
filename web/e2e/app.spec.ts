import { test as base, expect, type Frame, type Page, type TestInfo } from "@playwright/test";

/** The app, inside the frame the local Maypop host runs it in. */
async function open(page: Page) {
  await page.goto("/");
  // The host's badge sits over the app's corner.
  await page.addStyleTag({ content: "#badge { display: none; }" });
  const frame = (await (await page.waitForSelector("iframe#app")).contentFrame())!;
  await expect(frame.locator(".box__number")).toHaveText("Box 1");
  return frame;
}

// Every test is the same player on the same server, so each keeps its saves in
// its own browser and tests can run side by side. Only @sync tests reach the server.
const test = base.extend<{ alone: undefined; app: Frame }>({
  alone: [
    async ({ page }, use, info) => {
      if (!info.tags.includes("@sync")) await page.route("**/app-api/kv/**", (r) => r.abort());
      await use(undefined);
    },
    { auto: true },
  ],
  app: async ({ page }, use) => use(await open(page)),
});

// Kept for looking at, not compared: CI uploads the folder as an artifact. What
// the player sees, so the viewport, except on load where the whole page helps.
async function snap(page: Page, app: Frame, info: TestInfo, name: string, fullPage = false) {
  // A sprite is blank until its bucket loads; a screenshot with half the box
  // blank shows nothing. The whole dex holds more than the screen, so only the
  // ones on it count.
  await app.waitForFunction(() =>
    [...document.images]
      .filter((img) => {
        const { top, bottom } = img.getBoundingClientRect();
        return img.loading !== "lazy" || (bottom > 0 && top < innerHeight);
      })
      .every((img) => img.complete && img.src.startsWith("data:image/webp")),
  );
  // On a phone a tap scrolls the other half of the page into view, smoothly.
  await app.waitForFunction(
    () =>
      new Promise((done) => {
        const y = scrollY;
        setTimeout(() => done(scrollY === y), 100);
      }),
  );
  const path = `screenshots/${info.project.name}/${name}.png`;
  // The app scrolls inside its frame, so the whole page is the frame's.
  if (fullPage) await app.locator("body").screenshot({ path });
  else await page.screenshot({ path });
}

const boxHeading = (app: Frame) => app.locator(".box__number");

test("opens on the first box", async ({ page, app }, info) => {
  // A phone shows the game at a glance on the rail instead of the overview.
  if (info.project.name.startsWith("phone")) {
    await expect(app.locator(".overview")).toBeHidden();
    await expect(app.locator(".rail__count").first()).toHaveText("299");
  } else {
    await expect(app.locator(".overview")).toBeVisible();
  }
  // Nothing may push the page sideways at any width.
  const overflow = await app.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await snap(page, app, info, "1-load", true);
});

test("search jumps to the match and lights it", async ({ page, app }, info) => {
  await app.getByPlaceholder("Search a Pokémon").fill("furfrou");
  await expect(boxHeading(app)).toHaveText("Box 7");
  await expect(app.locator(".cell--lit")).toHaveCount(10);
  await snap(page, app, info, "2-search");
});

test("the search box is big enough that a phone won't zoom into it", async ({ app }, info) => {
  test.skip(!info.project.name.startsWith("phone"));
  const size = await app
    .getByPlaceholder("Search a Pokémon")
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
});

test("tapping a slot shows its details", async ({ page, app }, info) => {
  const cell = app.locator(".cell:not(.cell--void)").first();
  const label = (await cell.getAttribute("aria-label"))!;
  await cell.click();
  await expect(app.locator(".portrait__name")).toContainText(label.split(",")[0]);
  await snap(page, app, info, "3-details");
});

test("a species that looks different by sex says how", async ({ page, app }, info) => {
  await app.getByPlaceholder("Search a Pokémon").fill("meganium");
  await app.locator(".cell--lit").last().click();
  const looks = app.getByRole("button", { name: "Female: Shorter antennae" });
  await expect(looks).toBeVisible();
  await expect(app.getByRole("button", { name: "Male: Longer antennae" })).toBeVisible();
  await looks.scrollIntoViewIfNeeded();
  await snap(page, app, info, "3-gender");
});

test("a difference the front hides is shown from behind", async ({ page, app }, info) => {
  await app.getByPlaceholder("Search a Pokémon").fill("torchic");
  await app.locator(".cell--lit").first().click();
  const male = app.getByRole("button", { name: "Male: Black speck on its back" });
  await expect(male.locator(".look__picture")).toBeVisible();
  await male.scrollIntoViewIfNeeded();
  await snap(page, app, info, "3-back");
});

test("forms that look alike from the front say how they differ", async ({ page, app }, info) => {
  await app.getByPlaceholder("Search a Pokémon").fill("pumpkaboo");
  await app.locator(".cell--lit").first().click();
  const small = app.getByRole("button", { name: "Small Size: 0.3 m tall" });
  await expect(small).toBeVisible();
  await expect(app.getByRole("button", { name: "Super Size: 0.8 m tall" })).toBeVisible();
  await small.scrollIntoViewIfNeeded();
  await snap(page, app, info, "3-forms");
});

test("the game sheet switches games", async ({ page, app }, info) => {
  await app.getByRole("button", { name: /^Game: / }).click();
  const sheet = app.getByRole("dialog", { name: "Game" });
  await expect(sheet).toBeVisible();
  await snap(page, app, info, "4-games");

  await sheet.getByRole("button", { name: "Scarlet / Violet" }).click();
  await expect(sheet).toBeHidden();
  await expect(app.getByRole("button", { name: "Game: Scarlet / Violet" })).toBeVisible();
  await expect(boxHeading(app)).toHaveText("Box 1");
});

test("settings open and close", async ({ page, app }, info) => {
  await app.getByRole("button", { name: "Settings" }).click();
  const dialog = app.getByRole("dialog", { name: "Settings" });
  await expect(dialog).toBeVisible();
  await snap(page, app, info, "5-settings");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("help opens and closes", async ({ page, app }, info) => {
  await app.getByRole("button", { name: "Help" }).click();
  const dialog = app.getByRole("dialog", { name: "Help" });
  await expect(dialog).toBeVisible();
  await snap(page, app, info, "13-help");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("settings export the checklist", async ({ page, app }, info) => {
  await app.getByRole("button", { name: "Settings" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    app.getByRole("button", { name: "CSV" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("legends-za.csv");
  let csv = "";
  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });
  for await (const chunk of await download.createReadStream()) {
    csv += decoder.decode(chunk, { stream: true });
  }
  const lines = csv.split("\r\n");
  expect(lines[0]).toBe("\uFEFFbox,slot,dex,number,name,form");
  expect(lines[1]).toMatch(/^1,1,Lumiose,1,Chikorita,$/);

  // The print dialog can't be driven, so stand it in and look at the sheet.
  await app.evaluate(() => {
    window.print = () => {};
  });
  await app.getByRole("button", { name: "Print" }).click();
  await page.emulateMedia({ media: "print" });
  await expect(app.locator(".print-sheet__box")).toHaveCount(16);
  await page.screenshot({ path: `screenshots/${info.project.name}/12-print.png` });
});

test("tracking marks slots caught", async ({ page, app }, info) => {
  await app.getByRole("button", { name: "Settings" }).click();
  await app.getByText("Track caught").click();
  await page.keyboard.press("Escape");

  // A held press marks the slot and leaves the panel as it was.
  const second = app.getByLabel(/, slot 2$/);
  const box = (await second.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(app.getByLabel(/, slot 2, caught$/)).toBeVisible();
  await page.mouse.up();
  await expect(app.locator(".portrait")).toHaveCount(0);

  await app.getByLabel(/, slot 5$/).click();
  await app.getByRole("button", { name: "Caught", exact: true }).click();
  await expect(app.locator(".box__count")).toHaveText("2 / 30 caught");
  await snap(page, app, info, "10-caught");

  await app.getByRole("button", { name: "Settings" }).click();
  await app.getByText("Missing only").click();
  await page.keyboard.press("Escape");
  await expect(app.locator(".cell--got")).toHaveCount(2);
  await snap(page, app, info, "11-missing");
});

test("shiny swaps the artwork, fetching it only then", async ({ page }, info) => {
  const shiny: string[] = [];
  page.on("request", (request) => {
    // A shiny bucket's chunk: /assets/shiny-1-25-<hash>.js built, …/shiny-1-25 in dev.
    if (/\/shiny-\d+-\d+/.test(new URL(request.url()).pathname)) shiny.push(request.url());
  });
  const app = await open(page);
  const sprite = app.locator(".cell__sprite").first();
  await expect(sprite).toHaveAttribute("src", /^data:image\/webp/);
  const usual = (await sprite.getAttribute("src"))!;
  expect(shiny).toEqual([]);

  await app.getByRole("button", { name: "Settings" }).click();
  await app.getByText("Shiny", { exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(sprite).toHaveAttribute("src", /^data:image\/webp/);
  await expect(sprite).not.toHaveAttribute("src", usual);
  expect(shiny).not.toEqual([]);
  await snap(page, app, info, "12-shiny");
});

test("the keyboard walks the box and the results", async ({ page, app }, info) => {
  await app.locator('[data-slot="6"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(boxHeading(app)).toHaveText("Box 2");
  await expect(app.locator('[data-slot="1"]')).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(app.locator('[data-slot="7"]')).toHaveClass(/cell--focused/);
  await snap(page, app, info, "6-keyboard-box");

  await page.keyboard.press("/");
  await page.keyboard.type("furfrou");
  await expect(boxHeading(app)).toHaveText("Box 7");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(app.locator(".forms__row").first()).toBeFocused();
  await snap(page, app, info, "7-keyboard-results");
});

test("a search this game lacks offers the games that have it", async ({ page, app }, info) => {
  await app.getByPlaceholder("Search a Pokémon").fill("sprigatito");
  const home = app.locator(".panel .forms__row", { hasText: "Pokémon HOME" });
  await expect(home).toContainText("Box 42");
  await snap(page, app, info, "8-elsewhere");

  await home.click();
  await expect(app.getByRole("button", { name: "Game: Pokémon HOME" })).toBeVisible();
  await expect(boxHeading(app)).toHaveText("Box 42");
  await expect(app.locator(".cell--lit")).not.toHaveCount(0);
  await snap(page, app, info, "9-elsewhere-picked");
});

test("a typo still finds the Pokémon", async ({ app }) => {
  await app.getByPlaceholder("Search a Pokémon").fill("charzard");
  await expect(app.locator(".answer .eyebrow").first()).toContainText("Charizard");
});

test("the whole dex opens on the box you were on and goes to a slot", async ({
  page,
  app,
}, info) => {
  await app.getByRole("button", { name: "Next box" }).click();
  await app.getByRole("button", { name: "Whole dex" }).click();
  await expect(app.locator(".mini")).toHaveCount(16);
  await expect(app.getByRole("button", { name: /^Box 2, / })).toBeFocused();
  const overflow = await app.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await snap(page, app, info, "12-whole-dex");

  await app.locator('[data-box="12"] [data-slot="4"]').click();
  await expect(boxHeading(app)).toHaveText("Box 12");
  await expect(app.locator('[data-slot="4"]')).toHaveClass(/cell--focused/);
});

test(
  "progress follows the player to another device",
  { tag: "@sync" },
  async ({ browser, page, app }, info) => {
    // The projects share the server, so only one of them saves to it.
    test.skip(info.project.name !== "desktop-dark");
    await app.getByRole("button", { name: "Settings" }).click();
    await app.getByText("Track caught").click();
    await page.keyboard.press("Escape");
    await app.getByLabel(/, slot 2$/).click();
    await app.getByRole("button", { name: "Caught", exact: true }).click();
    await expect(app.locator(".box__count")).toHaveText("1 / 30 caught");

    const device = await browser.newContext({
      baseURL: info.project.use.baseURL,
      serviceWorkers: "block",
    });
    const elsewhere = await open(await device.newPage());
    await expect(elsewhere.getByLabel(/, slot 2, caught$/)).toBeVisible();
    await expect(elsewhere.locator(".box__count")).toHaveText("1 / 30 caught");
    await device.close();
  },
);
