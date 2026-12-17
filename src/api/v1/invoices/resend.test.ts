// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, readKey, writeKey } from "../../test-helpers"
import { visitsCreate } from "../visits/office"
import { paymentsRecord } from "../payments/handlers"
import { invoicesCancel, invoicesResend, invoicesSend } from "./handlers"
import { RESENT_TODAY } from "./send"

// Resend the invoice: the same message, the same pay link, no new invoice, number or due day; once a day.

let db: TestDb
beforeAll(async () => {
  process.env.APP_URL = "https://site.test"
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com", phone: null }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())

let day = new Date("2027-07-01T12:00:00Z")
const nextDay = () => {
  do day = new Date(day.getTime() + 86_400_000)
  while ([0, 6].includes(day.getUTCDay()))
  return day.toISOString().slice(0, 10)
}
async function sentBill() {
  const at = "2027-05-07T20:00:00Z"
  const v = await callApi(ctxFor(db, writeKey, at), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: nextDay(), price: 145 })
  await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
  return { visit: v, invoice: await callApi(ctxFor(db, writeKey, at), invoicesSend, { jobId: v.jobId }) }
}
const invoiceMessages = (customerId: string) => db.select().from(s.messageLog).where(and(eq(s.messageLog.customerId, customerId), eq(s.messageLog.kind, "invoice")))

describe("invoices.resend", () => {
  it("sends the same invoice message with the same pay link, and changes nothing on the invoice", async () => {
    const { invoice } = await sentBill()
    const before = (await invoiceMessages("c100")).filter((m) => (m.data as { invoiceNumber?: string }).invoiceNumber === invoice.number)
    expect(before).toHaveLength(1)
    const day1 = ctxFor(db, writeKey, "2027-05-10T18:00:00Z")
    const out = await callApi(day1, invoicesResend, { id: invoice.id })
    expect(out).toMatchObject({ id: invoice.id, number: invoice.number, dueOn: invoice.dueOn, sentOn: invoice.sentOn, total: invoice.total })
    const mine = (await invoiceMessages("c100")).filter((m) => (m.data as { invoiceNumber?: string }).invoiceNumber === invoice.number)
    expect(mine).toHaveLength(2)
    const [first, again] = [mine.find((m) => m.key === `invoice-${invoice.id}`)!, mine.find((m) => m.key !== `invoice-${invoice.id}`)!]
    expect(again.subject).toBe(first.subject)
    expect((again.data as { payUrl: string }).payUrl).toBe((first.data as { payUrl: string }).payUrl)
    expect(await db.select().from(s.invoice).where(eq(s.invoice.jobId, invoice.jobId))).toHaveLength(1)
    const events = await db.select().from(s.event).where(and(eq(s.event.aboutId, invoice.id), eq(s.event.kind, "invoice.sent")))
    expect(events.map((e) => (e.detail as { resent?: boolean }).resent ?? false)).toEqual(expect.arrayContaining([false, true]))
  })

  it("sends once a day: a second press the same day is refused and sends nothing, the next day sends again", async () => {
    const { invoice } = await sentBill()
    const count = async () => (await invoiceMessages("c100")).filter((m) => (m.data as { invoiceNumber?: string }).invoiceNumber === invoice.number).length
    await callApi(ctxFor(db, writeKey, "2027-05-10T18:00:00Z"), invoicesResend, { id: invoice.id })
    await expect(callApi(ctxFor(db, writeKey, "2027-05-10T22:00:00Z"), invoicesResend, { id: invoice.id })).rejects.toMatchObject({ code: "conflict", message: RESENT_TODAY })
    expect(await count()).toBe(2)
    await callApi(ctxFor(db, writeKey, "2027-05-11T18:00:00Z"), invoicesResend, { id: invoice.id })
    expect(await count()).toBe(3)
  })

  it("refuses a paid invoice, a canceled one and a read-only key", async () => {
    const paid = await sentBill()
    await callApi(ctxFor(db, writeKey, "2027-05-08T20:00:00Z"), paymentsRecord, { jobId: paid.visit.jobId, amount: 145, method: "cash" })
    await expect(callApi(ctxFor(db, writeKey), invoicesResend, { id: paid.invoice.id })).rejects.toMatchObject({ code: "conflict" })
    const gone = await sentBill()
    await callApi(ctxFor(db, adminKey), invoicesCancel, { id: gone.invoice.id })
    await expect(callApi(ctxFor(db, writeKey), invoicesResend, { id: gone.invoice.id })).rejects.toMatchObject({ code: "conflict" })
    await expect(callApi(ctxFor(db, readKey), invoicesResend, { id: gone.invoice.id })).rejects.toMatchObject({ code: "forbidden" })
  })
})
