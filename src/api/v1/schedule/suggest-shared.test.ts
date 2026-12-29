// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, asc, eq, isNotNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { TOWN_CENTRES } from "@/components/blocks/day-map-helpers"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, ORG, readKey } from "../../test-helpers"
import { scheduleSlots } from "./handlers"
import { scheduleSuggest } from "./suggest"

/**
 * `schedule.suggest` over a season's worklist reads the organization's schedule ONCE and answers what it always answered.
 *
 * The frozen answer below was recorded from the code as it stood before the inputs were shared (one full reload of people, booked visits, holds, blocks,
 * time off and settings per visit, twice for a visit with a Preference); the refactor must give the same days, starts, people and marks. The round-trip
 * budgets hold the shape: a fixed part for the request and nothing per visit.
 */
const NOW = "2027-04-12T15:00:00Z" // Monday, April 12: the turn-on's dates open Thursday
const RYAN = "person_truck-1"
const TECH = "person_truck-2"
const visitor: PublicPrincipal = { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] }

let db: TestDb
let ids: string[]
const office = () => ctxFor(db, readKey, NOW)

/** Every statement the database is sent while `run` works: one HTTPS round trip each on Neon's HTTP driver. */
async function roundTrips<T>(run: () => Promise<T>): Promise<{ out: T; n: number }> {
  const spy = vi.spyOn(db.$client, "query")
  try {
    const out = await run()
    return { out, n: spy.mock.calls.length }
  } finally {
    spy.mockRestore()
  }
}

const short = (id: string) => (id === RYAN ? "ryan" : id === TECH ? "tech" : id)
const lineOf = (v: { id: string; days: { day: string; start: string; end: string; personId: string; added: number; best: boolean; outsidePreference?: boolean }[] }) =>
  `${v.id}: ${v.days.map((d) => `${d.day} ${d.start}-${d.end} ${short(d.personId)} +${d.added}${d.best ? " best" : ""}${d.outsidePreference ? " outside" : ""}`).join(" | ") || "none"}`

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.delete(s.jobberVisit).where(eq(s.jobberVisit.isBlock, true))
  // every yard gets its own point near its town's centre, so added drive differs from yard to yard
  const yards = await db.select({ id: s.property.id, town: s.property.town }).from(s.property).where(eq(s.property.organizationId, ORG)).orderBy(asc(s.property.id))
  for (const [i, y] of yards.entries()) {
    const [lng, lat] = TOWN_CENTRES[y.town]
    await db.update(s.property).set({ lat: lat + ((i % 5) - 2) * 0.004, lng: lng + ((i % 3) - 1) * 0.005 }).where(eq(s.property.id, y.id))
  }
  // six one-off repairs beside the Season Pass visits: four waiting for a day, two booked at a time
  const [job] = await db.select().from(s.job).where(and(eq(s.job.organizationId, ORG), isNotNull(s.job.soldOn))).orderBy(asc(s.job.id)).limit(1)
  const [visit] = await db.select().from(s.visit).where(eq(s.visit.jobId, job!.id)).orderBy(asc(s.visit.id)).limit(1)
  const booked = [
    { personId: RYAN, scheduledOn: "2027-04-20", startTime: "10:00" },
    { personId: TECH, scheduledOn: "2027-05-04", startTime: "13:00" },
  ]
  for (let n = 0; n < 6; n++) {
    await db.insert(s.job).values({ ...job!, id: `job_oneoff_${n}`, season: null, passNumber: null, legacyPassId: null })
    const on = booked[n - 4]
    await db.insert(s.visit).values({ ...visit!, id: `oneoff-${n}`, jobId: `job_oneoff_${n}`, propertyId: yards[(n * 3) % yards.length]!.id, kind: "repair", preference: null, status: on ? "scheduled" : "unscheduled", personId: on?.personId ?? null, scheduledOn: on?.scheduledOn ?? null, startTime: on?.startTime ?? null, durationMinutes: on ? 60 : null })
  }
  // busy time of every kind the rule reads
  await db.insert(s.timeOff).values([
    { organizationId: ORG, personId: RYAN, fromDay: "2027-04-16", toDay: "2027-04-16", createdBy: "test" },
    { organizationId: ORG, personId: TECH, fromDay: "2027-05-03", toDay: "2027-05-03", startTime: "12:00", endTime: "15:00", createdBy: "test" },
  ])
  await db.insert(s.slotHold).values({ organizationId: ORG, personId: RYAN, day: "2027-04-19", startTime: "09:00", minutes: 60, holder: "ip:9.9.9.9", bookingKey: "someone-else", kind: "repair", expiresAt: new Date("2027-04-12T15:08:00Z") })
  await db.insert(s.jobberVisit).values({ id: `feed:${TECH}:evt-1`, organizationId: ORG, title: "Busy", isBlock: true, startAt: new Date("2027-04-22T15:00:00Z"), endAt: new Date("2027-04-22T19:00:00Z") })
  // the worklist: a booked one-off that may be moved, then every sold visit that waits for a day
  const waiting = await db
    .select({ id: s.visit.id })
    .from(s.visit)
    .innerJoin(s.job, eq(s.job.id, s.visit.jobId))
    .where(and(eq(s.visit.organizationId, ORG), eq(s.visit.status, "unscheduled"), isNotNull(s.job.soldOn)))
    .orderBy(asc(s.visit.id))
  ids = ["oneoff-4", ...waiting.map((v) => v.id)].slice(0, 30)
})
afterAll(() => db.close())

describe("schedule.suggest over a season's worklist", () => {
  it("answers exactly what it answered before the inputs were shared", async () => {
    expect(ids).toHaveLength(30)
    const out = await callApi(office(), scheduleSuggest, { visitIds: ids })
    expect(out.visits.map(lineOf)).toMatchInlineSnapshot(`
      [
        "oneoff-4: 2027-04-13 09:00-10:00 ryan +28.5 best | 2027-04-14 09:00-10:00 ryan +28.5 | 2027-04-15 09:00-10:00 ryan +28.5 | 2027-04-16 09:00-10:00 tech +28.5 | 2027-04-17 09:00-10:00 tech +28.5",
        "oneoff-0: 2027-04-13 10:30-11:30 ryan +3.8 best | 2027-04-14 09:00-10:00 ryan +3.8 | 2027-04-15 09:00-10:00 ryan +3.8 | 2027-04-16 09:00-10:00 tech +3.8 | 2027-04-17 09:00-10:00 tech +3.8",
        "oneoff-1: 2027-04-13 12:00-13:00 ryan +2.4 best | 2027-04-14 09:00-10:00 ryan +2.4 | 2027-04-15 09:00-10:00 ryan +2.4 | 2027-04-16 09:00-10:00 tech +2.4 | 2027-04-17 09:00-10:00 tech +2.4",
        "oneoff-2: 2027-04-13 13:30-14:30 ryan +44.3 best | 2027-04-14 09:00-10:00 ryan +44.3 | 2027-04-15 09:00-10:00 ryan +44.3 | 2027-04-16 09:00-10:00 tech +44.3 | 2027-04-17 09:00-10:00 tech +44.3",
        "oneoff-3: 2027-04-13 15:00-16:00 ryan +54.7 best | 2027-04-14 09:00-10:00 ryan +54.7 | 2027-04-15 09:00-10:00 ryan +54.7 | 2027-04-16 09:00-10:00 tech +54.7 | 2027-04-17 09:00-10:00 tech +54.7",
        "p1-blowout: 2027-10-08 09:00-09:30 ryan +1.7 best | 2027-10-09 09:00-09:30 tech +1.7 | 2027-10-11 09:00-09:30 ryan +1.7 | 2027-10-12 09:00-09:30 ryan +1.7 | 2027-10-13 09:00-09:30 ryan +1.7",
        "p1-inspection: 2027-07-01 09:00-10:30 ryan +1.7 best | 2027-07-02 09:00-10:30 ryan +1.7 | 2027-07-03 09:00-10:30 tech +1.7 | 2027-07-05 09:00-10:30 ryan +1.7 | 2027-07-06 09:00-10:30 ryan +1.7",
        "p10-blowout: 2027-10-08 10:15-10:45 ryan +29.7 best | 2027-10-09 09:00-09:30 tech +61.1 | 2027-10-11 09:00-09:30 ryan +61.1 | 2027-10-12 09:00-09:30 ryan +61.1 | 2027-10-13 09:00-09:30 ryan +61.1",
        "p10-inspection: 2027-07-01 11:00-12:30 ryan +61.1 best | 2027-07-02 09:00-10:30 ryan +61.1 | 2027-07-03 09:00-10:30 tech +61.1 | 2027-07-05 09:00-10:30 ryan +61.1 | 2027-07-06 09:00-10:30 ryan +61.1",
        "p10-turn-on: 2027-04-15 09:00-10:30 ryan +61.1 | 2027-04-16 09:00-10:30 tech +61.1 | 2027-04-17 09:00-10:30 tech +61.1 | 2027-04-19 10:30-12:00 ryan +0 best | 2027-04-20 11:30-13:00 ryan +17.8",
        "p11-blowout: 2027-10-08 11:00-11:30 ryan +2.6 best | 2027-10-09 09:00-09:30 tech +3.5 | 2027-10-11 09:00-09:30 ryan +3.5 | 2027-10-12 09:00-09:30 ryan +3.5 | 2027-10-13 09:00-09:30 ryan +3.5",
        "p11-turn-on: 2027-05-17 09:00-10:00 ryan +3.5 best | 2027-05-18 09:00-10:00 ryan +3.5 | 2027-05-19 09:00-10:00 ryan +3.5 | 2027-05-20 09:00-10:00 ryan +3.5 | 2027-05-21 09:00-10:00 ryan +3.5",
        "p12-blowout: 2027-10-01 09:00-09:30 ryan +3.8 best | 2027-10-02 09:00-09:30 tech +3.8 | 2027-10-04 09:00-09:30 ryan +3.8 | 2027-10-05 09:00-09:30 ryan +3.8 | 2027-10-06 09:00-09:30 ryan +3.8",
        "p12-turn-on: 2027-05-01 09:00-10:00 tech +3.8 best | 2027-05-03 09:00-10:00 ryan +3.8 | 2027-05-04 09:00-10:00 tech +1.7 | 2027-05-05 09:00-10:00 ryan +3.8 | 2027-05-06 09:00-10:00 ryan +3.8",
        "p2-blowout: 2027-10-01 09:45-10:15 ryan +44.3 best | 2027-10-02 09:00-09:30 tech +44.3 | 2027-10-04 09:00-09:30 ryan +44.3 | 2027-10-05 09:00-09:30 ryan +44.3 | 2027-10-06 09:00-09:30 ryan +44.3",
        "p2-inspection: 2027-07-01 09:00-10:30 tech +44.3 best | 2027-07-02 09:00-10:30 ryan +44.3 | 2027-07-03 09:00-10:30 tech +44.3 | 2027-07-05 09:00-10:30 ryan +44.3 | 2027-07-06 09:00-10:30 ryan +44.3",
        "p3-blowout: 2027-10-08 12:15-12:45 ryan +30.5 best | 2027-10-09 09:00-09:30 tech +57.7 | 2027-10-11 09:00-09:30 ryan +57.7 | 2027-10-12 09:00-09:30 ryan +57.7 | 2027-10-13 09:00-09:30 ryan +57.7",
        "p3-inspection: 2027-07-01 13:00-14:30 ryan +1.7 best | 2027-07-02 09:00-10:30 ryan +57.7 | 2027-07-03 09:00-10:30 tech +57.7 | 2027-07-05 09:00-10:30 ryan +57.7 | 2027-07-06 09:00-10:30 ryan +57.7",
        "p3-turn-on: 2027-04-15 09:00-10:00 ryan +57.7 | 2027-04-16 09:00-10:00 tech +57.7 | 2027-04-17 09:00-10:00 tech +57.7 | 2027-04-19 12:30-13:30 ryan +1.7 best | 2027-04-20 11:30-12:30 ryan +16.1",
        "p4-blowout: 2027-10-08 13:15-13:45 ryan +16.9 best | 2027-10-09 09:00-09:30 tech +25.4 | 2027-10-11 09:00-09:30 ryan +25.4 | 2027-10-12 09:00-09:30 ryan +25.4 | 2027-10-13 09:00-09:30 ryan +25.4",
        "p4-turn-on: 2027-05-17 10:30-12:00 ryan +14.2 best | 2027-05-18 09:00-10:30 ryan +25.4 | 2027-05-19 09:00-10:30 ryan +25.4 | 2027-05-20 09:00-10:30 ryan +25.4 | 2027-05-21 09:00-10:30 ryan +25.4",
        "p5-blowout: 2027-10-21 09:00-09:30 ryan +51.4 best | 2027-10-22 09:00-09:30 ryan +51.4 | 2027-10-23 09:00-09:30 tech +51.4 | 2027-10-25 09:00-09:30 ryan +51.4 | 2027-10-26 09:00-09:30 ryan +51.4",
        "p5-turn-on: 2027-05-01 11:00-12:00 tech +27.6 best | 2027-05-03 09:00-10:00 ryan +51.4 | 2027-05-04 09:00-10:00 tech +26 | 2027-05-05 09:00-10:00 ryan +51.4 | 2027-05-06 09:00-10:00 ryan +51.4",
        "p6-blowout: 2027-10-08 09:00-09:30 tech +1.7 best | 2027-10-09 09:00-09:30 tech +1.7 | 2027-10-11 09:00-09:30 ryan +1.7 | 2027-10-12 09:00-09:30 ryan +1.7 | 2027-10-13 09:00-09:30 ryan +1.7",
        "p6-turn-on: 2027-04-15 09:00-10:30 ryan +1.7 best | 2027-04-16 09:00-10:30 tech +1.7 | 2027-04-17 09:00-10:30 tech +1.7 | 2027-04-19 09:00-10:30 tech +1.7 | 2027-04-20 09:00-10:30 tech +1.7",
        "p7-blowout: 2027-10-01 11:15-11:45 ryan +46.6 best | 2027-10-02 09:00-09:30 tech +54.7 | 2027-10-04 09:00-09:30 ryan +54.7 | 2027-10-05 09:00-09:30 ryan +54.7 | 2027-10-06 09:00-09:30 ryan +54.7",
        "p7-turn-on: 2027-05-01 13:30-14:30 tech +51 | 2027-05-03 09:00-10:00 ryan +54.7 | 2027-05-04 09:00-10:00 tech +27.6 best | 2027-05-05 09:00-10:00 ryan +54.7 | 2027-05-06 09:00-10:00 ryan +54.7",
        "p8-blowout: 2027-10-08 14:00-14:30 ryan +1.9 best | 2027-10-09 09:00-09:30 tech +28.5 | 2027-10-11 09:00-09:30 ryan +28.5 | 2027-10-12 09:00-09:30 ryan +28.5 | 2027-10-13 09:00-09:30 ryan +28.5",
        "p8-inspection: 2027-07-01 15:00-16:30 ryan +16.1 best | 2027-07-02 09:00-10:30 ryan +28.5 | 2027-07-03 09:00-10:30 tech +28.5 | 2027-07-05 09:00-10:30 ryan +28.5 | 2027-07-06 09:00-10:30 ryan +28.5",
        "p8-turn-on: 2027-05-17 12:30-14:00 ryan +1.9 best | 2027-05-18 09:00-10:30 ryan +28.5 | 2027-05-19 09:00-10:30 ryan +28.5 | 2027-05-20 09:00-10:30 ryan +28.5 | 2027-05-21 09:00-10:30 ryan +28.5",
      ]
    `)
  })

  it("reads the schedule once: a fixed number of round trips, whatever the number of visits", async () => {
    const count = async (n: number) => (await roundTrips(() => callApi(office(), scheduleSuggest, { visitIds: ids.slice(0, n) }))).n
    const [one, ten, thirty] = [await count(1), await count(10), await count(30)]
    console.log(`schedule.suggest round trips: 1 visit ${one}, 10 visits ${ten}, 30 visits ${thirty}`)
    // Before the inputs were shared: 13, 105 and 305 (about ten a visit). Now the request's own reads (the visits asked about, the six organization-wide reads, the calendar
    // blocks, and the season dates when a visit has a Preference) and NOTHING per visit.
    expect(one).toBeLessThanOrEqual(12)
    expect(ten).toBeLessThanOrEqual(14)
    expect(thirty).toBe(ten)
  })

  it("one schedule.slots read", async () => {
    const asOffice = await roundTrips(() => callApi(office(), scheduleSlots, { service: "repair", town: "Erie", days: 14 }))
    const asForm = await roundTrips(() => callApi(ctxFor(db, visitor, NOW), scheduleSlots, { service: "repair", town: "Erie", days: 14 }))
    console.log(`schedule.slots round trips: office ${asOffice.n}, booking form ${asForm.n}`)
    // Before: 12 and 13, each waited for in turn. Now one fewer, and all but the first and the calendar blocks are sent together.
    expect(asOffice.n).toBeLessThanOrEqual(11)
    expect(asForm.n).toBeLessThanOrEqual(12)
    expect(asOffice.out.data.length).toBeGreaterThan(0)
    expect(asForm.out.data.length).toBeGreaterThan(0)
  })
})
