// @vitest-environment node
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { APP_ORIGIN, FAKE, STACK_ORIGIN, e2eEnv } from "./env.mjs"
import { isLoopbackUrl } from "@/lib/e2e-endpoints"

// The end-to-end app's environment is the whole safety case: practice mode on, no real key, no real address.
describe("the end-to-end environment", () => {
  const run = (root: string) => e2eEnv(root) as Record<string, string | undefined>
  const env = run(mkdtempSync(join(tmpdir(), "e2e-env-")))

  it("turns practice mode on with an empty allow list", () => {
    expect(env.CONTACT_NOBODY).toBe("on")
    expect(env.CONTACT_ALLOW).toBe("")
  })
  it("uses only fake keys, a test Stripe key and no Sentry, Places, Blob, geocoder or Vercel setting", () => {
    expect(env.STRIPE_SECRET_KEY).toMatch(/^sk_test_/)
    expect(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY).toBe(FAKE.stripePublishable)
    expect(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY).toMatch(/^pk_test_/)
    for (const name of ["SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN", "GOOGLE_PLACES_KEY", "BLOB_READ_WRITE_TOKEN", "GEOCODE_CONTACT", "VERCEL"]) expect(env[name], name).toBe("")
    expect(env.TWILIO_ACCOUNT_SID).toBe(FAKE.twilioAccountSid)
  })
  it("points the database, Stripe and the app only at this machine", () => {
    for (const value of [env.E2E_NEON_PROXY_URL, env.E2E_STRIPE_API_URL, APP_ORIGIN, STACK_ORIGIN, env.APP_URL, env.AUTH_URL]) expect(isLoopbackUrl(value!), value).toBe(true)
    expect(new URL(env.DATABASE_URL!).hostname).toBe("127.0.0.1")
  })
  it("blanks what the shell and the .env files hold, so a developer's real values never reach the app", () => {
    const root = mkdtempSync(join(tmpdir(), "e2e-env-files-"))
    writeFileSync(join(root, ".env.local"), "SOME_REAL_SECRET=abc\nexport ANOTHER_ONE = def\n# COMMENTED=1\n")
    const before = { ...process.env }
    process.env.STRIPE_SECRET_KEY = "sk_live_real"
    process.env.DATABASE_URL = "postgres://real:real@db.neon.tech/prod"
    process.env.RESEND_API_KEY = "re_real"
    try {
      const out = run(root)
      expect(out.SOME_REAL_SECRET).toBe("")
      expect(out.ANOTHER_ONE).toBe("")
      expect(out.COMMENTED).toBeUndefined()
      expect(out.STRIPE_SECRET_KEY).toBe(FAKE.stripeSecret)
      expect(out.DATABASE_URL).not.toContain("neon.tech")
      expect(out.RESEND_API_KEY).not.toBe("re_real")
    } finally {
      process.env = before
    }
  })
})
