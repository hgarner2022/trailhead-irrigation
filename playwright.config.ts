import { defineConfig, devices } from "playwright/test"
import { isLoopbackUrl } from "./src/lib/e2e-endpoints"
import { APP_ORIGIN, APP_PORT, STACK_ORIGIN, e2eEnv } from "./e2e/harness/env.mjs"

// The end-to-end suite (docs/CHECKS.md, "End to end"): the real app, built, against a throwaway database and a pretend Stripe, in a real browser.
// Start it with `npm run test:e2e` (e2e/run.mjs builds first); `npx playwright test` alone reuses the last build.
const env = e2eEnv()
// Fail fast, before anything starts: the app under test must run in practice mode and may reach nothing but this machine.
if (env.CONTACT_NOBODY !== "on") throw new Error("The end-to-end app must run with CONTACT_NOBODY=on")
if (!isLoopbackUrl(env.E2E_NEON_PROXY_URL!) || !isLoopbackUrl(env.E2E_STRIPE_API_URL!)) throw new Error("The end-to-end database and Stripe must be on this machine")
if (!env.STRIPE_SECRET_KEY!.startsWith("sk_test_") || !env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!.startsWith("pk_test_")) throw new Error("The end-to-end Stripe keys must be test keys")

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  // One database, one app: tests run one after another, in file order, and each one uses its own seeded records.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]] : [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: APP_ORIGIN,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    timezoneId: "America/Denver",
    locale: "en-US",
  },
  projects: [
    // Runs first and stops everything else when it fails: proves practice mode is on in the app under test.
    { name: "guard", testMatch: "guard.spec.ts", use: { ...devices["Desktop Chrome"] } },
    { name: "desktop", testIgnore: ["guard.spec.ts", "phone.spec.ts"], dependencies: ["guard"], use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [
    { command: "npx tsx e2e/harness/stack.ts", url: `${STACK_ORIGIN}/__e2e/health`, env, reuseExistingServer: false, timeout: 120_000, stdout: "pipe", stderr: "pipe" },
    { command: `npx next start -p ${APP_PORT}`, url: APP_ORIGIN, env, reuseExistingServer: false, timeout: 120_000, stdout: "pipe", stderr: "pipe" },
  ],
})
