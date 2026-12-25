import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";

/** Every test also fails on uncaught page errors. */
const test = base.extend({
  // Each test is its own visitor, so together they stay under the limit on new accounts per address.
  extraHTTPHeaders: async ({}, run) => run({ "x-forwarded-for": `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join(".")}` }),
  page: async ({ page }, run) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await run(page);
    expect(errors).toEqual([]);
  },
});
let n = 0;
const PASSWORD = "clothes-rail-9";
const newEmail = () => `t${Date.now()}-${process.pid}-${n++}@example.com`;

async function signUp(page: Page, sample = true) {
  const email = newEmail();
  await page.goto("/signup");
  await page.getByLabel("Your name").fill("Asha Rao");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/today");
  if (sample) {
    await page.getByRole("button", { name: "Try a sample wardrobe" }).click();
    await expect(page.getByRole("heading", { name: "What to wear" })).toBeVisible();
  }
  return email;
}
/** Draws a red square on a pale backdrop, like a garment on a bed. */
const photo = (page: Page) =>
  page.evaluate(async () => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [1600, 1200];
    const x = c.getContext("2d")!;
    x.fillStyle = "#efece6";
    x.fillRect(0, 0, 1600, 1200);
    x.fillStyle = "#b3202c";
    x.fillRect(500, 250, 600, 700);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
const toast = (page: Page, text: string | RegExp) => expect(page.getByRole("status").getByText(text)).toBeVisible();

test("landing page styles a tapped piece", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Style Plum midi skirt" }).click();
  await expect(page.locator("section").first().getByRole("img", { name: /Plum midi skirt/ })).toBeVisible();
  await page.getByRole("link", { name: "Start your wardrobe" }).first().click();
  await expect(page).toHaveURL(/signup/);
});

test("accounts: guarded pages, errors, log out, log in, change password", async ({ page }) => {
  await page.goto("/wardrobe");
  await expect(page).toHaveURL(/login/);
  const email = await signUp(page, false);
  await page.goto("/account");
  await page.getByLabel("Current password").fill("nope-nope");
  await page.getByLabel("New password").fill("second-password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your current password is wrong")).toBeVisible();
  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByRole("button", { name: "Change password" }).click();
  await toast(page, /Password changed/);
  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForURL("/");
  await page.goto("/login");
  await page.getByLabel("Email").fill(email.toUpperCase());
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Email or password is wrong")).toBeVisible();
  await page.getByLabel("Password").fill("second-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/today");
  await page.goto("/login");
  await expect(page).toHaveURL(/today/);
});

test("signup and reset explain problems", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Your name").fill("A");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("password1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();
  await page.goto("/forgot");
  await page.getByLabel("Email").fill(newEmail());
  await page.getByRole("button", { name: "Send link" }).click();
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
  await page.goto("/reset?token=abcdefghijklmnopqrstuvwxyz");
  await page.getByLabel("New password").fill("password1");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText(/expired or was already used/)).toBeVisible();
});

test("upload a photo, edit the piece, and keep it private", async ({ page, browser }) => {
  await signUp(page, false);
  await page.goto("/wardrobe/add");
  const input = page.locator("input[type=file]");
  await input.setInputFiles([
    { name: "IMG_1.jpg", mimeType: "image/jpeg", buffer: Buffer.from(await photo(page), "base64") },
    { name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") },
  ]);
  await expect(page.getByText(/notes.jpg isn't a photo/)).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Remove background" })).toBeChecked();
  await page.getByRole("button", { name: "Save 1 piece" }).click();
  await expect(page.getByText("Choose a type").last()).toBeVisible();
  await page.getByLabel("What is it?").selectOption("sweater");
  await expect(page.getByLabel("Name")).toHaveValue("Red sweater");
  await page.getByRole("button", { name: "Add without a photo" }).click();
  await page.getByLabel("What is it?").nth(1).selectOption("jeans");
  await page.getByRole("button", { name: "Save 2 pieces" }).click();
  await page.waitForURL("**/wardrobe");
  await page.getByRole("link", { name: /Red sweater/ }).click();

  const img = page.getByRole("img", { name: "Red sweater" });
  await expect(img).toBeVisible();
  // Cut out and trimmed to the garment.
  expect(await img.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth / i.naturalHeight))).toBeCloseTo(600 / 700, 1);
  const src = (await img.getAttribute("src"))!;
  expect((await page.request.get(src)).status()).toBe(200);
  const stranger = await browser.newContext();
  expect((await stranger.request.get(new URL(src, page.url()).href)).status()).toBe(401);
  await stranger.close();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Cherry jumper");
  await dialog.getByLabel(/Price paid/).fill("2000");
  await dialog.getByLabel("Your own categories").fill("holiday");
  await dialog.getByLabel("Your own categories").press("Enter");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Cherry jumper" })).toBeVisible();
  await page.getByRole("button", { name: "Log a wear" }).click();
  await dialog.getByRole("button", { name: "Log it" }).click();
  await expect(page.getByText("1×", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("holiday")).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await dialog.getByRole("button", { name: "Delete for good" }).click();
  await page.waitForURL("**/wardrobe");
  await expect(page.getByRole("link", { name: /Cherry jumper/ })).toHaveCount(0);
  expect((await page.request.get(src)).status()).toBe(404);
});

test("wardrobe filters, search, laundry and archive", async ({ page }) => {
  await signUp(page);
  await page.goto("/wardrobe");
  const tiles = page.locator("main a[href^='/wardrobe/']:not([href$=add])");
  await expect(tiles).toHaveCount(24);
  await page.getByRole("button", { name: /^Shoes/ }).click();
  await expect(tiles).toHaveCount(4);
  await page.getByRole("button", { name: /^Everything/ }).click();
  await page.getByLabel("Search your wardrobe").fill("jeans");
  await expect(tiles).toHaveCount(1);
  await tiles.first().click();
  const stored = page.waitForResponse((r) => r.request().method() === "PATCH");
  await page.getByRole("button", { name: "In the wash" }).click();
  await expect(page.getByText(/left out of suggestions/)).toBeVisible();
  await stored;
  await page.goto("/wardrobe?show=wash");
  await expect(tiles).toHaveCount(1);
  await page.getByRole("button", { name: "Everything is clean" }).click();
  await expect(page.getByRole("heading", { name: "Nothing in the wash" })).toBeVisible();
  await page.getByLabel("Show").selectOption("all");
  await page.getByLabel("Search your wardrobe").fill("zzz");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(tiles).toHaveCount(24);
});

test("today: change weather and occasion, swap, wear, undo, wash, save, plan", async ({ page }) => {
  await signUp(page);
  await page.getByRole("button", { name: "Cold" }).click();
  await page.getByRole("button", { name: "Casual" }).click();
  await expect(page.getByRole("button", { name: /Camel coat Swap/ })).toBeVisible();
  await page.getByRole("button", { name: "Show others" }).click();
  await page.getByRole("button", { name: /Swap$/ }).nth(1).click();
  await page.getByRole("dialog").locator("button[aria-pressed]").first().click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Cold day");
  await page.getByRole("button", { name: "Save outfit" }).click();
  await toast(page, /Saved “Cold day”/);
  await page.getByRole("button", { name: "Another day" }).click();
  await page.getByRole("button", { name: "Plan it" }).click();
  await toast(page, /Planned for/);
  await page.getByRole("button", { name: "Wear this" }).click();
  await expect(page.getByRole("heading", { name: "You're wearing this today" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(page.getByRole("heading", { name: "You're wearing this today" })).toHaveCount(0);
  await page.getByRole("button", { name: "Wear this" }).click();
  await page.getByRole("button", { name: "Put clothes in the wash" }).click();
  await toast(page, /put in the wash/);
  await page.goto("/outfits");
  await expect(page.getByRole("link", { name: "Cold day" }).first()).toBeVisible();
});

test("outfits: ideas around a piece, build, finish, save, edit, delete", async ({ page }) => {
  await signUp(page);
  await page.getByRole("heading", { name: "Bring these back" }).scrollIntoViewIfNeeded();
  await page.getByRole("link", { name: /Block-print kurta/ }).click();
  await expect(page.getByText("outfits with Block-print kurta")).toBeVisible();
  const cards = page.locator("main ul > li a[href*='/outfits/new']");
  expect(await cards.count()).toBeGreaterThan(1);
  for (const label of await cards.evaluateAll((a) => a.map((x) => x.getAttribute("aria-label")))) expect(label).toContain("Block-print kurta");
  await page.goto("/outfits/new");
  await page.getByRole("group", { name: "Pieces to choose from" }).getByRole("button", { name: "White tee" }).click();
  await page.getByRole("button", { name: "Finish it for me" }).click();
  await expect(page.getByRole("button", { name: "Try a different one" })).toBeVisible();
  await expect(page.locator("main").getByRole("img", { name: /White tee/ })).toBeVisible();
  await page.getByLabel("Name").fill("Weekend");
  await page.getByRole("button", { name: "Save outfit" }).click();
  await page.waitForURL(/outfits\/[0-9a-f-]{36}$/);
  await page.getByLabel("Notes").fill("Roll the sleeves");
  // On a slow connection it must not claim to be saved early.
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/data/outfits/*", async (r) => (await held, r.continue()));
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Saved" })).toHaveCount(0);
  release();
  await expect(page.getByRole("button", { name: "Saved" })).toBeDisabled();
  await page.unroute("**/api/data/outfits/*");
  await page.reload();
  await expect(page.getByLabel("Notes")).toHaveValue("Roll the sleeves");
  await page.getByRole("button", { name: "Wear today" }).click();
  await toast(page, /Logged as worn today/);
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete outfit" }).click();
  await expect(page).toHaveURL(/outfits$/);
});

test("calendar: plan the week, log a past day, edit and remove", async ({ page }) => {
  await signUp(page);
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Plan my week" }).click();
  await toast(page, "7 days planned");
  const planned = await page.evaluate(() => fetch("/api/wardrobe").then((r) => r.json()));
  const plans = planned.entries.filter((e: { worn: boolean }) => !e.worn).map((e: { itemIds: string[] }) => [...e.itemIds].sort().join());
  expect(new Set(plans).size).toBe(7);
  await page.getByRole("button", { name: "I wore this" }).click();
  await toast(page, /Logged as worn/);
  // Three days ago the sample has nothing logged.
  const past = await page.evaluate(() => new Date(Date.now() - 3 * 864e5).toLocaleDateString("en-CA"));
  await page.goto(`/calendar?date=${past}`);
  await page.getByRole("button", { name: "Log an outfit" }).click();
  await page.getByRole("button", { name: "Pick pieces myself" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "White tee" }).click();
  await dialog.getByRole("button", { name: "Blue jeans" }).click();
  await dialog.getByRole("button", { name: "Log it" }).click();
  await expect(page.getByText("Worn, ")).toBeVisible();
  await page.getByRole("button", { name: "Change pieces" }).click();
  await dialog.getByRole("button", { name: "Blue jeans" }).click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("article p").filter({ hasText: /^White tee$/ })).toBeVisible();
  await page.getByRole("button", { name: "Remove from calendar" }).click();
  await expect(page.getByText(/Nothing logged/)).toBeVisible();
});

test("trips: plan, change a day, pack, edit dates, delete", async ({ page }) => {
  await signUp(page);
  await page.goto("/trips/new");
  await page.getByLabel("Trip name").fill("Goa");
  await page.getByRole("button", { name: "Hot", exact: true }).click();
  await page.getByRole("button", { name: "Plan my packing" }).click();
  await page.waitForURL(/trips\/[0-9a-f-]{36}$/);
  const days = page.locator("ol > li");
  await expect(days).toHaveCount(4);
  await expect(page.getByText(/\d+ pieces, 4 different outfits/)).toBeVisible();
  const before = await days.nth(1).locator("p").innerText();
  await days.nth(0).getByRole("button", { name: "Another" }).click();
  await days.nth(0).getByRole("combobox").selectOption("festive");
  await expect(days.nth(0).getByRole("img")).toHaveAccessibleName(/saree|kurta/i);
  await expect(days.nth(1).locator("p")).toHaveText(before);

  await page.getByRole("button", { name: "Packing list" }).click();
  await page.getByLabel("Add something to pack").fill("Snorkel");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("checkbox", { name: "Snorkel" }).check();
  const boxes = page.getByRole("checkbox");
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await expect(page.getByText(/^3 of \d+ packed/)).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.getByRole("button", { name: "Packing list" }).click();
  await expect(page.getByText(/^3 of \d+ packed/)).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
  const last = page.getByRole("dialog").getByLabel("Last day");
  const later = await last.inputValue().then((v) => new Date(Date.parse(v) + 2 * 864e5).toISOString().slice(0, 10));
  await last.fill(later);
  await page.getByRole("button", { name: "Update trip" }).click();
  await toast(page, "Trip updated");
  await page.getByRole("button", { name: "Day by day" }).click();
  await expect(days).toHaveCount(6);
  await expect(days.nth(1).locator("p")).toHaveText(before);
  await page.getByRole("button", { name: "Delete trip" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete trip" }).click();
  await expect(page.getByRole("heading", { name: "No trips yet" })).toBeVisible();
});

test("account: units, export, remove samples, delete", async ({ page }) => {
  const email = await signUp(page);
  await page.goto("/account");
  await page.getByLabel("Currency").selectOption("EUR");
  await toast(page, "Saved");
  await page.goto("/insights");
  await expect(page.getByText(/€74,200/)).toBeVisible();
  await page.goto("/account");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download everything" }).click()]);
  const chunks: Buffer[] = [];
  for await (const c of await file.createReadStream()) chunks.push(c as Buffer);
  expect(JSON.parse(Buffer.concat(chunks).toString()).items).toHaveLength(24);
  await page.getByRole("button", { name: "Remove sample clothes" }).click();
  await page.getByRole("button", { name: "Remove samples" }).click();
  await toast(page, "Sample clothes removed");
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByLabel("Enter your password to confirm").fill(PASSWORD);
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.waitForURL("/");
  expect((await page.request.post("/api/auth/login", { data: { email, password: PASSWORD } })).status()).toBe(401);
});

test("the API refuses other sites and signed-out visitors", async ({ page, request }) => {
  expect((await request.get("/api/wardrobe")).status()).toBe(401);
  await signUp(page, false);
  const bad = await page.request.post("/api/sample", { data: { today: "2026-01-01" }, headers: { origin: "https://evil.example" } });
  expect(bad.status()).toBe(403);
  expect((await page.request.post("/api/data/users", { data: {} })).status()).toBe(404);
  expect((await page.request.post("/api/data/items", { data: { name: "x" } })).status()).toBe(400);
});

test("a failed save is reported and taken back", async ({ page }) => {
  await signUp(page);
  await page.goto("/wardrobe");
  await page.getByRole("link", { name: /White tee/ }).click();
  await page.route("**/api/data/items/*", (r) => r.fulfill({ status: 500, json: { error: "Server is down" } }));
  await page.getByRole("button", { name: "Add to favourites" }).click();
  await toast(page, "Server is down");
  await expect(page.getByRole("button", { name: "Add to favourites" })).toBeVisible();
});

test("a forecast drives the day when a city is set", async ({ page }) => {
  await signUp(page);
  await page.route("**/api/places*", (r) => r.fulfill({ json: [{ name: "Oslo, Norway", lat: 59.9, lon: 10.7 }] }));
  await page.route("**/api/weather*", (r) => {
    const day = new URL(r.request().url()).searchParams.get("start")!;
    return r.fulfill({ json: { [day]: { high: 2, low: -4, rain: true, typical: false } } });
  });
  await page.goto("/account");
  await page.getByLabel("City").fill("Osl");
  await page.getByRole("option", { name: "Oslo, Norway" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await toast(page, "Saved");
  await page.goto("/today");
  await expect(page.getByText("Rain expected")).toBeVisible();
  await expect(page.getByRole("link", { name: "Oslo" })).toBeVisible();
});

for (const path of ["/", "/login", "/today", "/wardrobe", "/wardrobe/add", "/outfits", "/outfits/new", "/calendar", "/trips/new", "/insights", "/account"])
  test(`accessible and no sideways scroll: ${path}`, async ({ page }) => {
    if (path !== "/" && path !== "/login") await signUp(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(violations.map((v) => [v.id, v.nodes.slice(0, 3).map((x) => x.html.slice(0, 160))])).toEqual([]);
  });
