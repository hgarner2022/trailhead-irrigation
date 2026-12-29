// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ctxFor, ORG, owner, tech } from "@/api/test-helpers"

// The Efficiency report on a real (test) database: the loader reads through `reports.efficiency` as the signed-in person; only the session and
// the guard are mocked. What is held here: which visits and which scheduling records count, and that a tech gets none of it.
const state = vi.hoisted(() => ({ db: null as unknown, principal: null as unknown }))
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`) } }))
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => state.principal }))
vi.mock("@/lib/admin/api-ctx", async () => {
  const { ctxFor: make } = await import("@/api/test-helpers")
  return { ctxFromSession: async () => make(state.db as never, state.principal as never, NOW) }
})

import { loadEfficiency } from "./load"
import EfficiencyReportPage from "./efficiency/page"

const NOW = "2027-06-10T20:00:00Z"
let db: TestDb
const ctx = () => ctxFor(db, state.principal as never, NOW)

beforeAll(async () => {
  db = await apiDb()
  state.db = db
})
afterAll(() => db.close())
beforeEach(() => {
  state.principal = owner
})

describe("Efficiency on real data", () => {
  it("counts the app's visits with a person before today and the newest record of each customer booking", async () => {
    // the seeded visits are put aside, so the days here are only the ones made below
    await db.update(s.visit).set({ status: "cancelled" })
    const [person] = await db.select().from(s.person).limit(1)
    const [property] = await db.select().from(s.property).where(eq(s.property.customerId, "c100"))
    const [job] = await db.insert(s.job).values({ organizationId: ORG, customerId: "c100", propertyId: property!.id, source: "office", soldOn: "2027-05-01" }).returning()
    const make = async (scheduledOn: string, over: Partial<typeof s.visit.$inferInsert> = {}) =>
      (await db.insert(s.visit).values({ organizationId: ORG, jobId: job!.id, customerId: "c100", propertyId: property!.id, kind: "repair", status: "scheduled", personId: person!.id, scheduledOn, startTime: "09:00", durationMinutes: 45, ...over }).returning())[0]!
    // Monday June 7 and Tuesday June 8, 2027
    const a = await make("2027-06-07")
    const b = await make("2027-06-07", { startTime: "11:00", status: "completed", completedOn: "2027-06-07" })
    const c = await make("2027-06-08", { status: "not-closed" })
    const canceled = await make("2027-06-07", { status: "cancelled" })
    await make("2027-06-07", { status: "skipped" })
    await make("2027-06-07", { personId: null })
    await make("2027-06-10")
    const record = (visitId: string, who: string, at: string, detail: Record<string, unknown>, kind = "visit.scheduled") =>
      db.insert(s.event).values({ organizationId: ORG, about: "visit", aboutId: visitId, visitId, customerId: "c100", jobId: job!.id, kind, who, at: new Date(at), detail })
    const took = { recommended: { day: "2027-06-07", start: "09:00" }, tookRecommended: true }
    const passed = { recommended: { day: "2027-06-07", start: "09:00" }, tookRecommended: false }
    await record(a.id, "customer", "2027-05-01T10:00:00Z", passed)
    await record(a.id, "customer", "2027-05-02T10:00:00Z", took, "visit.moved")
    // the office's own move says nothing about what a customer took, however new
    await record(a.id, owner.email, "2027-05-03T10:00:00Z", passed, "visit.moved")
    await record(b.id, "system", "2027-05-01T10:00:00Z", passed)
    // no record of what was recommended: left out
    await record(c.id, "customer", "2027-05-01T10:00:00Z", { recommended: null, tookRecommended: false })
    await record(canceled.id, "customer", "2027-05-01T10:00:00Z", took)

    const facts = await loadEfficiency(ctx())
    expect(facts.days.map((d) => [d.day, d.personId, d.visits.length])).toEqual([["2027-06-07", person!.id, 2], ["2027-06-08", person!.id, 1]])
    expect(facts.days[0]!.visits).toEqual([{ minutes: 45, town: property!.town }, { minutes: 45, town: property!.town }])
    expect(facts.days[0]!.driveMinutes).toBeGreaterThanOrEqual(0)
    expect(facts.firstDay).toBe("2027-06-07")
    expect([...facts.bookings].sort((x, y) => Number(x.tookRecommended) - Number(y.tookRecommended))).toEqual([{ day: "2027-06-07", tookRecommended: false }, { day: "2027-06-07", tookRecommended: true }])
    await expect(EfficiencyReportPage()).resolves.toBeTruthy()
  })

  it("is an admin's: a tech is sent Home and the handler refuses them", async () => {
    state.principal = tech
    await expect(EfficiencyReportPage()).rejects.toThrow("redirect:/admin")
    await expect(loadEfficiency(ctx())).rejects.toThrow()
  })
})
