// The environment the end-to-end app (build and server) runs with, in one place. Plain JavaScript so `e2e/run.mjs` can use it without a compiler.
//
// Safety: nothing from the developer's shell or `.env*` files may reach the app. Next reads `.env.local` and the like itself, but never
// overrides a name that is already set, so this blanks every name those files define (and every provider name the code knows) unless
// it sets the name itself. A blank reads as "not set" everywhere (src/lib/env.ts). Practice mode is on, and there is no real key or address here.
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

export const APP_PORT = Number(process.env.E2E_APP_PORT ?? 4010)
export const STACK_PORT = Number(process.env.E2E_STACK_PORT ?? 4011)
// "localhost", not 127.0.0.1: Next names its own address that way in redirects, and a cookie set for one is not sent to the other.
export const APP_ORIGIN = `http://localhost:${APP_PORT}`
export const STACK_ORIGIN = `http://127.0.0.1:${STACK_PORT}`

/** The fake secrets the specs also need (to sign a Twilio or Stripe webhook the way the providers would). They are not real keys of anything. */
export const FAKE = {
  authSecret: "e2e-auth-secret-not-a-real-secret",
  twilioAuthToken: "e2e-twilio-auth-token",
  twilioAccountSid: "ACe2e00000000000000000000000000000",
  twilioFrom: "+13035550199",
  stripeSecret: "sk_test_e2e_not_a_real_key",
  stripePublishable: "pk_test_e2e_not_a_real_key",
  stripeWebhookSecret: "whsec_e2e_not_a_real_secret",
  cronSecret: "e2e-cron-secret",
  apiKeyPepper: "e2e-pepper-not-a-real-secret",
}

/** Every name the code reads from the environment that could reach a real service or a real database. */
const KNOWN_NAMES = [
  "DATABASE_URL", "SEED_ADMINS", "SEED_FIXTURE_PASSES", "AUTH_SECRET", "AUTH_URL", "API_KEY_PEPPER", "RESEND_API_KEY", "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN",
  "TWILIO_FROM", "CRON_SECRET", "GEOCODE_CONTACT", "STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "NEXT_PUBLIC_MAPBOX_TOKEN", "STRIPE_WEBHOOK_SECRET", "APP_URL", "GOOGLE_PLACES_KEY",
  "SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN", "SENTRY_AUTH_TOKEN", "SENTRY_ORG", "SENTRY_PROJECT", "CONTACT_NOBODY", "CONTACT_ALLOW", "TEXTS_PAUSED", "BLOB_READ_WRITE_TOKEN",
  "BLOB_STORE_ID", "BLOB_WEBHOOK_PUBLIC_KEY", "SEASON_PASS_CHECKOUT", "APP_BOOKING", "APP_BOOKING_FORM", "APP_BOOKING_LINKS", "APP_PUBLIC_API", "ADMIN_DATA_SOURCE", "VERCEL", "VERCEL_ENV", "VERCEL_URL", "NEXT_PUBLIC_VERCEL_ENV",
  "E2E_NEON_PROXY_URL", "E2E_STRIPE_API_URL", "APP_JEV", "AI_GATEWAY_API_KEY", "VERCEL_OIDC_TOKEN", "JEV_MONTHLY_USD",
]

function namesInEnvFiles(root) {
  const names = []
  for (const file of readdirSync(root).filter((f) => f.startsWith(".env") && f !== ".env.example")) {
    for (const line of readFileSync(join(root, file), "utf8").split("\n")) {
      const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/)
      if (match) names.push(match[1])
    }
  }
  return names
}

/** The full environment for a child process: the shell's, with everything that could matter blanked, then the e2e values. */
export function e2eEnv(root = process.cwd()) {
  const env = { ...process.env }
  for (const name of [...KNOWN_NAMES, ...(existsSync(root) ? namesInEnvFiles(root) : [])]) env[name] = ""
  return {
    ...env,
    CI: process.env.CI ?? "",
    NEXT_TELEMETRY_DISABLED: "1",
    // A fake address only: the driver is sent to the local database (E2E_NEON_PROXY_URL), and this host is never looked up.
    DATABASE_URL: "postgres://e2e:e2e@127.0.0.1/trailhead_e2e",
    E2E_NEON_PROXY_URL: STACK_ORIGIN,
    E2E_STRIPE_API_URL: STACK_ORIGIN,
    AUTH_SECRET: FAKE.authSecret,
    AUTH_URL: APP_ORIGIN,
    APP_URL: APP_ORIGIN,
    API_KEY_PEPPER: FAKE.apiKeyPepper,
    CRON_SECRET: FAKE.cronSecret,
    RESEND_API_KEY: "re_e2e_not_a_real_key",
    TWILIO_ACCOUNT_SID: FAKE.twilioAccountSid,
    TWILIO_AUTH_TOKEN: FAKE.twilioAuthToken,
    TWILIO_FROM: FAKE.twilioFrom,
    STRIPE_SECRET_KEY: FAKE.stripeSecret,
    STRIPE_WEBHOOK_SECRET: FAKE.stripeWebhookSecret,
    // Read by the booking form's page on each request (not built in): with it the form offers the Season Pass and its card step mounts Stripe's embedded form, which the browser gets
    // as the pretend Stripe.js in e2e/fixtures.ts (js.stripe.com is never reached).
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: FAKE.stripePublishable,
    // The new booking form is on here only: it is off by default everywhere else, and nothing on the website links to it.
    APP_BOOKING_FORM: "on",
    CONTACT_NOBODY: "on",
    CONTACT_ALLOW: "",
    TZ: "America/Denver",
  }
}
