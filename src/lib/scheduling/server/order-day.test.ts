// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq, inArray } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb } from "@/api/test-helpers"
import { orderDay } from "./order-day"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

describe("orderDay", () => {
  it("stores stop order and start times from the person's day start (9:00 by default), each visit after the one before it, the unlocated one last", async () => {
    const visits = (await db.select().from(s.visit).where(eq(s.visit.status, "unscheduled"))).filter((v) => v.kind === "blowout").slice(0, 4)
    expect(visits).toHaveLength(4)
    const [a, b, c, d] = visits as [typeof visits[number], ...typeof visits]
    const points: Record<string, [number | null, number | null]> = { [a.id]: [40.05, -105.05], [b.id]: [40.0, -105.0], [c.id]: [40.02, -105.02], [d.id]: [null, null] }
    for (const v of visits) {
      await db.update(s.property).set({ town: "Erie", lat: points[v.id]![0], lng: points[v.id]![1] }).where(eq(s.property.id, v.propertyId))
      await db.update(s.visit).set({ status: "scheduled", personId: "person_truck-1", scheduledOn: "2027-10-05", durationMinutes: 30 }).where(eq(s.visit.id, v.id))
    }
    const order = await orderDay(db, { personId: "person_truck-1", day: "2027-10-05" })
    expect(order).toHaveLength(4)
    expect(order.at(-1)).toBe(d.id)
    const stored = await db.select().from(s.visit).where(inArray(s.visit.id, order))
    const by = new Map(stored.map((v) => [v.id, v]))
    expect(order.map((id) => by.get(id)!.stopOrder)).toEqual([1, 2, 3, 4])
    expect(order.map((id) => by.get(id)!.startTime)).toEqual(["09:00", "09:30", "10:00", "10:30"])
    // the person's own hours are the one truth: a day that starts at 7:30 stacks from 7:30
    await db.update(s.person).set({ hoursStart: "07:30" }).where(eq(s.person.id, "person_truck-1"))
    try {
      const again = await orderDay(db, { personId: "person_truck-1", day: "2027-10-05" })
      const restored = new Map((await db.select().from(s.visit).where(inArray(s.visit.id, again))).map((v) => [v.id, v]))
      expect(again.map((id) => restored.get(id)!.startTime)).toEqual(["07:30", "08:00", "08:30", "09:00"])
    } finally {
      await db.update(s.person).set({ hoursStart: null }).where(eq(s.person.id, "person_truck-1"))
    }
  })

  it("gives a one-off job's visit a stop order and leaves its time alone: none stays none, a time it has stays", async () => {
    const [job] = await db.select().from(s.job).where(eq(s.job.id, (await db.select().from(s.visit).where(eq(s.visit.kind, "blowout")))[0]!.jobId))
    const [pass] = await db.select().from(s.visit).where(eq(s.visit.jobId, job!.id))
    const mk = async (id: string, startTime: string | null) => {
      const [j] = await db.insert(s.job).values({ organizationId: pass!.organizationId, customerId: pass!.customerId, propertyId: pass!.propertyId, source: "office", soldOn: "2027-10-01" }).returning()
      await db.insert(s.visit).values({ id, organizationId: pass!.organizationId, jobId: j!.id, customerId: pass!.customerId, propertyId: pass!.propertyId, kind: "repair", status: "scheduled", personId: "person_truck-2", scheduledOn: "2027-10-07", startTime, durationMinutes: 60 })
    }
    await mk("oo-any", null)
    await mk("oo-timed", "13:00")
    const order = await orderDay(db, { personId: "person_truck-2", day: "2027-10-07" })
    expect([...order].sort()).toEqual(["oo-any", "oo-timed"])
    const stored = await db.select().from(s.visit).where(inArray(s.visit.id, order))
    const by = new Map(stored.map((v) => [v.id, v]))
    expect(by.get("oo-any")).toMatchObject({ startTime: null, stopOrder: expect.any(Number) })
    expect(by.get("oo-timed")).toMatchObject({ startTime: "13:00", stopOrder: expect.any(Number) })
  })

  it("leaves a Season Pass visit's chosen time alone (its placement event recorded it) and stacks the others after it", async () => {
    const visits = (await db.select().from(s.visit).where(eq(s.visit.status, "unscheduled"))).filter((v) => v.kind === "blowout").slice(0, 2)
    const [a, b] = visits as [typeof visits[number], typeof visits[number]]
    for (const v of [a, b]) {
      await db.update(s.property).set({ town: "Erie", lat: 40.0 + (v === a ? 0.01 : 0.02), lng: -105.0 }).where(eq(s.property.id, v.propertyId))
      await db.update(s.visit).set({ status: "scheduled", personId: "person_truck-2", scheduledOn: "2027-10-12", durationMinutes: 30, startTime: null }).where(eq(s.visit.id, v.id))
    }
    // a was placed by the office at 13:00: its time is a chosen one, recorded on the placement event
    await db.update(s.visit).set({ startTime: "13:00" }).where(eq(s.visit.id, a.id))
    await db.insert(s.event).values({ organizationId: a.organizationId, about: "visit", aboutId: a.id, customerId: a.customerId, jobId: a.jobId, visitId: a.id, kind: "visit.moved", detail: { day: "2027-10-12", startTime: "13:00" }, who: "ryan@example.com" })
    const order = await orderDay(db, { personId: "person_truck-2", day: "2027-10-12" })
    const by = new Map((await db.select().from(s.visit).where(inArray(s.visit.id, order))).map((v) => [v.id, v]))
    expect(by.get(a.id)).toMatchObject({ startTime: "13:00", stopOrder: expect.any(Number) })
    // b has no chosen time: it is the stack's estimate, never earlier than the person's day start and never inside a's time
    expect(by.get(b.id)!.startTime).toMatch(/^\d{2}:\d{2}$/)
    expect(by.get(b.id)!.startTime).not.toBe("13:00")
  })

  it("leaves a day with nothing on it alone", async () => {
    expect(await orderDay(db, { personId: "person_truck-2", day: "2027-10-06" })).toEqual([])
  })
})
