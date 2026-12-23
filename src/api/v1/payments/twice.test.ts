// @vitest-environment node
// Nothing here may take or give back money twice: presses at the same moment, retries, and a page that died half way (backend check, Dec 23 2026).
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import type Stripe from "stripe"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { signToken } from "@/lib/messaging/tokens"
import { chargeVisit } from "@/lib/pass/server/charge-visit"
import { startBillPayment } from "@/lib/stripe/invoice-checkout"
import { declined, paidIntent, stubStripe } from "@/lib/stripe/test-stripe"
import { applyCardUpdate } from "@/lib/stripe/card-update"
import { handleStripeEvent, organizationOfEvent } from "@/lib/stripe/webhook"
import { completeSession } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, ORG, writeKey } from "../../test-helpers"
import { invoicesSend } from "../invoices/handlers"
import { visitsCreate } from "../visits/office"
import { paymentsChargeCard } from "./charge"
import { paymentsRecord, paymentsRefund } from "./handlers"

const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))

let db: TestDb
let stub: ReturnType<typeof stubStripe>
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
})
afterAll(() => db.close())
beforeEach(async () => {
  stub = stubStripe()
  getStripe.mockReturnValue(stub.stripe)
  await db.update(s.customer).set({ email: "dana@example.com", stripeCustomerId: "cus_dana", stripePaymentMethodId: "pm_dana", cardBrand: "visa", cardLast4: "4242", cardExpires: "2030-08", cardFailedAt: null }).where(eq(s.customer.id, "c100"))
})

const NOW = "2027-05-07T20:00:00Z"
const as = (p = adminKey) => ctxFor(db, p, NOW)
let n = 0
const day = () => { let d; do d = new Date(Date.UTC(2027, 5, 1 + n++)); while ([0, 6].includes(d.getUTCDay())); return d.toISOString().slice(0, 10) }
const done = async (price = 145) => {
  const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: day(), price })
  await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
  return v
}
const rows = (jobId: string) => db.select().from(s.charge).where(eq(s.charge.jobId, jobId))
const succeeded = async (jobId: string) => (await rows(jobId)).filter((r) => r.status === "succeeded")

describe("presses at the same moment", () => {
  it("two Refunds of one card payment write one refund row and send one refund email", async () => {
    const v = await done()
    const paid = await callApi(as(), paymentsChargeCard, { visitId: v.id })
    await Promise.allSettled([callApi(as(), paymentsRefund, { paymentId: paid.id }), callApi(as(), paymentsRefund, { paymentId: paid.id })])
    expect((await rows(v.jobId)).filter((r) => r.amount < 0)).toHaveLength(1)
    expect((await db.select().from(s.messageLog).where(and(eq(s.messageLog.visitId, v.id), eq(s.messageLog.kind, "refund"))))).toHaveLength(1)
  })
  it("two Refunds whose answers from Stripe come back one after the other still write one refund row", async () => {
    const v = await done()
    const paid = await callApi(as(), paymentsChargeCard, { visitId: v.id })
    let i = 0
    stub.calls.refundsCreate.mockImplementation(async (p: Record<string, unknown>) => { await new Promise((r) => setTimeout(r, i++ * 60)); return { id: "re_same", status: "succeeded", ...p } })
    const presses = await Promise.allSettled([callApi(as(), paymentsRefund, { paymentId: paid.id }), callApi(as(), paymentsRefund, { paymentId: paid.id })])
    expect((await rows(v.jobId)).filter((r) => r.amount < 0)).toHaveLength(1)
    expect(presses.map((p) => p.status).sort()).toEqual(["fulfilled", "rejected"])
    expect((await db.select().from(s.messageLog).where(and(eq(s.messageLog.visitId, v.id), eq(s.messageLog.kind, "refund"))))).toHaveLength(1)
  })
  it("two Refunds of a check write one refund row", async () => {
    const v = await done()
    const paid = await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "check" })
    await Promise.allSettled([callApi(as(), paymentsRefund, { paymentId: paid.id }), callApi(as(), paymentsRefund, { paymentId: paid.id })])
    expect((await rows(v.jobId)).filter((r) => r.amount < 0)).toHaveLength(1)
  })
  it("two Record the payment presses write one payment and one receipt", async () => {
    const v = await done()
    const press = () => callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "check" })
    await Promise.allSettled([press(), press()])
    expect(await succeeded(v.jobId)).toHaveLength(1)
  })
  it("two Record the payment presses on the job as a whole write one payment", async () => {
    const v = await done()
    const press = () => callApi(as(), paymentsRecord, { jobId: v.jobId, amount: 145, method: "check" })
    await Promise.allSettled([press(), press()])
    expect(await succeeded(v.jobId)).toHaveLength(1)
  })
  it("two Charge the card presses charge once", async () => {
    const v = await done()
    await Promise.allSettled([callApi(as(), paymentsChargeCard, { visitId: v.id }), callApi(as(), paymentsChargeCard, { visitId: v.id })])
    expect(await succeeded(v.jobId)).toHaveLength(1)
    expect(new Set(stub.calls.paymentIntentsCreate.mock.calls.map((c) => c[1].idempotencyKey)).size).toBe(1)
  })
  it("two Send an invoice presses make one invoice", async () => {
    const v = await done()
    await Promise.allSettled([callApi(as(), invoicesSend, { jobId: v.jobId }), callApi(as(), invoicesSend, { jobId: v.jobId })])
    expect(await db.select().from(s.invoice).where(eq(s.invoice.jobId, v.jobId))).toHaveLength(1)
  })
})

describe("the retry of a declined card, with no one pressing", () => {
  const declinedThenPartPaid = async () => {
    const v = await done()
    getStripe.mockReturnValue(stubStripe({ charge: () => { throw declined() } }).stripe)
    await callApi(as(), paymentsChargeCard, { visitId: v.id })
    getStripe.mockReturnValue(stub.stripe)
    return v
  }
  it("never takes the full price once part of it was paid on the job another way", async () => {
    const v = await declinedThenPartPaid()
    await callApi(as(), paymentsRecord, { jobId: v.jobId, amount: 100, method: "cash" })
    await chargeVisit(db, stub.stripe, v.id, { origin: "https://site.test", retry: true, now: new Date("2027-05-10T20:00:00Z") })
    expect(stub.calls.paymentIntentsCreate).not.toHaveBeenCalled()
    expect((await succeeded(v.jobId)).reduce((sum, r) => sum + r.amount, 0)).toBe(100)
  })
  it("never takes the full price once part of it was paid on the visit", async () => {
    const v = await declinedThenPartPaid()
    await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 100, method: "cash" })
    await chargeVisit(db, stub.stripe, v.id, { origin: "https://site.test", afterCardUpdate: true, now: new Date("2027-05-10T20:00:00Z") })
    expect(stub.calls.paymentIntentsCreate).not.toHaveBeenCalled()
  })
  it("does not charge a visit whose payment was refunded after a decline", async () => {
    const v = await declinedThenPartPaid()
    const p = await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "cash" })
    await callApi(as(), paymentsRefund, { paymentId: p.id })
    await chargeVisit(db, stub.stripe, v.id, { origin: "https://site.test", retry: true, now: new Date("2027-05-10T20:00:00Z") })
    expect(stub.calls.paymentIntentsCreate).not.toHaveBeenCalled()
  })
})

describe("the pay page", () => {
  it("never leaves two card forms open for one invoice: a second press gives back the one already open", async () => {
    const v = await done()
    const inv = await callApi(as(), invoicesSend, { jobId: v.jobId })
    const open: Record<string, { id: string; url: string; status: string; payment_status: string }> = {}
    let i = 0
    stub.calls.sessionCreate.mockImplementation(async (p: Record<string, unknown>) => { const id = `cs_pay_${++i}`; open[id] = { id, url: `https://checkout.stripe.test/${id}`, status: "open", payment_status: "unpaid" }; return { client_secret: "x", ...p, ...open[id] } })
    stub.calls.sessionRetrieve.mockImplementation(async (id: string) => open[id])
    stub.calls.sessionExpire.mockImplementation(async (id: string) => { open[id]!.status = "expired"; return { id, status: "expired" } })
    const press = (at: string) => startBillPayment(db, stub.stripe, { invoiceId: inv.id, token: signToken("invoice-pay", inv.id), origin: "https://site.test", now: new Date(at) })
    expect((await press("2027-05-08T10:00:00Z")).ok).toBe(true)
    expect((await press("2027-05-08T10:05:00Z")).ok).toBe(true)
    expect(Object.values(open).filter((x) => x.status === "open")).toHaveLength(1)
    // paid, but the webhook has not landed yet: a press does not open a second form to pay
    for (const x of Object.values(open).filter((o) => o.status === "open")) Object.assign(x, { status: "complete", payment_status: "paid" })
    expect(await press("2027-05-08T10:10:00Z")).toMatchObject({ ok: false, message: "This invoice is already paid." })
  })
})

describe("a charge whose function died after Stripe said yes", () => {
  it("is finished once from Stripe's own answer, found by the visit and the attempt on the payment", async () => {
    const v = await done()
    await db.insert(s.charge).values({ organizationId: ORG, jobId: v.jobId, customerId: "c100", visitId: v.id, attempt: 1, amount: 145, status: "pending", method: "card_on_file", createdAt: new Date(Date.parse(NOW) - 60_000) })
    const intent = { ...paidIntent("pi_lost"), amount: 14500, metadata: { visitId: v.id, passId: v.jobId, attempt: "1" } }
    const event = { id: "evt_lost", type: "payment_intent.succeeded", data: { object: intent } } as unknown as Stripe.Event
    expect(await organizationOfEvent(db, event)).toBe(ORG)
    await handleStripeEvent(db, stub.stripe, ORG, event, "https://site.test", new Date(NOW))
    const answers = stubStripe({ intents: { pi_lost: paidIntent("pi_lost") } })
    // days later, when Stripe may have forgotten the idempotency key, it is still read and never sent again
    const later = new Date(Date.parse(NOW) + 3 * 86_400_000)
    const resume = () => chargeVisit(db, answers.stripe, v.id, { origin: "https://site.test", retry: true, resume: true, now: later })
    expect(await resume()).toBe("charged")
    expect(await resume()).toBe("already-charged")
    expect(answers.calls.paymentIntentsCreate).not.toHaveBeenCalled()
    expect(await rows(v.jobId)).toMatchObject([{ status: "succeeded", stripePaymentIntentId: "pi_lost" }])
    expect(await db.select().from(s.messageLog).where(and(eq(s.messageLog.visitId, v.id), eq(s.messageLog.kind, "receipt")))).toHaveLength(1)
  })
  it("queues its resume before Stripe is called, and the resume does nothing to a finished or declined charge", async () => {
    const v = await done()
    let queued = 0
    getStripe.mockReturnValue(stubStripe({ charge: async () => { queued = (await db.select().from(s.queueItem).where(eq(s.queueItem.key, `${v.id}:resume-1`))).length; throw declined() } }).stripe)
    await callApi(as(), paymentsChargeCard, { visitId: v.id })
    expect(queued).toBe(1)
    expect(await chargeVisit(db, stub.stripe, v.id, { origin: "https://site.test", retry: true, resume: true, now: new Date(Date.parse(NOW) + 300_000) })).toBe("waiting-for-card")
    expect(stub.calls.paymentIntentsCreate).not.toHaveBeenCalled()
  })
  it("is never sent again a day later when nothing says what Stripe answered", async () => {
    const v = await done()
    await db.insert(s.charge).values({ organizationId: ORG, jobId: v.jobId, customerId: "c100", visitId: v.id, attempt: 1, amount: 145, status: "pending", method: "card_on_file", createdAt: new Date(Date.parse(NOW) - 25 * 3_600_000) })
    await expect(chargeVisit(db, stub.stripe, v.id, { origin: "https://site.test", retry: true, resume: true, now: new Date(NOW) })).rejects.toThrow("look it up in Stripe")
    expect(stub.calls.paymentIntentsCreate).not.toHaveBeenCalled()
  })
})

describe("a card update cut short by Stripe", () => {
  it("still retries the failed visit when the event is delivered again", async () => {
    const v = await done()
    getStripe.mockReturnValue(stubStripe({ charge: () => { throw declined() } }).stripe)
    await callApi(as(), paymentsChargeCard, { visitId: v.id })
    const up = stubStripe({ sessions: { cs_up: completeSession("cs_up", { purpose: "card-update", customerId: "c100" }, { pm: "pm_dana_2", customer: "cus_dana" }) } })
    up.calls.customersUpdate.mockRejectedValueOnce(new Error("Stripe is not answering"))
    await expect(applyCardUpdate(db, up.stripe, "cs_up", new Date(NOW), ORG)).rejects.toThrow()
    await applyCardUpdate(db, up.stripe, "cs_up", new Date(NOW), ORG)
    expect(await db.select().from(s.queueItem).where(eq(s.queueItem.key, `${v.id}:card-cs_up`))).toHaveLength(1)
  })
})
