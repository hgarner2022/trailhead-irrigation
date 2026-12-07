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
    return json(res, 200, { id, object: "checkout.session", url: `https://checkout.stripe.com/c/pay/${id}`, mode: form.mode ?? "payment", metadata: { ...Object.fromEntries(Object.entries(form).filter(([k]) => k.startsWith("metadata[")).map(([k, v]) => [k.slice(9, -1), v])) } }), true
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
