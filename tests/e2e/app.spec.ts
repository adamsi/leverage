import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";
import { ADMIN_EMAIL, USER_FILE } from "./global-setup";

/**
 * One journey through the whole MVP with a real Clerk user, in order:
 * landing (/join) → sign in → onboarding → dashboard → opportunities → detail → accept/implement/outcomes →
 * results → reject/reopen → data sources (CSV upload) → settings profile switch → mobile.
 * The journey runs in English (stable selectors); Hebrew is the default, checked separately, and a
 * final pass captures every page in Hebrew. Screenshots: docs/screenshots (Hebrew), docs/screenshots/en.
 */
test.describe.configure({ mode: "serial" });

const SHOTS = "docs/screenshots";
const BASE = "http://localhost:3000";
let page: Page;
let lang: "he" | "en" = "en";

const setLang = async (l: "he" | "en") => {
  lang = l;
  await page.context().addCookies([{ name: "lang", value: l, url: BASE }]);
};

test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1440, height: 900 } });
  page = await ctx.newPage();
  await setLang("en");
});

const shot = async (name: string, fullPage = true) => {
  await page.evaluate(() => window.scrollTo(0, 0)); // sticky sidebar renders where the page was scrolled
  await page.screenshot({ path: `${SHOTS}/${lang === "he" ? "" : "en/"}${name}.png`, fullPage });
};

test("Hebrew is the default and the toggle switches to English", async ({ browser }) => {
  const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto("/sign-in");
  await expect(p.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(p.locator("html")).toHaveAttribute("lang", "he");
  await p.getByRole("button", { name: "שפה: עברית" }).first().click();
  await p.getByRole("menuitemradio", { name: "English" }).click();
  await expect(p.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(p.locator("html")).toHaveAttribute("lang", "en");
  await ctx.close();
});

test("the landing page is always in English, with no language switch", async ({ browser }) => {
  const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: "lang", value: "he", url: test.info().project.use.baseURL ?? "http://localhost:3000" }]);
  const p = await ctx.newPage();
  await p.goto("/join");
  await expect(p.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(p.locator("html")).toHaveAttribute("lang", "en");
  await expect(p.getByRole("heading", { level: 1 })).not.toContainText(/[\u0590-\u05FF]/);
  await expect(p.getByRole("button", { name: /^(שפה|Language):/ })).toHaveCount(0);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${SHOTS}/landing.png` });
  await ctx.close();
});

test("landing page", async () => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in/); // signed out, the front door is the sign-in card
  await page.goto("/join");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator('a[href="#access"]').first()).toBeVisible();
  await page.waitForTimeout(1500); // let counters and reveals settle
  await shot("landing", false);
});

test("sign in with Clerk and complete onboarding", async () => {
  const { email } = JSON.parse(readFileSync(USER_FILE, "utf8"));
  await setupClerkTestingToken({ page });
  await page.goto("/sign-in");
  await clerk.signIn({ page, emailAddress: email });
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/onboarding/);
  // Hebrew screenshot of the first question, then continue in English.
  await setLang("he");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("textbox").first().fill("נורת׳ווינד");
  await shot("onboarding", false);
  await setLang("en");
  await page.reload();

  await page.getByLabel("What's your business called?").fill("Northwind Outfitters");
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByRole("button", { name: "Online store" }).click();
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByRole("button", { name: "Online", exact: true }).click();
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByRole("button", { name: "Skip" }).click(); // revenue band
  await page.getByRole("button", { name: "Google Ads" }).click();
  await page.getByRole("button", { name: "Email" }).click();
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByRole("button", { name: "Shopify" }).click();
  await page.getByLabel("Other tools").fill("Klaviyo");
  await page.getByRole("button", { name: "Continue →" }).click();
  // Areas of data: a shop starts with all four chosen.
  for (const area of ["Sales", "Marketing", "Inventory", "Finance"])
    await expect(page.getByRole("button", { name: area, exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByLabel("Tell us in your own words").fill("Ads cost more every month");
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByRole("button", { name: "USD" }).click();
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByRole("button", { name: /Explore with demo data/ }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });
});

test("dashboard shows KPIs, simulated banner and the top three opportunities", async () => {
  await expect(page.getByText("Demo data.")).toBeVisible();
  for (const label of ["Monthly revenue", "Operating profit", "Profit margin", "Opportunities", "You could recover"])
    await expect(page.getByRole("region", { name: "Key numbers" }).getByText(label, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Profit bridge" })).toBeVisible();
  await expect(page.locator("main a[data-analyzer]")).toHaveCount(3);
  // Snapshot: one card per area, each with its total and split.
  await expect(page.getByRole("heading", { name: "Snapshot" })).toBeVisible();
  await expect(page.locator("[data-category]")).toHaveCount(4);
  await expect(page.locator('[data-category="sales"]')).toContainText("Revenue by channel");
  await shot("dashboard");
  // The small "i" on a tile explains the number.
  const tip = page.getByRole("tooltip").filter({ hasText: "Operating profit as a share of revenue" });
  await expect(tip).toBeHidden();
  await page.getByRole("button", { name: /Operating profit as a share of revenue/ }).hover();
  await expect(tip).toBeVisible();
  await page.mouse.move(0, 0);
});

test("opportunities list and filters", async () => {
  await page.getByRole("link", { name: "Opportunities" }).first().click();
  await expect(page.getByRole("heading", { name: "Opportunities", exact: true })).toBeVisible();
  await expect(page.locator("main a[data-analyzer]")).toHaveCount(6);
  await shot("opportunities");
  const csvExport = await page.request.get("/api/export/opportunities");
  expect(csvExport.headers()["content-type"]).toContain("text/csv");
  expect((await csvExport.text()).trim().split("\r\n")).toHaveLength(7); // header + 6 opportunities
  // While the filtered list is on its way, the bar says so.
  await page.route("**/opportunities?*", async (route) => { await new Promise((r) => setTimeout(r, 800)); await route.continue(); });
  await page.getByLabel("Risk").selectOption("low");
  await expect(page.getByText("Loading…")).toBeVisible();
  await expect(page.locator("main a[data-analyzer]")).toHaveCount(4);
  await page.unrouteAll({ behavior: "wait" });
  await expect(page.getByText("4 of 6 shown")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator("main a[data-analyzer]")).toHaveCount(6);
});

test("detail: accept, implement, record two outcomes", async () => {
  await page.locator('main a[data-analyzer="ad_spend"]').click();
  await expect(page.getByText("Estimated monthly impact").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "What to do" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How we calculated it" })).toBeHidden();
  await page.getByText("More details").click();
  await expect(page.getByRole("heading", { name: "How we calculated it" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Assumptions" })).toBeVisible();
  await shot("opportunity-detail");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("heading", { name: "How we calculated it" })).toBeHidden();

  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("Currently: Accepted")).toBeVisible();
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - 2, 1);
  await page.getByLabel("Implementation date").fill(d.toISOString().slice(0, 10));
  await page.getByRole("button", { name: "Mark as implemented" }).click();
  await expect(page.getByText(/Currently: Implemented/)).toBeVisible();

  for (const [offset, amount] of [[0, "3100"], [1, "3500"]] as const) {
    const m = new Date(d);
    m.setUTCMonth(m.getUTCMonth() + offset);
    await page.getByLabel("Month", { exact: true }).fill(m.toISOString().slice(0, 7));
    await page.getByLabel("Actual gain that month").fill(amount);
    await page.getByRole("button", { name: "Record verified result" }).click();
    await expect(page.getByText(`$${Number(amount).toLocaleString("en-US")}`).first()).toBeVisible();
  }
  await expect(page.getByText("Accepted → Implemented")).toBeVisible();
});

test("results keep estimates and verified results apart", async () => {
  await page.getByRole("link", { name: "Results" }).first().click();
  await expect(page.getByText("Verified results", { exact: true })).toBeVisible();
  await expect(page.getByText("$6,600").first()).toBeVisible(); // 3,100 + 3,500
  await expect(page.getByText("Estimated (not verified)")).toBeVisible();
  await shot("results");
});

test("reject and reopen are audited", async () => {
  await page.goto("/opportunities");
  await page.locator('main a[data-analyzer="inventory"]').click();
  await page.getByLabel("Note (optional)").fill("Not this quarter");
  await page.getByRole("button", { name: "Reject" }).click();
  await expect(page.getByText("Currently: Rejected")).toBeVisible();
  await page.getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByText("Currently: To review")).toBeVisible();
  await expect(page.getByText("“Not this quarter”")).toBeVisible();
  await expect(page.getByText("Rejected → To review")).toBeVisible();
});

test("data sources: several files at once, recognised automatically", async () => {
  await page.getByRole("link", { name: "Data sources" }).first().click();
  await expect(page.getByRole("heading", { name: "Your sources" })).toBeVisible();
  await expect(page.getByText("Simulated").first()).toBeVisible();
  // Two files at once: one is recognised and ready, the other has no known columns and asks for help.
  const csv = "Date,Platform,Amount Spent,Link Clicks\n2026-09,Google Ads,9000.50,8100\n2026-10,Google Ads,9100,8300\n";
  const odd = "a,b,c\n2026-10,Rent,4500\n";
  const files = [
    { name: "ads-export.csv", mimeType: "text/csv", buffer: Buffer.from(csv) },
    { name: "mystery.csv", mimeType: "text/csv", buffer: Buffer.from(odd) },
  ];
  await page.locator('input[type="file"]').setInputFiles(files);
  const ads = page.locator('[data-file="ads-export.csv"]');
  const mystery = page.locator('[data-file="mystery.csv"]');
  await expect(ads).toContainText("Ready");
  await expect(ads).toContainText("Marketing · 2 rows · Months in the file: September 2026 to October 2026.");
  await expect(mystery).toContainText("We couldn't tell what's in this file. Choose its kind.");
  await shot("import-preview", false);
  // Tell it the kind and match the columns by hand; then both import with one button.
  await mystery.getByRole("button", { name: "Finance" }).click();
  await expect(mystery).toContainText("Some columns need matching.");
  await mystery.getByLabel(/^Month/).selectOption({ label: "a" });
  await mystery.getByLabel(/^Expense category/).selectOption({ label: "b" });
  await mystery.getByLabel(/^Amount/).selectOption({ label: "c" });
  await mystery.getByRole("button", { name: "Check again" }).click();
  await expect(mystery).toContainText("Ready");
  await page.getByRole("button", { name: "Import 2 files" }).click();
  await expect(ads).toContainText("Imported 2 rows.");
  await expect(mystery).toContainText("Imported 1 row.");
  await expect(page.getByText("File upload").first()).toBeVisible();
  await expect(page.getByText("ads-export.csv").first()).toBeVisible();
  // Snapshot of the data in use (still the demo data): pie by default, the same numbers as a table on request.
  const marketing = page.locator('[data-category="marketing"]');
  await expect(marketing).toContainText("In place");
  await expect(marketing).toContainText("Ad spend by channel");
  await expect(marketing.getByRole("img", { name: "Ad spend by channel" })).toBeVisible();
  await page.getByRole("button", { name: "Table", exact: true }).click();
  await expect(marketing.getByRole("columnheader", { name: "Amount" })).toBeVisible();
  await shot("data-sources-table");
  await page.getByRole("button", { name: "Chart", exact: true }).click();
  // The same file again would replace the two rows just imported, and says so before importing.
  await page.getByRole("button", { name: "Clear the list" }).click();
  await page.locator('input[type="file"]').setInputFiles(files[0]);
  await expect(ads).toContainText("Importing replaces 2 rows you already have for those months.");
  await page.getByRole("tab", { name: /From Gmail/ }).click();
  await expect(page.getByText(/Setup required|Connect Gmail|Find CSV/).first()).toBeVisible();
  // Priority: an address that is not a Priority API address is refused before anything is called.
  await page.getByRole("tab", { name: /Priority/ }).click();
  // The guide lists the steps and gives a message to send to the Priority administrator.
  await page.getByText("How to connect, step by step").click();
  await expect(page.getByText(/REST Interface Access Tokens/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy the message" })).toBeVisible();
  await page.getByLabel("Priority API address").fill("https://example.com/not-priority");
  await page.getByLabel("API user name or access token").fill("someone");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByText(/doesn't look like a Priority API address/)).toBeVisible();
  await shot("priority-connect", false);
  await page.getByRole("tab", { name: /Upload files/ }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("data-sources");
});

test("settings: switch to professional services re-runs the analysis", async () => {
  await page.getByRole("link", { name: "Settings" }).first().click();
  await expect(page.getByRole("heading", { name: "Business profile" })).toBeVisible();
  // Team: the owner is listed, and an invited email waits until that person signs in.
  await expect(page.getByRole("heading", { name: "Team" })).toBeVisible();
  await page.getByLabel("Email").fill("partner@example.com");
  await page.getByRole("button", { name: "Add person" }).click();
  await expect(page.getByText("Invited · Editor")).toBeVisible();
  const all = await page.request.get("/api/export/data");
  expect(Object.keys(await all.json())).toEqual(expect.arrayContaining(["business", "opportunities", "sales_facts", "outcomes"]));
  await shot("settings");
  await page.getByLabel("Industry profile").selectOption("professional_services");
  await page.getByRole("button", { name: "Inventory", exact: true }).click(); // a services firm does not follow stock
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved. Analysis re-run with the new settings.")).toBeVisible({ timeout: 60_000 });
  await page.goto("/dashboard");
  await expect(page.locator("[data-category]")).toHaveCount(3);
  await expect(page.locator('[data-category="inventory"]')).toHaveCount(0);
  await page.getByText("What we couldn't check").click();
  await expect(page.getByText(/Stock analysis is not used for professional services/)).toBeVisible();
  // Switch back so later runs and screenshots tell the retail story.
  await page.goto("/settings");
  await page.getByLabel("Industry profile").selectOption("retail_ecommerce");
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved. Analysis re-run with the new settings.")).toBeVisible({ timeout: 60_000 });
});

test("account menu opens the admin panel; example businesses check out and download", async () => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /Owner/ }).click();
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
  await expect(page.getByRole("menu").getByText(ADMIN_EMAIL)).toBeVisible(); // who is signed in, from Clerk
  await page.screenshot({ path: `${SHOTS}/en/account-menu.png` });
  await page.getByRole("menuitem", { name: "Admin panel" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  await shot("admin-overview");
  for (const [link, heading] of [["Businesses", "Businesses"], ["Users", "Users"], ["Activity", "Activity"]]) {
    await page.getByRole("link", { name: link, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  }
  await expect(page.getByRole("cell", { name: "Northwind Outfitters" }).first()).toBeVisible();
  await shot("admin-activity");
  await page.getByRole("link", { name: "Example businesses" }).click();
  await expect(page.getByRole("link", { name: "Check and download →" })).toHaveCount(3);
  await shot("admin-examples");
  await page.getByRole("link", { name: "Check and download →" }).first().click();
  await expect(page.getByText("Passed")).toBeVisible();
  await expect(page.getByText(/rows accepted/)).toHaveCount(8);
  await shot("admin-example");
  for (const [file, type] of [["sales.csv", "text/csv"], ["inventory.xlsx", "spreadsheetml"], ["analysis.json", "application/json"]]) {
    const res = await page.request.get(`/api/admin/examples/urban-threads/${file}`);
    expect(res.status(), file).toBe(200);
    expect(res.headers()["content-type"]).toContain(type);
    expect((await res.body()).length).toBeGreaterThan(500);
  }
  expect((await page.request.get("/api/admin/examples/brightside-accounting/inventory.csv")).status()).toBe(404);
});

test("assistant: answers from the findings, and a change it prepares needs confirming", async () => {
  test.skip(!process.env.OPENAI_API_KEY, "the assistant is only shown when OpenAI is set up");
  test.setTimeout(180_000);
  await page.goto("/opportunities?status=rejected");
  const rejected = await page.locator("main a[data-analyzer]").count();
  await page.getByRole("button", { name: "Ask the assistant" }).click();
  const panel = page.getByRole("region", { name: "Assistant" });
  await panel.getByRole("button", { name: "What should I do first?" }).click();
  const replies = panel.locator('[data-role="assistant"]');
  await expect(replies).toHaveCount(1, { timeout: 60_000 });
  await expect(replies.first()).not.toBeEmpty();
  await shot("assistant", false);

  // The assistant only suggests; the status changes after the person confirms in the dialog.
  await panel.getByRole("textbox").fill("Reject the opportunity with the smallest estimated impact that is still to review.");
  await panel.getByRole("button", { name: "Send" }).click();
  await expect(panel.getByText("Suggested change")).toBeVisible({ timeout: 60_000 });
  await panel.getByRole("button", { name: "Reject" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reject" }).click();
  await expect(panel.getByText("Done", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator("main a[data-analyzer]")).toHaveCount(rejected + 1);

  // The conversation is kept for this person, and can be cleared.
  await page.getByRole("button", { name: "Ask the assistant" }).click();
  await expect(panel.locator('[data-role="user"]')).toHaveCount(2);
  await panel.getByRole("button", { name: "Clear chat" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Clear chat" }).click();
  await expect(panel.getByText("Try one of these:")).toBeVisible();
});

test("the admin panel is hidden from signed-out visitors", async ({ browser }) => {
  const ctx = await browser.newContext();
  const res = await ctx.request.get("/admin", { maxRedirects: 0 });
  expect([302, 307, 401, 404]).toContain(res.status());
  await ctx.close();
});

test("mobile dashboard", async ({ browser }) => {
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    storageState: await page.context().storageState(),
  });
  const m = await mobile.newPage();
  await setupClerkTestingToken({ page: m });
  await m.goto("/dashboard");
  await expect(m.getByText("Monthly revenue", { exact: true })).toBeVisible();
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await m.screenshot({ path: `${SHOTS}/en/dashboard-mobile.png`, fullPage: true });
  await m.getByRole("button", { name: "Menu" }).click();
  await expect(m.getByRole("link", { name: "Results" }).last()).toBeVisible();
  await mobile.close();
});

test("every main page in Hebrew (default language)", async ({ browser }) => {
  await setLang("he");
  await page.goto("/dashboard");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("region").first()).toContainText(/[\u0590-\u05FF]/);
  await shot("dashboard");
  await page.goto("/opportunities");
  await page.locator("main a[data-analyzer]").first().waitFor();
  await shot("opportunities");
  await page.locator('main a[data-analyzer="ad_spend"]').first().click(); // detected ones sort first
  await expect(page.locator("h1")).toContainText(/[\u0590-\u05FF]/);
  await page.getByText("פרטים נוספים").click();
  await shot("opportunity-detail");
  await page.goto("/data-sources");
  await page.locator("h1").first().waitFor();
  await shot("data-sources");
  await page.goto("/results");
  await page.locator("h1").first().waitFor();
  await shot("results");
  await page.goto("/settings");
  await page.locator("h1").first().waitFor();
  await shot("settings");
  if (process.env.OPENAI_API_KEY) {
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "שאלו את העוזר" }).click();
    await page.getByRole("button", { name: "איך העסק מתפקד החודש?" }).click();
    await expect(page.locator('[data-role="assistant"]')).toHaveCount(1, { timeout: 60_000 });
    await shot("assistant", false);
  }
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "מבט כללי" })).toBeVisible();
  await shot("admin-overview");
  await page.goto("/admin/examples/green-leaf");
  await expect(page.getByText("עברה", { exact: true })).toBeVisible();
  await expect(page.locator("main td").first()).toContainText(/[\u0590-\u05FF]/);
  await shot("admin-example");

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    storageState: await page.context().storageState(),
  });
  const m = await mobile.newPage();
  await setupClerkTestingToken({ page: m });
  await m.goto("/dashboard");
  await expect(m.locator("html")).toHaveAttribute("dir", "rtl");
  expect(await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await m.screenshot({ path: `${SHOTS}/dashboard-mobile.png`, fullPage: true });
  await mobile.close();
});

test("no horizontal overflow or clipped text on any page at phone width, in both languages", async ({ browser }) => {
  const overflowing = () =>
    // Block-level text elements whose content is wider than their box (and isn't meant to scroll or truncate).
    [...document.querySelectorAll<HTMLElement>("h1,h2,h3,p,li,dt,dd,td,th,label,button,a,summary")]
      .filter((el) => {
        const cs = getComputedStyle(el);
        if (cs.display.startsWith("inline") && cs.display !== "inline-block" && cs.display !== "inline-flex") return false;
        if (cs.overflowX !== "visible" || cs.textOverflow === "ellipsis" || el.closest(".overflow-x-auto")) return false;
        return el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1;
      })
      .map((el) => `${el.tagName}: ${el.textContent?.trim().slice(0, 50)}`);

  test.setTimeout(240_000);
  await page.goto("/opportunities");
  const detailHref = await page.locator('main a[data-analyzer="ad_spend"]').first().getAttribute("href");
  const storageState = await page.context().storageState();
  for (const l of ["he", "en"] as const) {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, storageState });
    await ctx.addCookies([{ name: "lang", value: l, url: BASE }]);
    const m = await ctx.newPage();
    await setupClerkTestingToken({ page: m });
    for (const path of ["/", "/dashboard", "/opportunities", detailHref!, "/data-sources", "/results", "/settings", "/admin", "/admin/examples/green-leaf"]) {
      await m.goto(path);
      await m.locator("h1").first().waitFor();
      await m.waitForTimeout(400);
      for (const d of await m.locator("details").all()) await d.evaluate((el) => el.setAttribute("open", ""));
      await m.waitForTimeout(300); // the arrow's turn animation reads as overflow while it is mid-way
      const pageOverflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(pageOverflow, `${l} ${path}: page scrolls sideways`).toBeLessThanOrEqual(1);
      expect(await m.evaluate(overflowing), `${l} ${path}: text overflows its box`).toEqual([]);
    }
    await ctx.close();
  }
});
