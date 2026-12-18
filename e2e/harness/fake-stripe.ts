// A pretend Stripe API, just enough for the walk-throughs: the app's Stripe SDK is pointed here (`E2E_STRIPE_API_URL`) and the pay page's
// hand-off is what it would be for real, a Checkout Session with an address on checkout.stripe.com (which the browser never reaches: the specs
// answer that address themselves). Every request is recorded so a spec can assert what the app asked Stripe for.
import type { IncomingMessage, ServerResponse } from "node:http"

export interface StripeCall {
  method: string
  path: string
  /** the form fields the SDK sent, flattened as Stripe flattens them (`metadata[invoiceId]`) */
  form: Record<string, string>
}

export const calls: StripeCall[] = []
let counter = 0

/** The Checkout Sessions the app opened, as Stripe would answer them when asked again: open and unpaid until a spec says the pretend customer paid (`paySession`). */
const sessions = new Map<string, Record<string, unknown>>()
/** Off-session payments made, by idempotency key. */
const charged = new Map<string, Record<string, unknown>>()

/** The pretend customer paid on Stripe's page: the session reads complete and paid from now on, as `checkout.sessions.retrieve` would answer it. */
export function paySession(id: string, paymentIntent: string): boolean {
  const session = sessions.get(id)
  if (!session) return false
  sessions.set(id, { ...session, status: "complete", payment_status: "paid", payment_intent: paymentIntent, url: null })
  return true
}

/**
 * The pretend customer finished Stripe's embedded card form for a setup session (the booking form's card step): from now on the session reads complete, with a Stripe customer and the
 * saved card (Visa 4242 unless a brand and last four are given), as `checkout.sessions.retrieve(id, { expand: ["setup_intent.payment_method"] })` answers it. No id: the newest open setup session. Returns the id, or null when there is none.
 */
export function saveSetupCard(id?: string, card: { brand?: string; last4?: string } = {}): string | null {
  const open = [...sessions.values()].filter((x) => x.mode === "setup" && x.status === "open")
  const session = id ? sessions.get(id) : open[open.length - 1]
  if (!session || session.mode !== "setup") return null
  const sid = String(session.id)
  sessions.set(sid, {
    ...session, status: "complete", customer: "cus_e2e_stripe",
    setup_intent: { id: `seti_${sid}`, object: "setup_intent", status: "succeeded", payment_method: { id: `pm_${sid}`, object: "payment_method", type: "card", customer: "cus_e2e_stripe", card: { ...CARD, ...card } } },
  })
  return sid
}

async function readForm(req: IncomingMessage): Promise<Record<string, string>> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString("utf8")))
}

const json = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { "content-type": "application/json", "request-id": "req_e2e" })
  res.end(JSON.stringify(body))
}

/** The card the pretend customer paid with. */
const CARD = { brand: "visa", last4: "4242", exp_month: 12, exp_year: 2030 }

/** Answers `/v1/*`; returns false for any other path. */
export async function fakeStripe(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = new URL(req.url ?? "/", "http://127.0.0.1")
  if (!url.pathname.startsWith("/v1/")) return false
  const form = req.method === "POST" ? await readForm(req) : {}
  calls.push({ method: req.method ?? "GET", path: url.pathname, form })
  const path = url.pathname.slice(3)

  if (req.method === "POST" && path === "/checkout/sessions") {
    counter += 1
    const id = `cs_test_e2e_${counter}`
    const session = {
      id, object: "checkout.session", url: `https://checkout.stripe.com/c/pay/${id}`, mode: form.mode ?? "payment", status: "open", payment_status: "unpaid", customer: form.customer ?? null,
      amount_total: Number(form["line_items[0][price_data][unit_amount]"] ?? 0) || null,
      metadata: { ...Object.fromEntries(Object.entries(form).filter(([k]) => k.startsWith("metadata[")).map(([k, v]) => [k.slice(9, -1), v])) },
      // the booking form's card step is Stripe's embedded form in setup mode: it needs the session's client secret, and saves a card only once the pretend customer finishes it (`saveSetupCard`)
      ...(form.mode === "setup" ? { client_secret: `${id}_secret_e2e`, ui_mode: form.ui_mode ?? null, setup_intent: null } : {}),
    }
    sessions.set(id, session)
    return json(res, 200, session), true
  }
  // The session the app holds, read again (a quote's deposit: "is it paid, is the page still open?").
  const held = path.match(/^\/checkout\/sessions\/(cs_[\w-]+)$/)
  if (req.method === "GET" && held) {
    const session = sessions.get(held[1]!)
    if (!session) return json(res, 404, { error: { type: "invalid_request_error", message: `No such checkout.session: ${held[1]}` } }), true
    return json(res, 200, session), true
  }
  // Closing a session (a quote revised, archived, declined or approved by hand; an invoice canceled).
  const closing = path.match(/^\/checkout\/sessions\/(cs_[\w-]+)\/expire$/)
  if (req.method === "POST" && closing) {
    const session = sessions.get(closing[1]!)
    if (!session) return json(res, 404, { error: { type: "invalid_request_error", message: `No such checkout.session: ${closing[1]}` } }), true
    const expired = { ...session, status: session.status === "complete" ? "complete" : "expired", url: null }
    sessions.set(closing[1]!, expired)
    return json(res, 200, expired), true
  }
  // An off-session charge of the card on file (an invoice's one tap): succeeds, and the same idempotency key answers the same payment, as Stripe does.
  if (req.method === "POST" && path === "/payment_intents") {
    const key = String(req.headers["idempotency-key"] ?? "")
    const known = key ? charged.get(key) : undefined
    if (known) return json(res, 200, known), true
    counter += 1
    const made = {
      id: `pi_test_e2e_${counter}`, object: "payment_intent", status: "succeeded", amount: Number(form.amount ?? 0), customer: form.customer ?? null, payment_method: form.payment_method ?? null,
      metadata: Object.fromEntries(Object.entries(form).filter(([k]) => k.startsWith("metadata[")).map(([k, v]) => [k.slice(9, -1), v])),
      latest_charge: { id: `ch_e2e_${counter}`, object: "charge", receipt_url: "https://pay.stripe.com/receipts/e2e-on-file" },
    }
    if (key) charged.set(key, made)
    return json(res, 200, made), true
  }
  const intent = path.match(/^\/payment_intents\/(pi_[\w-]+)$/)
  if (req.method === "GET" && intent) {
    return json(res, 200, {
      id: intent[1], object: "payment_intent", status: "succeeded", setup_future_usage: null,
      latest_charge: { id: "ch_e2e_1", object: "charge", receipt_url: "https://pay.stripe.com/receipts/e2e" },
      payment_method: { id: "pm_e2e_1", object: "payment_method", type: "card", customer: null, card: CARD },
    }), true
  }
  if (req.method === "POST" && path.startsWith("/customers")) return json(res, 200, { id: "cus_e2e_stripe", object: "customer" }), true
  json(res, 404, { error: { type: "invalid_request_error", message: `The pretend Stripe has no ${req.method} ${path}` } })
  return true
}
