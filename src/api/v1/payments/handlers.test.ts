// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { stubStripe } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, eventsOf, key, ORG, readKey, writeKey } from "../../test-helpers"
import { customersGet } from "../customers/handlers"
import { visitsCreate } from "../visits/office"
import { visitsGet, visitsMove } from "../visits/handlers"
import { visitsMarkClosed } from "../visits/money"
import { paymentsList, paymentsRecord, paymentsRefund } from "./handlers"

const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com" }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())

const as = (p = adminKey) => ctxFor(db, p, "2027-05-07T20:00:00Z")
// One weekday per visit from 2027-06-01 (a Tuesday), so no day is ever full.
let n = 0
const nextDay = () => {
  const d = new Date(Date.UTC(2027, 5, 1 + n++ + Math.floor(n / 5) * 2))
  return d.toISOString().slice(0, 10)
}
const repair = (price = 145) => callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: nextDay(), price })

let stripe: ReturnType<typeof stubStripe>
beforeEach(() => {
  stripe = stubStripe()
  getStripe.mockReturnValue(stripe.stripe)
})

describe("payments.record", () => {
  it("writes a succeeded row on the job with the day it arrived, the visit's derived chargedAt and the receipt, and lists it by job and by customer", async () => {
    const v = await repair()
    const row = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "check", reference: "1042" })
    expect(row).toMatchObject({ jobId: v.jobId, visitId: v.id, customerId: "c100", amount: 145, method: "check", reference: "1042", status: "succeeded", paidOn: "2027-05-07", refundsPaymentId: null })
    expect((await callApi(as(readKey), visitsGet, { id: v.id })).chargedAt).not.toBeNull()
    const receipts = (await db.select().from(s.messageLog)).filter((m) => m.visitId === v.id && m.kind === "receipt")
    expect(receipts).toHaveLength(1)
    expect(receipts[0]!.body).toMatch(/Paid: \$145 \(Check, /)
    // a read key sees the money but not the check number or a receipt link
    const asRead = { ...row, reference: null, receiptUrl: null }
    expect((await callApi(as(readKey), paymentsList, { jobId: v.jobId })).data).toEqual([asRead])
    expect((await callApi(as(writeKey), paymentsList, { jobId: v.jobId })).data).toEqual([row])
    expect((await callApi(as(readKey), paymentsList, { customerId: "c100" })).data.map((p) => p.id)).toContain(row.id)
    const out = await callApi(as(writeKey), visitsGet, { id: v.id })
    expect(out.payments).toEqual([row])
    const job = (await callApi(as(readKey), customersGet, { id: "c100" })).jobs.find((j) => j.id === v.jobId)!
    expect(job).toMatchObject({ payments: [asRead], money: { paid: 145, total: 145, owed: 0, words: "Paid" } })
    const writeJob = (await callApi(as(writeKey), customersGet, { id: "c100" })).jobs.find((j) => j.id === v.jobId)!
    expect(writeJob.payments).toEqual([row])
  })

  it("keeps the reference and the card receipt from a read key, on every way the payment is read", async () => {
    const v = await repair()
    const row = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "venmo", reference: "@dana" })
    await db.update(s.charge).set({ receiptUrl: "https://pay.stripe.test/receipt/secret" }).where(eq(s.charge.id, row.id))
    const listed = (await callApi(as(readKey), paymentsList, { customerId: "c100" })).data.find((p) => p.id === row.id)!
    expect(listed).toMatchObject({ amount: 145, method: "venmo", reference: null, receiptUrl: null })
    expect((await callApi(as(writeKey), paymentsList, { customerId: "c100" })).data.find((p) => p.id === row.id)).toMatchObject({ reference: "@dana", receiptUrl: "https://pay.stripe.test/receipt/secret" })
    const job = (await callApi(as(readKey), customersGet, { id: "c100" })).jobs.find((j) => j.id === v.jobId)!
    expect(job.payments).toMatchObject([{ reference: null, receiptUrl: null }])
    expect(JSON.stringify(await callApi(as(readKey), customersGet, { id: "c100" }))).not.toMatch(/@dana|receipt\/secret/)
  })

  it("takes the day it is given, prices an unpriced visit's line, and records a payment on the job as a whole", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "install", scheduledOn: nextDay() })
    const row = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 3200, method: "venmo", paidOn: "2027-05-05" })
    expect(row.paidOn).toBe("2027-05-05")
    expect((await db.select().from(s.lineItem).where(eq(s.lineItem.visitId, v.id)))[0]!.unitPrice).toBe(3200)
    expect((await callApi(as(readKey), customersGet, { id: "c100" })).jobs.find((j) => j.id === v.jobId)!.price).toBe(3200)
    const job = (await callApi(as(readKey), customersGet, { id: "c100" })).jobs.find((j) => j.id === v.jobId)!
    expect(job.money).toMatchObject({ paid: 3200, total: 3200, owed: 0, words: "Paid" })
  })

  it("records a payment on the job as a whole up to what is unpaid, and refuses more, a canceled job and a future paidOn", async () => {
    const v = await repair()
    const whole = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, amount: 100, method: "cash" })
    expect(whole).toMatchObject({ visitId: null, jobId: v.jobId, amount: 100 })
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, amount: 46, method: "cash" })).rejects.toMatchObject({ code: "unprocessable", message: "Only $45 is still unpaid on this job" })
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, amount: 45, method: "cash", paidOn: "2027-05-08" })).rejects.toMatchObject({ code: "unprocessable", message: "Paid on can't be in the future." })
    await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, amount: 45, method: "cash" })
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, amount: 1, method: "cash" })).rejects.toMatchObject({ code: "unprocessable", message: "Only $0 is still unpaid on this job" })
    expect((await db.select().from(s.charge).where(eq(s.charge.jobId, v.jobId))).map((c) => c.amount).sort((a, b) => a - b)).toEqual([45, 100])

    const c = await repair()
    await db.update(s.job).set({ cancelledAt: new Date("2027-05-07T20:00:00Z") }).where(eq(s.job.id, c.jobId))
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: c.jobId, amount: 50, method: "cash" })).rejects.toMatchObject({ code: "unprocessable", message: "This job is canceled." })
    expect(await db.select().from(s.charge).where(eq(s.charge.jobId, c.jobId))).toEqual([])
  })

  it("refuses a second payment of a visit already paid in full, writing no second row and sending no second receipt", async () => {
    const v = await repair()
    await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "check" })
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "check" })).rejects.toMatchObject({ code: "conflict", message: "This visit is already paid" })
    expect(await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))).toHaveLength(1)
    expect((await db.select().from(s.messageLog)).filter((m) => m.visitId === v.id && m.kind === "receipt")).toHaveLength(1)
    const job = (await callApi(as(readKey), customersGet, { id: "c100" })).jobs.find((j) => j.id === v.jobId)!
    expect(job.money).toMatchObject({ paid: 145, total: 145, owed: 0 })
  })

  it("refuses an amount above what is still unpaid on the visit, takes the rest after a part payment, and owes again after a refund", async () => {
    const v = await repair()
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 146, method: "cash" })).rejects.toMatchObject({ code: "unprocessable", message: "Only $145 is still unpaid on this visit" })
    const part = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 100, method: "cash" })
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 100, method: "cash" })).rejects.toMatchObject({ code: "unprocessable", message: "Only $45 is still unpaid on this visit" })
    await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 45, method: "check" })
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 1, method: "check" })).rejects.toMatchObject({ code: "conflict" })
    // a refund makes the money owed again, and it can be taken again
    await callApi(as(), paymentsRefund, { paymentId: part.id })
    expect(await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 100, method: "venmo" })).toMatchObject({ amount: 100 })
    expect(await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))).toHaveLength(4)
  })

  it("leaves a payment on the job as a whole, with no visit, to the job's own balance", async () => {
    const v = await repair()
    expect(await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, amount: 145, method: "check" })).toMatchObject({ visitId: null, amount: 145 })
  })

  it("records money handed over for a pass visit whose customer has a card, and refuses while a card charge for it is still going through", async () => {
    await callApi(as(writeKey), visitsMove, { id: "p3-turn-on", personId: "person_truck-1", scheduledOn: "2027-05-05", confirm: true })
    const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, "p3-turn-on"))
    await db.insert(s.charge).values({ organizationId: ORG, jobId: visit!.jobId, customerId: visit!.customerId, visitId: "p3-turn-on", attempt: 1, amount: 145, method: "card_on_file", status: "pending" })
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: visit!.jobId, visitId: "p3-turn-on", amount: 145, method: "cash" })).rejects.toMatchObject({ code: "conflict", message: "A card charge for this visit is still going through" })
    await db.delete(s.charge).where(eq(s.charge.visitId, "p3-turn-on"))
    expect(await callApi(as(writeKey), paymentsRecord, { jobId: visit!.jobId, visitId: "p3-turn-on", amount: 145, method: "cash" })).toMatchObject({ visitId: "p3-turn-on", amount: 145 })
  })

  it("refuses a visit of another job, an unknown job and a read key, and cannot reach another organization's job", async () => {
    const a = await repair()
    const b = await repair()
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: a.jobId, visitId: b.id, amount: 145, method: "cash" })).rejects.toMatchObject({ code: "invalid" })
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: "nope", amount: 145, method: "cash" })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(as(readKey), paymentsRecord, { jobId: a.jobId, amount: 145, method: "cash" })).rejects.toMatchObject({ code: "forbidden" })
    await db.insert(s.organization).values({ id: "org-b", name: "Other", termsVersion: "1", settings: { windows: [], bufferPercentEarly: 0, bufferPercentLate: 0, fallTownOrder: [], springTownOrder: [], messages: [] } })
    const other = { ...key("read", "write", "admin"), organizationId: "org-b" }
    await expect(callApi(ctxFor(db, other), paymentsRecord, { jobId: a.jobId, amount: 145, method: "cash" })).rejects.toMatchObject({ code: "not_found" })
    expect((await callApi(ctxFor(db, other), paymentsList, { jobId: a.jobId })).data).toEqual([])
    expect(ORG).not.toBe("org-b")
  })

  it("needs a job or a customer to list", async () => {
    await expect(callApi(as(readKey), paymentsList, {})).rejects.toMatchObject({ code: "invalid" })
  })
})

describe("payments.refund", () => {
  it("refunds a cash payment as a record only: a negative row naming the payment, and the job reads Refunded", async () => {
    const v = await repair()
    const paid = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "cash" })
    const refund = await callApi(as(), paymentsRefund, { paymentId: paid.id, reason: "wrong job" })
    expect(refund).toMatchObject({ amount: -145, method: "cash", status: "succeeded", refundsPaymentId: paid.id, jobId: v.jobId, visitId: v.id, customerId: "c100", reference: "wrong job" })
    expect(stripe.calls.refundsCreate).not.toHaveBeenCalled()
    const job = (await callApi(as(readKey), customersGet, { id: "c100" })).jobs.find((j) => j.id === v.jobId)!
    expect(job.money).toMatchObject({ paid: 0, words: "Refunded" })
    expect((await callApi(as(readKey), visitsGet, { id: v.id })).chargedAt).toBeNull()
    await expect(callApi(as(), paymentsRefund, { paymentId: paid.id })).rejects.toMatchObject({ code: "conflict" })
    await expect(callApi(as(), paymentsRefund, { paymentId: refund.id })).rejects.toMatchObject({ code: "unprocessable" })
  })

  it("refunds a card payment through Stripe on its payment intent", async () => {
    const v = await repair(200)
    const [card] = await db
      .insert(s.charge)
      .values({ organizationId: ORG, jobId: v.jobId, visitId: v.id, customerId: "c100", attempt: 1, amount: 200, status: "succeeded", method: "card_now", paidOn: "2027-05-07", stripePaymentIntentId: "pi_card_1" })
      .returning()
    const refund = await callApi(as(), paymentsRefund, { paymentId: card!.id, amount: 80 })
    expect(stripe.calls.refundsCreate).toHaveBeenCalledOnce()
    expect(stripe.calls.refundsCreate.mock.calls[0]![0]).toMatchObject({ payment_intent: "pi_card_1", amount: 8000 })
    expect(refund).toMatchObject({ amount: -80, method: "card_now", refundsPaymentId: card!.id, reference: "re_1" })
    // the rest can still be refunded, and no more than the rest
    await expect(callApi(as(), paymentsRefund, { paymentId: card!.id, amount: 121 })).rejects.toMatchObject({ code: "unprocessable", message: expect.stringMatching(/\$120/) })
    expect(await callApi(as(), paymentsRefund, { paymentId: card!.id })).toMatchObject({ amount: -120 })
    expect(stripe.calls.refundsCreate).toHaveBeenCalledTimes(2)
  })

  it("emails the customer one refund receipt for a card refund, in the prototype's words, keyed by the refund row", async () => {
    const receipts = async () => (await db.select().from(s.messageLog).where(eq(s.messageLog.kind, "refund"))).filter((m) => m.customerId === "c100")
    const before = (await receipts()).length
    const v = await repair(200)
    const [card] = await db
      .insert(s.charge)
      .values({ organizationId: ORG, jobId: v.jobId, visitId: v.id, customerId: "c100", attempt: 1, amount: 200, status: "succeeded", method: "card_now", paidOn: "2027-05-07", stripePaymentIntentId: "pi_card_receipt" })
      .returning()
    // Stripe answers the charge the money went back to (asked with expand), so the receipt names that card, not whatever is on file now
    stripe.calls.refundsCreate.mockImplementationOnce(async (params: Record<string, unknown>) => ({ id: "re_receipt", status: "succeeded", ...params, charge: { payment_method_details: { card: { brand: "visa", last4: "4242" } } } }))
    const refund = await callApi(as(), paymentsRefund, { paymentId: card!.id, amount: 80 })
    expect(stripe.calls.refundsCreate.mock.calls.at(-1)![0]).toMatchObject({ expand: ["charge"] })
    expect((await receipts()).length - before).toBe(1)
    const rows = (await receipts()).filter((m) => m.key === `refund-${refund.id}`)
    expect(rows[0]).toMatchObject({ channel: "email", to: "dana@example.com", visitId: v.id, status: "queued" })
    expect(rows[0]!.subject).toBe("Refund: $80 to your Visa ending 4242 for your sprinkler repair at 847 Main St")
    expect(rows[0]!.body).toContain("We refunded $80 to your Visa ending 4242 for your sprinkler repair at 847 Main St.")
    expect(rows[0]!.data).toMatchObject({ amount: 80, serviceName: "sprinkler repair", card: "Visa ending 4242", refundedOn: "2027-05-07" })
    // the second refund of the same payment is its own row and its own receipt
    await callApi(as(), paymentsRefund, { paymentId: card!.id })
    expect((await receipts()).length - before).toBe(2)
  })

  it.each(["check", "venmo", "cash"] as const)("emails one refund receipt for a %s refund too: the same words with the card phrase left out and nothing added", async (method) => {
    const receipts = async () => (await db.select().from(s.messageLog).where(eq(s.messageLog.kind, "refund"))).filter((m) => m.customerId === "c100")
    const before = (await receipts()).length
    const w = await repair(145)
    const paid = await callApi(as(writeKey), paymentsRecord, { jobId: w.jobId, visitId: w.id, amount: 145, method, ...(method === "check" ? { reference: "1042" } : {}) })
    const first = await callApi(as(), paymentsRefund, { paymentId: paid.id, amount: 45 })
    const second = await callApi(as(), paymentsRefund, { paymentId: paid.id })
    const rows = await receipts()
    expect(rows.length - before).toBe(2)
    const one = rows.filter((m) => m.key === `refund-${first.id}`)
    expect(one).toHaveLength(1)
    expect(rows.filter((m) => m.key === `refund-${second.id}`)).toHaveLength(1)
    expect(one[0]).toMatchObject({ channel: "email", to: "dana@example.com", visitId: w.id, status: "queued" })
    expect(one[0]!.subject).toBe("Refund: $45 for your sprinkler repair at 847 Main St")
    expect(one[0]!.body).toContain("We refunded $45 for your sprinkler repair at 847 Main St.")
    expect(one[0]!.data).toMatchObject({ amount: 45, card: null })
    // nothing about how the money went back or how long it takes
    expect(one[0]!.body).not.toMatch(/check|venmo|cash|card|days/i)
    expect(stripe.calls.refundsCreate).not.toHaveBeenCalled()
  })

  it("refuses an amount above what is left, writing nothing", async () => {
    const v = await repair()
    const paid = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "check" })
    await expect(callApi(as(), paymentsRefund, { paymentId: paid.id, amount: 146 })).rejects.toMatchObject({ code: "unprocessable" })
    expect((await callApi(as(readKey), paymentsList, { jobId: v.jobId })).data).toHaveLength(1)
  })

  it("is for admins, and another organization cannot refund it", async () => {
    const v = await repair()
    const paid = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "cash" })
    await expect(callApi(as(writeKey), paymentsRefund, { paymentId: paid.id })).rejects.toMatchObject({ code: "forbidden" })
    await db.insert(s.organization).values({ id: "org-c", name: "Third", termsVersion: "1", settings: { windows: [], bufferPercentEarly: 0, bufferPercentLate: 0, fallTownOrder: [], springTownOrder: [], messages: [] } })
    const other = { ...key("read", "write", "admin"), organizationId: "org-c" }
    await expect(callApi(ctxFor(db, other), paymentsRefund, { paymentId: paid.id })).rejects.toMatchObject({ code: "not_found" })
  })

  it("is what Done's undo asks for: after the refund the visit is still Done", async () => {
    const v = await repair()
    await callApi(as(), visitsMarkClosed, { id: v.id })
    await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "cash" })
    const [paid] = await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))
    await callApi(as(), paymentsRefund, { paymentId: paid!.id })
    await expect(callApi(as(), visitsMarkClosed, { id: v.id, undo: true })).rejects.toMatchObject({ code: "unprocessable" })
    expect((await callApi(as(readKey), visitsGet, { id: v.id })).status).toBe("completed")
  })
})

describe("the events a payment writes", () => {
  it("payments.record writes payment.succeeded about the new row, with the visit's name; the legacy charge.* webhook name writes nothing", async () => {
    await db.insert(s.webhookEndpoint).values({ id: "wh-pay", organizationId: ORG, url: "https://hooks.test/p", secret: "shh", events: ["payment.succeeded", "charge.succeeded"] })
    const v = await repair()
    const row = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "venmo" })
    expect(await eventsOf(db, { kind: "payment.succeeded", jobId: v.jobId })).toMatchObject([{ kind: "payment.succeeded", about: "payment", aboutId: row.id, customerId: "c100", visitId: v.id, who: "api", detail: { amount: 145, method: "venmo", name: "Sprinkler repair" } }])
    expect((await db.select().from(s.outboundEvent)).map((e) => e.event)).toEqual(expect.arrayContaining(["payment.succeeded", "charge.succeeded"]))
    // Refused again: still one event.
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "venmo" })).rejects.toMatchObject({ code: "conflict" })
    expect(await eventsOf(db, { kind: "payment.succeeded", jobId: v.jobId })).toHaveLength(1)
  })
  it("a payment on the job as a whole is about the payment with no visit and no name", async () => {
    const v = await repair()
    const row = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, amount: 100, method: "cash" })
    const [event] = await eventsOf(db, { kind: "payment.succeeded", jobId: v.jobId })
    expect(event).toMatchObject({ aboutId: row.id, visitId: null, detail: { amount: 100, method: "cash" } })
    expect(event!.detail).not.toHaveProperty("name")
  })
  it("a rejected payment (a read key, an unknown job) writes none", async () => {
    const before = (await db.select().from(s.event)).length
    await expect(callApi(as(readKey), paymentsRecord, { jobId: "nope", amount: 5, method: "cash" })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(as(writeKey), paymentsRecord, { jobId: "nope", amount: 5, method: "cash" })).rejects.toMatchObject({ code: "not_found" })
    expect((await db.select().from(s.event)).length).toBe(before)
  })
  it("a card refund writes payment.refunded about the refund row", async () => {
    const v = await repair(200)
    const [card] = await db.insert(s.charge).values({ organizationId: ORG, jobId: v.jobId, visitId: v.id, customerId: "c100", attempt: 1, amount: 200, status: "succeeded", method: "card_now", paidOn: "2027-05-07", stripePaymentIntentId: "pi_ev_1" }).returning()
    const refund = await callApi(as(), paymentsRefund, { paymentId: card!.id, amount: 50 })
    expect(await eventsOf(db, { kind: "payment.refunded", jobId: v.jobId })).toMatchObject([{ about: "payment", aboutId: refund.id, customerId: "c100", visitId: v.id, detail: { amount: 50, method: "card_now", refunds: card!.id } }])
  })
})

describe("the story never breaks a payment", () => {
  it("still records the payment when the event insert throws, and logs one line", async () => {
    const v = await repair()
    const real = db.insert.bind(db) as (table: unknown) => unknown
    const insert = vi.spyOn(db, "insert").mockImplementation(((table: unknown) => {
      if (table === s.event) throw new Error("event table down")
      return real(table)
    }) as never)
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined)
    try {
      const row = await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "cash" })
      expect(row).toMatchObject({ visitId: v.id, amount: 145, method: "cash", status: "succeeded" })
      expect(log).toHaveBeenCalledWith(expect.stringContaining("payment.succeeded was not recorded"))
    } finally {
      insert.mockRestore()
      log.mockRestore()
    }
    expect((await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))).filter((c) => c.status === "succeeded")).toHaveLength(1)
    expect(await eventsOf(db, { kind: "payment.succeeded", visitId: v.id })).toHaveLength(0)
  })
})
