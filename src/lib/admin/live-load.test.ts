// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { appendFileSync } from "node:fs"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ctxFor, ORG, owner, tech } from "@/api/test-helpers"
import { loadJobCredit } from "@/lib/money/credit"
import { windowTold } from "@/lib/portal/window-told"
import { getLiveAdminData } from "./live"
import { getLiveAdminDataPaged } from "./live-paged.test-helpers"

// The admin's data load is ONE composed read: the same `AdminData` as the paged walk it replaced (frozen in `live-paged.test-helpers.ts`),
// for an admin and for a tech, in a number of database round trips that does not grow with the number of rows.

const TECH_PERSON = "person_tech_load"
let db: TestDb
let made = 0

/** `n` more customers, each with a property, a job (every other one a Season Pass), a visit (every third the tech's), a line, two messages and a note. */
async function grow(n: number) {
  const from = made
  made += n
  const idx = Array.from({ length: n }, (_, k) => from + k)
  // distinct, whole-millisecond times: the paged walk's cursor is a millisecond, so rows made in one statement (one microsecond) would be cut at a page's edge
  const at = (i: number) => new Date(Date.UTC(2027, 3, 1, 12, 0, 0, i))
  const day = (i: number) => `2027-05-${String((i % 27) + 1).padStart(2, "0")}`
  await db.insert(s.customer).values(idx.map((i) => ({ id: `lc${i}`, organizationId: ORG, firstName: `First${i}`, lastName: `Last${i}`, email: `c${i}@example.com`, phone: i % 4 ? "(970) 555-0100" : null, createdAt: at(i) })))
  await db.insert(s.property).values(idx.map((i) => ({ id: `lpr${i}`, organizationId: ORG, customerId: `lc${i}`, address: `${i} Elm St`, town: "Erie" as const, zones: 6, gateCode: `g${i}`, accessNote: i % 2 ? "Side gate" : null, createdAt: at(i) })))
  await db.insert(s.job).values(idx.map((i) => ({ id: `lj${i}`, organizationId: ORG, customerId: `lc${i}`, propertyId: `lpr${i}`, source: "office" as const, soldOn: "2027-04-01", ...(i % 2 ? { season: 2027, passNumber: `TH-LOAD-${i}` } : {}), createdAt: at(i) })))
  await db.insert(s.visit).values(idx.map((i) => ({
    id: `lv${i}`, organizationId: ORG, jobId: `lj${i}`, customerId: `lc${i}`, propertyId: `lpr${i}`, kind: i % 2 ? ("turn-on" as const) : ("repair" as const),
    ...(i % 5 ? { status: "scheduled" as const, scheduledOn: day(i), personId: i % 3 === 0 ? TECH_PERSON : "person_truck-1" } : {}), createdAt: at(i),
  })))
  await db.insert(s.lineItem).values(idx.map((i) => ({ id: `ll${i}`, organizationId: ORG, jobId: `lj${i}`, visitId: `lv${i}`, name: i % 2 ? "Spring turn-on" : "Repair", quantity: 1, unitPrice: 145, createdAt: at(i) })))
  await db.insert(s.messageLog).values(idx.flatMap((i) => [
    { organizationId: ORG, customerId: `lc${i}`, visitId: `lv${i}`, channel: "sms" as const, kind: "date-set", key: `set-lv${i}`, to: "+19705550100", body: `Day set ${i}`, status: "sent" as const, createdAt: at(2 * i) },
    // a day-before row for some visits' present day (the window is told), and one for another day (it is not)
    { organizationId: ORG, customerId: `lc${i}`, visitId: `lv${i}`, channel: "sms" as const, kind: "day-before", key: `lv${i}-${i % 2 ? day(i) : "2027-01-01"}`, to: "+19705550100", body: `Tomorrow ${i}`, status: "sent" as const, createdAt: at(2 * i + 1) },
  ]))
  await db.insert(s.event).values(idx.filter((i) => i % 4 === 0).map((i) => ({ organizationId: ORG, about: "visit", aboutId: `lv${i}`, customerId: `lc${i}`, jobId: `lj${i}`, visitId: `lv${i}`, kind: "note", detail: { text: `Note ${i}` }, who: owner.email, at: at(i) })))
  await db.insert(s.settingsChange).values(idx.filter((i) => i % 2 === 0).map((i) => ({ organizationId: ORG, byEmail: owner.email, field: `field ${i}`, fromValue: "a", toValue: "b", at: at(i), createdAt: at(i) })))
}

/** How many times the database was asked while `run` ran (every statement the driver sends is one HTTPS round trip on Neon). `SHOW_QUERIES=<file>` writes them out. */
async function counted<T>(run: () => Promise<T>): Promise<{ out: T; queries: number }> {
  const client = (db as unknown as { $client: { query: (...args: unknown[]) => unknown } }).$client
  const spy = vi.spyOn(client, "query")
  try {
    const out = await run()
    if (process.env.SHOW_QUERIES) appendFileSync(process.env.SHOW_QUERIES, `--- ${spy.mock.calls.length}\n${spy.mock.calls.map((c) => String(c[0]).replace(/\s+/g, " ").slice(0, 130)).join("\n")}\n`)
    return { out, queries: spy.mock.calls.length }
  } finally {
    spy.mockRestore()
  }
}

const admin = () => ctxFor(db, owner)
const asTech = () => ctxFor(db, tech)

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.insert(s.person).values({ id: TECH_PERSON, organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
  // a payment on a job as a whole (an invoice paid on the pay page), an invoice message and a job-level payment row: the credit and invoice paths
  await grow(130)
  await db.insert(s.invoice).values({ id: "inv_load", organizationId: ORG, jobId: "lj0", customerId: "lc0", number: "INV-LOAD-1", amount: 145, tax: 0, total: 145, sentOn: "2027-04-02", dueOn: "2027-04-16", paidOn: "2027-04-03", lines: [{ name: "Repair", quantity: 1, unitPrice: 145, taxable: false, visitId: "lv0" }] } as never)
  await db.insert(s.charge).values({ organizationId: ORG, jobId: "lj0", customerId: "lc0", amount: 145, method: "card_now", status: "succeeded", paidOn: "2027-04-03" } as never)
  await db.insert(s.messageLog).values({ organizationId: ORG, customerId: "lc0", channel: "email", kind: "invoice", key: "invoice-inv_load", to: "c0@example.com", body: "Invoice", status: "sent", createdAt: new Date("2027-04-02T12:00:00.000Z") })
  await db.update(s.visit).set({ status: "completed", completedOn: "2027-04-02" }).where(eq(s.visit.id, "lv0"))
}, 120_000)
afterAll(() => db.close())

describe("getLiveAdminData, one composed read", () => {
  const counts: Record<string, number> = {}

  it("answers what the paged walk answered, for an admin and for a tech (lists longer than a page)", async () => {
    const [was, is] = [await counted(() => getLiveAdminDataPaged(admin())), await counted(() => getLiveAdminData(admin()))]
    expect(is.out.clients.length).toBeGreaterThan(130)
    // the fixture reaches the branches that matter: an invoice message with its job, a visit paid through its job, a told window
    expect(is.out.messages.some((m) => m.jobId === "lj0")).toBe(true)
    expect((await loadJobCredit(db, ORG, ["lj0"])).has("lv0")).toBe(true)
    expect([...(await windowTold(db, ORG, [{ id: "lv1", scheduledOn: "2027-05-02" }, { id: "lv2", scheduledOn: "2027-05-03" }]))]).toEqual(["lv1"])
    expect(is.out).toEqual(was.out)
    expect(JSON.stringify(is.out)).toBe(JSON.stringify(was.out))
    const [techWas, techIs] = [await counted(() => getLiveAdminDataPaged(asTech())), await counted(() => getLiveAdminData(asTech()))]
    // the tech has visits of their own, and far fewer than the office sees
    expect(techIs.out.ownCustomerIds!.length).toBeGreaterThan(20)
    expect(techIs.out.clients.length).toBeLessThan(is.out.clients.length)
    expect(techIs.out).toEqual(techWas.out)
    expect(JSON.stringify(techIs.out)).toBe(JSON.stringify(techWas.out))
    Object.assign(counts, { adminPagedSmall: was.queries, adminSmall: is.queries, techPagedSmall: techWas.queries, techSmall: techIs.queries })
  }, 120_000)

  it("still answers the same with 900 more of everything (past the id-list limit of every follow-up read), in the same number of round trips", async () => {
    await grow(900)
    const [was, is] = [await counted(() => getLiveAdminDataPaged(admin())), await counted(() => getLiveAdminData(admin()))]
    expect(is.out.clients.length).toBeGreaterThan(1030)
    expect(is.out.passes.length).toBeGreaterThan(500)
    expect(JSON.stringify(is.out)).toBe(JSON.stringify(was.out))
    const [techWas, techIs] = [await counted(() => getLiveAdminDataPaged(asTech())), await counted(() => getLiveAdminData(asTech()))]
    expect(JSON.stringify(techIs.out)).toBe(JSON.stringify(techWas.out))
    Object.assign(counts, { adminPagedLarge: was.queries, adminLarge: is.queries, techPagedLarge: techWas.queries, techLarge: techIs.queries })
    if (process.env.SHOW_QUERIES) appendFileSync(process.env.SHOW_QUERIES, `counts ${JSON.stringify(counts)}\n`)
    // the budget: a fixed number of round trips, whatever the row count
    expect(counts.adminLarge).toBe(counts.adminSmall)
    expect(counts.techLarge).toBe(counts.techSmall)
    expect(counts.adminLarge).toBeLessThanOrEqual(ADMIN_BUDGET)
    expect(counts.techLarge).toBeLessThanOrEqual(TECH_BUDGET)
    // and the paged walk grew with the rows
    expect(counts.adminPagedLarge).toBeGreaterThan(counts.adminPagedSmall!)
  }, 240_000)

  it("leaves one api_call row for the load", async () => {
    await db.delete(s.apiCall)
    await getLiveAdminData(admin())
    const rows = await db.select({ method: s.apiCall.method, path: s.apiCall.path, status: s.apiCall.status, principalId: s.apiCall.principalId }).from(s.apiCall)
    expect(rows).toEqual([{ method: "GET", path: "/admin/data", status: 200, principalId: owner.id }])
  }, 60_000)
})

/** The most round trips one load may make: raise these only with a reason, and never because a table grew. */
const ADMIN_BUDGET = 52
const TECH_BUDGET = 52
