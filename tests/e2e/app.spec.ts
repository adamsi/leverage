import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";
import { USER_FILE } from "./global-setup";

/**
 * One journey through the whole MVP with a real Clerk user, in order:
 * landing → sign in → onboarding → dashboard → opportunities → detail → accept/implement/outcomes →
 * results → reject/reopen → data sources (CSV upload) → settings profile switch → mobile.
 * Screenshots of each main page go to docs/screenshots (deviceScaleFactor 2).
 */
test.describe.configure({ mode: "serial" });

const SHOTS = "docs/screenshots";
let page: Page;

test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1440, height: 900 } });
  page = await ctx.newPage();
});

const shot = (name: string, fullPage = true) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage });

test("landing page", async () => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator('a[href="/sign-up"]').first()).toBeVisible();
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

  await page.getByLabel("What's your business called?").fill("Northwind Outfitters");
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByRole("button", { name: "Online store" }).click();
  await shot("onboarding", false);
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
  await page.getByLabel("Tell us in your own words").fill("Ads cost more every month");
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByRole("button", { name: "USD" }).click();
  await page.getByRole("button", { name: "Continue →" }).click();
  await page.getByRole("button", { name: /Explore with demo data/ }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });
});

test("dashboard shows KPIs, simulated banner and three opportunities", async () => {
  await expect(page.getByText("Demo data.")).toBeVisible();
  for (const label of ["Monthly revenue", "Operating profit", "Profit margin", "Opportunities", "You could recover"])
    await expect(page.getByRole("region", { name: "Key numbers" }).getByText(label, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Profit bridge" })).toBeVisible();
  await expect(page.locator('main a[href^="/opportunities/"]')).toHaveCount(3);
  await shot("dashboard");
});

test("opportunities list and filters", async () => {
  await page.getByRole("link", { name: "Opportunities" }).first().click();
  await expect(page.getByRole("heading", { name: "Profit opportunities" })).toBeVisible();
  await expect(page.locator('main a[href^="/opportunities/"]')).toHaveCount(3);
  await shot("opportunities");
  await page.getByRole("link", { name: "Low", exact: true }).click();
  await expect(page.locator('main a[href^="/opportunities/"]')).toHaveCount(1);
  await page.getByRole("link", { name: "Any", exact: true }).click();
  await expect(page.locator('main a[href^="/opportunities/"]')).toHaveCount(3);
});

test("detail: accept, implement, record two outcomes", async () => {
  await page.locator('main a[href^="/opportunities/"]', { hasText: "Ad budget" }).click();
  await expect(page.getByRole("heading", { name: "How we calculated it" })).toBeVisible();
  await expect(page.getByText("Estimated monthly impact").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Assumptions" })).toBeVisible();
  await shot("opportunity-detail");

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
  await page.locator('main a[href^="/opportunities/"]', { hasText: "Inventory" }).click();
  await page.getByLabel("Note (optional)").fill("Not this quarter");
  await page.getByRole("button", { name: "Reject" }).click();
  await expect(page.getByText("Currently: Rejected")).toBeVisible();
  await page.getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByText("Currently: To review")).toBeVisible();
  await expect(page.getByText("“Not this quarter”")).toBeVisible();
  await expect(page.getByText("Rejected → To review")).toBeVisible();
});

test("data sources: CSV upload with mapping and preview", async () => {
  await page.getByRole("link", { name: "Data sources" }).first().click();
  await expect(page.getByRole("heading", { name: "Your sources" })).toBeVisible();
  await expect(page.getByText("Simulated").first()).toBeVisible();
  await page.getByRole("button", { name: /^Marketing/ }).click();
  const csv = "Date,Platform,Amount Spent,Link Clicks\n2026-09,Google Ads,9000.50,8100\n2026-10,Google Ads,9100,8300\n";
  await page.locator('input[type="file"]').setInputFiles({ name: "ads-export.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.getByRole("button", { name: "Check the file" }).click();
  await expect(page.getByText("2 of 2 rows are ready.")).toBeVisible();
  await page.getByRole("button", { name: "Import 2 rows" }).click();
  await expect(page.getByText("Imported 2 rows.")).toBeVisible();
  await expect(page.getByText("File upload").first()).toBeVisible();
  await expect(page.getByText("ads-export.csv")).toBeVisible();
  await page.getByRole("tab", { name: /From Gmail/ }).click();
  await expect(page.getByText(/Setup required|Connect Gmail|Find CSV/).first()).toBeVisible();
  await page.getByRole("tab", { name: /Upload a file/ }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("data-sources");
});

test("settings: switch to professional services re-runs the analysis", async () => {
  await page.getByRole("link", { name: "Settings" }).first().click();
  await expect(page.getByRole("heading", { name: "Business profile" })).toBeVisible();
  await shot("settings", false);
  await page.getByLabel("Industry profile").selectOption("professional_services");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved. Analysis re-run with the new settings.")).toBeVisible({ timeout: 60_000 });
  await page.goto("/dashboard");
  await expect(page.getByText(/Stock analysis is not used for professional services/)).toBeVisible();
  // Switch back so later runs and screenshots tell the retail story.
  await page.goto("/settings");
  await page.getByLabel("Industry profile").selectOption("retail_ecommerce");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved. Analysis re-run with the new settings.")).toBeVisible({ timeout: 60_000 });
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
  await m.screenshot({ path: `${SHOTS}/dashboard-mobile.png`, fullPage: true });
  await m.getByRole("button", { name: "Menu" }).click();
  await expect(m.getByRole("link", { name: "Results" }).last()).toBeVisible();
  await mobile.close();
});
