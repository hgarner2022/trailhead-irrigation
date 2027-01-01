// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, ORG, readKey, writeKey } from "../../test-helpers"
import { scheduleCheck, scheduleFindTime } from "./find"

/**
 * schedule.findTime and schedule.check on Ryan's April (docs/plans/2026-11-18-scheduling-engine-design.md, section 4.3), shifted to the dates the fixture's turn-on
 * opens (Mon Apr 26 2027), as offers.test.ts does: one person, 12:00 to 18:00; the booked visits sit on real rows.
 */
const NOW = "2027-04-23T15:00:00Z"
const RYAN = "person_truck-1"
const MON = "2027-04-26"
const TUE = "2027-04-27"
const WED = "2027-04-28"
const TARGET = "p3-turn-on"
const BRIGGS = { lat: 40.0503, lng: -105.0498 }
const SERVICE = "turn-on-8"

let db: TestDb
let streetOf: Record<string, string>
const office = () => ctxFor(db, writeKey, NOW)
const read = () => ctxFor(db, readKey, NOW)

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.person).set({ hoursStart: "12:00", hoursEnd: "18:00" }).where(eq(s.person.id, RYAN))
  await db.update(s.person).set({ truck: null }).where(eq(s.person.id, "person_truck-2"))
  await db.delete(s.jobberVisit).where(eq(s.jobberVisit.isBlock, true))
  const [target] = await db.select().from(s.visit).where(eq(s.visit.id, TARGET))
  await db.update(s.visit).set({ status: "cancelled" }).where(and(eq(s.visit.organizationId, ORG), ne(s.visit.id, TARGET)))
  await db.update(s.visit).set({ status: "unscheduled", scheduledOn: null, personId: null, startTime: null, durationMinutes: null }).where(eq(s.visit.id, TARGET))
  await db.update(s.property).set({ town: "Erie", ...BRIGGS }).where(eq(s.property.id, target!.propertyId))
  const rows = await db.select({ id: s.visit.id, propertyId: s.visit.propertyId }).from(s.visit).where(and(eq(s.visit.organizationId, ORG), ne(s.visit.propertyId, target!.propertyId)))
  const seen = new Set<string>()
  const distinct = rows.filter((r) => (seen.has(r.propertyId) ? false : (seen.add(r.propertyId), true))).slice(0, 3)
  expect(distinct).toHaveLength(3)
  // Tuesday: three Erie turn-ons at 12:00, 1:30 and 3:00 pm
  const booking = [
    { day: TUE, start: "12:00", at: { lat: 40.0495, lng: -105.051 } },
    { day: TUE, start: "13:30", at: { lat: 40.051, lng: -105.048 } },
    { day: TUE, start: "15:00", at: { lat: 40.05, lng: -105.0495 } },
  ] as const
  streetOf = {}
  for (const [i, b] of booking.entries()) {
    const r = distinct[i]!
    await db.update(s.property).set({ town: "Erie", lat: b.at.lat, lng: b.at.lng }).where(eq(s.property.id, r.propertyId))
    await db.update(s.visit).set({ status: "scheduled", personId: RYAN, scheduledOn: b.day, startTime: b.start, durationMinutes: 60, kind: "turn-on" }).where(eq(s.visit.id, r.id))
    const [row] = await db.select({ jobId: s.visit.jobId }).from(s.visit).where(eq(s.visit.id, r.id))
    await db.update(s.job).set({ season: null }).where(eq(s.job.id, row!.jobId))
    const [p] = await db.select({ address: s.property.address }).from(s.property).where(eq(s.property.id, r.propertyId))
    streetOf[b.start] = p!.address.split(",")[0]!.trim()
  }
})
afterAll(() => db.close())

describe("schedule.findTime", () => {
  it("lists at most six rows with day, start, end, person, added minutes, score and the neighbour line; exactly one is recommended and is first", async () => {
    const out = await callApi(read(), scheduleFindTime, { serviceKey: SERVICE, town: "Erie", ...BRIGGS, day: MON })
    expect(out.rows).toHaveLength(6)
    expect(out.rows.filter((r) => r.recommended)).toHaveLength(1)
    expect(out.rows[0]).toMatchObject({ id: out.recommendedId, day: MON, personId: RYAN, personName: "Ryan Garner", forced: false, conflicts: [] })
    expect(out.rows[0]!.end > out.rows[0]!.start).toBe(true)
    expect(out.estimated).toBe(true)
    const scores = out.rows.map((r) => r.score)
    expect(scores).toEqual([...scores].sort((a, b) => a - b))
    // Tuesday's late starts sit next to Erie stops: the office's neighbour line says so
    const wide = await callApi(read(), scheduleFindTime, { serviceKey: SERVICE, town: "Erie", ...BRIGGS, day: MON, limit: 12, sort: "soonest" })
    expect(wide.rows.find((r) => r.day === TUE)?.nextTo).toBe("Next to another Erie visit.")
  })

  it("sorts three ways, and caps the list at twelve", async () => {
    const q = { serviceKey: SERVICE, town: "Longmont" as const, day: MON, limit: 12 }
    const rec = await callApi(read(), scheduleFindTime, { ...q, sort: "recommended" })
    const soon = await callApi(read(), scheduleFindTime, { ...q, sort: "soonest" })
    const drive = await callApi(read(), scheduleFindTime, { ...q, sort: "driving" })
    expect(rec.rows).toHaveLength(12)
    expect(soon.rows[0]!.day).toBe(MON)
    const added = drive.rows.map((r) => r.addedMinutes)
    expect(added).toEqual([...added].sort((a, b) => a - b))
    expect(drive.leastDrivingId).toBe(drive.rows[0]!.id)
    expect(soon.soonestId).toBe(soon.rows[0]!.id)
    // a Longmont address: the empty Monday costs the round trip from Erie, so the recommended row is not the soonest
    expect(rec.rows[0]!.id).not.toBe(soon.rows[0]!.id)
    await expect(callApi(read(), scheduleFindTime, { ...q, limit: 13 })).rejects.toMatchObject({ code: "invalid" })
  })

  it("takes a property by id and a person: only that person's times; the office may list today", async () => {
    const [target] = await db.select({ propertyId: s.visit.propertyId }).from(s.visit).where(eq(s.visit.id, TARGET))
    const out = await callApi(office(), scheduleFindTime, { serviceKey: SERVICE, propertyId: target!.propertyId, personId: RYAN, day: "2027-04-23" })
    expect(out.rows.every((r) => r.personId === RYAN)).toBe(true)
    // the customer's own rule starts tomorrow; the office's list starts on the day asked for (Friday Apr 23)
    expect(out.rows[0]!.day).toBe("2027-04-23")
    await expect(callApi(read(), scheduleFindTime, { serviceKey: SERVICE, propertyId: "nope" })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(read(), scheduleFindTime, { serviceKey: SERVICE, town: "Erie", personId: "nobody" })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(read(), scheduleFindTime, { serviceKey: SERVICE })).rejects.toMatchObject({ code: "invalid" })
  })

  it("'Show all times' adds the cheapest rule-breaking time of each day with the first problem in the engine's words", async () => {
    const out = await callApi(read(), scheduleFindTime, { serviceKey: SERVICE, town: "Erie", ...BRIGGS, day: MON, includeForced: "true", limit: 12 })
    const forced = out.rows.filter((r) => r.forced)
    expect(forced.length).toBeGreaterThan(0)
    expect(out.rows.slice(0, out.rows.length - forced.length).every((r) => !r.forced)).toBe(true)
    const words = Object.fromEntries(forced.map((r) => [r.day, r.conflicts[0]!.words]))
    expect(words["2027-05-01"]).toBe("Ryan does not work that day.")
    expect(words[MON]).toBe("Ryan starts at 12:00 pm.")
    for (const r of forced) expect(r.conflicts).toHaveLength(1)
  })

  it("never writes anything", async () => {
    const before = JSON.stringify([await db.select().from(s.visit), await db.select().from(s.slotHold)])
    await callApi(read(), scheduleFindTime, { serviceKey: SERVICE, town: "Erie", day: MON, includeForced: "true" })
    await callApi(read(), scheduleCheck, { kind: "turn-on", town: "Erie", personId: RYAN, day: TUE, start: "12:30" })
    expect(JSON.stringify([await db.select().from(s.visit), await db.select().from(s.slotHold)])).toBe(before)
  })
})

describe("schedule.check", () => {
  const check = (input: Record<string, unknown>) => callApi(read(), scheduleCheck, { kind: "turn-on", town: "Erie", personId: RYAN, day: TUE, ...input })

  it("a clean time reports nothing and the minutes it adds", async () => {
    const out = await check({ day: MON, start: "12:00", ...BRIGGS })
    expect(out).toMatchObject({ ok: true, hard: [], soft: [], estimated: true })
  })

  it("an overlap names the street and the time: 'Ryan has <street> at 12:00 pm.'", async () => {
    const out = await check({ start: "12:30", durationMinutes: 60 })
    expect(out.ok).toBe(false)
    expect(out.soft).toEqual([{ rule: "overlap", words: `Ryan has ${streetOf["12:00"]} at 12:00 pm.` }])
  })

  it("not enough room for the drive, outside the hours, not a working day, outside the bookable dates", async () => {
    expect((await check({ start: "16:05", durationMinutes: 30 })).soft.map((c) => c.words)).toEqual([`Needs 10 minutes after ${streetOf["15:00"]}; there are 5.`])
    expect((await check({ day: MON, start: "17:30", durationMinutes: 60 })).soft.map((c) => c.words)).toEqual(["Ryan works until 6:00 pm."])
    expect((await check({ day: "2027-04-24", start: "12:00" })).soft.map((c) => c.words)).toEqual(["Ryan does not work that day."])
    // the fixture's turn-on opens Apr 15: a day before it names the service and its opening
    const early = await check({ serviceKey: SERVICE, day: "2027-03-01", start: "12:00" })
    expect(early.soft.some((c) => c.rule === "bookable-dates")).toBe(true)
  })

  it("a visit that is done cannot be placed, a person off the schedule cannot be forced, and a customer's visit inside 24 hours says so", async () => {
    await db.update(s.visit).set({ status: "completed" }).where(eq(s.visit.id, TARGET))
    expect((await check({ visitId: TARGET, day: MON, start: "12:00" })).hard).toEqual([{ rule: "visit-closed", words: "This visit is complete." }])
    await db.update(s.visit).set({ status: "scheduled", scheduledOn: WED, personId: RYAN, startTime: "12:00", durationMinutes: 60 }).where(eq(s.visit.id, TARGET))
    // Today is Fri Apr 23; the visit's day Wed Apr 28 is outside 24 hours, a move to Sat Apr 24 is inside
    expect((await check({ visitId: TARGET, day: WED, start: "12:00" })).soft).toEqual([])
    const inside = await check({ visitId: TARGET, day: "2027-04-24", start: "12:00" })
    expect(inside.soft.map((c) => c.rule)).toContain("within-24-hours")
    const off = await check({ personId: "person_truck-2", day: MON, start: "12:00" })
    expect(off.hard).toEqual([{ rule: "person-off-schedule", words: "Tech Two is not on the schedule." }])
    await db.update(s.visit).set({ status: "unscheduled", scheduledOn: null, personId: null, startTime: null, durationMinutes: null }).where(eq(s.visit.id, TARGET))
  })

  it("is the office's: a customer reaches neither handler", async () => {
    const { customerPerson } = await import("../../test-helpers")
    const customer = ctxFor(db, customerPerson("some-customer"), NOW)
    await expect(callApi(customer, scheduleCheck, { kind: "turn-on", town: "Erie", personId: RYAN, day: TUE })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(customer, scheduleFindTime, { serviceKey: SERVICE, town: "Erie" })).rejects.toMatchObject({ code: "forbidden" })
  })
})
