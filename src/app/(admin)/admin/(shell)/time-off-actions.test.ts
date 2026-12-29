// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq, isNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, owner, tech } from "@/api/test-helpers"

// People's Time off actions run the real handlers against a seeded database; only the session and the guard are mocked.
const state = vi.hoisted(() => ({ db: null as unknown, principal: null as unknown, revalidated: 0 }))
vi.mock("next/cache", () => ({ revalidatePath: () => void (state.revalidated += 1) }))
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`) } }))
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => state.principal }))
vi.mock("@/lib/admin/api-ctx", async () => {
  const { ctxFor } = await import("@/api/test-helpers")
  return { ctxFromSession: async () => ctxFor(state.db as never, state.principal as never, "2027-04-23T15:00:00Z") }
})
vi.mock("@/auth", () => ({ signOut: async () => undefined, auth: async () => null }))

import { addTimeOff, removeTimeOff } from "./time-off-actions"

const RYAN = "person_truck-1"
const SECOND = "person_truck-2"
const value = (over: Partial<Parameters<typeof addTimeOff>[0]> = {}) => ({ personId: RYAN, allDay: true, from: "2027-04-26", to: "2027-04-27", startTime: "12:00", endTime: "14:00", note: "", ...over })

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  state.db = db
  await db.update(s.person).set({ email: tech.email, role: "tech" }).where(eq(s.person.id, RYAN))
})
afterAll(() => db.close())
beforeEach(() => {
  state.principal = owner
  state.revalidated = 0
})

describe("the Time off actions", () => {
  it("add makes one row a day, refreshes the pages and answers the visits inside; remove takes one day away", async () => {
    const out = await addTimeOff(value({ note: "  Dentist  " }))
    expect(out).toEqual({ ok: true, data: { visitsInside: expect.any(Array) } })
    expect(state.revalidated).toBe(1)
    const rows = await db.select().from(s.timeOff).where(isNull(s.timeOff.removedAt))
    expect(rows.map((r) => [r.personId, r.fromDay, r.startTime, r.note])).toEqual([[RYAN, "2027-04-26", null, "Dentist"], [RYAN, "2027-04-27", null, "Dentist"]])
    expect(await removeTimeOff(rows[0]!.id)).toEqual({ ok: true, data: undefined })
    expect((await db.select().from(s.timeOff).where(isNull(s.timeOff.removedAt))).map((r) => r.id)).toEqual([rows[1]!.id])
    await removeTimeOff(rows[1]!.id)
  })

  it("sends the hours only when the day is not all day", async () => {
    await addTimeOff(value({ allDay: false, to: "2027-04-26" }))
    const [row] = await db.select().from(s.timeOff).where(isNull(s.timeOff.removedAt))
    expect(row).toMatchObject({ startTime: "12:00", endTime: "14:00" })
    await removeTimeOff(row!.id)
  })

  it("answers the API's words for a refusal, and a tech adds only their own", async () => {
    expect(await addTimeOff(value({ allDay: false, from: "2027-04-26", to: "2027-04-26", startTime: "15:00", endTime: "14:00" }))).toEqual({ ok: false, message: "The end is before the start." })
    state.principal = tech
    expect((await addTimeOff(value({ to: "2027-04-26" }))).ok).toBe(true)
    expect(await addTimeOff(value({ personId: SECOND }))).toMatchObject({ ok: false })
    const mine = await db.select().from(s.timeOff).where(isNull(s.timeOff.removedAt))
    expect(mine.map((r) => r.personId)).toEqual([RYAN])
  })
})
