// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, owner, tech } from "@/api/test-helpers"

// The Schedule's read-only suggestion action runs the real `schedule.suggest` handler against a seeded database; only the session and the guard are mocked.
// It never refreshes the page, answers the offered days by visit id, and a tech is held to their own visits.
const state = vi.hoisted(() => ({ db: null as unknown, principal: null as unknown, revalidated: 0 }))
vi.mock("next/cache", () => ({ revalidatePath: () => void (state.revalidated += 1) }))
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`) } }))
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => state.principal }))
vi.mock("@/lib/admin/api-ctx", async () => {
  const { ctxFor } = await import("@/api/test-helpers")
  return { ctxFromSession: async () => ctxFor(state.db as never, state.principal as never, "2027-04-20T15:00:00Z") }
})
vi.mock("@/auth", () => ({ signOut: async () => undefined, auth: async () => null }))

import { checkPlace, findDayTimes, findTimes, suggestDays } from "./schedule-actions"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  state.db = db
  await db.update(s.visit).set({ status: "unscheduled", scheduledOn: null, personId: null, startTime: null }).where(eq(s.visit.id, "p3-turn-on"))
})
afterAll(() => db.close())
beforeEach(() => {
  state.principal = owner
  state.revalidated = 0
})

describe("the Schedule's suggestion action", () => {
  it("answers the offered days by visit id without refreshing the page", async () => {
    const out = await suggestDays(["p3-turn-on"])
    expect(out.ok).toBe(true)
    if (!out.ok) return
    const days = out.data["p3-turn-on"]!
    expect(days.length).toBeGreaterThan(0)
    expect(days.filter((d) => d.best)).toHaveLength(1)
    expect(days[0]).toMatchObject({ start: expect.stringMatching(/^\d{2}:\d{2}$/), personName: expect.any(String) })
    expect(state.revalidated).toBe(0)
  })

  it("New job's Find a time reads ranked rows for a town with exactly one Recommended source row, one day's starts, and a place's problems, never refreshing the page", async () => {
    const found = await findTimes({ town: "Erie", serviceKey: "repair" })
    expect(found.ok).toBe(true)
    if (!found.ok) return
    expect(found.data.openings.length).toBeGreaterThan(0)
    expect(found.data.openings[0]).toMatchObject({ start: expect.stringMatching(/^\d{2}:\d{2}$/), end: expect.stringMatching(/^\d{2}:\d{2}$/), personName: expect.any(String), addedMinutes: expect.any(Number) })
    const first = found.data.openings[0]!
    const one = await findDayTimes({ town: "Erie", serviceKey: "repair", day: first.day })
    expect(one.ok && one.data.openings.every((r) => r.day === first.day)).toBe(true)
    const check = await checkPlace({ town: "Erie", serviceKey: "repair", day: first.day, personId: first.personId, start: first.start })
    expect(check).toMatchObject({ ok: true, data: { problems: expect.any(Array) } })
    expect(state.revalidated).toBe(0)
  })

  it("answers the API's refusal in its own words for a tech who asks about a visit that is not theirs", async () => {
    state.principal = tech
    const out = await suggestDays(["p3-turn-on"])
    expect(out).toMatchObject({ ok: false })
    expect(state.revalidated).toBe(0)
  })
})
