// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, readKey } from "../../test-helpers"
import { scheduleCheck, scheduleFindTime } from "./find"

// Today, the clock, one row per person-day and a customer as the place. The fixture's people work Monday to Friday; Ryan 12:00 to 18:00.
let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.person).set({ hoursStart: "12:00", hoursEnd: "18:00" }).where(eq(s.person.id, "person_truck-1"))
  await db.update(s.person).set({ truck: null }).where(eq(s.person.id, "person_truck-2"))
})
afterAll(() => db.close())

// Fri Apr 23 2027, 15:10 Mountain (MDT is UTC-6)
const AT = "2027-04-23T21:10:00Z"
const TODAY = "2027-04-23"
const at = (now: string) => ctxFor(db, readKey, now)

describe("schedule.findTime on today", () => {
  it("lists today for the office but never a start that has passed (the next half hour after now is the first)", async () => {
    const out = await callApi(at(AT), scheduleFindTime, { serviceKey: "turn-on-8", town: "Erie", day: TODAY, oneDay: "true", personId: "person_truck-1" })
    expect(out.rows.length).toBeGreaterThan(0)
    expect(out.rows[0]).toMatchObject({ day: TODAY, start: "15:30" })
    expect(out.rows.every((r) => r.start >= "15:30")).toBe(true)
    // an hour earlier the afternoon is whole
    const earlier = await callApi(at("2027-04-23T15:00:00Z"), scheduleFindTime, { serviceKey: "turn-on-8", town: "Erie", day: TODAY, oneDay: "true", personId: "person_truck-1" })
    expect(earlier.rows[0]!.start).toBe("12:00")
  })

  it("six default rows are six different person-days", async () => {
    const out = await callApi(at(AT), scheduleFindTime, { serviceKey: "turn-on-8", town: "Erie", day: TODAY })
    const keys = out.rows.map((r) => `${r.day}|${r.personId}`)
    expect(keys).toHaveLength(6)
    expect(new Set(keys).size).toBe(6)
    expect(out.rows.filter((r) => r.recommended)).toHaveLength(1)
  })

  it("a customer is a place: their first property", async () => {
    const [v] = await db.select({ customerId: s.visit.customerId, propertyId: s.visit.propertyId }).from(s.visit).limit(1)
    const byCustomer = await callApi(at(AT), scheduleFindTime, { serviceKey: "turn-on-8", customerId: v!.customerId, day: TODAY })
    expect(byCustomer.rows.length).toBeGreaterThan(0)
    await expect(callApi(at(AT), scheduleFindTime, { serviceKey: "turn-on-8", customerId: "nope" })).rejects.toMatchObject({ code: "not_found" })
  })

  it("schedule.check says a start that has passed has passed", async () => {
    const out = await callApi(at(AT), scheduleCheck, { kind: "turn-on", town: "Erie", personId: "person_truck-1", day: TODAY, start: "15:00" })
    expect(out.soft.map((c) => c.words)).toContain("That time has passed.")
    const fine = await callApi(at(AT), scheduleCheck, { kind: "turn-on", town: "Erie", personId: "person_truck-1", day: TODAY, start: "15:30" })
    expect(fine.soft.map((c) => c.rule)).not.toContain("time-passed")
  })
})
