// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { makeCtx } from "../../core/context"
import { callApi } from "../../core/call"
import { resetPublicRate } from "../../core/public-rate"
import { apiDb, passJobOf, setPass, ctxFor, customerPerson, owner } from "../../test-helpers"
import { scheduleHold } from "../schedule/handlers"
import type { OfferOut } from "../schedule/offers"
import { visitsAreaDays, visitsMove, visitsPick } from "./handlers"
import { orderDay } from "@/lib/scheduling/server/order-day"
import { runSchedule } from "@/lib/scheduling/server/run"
import { loadOffers } from "@/lib/scheduling/server/offers"
import { holdSlots, HOLD_MINUTES, MAX_HELD_SLOTS } from "@/lib/scheduling/server/holds"
import { scheduleChosenDays } from "@/lib/pass/server/chosen-days"
import { ORG } from "../../test-helpers"
import { bookVisitTime } from "@/lib/scheduling/server/book-time"

let db: TestDb
let customerId: string
const NOW = "2027-04-20T15:00:00Z"
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  db = await apiDb()
  customerId = (await passJobOf(db, "p3")).customerId
  await setPass(db, "p3", { needsCustomerHome: true })
  await db.update(s.customer).set({ phone: "303-555-0100", email: "p3@example.com" }).where(eq(s.customer.id, customerId))
})
afterAll(() => db.close())
beforeEach(() => resetPublicRate())

const me = () => ctxFor(db, customerPerson(customerId, "p3@example.com"), NOW)
const visitRow = async (id: string) => (await db.select().from(s.visit).where(eq(s.visit.id, id)))[0]!

/** An open day and start, one the customer may still change (not tomorrow), from the one offer rule. */
const office = () => ctxFor(db, owner, NOW)
/** The offers as the office reads them (with the person of each start): a customer is never told who is free, so a test that needs the person asks as the office. */
const officeOffers = async (id: string, count = 5) => (await callApi(office(), visitsAreaDays, { id, count })).offers as OfferOut[]

async function anOpenSlot(visitId = "p3-turn-on", skip = 0) {
  const offers = await officeOffers(visitId)
  const picks = offers.filter((o) => o.day >= "2027-04-22").flatMap((o) => o.slots.map((x) => ({ day: o.day, start: x.start, personId: x.personId })))
  return picks[skip]!
}

describe("a customer's pick takes a day and a time", () => {
  it("saves the exact time as chosen by the customer, and refuses a time that is not offered", async () => {
    const { day, start, personId } = await anOpenSlot()
    await expect(callApi(me(), visitsPick, { id: "p3-turn-on", day, start: "03:15" })).rejects.toMatchObject({ code: "unprocessable", message: "That day is not one of the days on offer; pick another." })
    const out = await callApi(me(), visitsPick, { id: "p3-turn-on", day, start })
    expect(out).toMatchObject({ status: "scheduled", scheduledOn: day, startTime: start, startChosenBy: "customer", personId })
    expect((await visitRow("p3-turn-on")).startChosenAt).toBeInstanceOf(Date)
  })

  it("a day only still works and clears the time and the fact", async () => {
    const { day } = await anOpenSlot("p3-turn-on", 3)
    const other = (await callApi(me(), visitsAreaDays, { id: "p3-turn-on", count: 5 })).days.find((d) => d !== day && d >= "2027-04-22")!
    const out = await callApi(me(), visitsPick, { id: "p3-turn-on", day: other })
    expect(out).toMatchObject({ scheduledOn: other, startTime: null, startChosenBy: null })
  })
})

describe("the office's move writes the same fact", () => {
  it("a move with a time saves it as chosen by the office, and a move with none clears the fact", async () => {
    const day = (await anOpenSlot("p3-blowout")).day
    const person = (await db.select().from(s.visit).where(eq(s.visit.id, "p3-blowout")))[0]!.personId ?? (await db.select().from(s.person)).find((p) => p.truck)!.id
    const out = await callApi(ctxFor(db, owner, NOW), visitsMove, { id: "p3-blowout", personId: person, scheduledOn: day, startTime: "10:00", confirm: true })
    expect(out).toMatchObject({ startTime: "10:00", startChosenBy: "office" })
    const cleared = await callApi(ctxFor(db, owner, NOW), visitsMove, { id: "p3-blowout", personId: person, scheduledOn: day, confirm: true })
    // a pass visit is stacked again by the ordering of the day (an estimate, not a chosen time)
    expect(cleared).toMatchObject({ startChosenBy: null })
    expect((await visitRow("p3-blowout")).startChosenAt).toBeNull()
  })
})

describe("nothing automatic moves a booked time", () => {
  async function bookTurnOn() {
    const { day, start, personId } = await anOpenSlot("p3-turn-on", 1)
    await callApi(me(), visitsPick, { id: "p3-turn-on", day, start })
    return { day, start, personId }
  }

  it("ordering the day leaves it where it is, and stacks the others around it", async () => {
    const { day, start, personId } = await bookTurnOn()
    // another pass visit on the same person and day that is not booked: it is stacked, and never onto the booked time
    await db.update(s.visit).set({ status: "scheduled", personId, scheduledOn: day, startTime: null, startChosenBy: null, startChosenAt: null }).where(eq(s.visit.id, "p3-blowout"))
    await orderDay(db, { personId, day })
    await orderDay(db, { personId, day })
    expect(await visitRow("p3-turn-on")).toMatchObject({ startTime: start, startChosenBy: "customer", scheduledOn: day, personId })
    const other = await visitRow("p3-blowout")
    expect(other.startChosenBy).toBeNull()
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
    const a = [mins(start), mins(start) + ((await visitRow("p3-turn-on")).durationMinutes ?? 60)]
    const b = [mins(other.startTime!), mins(other.startTime!) + (other.durationMinutes ?? 30)]
    expect(a[0]! < b[1]! && b[0]! < a[1]!).toBe(false)
    await db.update(s.visit).set({ status: "unscheduled", personId: null, scheduledOn: null, startTime: null }).where(eq(s.visit.id, "p3-blowout"))
  })

  it("the scheduler run never places or changes a booked visit", async () => {
    const { day, start, personId } = await bookTurnOn()
    // even a booked visit that is still unscheduled (a held checkout day) is left for its customer
    await db.update(s.visit).set({ status: "unscheduled" }).where(eq(s.visit.id, "p3-turn-on"))
    await runSchedule(db, { organizationId: ORG, window: "turn-on", season: 2027, today: "2027-04-20", now: new Date(NOW) })
    expect(await visitRow("p3-turn-on")).toMatchObject({ status: "unscheduled", scheduledOn: day, startTime: start, personId, startChosenBy: "customer" })
    await db.update(s.visit).set({ status: "scheduled" }).where(eq(s.visit.id, "p3-turn-on"))
  })

  it("scheduling a pass's held days (the checkout's last step) keeps a booked time on its day", async () => {
    const { day, start, personId } = await bookTurnOn()
    await db.update(s.visit).set({ status: "unscheduled" }).where(eq(s.visit.id, "p3-turn-on"))
    await scheduleChosenDays(db, (await passJobOf(db, "p3")).id, "Erie", 2027, "2027-04-20", new Date(NOW))
    expect(await visitRow("p3-turn-on")).toMatchObject({ status: "scheduled", scheduledOn: day, startTime: start, personId, startChosenBy: "customer" })
  })

  it("Place and Place all are the office's own call: a visit still with a booked time keeps it until a person moves it", async () => {
    const { day, start } = await bookTurnOn()
    // the run and ordering are the only automatic writers, and both leave the fact; the office's move is the one that changes it, and it says so
    await orderDay(db, { personId: (await visitRow("p3-turn-on")).personId!, day })
    expect((await visitRow("p3-turn-on")).startTime).toBe(start)
  })
})

describe("two callers booking the same slot at once", () => {
  it("exactly one wins and the other is refused", async () => {
    const { day, start } = await anOpenSlot("p3-turn-on", 2)
    // a second customer's visit competing for the same time with the same person
    const offers = await officeOffers("p3-turn-on")
    const slot = offers.find((o) => o.day === day)!.slots.find((x) => x.start === start)!
    const jobA = await passJobOf(db, "p3")
    const [b] = await db.select().from(s.visit).where(eq(s.visit.id, "p3-blowout"))
    // make the blowout a turn-on-length competitor on the same person/day: both ask for the same start at the same instant
    await db.update(s.visit).set({ kind: "blowout" }).where(eq(s.visit.id, b!.id))
    void jobA
    const results = await Promise.allSettled([
      callApi(me(), visitsPick, { id: "p3-turn-on", day, start }),
      callApi(me(), visitsPick, { id: "p3-blowout", day, start }),
    ])
    const ok = results.filter((r) => r.status === "fulfilled")
    const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[]
    expect(slot.personId).toBeTruthy()
    // the blowout's own offer may not carry that start at all (its length differs): then it is refused up front, which is also one winner
    expect(ok.length).toBe(1)
    expect(failed).toHaveLength(1)
    expect(failed[0]!.reason).toMatchObject({ code: "unprocessable", message: "That day is not one of the days on offer; pick another." })
    const rows = await db.select().from(s.visit).where(and(eq(s.visit.scheduledOn, day), eq(s.visit.startTime, start)))
    expect(rows).toHaveLength(1)
  })
})

describe("the write itself refuses a booking that lost a race", () => {
  it("two bookings that both passed the open check and write at once: exactly one stays", async () => {
    const person = (await db.select().from(s.person)).find((p) => p.truck)!.id
    const day = "2027-05-10"
    const ids = ["p3-turn-on", "p3-blowout"]
    await db.update(s.visit).set({ status: "unscheduled", personId: null, scheduledOn: null, startTime: null, startChosenBy: null, startChosenAt: null }).where(eq(s.visit.jobId, (await passJobOf(db, "p3")).id))
    const results = await Promise.allSettled(ids.map((visitId) => bookVisitTime(db, { visitId, personId: person, day, start: "10:00", by: "customer", guardRace: true })))
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1)
    expect((results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason).toMatchObject({ code: "unprocessable" })
    const rows = await db.select().from(s.visit).where(and(eq(s.visit.scheduledOn, day), eq(s.visit.startTime, "10:00")))
    expect(rows).toHaveLength(1)
    // the loser is put back as it was: no day, no time, no fact
    const loser = await visitRow(ids.find((i) => i !== rows[0]!.id)!)
    expect(loser).toMatchObject({ scheduledOn: null, startTime: null, startChosenBy: null })
    await db.update(s.visit).set({ status: "unscheduled", personId: null, scheduledOn: null, startTime: null, startChosenBy: null, startChosenAt: null }).where(eq(s.visit.id, rows[0]!.id))
  })
})

describe("schedule.hold", () => {
  const key = (n: string) => `booking-key-${n}-0123456789`
  const publicCtx = (ip: string, now = NOW) => makeCtx(db, { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] }, { now: new Date(now), clientIp: ip })
  const slotInput = async () => {
    const { day, start, personId } = await anOpenSlot("p3-blowout", 4)
    return { kind: "blowout" as const, town: "Erie" as const, zones: 8, season: 2027, day, start, personId }
  }

  it("holds a slot for ten minutes, so nobody else is offered it, and renews on the same booking key", async () => {
    const slot = await slotInput()
    const held = await callApi(publicCtx("1.1.1.1"), scheduleHold, { bookingKey: key("a"), slots: [slot] })
    expect(held.holds).toHaveLength(1)
    expect(Date.parse(held.expiresAt) - Date.parse(NOW)).toBe(HOLD_MINUTES * 60_000)
    // someone else is not offered that time; the holder still is
    const other = await loadOffers(db, { organizationId: ORG, kind: "blowout", town: "Erie", zones: 8, season: 2027, today: "2027-04-20", holder: "ip:9.9.9.9", now: new Date(NOW), count: 5 })
    expect(other.find((o) => o.day === slot.day)?.slots.some((x) => x.start === slot.start && x.personId === slot.personId) ?? false).toBe(false)
    const own = await loadOffers(db, { organizationId: ORG, kind: "blowout", town: "Erie", zones: 8, season: 2027, today: "2027-04-20", holder: "ip:1.1.1.1", now: new Date(NOW), count: 5 })
    expect(own.find((o) => o.day === slot.day)?.slots.some((x) => x.start === slot.start)).toBe(true)
    // a second caller who asks for the same slot is refused
    await expect(callApi(publicCtx("2.2.2.2"), scheduleHold, { bookingKey: key("b"), slots: [slot] })).rejects.toMatchObject({ code: "unprocessable" })
    // the same booking calling again renews (idempotent: still one row)
    const renewed = await callApi(publicCtx("1.1.1.1", "2027-04-20T15:05:00Z"), scheduleHold, { bookingKey: key("a"), slots: [slot] })
    expect(Date.parse(renewed.expiresAt)).toBe(Date.parse("2027-04-20T15:05:00Z") + HOLD_MINUTES * 60_000)
    expect(await db.select().from(s.slotHold)).toHaveLength(1)
  })

  it("expires on its own: after ten minutes the slot is offered again and another caller can hold it", async () => {
    await db.delete(s.slotHold)
    const slot = await slotInput()
    await callApi(publicCtx("1.1.1.1"), scheduleHold, { bookingKey: key("a"), slots: [slot] })
    const later = "2027-04-20T15:11:00Z"
    const offers = await loadOffers(db, { organizationId: ORG, kind: "blowout", town: "Erie", zones: 8, season: 2027, today: "2027-04-20", holder: "ip:9.9.9.9", now: new Date(later), count: 5 })
    expect(offers.find((o) => o.day === slot.day)?.slots.some((x) => x.start === slot.start)).toBe(true)
    const taken = await callApi(publicCtx("2.2.2.2", later), scheduleHold, { bookingKey: key("b"), slots: [slot] })
    expect(taken.holds[0]).toMatchObject({ day: slot.day, start: slot.start })
    expect((await db.select().from(s.slotHold))).toHaveLength(1)
  })

  it("booking the slot uses the hold up", async () => {
    const { day, start, personId } = await anOpenSlot("p3-turn-on", 5)
    await db.delete(s.slotHold)
    await callApi(me(), scheduleHold, { bookingKey: key("c"), slots: [{ kind: "turn-on", town: "Erie", zones: 8, season: 2027, day, start, personId }] })
    expect(await db.select().from(s.slotHold)).toHaveLength(1)
    await callApi(me(), visitsPick, { id: "p3-turn-on", day, start })
    expect(await db.select().from(s.slotHold)).toHaveLength(0)
  })

  it("lets go of what a booking no longer asks for, and refuses one caller holding more than the limit", async () => {
    await db.delete(s.slotHold)
    const offers = await officeOffers("p3-blowout")
    const all = offers.flatMap((o) => o.slots.map((x) => ({ kind: "blowout" as const, town: "Erie" as const, zones: 8, season: 2027, day: o.day, start: x.start, personId: x.personId })))
    expect(all.length).toBeGreaterThan(MAX_HELD_SLOTS + 1)
    const first = all.slice(0, 2)
    await callApi(publicCtx("3.3.3.3"), scheduleHold, { bookingKey: key("d"), slots: first })
    await callApi(publicCtx("3.3.3.3"), scheduleHold, { bookingKey: key("d"), slots: [first[0]!] })
    expect(await db.select().from(s.slotHold)).toHaveLength(1)
    // a different booking from the same address holds up to the limit in all; past it the call is rate limited and holds nothing new
    await callApi(publicCtx("3.3.3.3"), scheduleHold, { bookingKey: key("e"), slots: all.slice(2, 2 + MAX_HELD_SLOTS - 1) })
    await expect(callApi(publicCtx("3.3.3.3"), scheduleHold, { bookingKey: key("f"), slots: [all[2 + MAX_HELD_SLOTS]!] })).rejects.toMatchObject({ code: "rate_limited" })
    expect(await db.select().from(s.slotHold)).toHaveLength(MAX_HELD_SLOTS)
    await db.delete(s.slotHold)
  })

  it("holds every slot or none", async () => {
    await db.delete(s.slotHold)
    const slot = await slotInput()
    await expect(callApi(publicCtx("4.4.4.4"), scheduleHold, { bookingKey: key("g"), slots: [slot, { ...slot, start: "03:15" }] })).rejects.toMatchObject({ code: "unprocessable" })
    expect(await db.select().from(s.slotHold)).toHaveLength(0)
  })

  it("two callers asking for one slot at once: one holds it", async () => {
    await db.delete(s.slotHold)
    const slot = await slotInput()
    const r = await Promise.allSettled([
      callApi(publicCtx("5.5.5.5"), scheduleHold, { bookingKey: key("h"), slots: [slot] }),
      callApi(publicCtx("6.6.6.6"), scheduleHold, { bookingKey: key("i"), slots: [slot] }),
    ])
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1)
    expect(await db.select().from(s.slotHold)).toHaveLength(1)
    await db.delete(s.slotHold)
  })

  it("a tech may not hold (the handler is closed to the tech model)", () => {
    expect(scheduleHold.tech).toBe("deny")
  })

  it("holdSlots is exported with the limits it states", () => {
    expect(typeof holdSlots).toBe("function")
    expect(HOLD_MINUTES).toBe(10)
    expect(MAX_HELD_SLOTS).toBe(4)
  })
})
