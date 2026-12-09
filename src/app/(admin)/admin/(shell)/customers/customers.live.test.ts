// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { invoicesSend } from "@/api/v1/invoices/handlers"
import { visitsCreate } from "@/api/v1/visits/office"
import { apiDb, ctxFor, owner, tech, writeKey } from "@/api/test-helpers"

// The Customer page on a real (test) database: the loader reads through the API's own handlers as the signed-in person, and Edit runs `customers.update`.
// Only the session and the guard are mocked.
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

import { updateCustomerDetails } from "../customer-actions"
import { loadCustomerPage } from "./load"

const NOW = "2027-05-07T20:00:00Z"
let db: TestDb
const ctx = () => ctxFor(db, state.principal as never, NOW)

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  state.db = db
  await db.update(s.customer).set({ email: "dana@example.com", phone: "(970) 555-0123" }).where(eq(s.customer.id, "c100"))
  const [org] = await db.select().from(s.organization)
  await db.insert(s.person).values({ id: "person_tech_page", organizationId: org!.id, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
})
afterAll(() => db.close())
beforeEach(() => {
  state.principal = owner
})

describe("the customer page's loader", () => {
  it("reads one customer with their jobs, an invoice that is out and their story", async () => {
    const v = await callApi(ctxFor(db, writeKey, NOW), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-06-01", price: 145 })
    await db.update(s.visit).set({ status: "completed", completedOn: "2027-05-07" }).where(eq(s.visit.id, v.id))
    const inv = await callApi(ctxFor(db, writeKey, NOW), invoicesSend, { jobId: v.jobId })
    const load = (await loadCustomerPage(ctx(), "c100", { tech: false }))!
    expect(load.page.id).toBe("c100")
    expect(load.page.name.length).toBeGreaterThan(0)
    expect(load.page.jobs.some((j) => j.id === v.jobId)).toBe(true)
    expect(load.page.openInvoice).toMatchObject({ id: inv.id, number: inv.number })
    expect(load.page.billing.invoices.map((i) => i.id)).toContain(inv.id)
    expect(load.page.unpaid).toMatch(/^\$\d/)
    expect(load.data.clients.some((c) => c.id === "c100")).toBe(true)
  })

  it("answers nothing for a customer that is not there", async () => {
    expect(await loadCustomerPage(ctx(), "c-nope", { tech: false })).toBeNull()
  })

  it("holds a tech to their own customers: another's reads as not there", async () => {
    state.principal = tech
    expect(await loadCustomerPage(ctx(), "c100", { tech: true })).toBeNull()
  })

  it("gives a tech the page without money for a customer they have a visit for", async () => {
    const v = await callApi(ctxFor(db, writeKey, NOW), visitsCreate, { customerId: "c121", kind: "repair", scheduledOn: "2027-06-02", price: 60 })
    await db.update(s.visit).set({ personId: "person_tech_page" }).where(eq(s.visit.id, v.id))
    state.principal = tech
    const load = (await loadCustomerPage(ctx(), "c121", { tech: true }))!
    expect(load.page.id).toBe("c121")
    expect(load.page.billing.invoices).toEqual([])
    expect(load.page.billing.payments).toEqual([])
    expect(load.page.unpaid).toBeUndefined()
  })
})

describe("Edit", () => {
  it("changes the name and email through customers.update and says so in the story", async () => {
    expect(await updateCustomerDetails("c100", { name: "Dana Q Whitfield", phone: "", email: "dana.w@example.com" })).toEqual({ ok: true, data: undefined })
    const [row] = await db.select().from(s.customer).where(eq(s.customer.id, "c100"))
    expect(row).toMatchObject({ firstName: "Dana", lastName: "Q Whitfield", email: "dana.w@example.com" })
    const load = (await loadCustomerPage(ctx(), "c100", { tech: false }))!
    expect(load.page.name).toBe("Dana Q Whitfield")
    expect(load.page.notes.some((l) => /name|email/i.test(l.what))).toBe(true)
  })

  it("is refused for a tech, in the API's words", async () => {
    state.principal = tech
    expect((await updateCustomerDetails("c100", { name: "Dana Whitfield", phone: "", email: "" })).ok).toBe(false)
  })
})
