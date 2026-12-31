// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, eventsOf, linesOfJob, ORG, readKey, writeKey } from "../../test-helpers"
import { visitsGet, visitsMove } from "./handlers"
import { visitsMarkClosed } from "./money"
import { customersGet } from "../customers/handlers"
import { visitsCreate, visitsMarkNotDone } from "./office"
import { paymentsRecord, paymentsRefund } from "../payments/handlers"
import { newestPayment } from "./queries"
import { invoicesGet, invoicesList, invoicesSend } from "../invoices/handlers"
import { declined, stubStripe } from "@/lib/stripe/test-stripe"
import { paymentsChargeCard } from "../payments/charge"
import { chargeVisit } from "@/lib/pass/server/charge-visit"

const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))

let stripe: ReturnType<typeof stubStripe>
beforeEach(() => {
  stripe = stubStripe()
  getStripe.mockReturnValue(stripe.stripe)
})

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com" }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())

const as = (p = adminKey) => ctxFor(db, p, "2027-05-07T20:00:00Z")
/** Done, then how it was paid as its own step (the panel's two beats): money in hand through `payments.record`, or an invoice through `invoices.send`. */
async function donePaid(id: string, paidBy: { method: "check" | "venmo" | "cash" | "bill"; reference?: string; amount?: number }) {
  const out = await callApi(as(), visitsMarkClosed, { id })
  if (paidBy.method === "bill") await callApi(as(), invoicesSend, { jobId: out.jobId })
  else await callApi(as(), paymentsRecord, { jobId: out.jobId, visitId: id, amount: out.amount > 0 ? out.amount : (paidBy.amount ?? 0), method: paidBy.method, ...(paidBy.reference ? { reference: paidBy.reference } : {}) })
  return callApi(as(), visitsGet, { id })
}
const repair = (price = 145) => callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-10", price, confirm: true })

describe("Done on a day", () => {
  it("refuses a done day after today, writing nothing, and takes today and earlier days", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-19", price: 145 })
    await expect(callApi(as(), visitsMarkClosed, { id: v.id, completedOn: "2027-05-08" })).rejects.toMatchObject({ code: "unprocessable", message: "Completed on can't be in the future." })
    expect(await callApi(as(), visitsGet, { id: v.id })).toMatchObject({ status: "scheduled", completedOn: null })
    expect(await callApi(as(), visitsMarkClosed, { id: v.id, completedOn: "2027-05-07" })).toMatchObject({ status: "completed", completedOn: "2027-05-07" })
  })
})

describe("Done and the money", () => {
  it("marks a pass visit with a card done and charges nothing: no payment row and nothing queued (the Charge button is a separate press)", async () => {
    await callApi(as(writeKey), visitsMove, { id: "p3-turn-on", personId: "person_truck-1", scheduledOn: "2027-05-05", confirm: true })
    const out = await callApi(as(), visitsMarkClosed, { id: "p3-turn-on" })
    expect(out).toMatchObject({ status: "completed", paymentStatus: "none" })
    expect(await db.select().from(s.queueItem).where(eq(s.queueItem.key, "p3-turn-on"))).toEqual([])
    expect(await db.select().from(s.charge).where(eq(s.charge.visitId, "p3-turn-on"))).toEqual([])
  })

  it("marks a one-off visit with a price done with no question; recording a check is its own step: a succeeded charge and the receipt", async () => {
    const v = await repair()
    expect(await callApi(as(), visitsMarkClosed, { id: v.id })).toMatchObject({ status: "completed", paymentStatus: "none", payments: [] })
    expect((await db.select().from(s.messageLog)).filter((m) => m.visitId === v.id && m.kind === "receipt")).toEqual([])
    await db.update(s.visit).set({ status: "scheduled", completedOn: null }).where(eq(s.visit.id, v.id))
    const out = await donePaid(v.id, { method: "check", reference: "1042" })
    expect(out).toMatchObject({ status: "completed", paidBy: "check", paymentStatus: "paid" })
    const [charge] = await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))
    expect(charge).toMatchObject({ method: "check", reference: "1042", status: "succeeded", amount: 145 })
    const receipts = (await db.select().from(s.messageLog)).filter((m) => m.visitId === v.id && m.kind === "receipt")
    expect(receipts).toHaveLength(1)
    expect(receipts[0]!.body).toMatch(/Paid: \$145 \(Check, /)
    expect((await callApi(as(), visitsGet, { id: v.id })).paidBy).toBe("check")
  })

  it("undoes a Done that has no payment, and refuses once a payment row exists, deleting nothing", async () => {
    const none = await repair()
    await donePaid(none.id, { method: "cash" })
    const [row] = await db.select().from(s.charge).where(eq(s.charge.visitId, none.id))
    expect(row).toMatchObject({ jobId: none.jobId, customerId: "c100", paidOn: "2027-05-07", status: "succeeded", method: "cash" })
    await expect(callApi(as(), visitsMarkClosed, { id: none.id, undo: true })).rejects.toMatchObject({ code: "unprocessable", message: "A payment was recorded. Refund it from the job first." })
    expect(await db.select().from(s.charge).where(eq(s.charge.visitId, none.id))).toEqual([row])
    expect(await callApi(as(), visitsGet, { id: none.id })).toMatchObject({ status: "completed", paymentStatus: "paid", payments: [{ id: row!.id, amount: 145, method: "cash" }] })

    const unpaid = await repair()
    // Done with the money still to come (an invoice, or an office that has not been paid yet): no payment row, so the undo is allowed.
    await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, unpaid.id))
    const back = await callApi(as(), visitsMarkClosed, { id: unpaid.id, undo: true })
    expect(back).toMatchObject({ status: "scheduled", paymentStatus: "none", completedOn: null, payments: [] })
    await expect(callApi(as(), visitsMarkClosed, { id: unpaid.id, undo: true })).rejects.toMatchObject({ code: "unprocessable" })
  })

  it("undoes an unpaid visit on a job whose other visit was paid, and never one whose own money is in", async () => {
    const v = await repair()
    const second = await callApi(as(writeKey), visitsCreate, { jobId: v.jobId, kind: "repair", scheduledOn: "2027-05-13", price: 95, confirm: true })
    await callApi(as(), visitsMarkClosed, { id: v.id, completedOn: "2027-05-06" })
    await callApi(as(), visitsMarkClosed, { id: second.id })
    // paid on the job as a whole: it covers the oldest done visit, so that one has its money and the other has none
    await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, amount: 145, method: "check" })
    await expect(callApi(as(), visitsMarkClosed, { id: v.id, undo: true })).rejects.toMatchObject({ message: "A payment was recorded. Refund it from the job first." })
    expect(await callApi(as(), visitsMarkClosed, { id: second.id, undo: true })).toMatchObject({ status: "scheduled", completedOn: null })
    // money on the second visit itself
    await callApi(as(), visitsMarkClosed, { id: second.id })
    await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: second.id, amount: 95, method: "cash" })
    await expect(callApi(as(), visitsMarkClosed, { id: second.id, undo: true })).rejects.toMatchObject({ code: "unprocessable" })
  })

  it("prices the visit's line from a payment handed over when an unpriced install is closed", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "install", scheduledOn: "2027-05-12" })
    await donePaid(v.id, { method: "cash", amount: 3500 })
    expect(await linesOfJob(db, v.jobId)).toMatchObject([{ visitId: v.id, unitPrice: 3500 }])
  })

  it("records a payment later on a visit marked done with no price, and prices it", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "install", scheduledOn: "2027-05-11" })
    await callApi(as(), visitsMarkClosed, { id: v.id })
    await expect(callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 0, method: "venmo" })).rejects.toMatchObject({ code: "invalid" })
    await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, method: "venmo", reference: "@dana", amount: 3200 })
    expect(await callApi(as(), visitsGet, { id: v.id })).toMatchObject({ amount: 3200, paidBy: "venmo", paymentStatus: "paid" })
    expect((await callApi(as(readKey), customersGet, { id: "c100" })).jobs.find((j) => j.id === v.jobId)!.price).toBe(3200)
    await expect(callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 100, method: "cash" })).rejects.toMatchObject({ code: "conflict" })
    // A pass visit is paid here too, card or no card: money handed over is never refused for a card.
    const p3 = await callApi(as(), visitsGet, { id: "p3-turn-on" })
    await callApi(as(), paymentsRecord, { jobId: p3.jobId, visitId: p3.id, amount: p3.amount, method: "cash" })
    expect(await callApi(as(), visitsGet, { id: "p3-turn-on" })).toMatchObject({ paidBy: "cash", paymentStatus: "paid" })
    // ...unless a card charge for it is still going through, which would be paid twice.
    await db.insert(s.charge).values({ organizationId: ORG, jobId: "job_p7", customerId: (await db.select().from(s.visit).where(eq(s.visit.id, "p7-turn-on")))[0]!.customerId, visitId: "p7-turn-on", attempt: 1, amount: 145, method: "card_on_file", status: "pending" })
    await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-08" }).where(eq(s.visit.id, "p7-turn-on"))
    await expect(callApi(as(), paymentsRecord, { jobId: "job_p7", visitId: "p7-turn-on", amount: 145, method: "cash" })).rejects.toMatchObject({ code: "conflict", message: "A card charge for this visit is still going through" })
  })

  it("reads paidBy and paymentStatus from the newest payment row, and a refund leaves nothing paid", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-18", price: 145 })
    await donePaid(v.id, { method: "venmo" })
    const [row] = await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))
    expect(await callApi(as(), visitsGet, { id: v.id })).toMatchObject({ paidBy: "venmo", paymentStatus: "paid" })
    await callApi(as(), paymentsRefund, { paymentId: row!.id })
    expect(await callApi(as(), visitsGet, { id: v.id })).toMatchObject({ paidBy: "venmo", paymentStatus: "none" })
  })

  it("names the newest payment: a retry that went through is paid, a failed or pending row is not", () => {
    const row = (method: string, status: string, amount = 145, refunds: string | null = null) => ({ method, status, amount, refunds_payment_id: refunds }) as Parameters<typeof newestPayment>[0][number]
    expect(newestPayment([])).toEqual({ paidBy: null, paymentStatus: "none" })
    expect(newestPayment([row("card_on_file", "failed"), row("card_on_file", "succeeded")])).toEqual({ paidBy: "card_on_file", paymentStatus: "paid" })
    expect(newestPayment([row("card_on_file", "failed")])).toEqual({ paidBy: "card_on_file", paymentStatus: "failed" })
    expect(newestPayment([row("card_on_file", "pending")])).toEqual({ paidBy: "card_on_file", paymentStatus: "pending" })
    expect(newestPayment([row("check", "succeeded"), row("check", "succeeded", -145, "p")])).toEqual({ paidBy: "check", paymentStatus: "none" })
    expect(newestPayment([row("check", "succeeded"), row("check", "succeeded", -45, "p")])).toEqual({ paidBy: "check", paymentStatus: "paid" })
  })

  it("agrees with the money pill: money that arrived is paid even when a newer attempt failed, and part of the price is not paid", () => {
    const row = (method: string, status: string, amount = 145) => ({ method, status, amount, refunds_payment_id: null }) as Parameters<typeof newestPayment>[0][number]
    expect(newestPayment([row("check", "succeeded"), row("card_on_file", "failed")], 145)).toEqual({ paidBy: "card_on_file", paymentStatus: "paid" })
    expect(newestPayment([row("check", "succeeded", 100)], 145)).toEqual({ paidBy: "check", paymentStatus: "none" })
    expect(newestPayment([row("check", "succeeded", 100), row("cash", "succeeded", 45)], 145)).toEqual({ paidBy: "cash", paymentStatus: "paid" })
  })

  it("keeps the check number and the receipt link for a key that may write and leaves them out for a read key", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-19", price: 145 })
    await donePaid(v.id, { method: "check", reference: "1042" })
    await db.update(s.charge).set({ receiptUrl: "https://pay.test/r/1" }).where(eq(s.charge.visitId, v.id))
    expect((await callApi(as(writeKey), visitsGet, { id: v.id })).payments).toMatchObject([{ reference: "1042", receiptUrl: "https://pay.test/r/1" }])
    expect((await callApi(as(readKey), visitsGet, { id: v.id })).payments).toMatchObject([{ reference: null, receiptUrl: null, method: "check", amount: 145 }])
  })

  it("reads a part-paid visit as not yet paid, takes the rest, and refuses a second payment of the whole", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-20", price: 145 })
    await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
    await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 100, method: "cash" })
    expect(await callApi(as(), visitsGet, { id: v.id })).toMatchObject({ paymentStatus: "none", paidBy: "cash" })
    // Record payment on a part-paid visit takes what is still unpaid
    await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 45, method: "check" })
    const out = await callApi(as(), visitsGet, { id: v.id })
    expect(out.payments.map((p) => p.amount)).toEqual([100, 45])
    expect(out.paymentStatus).toBe("paid")
    await expect(callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 45, method: "check" })).rejects.toMatchObject({ code: "conflict", message: "This visit is already paid" })
    expect(await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))).toHaveLength(2)
  })

  it("keeps the reason a visit was not done until it has a day again", async () => {
    const v = await repair()
    const out = await callApi(as(writeKey), visitsMarkNotDone, { id: v.id, reason: "no-water" })
    expect(out.notDoneReason).toBe("no-water")
    const placed = await callApi(as(writeKey), visitsMove, { id: v.id, personId: "person_truck-1", scheduledOn: "2027-05-12", confirm: true })
    expect(placed.notDoneReason).toBeNull()
    expect(ORG).toBeTruthy()
  })
})

describe("Done with Send an invoice", () => {
  it("marks the visit done and sends an invoice for its lines in place of recording a payment", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-21", price: 145 })
    const out = await donePaid(v.id, { method: "bill" })
    expect(out).toMatchObject({ status: "completed", paymentStatus: "none", payments: [] })
    expect(await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))).toEqual([])
    const [bill] = (await callApi(as(readKey), invoicesList, { jobId: v.jobId })).data
    expect(bill).toMatchObject({ amount: 145, total: 145, status: "sent", paidOn: null, lines: [{ name: "Sprinkler repair", unitPrice: 145, visitId: v.id }] })
    const mail = (await db.select().from(s.messageLog)).filter((m) => m.kind === "invoice" && m.key === `invoice-${bill!.id}`)
    expect(mail).toHaveLength(1)
    expect((await db.select().from(s.messageLog)).filter((m) => m.visitId === v.id && m.kind === "receipt")).toEqual([])
    // marking it done again sends nothing more
    await callApi(as(), visitsMarkClosed, { id: v.id })
    expect((await callApi(as(readKey), invoicesList, { jobId: v.jobId })).data).toHaveLength(1)
  })

  it("refuses an invoice when the visit has no price or the job already has an open invoice; the visit stays done either way", async () => {
    const unpriced = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "install", scheduledOn: "2027-05-24" })
    await expect(donePaid(unpriced.id, { method: "bill" })).rejects.toMatchObject({ code: "conflict", message: "This job is already paid" })
    expect((await callApi(as(), visitsGet, { id: unpriced.id })).status).toBe("completed")
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-25", price: 145 })
    const [first] = await db.select().from(s.visit).where(eq(s.visit.id, v.id))
    await db.insert(s.visit).values({ ...first!, id: `${v.id}-b` })
    await db.insert(s.lineItem).values({ organizationId: ORG, jobId: v.jobId, visitId: `${v.id}-b`, name: "Sprinkler repair", quantity: 1, unitPrice: 95 })
    await callApi(as(), visitsMarkClosed, { id: v.id })
    await callApi(as(), visitsMarkClosed, { id: `${v.id}-b` })
    await callApi(as(), invoicesSend, { jobId: v.jobId })
    await expect(callApi(as(), invoicesSend, { jobId: v.jobId })).rejects.toMatchObject({ code: "conflict", message: "An invoice is already open for this job" })
    expect((await callApi(as(), visitsGet, { id: `${v.id}-b` })).status).toBe("completed")
  })

  it("undoes a Done whose card was declined: the failed row stays, the waiting retry is dropped, and a retry that runs anyway charges nothing", async () => {
    await db.update(s.customer).set({ stripeCustomerId: "cus_undo", stripePaymentMethodId: "pm_undo", cardBrand: "visa", cardLast4: "4242", cardExpires: "2030-08" }).where(eq(s.customer.id, "c100"))
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-11", price: 145 })
    await callApi(as(), visitsMarkClosed, { id: v.id })
    stripe.calls.paymentIntentsCreate.mockRejectedValueOnce(declined())
    await callApi(as(), paymentsChargeCard, { visitId: v.id })
    expect(await callApi(as(), visitsMarkClosed, { id: v.id, undo: true })).toMatchObject({ status: "scheduled", completedOn: null })
    expect((await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))).map((c) => c.status)).toEqual(["failed"])
    const queued = await db.select().from(s.queueItem).where(eq(s.queueItem.kind, "pass-charge"))
    expect(queued.filter((q) => q.key.startsWith(`${v.id}:`)).map((q) => q.status).filter((st) => st === "pending")).toEqual([])
    stripe.calls.paymentIntentsCreate.mockClear()
    expect(await chargeVisit(db, stripe.stripe, v.id, { origin: "https://site.test", retry: true })).toBe("not-done")
    expect(await chargeVisit(db, stripe.stripe, v.id, { origin: "https://site.test", afterCardUpdate: true })).toBe("not-done")
    expect(stripe.calls.paymentIntentsCreate).not.toHaveBeenCalled()
    await db.update(s.customer).set({ stripeCustomerId: null, stripePaymentMethodId: null, cardBrand: null, cardLast4: null, cardExpires: null, cardFailedAt: null }).where(eq(s.customer.id, "c100"))
  })

  it("refuses the undo while a card charge is still going through", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-12", price: 145 })
    await callApi(as(), visitsMarkClosed, { id: v.id })
    await db.insert(s.charge).values({ organizationId: ORG, jobId: v.jobId, customerId: "c100", visitId: v.id, attempt: 1, amount: 145, method: "card_on_file", status: "pending" })
    await expect(callApi(as(), visitsMarkClosed, { id: v.id, undo: true })).rejects.toMatchObject({ message: "A payment was recorded. Refund it from the job first." })
  })

  it("cancels the unpaid invoice when Done is undone, closes its card form and lets the job be billed again; a paid invoice blocks the undo", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-06-08", price: 145 })
    await donePaid(v.id, { method: "bill" })
    const [bill] = (await callApi(as(readKey), invoicesList, { jobId: v.jobId })).data
    await db.update(s.invoice).set({ stripeCheckoutSessionId: "cs_undo" }).where(eq(s.invoice.id, bill!.id))
    expect(await callApi(as(), visitsMarkClosed, { id: v.id, undo: true })).toMatchObject({ status: "scheduled", completedOn: null })
    expect(await callApi(as(readKey), invoicesGet, { id: bill!.id })).toMatchObject({ status: "cancelled", cancelledAt: expect.any(String) })
    expect(stripe.calls.sessionExpire).toHaveBeenCalledWith("cs_undo")
    expect((await db.select().from(s.invoice).where(eq(s.invoice.id, bill!.id))).length).toBe(1)
    // Done again sends a new invoice: the job has no open one
    await donePaid(v.id, { method: "bill" })
    expect((await callApi(as(readKey), invoicesList, { jobId: v.jobId })).data.map((i) => i.status).sort()).toEqual(["cancelled", "sent"])
    // money that arrived blocks the undo and leaves the invoice alone
    await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "check" })
    await expect(callApi(as(), visitsMarkClosed, { id: v.id, undo: true })).rejects.toMatchObject({ message: "A payment was recorded. Refund it from the job first." })
    expect((await callApi(as(readKey), invoicesList, { jobId: v.jobId })).data.map((i) => i.status).sort()).toEqual(["cancelled", "paid"])
  })

  it("refuses an invoice for a job already paid or a customer nobody can reach, writing no invoice", async () => {
    const paid = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-06-09", price: 145 })
    await callApi(as(writeKey), paymentsRecord, { jobId: paid.jobId, visitId: paid.id, amount: 145, method: "cash" })
    await expect(donePaid(paid.id, { method: "bill" })).rejects.toMatchObject({ code: "conflict", message: "This job is already paid" })

    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-06-10", price: 145 })
    await db.update(s.customer).set({ email: null, phone: null }).where(eq(s.customer.id, "c100"))
    await expect(donePaid(v.id, { method: "bill" })).rejects.toMatchObject({ code: "unprocessable", message: "This customer has no phone or email to send the invoice to." })
    await db.update(s.customer).set({ email: "dana@example.com" }).where(eq(s.customer.id, "c100"))
    expect(await db.select().from(s.invoice).where(eq(s.invoice.jobId, v.jobId))).toEqual([])
  })

  it("refuses an invoice while another visit of the job is still ahead: the job is invoiced once its work is done", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-26", price: 145 })
    const [first] = await db.select().from(s.visit).where(eq(s.visit.id, v.id))
    await db.insert(s.visit).values({ ...first!, id: `${v.id}-later` })
    await db.insert(s.lineItem).values({ organizationId: ORG, jobId: v.jobId, visitId: `${v.id}-later`, name: "Fall blowout", quantity: 1, unitPrice: 95 })
    await expect(donePaid(v.id, { method: "bill" })).rejects.toMatchObject({ code: "unprocessable", message: "Mark the job complete before sending an invoice" })
    expect((await callApi(as(readKey), invoicesList, { jobId: v.jobId })).data).toEqual([])
  })

  it("is not a way to record a payment: payments.record refuses an invoice", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-27", price: 145 })
    await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
    await expect(callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "bill" as never })).rejects.toMatchObject({ code: "invalid" })
  })

  it("leaves a pass visit that has a card Done and unpaid: no invoice, nothing queued, nothing charged until the button", async () => {
    await callApi(as(writeKey), visitsMove, { id: "p5-turn-on", personId: "person_truck-1", scheduledOn: "2027-05-06", confirm: true })
    const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, "p5-turn-on"))
    await callApi(as(), visitsMarkClosed, { id: "p5-turn-on" })
    expect((await callApi(as(readKey), invoicesList, { jobId: visit!.jobId })).data).toEqual([])
    expect(await db.select().from(s.queueItem).where(eq(s.queueItem.key, "p5-turn-on"))).toEqual([])
  })

  it("records money handed over for a pass visit with a card, when it is paid another way, and charges nothing", async () => {
    await callApi(as(writeKey), visitsMove, { id: "p6-turn-on", personId: "person_truck-1", scheduledOn: "2027-05-13", confirm: true })
    await donePaid("p6-turn-on", { method: "check", reference: "1042" })
    expect(await db.select().from(s.queueItem).where(eq(s.queueItem.key, "p6-turn-on"))).toEqual([])
    expect(await db.select().from(s.charge).where(eq(s.charge.visitId, "p6-turn-on"))).toMatchObject([{ method: "check", status: "succeeded" }])
  })
})

describe("the events Done and the money write", () => {
  const repairOn = (day: string) => callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: day, price: 145 })
  it("Done writes visit.done, and a check recorded after it writes payment.succeeded about the payment row, once", async () => {
    const v = await repairOn("2027-07-06")
    await donePaid(v.id, { method: "check", reference: "1043" })
    const [row] = await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))
    expect(await eventsOf(db, { kind: "visit.done", visitId: v.id })).toMatchObject([{ about: "visit", aboutId: v.id, customerId: "c100", jobId: v.jobId, who: "api", detail: { name: "Sprinkler repair", completedOn: "2027-05-07" } }])
    expect(await eventsOf(db, { kind: "payment.succeeded", jobId: v.jobId })).toMatchObject([{ about: "payment", aboutId: row!.id, customerId: "c100", visitId: v.id, who: "api", detail: { amount: 145, method: "check", name: "Sprinkler repair" } }])
    // Closing it again, or recording the same money again, changes nothing.
    await callApi(as(), visitsMarkClosed, { id: v.id })
    await expect(callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "check" })).rejects.toMatchObject({ code: "conflict" })
    expect(await eventsOf(db, { kind: "visit.done", visitId: v.id })).toHaveLength(1)
    expect(await eventsOf(db, { kind: "payment.succeeded", jobId: v.jobId })).toHaveLength(1)
  })
  it("a refused Done writes no event", async () => {
    const v = await repairOn("2027-07-07")
    await callApi(as(writeKey), visitsMarkNotDone, { id: v.id, reason: "no-water" })
    await expect(callApi(as(), visitsMarkClosed, { id: v.id })).rejects.toMatchObject({ code: "unprocessable" })
    expect(await eventsOf(db, { visitId: v.id, kind: "visit.done" })).toEqual([])
  })
  it("undoing a Done writes visit.undone", async () => {
    const v = await repairOn("2027-07-08")
    await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
    await callApi(as(), visitsMarkClosed, { id: v.id, undo: true })
    expect(await eventsOf(db, { kind: "visit.undone", visitId: v.id })).toMatchObject([{ about: "visit", aboutId: v.id, customerId: "c100", jobId: v.jobId, detail: { name: "Sprinkler repair" } }])
  })
  it("a refund writes payment.refunded about the refund row, naming the payment it reverses; a refused refund writes none", async () => {
    const v = await repairOn("2027-07-09")
    await donePaid(v.id, { method: "venmo" })
    const [paid] = await db.select().from(s.charge).where(eq(s.charge.visitId, v.id))
    await callApi(as(), paymentsRefund, { paymentId: paid!.id, amount: 45, reason: "Goodwill" })
    const [refund] = await db.select().from(s.charge).where(eq(s.charge.refundsPaymentId, paid!.id))
    expect(await eventsOf(db, { kind: "payment.refunded", jobId: v.jobId })).toMatchObject([{ about: "payment", aboutId: refund!.id, customerId: "c100", visitId: v.id, who: "api", detail: { amount: 45, method: "venmo", refunds: paid!.id, reason: "Goodwill", name: "Sprinkler repair" } }])
    await expect(callApi(as(), paymentsRefund, { paymentId: paid!.id, amount: 500 })).rejects.toMatchObject({ code: "unprocessable" })
    expect(await eventsOf(db, { kind: "payment.refunded", jobId: v.jobId })).toHaveLength(1)
  })
  it("money that covers an open invoice writes invoice.paid beside payment.succeeded, and undoing Done writes invoice.cancelled for an unpaid invoice", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-06-14", price: 145 })
    await donePaid(v.id, { method: "bill" })
    const [bill] = await db.select().from(s.invoice).where(eq(s.invoice.jobId, v.jobId))
    expect(await eventsOf(db, { kind: "invoice.sent", jobId: v.jobId })).toMatchObject([{ about: "invoice", aboutId: bill!.id, customerId: "c100", who: "api", detail: { number: bill!.number, total: 145, dueOn: bill!.dueOn } }])
    await callApi(as(writeKey), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "cash" })
    expect(await eventsOf(db, { kind: "invoice.paid", jobId: v.jobId })).toMatchObject([{ about: "invoice", aboutId: bill!.id, customerId: "c100", who: "api", detail: { number: bill!.number, total: 145, how: "cash" } }])

    const w = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-06-15", price: 145 })
    await donePaid(w.id, { method: "bill" })
    const [open] = await db.select().from(s.invoice).where(eq(s.invoice.jobId, w.jobId))
    await callApi(as(), visitsMarkClosed, { id: w.id, undo: true })
    expect(await eventsOf(db, { kind: "invoice.cancelled", jobId: w.jobId })).toMatchObject([{ about: "invoice", aboutId: open!.id, customerId: "c100", detail: { number: open!.number, total: 145 } }])
    expect(await eventsOf(db, { kind: "invoice.paid", jobId: w.jobId })).toEqual([])
  })
})
