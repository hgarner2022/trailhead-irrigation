// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq, inArray, isNotNull, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, ORG, readKey, tech } from "../../test-helpers"
import { scheduleSuggest, MAX_SUGGESTED } from "./suggest"
import { visitsAreaDays } from "../visits/handlers"
import type { OfferOut } from "./offers"
import { inBookableWindow } from "@/lib/services-window"

/**
 * `schedule.suggest` reads the same offer rule `visits.areaDays` does (Ryan's April, as in offers.test.ts), for many visits at once, and writes nothing.
 * The fixture's turn-on is bookable from April 15 (a day with no window is not offered).
 */
const APRIL = "2027-04-23T15:00:00Z"
const NOVEMBER = "2026-11-12T19:00:00Z"
const RYAN = "person_truck-1"
const TUE = "2027-04-27"
const TARGET = "p3-turn-on"
const BRIGGS = { lat: 40.0503, lng: -105.0498 }

let db: TestDb
let booked: string
let bookedDay: string
const read = (now = APRIL) => ctxFor(db, readKey, now)
const asTech = (now = APRIL) => ctxFor(db, tech, now)

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  await db.update(s.person).set({ hoursStart: "12:00", hoursEnd: "18:00" }).where(eq(s.person.id, RYAN))
  await db.update(s.person).set({ truck: null }).where(eq(s.person.id, "person_truck-2"))
  // the signed-in tech is Ryan's row: a tech sees the visits of the person row that has their email, and only that row's own schedule
  await db.update(s.person).set({ email: tech.email, role: "tech" }).where(eq(s.person.id, RYAN))
  await db.delete(s.jobberVisit).where(eq(s.jobberVisit.isBlock, true))
  const [target] = await db.select().from(s.visit).where(eq(s.visit.id, TARGET))
  await db.update(s.visit).set({ status: "cancelled" }).where(and(eq(s.visit.organizationId, ORG), ne(s.visit.id, TARGET)))
  await db.update(s.visit).set({ status: "unscheduled", scheduledOn: null, personId: null, startTime: null, durationMinutes: null }).where(eq(s.visit.id, TARGET))
  await db.update(s.property).set({ town: "Erie", ...BRIGGS }).where(eq(s.property.id, target!.propertyId))
  // one booked Erie visit on Tuesday at 12:00, a one-off, so Tuesday is the day "already in Erie"
  const [other] = await db.select({ id: s.visit.id, propertyId: s.visit.propertyId, jobId: s.visit.jobId }).from(s.visit).where(and(eq(s.visit.organizationId, ORG), ne(s.visit.propertyId, target!.propertyId))).limit(1)
  booked = other!.id
  bookedDay = TUE
  await db.update(s.property).set({ town: "Erie", lat: 40.0495, lng: -105.051 }).where(eq(s.property.id, other!.propertyId))
  await db.update(s.visit).set({ status: "scheduled", personId: RYAN, scheduledOn: TUE, startTime: "12:00", durationMinutes: 60, kind: "turn-on" }).where(eq(s.visit.id, booked))
  await db.update(s.job).set({ season: null, soldOn: "2027-01-05", cancelledAt: null }).where(eq(s.job.id, other!.jobId))
})
afterAll(() => db.close())

describe("schedule.suggest", () => {
  it("answers the days visits.areaDays does for the same visit, in the rule's order, with the first open start of each day", async () => {
    const id = TARGET
    const one = await callApi(read(), visitsAreaDays, { id, count: 5 })
    const out = await callApi(read(), scheduleSuggest, { visitIds: [id] })
    expect(out.visits).toHaveLength(1)
    const days = out.visits[0]!.days
    expect(days.map((d) => d.day)).toEqual(one.days)
    const full = one.offers as OfferOut[]
    expect(days.filter((d) => d.best).map((d) => d.day)).toEqual([full.find((o) => o.best)!.day])
    for (const d of days) {
      const slot = full.find((o) => o.day === d.day)!.slots[0]!
      expect(d).toMatchObject({ start: slot.start, personId: slot.personId, personName: slot.personName, end: slot.end })
    }
    // never before tomorrow
    expect(days.every((d) => d.day > "2027-04-23")).toBe(true)
  })

  it("a turn-on asked about in November is offered only inside its next run of dates, never in November", async () => {
    const out = await callApi(read(NOVEMBER), scheduleSuggest, { visitIds: [TARGET] })
    const days = out.visits[0]!.days
    expect(days.length).toBeGreaterThan(0)
    // every day is inside the turn-on's own dates (they open in April), and the first is months away, not tomorrow
    const [svc] = await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.kind, "turn-on"), isNotNull(s.service.bookableFrom)))
    expect(svc).toBeDefined()
    expect(days.every((d) => inBookableWindow(svc!, d.day))).toBe(true)
    expect(days.every((d) => d.day >= "2027-04-01")).toBe(true)
  })

  it("a visit with a booked time elsewhere is unaffected: its own day is not offered back and nothing is written", async () => {
    const before = await db.select().from(s.visit).where(inArray(s.visit.id, [booked, TARGET]))
    const events = (await db.select({ id: s.event.id }).from(s.event)).length
    const messages = (await db.select({ id: s.messageLog.id }).from(s.messageLog)).length
    const holds = (await db.select({ id: s.slotHold.id }).from(s.slotHold)).length
    const out = await callApi(read(), scheduleSuggest, { visitIds: [booked, TARGET] })
    expect(out.visits.map((v) => v.id)).toEqual([booked, TARGET])
    expect(out.visits[0]!.days.map((d) => d.day)).not.toContain(bookedDay)
    expect(await db.select().from(s.visit).where(inArray(s.visit.id, [booked, TARGET]))).toEqual(before)
    expect((await db.select({ id: s.event.id }).from(s.event)).length).toBe(events)
    expect((await db.select({ id: s.messageLog.id }).from(s.messageLog)).length).toBe(messages)
    expect((await db.select({ id: s.slotHold.id }).from(s.slotHold)).length).toBe(holds)
  })

  it("leaves out a visit that is canceled and one that is not in the organization, and answers in the order asked", async () => {
    const [cancelled] = await db.select({ id: s.visit.id }).from(s.visit).where(and(eq(s.visit.organizationId, ORG), eq(s.visit.status, "cancelled"))).limit(1)
    const out = await callApi(read(), scheduleSuggest, { visitIds: [TARGET, cancelled!.id, "no-such-visit", booked] })
    expect(out.visits.map((v) => v.id)).toEqual([TARGET, booked])
  })

  it("gives no days when nobody works in the service's dates", async () => {
    const people = await db.select({ id: s.person.id, workingDays: s.person.workingDays }).from(s.person).where(eq(s.person.organizationId, ORG))
    await db.update(s.person).set({ workingDays: [] }).where(eq(s.person.organizationId, ORG))
    const out = await callApi(read(), scheduleSuggest, { visitIds: [TARGET] })
    expect(out.visits).toEqual([{ id: TARGET, days: [] }])
    for (const p of people) await db.update(s.person).set({ workingDays: p.workingDays }).where(eq(s.person.id, p.id))
  })

  it("holds the call to the cap", async () => {
    await expect(callApi(read(), scheduleSuggest, { visitIds: Array.from({ length: MAX_SUGGESTED + 1 }, (_, i) => `v${i}`) })).rejects.toMatchObject({ code: "invalid" })
  })

  it("a tech asks about their own visit and is offered only their own starts; a visit that is not theirs is not found", async () => {
    const out = await callApi(asTech(), scheduleSuggest, { visitIds: [booked] })
    expect(out.visits).toHaveLength(1)
    expect(out.visits[0]!.days.every((d) => d.personId === RYAN)).toBe(true)
    // a colleague's visit is not found, alone or among the tech's own
    const [colleague] = await db.select({ id: s.visit.id }).from(s.visit).where(and(eq(s.visit.organizationId, ORG), eq(s.visit.status, "cancelled"), ne(s.visit.id, booked))).limit(1)
    await db.update(s.visit).set({ status: "scheduled", personId: "person_truck-2", scheduledOn: "2027-04-28", startTime: "12:00", durationMinutes: 60 }).where(eq(s.visit.id, colleague!.id))
    await expect(callApi(asTech(), scheduleSuggest, { visitIds: [colleague!.id] })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(asTech(), scheduleSuggest, { visitIds: [booked, colleague!.id] })).rejects.toMatchObject({ code: "not_found" })
    await db.update(s.visit).set({ status: "cancelled" }).where(eq(s.visit.id, colleague!.id))
  })
})

describe("a Season Pass visit whose service has no dates of its own", () => {
  it("is still offered only inside its season's window (the saved windows, else the seed), never in January", async () => {
    const [target] = await db.select({ jobId: s.visit.jobId }).from(s.visit).where(eq(s.visit.id, TARGET))
    const [job] = await db.select({ season: s.job.season }).from(s.job).where(eq(s.job.id, target!.jobId))
    const dated = await db.select({ id: s.service.id, bookableFrom: s.service.bookableFrom, bookableTo: s.service.bookableTo }).from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.kind, "turn-on")))
    await db.update(s.job).set({ season: 2027 }).where(eq(s.job.id, target!.jobId))
    await db.update(s.service).set({ bookableFrom: null, bookableTo: null }).where(inArray(s.service.id, dated.map((d) => d.id)))
    try {
      const out = await callApi(read(NOVEMBER), scheduleSuggest, { visitIds: [TARGET] })
      const days = out.visits[0]!.days.map((d) => d.day)
      expect(days.length).toBeGreaterThan(0)
      expect(days.every((d) => d >= "2027-04-15" && d <= "2027-05-31")).toBe(true)
    } finally {
      for (const d of dated) await db.update(s.service).set({ bookableFrom: d.bookableFrom, bookableTo: d.bookableTo }).where(eq(s.service.id, d.id))
      await db.update(s.job).set({ season: job!.season }).where(eq(s.job.id, target!.jobId))
    }
  })
})

describe("a Season Pass visit with a Preference", () => {
  const MAY_20 = "2027-05-20T15:00:00Z"
  let jobId: string
  let season: number | null
  beforeAll(async () => {
    const [target] = await db.select({ jobId: s.visit.jobId }).from(s.visit).where(eq(s.visit.id, TARGET))
    jobId = target!.jobId
    const [job] = await db.select({ season: s.job.season }).from(s.job).where(eq(s.job.id, jobId))
    season = job!.season
    await db.update(s.job).set({ season: 2027 }).where(eq(s.job.id, jobId))
  })
  afterAll(async () => {
    await db.update(s.visit).set({ preference: null }).where(eq(s.visit.id, TARGET))
    await db.update(s.job).set({ season }).where(eq(s.job.id, jobId))
  })

  it("is offered only the days its Preference names", async () => {
    await db.update(s.visit).set({ preference: "later" }).where(eq(s.visit.id, TARGET))
    const days = (await callApi(read(), scheduleSuggest, { visitIds: [TARGET] })).visits[0]!.days
    expect(days.length).toBeGreaterThan(0)
    // Late May in the seed: May 16 to May 31
    expect(days.every((d) => d.day >= "2027-05-16" && d.day <= "2027-05-31")).toBe(true)
    expect(days.some((d) => d.outsidePreference)).toBe(false)
    expect(days.filter((d) => d.best)).toHaveLength(1)
  })

  it("whose days have passed is offered its season's open days, each marked outside the Preference", async () => {
    await db.update(s.visit).set({ preference: "earlier" }).where(eq(s.visit.id, TARGET))
    const days = (await callApi(read(MAY_20), scheduleSuggest, { visitIds: [TARGET] })).visits[0]!.days
    expect(days.length).toBeGreaterThan(0)
    expect(days.every((d) => d.outsidePreference === true)).toBe(true)
    expect(days.every((d) => d.day > "2027-05-20" && d.day <= "2027-05-31")).toBe(true)
  })

  it("never recommends the same time to two visits of one answer", async () => {
    await db.update(s.visit).set({ preference: "later" }).where(eq(s.visit.id, TARGET))
    const [target] = await db.select().from(s.visit).where(eq(s.visit.id, TARGET))
    // a second pass at the same yard with the same Preference
    const twin = "p3-turn-on-twin"
    const [job] = await db.select().from(s.job).where(eq(s.job.id, jobId))
    await db.insert(s.job).values({ ...job!, id: "job_p3_twin", passNumber: "TH-2027-9999", legacyPassId: null })
    await db.insert(s.visit).values({ ...target!, id: twin, jobId: "job_p3_twin" })
    try {
      const out = await callApi(read(), scheduleSuggest, { visitIds: [TARGET, twin] })
      const [a, b] = out.visits.map((v) => v.days.find((d) => d.best)!)
      expect(a && b).toBeTruthy()
      expect(`${a!.day} ${a!.start} ${a!.personId}`).not.toBe(`${b!.day} ${b!.start} ${b!.personId}`)
      // no day of the second answer starts inside the first one's recommended time
      for (const d of out.visits[1]!.days) if (d.day === a!.day && d.personId === a!.personId) expect(d.start >= a!.end || d.end <= a!.start).toBe(true)
    } finally {
      await db.delete(s.visit).where(eq(s.visit.id, twin))
      await db.delete(s.job).where(eq(s.job.id, "job_p3_twin"))
    }
  })
})
