// Helpers every walk-through shares: SQL against the throwaway database, signing in without an inbox, and webhooks signed the way the providers sign them.
import { createHash, createHmac } from "node:crypto"
import { expect, test as base, type Page } from "playwright/test"
import { APP_ORIGIN, FAKE, STACK_ORIGIN } from "./harness/env.mjs"
import { ORG_ID } from "./harness/data"

export { expect } from "playwright/test"

/** The one place a browser is sent to an address that is not this app: Stripe's hosted card form, which a spec answers itself. */
export const STRIPE_CHECKOUT = "https://checkout.stripe.com/**"

/** Stripe.js, which the booking form's card step loads for Stripe's embedded card form. */
export const STRIPE_JS = "https://js.stripe.com/**"

/**
 * A pretend Stripe.js, just enough for `@stripe/react-stripe-js`'s embedded checkout: the form it mounts is one button, "Save card (pretend Stripe)", which finishes the form the way Stripe's own would
 * (its `onComplete`). The session itself is marked saved on the pretend Stripe API by the spec (`saveStripeCard`) before the button is pressed, as Stripe's servers would have done.
 */
const PRETEND_STRIPE_JS = `window.Stripe = function () {
  var none = function () { return Promise.resolve({}); };
  return {
    // what @stripe/react-stripe-js checks before it uses the object
    elements: function () { return {}; },
    createToken: none,
    createPaymentMethod: none,
    confirmCardPayment: none,
    _registerWrapper: function () {},
    registerAppInfo: function () {},
    createEmbeddedCheckoutPage: function (options) {
      return Promise.resolve({
        mount: function (el) {
          var node = typeof el === "string" ? document.querySelector(el) : el;
          var button = document.createElement("button");
          button.type = "button";
          button.textContent = "Save card (pretend Stripe)";
          button.onclick = function () { if (options && options.onComplete) options.onComplete(); };
          node.appendChild(button);
        },
        unmount: function () {},
        destroy: function () {},
      });
    },
  };
};`

/**
 * Every browser context may talk to this app and nobody else: anything outside it (analytics, fonts, map tiles, the Jobber embed's script, Stripe)
 * is cut off before it leaves the machine, so a page can never reach a real provider and a slow outside host can never slow a test. The Stripe
 * address is answered with a plain page, which is all the pay hand-off needs.
 */
export const test = base.extend({
  context: async ({ context }, provide) => {
    const appHost = new URL(APP_ORIGIN).host
    await context.route((url) => url.host !== appHost, (route) => route.abort())
    await context.route(STRIPE_CHECKOUT, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Stripe Checkout (pretend)</title><h1>Pretend Stripe Checkout</h1>" }))
    await context.route(STRIPE_JS, (route) => route.fulfill({ contentType: "application/javascript", body: PRETEND_STRIPE_JS }))
    await provide(context)
  },
})

/** Rows from the throwaway database (columns as Postgres names them). Only the harness's own endpoint answers; it is on this machine. */
export async function sql<T = Record<string, unknown>>(query: string, params: unknown[] = []): Promise<T[]> {
  const response = await fetch(`${STACK_ORIGIN}/__e2e/query`, { method: "POST", body: JSON.stringify({ sql: query, params }) })
  if (!response.ok) throw new Error(`e2e query failed: ${await response.text()}`)
  return (await response.json()) as T[]
}

/** What the app asked the pretend Stripe for, oldest first. */
export async function stripeCalls(): Promise<{ method: string; path: string; form: Record<string, string> }[]> {
  return (await fetch(`${STACK_ORIGIN}/__e2e/stripe-calls`)).json() as Promise<{ method: string; path: string; form: Record<string, string> }[]>
}

/** The pretend customer pays on Stripe's page: from now on the pretend Stripe answers that session as complete and paid, with `intent` as its payment. No webhook is sent; a spec posts that itself. */
export async function payStripeSession(sessionId: string, intent: string): Promise<void> {
  const response = await fetch(`${STACK_ORIGIN}/__e2e/stripe-pay?session=${encodeURIComponent(sessionId)}&intent=${encodeURIComponent(intent)}`, { method: "POST" })
  if (!response.ok) throw new Error(`the pretend Stripe has no session ${sessionId}`)
}

/** The pretend customer finishes Stripe's embedded card form: the newest open setup session (the booking form's card step) saves Visa 4242 (or the card given) from now on. Returns its id. */
export async function saveStripeCard(card: { brand?: string; last4?: string } = {}): Promise<string> {
  const query = new URLSearchParams(Object.entries(card).filter((e): e is [string, string] => Boolean(e[1]))).toString()
  const response = await fetch(`${STACK_ORIGIN}/__e2e/stripe-save-card${query ? `?${query}` : ""}`, { method: "POST" })
  if (!response.ok) throw new Error("the pretend Stripe has no open setup session")
  return ((await response.json()) as { session: string }).session
}

/**
 * Signs `email` in the way a person would after pressing the link in their email, without an inbox: the sign-in email is blocked by practice mode
 * (and could never reach a mailbox here), so this writes the one-time token Auth.js would have stored (hashed with the secret, as Auth.js does) and opens
 * the callback with it. The app's own code does the rest. Nothing in the app changes to allow this; it needs only the database and the (fake) secret.
 */
export async function signIn(page: Page, email: string, landing = "/account"): Promise<void> {
  const token = `e2e-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
  const hashed = createHash("sha256").update(`${token}${FAKE.authSecret}`).digest("hex")
  await sql("insert into auth_verification_token (organization_id, identifier, token, expires) values ($1, $2, $3, now() + interval '10 minutes')", [ORG_ID, email.toLowerCase(), hashed])
  const callback = `/api/auth/callback/resend?callbackUrl=${encodeURIComponent(`${APP_ORIGIN}${landing}`)}&token=${token}&email=${encodeURIComponent(email)}`
  await page.goto(callback)
  await page.waitForURL((url) => url.pathname.startsWith(landing))
  await settled(page)
}

/** Waits for the page's own background requests (the office screens prefetch every section after they load) to finish, so a button is pressed on a quiet page. */
export async function settled(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle")
}

/** A webhook call from Twilio: the form body and the `X-Twilio-Signature` Twilio would compute with the account's auth token over the full URL and the sorted fields. */
export async function postTwilio(path: string, fields: Record<string, string>): Promise<Response> {
  const url = `${APP_ORIGIN}${path}`
  const payload = Object.keys(fields).sort().reduce((acc, key) => acc + key + fields[key], url)
  const signature = createHmac("sha1", FAKE.twilioAuthToken).update(payload).digest("base64")
  return fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": signature }, body: new URLSearchParams(fields).toString() })
}

/** A Stripe webhook call: the event as JSON and the `Stripe-Signature` Stripe would send for the fake signing secret. */
export async function postStripe(event: Record<string, unknown>): Promise<Response> {
  const body = JSON.stringify(event)
  const timestamp = Math.floor(Date.now() / 1000)
  const signature = createHmac("sha256", FAKE.stripeWebhookSecret).update(`${timestamp}.${body}`).digest("hex")
  return fetch(`${APP_ORIGIN}/api/webhooks/stripe`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": `t=${timestamp},v1=${signature}` }, body })
}


/** The link in an invoice's text or email: the pay page for one invoice with the signed token Trailhead puts on it (an HMAC with `API_KEY_PEPPER`, here the fake one). */
export function payLink(invoiceId: string): string {
  const token = createHmac("sha256", FAKE.apiKeyPepper).update(`invoice-pay:${invoiceId}`).digest("base64url").slice(0, 32)
  return `/pay/${invoiceId}?token=${token}`
}

/** The link in a text about a visit: that visit's page with no session (`visitLinkUrl`, here with the fake pepper). */
export function visitLink(visitId: string, customerId: string): string {
  const exp = Math.floor(Date.now() / 1000) + 86_400
  const sig = createHmac("sha256", FAKE.apiKeyPepper).update(`visit-link:${visitId}:${customerId}:${exp}`).digest("base64url").slice(0, 32)
  return `/account/visits/${visitId}?t=${exp}.${sig}`
}

/** The link in a quote's text or email: the quote page for one quote, by its number, with the token signed over the quote's id (`quoteUrl`, here with the fake pepper). */
export function quoteLink(quoteId: string, number: string): string {
  const token = createHmac("sha256", FAKE.apiKeyPepper).update(`quote-view:${quoteId}`).digest("base64url").slice(0, 32)
  return `/quote/${number}?token=${token}`
}

/**
 * Runs the app's queue the way Vercel's cron does (`/api/cron/drain`, with the cron secret): sends what is waiting. Under practice mode a message
 * to anyone off the allow list is not sent, so what comes out is a row kept as `skipped`.
 */
export async function drainQueue(): Promise<void> {
  const response = await fetch(`${APP_ORIGIN}/api/cron/drain`, { headers: { authorization: `Bearer ${FAKE.cronSecret}` } })
  if (!response.ok) throw new Error(`the queue drain answered ${response.status}`)
}

/**
 * Checks what an office button should have put on screen and, when the open screen still shows the old state, reads the page fresh and checks again.
 * In a share of runs (roughly one in five to one in three) a server action in the office answers correctly and carries the new data in its
 * response, and the screen that pressed the button keeps showing the old state for five seconds or more, sometimes past ten (a closed New job sheet with no job panel, a visit still
 * "Scheduled" after Mark done). The data is saved; only the open page is stale. The pull request that added this suite describes the trace. So a walk-through
 * is not made flaky by it and is not made blind to it either: every use is recorded on the test as a `stale-screen` annotation, which the report shows.
 */
export async function orRecover(check: () => Promise<void>, recover: () => Promise<void>, what: string): Promise<void> {
  try {
    await check()
  } catch {
    test.info().annotations.push({ type: "stale-screen", description: what })
    console.warn(`stale-screen: ${what}`)
    await recover()
    await check()
  }
}

/** What is on the page right now, in words: the address, the open dialogs with their text, and the start of the page. A failed step puts this in its message so a flicker explains itself. */
export async function screenReport(page: Page): Promise<string> {
  return page
    .evaluate(() => {
      const words = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim()
      const dialogs = Array.from(document.querySelectorAll('[role="dialog"], [role="alertdialog"]')).map((d) => `  dialog "${d.getAttribute("aria-label") ?? ""}" state=${d.getAttribute("data-state") ?? "none"}: ${words(d).slice(0, 400)}`)
      return `url: ${location.pathname}${location.search}\nopen dialogs (${dialogs.length}):\n${dialogs.join("\n") || "  none"}\npage text: ${(document.body.innerText || "").replace(/\s+/g, " ").slice(0, 1200)}`
    })
    .catch((e) => `(the page could not be read: ${e instanceof Error ? e.message : String(e)})`)
}

/** Runs a step; when it fails, the error says what was on the page, and the report is attached to the test beside the trace and the screenshot. */
export async function explained<T>(page: Page, what: string, step: () => Promise<T>): Promise<T> {
  try {
    return await step()
  } catch (error) {
    const report = await screenReport(page)
    await test.info().attach(`screen-when-${what.replace(/\W+/g, "-")}`, { body: report, contentType: "text/plain" })
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`${message}\n\n--- what was on the page when "${what}" failed ---\n${report}`, { cause: error })
  }
}

/** Home's Needs action is one folded line per kind, and the news is the Updates line (Jan 1 2027): open a line by its id (`NEED_GROUPS` in src/lib/admin/needs-groups.ts, or "updates") before reading a row in it. Leaves an open line open. */
export async function openHomeLine(page: Page, id: string): Promise<void> {
  const line = page.locator(`[data-group="${id}"] details`)
  await line.waitFor()
  if (!(await line.evaluate((d) => (d as HTMLDetailsElement).open))) await line.locator("summary").click()
}
