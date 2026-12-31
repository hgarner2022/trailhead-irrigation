// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, ORG, readKey, writeKey } from "../../test-helpers"
import { visitsCreate } from "../visits/office"
import { invoicesRemind, invoicesSend } from "./handlers"
import { invoicesRows } from "./rows"

vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe: vi.fn() }))

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com" }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())

const NOW = "2027-05-07T20:00:00Z"
const as = (p = adminKey) => ctxFor(db, p, NOW)
let n = 0
const nextDay = () => new Date(Date.UTC(2027, 5, 1 + n++ + Math.floor(n / 5) * 2)).toISOString().slice(0, 10)
const bill = async (price: number) => {
  const v = await callApi(as(writeKey), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: nextDay(), price })
  await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
  const inv = await callApi(as(writeKey), invoicesSend, { jobId: v.jobId })
  return { v, inv }
}
const rows = (input: Record<string, unknown> = {}, p = adminKey) => callApi(as(p), invoicesRows, { limit: 25, ...input } as never)
const set = (id: string, v: Partial<typeof s.invoice.$inferInsert>) => db.update(s.invoice).set(v).where(eq(s.invoice.id, id))

describe("invoices.rows", () => {
  it("takes money that arrived since the invoice was sent off what is still to pay, in the row and in the tiles", async () => {
    const before = (await rows()).totals
    const part = await bill(200)
    const { paymentsRecord } = await import("../payments/handlers")
    await callApi(as(writeKey), paymentsRecord, { jobId: part.v.jobId, visitId: part.v.id, amount: 50, method: "cash" })
    const r = await rows()
    // the invoice still asks $200 and is still open, and $150 of it is still to pay: what the job itself says is unpaid
    expect(r.data.find((x) => x.id === part.inv.id)).toMatchObject({ status: "sent", amount: 200, balance: 150 })
    expect(r.totals.unpaid.total - before.unpaid.total).toBe(150)
    await callApi(as(writeKey), paymentsRecord, { jobId: part.v.jobId, visitId: part.v.id, amount: 150, method: "cash" })
  })

  it("reads each invoice with customer, street, service, balance, status and who, and the tiles", async () => {
    const out = await bill(145)
    const pastDue = await bill(120)
    await set(pastDue.inv.id, { sentOn: "2027-04-01", dueOn: "2027-04-15" })
    const paid = await bill(95)
    const [pay] = await db.insert(s.charge).values({ organizationId: ORG, jobId: paid.v.jobId, customerId: "c100", attempt: 1, amount: 95, method: "card_now", status: "succeeded", paidOn: "2027-05-07" }).returning()
    await set(paid.inv.id, { paidOn: "2027-05-07", paymentId: pay!.id })
    const voided = await bill(60)
    await set(voided.inv.id, { cancelledAt: new Date("2027-05-02T12:00:00Z") })
    const [person] = await db.select().from(s.person).where(eq(s.person.organizationId, ORG)).limit(1)
    await db.update(s.visit).set({ personId: person!.id }).where(eq(s.visit.id, out.v.id))

    const r = await rows()
    const mine = r.data.filter((x) => [out.inv.id, pastDue.inv.id, paid.inv.id, voided.inv.id].includes(x.id))
    expect(mine.map((x) => x.status)).toEqual(["past-due", "sent", "paid", "canceled"])
    expect(mine[1]).toMatchObject({ id: out.inv.id, number: out.inv.number, customerId: "c100", jobName: "Sprinkler repair", amount: 145, balance: 145, sentOn: "2027-05-07", dueOn: "2027-05-21", paidOn: null, who: person!.name, whoId: person!.id, remindedToday: false })
    expect(mine[1]!.customerName.length).toBeGreaterThan(0)
    expect(mine[1]!.street).toBeTruthy()
    expect(mine[1]!.doNotService).toBe(false)
    await db.update(s.customer).set({ doNotServiceAt: new Date("2027-05-01T12:00:00Z") }).where(eq(s.customer.id, "c100"))
    expect((await rows()).data.find((x) => x.id === out.inv.id)!.doNotService).toBe(true)
    await db.update(s.customer).set({ doNotServiceAt: null }).where(eq(s.customer.id, "c100"))
    expect(mine[0]).toMatchObject({ balance: 120 })
    expect(mine[2]).toMatchObject({ balance: 0, paidOn: "2027-05-07" })
    expect(mine[3]).toMatchObject({ balance: 0 })
    expect(r.totals.pastDue.total).toBeGreaterThanOrEqual(120)
    expect(r.totals.unpaid.total).toBeGreaterThanOrEqual(265)
    expect(r.totals.paidThisMonth.total).toBeGreaterThanOrEqual(95)
    expect(r.totals.sentThisMonth.count).toBeGreaterThanOrEqual(2)
  })

  it("reads a fully refunded payment as Refunded and a part refund as Paid", async () => {
    const a = await bill(145)
    const b = await bill(100)
    const [pa] = await db.insert(s.charge).values({ organizationId: ORG, jobId: a.v.jobId, customerId: "c100", attempt: 1, amount: 145, method: "card_now", status: "succeeded", paidOn: "2027-05-07" }).returning()
    const [pb] = await db.insert(s.charge).values({ organizationId: ORG, jobId: b.v.jobId, customerId: "c100", attempt: 1, amount: 100, method: "card_now", status: "succeeded", paidOn: "2027-05-07" }).returning()
    await set(a.inv.id, { paidOn: "2027-05-07", paymentId: pa!.id })
    await set(b.inv.id, { paidOn: "2027-05-07", paymentId: pb!.id })
    await db.insert(s.charge).values([
      { organizationId: ORG, jobId: a.v.jobId, customerId: "c100", attempt: 2, amount: -145, method: "card_now", status: "succeeded", refundsPaymentId: pa!.id },
      { organizationId: ORG, jobId: b.v.jobId, customerId: "c100", attempt: 2, amount: -40, method: "card_now", status: "succeeded", refundsPaymentId: pb!.id },
    ])
    const r = await rows({ search: "INV" })
    expect(r.data.find((x) => x.id === a.inv.id)).toMatchObject({ status: "refunded", balance: 0 })
    expect(r.data.find((x) => x.id === b.inv.id)).toMatchObject({ status: "paid" })
    expect((await rows({ status: "refunded" })).data.every((x) => x.status === "refunded")).toBe(true)
  })

  it("finds an invoice by its full number, just its digits, the customer or the street, and filters by status, person, customer and job", async () => {
    const x = await bill(70)
    const digits = x.inv.number.slice(-4)
    expect((await rows({ search: x.inv.number })).data.map((r) => r.id)).toEqual([x.inv.id])
    expect((await rows({ search: digits })).data.map((r) => r.id)).toContain(x.inv.id)
    const full = await rows({ jobId: x.v.jobId })
    expect(full.data).toHaveLength(1)
    expect((await rows({ search: full.data[0]!.customerName.split(" ")[0]! })).data.length).toBeGreaterThan(0)
    expect((await rows({ search: full.data[0]!.street!.split(" ")[1]! })).data.map((r) => r.id)).toContain(x.inv.id)
    expect((await rows({ search: "zzzz-no-such" })).data).toEqual([])
    expect((await rows({ customerId: "c100", status: "sent" })).data.every((r) => r.status === "sent" && r.customerId === "c100")).toBe(true)
    expect((await rows({ whoId: "nobody" })).data).toEqual([])
  })

  it("says a reminder went today, which the next press does not repeat", async () => {
    const x = await bill(80)
    expect((await rows({ jobId: x.v.jobId })).data[0]!.remindedToday).toBe(false)
    await callApi(as(writeKey), invoicesRemind, { id: x.inv.id })
    expect((await rows({ jobId: x.v.jobId })).data[0]!.remindedToday).toBe(true)
  })

  it("pages with a cursor and the total never changes with the page or the filter", async () => {
    const first = await rows({ limit: 2 })
    expect(first.data).toHaveLength(2)
    expect(first.next_cursor).toBe("2")
    const second = await rows({ limit: 2, cursor: first.next_cursor! })
    expect(second.data.map((r) => r.id)).not.toContain(first.data[0]!.id)
    expect(second.totals).toEqual(first.totals)
    expect((await rows({ status: "paid" })).totals).toEqual(first.totals)
    const all = await rows({ limit: 100 })
    expect(all.next_cursor).toBeNull()
  })

  it("carries no pay link and is readable with a read key", async () => {
    const r = await rows({}, readKey)
    expect(JSON.stringify(r)).not.toContain("payUrl")
  })
})
