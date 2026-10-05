import { expect, type Page, type TestInfo, test } from "@playwright/test";

// Kept for looking at, not compared: CI uploads the folder as an artifact. What
// the player sees, so the viewport, except on load where the whole page helps.
async function snap(page: Page, info: TestInfo, name: string, fullPage = false) {
  // Sprites load lazily; a screenshot with half the box blank shows nothing.
  // The whole dex holds more than the screen, so only the ones on it count.
  await page.waitForFunction(() =>
    [...document.images]
      .filter((img) => {
        const { top, bottom } = img.getBoundingClientRect();
        return img.loading !== "lazy" || (bottom > 0 && top < innerHeight);
      })
      .every((img) => img.complete && img.naturalWidth > 0),
  );
  // On a phone a tap scrolls the other half of the page into view, smoothly.
  await page.waitForFunction(
    () =>
      new Promise((done) => {
        const y = scrollY;
        setTimeout(() => done(scrollY === y), 100);
      }),
  );
  await page.screenshot({ path: `screenshots/${info.project.name}/${name}.png`, fullPage });
}

const boxHeading = (page: Page) => page.locator(".box__number");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(boxHeading(page)).toHaveText("Box 1");
});

test("opens on the first box", async ({ page }, info) => {
  // A phone shows the game at a glance on the rail instead of the overview.
  if (info.project.name.startsWith("phone")) {
    await expect(page.locator(".overview")).toBeHidden();
    await expect(page.locator(".rail__count").first()).toHaveText("299");
  } else {
    await expect(page.locator(".overview")).toBeVisible();
  }
  // Nothing may push the page sideways at any width.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await snap(page, info, "1-load", true);
});

test("search jumps to the match and lights it", async ({ page }, info) => {
  await page.getByPlaceholder("Search a Pokémon").fill("furfrou");
  await expect(boxHeading(page)).toHaveText("Box 7");
  await expect(page.locator(".cell--lit")).toHaveCount(10);
  await snap(page, info, "2-search");
});

test("the search box is big enough that a phone won't zoom into it", async ({ page }, info) => {
  test.skip(!info.project.name.startsWith("phone"));
  const size = await page
    .getByPlaceholder("Search a Pokémon")
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
});

test("tapping a slot shows its details", async ({ page }, info) => {
  const cell = page.locator(".cell:not(.cell--void)").first();
  const label = (await cell.getAttribute("aria-label"))!;
  await cell.click();
  await expect(page.locator(".portrait__name")).toContainText(label.split(",")[0]);
  await snap(page, info, "3-details");
});

test("a species that looks different by sex says how", async ({ page }, info) => {
  await page.getByPlaceholder("Search a Pokémon").fill("meganium");
  await page.locator(".cell--lit").last().click();
  const looks = page.getByRole("button", { name: "Female: Shorter antennae" });
  await expect(looks).toBeVisible();
  await expect(page.getByRole("button", { name: "Male: Longer antennae" })).toBeVisible();
  await looks.scrollIntoViewIfNeeded();
  await snap(page, info, "3-gender");
});

test("a difference the front hides is shown from behind", async ({ page }, info) => {
  await page.getByPlaceholder("Search a Pokémon").fill("torchic");
  await page.locator(".cell--lit").first().click();
  const male = page.getByRole("button", { name: "Male: Black speck on its back" });
  await expect(male.locator(".look__picture")).toBeVisible();
  await male.scrollIntoViewIfNeeded();
  await snap(page, info, "3-back");
});

test("forms that look alike from the front say how they differ", async ({ page }, info) => {
  await page.getByPlaceholder("Search a Pokémon").fill("pumpkaboo");
  await page.locator(".cell--lit").first().click();
  const small = page.getByRole("button", { name: "Small Size: 0.3 m tall" });
  await expect(small).toBeVisible();
  await expect(page.getByRole("button", { name: "Super Size: 0.8 m tall" })).toBeVisible();
  await small.scrollIntoViewIfNeeded();
  await snap(page, info, "3-forms");
});

test("the game sheet switches games", async ({ page }, info) => {
  await page.getByRole("button", { name: /^Game: / }).click();
  const sheet = page.getByRole("dialog", { name: "Game" });
  await expect(sheet).toBeVisible();
  await snap(page, info, "4-games");

  await sheet.getByRole("button", { name: "Scarlet / Violet" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "Game: Scarlet / Violet" })).toBeVisible();
  await expect(boxHeading(page)).toHaveText("Box 1");
});

test("settings open and close", async ({ page }, info) => {
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect(dialog).toBeVisible();
  await snap(page, info, "5-settings");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("help opens and closes", async ({ page }, info) => {
  await page.getByRole("button", { name: "Help" }).click();
  const dialog = page.getByRole("dialog", { name: "Help" });
  await expect(dialog).toBeVisible();
  await snap(page, info, "13-help");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("settings export the checklist", async ({ page }, info) => {
  await page.getByRole("button", { name: "Settings" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "CSV" }).click(),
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
  await page.evaluate(() => {
    window.print = () => {};
  });
  await page.getByRole("button", { name: "Print" }).click();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".print-sheet__box")).toHaveCount(16);
  await page.screenshot({ path: `screenshots/${info.project.name}/12-print.png` });
});

test("tracking marks slots caught", async ({ page }, info) => {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByText("Track caught").click();
  await page.keyboard.press("Escape");

  // A held press marks the slot and leaves the panel as it was.
  const second = page.getByLabel(/, slot 2$/);
  const box = (await second.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.getByLabel(/, slot 2, caught$/)).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".portrait")).toHaveCount(0);

  await page.getByLabel(/, slot 5$/).click();
  await page.getByRole("button", { name: "Caught", exact: true }).click();
  await expect(page.locator(".box__count")).toHaveText("2 / 30 caught");
  await snap(page, info, "10-caught");

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByText("Missing only").click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".cell--got")).toHaveCount(2);
  await snap(page, info, "11-missing");
});

test("shiny swaps the artwork, fetching it only then", async ({ page }, info) => {
  const shiny: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/sprites/shiny/")) shiny.push(request.url());
  });
  await page.reload();
  await expect(boxHeading(page)).toHaveText("Box 1");
  expect(shiny).toEqual([]);

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByText("Shiny", { exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".cell__sprite").first()).toHaveAttribute("src", /^\/sprites\/shiny\//);
  await snap(page, info, "12-shiny");
});

test("the keyboard walks the box and the results", async ({ page }, info) => {
  await page.locator('[data-slot="6"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(boxHeading(page)).toHaveText("Box 2");
  await expect(page.locator('[data-slot="1"]')).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-slot="7"]')).toHaveClass(/cell--focused/);
  await snap(page, info, "6-keyboard-box");

  await page.keyboard.press("/");
  await page.keyboard.type("furfrou");
  await expect(boxHeading(page)).toHaveText("Box 7");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".forms__row").first()).toBeFocused();
  await snap(page, info, "7-keyboard-results");
});

test("a search this game lacks offers the games that have it", async ({ page }, info) => {
  await page.getByPlaceholder("Search a Pokémon").fill("sprigatito");
  const home = page.locator(".panel .forms__row", { hasText: "Pokémon HOME" });
  await expect(home).toContainText("Box 42");
  await snap(page, info, "8-elsewhere");

  await home.click();
  await expect(page.getByRole("button", { name: "Game: Pokémon HOME" })).toBeVisible();
  await expect(boxHeading(page)).toHaveText("Box 42");
  await expect(page.locator(".cell--lit")).not.toHaveCount(0);
  await snap(page, info, "9-elsewhere-picked");
});

test("a typo still finds the Pokémon", async ({ page }) => {
  await page.getByPlaceholder("Search a Pokémon").fill("charzard");
  await expect(page.locator(".answer .eyebrow").first()).toContainText("Charizard");
});

test("the whole dex opens on the box you were on and goes to a slot", async ({ page }, info) => {
  await page.getByRole("button", { name: "Next box" }).click();
  await page.getByRole("button", { name: "Whole dex" }).click();
  await expect(page.locator(".mini")).toHaveCount(16);
  await expect(page.getByRole("button", { name: /^Box 2, / })).toBeFocused();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await snap(page, info, "12-whole-dex");

  await page.locator('[data-box="12"] [data-slot="4"]').click();
  await expect(boxHeading(page)).toHaveText("Box 12");
  await expect(page.locator('[data-slot="4"]')).toHaveClass(/cell--focused/);
});
