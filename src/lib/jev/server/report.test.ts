// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { loadJevReport } from "./report"

const NOW = new Date("2027-04-23T15:00:00Z")
const RYAN = "person_truck-1"
const at = (iso: string) => new Date(iso)

let db: TestDb
let visits: (typeof s.visit.$inferSelect)[]

beforeAll(async () => {
  db = await apiDb()
  await db.update(s.visit).set({ createdAt: at("2027-01-05T12:00:00Z"), scheduledOn: null, startTime: null, personId: null }).where(ne(s.visit.organizationId, ""))
  const all = await db.select().from(s.visit).where(eq(s.visit.organizationId, ORG))
  visits = [...new Map(all.map((v) => [v.propertyId, v])).values()].slice(0, 3)
})
afterAll(() => db.close())

const row = (over: Partial<typeof s.jevSuggestion.$inferInsert>) => ({
  organizationId: ORG, runId: "run", question: "day", mode: "shadow", model: "m", answered: true, ruleDay: "2027-05-04", ruleStart: "09:30", rulePersonId: RYAN, ruleAdded: 20, ms: 900, createdAt: at("2027-04-20T12:00:00Z"), ...over,
})

describe("loadJevReport", () => {
  it("is empty with nothing logged", async () => {
    expect(await loadJevReport(db, ORG, NOW)).toMatchObject({ questions: 0, rows: [], spentUsd: 0, capUsd: 5 })
  })
  it("reads what was booked from the visits, and this month's spend", async () => {
    const [asked, booked, never] = visits
    await db.update(s.visit).set({ scheduledOn: "2027-05-05", startTime: "11:00", personId: RYAN }).where(eq(s.visit.id, asked!.id))
    await db.update(s.visit).set({ scheduledOn: "2027-05-04", startTime: "09:30", personId: RYAN, createdAt: at("2027-04-21T13:00:00Z") }).where(eq(s.visit.id, booked!.id))
    // made too long after the question to be its answer
    await db.update(s.visit).set({ scheduledOn: "2027-05-04", startTime: "09:30", personId: RYAN, createdAt: at("2027-04-21T15:00:00Z") }).where(eq(s.visit.id, never!.id))
    await db.insert(s.jevSuggestion).values([
      row({ runId: "a", visitId: asked!.id, jevDay: "2027-05-05", jevStart: "11:00", jevPersonId: RYAN, jevAdded: 5 }),
      row({ runId: "b", question: "time", propertyId: booked!.propertyId, createdAt: at("2027-04-21T12:00:00Z") }),
      row({ runId: "c", question: "time", propertyId: never!.propertyId, createdAt: at("2027-04-21T12:00:00Z") }),
      row({ runId: "d", question: "time", createdAt: at("2027-04-22T12:00:00Z") }),
      row({ runId: "old", createdAt: at("2026-12-01T12:00:00Z") }),
    ])
    await db.insert(s.providerUsage).values({ organizationId: ORG, product: "jev", month: "2027-04", used: 12_000, stopAt: 50_000 })
    const out = await loadJevReport(db, ORG, NOW)
    expect(out.people[RYAN]).toBe("Ryan")
    expect(out).toMatchObject({ questions: 4, tookJev: 1, differed: 1, minutesSaved: 15, spentUsd: 1.2, capUsd: 5 })
    const chosen = Object.fromEntries(out.rows.map((r) => [r.runId, r.chosen]))
    expect(chosen).toEqual({ a: { day: "2027-05-05", start: "11:00", personId: RYAN }, b: { day: "2027-05-04", start: "09:30", personId: RYAN }, c: null, d: null })
    expect(await loadJevReport(db, "another-org", NOW)).toMatchObject({ questions: 0, spentUsd: 0 })
  })
  it("counts a waiting visit once, as its newest asking", async () => {
    const [asked] = visits
    await db.insert(s.jevSuggestion).values([row({ runId: "again", visitId: asked!.id, createdAt: at("2027-04-22T18:00:00Z") })])
    const out = await loadJevReport(db, ORG, NOW)
    expect(out.rows.map((r) => r.runId)).not.toContain("a")
    expect(out).toMatchObject({ questions: 4, differed: 0, agreed: 4 })
  })
  it("counts a New job address once a day, and a town with no address every time", async () => {
    const [, booked] = visits
    await db.insert(s.jevSuggestion).values([
      row({ runId: "b2", question: "time", propertyId: booked!.propertyId, createdAt: at("2027-04-21T12:05:00Z") }),
      row({ runId: "d2", question: "time", createdAt: at("2027-04-22T12:05:00Z") }),
    ])
    const ids = (await loadJevReport(db, ORG, NOW)).rows.map((r) => r.runId)
    expect(ids).toContain("b2")
    expect(ids).not.toContain("b")
    expect(ids).toEqual(expect.arrayContaining(["d", "d2"]))
  })
})
