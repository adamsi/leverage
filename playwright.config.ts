import { defineConfig, devices } from "@playwright/test";

// E2E runs against a production build (`next start`) with real Clerk dev keys.
// In proxied sandboxes the browser must use the HTTPS proxy to reach Clerk.
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: { baseURL: "http://localhost:3000", proxy, viewport: { width: 1440, height: 900 }, trace: "off" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: "npx next start -p 3000",
    // The e2e user (tests/e2e/global-setup.ts) may open /admin; SECRETS_KEY shows the Priority connection form.
    env: { ADMIN_EMAILS: "e2e-admin+clerk_test@example.com", SECRETS_KEY: "e2e" },
    url: "http://localhost:3000/api/health",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
