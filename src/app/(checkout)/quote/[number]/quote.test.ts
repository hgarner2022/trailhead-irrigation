// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { resetPublicRate } from "@/api/core/public-rate"
import { quotesArchive, quotesCreate, quotesRevise, quotesSend, quotesSetDeposit, quotesUpdateLines } from "@/api/v1/quotes/handlers"
import { paidIntent, stubStripe } from "@/lib/stripe/test-stripe"
import { apiDb, ctxFor, owner } from "@/api/test-helpers"
import { signToken } from "@/lib/messaging/tokens"
import { approveQuote, declineQuote, payQuoteDeposit } from "./actions"
import QuotePage from "./page"

const holder = vi.hoisted(() => ({ db: undefined as unknown }))
vi.mock("@/db", () => ({ db: () => holder.db }))
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }) }))
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND")
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`)
  },
}))
const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  holder.db = db
  await db.update(s.customer).set({ email: "dana@example.com", phone: null }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())
// every call here comes from one pretend address: the public brake is not what these tests are about
beforeEach(() => resetPublicRate())

const NOW = "2027-05-07T20:00:00Z"
const staff = () => ctxFor(db, owner, NOW)
async function sent(price = 1200) {
  const q = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Christmas lights", words: "Roofline." })
  await callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: price - 300, taxable: false }, { name: "Porch columns", quantity: 1, unitPrice: 300, taxable: false }] })
  return callApi(staff(), quotesSend, { id: q.id })
}
const page = (number: string, token: string | undefined, paid?: string) => QuotePage({ params: Promise.resolve({ number }), searchParams: Promise.resolve({ token, ...(paid ? { paid } : {}) }) })
/** A sent $1,200 quote that asks for a $300 deposit. */
async function sentWithDeposit() {
  const q = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Christmas lights", words: "Roofline." })
  await callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: 900, taxable: false }, { name: "Porch columns", quantity: 1, unitPrice: 300, taxable: false }] })
  await callApi(staff(), quotesSetDeposit, { id: q.id, deposit: { amount: 300 } })
  return callApi(staff(), quotesSend, { id: q.id })
}
const propsOf = async (q: { id: string; number: string }, paid?: string) => ((await page(q.number, signToken("quote-view", q.id), paid)) as { props: { view: Record<string, unknown>; pay?: unknown } }).props
const viewOf = async (q: { id: string; number: string }) => ((await page(q.number, signToken("quote-view", q.id))) as { props: { view: Record<string, unknown> } }).props.view
const jobsOf = async (quoteId: string) => db.select().from(s.job).where(eq(s.job.quoteId, quoteId))

describe("the quote page", () => {
  it("is a 404 without the signed token, with a wrong one, another quote's, another purpose's, and for a number that does not exist", async () => {
    const a = await sent()
    const b = await sent()
    await expect(page(a.number, undefined)).rejects.toThrow("NEXT_NOT_FOUND")
    await expect(page(a.number, "nope")).rejects.toThrow("NEXT_NOT_FOUND")
    await expect(page(a.number, signToken("quote-view", b.id))).rejects.toThrow("NEXT_NOT_FOUND")
    await expect(page(a.number, signToken("invoice-pay", a.id))).rejects.toThrow("NEXT_NOT_FOUND")
    await expect(page("Q-2027-9999", signToken("quote-view", a.id))).rejects.toThrow("NEXT_NOT_FOUND")
  })

  it("is a 404 for a draft, which was never sent", async () => {
    const q = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Christmas lights", words: "Roofline." })
    await expect(page(q.number, signToken("quote-view", q.id))).rejects.toThrow("NEXT_NOT_FOUND")
  })

  it("shows a sent quote in the customer's words and nothing of the customer or the office", async () => {
    const q = await sent()
    const view = await viewOf(q)
    expect(view).toMatchObject({ number: q.number, firstName: "Andrea", serviceName: "Christmas lights", total: 1200, tax: 0, status: "open" })
    expect(JSON.stringify(view)).not.toMatch(/dana@example|phone|customerId|jobId|createdBy|token/i)
  })

  it("approves once however many times it is pressed at once, makes one job, and shows Approved", async () => {
    const q = await sent()
    const token = signToken("quote-view", q.id)
    const results = await Promise.all([approveQuote(q.number, token), approveQuote(q.number, token), approveQuote(q.number, token)])
    for (const r of results) expect(r).toMatchObject({ ok: true, view: { status: "approved" } })
    expect(await jobsOf(q.id)).toHaveLength(1)
    expect((await viewOf(q)).status).toBe("approved")
    // pressing Decline after approval shows what is true and changes nothing
    await expect(declineQuote(q.number, token)).resolves.toMatchObject({ ok: true, view: { status: "approved" } })
    expect(await jobsOf(q.id)).toHaveLength(1)
  })

  it("declines with no job, and an Approve after it shows Declined", async () => {
    const q = await sent()
    const token = signToken("quote-view", q.id)
    await expect(declineQuote(q.number, token)).resolves.toMatchObject({ ok: true, view: { status: "declined" } })
    await expect(approveQuote(q.number, token)).resolves.toMatchObject({ ok: true, view: { status: "declined" } })
    expect(await jobsOf(q.id)).toHaveLength(0)
  })

  it("refuses a wrong token or another quote's token and decides nothing", async () => {
    const a = await sent()
    const b = await sent()
    await expect(approveQuote(a.number, "nope")).resolves.toMatchObject({ ok: false })
    await expect(approveQuote(a.number, signToken("quote-view", b.id))).resolves.toMatchObject({ ok: false })
    await expect(declineQuote(a.number, signToken("invoice-pay", a.id))).resolves.toMatchObject({ ok: false })
    for (const q of [a, b]) expect((await db.select({ outcome: s.quote.outcome }).from(s.quote).where(eq(s.quote.id, q.id)))[0]?.outcome).toBeNull()
  })

  it("a revised quote's old link says replaced and cannot be approved; an archived one says it can no longer open", async () => {
    const old = await sent()
    await callApi(staff(), quotesRevise, { id: old.id })
    expect((await viewOf(old)).status).toBe("replaced")
    await expect(approveQuote(old.number, signToken("quote-view", old.id))).resolves.toMatchObject({ ok: true, view: { status: "replaced" } })
    expect(await jobsOf(old.id)).toHaveLength(0)

    const gone = await sent()
    await callApi(staff(), quotesArchive, { id: gone.id, reason: "not-a-fit" })
    expect((await viewOf(gone)).status).toBe("archived")
    await expect(approveQuote(gone.number, signToken("quote-view", gone.id))).resolves.toMatchObject({ ok: true, view: { status: "archived" } })
    expect(await jobsOf(gone.id)).toHaveLength(0)
  })

  it("a quote with a deposit shows it, and Approve and pay sends the customer to Stripe's card page without approving anything", async () => {
    const { stripe, calls } = stubStripe()
    getStripe.mockReturnValue(stripe)
    const q = await sentWithDeposit()
    const props = await propsOf(q)
    expect(props.view).toMatchObject({ status: "open", total: 1200, deposit: 300, depositPaid: false })
    expect(props.pay).toBeTypeOf("function")
    const token = signToken("quote-view", q.id)
    await expect(payQuoteDeposit(q.number, token)).rejects.toThrow("NEXT_REDIRECT https://checkout.stripe.test/c/pay")
    expect(calls.sessionCreate).toHaveBeenCalledTimes(1)
    // a plain Approve cannot go around the deposit: the page shows the quote as it stands, still open
    await expect(approveQuote(q.number, token)).resolves.toMatchObject({ ok: true, view: { status: "open", deposit: 300 } })
    expect(await jobsOf(q.id)).toHaveLength(0)
    // a wrong token opens no card page
    await expect(payQuoteDeposit(q.number, "nope")).resolves.toMatchObject({ ok: false })
    await expect(payQuoteDeposit(q.number, signToken("invoice-pay", q.id))).resolves.toMatchObject({ ok: false })
    expect(calls.sessionCreate).toHaveBeenCalledTimes(1)
  })

  it("back from Stripe before the webhook: the page reads the session, shows Approved when it was paid and the open quote when it was not", async () => {
    const sessions: Record<string, unknown> = {}
    const { stripe } = stubStripe({ sessions, intents: { pi_page: paidIntent("pi_page") } })
    getStripe.mockReturnValue(stripe)
    const q = await sentWithDeposit()
    await expect(payQuoteDeposit(q.number, signToken("quote-view", q.id))).rejects.toThrow("NEXT_REDIRECT")
    const held = (await db.select({ id: s.quote.stripeCheckoutSessionId }).from(s.quote).where(eq(s.quote.id, q.id)))[0]!.id!
    // the customer closed Stripe's page and came back: nothing is approved, whatever the address says
    sessions[held] = { id: held, status: "open", payment_status: "unpaid", url: "https://checkout.stripe.test/c/pay", metadata: { purpose: "quote", quoteId: q.id } }
    expect((await propsOf(q, "1")).view).toMatchObject({ status: "open", depositPaid: false })
    expect(await jobsOf(q.id)).toHaveLength(0)
    // paid: the same address now reads Approved, with one job and the deposit on it
    sessions[held] = { id: held, status: "complete", payment_status: "paid", payment_intent: "pi_page", customer: "cus_1", amount_total: 30000, metadata: { purpose: "quote", quoteId: q.id } }
    expect((await propsOf(q, "1")).view).toMatchObject({ status: "approved", depositPaid: true, receiptEmail: "d***@example.com" })
    const jobs = await jobsOf(q.id)
    expect(jobs).toHaveLength(1)
    expect(await db.select().from(s.charge).where(eq(s.charge.jobId, jobs[0]!.id))).toMatchObject([{ amount: 300, method: "card_now", stripePaymentIntentId: "pi_page" }])
    // pressing the button again on a stale page takes no second payment
    await expect(payQuoteDeposit(q.number, signToken("quote-view", q.id))).resolves.toMatchObject({ ok: true, view: { status: "approved", depositPaid: true } })
    expect(await db.select().from(s.charge).where(eq(s.charge.jobId, jobs[0]!.id))).toHaveLength(1)
  })
})
