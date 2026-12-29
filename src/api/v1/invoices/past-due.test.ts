// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { invoiceListStatus } from "@/lib/money/words"
import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, ORG, owner, tech, writeKey } from "../../test-helpers"
import { loadVisibleScope } from "../visible"
import { visitsCreate } from "../visits/office"
import { invoicesSend } from "./handlers"
import { countPastDueInvoices } from "./past-due"
import { invoicesRows } from "./rows"

vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe: vi.fn() }))

// The rail's past-due number is a count of its own (`countPastDueInvoices`), so this holds it to the Invoices list: the list's Past due tile and the count are
// the same number for an admin and for a tech, through every state an invoice can be in.

const NOW = "2027-05-07T20:00:00Z"
let db: TestDb
let n = 0
const nextDay = () => new Date(Date.UTC(2027, 5, 1 + n++ + Math.floor(n / 5) * 2)).toISOString().slice(0, 10)
const bill = async (price: number, customerId = "c100") => {
  const v = await callApi(ctxFor(db, writeKey, NOW), visitsCreate, { customerId, kind: "repair", scheduledOn: nextDay(), price })
  await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
  const inv = await callApi(ctxFor(db, writeKey, NOW), invoicesSend, { jobId: v.jobId })
  return { v, inv }
}
const set = (id: string, v: Partial<typeof s.invoice.$inferInsert>) => db.update(s.invoice).set(v).where(eq(s.invoice.id, id))

async function both(p: Parameters<typeof ctxFor>[1], now = NOW) {
  const tile = (await callApi(ctxFor(db, p, now), invoicesRows, { limit: 1 })).totals.pastDue.count
  const ctx = ctxFor(db, p, now)
  await loadVisibleScope(ctx)
  return { tile, count: await countPastDueInvoices(ctx) }
}
const agree = async (p: Parameters<typeof ctxFor>[1], k: number, now = NOW) => expect(await both(p, now)).toEqual({ tile: k, count: k })

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.customer).set({ email: "dana@example.com" }).where(eq(s.customer.id, "c100"))
  await db.insert(s.person).values({ id: "person_tech_pd", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
})
afterAll(() => db.close())

describe("the past-due count equals the Invoices list's Past due tile", () => {
  it("is zero with no invoice past due", async () => {
    await bill(145)
    await agree(owner, 0)
    await agree(tech, 0)
  })

  it("counts only invoices past their due day that are neither paid nor canceled", async () => {
    const late = await bill(120)
    await set(late.inv.id, { sentOn: "2027-04-01", dueOn: "2027-04-15" })
    const late2 = await bill(80)
    await set(late2.inv.id, { sentOn: "2027-04-01", dueOn: "2027-05-06" })
    // due today is not past due yet
    const dueToday = await bill(70)
    await set(dueToday.inv.id, { dueOn: "2027-05-07" })
    // late but paid, late but canceled, late and paid then fully refunded: none is past due
    const paid = await bill(95)
    const [pay] = await db.insert(s.charge).values({ organizationId: ORG, jobId: paid.v.jobId, customerId: "c100", attempt: 1, amount: 95, method: "card_now", status: "succeeded", paidOn: "2027-05-07" }).returning()
    await set(paid.inv.id, { dueOn: "2027-04-15", paidOn: "2027-05-07", paymentId: pay!.id })
    const voided = await bill(60)
    await set(voided.inv.id, { dueOn: "2027-04-15", cancelledAt: new Date("2027-05-02T12:00:00Z") })
    const refunded = await bill(50)
    const [p2] = await db.insert(s.charge).values({ organizationId: ORG, jobId: refunded.v.jobId, customerId: "c100", attempt: 1, amount: 50, method: "card_now", status: "succeeded", paidOn: "2027-05-07" }).returning()
    await db.insert(s.charge).values({ organizationId: ORG, jobId: refunded.v.jobId, customerId: "c100", attempt: 1, amount: -50, method: "card_now", status: "succeeded", paidOn: "2027-05-07", refundsPaymentId: p2!.id })
    await set(refunded.inv.id, { dueOn: "2027-04-15", paidOn: "2027-05-07", paymentId: p2!.id })

    await agree(owner, 2)
    await agree(adminKey, 2)
    // the day after its due day, the one due today is past due too
    await agree(owner, 3, "2027-05-08T20:00:00Z")
    // the rule the list reads row by row, said once more for every invoice in the database
    const all = await db.select().from(s.invoice).where(eq(s.invoice.organizationId, ORG))
    expect(all.filter((i) => invoiceListStatus(i, "2027-05-07", null) === "past-due").length).toBe(2)
  })

  it("a tech counts only the invoices of their own jobs", async () => {
    await agree(tech, 0)
    const mine = await bill(110)
    await set(mine.inv.id, { sentOn: "2027-04-01", dueOn: "2027-04-20" })
    await db.update(s.visit).set({ personId: "person_tech_pd" }).where(eq(s.visit.id, mine.v.id))
    await agree(tech, 1)
    await agree(owner, 3)
  })
})
