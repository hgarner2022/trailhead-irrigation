// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { stubStripe } from "@/lib/stripe/test-stripe"
import { startBillPayment } from "@/lib/stripe/invoice-checkout"
import { signToken } from "@/lib/messaging/tokens"
import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, writeKey } from "../../test-helpers"
import { invoicesGet, invoicesSend } from "../invoices/handlers"
import { invoicesRows } from "../invoices/rows"
import { visitsMarkClosed } from "../visits/money"
import { visitsCreate } from "../visits/office"
import { paymentsRecord } from "./handlers"

// An open invoice on a job that has other work beside it (admin bug hunt, Dec 30 2026, bugs 1 and 6).

const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
beforeEach(() => getStripe.mockReturnValue(stubStripe().stripe))

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com" }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())

const as = (p = adminKey) => ctxFor(db, p, "2027-05-07T20:00:00Z")
let n = 0
const day = () => `2027-07-${String(1 + n++).padStart(2, "0")}`
/** a complete $145 repair with its invoice out, then a second $300 visit on the same job */
async function invoicedThenMore() {
  const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: day(), price: 145, confirm: true })
  await callApi(as(), visitsMarkClosed, { id: v.id })
  const invoice = await callApi(as(), invoicesSend, { jobId: v.jobId })
  const second = await callApi(as(writeKey), visitsCreate, { jobId: v.jobId, kind: "repair", scheduledOn: day(), price: 300, confirm: true })
  return { v, invoice, second }
}
const listed = async (id: string) => (await callApi(as(), invoicesRows, {})).data.find((r) => r.id === id)!

describe("money that covers an open invoice settles it, whatever else the job still owes", () => {
  it("a check for the invoice's total on the job marks it paid and the pay link takes nothing", async () => {
    const { v, invoice } = await invoicedThenMore()
    await callApi(as(), paymentsRecord, { jobId: v.jobId, amount: 145, method: "check" })
    expect(await callApi(as(), invoicesGet, { id: invoice.id })).toMatchObject({ status: "paid" })
    expect(await startBillPayment(db, stubStripe().stripe, { invoiceId: invoice.id, token: signToken("invoice-pay", invoice.id), origin: "https://site.test" })).toEqual({ ok: false, message: "This invoice is already paid." })
  })

  it("a check on the invoiced visit settles it too, in two halves", async () => {
    const { v, invoice } = await invoicedThenMore()
    await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 100, method: "cash" })
    expect(await listed(invoice.id)).toMatchObject({ status: "sent", balance: 45 })
    await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 45, method: "cash" })
    expect(await listed(invoice.id)).toMatchObject({ status: "paid", balance: 0 })
  })

  it("money for the other visit is not the invoice's: it stays out at its whole total", async () => {
    const { v, invoice, second } = await invoicedThenMore()
    await callApi(as(), visitsMarkClosed, { id: second.id })
    await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: second.id, amount: 300, method: "cash" })
    expect(await listed(invoice.id)).toMatchObject({ status: "sent", balance: 145 })
  })
})

describe("a line lowered after the invoice went out", () => {
  it("never charges more than the work now comes to: the pay link takes nothing", async () => {
    const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: day(), price: 145, confirm: true })
    await callApi(as(), visitsMarkClosed, { id: v.id })
    const invoice = await callApi(as(), invoicesSend, { jobId: v.jobId })
    await db.update(s.lineItem).set({ unitPrice: 100 }).where(eq(s.lineItem.visitId, v.id))
    expect(await startBillPayment(db, stubStripe().stripe, { invoiceId: invoice.id, token: signToken("invoice-pay", invoice.id), origin: "https://site.test" })).toEqual({ ok: false, message: "This invoice has changed. Please call us for the new amount." })
  })
})

describe("Undo complete takes back only the invoice that names the visit", () => {
  it("leaves the first visit's invoice and its pay link alone", async () => {
    const { invoice, second } = await invoicedThenMore()
    await callApi(as(), visitsMarkClosed, { id: second.id })
    await callApi(as(), visitsMarkClosed, { id: second.id, undo: true })
    expect(await callApi(as(), invoicesGet, { id: invoice.id })).toMatchObject({ status: "sent", cancelledAt: null })
  })

  it("still cancels the invoice when the visit undone is the one it was sent for", async () => {
    const { v, invoice } = await invoicedThenMore()
    await callApi(as(), visitsMarkClosed, { id: v.id, undo: true })
    expect(await callApi(as(), invoicesGet, { id: invoice.id })).toMatchObject({ status: "cancelled" })
  })
})
