// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import type Stripe from "stripe"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { CONTACT_NOBODY_REASON } from "@/lib/contact-nobody"
import { NO_TAX } from "@/lib/jobs/tax"
import { jobOwed } from "@/lib/money/words"
import { depositOfQuote, depositProblem } from "@/lib/quotes/rules"
import { guardStripe } from "@/lib/stripe/client"
import { paidIntent, stubStripe } from "@/lib/stripe/test-stripe"
import { handleStripeEvent, organizationOfEvent } from "@/lib/stripe/webhook"
import { renderEmail } from "@/emails/render"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { adminKey, apiDb, ctxFor, ORG, owner, tech } from "../../test-helpers"
import { customersGet } from "../customers/handlers"
import { invoicesSend } from "../invoices/handlers"
import { paymentsRecord, paymentsRefund } from "../payments/handlers"
import { settingsUpdate } from "../settings/handlers"
import { visitsCreate } from "../visits/office"
import { visitsMarkClosed } from "../visits/money"
import { startQuoteDeposit } from "./deposit"
import { quotesApprove, quotesCreate, quotesDecline, quotesFinishDeposit, quotesGet, quotesList, quotesMarkApproved, quotesRevise, quotesSend, quotesSetDeposit, quotesStartDeposit, quotesUpdateLines, quotesView } from "./handlers"

// Deposits on quotes (docs/plans/2026-12-08-requests-and-quotes-data-model.md, build step 6): the office sets one on a Draft, sending fixes it as dollars, the customer's "Approve and pay"
// opens Stripe's card page, and the payment is what approves the quote and lands on the job as a payment row. Stripe is the repo's stub; nothing reaches the network.

const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))

let db: TestDb
const NOW = "2027-05-07T20:00:00Z"
const ORIGIN = "https://site.test"
beforeAll(async () => {
  vi.stubEnv("APP_URL", ORIGIN)
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com", phone: null, stripeCustomerId: "cus_dana" }).where(eq(s.customer.id, "c100"))
  await db.insert(s.webhookEndpoint).values({ id: "wh-deposit", organizationId: ORG, url: "https://hooks.test/pay", secret: "shh", events: ["payment.succeeded"] })
  await db.insert(s.person).values({ id: "person_deposit_tech", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", createdAt: new Date("2026-01-01T00:00:00Z") })
})
afterAll(() => db.close())
beforeEach(() => {
  resetPublicRate()
  getStripe.mockReset()
})

const staff = (now = NOW) => ctxFor(db, owner, now)
const visitor = (extra: Partial<PublicPrincipal> = {}, now = NOW) => makeCtx(db, { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"], ...extra }, { now: new Date(now), clientIp: "203.0.113.9" })
const asLink = (quoteId: string, now = NOW) => visitor({ quoteId }, now)
const rowOf = async (id: string) => (await db.select().from(s.quote).where(eq(s.quote.id, id)))[0]!
const paymentsOfIntent = (intent: string) => db.select().from(s.charge).where(eq(s.charge.stripePaymentIntentId, intent))
const jobsOfQuote = (quoteId: string) => db.select().from(s.job).where(eq(s.job.quoteId, quoteId))
const messagesFor = async (kind: string, has: string) => (await db.select().from(s.messageLog)).filter((m) => m.kind === kind && JSON.stringify(m.data).includes(has))
const alertsOf = async (kind: string, quoteId: string) => (await db.select().from(s.adminAlert).where(eq(s.adminAlert.kind, kind))).filter((a) => a.key.startsWith(quoteId))

/** A Draft for c100: $900 + $300. */
async function draft() {
  const q = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Christmas lights" })
  return callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: 900, taxable: false }, { name: "Porch columns", quantity: 1, unitPrice: 300, taxable: false }] })
}
/** A Sent quote for $1,200 asking for a $300 deposit (typed as dollars unless a percent is given). */
async function sentWithDeposit(deposit: { amount: number } | { percent: number } = { amount: 300 }) {
  const q = await draft()
  await callApi(staff(), quotesSetDeposit, { id: q.id, deposit })
  return callApi(staff(), quotesSend, { id: q.id })
}
const sentPlain = async () => callApi(staff(), quotesSend, { id: (await draft()).id })

/** The session Stripe reports once the customer paid: what the webhook carries and what `sessions.retrieve` answers. */
const paidSession = (id: string, quoteId: string, intent: string, over: Record<string, unknown> = {}) => ({ id, status: "complete", payment_status: "paid", payment_intent: intent, customer: "cus_dana", amount_total: 30000, metadata: { purpose: "quote", quoteId }, ...over })
const completed = (eventId: string, session: Record<string, unknown>) => ({ id: eventId, type: "checkout.session.completed", data: { object: session } }) as unknown as Stripe.Event
const webhook = (stripe: Stripe, eventId: string, session: Record<string, unknown>, now = NOW) => handleStripeEvent(db, stripe, ORG, completed(eventId, session), ORIGIN, new Date(now))

describe("the deposit rule", () => {
  it("is the dollars typed, or the percent of the total rounded to the dollar; none is null", () => {
    expect(depositOfQuote(1200, { depositAmount: 300, depositPercent: null })).toBe(300)
    expect(depositOfQuote(1200, { depositAmount: null, depositPercent: 25 })).toBe(300)
    expect(depositOfQuote(1295, { depositAmount: null, depositPercent: 33.3 })).toBe(431)
    expect(depositOfQuote(1200, { depositAmount: null, depositPercent: null })).toBeNull()
    // once sent the dollars are fixed, and the percent is only what it was typed as
    expect(depositOfQuote(5000, { depositAmount: 300, depositPercent: 25 })).toBe(300)
  })
  it("says what is wrong in the Quote editor's own words: more than $0, never above the total", () => {
    expect(depositProblem(1200, { depositAmount: null, depositPercent: null })).toBe("")
    expect(depositProblem(1200, { depositAmount: 1200, depositPercent: null })).toBe("")
    expect(depositProblem(1200, { depositAmount: 1201, depositPercent: null })).toBe("A deposit cannot be more than the total, $1,200.")
    expect(depositProblem(1200, { depositAmount: 0, depositPercent: null })).toBe("A deposit is more than $0.")
    expect(depositProblem(1200, { depositAmount: null, depositPercent: 101 })).toBe("A deposit cannot be more than 100% of the total.")
    expect(depositProblem(100, { depositAmount: null, depositPercent: 0.1 })).toBe("That percent comes to less than $1.")
  })
})

describe("quotes.setDeposit", () => {
  it("sets dollars or a percent on a Draft, takes it away with null, and reads it back", async () => {
    const q = await draft()
    expect(q.deposit).toBeNull()
    expect((await callApi(staff(), quotesSetDeposit, { id: q.id, deposit: { amount: 300 } })).deposit).toEqual({ amount: 300, percent: null, paymentId: null, paid: null })
    expect((await callApi(staff(), quotesSetDeposit, { id: q.id, deposit: { percent: 25 } })).deposit).toEqual({ amount: 300, percent: 25, paymentId: null, paid: null })
    // a percent follows the lines while the quote is a Draft
    const changed = await callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: 2000, taxable: false }] })
    expect(changed.deposit).toMatchObject({ amount: 500, percent: 25 })
    expect((await callApi(staff(), quotesSetDeposit, { id: q.id, deposit: null })).deposit).toBeNull()
  })
  it("refuses a deposit above the total, $0, a fraction of a dollar, and anything but a Draft", async () => {
    const q = await draft()
    await expect(callApi(staff(), quotesSetDeposit, { id: q.id, deposit: { amount: 1201 } })).rejects.toMatchObject({ status: 422, message: "A deposit cannot be more than the total, $1,200." })
    await expect(callApi(staff(), quotesSetDeposit, { id: q.id, deposit: { amount: 0 } })).rejects.toMatchObject({ status: 400 })
    await expect(callApi(staff(), quotesSetDeposit, { id: q.id, deposit: { amount: 300.5 } })).rejects.toMatchObject({ status: 400 })
    await expect(callApi(staff(), quotesSetDeposit, { id: q.id, deposit: { percent: 101 } })).rejects.toMatchObject({ status: 400 })
    expect((await rowOf(q.id)).depositAmount).toBeNull()
    await callApi(staff(), quotesSend, { id: q.id })
    await expect(callApi(staff(), quotesSetDeposit, { id: q.id, deposit: { amount: 100 } })).rejects.toMatchObject({ status: 409 })
  })
  it("a tech sets one on a quote they made and never on a colleague's", async () => {
    const mine = await callApi(ctxFor(db, tech, NOW), quotesCreate, { customerId: "c100", serviceName: "Tech quote" }).catch(() => null)
    const theirs = await draft()
    await expect(callApi(ctxFor(db, tech, NOW), quotesSetDeposit, { id: theirs.id, deposit: { amount: 100 } })).rejects.toMatchObject({ status: 404 })
    expect((await rowOf(theirs.id)).depositAmount).toBeNull()
    // (a tech who sees no customer makes no quote here; the positive case is the tech test in handlers.test.ts and the sweep)
    if (mine) {
      await callApi(ctxFor(db, tech, NOW), quotesUpdateLines, { id: mine.id, lines: [{ name: "Work", quantity: 1, unitPrice: 400, taxable: false }] })
      expect((await callApi(ctxFor(db, tech, NOW), quotesSetDeposit, { id: mine.id, deposit: { amount: 100 } })).deposit).toMatchObject({ amount: 100 })
    }
  })
})

describe("sending a quote with a deposit", () => {
  it("fixes a percent as whole dollars with the lines, and the message and the customer's page name it", async () => {
    const q = await sentWithDeposit({ percent: 25 })
    expect(q.deposit).toEqual({ amount: 300, percent: 25, paymentId: null, paid: null })
    expect(await rowOf(q.id)).toMatchObject({ depositAmount: 300, depositPercent: 25, total: 1200 })
    const [message] = await messagesFor("quote", q.number)
    expect(message!.data).toMatchObject({ total: 1200, deposit: 300 })
    const email = renderEmail("quote", message!.data as never)!
    expect(email.text).toContain("A $300 deposit is due when you approve.")
    const view = await callApi(asLink(q.id), quotesView, { id: q.id })
    expect(view).toMatchObject({ status: "open", total: 1200, deposit: 300, depositPaid: false, depositPaymentId: null, receiptEmail: null })
    const [sentEvent] = (await db.select().from(s.event).where(eq(s.event.aboutId, q.id))).filter((e) => e.kind === "quote.sent")
    expect(sentEvent!.detail).toMatchObject({ total: 1200, deposit: 300 })
  })
  it("refuses to send a deposit that the lines no longer cover, and nothing is sent", async () => {
    const q = await draft()
    await callApi(staff(), quotesSetDeposit, { id: q.id, deposit: { amount: 300 } })
    await callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "Porch columns", quantity: 1, unitPrice: 200, taxable: false }] })
    await expect(callApi(staff(), quotesSend, { id: q.id })).rejects.toMatchObject({ status: 422, message: "A deposit cannot be more than the total, $200." })
    expect(await rowOf(q.id)).toMatchObject({ sentOn: null })
    expect(await messagesFor("quote", q.number)).toHaveLength(0)
  })
  it("the deposit is against the total as the quote computes it, sales tax included", async () => {
    await callApi(ctxFor(db, adminKey, NOW), settingsUpdate, { section: "billing", value: { dueDays: 14, collectsSalesTax: true, salesTaxPercent: 10 } })
    try {
      const made = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Taxed work" })
      await callApi(staff(), quotesUpdateLines, { id: made.id, lines: [{ name: "Parts", quantity: 1, unitPrice: 1000, taxable: true }] })
      // $1,000 of lines and $100 of tax: a deposit of the whole $1,100 is allowed, $1,101 is not, and 50 percent is $550
      await expect(callApi(staff(), quotesSetDeposit, { id: made.id, deposit: { amount: 1101 } })).rejects.toMatchObject({ message: "A deposit cannot be more than the total, $1,100." })
      await callApi(staff(), quotesSetDeposit, { id: made.id, deposit: { percent: 50 } })
      const sent = await callApi(staff(), quotesSend, { id: made.id })
      expect(sent).toMatchObject({ amount: 1000, tax: 100, total: 1100, deposit: { amount: 550, percent: 50 } })
    } finally {
      await callApi(ctxFor(db, adminKey, NOW), settingsUpdate, { section: "billing", value: { dueDays: 14, collectsSalesTax: false, salesTaxPercent: 0 } })
    }
  })
})

describe("a quote with no deposit is as it was", () => {
  it("approves in one tap, asks Stripe for nothing, and has no deposit anywhere", async () => {
    const { stripe, calls } = stubStripe()
    getStripe.mockReturnValue(stripe)
    const q = await sentPlain()
    expect(q.deposit).toBeNull()
    expect(await callApi(asLink(q.id), quotesView, { id: q.id })).toMatchObject({ deposit: null, depositPaid: false })
    await expect(callApi(asLink(q.id), quotesStartDeposit, { id: q.id })).rejects.toMatchObject({ status: 409 })
    expect(await callApi(asLink(q.id), quotesFinishDeposit, { id: q.id })).toMatchObject({ status: "open" })
    const view = await callApi(asLink(q.id), quotesApprove, { id: q.id })
    expect(view).toMatchObject({ status: "approved", deposit: null, depositPaid: false, receiptEmail: null })
    expect(await jobsOfQuote(q.id)).toHaveLength(1)
    expect(calls.sessionCreate).not.toHaveBeenCalled()
    expect(calls.sessionRetrieve).not.toHaveBeenCalled()
    const [confirm] = await messagesFor("quote-approved", q.number)
    expect(confirm!.data).not.toHaveProperty("deposit")
    expect(renderEmail("quote-approved", confirm!.data as never)!.text).not.toMatch(/deposit/i)
    await expect(callApi(staff(), quotesMarkApproved, { id: (await sentPlain()).id, deposit: { how: "check" } })).rejects.toMatchObject({ status: 400 })
  })
})

describe("Approve and pay", () => {
  it("a plain Approve is refused while a deposit is due: the quote stays Sent and no job is made", async () => {
    const q = await sentWithDeposit()
    await expect(callApi(asLink(q.id), quotesApprove, { id: q.id })).rejects.toMatchObject({ status: 409 })
    expect(await rowOf(q.id)).toMatchObject({ outcome: null })
    expect(await jobsOfQuote(q.id)).toHaveLength(0)
  })

  it("opens one Stripe card page for exactly the deposit, a card only, with Stripe's unticked save box, the quote's id on it, and the way back to the quote", async () => {
    const { stripe, calls } = stubStripe()
    getStripe.mockReturnValue(stripe)
    const q = await sentWithDeposit()
    const out = await callApi(asLink(q.id), quotesStartDeposit, { id: q.id })
    expect(out).toMatchObject({ url: "https://checkout.stripe.test/c/pay", view: { status: "open", deposit: 300 } })
    expect(calls.sessionCreate).toHaveBeenCalledTimes(1)
    const [params, options] = calls.sessionCreate.mock.calls[0] as unknown as [Record<string, unknown>, { idempotencyKey: string }]
    expect(params).toMatchObject({
      mode: "payment", allowed_payment_method_types: ["card"], saved_payment_method_options: { payment_method_save: "enabled" },
      metadata: { purpose: "quote", quoteId: q.id }, payment_intent_data: { metadata: { purpose: "quote", quoteId: q.id } },
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: 30000, product_data: { name: `Deposit for quote ${q.number}` } } }],
    })
    expect(params).not.toHaveProperty("payment_intent_data.setup_future_usage")
    expect(params.cancel_url).toMatch(new RegExp(`^${ORIGIN}/quote/${q.number}\\?token=[\\w-]+$`))
    expect(params.success_url).toBe(`${params.cancel_url}&paid=1`)
    expect(options.idempotencyKey).toBe(`quote-deposit-${q.id}-${Math.floor(new Date(NOW).getTime() / 60_000)}`)
    expect(await rowOf(q.id)).toMatchObject({ stripeCheckoutSessionId: "cs_1", outcome: null, depositPaymentId: null })
    // nothing is approved and nothing is written by opening the page
    expect(await jobsOfQuote(q.id)).toHaveLength(0)
  })

  it("only the visitor of that quote's own link may start it", async () => {
    const { stripe, calls } = stubStripe()
    getStripe.mockReturnValue(stripe)
    const q = await sentWithDeposit()
    const other = await sentWithDeposit()
    await expect(callApi(asLink(other.id), quotesStartDeposit, { id: q.id })).rejects.toMatchObject({ status: 403 })
    await expect(callApi(visitor(), quotesStartDeposit, { id: q.id })).rejects.toMatchObject({ status: 403 })
    await expect(callApi(staff(), quotesStartDeposit, { id: q.id })).rejects.toMatchObject({ status: 403 })
    await expect(callApi(ctxFor(db, adminKey, NOW), quotesFinishDeposit, { id: q.id })).rejects.toMatchObject({ status: 403 })
    await expect(callApi(ctxFor(db, tech, NOW), quotesStartDeposit, { id: q.id })).rejects.toMatchObject({ status: 403 })
    expect(calls.sessionCreate).not.toHaveBeenCalled()
  })

  it("a double tap opens one page: two presses at once share one idempotency key, and a press later is handed the page that is still open", async () => {
    const q = await sentWithDeposit()
    const sessions: Record<string, unknown> = {}
    const { stripe, calls } = stubStripe({ sessions })
    getStripe.mockReturnValue(stripe)
    const [a, b] = await Promise.all([callApi(asLink(q.id), quotesStartDeposit, { id: q.id }), callApi(asLink(q.id), quotesStartDeposit, { id: q.id })])
    expect(a.url).toBeTruthy()
    expect(b.url).toBeTruthy()
    const keys = calls.sessionCreate.mock.calls.map((c) => (c as unknown as [unknown, { idempotencyKey: string }])[1].idempotencyKey)
    expect(new Set(keys).size).toBe(1)
    // later: the quote holds a session and Stripe says it is still open, so no new one is made
    const held = (await rowOf(q.id)).stripeCheckoutSessionId!
    sessions[held] = { id: held, status: "open", payment_status: "unpaid", url: "https://checkout.stripe.test/c/pay/held", metadata: { purpose: "quote", quoteId: q.id } }
    const before = calls.sessionCreate.mock.calls.length
    const again = await callApi(asLink(q.id, "2027-05-07T20:30:00Z"), quotesStartDeposit, { id: q.id })
    expect(again.url).toBe("https://checkout.stripe.test/c/pay/held")
    expect(calls.sessionCreate.mock.calls.length).toBe(before)
  })

  it("an abandoned card page changes nothing: the quote stays Sent, nothing is written, and once Stripe expired the page a new one opens", async () => {
    const q = await sentWithDeposit()
    const sessions: Record<string, unknown> = {}
    const { stripe, calls } = stubStripe({ sessions })
    getStripe.mockReturnValue(stripe)
    await callApi(asLink(q.id), quotesStartDeposit, { id: q.id })
    const held = (await rowOf(q.id)).stripeCheckoutSessionId!
    sessions[held] = { id: held, status: "open", payment_status: "unpaid", url: "https://checkout.stripe.test/c/pay/held", metadata: { purpose: "quote", quoteId: q.id } }
    // the customer closed the page and came back, even to the address Stripe would have returned a payer to
    expect(await callApi(asLink(q.id), quotesFinishDeposit, { id: q.id })).toMatchObject({ status: "open", depositPaid: false })
    expect(await rowOf(q.id)).toMatchObject({ outcome: null, depositPaymentId: null, jobId: null })
    expect(await jobsOfQuote(q.id)).toHaveLength(0)
    expect(await db.select().from(s.charge).where(eq(s.charge.customerId, "c100"))).not.toEqual(expect.arrayContaining([expect.objectContaining({ amount: 300, method: "card_now", createdAt: new Date(NOW) })]))
    expect(await messagesFor("quote-approved", q.number)).toHaveLength(0)
    // a day later Stripe has expired it
    sessions[held] = { id: held, status: "expired", payment_status: "unpaid", url: null, metadata: { purpose: "quote", quoteId: q.id } }
    const next = await callApi(asLink(q.id, "2027-05-08T20:00:00Z"), quotesStartDeposit, { id: q.id })
    expect(next.url).toBeTruthy()
    expect(calls.sessionCreate).toHaveBeenCalledTimes(2)
    expect((await rowOf(q.id)).stripeCheckoutSessionId).not.toBe(held)
  })

  it("Stripe not answering for the session the quote holds never opens a second page", async () => {
    const q = await sentWithDeposit()
    const { stripe, calls } = stubStripe({ sessions: {} })
    getStripe.mockReturnValue(stripe)
    await callApi(asLink(q.id), quotesStartDeposit, { id: q.id })
    // the stub knows no such session: `retrieve` throws
    await expect(callApi(asLink(q.id, "2027-05-07T20:30:00Z"), quotesStartDeposit, { id: q.id })).rejects.toMatchObject({ status: 422, message: expect.stringContaining("We couldn't open the card form.") })
    expect(calls.sessionCreate).toHaveBeenCalledTimes(1)
    // and reading the page then leaves the quote as it was
    expect(await callApi(asLink(q.id), quotesFinishDeposit, { id: q.id })).toMatchObject({ status: "open" })
  })

  it("practice mode with a live key blocks the card page before Stripe is touched", async () => {
    const q = await sentWithDeposit()
    const { stripe, calls } = stubStripe()
    const before = { nobody: process.env.CONTACT_NOBODY, key: process.env.STRIPE_SECRET_KEY }
    vi.stubEnv("CONTACT_NOBODY", "on")
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_not_a_real_key")
    try {
      // the guard throws inside the client (`contact nobody`), and the customer is answered the pay page's own sentence
      expect(() => guardStripe(stripe).checkout.sessions.create({} as never)).toThrow(CONTACT_NOBODY_REASON)
      await expect(startQuoteDeposit(asLink(q.id), guardStripe(stripe), q.id)).rejects.toMatchObject({ status: 422, message: expect.stringContaining("We couldn't open the card form.") })
      expect(calls.sessionCreate).not.toHaveBeenCalled()
      expect(await rowOf(q.id)).toMatchObject({ stripeCheckoutSessionId: null, outcome: null })
      // a test key is practice money and goes through
      vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_stub")
      await expect(startQuoteDeposit(asLink(q.id), guardStripe(stripe), q.id)).resolves.toMatchObject({ url: expect.any(String) })
    } finally {
      vi.stubEnv("CONTACT_NOBODY", before.nobody ?? "")
      vi.stubEnv("STRIPE_SECRET_KEY", before.key ?? "")
    }
  })
})

describe("the deposit's payment went through", () => {
  it("the webhook approves the quote through the one approve path, writes the deposit on the job, confirms with the deposit sentence, queues the receipt and tells the office", async () => {
    const q = await sentWithDeposit()
    const { stripe, calls } = stubStripe({ intents: { pi_dep_a: paidIntent("pi_dep_a", { pm: "pm_dep_a" }) } })
    getStripe.mockReturnValue(stripe)
    const session = paidSession("cs_dep_a", q.id, "pi_dep_a")
    expect(await organizationOfEvent(db, completed("evt_dep_a", session))).toBe(ORG)
    await webhook(stripe, "evt_dep_a", session)

    const after = await callApi(staff(), quotesGet, { id: q.id })
    expect(after).toMatchObject({ state: "approved", decidedBy: "customer", jobId: expect.any(String), deposit: { amount: 300, paymentId: expect.any(String), paid: { how: "card", paidOn: "2027-05-07", refunded: false } } })
    const jobs = await jobsOfQuote(q.id)
    expect(jobs).toHaveLength(1)
    const [payment, ...more] = await paymentsOfIntent("pi_dep_a")
    expect(more).toEqual([])
    expect(payment).toMatchObject({ jobId: jobs[0]!.id, visitId: null, customerId: "c100", amount: 300, method: "card_now", status: "succeeded", paidOn: "2027-05-07", receiptUrl: "https://pay.stripe.test/receipt/bill" })
    expect(after.deposit!.paymentId).toBe(payment!.id)
    expect(await rowOf(q.id)).toMatchObject({ depositPaymentId: payment!.id, stripePaymentIntentId: "pi_dep_a" })
    // the job's lines are the quote's, once
    expect((await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, jobs[0]!.id))).map((l) => l.unitPrice).sort()).toEqual([300, 900])
    // the confirmation says the deposit was received
    const confirms = await messagesFor("quote-approved", q.number)
    expect(confirms).toHaveLength(1)
    expect(confirms[0]!.data).toMatchObject({ deposit: 300, depositPaid: true })
    expect(renderEmail("quote-approved", confirms[0]!.data as never)!.text).toContain("We received your $300 deposit.")
    // the receipt is for the deposit, never for the whole quote
    const receipt = (await db.select().from(s.messageLog).where(and(eq(s.messageLog.kind, "receipt"), eq(s.messageLog.key, `payment-${payment!.id}`))))[0]!
    expect(receipt.data).toMatchObject({ amount: 300, serviceName: `deposit for quote ${q.number}`, lines: [{ name: `Deposit for quote ${q.number}`, amount: 300 }], total: 300, card: "Visa ending 4242" })
    const receiptText = renderEmail("receipt", receipt.data as never)!.text
    expect(receiptText).toContain(`Your deposit for quote ${q.number} at`)
    expect(receiptText).not.toContain("$1,200")
    // the office: the Home row and the event the outbound webhooks carry, once
    expect(await alertsOf("quote-decided", q.id)).toHaveLength(1)
    expect((await db.select().from(s.outboundEvent)).filter((e) => e.event === "payment.succeeded" && (e.payload as { quoteId?: string }).quoteId === q.id)).toHaveLength(1)
    expect(await alertsOf("quote-deposit", q.id)).toHaveLength(0)
    // the box was not ticked: no card is kept
    expect(calls.customersUpdate).not.toHaveBeenCalled()
    // and the customer's page
    expect(await callApi(asLink(q.id), quotesView, { id: q.id })).toMatchObject({ status: "approved", deposit: 300, depositPaid: true, depositPaymentId: payment!.id, receiptEmail: "d***@example.com" })
  })

  it("a redelivered webhook, and a second event for the same session, change nothing: one job, one payment, one receipt, one confirmation", async () => {
    const q = await sentWithDeposit()
    const { stripe } = stubStripe({ intents: { pi_dep_b: paidIntent("pi_dep_b") } })
    getStripe.mockReturnValue(stripe)
    const session = paidSession("cs_dep_b", q.id, "pi_dep_b")
    await webhook(stripe, "evt_dep_b", session)
    await webhook(stripe, "evt_dep_b", session)
    await webhook(stripe, "evt_dep_b2", session, "2027-05-07T20:05:00Z")
    expect(await jobsOfQuote(q.id)).toHaveLength(1)
    const payments = await paymentsOfIntent("pi_dep_b")
    expect(payments).toHaveLength(1)
    expect(await db.select().from(s.messageLog).where(and(eq(s.messageLog.kind, "receipt"), eq(s.messageLog.key, `payment-${payments[0]!.id}`)))).toHaveLength(1)
    expect(await messagesFor("quote-approved", q.number)).toHaveLength(1)
    expect((await db.select().from(s.outboundEvent)).filter((e) => e.event === "payment.succeeded" && (e.payload as { quoteId?: string }).quoteId === q.id)).toHaveLength(1)
    expect(await alertsOf("quote-deposit", q.id)).toHaveLength(0)
    expect((await db.select().from(s.lineItem).where(eq(s.lineItem.jobId, (await jobsOfQuote(q.id))[0]!.id)))).toHaveLength(2)
  })

  it("keeps the card only when the customer ticked Stripe's box", async () => {
    const q = await sentWithDeposit()
    const { stripe, calls } = stubStripe({ intents: { pi_dep_keep: paidIntent("pi_dep_keep", { pm: "pm_dep_keep", keep: true, customer: "cus_dana" }) } })
    getStripe.mockReturnValue(stripe)
    await webhook(stripe, "evt_dep_keep", paidSession("cs_dep_keep", q.id, "pi_dep_keep"))
    expect((await db.select().from(s.customer).where(eq(s.customer.id, "c100")))[0]).toMatchObject({ stripePaymentMethodId: "pm_dep_keep", cardLast4: "4242" })
    expect(calls.customersUpdate).toHaveBeenCalledWith("cus_dana", { invoice_settings: { default_payment_method: "pm_dep_keep" } })
  })

  it("the customer back from Stripe before the webhook sees Approved: the return reads the session and does the webhook's work once, and the webhook then finds it done", async () => {
    const q = await sentWithDeposit()
    const sessions: Record<string, unknown> = {}
    const { stripe } = stubStripe({ sessions, intents: { pi_dep_c: paidIntent("pi_dep_c") } })
    getStripe.mockReturnValue(stripe)
    await callApi(asLink(q.id), quotesStartDeposit, { id: q.id })
    const held = (await rowOf(q.id)).stripeCheckoutSessionId!
    sessions[held] = paidSession(held, q.id, "pi_dep_c")
    const view = await callApi(asLink(q.id), quotesFinishDeposit, { id: q.id })
    expect(view).toMatchObject({ status: "approved", depositPaid: true, depositPaymentId: expect.any(String) })
    expect(await jobsOfQuote(q.id)).toHaveLength(1)
    expect(await paymentsOfIntent("pi_dep_c")).toHaveLength(1)
    // the webhook lands afterwards
    await webhook(stripe, "evt_dep_c", sessions[held] as Record<string, unknown>, "2027-05-07T20:02:00Z")
    expect(await jobsOfQuote(q.id)).toHaveLength(1)
    expect(await paymentsOfIntent("pi_dep_c")).toHaveLength(1)
    expect(await messagesFor("quote-approved", q.number)).toHaveLength(1)
    // and reading the page again asks Stripe nothing more and says the same
    expect(await callApi(asLink(q.id), quotesFinishDeposit, { id: q.id })).toMatchObject({ status: "approved", depositPaid: true })
  })

  it("the webhook first, the customer back afterwards: the page reads Approved and nothing is done twice", async () => {
    const q = await sentWithDeposit()
    const sessions: Record<string, unknown> = {}
    const { stripe, calls } = stubStripe({ sessions, intents: { pi_dep_d: paidIntent("pi_dep_d") } })
    getStripe.mockReturnValue(stripe)
    await callApi(asLink(q.id), quotesStartDeposit, { id: q.id })
    const held = (await rowOf(q.id)).stripeCheckoutSessionId!
    sessions[held] = paidSession(held, q.id, "pi_dep_d")
    await webhook(stripe, "evt_dep_d", sessions[held] as Record<string, unknown>)
    const reads = calls.sessionRetrieve.mock.calls.length
    expect(await callApi(asLink(q.id), quotesFinishDeposit, { id: q.id })).toMatchObject({ status: "approved", depositPaid: true })
    expect(calls.sessionRetrieve.mock.calls.length).toBe(reads)
    expect(await paymentsOfIntent("pi_dep_d")).toHaveLength(1)
  })

  it("pressing Approve and pay again after paying (before the webhook) takes no second payment: the deposit is applied and the approved quote is the answer", async () => {
    const q = await sentWithDeposit()
    const sessions: Record<string, unknown> = {}
    const { stripe, calls } = stubStripe({ sessions, intents: { pi_dep_e: paidIntent("pi_dep_e") } })
    getStripe.mockReturnValue(stripe)
    await callApi(asLink(q.id), quotesStartDeposit, { id: q.id })
    const held = (await rowOf(q.id)).stripeCheckoutSessionId!
    sessions[held] = paidSession(held, q.id, "pi_dep_e")
    const again = await callApi(asLink(q.id, "2027-05-07T20:10:00Z"), quotesStartDeposit, { id: q.id })
    expect(again).toMatchObject({ url: null, view: { status: "approved", depositPaid: true } })
    expect(calls.sessionCreate).toHaveBeenCalledTimes(1)
    expect(await paymentsOfIntent("pi_dep_e")).toHaveLength(1)
    // and once approved the button's call answers the quote, never a page
    expect(await callApi(asLink(q.id), quotesStartDeposit, { id: q.id })).toMatchObject({ url: null, view: { status: "approved" } })
  })

  it("a session that is not paid, or is another kind's, is ignored", async () => {
    const q = await sentWithDeposit()
    const { stripe } = stubStripe()
    getStripe.mockReturnValue(stripe)
    await webhook(stripe, "evt_dep_unpaid", paidSession("cs_dep_u", q.id, "pi_dep_u", { payment_status: "unpaid" }))
    await webhook(stripe, "evt_dep_none", { id: "cs_x", payment_status: "paid", payment_intent: "pi_x", metadata: { purpose: "quote" } })
    expect(await rowOf(q.id)).toMatchObject({ outcome: null, depositPaymentId: null })
    expect(await paymentsOfIntent("pi_dep_u")).toHaveLength(0)
  })
})

describe("after the deposit", () => {
  it("the job counts it as paid: the remainder is unpaid, an invoice sent later asks for the remainder, and the job reads Paid only when the rest is in", async () => {
    const q = await sentWithDeposit()
    const { stripe } = stubStripe({ intents: { pi_dep_f: paidIntent("pi_dep_f") } })
    getStripe.mockReturnValue(stripe)
    await webhook(stripe, "evt_dep_f", paidSession("cs_dep_f", q.id, "pi_dep_f"))
    const jobId = (await rowOf(q.id)).jobId!
    const owed = async () => {
      const [lines, payments] = await Promise.all([db.select().from(s.lineItem).where(eq(s.lineItem.jobId, jobId)), db.select().from(s.charge).where(eq(s.charge.jobId, jobId))])
      return jobOwed(lines.filter((l) => !l.cancelledAt), payments, NO_TAX)
    }
    const money = async () => (await callApi(staff(), customersGet, { id: "c100" })).jobs.find((j) => j.id === jobId)!.money
    expect(await owed()).toBe(900)
    expect(await money()).toMatchObject({ total: 1200, paid: 300 })
    expect((await money()).words).not.toBe("Paid")
    // the office may not take more than the remainder
    await expect(callApi(staff(), paymentsRecord, { jobId, amount: 901, method: "check" })).rejects.toMatchObject({ status: 422 })
    // the work is done and invoiced: the invoice asks for what is left
    const visit = await callApi(staff(), visitsCreate, { jobId, serviceKey: "repair", scheduledOn: "2027-05-07" })
    await callApi(staff(), visitsMarkClosed, { id: visit.id })
    const invoice = await callApi(staff(), invoicesSend, { jobId })
    expect(invoice.total).toBe(await owed())
    expect((await money()).words).not.toMatch(/^Paid/)
    // the rest arrives
    await callApi(staff(), paymentsRecord, { jobId, amount: await owed(), method: "check", reference: "2211" })
    expect(await owed()).toBe(0)
    expect((await money()).words).toMatch(/^Paid/)
  })

  it("the deposit is refunded with the existing refund of that payment row: Stripe is asked for the card payment, the quote reads refunded and the job owes the whole again", async () => {
    const q = await sentWithDeposit()
    const { stripe, calls } = stubStripe({ intents: { pi_dep_g: paidIntent("pi_dep_g") } })
    getStripe.mockReturnValue(stripe)
    await webhook(stripe, "evt_dep_g", paidSession("cs_dep_g", q.id, "pi_dep_g"))
    const { depositPaymentId, jobId } = await rowOf(q.id)
    const refund = await callApi(ctxFor(db, adminKey, NOW), paymentsRefund, { paymentId: depositPaymentId! })
    expect(refund).toMatchObject({ amount: -300 })
    expect(calls.refundsCreate).toHaveBeenCalledWith(expect.objectContaining({ payment_intent: "pi_dep_g", amount: 30000 }), expect.anything())
    expect((await callApi(staff(), quotesGet, { id: q.id })).deposit).toMatchObject({ amount: 300, paid: { how: "card", refunded: true } })
    const [lines, payments] = await Promise.all([db.select().from(s.lineItem).where(eq(s.lineItem.jobId, jobId!)), db.select().from(s.charge).where(eq(s.charge.jobId, jobId!))])
    expect(jobOwed(lines, payments, NO_TAX)).toBe(1200)
    // the quote stays approved: a refund decides nothing
    expect((await rowOf(q.id)).outcome).toBe("approved")
  })
})

describe("a deposit that arrives for a quote that is no longer open", () => {
  it("revise copies the deposit to the new Draft and closes the old card page; money paid on the replaced quote makes no job, is recorded on the customer, and the office is told", async () => {
    const q = await sentWithDeposit({ percent: 25 })
    const sessions: Record<string, unknown> = {}
    const { stripe, calls } = stubStripe({ sessions, intents: { pi_dep_h: paidIntent("pi_dep_h") } })
    getStripe.mockReturnValue(stripe)
    await callApi(asLink(q.id), quotesStartDeposit, { id: q.id })
    const held = (await rowOf(q.id)).stripeCheckoutSessionId!
    const revised = await callApi(staff(), quotesRevise, { id: q.id })
    expect(revised).toMatchObject({ state: "draft", deposit: { amount: 300, percent: 25, paymentId: null, paid: null } })
    expect(await rowOf(revised.id)).toMatchObject({ depositAmount: null, depositPercent: 25, stripeCheckoutSessionId: null, depositPaymentId: null })
    expect(calls.sessionExpire).toHaveBeenCalledWith(held)
    // the new Draft's deposit follows its own lines until it is sent
    await callApi(staff(), quotesUpdateLines, { id: revised.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: 2000, taxable: false }] })
    expect((await callApi(staff(), quotesSend, { id: revised.id })).deposit).toMatchObject({ amount: 500, percent: 25 })
    // the old link no longer opens a card page
    await expect(callApi(asLink(q.id), quotesStartDeposit, { id: q.id })).rejects.toMatchObject({ status: 409 })
    // but the customer had the page open and paid at that moment
    await webhook(stripe, "evt_dep_h", paidSession(held, q.id, "pi_dep_h"))
    expect(await jobsOfQuote(q.id)).toHaveLength(0)
    expect(await rowOf(q.id)).toMatchObject({ outcome: null, jobId: null })
    const [payment] = await paymentsOfIntent("pi_dep_h")
    expect(payment).toMatchObject({ jobId: null, customerId: "c100", amount: 300, method: "card_now", status: "succeeded" })
    const [alert] = await alertsOf("quote-deposit", q.id)
    expect(alert!.message).toBe(`Deposit received on a quote that is no longer open: Andrea Dalton paid $300 on quote ${q.number}. Refund it by hand.`)
    expect((await db.select().from(s.queueItem).where(eq(s.queueItem.kind, "message"))).filter((x) => x.key.startsWith(`admin-alert:quote-deposit:${payment!.id}`)).length).toBeGreaterThan(0)
    // nothing confirms an approval that did not happen; the receipt for the money still goes
    expect(await messagesFor("quote-approved", q.number)).toHaveLength(0)
    expect(await db.select().from(s.messageLog).where(and(eq(s.messageLog.kind, "receipt"), eq(s.messageLog.key, `payment-${payment!.id}`)))).toHaveLength(1)
    // a replay raises no second row and writes no second payment
    await webhook(stripe, "evt_dep_h2", paidSession(held, q.id, "pi_dep_h"))
    expect(await paymentsOfIntent("pi_dep_h")).toHaveLength(1)
    expect(await alertsOf("quote-deposit", q.id)).toHaveLength(1)
    // nothing was refunded automatically
    expect(calls.refundsCreate).not.toHaveBeenCalled()
  })

  it("declining closes the card page", async () => {
    const q = await sentWithDeposit()
    const { stripe, calls } = stubStripe()
    getStripe.mockReturnValue(stripe)
    await callApi(asLink(q.id), quotesStartDeposit, { id: q.id })
    await callApi(asLink(q.id), quotesDecline, { id: q.id })
    expect(calls.sessionExpire).toHaveBeenCalledWith((await rowOf(q.id)).stripeCheckoutSessionId)
  })
})

describe("the office marks a deposit quote approved by hand", () => {
  it("with how the deposit was handed over: the job is made, the deposit is a payment on it, its receipt goes, the confirmation says it was received, and a repeat records nothing more", async () => {
    const { stripe, calls } = stubStripe()
    getStripe.mockReturnValue(stripe)
    const q = await sentWithDeposit()
    await callApi(asLink(q.id), quotesStartDeposit, { id: q.id })
    const out = await callApi(staff(), quotesMarkApproved, { id: q.id, tell: true, deposit: { how: "check", reference: "2210" } })
    expect(out).toMatchObject({ state: "approved", jobId: expect.any(String), deposit: { amount: 300, paymentId: expect.any(String), paid: { how: "check", reference: "2210", paidOn: "2027-05-07", refunded: false } } })
    const payments = await db.select().from(s.charge).where(eq(s.charge.jobId, out.jobId!))
    expect(payments).toMatchObject([{ amount: 300, method: "check", reference: "2210", status: "succeeded", visitId: null }])
    const receipt = (await db.select().from(s.messageLog).where(and(eq(s.messageLog.kind, "receipt"), eq(s.messageLog.key, `payment-${payments[0]!.id}`))))[0]!
    expect(receipt.data).toMatchObject({ amount: 300, serviceName: `deposit for quote ${q.number}`, paidBy: "check", total: 300 })
    const [confirm] = await messagesFor("quote-approved", q.number)
    expect(confirm!.data).toMatchObject({ deposit: 300, depositPaid: true })
    // the card page the customer had open is closed
    expect(calls.sessionExpire).toHaveBeenCalledWith((await rowOf(q.id)).stripeCheckoutSessionId)
    // a second press: the same quote, no second payment
    await callApi(staff(), quotesMarkApproved, { id: q.id, deposit: { how: "check", reference: "2210" } })
    expect(await db.select().from(s.charge).where(eq(s.charge.jobId, out.jobId!))).toHaveLength(1)
    // the customer's page says the deposit was paid
    expect(await callApi(asLink(q.id), quotesView, { id: q.id })).toMatchObject({ status: "approved", depositPaid: true })
    // a tech never reads the check number (and here sees no quote they did not make)
    expect((await callApi(ctxFor(db, tech, NOW), quotesList, {})).data.find((x) => x.id === q.id)).toBeUndefined()
  })

  it("without it: the quote is approved with no deposit paid, and the deposit is then collected like any payment on the job", async () => {
    const { stripe } = stubStripe()
    getStripe.mockReturnValue(stripe)
    const q = await sentWithDeposit()
    const out = await callApi(staff(), quotesMarkApproved, { id: q.id })
    expect(out).toMatchObject({ state: "approved", deposit: { amount: 300, paymentId: null, paid: null } })
    expect(await db.select().from(s.charge).where(eq(s.charge.jobId, out.jobId!))).toHaveLength(0)
    expect(await callApi(asLink(q.id), quotesView, { id: q.id })).toMatchObject({ status: "approved", deposit: 300, depositPaid: false, receiptEmail: null })
    expect((await messagesFor("quote-approved", q.number))).toHaveLength(0)
    await callApi(staff(), paymentsRecord, { jobId: out.jobId!, amount: 300, method: "cash" })
    expect(await db.select().from(s.charge).where(eq(s.charge.jobId, out.jobId!))).toMatchObject([{ amount: 300, method: "cash" }])
  })

  it("a card deposit that still arrives after the office recorded one by hand is written on the job and the office is told it is a second one", async () => {
    const q = await sentWithDeposit()
    const { stripe } = stubStripe({ intents: { pi_dep_i: paidIntent("pi_dep_i") } })
    getStripe.mockReturnValue(stripe)
    const out = await callApi(staff(), quotesMarkApproved, { id: q.id, deposit: { how: "cash" } })
    await webhook(stripe, "evt_dep_i", paidSession("cs_dep_i", q.id, "pi_dep_i"))
    const [second] = await paymentsOfIntent("pi_dep_i")
    expect(second).toMatchObject({ jobId: out.jobId, amount: 300, method: "card_now" })
    expect((await rowOf(q.id)).depositPaymentId).not.toBe(second!.id)
    const [alert] = await alertsOf("quote-deposit", q.id)
    expect(alert!.message).toBe(`Second deposit received on quote ${q.number}: Andrea Dalton paid $300. Refund it by hand.`)
    expect(await jobsOfQuote(q.id)).toHaveLength(1)
  })
})
