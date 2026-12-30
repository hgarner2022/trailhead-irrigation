// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import type Stripe from "stripe"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { invoicesCancel, invoicesChargeCard, invoicesPayView, invoicesPayWithSavedCard, invoicesSend } from "@/api/v1/invoices/handlers"
import { paymentsRecord } from "@/api/v1/payments/handlers"
import { visitsCreate } from "@/api/v1/visits/office"
import { adminKey, apiDb, ctxFor, ORG, readKey, writeKey } from "@/api/test-helpers"
import { ctxForInvoice } from "@/lib/admin/api-ctx"
import { signToken } from "@/lib/messaging/tokens"
import { invoiceCardKey } from "@/lib/stripe/invoice-card-on-file"
import { declined, paidIntent, stubStripe } from "@/lib/stripe/test-stripe"
import { handleStripeEvent } from "@/lib/stripe/webhook"
import { payWithSavedCard } from "./actions"
import { SAVED_CARD_DECLINED } from "./_screens/pay-model"
import PayPage from "./page"

// The pay page's one tap, "Pay $145 with Visa ending 4242", and the office's "Charge the card" on an invoice: one off-session charge of exactly the invoice's total
// through `chargeInvoiceOnFile`, one payment row, one receipt, the invoice paid, whatever the order of a double tap, a retry and the Stripe webhook.

const holder = vi.hoisted(() => ({ db: undefined as unknown }))
vi.mock("@/db", () => ({ db: () => holder.db }))
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.10" }) }))
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND")
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`)
  },
}))
// the test database for the visitor's context too (two taps at once would otherwise race vitest's mock of the lazily imported "@/db")
vi.mock("@/lib/admin/api-ctx", async (original) => {
  const real = await original<typeof import("@/lib/admin/api-ctx")>()
  return { ...real, ctxForInvoice: (id: string, deps: Parameters<typeof real.ctxForInvoice>[1] = {}) => real.ctxForInvoice(id, { ...deps, database: () => holder.db as TestDb }) }
})
const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  holder.db = db
  await db.update(s.customer).set({ email: "andrea.test@example.com", phone: null }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())

let stripe: ReturnType<typeof stubStripe>
beforeEach(async () => {
  stripe = stubStripe()
  getStripe.mockReturnValue(stripe.stripe)
  // a card Stripe can charge: the customer and the payment method Stripe holds
  await db.update(s.customer).set({ stripeCustomerId: "cus_andrea", stripePaymentMethodId: "pm_visa", cardBrand: "visa", cardLast4: "4242", cardFailedAt: null }).where(eq(s.customer.id, "c100"))
})

let day = new Date("2027-07-01T12:00:00Z")
const nextWeekday = () => {
  do day = new Date(day.getTime() + 86_400_000)
  while ([0, 6].includes(day.getUTCDay()))
  return day.toISOString().slice(0, 10)
}
async function sentBill(price = 145) {
  const at = "2027-05-07T20:00:00Z"
  const v = await callApi(ctxFor(db, writeKey, at), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: nextWeekday(), price })
  await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
  const invoice = await callApi(ctxFor(db, writeKey, at), invoicesSend, { jobId: v.jobId })
  await db.update(s.invoice).set({ dueOn: "2099-12-01" }).where(eq(s.invoice.id, invoice.id))
  return { visit: v, invoice }
}
const tap = (invoiceId: string, token = signToken("invoice-pay", invoiceId)) => payWithSavedCard(invoiceId, token)
const paymentsOf = (jobId: string) => db.select().from(s.charge).where(and(eq(s.charge.jobId, jobId), eq(s.charge.organizationId, ORG)))
const receiptsFor = (paymentId: string) => db.select().from(s.messageLog).where(and(eq(s.messageLog.kind, "receipt"), eq(s.messageLog.key, `payment-${paymentId}`)))
const invoiceRow = async (id: string) => (await db.select().from(s.invoice).where(eq(s.invoice.id, id)))[0]!
const page = async (invoiceId: string) => (await PayPage({ params: Promise.resolve({ invoiceId }), searchParams: Promise.resolve({ token: signToken("invoice-pay", invoiceId) }) })) as unknown as { props: { bill: { savedCard: string | null }; payWithSavedAction?: () => Promise<unknown> } }

describe("the pay page's card on file", () => {
  it("tells the visitor of the link the card and hands the screen the one-tap action; no card on file, no button", async () => {
    const { invoice } = await sentBill()
    const withCard = await page(invoice.id)
    expect(withCard.props.bill.savedCard).toBe("Visa ending 4242")
    expect(withCard.props.payWithSavedAction).toBeTypeOf("function")
    // a last 4 alone (an import) is not a card Stripe can charge
    await db.update(s.customer).set({ stripePaymentMethodId: null }).where(eq(s.customer.id, "c100"))
    const without = await page(invoice.id)
    expect(without.props.bill.savedCard).toBeNull()
    expect(without.props.payWithSavedAction).toBeUndefined()
  })

  it("never tells an office reader the card, nor anyone once the invoice is paid", async () => {
    const { invoice } = await sentBill()
    expect((await callApi(ctxFor(db, adminKey), invoicesPayView, { id: invoice.id })).savedCard).toBeNull()
    await expect(tap(invoice.id)).rejects.toThrow(`NEXT_REDIRECT /pay/${invoice.id}/paid`)
    expect((await page(invoice.id)).props.bill.savedCard).toBeNull()
  })

  it("charges exactly the invoice's total off-session, writes one payment, marks the invoice paid and queues one receipt", async () => {
    const { visit, invoice } = await sentBill(160)
    await db.update(s.invoice).set({ stripeCheckoutSessionId: "cs_open" }).where(eq(s.invoice.id, invoice.id))
    await expect(tap(invoice.id)).rejects.toThrow(`NEXT_REDIRECT /pay/${invoice.id}/paid`)
    expect(stripe.calls.paymentIntentsCreate).toHaveBeenCalledOnce()
    const [params, options] = stripe.calls.paymentIntentsCreate.mock.calls[0]!
    expect(params).toMatchObject({ amount: 16000, currency: "usd", customer: "cus_andrea", payment_method: "pm_visa", off_session: true, confirm: true, metadata: { purpose: "invoice-card", invoiceId: invoice.id } })
    expect(options.idempotencyKey).toBe(invoiceCardKey(invoice.id, "pm_visa"))
    const rows = await paymentsOf(visit.jobId)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ amount: 160, method: "card_on_file", status: "succeeded", visitId: null, customerId: "c100" })
    const bill = await invoiceRow(invoice.id)
    expect(bill.paidOn).not.toBeNull()
    expect(bill.paymentId).toBe(rows[0]!.id)
    const receipts = await receiptsFor(rows[0]!.id)
    expect(receipts).toHaveLength(1)
    expect(receipts[0]!.data).toMatchObject({ amount: 160, invoiceNumber: invoice.number, card: "Visa ending 4242" })
    // the card form it may have opened on Stripe is closed, so it cannot be paid twice
    expect(stripe.calls.sessionExpire).toHaveBeenCalledWith("cs_open")
    const events = await db.select().from(s.event).where(and(eq(s.event.jobId, visit.jobId), eq(s.event.kind, "payment.succeeded")))
    expect(events).toHaveLength(1)
    expect(events[0]!.who).toBe("customer")
  })

  it("a double tap is one charge, one payment and one receipt", async () => {
    const { visit, invoice } = await sentBill()
    // Stripe answers the same idempotency key with the same payment
    stripe.calls.paymentIntentsCreate.mockImplementation(async () => ({ id: `pi_tap_${invoice.id}`, status: "succeeded", latest_charge: { receipt_url: "https://pay.stripe.test/r" } }))
    const both = await Promise.allSettled([tap(invoice.id), tap(invoice.id)])
    // one of the two lands on the thank-you page; the other is told the invoice is paid or lands there too
    expect(both.some((r) => r.status === "rejected" && String(r.reason).includes("NEXT_REDIRECT"))).toBe(true)
    for (const r of both) if (r.status === "fulfilled") expect(r.value).toEqual({ message: "This invoice is already paid." })
    const keys = new Set(stripe.calls.paymentIntentsCreate.mock.calls.map((c) => c[1].idempotencyKey))
    expect(keys.size).toBe(1)
    const rows = await paymentsOf(visit.jobId)
    expect(rows).toHaveLength(1)
    expect(await receiptsFor(rows[0]!.id)).toHaveLength(1)
    // a third tap after it settled never reaches Stripe
    const calls = stripe.calls.paymentIntentsCreate.mock.calls.length
    expect(await tap(invoice.id)).toEqual({ message: "This invoice is already paid." })
    expect(stripe.calls.paymentIntentsCreate.mock.calls.length).toBe(calls)
  })

  it("the Stripe webhook arriving too writes nothing more, before or after the page", async () => {
    const { visit, invoice } = await sentBill()
    const intentId = `pi_race_${invoice.id}`
    stripe.calls.paymentIntentsCreate.mockImplementation(async () => ({ id: intentId, status: "succeeded", latest_charge: { receipt_url: "https://pay.stripe.test/r" } }))
    const event = { id: `evt_${intentId}`, type: "payment_intent.succeeded", data: { object: { id: intentId, status: "succeeded", amount: 14500, metadata: { purpose: "invoice-card", invoiceId: invoice.id } } } } as unknown as Stripe.Event
    await expect(tap(invoice.id)).rejects.toThrow("NEXT_REDIRECT")
    await handleStripeEvent(db, stripe.stripe, ORG, event, "https://site.test")
    await handleStripeEvent(db, stripe.stripe, ORG, event, "https://site.test")
    const rows = await paymentsOf(visit.jobId)
    expect(rows).toHaveLength(1)
    expect(await receiptsFor(rows[0]!.id)).toHaveLength(1)
  })

  it("the webhook alone writes a payment whose page died after Stripe said yes, once", async () => {
    const { visit, invoice } = await sentBill()
    const intentId = `pi_lost_${invoice.id}`
    stripe = stubStripe({ intents: { [intentId]: paidIntent(intentId, { pm: "pm_visa" }, "https://pay.stripe.test/receipt/lost") } })
    const event = { id: `evt_${intentId}`, type: "payment_intent.succeeded", data: { object: { id: intentId, status: "succeeded", amount: 14500, metadata: { purpose: "invoice-card", invoiceId: invoice.id } } } } as unknown as Stripe.Event
    await handleStripeEvent(db, stripe.stripe, ORG, event, "https://site.test")
    await handleStripeEvent(db, stripe.stripe, ORG, event, "https://site.test")
    const rows = await paymentsOf(visit.jobId)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ amount: 145, method: "card_on_file", stripePaymentIntentId: intentId, receiptUrl: "https://pay.stripe.test/receipt/lost" })
    expect((await invoiceRow(invoice.id)).paymentId).toBe(rows[0]!.id)
    expect(await receiptsFor(rows[0]!.id)).toHaveLength(1)
  })

  it("tries the card again after a decline: a new attempt is a new request to Stripe", async () => {
    const { invoice } = await sentBill()
    stripe.calls.paymentIntentsCreate.mockRejectedValueOnce(declined())
    await tap(invoice.id)
    await expect(tap(invoice.id)).rejects.toThrow(`NEXT_REDIRECT /pay/${invoice.id}/paid`)
    const keys = stripe.calls.paymentIntentsCreate.mock.calls.map(([, options]) => options.idempotencyKey)
    expect(keys).toHaveLength(2)
    expect(keys[1]).not.toBe(keys[0])
  })

  it("a declined card says the account's sentence, writes no payment and leaves the invoice open with the card form", async () => {
    const { visit, invoice } = await sentBill()
    stripe.calls.paymentIntentsCreate.mockRejectedValue(declined())
    expect(await tap(invoice.id)).toEqual({ message: SAVED_CARD_DECLINED })
    expect(await paymentsOf(visit.jobId)).toHaveLength(0)
    const bill = await invoiceRow(invoice.id)
    expect(bill.paidOn).toBeNull()
    // the card form is still offered: the page still binds the normal action, and the one tap stays for another try
    const again = await page(invoice.id)
    expect(again.props.bill.savedCard).toBe("Visa ending 4242")
    // the office reads it on the invoice's story
    const failed = await db.select().from(s.event).where(and(eq(s.event.aboutId, invoice.id), eq(s.event.kind, "payment.failed")))
    expect(failed).toHaveLength(1)
    // nothing marks the card failed (no update link was sent)
    expect((await db.select().from(s.customer).where(eq(s.customer.id, "c100")))[0]!.cardFailedAt).toBeNull()
  })

  it("a request that fails on the way says Try again., and pressing again sends the same charge", async () => {
    const { invoice } = await sentBill()
    stripe.calls.paymentIntentsCreate.mockRejectedValueOnce(new Error("socket hang up"))
    expect(await tap(invoice.id)).toEqual({ message: "Try again." })
    await expect(tap(invoice.id)).rejects.toThrow("NEXT_REDIRECT")
    const keys = stripe.calls.paymentIntentsCreate.mock.calls.map((c) => c[1].idempotencyKey)
    expect(new Set(keys).size).toBe(1)
  })

  it("refuses a wrong, missing or another invoice's token without reaching Stripe", async () => {
    const a = await sentBill()
    const b = await sentBill()
    for (const token of ["", "nope", signToken("invoice-pay", b.invoice.id), signToken("quote-view", a.invoice.id)]) expect(await tap(a.invoice.id, token)).toEqual({ message: "This link didn't work. Use the link in your text or email." })
    expect(stripe.calls.paymentIntentsCreate).not.toHaveBeenCalled()
  })

  it("refuses a paid, a canceled and a part-paid invoice without reaching Stripe", async () => {
    const paid = await sentBill()
    await callApi(ctxFor(db, writeKey, "2027-05-08T20:00:00Z"), paymentsRecord, { jobId: paid.visit.jobId, amount: 145, method: "cash" })
    expect(await tap(paid.invoice.id)).toEqual({ message: "This invoice is already paid." })
    const gone = await sentBill()
    await callApi(ctxFor(db, adminKey, "2027-05-08T20:00:00Z"), invoicesCancel, { id: gone.invoice.id })
    expect(await tap(gone.invoice.id)).toEqual({ message: "This invoice was canceled." })
    const part = await sentBill()
    await callApi(ctxFor(db, writeKey, "2027-05-08T20:00:00Z"), paymentsRecord, { jobId: part.visit.jobId, amount: 45, method: "check" })
    expect(await tap(part.invoice.id)).toEqual({ message: "Part of this invoice was paid another way. Please call us for the new amount." })
    expect(stripe.calls.paymentIntentsCreate).not.toHaveBeenCalled()
  })

  it("is the link's visitor's call only: the office, a key and another invoice's visitor are refused", async () => {
    const a = await sentBill()
    const b = await sentBill()
    await expect(callApi(ctxFor(db, adminKey), invoicesPayWithSavedCard, { id: a.invoice.id })).rejects.toMatchObject({ code: "forbidden" })
    const visitorOfB = (await ctxForInvoice(b.invoice.id, { database: () => db }))!
    await expect(callApi(visitorOfB, invoicesPayWithSavedCard, { id: a.invoice.id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(visitorOfB, invoicesChargeCard, { id: b.invoice.id })).rejects.toMatchObject({ code: "forbidden" })
    expect(stripe.calls.paymentIntentsCreate).not.toHaveBeenCalled()
  })
})

describe("invoices.chargeCard, the office's card on file for an invoice", () => {
  it("charges the invoice's total and settles it once, as a check would", async () => {
    const { visit, invoice } = await sentBill()
    const as = ctxFor(db, writeKey, "2027-05-08T20:00:00Z")
    const out = await callApi(as, invoicesChargeCard, { id: invoice.id })
    expect(out.outcome).toBe("paid")
    const rows = await paymentsOf(visit.jobId)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: out.paymentId, amount: 145, method: "card_on_file", status: "succeeded" })
    expect((await invoiceRow(invoice.id)).paymentId).toBe(out.paymentId)
    expect(await receiptsFor(out.paymentId!)).toHaveLength(1)
    const paid = await db.select().from(s.event).where(and(eq(s.event.aboutId, invoice.id), eq(s.event.kind, "invoice.paid")))
    expect(paid).toHaveLength(1)
    expect(paid[0]!.detail).toMatchObject({ how: "card_on_file" })
    // a second press is refused, writes nothing and charges nothing
    await expect(callApi(as, invoicesChargeCard, { id: invoice.id })).rejects.toMatchObject({ code: "conflict", message: "This invoice is already paid." })
    expect(stripe.calls.paymentIntentsCreate).toHaveBeenCalledOnce()
    expect(await paymentsOf(visit.jobId)).toHaveLength(1)
  })

  it("answers declined with nothing written, refuses a customer with no card, and needs more than a read key", async () => {
    const { visit, invoice } = await sentBill()
    const as = ctxFor(db, writeKey, "2027-05-08T20:00:00Z")
    stripe.calls.paymentIntentsCreate.mockRejectedValueOnce(declined())
    expect(await callApi(as, invoicesChargeCard, { id: invoice.id })).toEqual({ outcome: "declined", paymentId: null })
    expect(await paymentsOf(visit.jobId)).toHaveLength(0)
    await expect(callApi(ctxFor(db, readKey), invoicesChargeCard, { id: invoice.id })).rejects.toMatchObject({ code: "forbidden" })
    await db.update(s.customer).set({ stripePaymentMethodId: null }).where(eq(s.customer.id, "c100"))
    await expect(callApi(as, invoicesChargeCard, { id: invoice.id })).rejects.toMatchObject({ code: "unprocessable" })
  })
})
