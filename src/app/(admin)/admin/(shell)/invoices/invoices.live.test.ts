// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { invoicesSend } from "@/api/v1/invoices/handlers"
import { visitsCreate } from "@/api/v1/visits/office"
import { apiDb, ctxFor, owner, tech, writeKey } from "@/api/test-helpers"

// The Invoices list and the invoice page on a real (test) database: the loaders read through the API's own handlers and the actions run them as the
// signed-in person. Only the session and the guard are mocked.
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

import { REMINDED_TODAY } from "@/app/(admin)/admin/_screens/invoices/invoices-model"
import { cancelInvoice, pastDueInvoices, recordInvoicePayment, remindInvoice } from "../invoice-actions"
import { loadInvoiceList, loadInvoicePage } from "./load"

const NOW = "2027-05-07T20:00:00Z"
let db: TestDb
let n = 0
const nextDay = () => new Date(Date.UTC(2027, 5, 1 + n++ + Math.floor(n / 5) * 2)).toISOString().slice(0, 10)
const ctx = () => ctxFor(db, state.principal as never, NOW)
const bill = async (price: number) => {
  const v = await callApi(ctxFor(db, writeKey, NOW), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: nextDay(), price })
  await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
  return { v, inv: await callApi(ctxFor(db, writeKey, NOW), invoicesSend, { jobId: v.jobId }) }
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

describe("the Invoices list", () => {
  it("reads every row with the four tiles, past due first", async () => {
    const a = await bill(145)
    const b = await bill(120)
    await db.update(s.invoice).set({ sentOn: "2027-04-01", dueOn: "2027-04-15" }).where(eq(s.invoice.id, b.inv.id))
    const { rows, totals } = await loadInvoiceList(ctx())
    const mine = rows.filter((r) => [a.inv.id, b.inv.id].includes(r.id))
    expect(mine.map((r) => r.status)).toEqual(["past-due", "sent"])
    expect(totals.unpaid.total).toBeGreaterThanOrEqual(265)
    expect((await pastDueInvoices())).toEqual({ ok: true, data: totals.pastDue.count })
  })
})

describe("the invoice page", () => {
  it("is one invoice with its customer, lines, totals and story, and Remind works once a day", async () => {
    const { inv } = await bill(145)
    const page = (await loadInvoicePage(ctx(), inv.id, { tech: false }))!
    expect(page).toMatchObject({ id: inv.id, number: inv.number, status: "sent", amount: "$145", unpaid: "$145", balance: 145, canRemind: true, canCancel: true, canCollect: true, remindedToday: false })
    expect(page.customer.first.length).toBeGreaterThan(0)
    expect(page.lines[0]).toMatchObject({ name: "Sprinkler repair", amount: "$145" })
    expect(page.totals.map((t) => t[0])).toEqual(["Subtotal", "Tax", "Total", "Paid", "Unpaid"])
    expect(page.notes.some((l) => /invoice/i.test(l.what))).toBe(true)

    expect(await remindInvoice(inv.id, inv.number)).toEqual({ ok: true, data: undefined })
    const again = await remindInvoice(inv.id, inv.number)
    expect(again).toEqual({ ok: false, message: REMINDED_TODAY })
    const after = (await loadInvoicePage(ctx(), inv.id, { tech: false }))!
    expect(after.remindedToday).toBe(true)
    expect(after.messages.some((m) => m.kind === "invoice-reminder")).toBe(true)
  })

  it("is paid once a check is recorded, with the payment row under it and nothing left to collect", async () => {
    const { v, inv } = await bill(145)
    expect(await recordInvoicePayment(v.jobId, { method: "check", amount: 145, reference: "2210" })).toEqual({ ok: true, data: undefined })
    const page = (await loadInvoicePage(ctx(), inv.id, { tech: false }))!
    expect(page).toMatchObject({ status: "paid", unpaid: "$0", canRemind: false, canCancel: false, canCollect: false })
    expect(page.paidOn?.label).toMatch(/check$/)
    expect(page.payments).toHaveLength(1)
    expect(page.payments[0]).toMatchObject({ method: "check", amount: "$145", reference: "2210" })
    expect(page.totals.find((t) => t[0] === "Paid")?.[1]).toBe("$145")
    // the list reads it Paid too
    expect((await loadInvoiceList(ctx())).rows.find((r) => r.id === inv.id)?.status).toBe("paid")
  })

  it("is canceled by an admin and stays on record", async () => {
    const { inv } = await bill(95)
    expect(await cancelInvoice(inv.id)).toEqual({ ok: true, data: undefined })
    const page = (await loadInvoicePage(ctx(), inv.id, { tech: false }))!
    expect(page).toMatchObject({ status: "canceled", unpaid: "$0", canRemind: false, canCancel: false })
  })

  it("answers nothing for an invoice that is not there", async () => {
    expect(await loadInvoicePage(ctx(), "inv-nope", { tech: false })).toBeNull()
  })

  it("holds a tech to what the API allows: no Remind and no Cancel offered, and the actions are refused", async () => {
    const { inv } = await bill(60)
    const asTech = (await loadInvoicePage(ctx(), inv.id, { tech: true }))!
    expect(asTech).toMatchObject({ canRemind: false, canCancel: false })
    state.principal = tech
    expect((await remindInvoice(inv.id, inv.number)).ok).toBe(false)
    expect((await cancelInvoice(inv.id)).ok).toBe(false)
  })
})
