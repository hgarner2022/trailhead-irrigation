// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { invoicesSend } from "@/api/v1/invoices/handlers"
import { paymentsRecord, paymentsRefund } from "@/api/v1/payments/handlers"
import { visitsCreate } from "@/api/v1/visits/office"
import { apiDb, ctxFor, owner, tech, writeKey } from "@/api/test-helpers"

// The Reports pages on a real (test) database: the loaders read through the API's own handlers as the signed-in person. Only the session and
// the guard are mocked. What is held here: Aged receivables is the same facts as the Invoices list's tiles and Home's rows, Revenue is the
// same money the admin data's month totals read, and a tech gets none of it.
const state = vi.hoisted(() => ({ db: null as unknown, principal: null as unknown }))
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }))
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`) } }))
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => state.principal }))
vi.mock("@/lib/admin/api-ctx", async () => {
  const { ctxFor: make } = await import("@/api/test-helpers")
  return { ctxFromSession: async () => make(state.db as never, state.principal as never, NOW) }
})
vi.mock("@/lib/queue/drain-after", () => ({ drainAfter: () => undefined }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe: vi.fn() }))

import { bandTotals, owedRows, owedTotals } from "@/app/(admin)/admin/_screens/design/reports/aging"
import { moneyByMonth } from "@/app/(admin)/admin/_screens/design/reports/revenue-report-model"
import { getLiveAdminData } from "@/lib/admin/live"
import { loadInvoiceList } from "../invoices/load"
import { loadContacts, loadRevenue, loadUnpaid } from "./load"
import ReportsPage from "./page"
import AgedReceivablesPage from "./aged-receivables/page"
import RevenueReportPage from "./revenue/page"

const NOW = "2027-06-10T20:00:00Z"
const TODAY = "2027-06-10"
let db: TestDb
let n = 0
const ctx = () => ctxFor(db, state.principal as never, NOW)
const write = () => ctxFor(db, writeKey, NOW)
/** a repair, complete on `completedOn`, for the seeded customer */
const done = async (price: number, completedOn = "2027-06-08") => {
  const v = await callApi(write(), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: `2027-07-${String(10 + n++).padStart(2, "0")}`, price, confirm: true })
  await db.update(s.visit).set({ status: "completed", completedOn }).where(eq(s.visit.id, v.id))
  return v
}

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  state.db = db
  await db.update(s.customer).set({ email: "dana@example.com", phone: "(970) 555-0123" }).where(eq(s.customer.id, "c100"))
})
afterAll(() => db.close())
beforeEach(() => {
  state.principal = owner
})

describe("Aged receivables on real data", () => {
  it("is every invoice that is out and every complete, unpaid job with no invoice, and equals the Invoices tiles and Home's rows", async () => {
    const sent = await done(145)
    const invoiceSent = await callApi(write(), invoicesSend, { jobId: sent.jobId })
    const late = await done(120)
    const invoiceLate = await callApi(write(), invoicesSend, { jobId: late.jobId })
    await db.update(s.invoice).set({ sentOn: "2027-03-01", dueOn: "2027-03-15" }).where(eq(s.invoice.id, invoiceLate.id))
    const noInvoice = await done(95)
    const paid = await done(60)
    await callApi(write(), paymentsRecord, { jobId: paid.jobId, visitId: paid.id, amount: 60, method: "cash" })

    const { unpaid, today } = await loadUnpaid(ctx())
    expect(today).toBe(TODAY)
    const rows = owedRows(unpaid, today)
    const mine = (jobId: string) => rows.filter((r) => r.jobId === jobId)
    expect(mine(sent.jobId)).toMatchObject([{ amount: 145, days: 0, band: "not-due", invoice: { id: invoiceSent.id, number: invoiceSent.number }, customerId: "c100" }])
    expect(mine(late.jobId)).toMatchObject([{ amount: 120, days: 87, band: "over-60", invoice: { id: invoiceLate.id } }])
    expect(mine(noInvoice.jobId)).toMatchObject([{ amount: 95, days: 0, band: "not-due", service: "Sprinkler repair", cardFailed: false }])
    expect(mine(noInvoice.jobId)[0]).not.toHaveProperty("invoice")
    expect(mine(paid.jobId)).toEqual([])

    // the Invoices list's tiles: the invoices here are the invoices there, to the dollar and the count
    const { totals } = await loadInvoiceList(ctx())
    const invoices = rows.filter((r) => r.invoice)
    expect({ total: invoices.reduce((sum, r) => sum + r.amount, 0), count: invoices.length }).toEqual(totals.unpaid)
    expect(owedTotals(rows).pastDue).toEqual(totals.pastDue)
    const bands = bandTotals(rows)
    expect(bands["1-30"].total + bands["31-60"].total + bands["over-60"].total).toBe(totals.pastDue.total)

    // Home's rows: every unpaid job and every past due invoice Home asks about is in the report, at the same dollars
    const home = (await getLiveAdminData(ctx())).attention
    const owed = home.filter((a) => a.kind === "owed" || a.kind === "charge-not-pressed")
    expect(owed.some((a) => a.jobId === noInvoice.jobId)).toBe(true)
    for (const a of owed) expect(rows.filter((r) => !r.invoice && r.jobId === a.jobId), a.message).toHaveLength(1)
    expect(home.find((a) => a.jobId === noInvoice.jobId)!.message).toMatch(/\$95 unpaid$/)
    const overdue = home.filter((a) => a.kind === "overdue")
    expect(overdue.map((a) => a.invoiceId).sort()).toEqual(rows.filter((r) => r.days > 0).map((r) => r.invoice!.id).sort())

    // how to reach who owes, for the words of a confirmation
    expect((await loadContacts(ctx(), unpaid)).c100).toEqual({ first: expect.any(String), channel: "text", phone: "(970) 555-0123", email: "dana@example.com" })
  })
})

describe("Work beside an open invoice", () => {
  it("is in Aged receivables once it is complete, and not before", async () => {
    const first = await done(145)
    const invoice = await callApi(write(), invoicesSend, { jobId: first.jobId })
    const second = await callApi(write(), visitsCreate, { jobId: first.jobId, kind: "repair", scheduledOn: "2027-08-02", price: 95, confirm: true })
    const rowsNow = async () => {
      const { unpaid, today } = await loadUnpaid(ctx())
      return owedRows(unpaid, today).filter((r) => r.jobId === first.jobId)
    }
    expect((await rowsNow()).map((r) => r.amount)).toEqual([145])
    await db.update(s.visit).set({ status: "completed", completedOn: "2027-06-09" }).where(eq(s.visit.id, second.id))
    const rows = await rowsNow()
    expect(rows.map((r) => r.amount).sort((a, b) => a - b)).toEqual([95, 145])
    expect(rows.find((r) => r.amount === 145)).toMatchObject({ invoice: { id: invoice.id } })
    expect(rows.find((r) => r.amount === 95)).toMatchObject({ completedOn: "2027-06-09" })
  })
})

describe("Revenue on real data", () => {
  it("counts a payment the day it is paid and a refund the day it went back, and is the money the month totals read", async () => {
    const before = await loadRevenue(ctx())
    const v = await done(200)
    const payment = await callApi(write(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 200, method: "check", paidOn: "2027-05-20" })
    await callApi(ctxFor(db, owner, NOW), paymentsRefund, { paymentId: payment.id, amount: 50 })
    await db.insert(s.jobberInvoice).values([
      { id: "ji-r1", organizationId: owner.organizationId, total: 300, status: "paid", issuedAt: new Date("2026-05-15T18:00:00Z") },
      { id: "ji-r2", organizationId: owner.organizationId, total: 80, status: "paid", issuedAt: new Date("2027-05-02T03:00:00Z") },
      { id: "ji-r3", organizationId: owner.organizationId, total: 999, status: "unpaid", issuedAt: new Date("2027-05-10T18:00:00Z") },
    ])
    const facts = await loadRevenue(ctx())
    expect(facts.payments.length).toBe(before.payments.length + 2)
    expect(facts.payments).toEqual(expect.arrayContaining([{ paidOn: "2027-05-20", amount: 200, method: "check" }, { paidOn: TODAY, amount: -50, method: "check" }]))
    expect(facts.payments.map((p) => p.paidOn)).toEqual([...facts.payments.map((p) => p.paidOn)].sort())
    // Jobber's paid invoices by the Mountain month each was issued: 3 am UTC on May 2 is May 1 in Colorado; an unpaid one is not money
    expect(facts.jobber["2026-05"]).toBe((before.jobber["2026-05"] ?? 0) + 300)
    expect(facts.jobber["2027-05"]).toBe((before.jobber["2027-05"] ?? 0) + 80)
    expect(facts.appStart).toBe(facts.payments[0]!.paidOn)

    // the admin data's month totals are the same reader: every month's revenue is the report's net, the two kinds added and labelled
    const data = await getLiveAdminData(ctx())
    const months = moneyByMonth(facts, { from: "2026-01-01", to: TODAY }, TODAY)
    for (const m of data.monthTotals) expect(months.find((r) => r.key === `${m.year}-${String(m.month).padStart(2, "0")}`)?.net ?? 0, `${m.year}-${m.month}`).toBe(m.revenue)
    const may = months.find((r) => r.key === "2027-05")!
    expect(may.source).toBe(facts.appStart! <= "2027-05-31" ? "both" : "jobber")
  })

  it("is an admin's: a tech is sent Home by every page (the API refuses one too: the tech-scope sweep holds `reports.revenue` closed)", async () => {
    state.principal = tech
    for (const page of [ReportsPage, RevenueReportPage, AgedReceivablesPage]) await expect(page()).rejects.toThrow("redirect:/admin")
    state.principal = owner
    const home = await ReportsPage()
    expect(home.props).toMatchObject({ today: TODAY, reports: ["revenue", "aged-receivables", "products-services", "season-pass", "efficiency", "quotes"] })
    expect((await RevenueReportPage()).props.today).toBe(TODAY)
    expect(Object.keys((await AgedReceivablesPage()).props.live.actions).sort()).toEqual(["cancel", "record", "remind"])
  })
})
