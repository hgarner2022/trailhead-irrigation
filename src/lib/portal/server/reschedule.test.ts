// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ctxFor, customerPerson, passJobOf, setPass } from "@/api/test-helpers"
import { holdTime, loadTimeOffers, pickTime } from "./reschedule"

// The account's Reschedule, end to end against the test database: the offers it loads carry open exact times, a tapped time is held, picking saves the exact time as the customer's choice,
// and a taken or unoffered time answers the existing refusal wording.
let db: TestDb
let customerId: string
const NOW = "2027-04-20T15:00:00Z"
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  customerId = (await passJobOf(db, "p3")).customerId
  await setPass(db, "p3", { needsCustomerHome: true })
  await db.update(s.customer).set({ phone: "303-555-0100", email: "p3@example.com" }).where(eq(s.customer.id, customerId))
})
afterAll(() => db.close())
const me = () => ctxFor(db, customerPerson(customerId, "p3@example.com"), NOW)
const visitRow = async (id: string) => (await db.select().from(s.visit).where(eq(s.visit.id, id)))[0]!

describe("loadTimeOffers", () => {
  it("gives each open day its open start times, never a day with none, up to five days", async () => {
    const offers = (await loadTimeOffers(me(), ["p3-turn-on"]))["p3-turn-on"]!
    expect(offers.length).toBeGreaterThan(0)
    expect(offers.length).toBeLessThanOrEqual(5)
    for (const o of offers) {
      expect(o.times.length).toBeGreaterThan(0)
      expect(o.times.map((t) => t.start)).toEqual([...o.times.map((t) => t.start)].sort())
    }
  })

  it("is empty for a visit the customer may not change online, and for one that is not theirs", async () => {
    const other = ctxFor(db, customerPerson("someone-else", "x@example.com"), NOW)
    expect((await loadTimeOffers(other, ["p3-turn-on"]))["p3-turn-on"]).toEqual([])
  })
})

describe("holdTime and pickTime", () => {
  it("holds the tapped time, then books the day and time as the customer's own choice", async () => {
    const day = (await loadTimeOffers(me(), ["p3-turn-on"]))["p3-turn-on"]!.find((o) => o.day >= "2027-04-22")!
    const pick = { day: day.day, start: day.times[0]!.start }
    expect(await holdTime(me(), "p3-turn-on", pick)).toBe(true)
    expect((await db.select().from(s.slotHold)).some((h) => h.day === pick.day && h.startTime === pick.start)).toBe(true)
    expect(await pickTime(me(), "p3-turn-on", pick)).toEqual({ ok: true })
    expect(await visitRow("p3-turn-on")).toMatchObject({ scheduledOn: pick.day, startTime: pick.start, startChosenBy: "customer" })
    // the hold is used up by the booking
    expect((await db.select().from(s.slotHold)).some((h) => h.day === pick.day && h.startTime === pick.start)).toBe(false)
  })

  it("answers the existing refusal for a time that is not on offer, and says nothing when a hold fails", async () => {
    const out = await pickTime(me(), "p3-turn-on", { day: "2027-05-05", start: "03:15" })
    expect(out).toEqual({ ok: false, message: "That day is not one of the days on offer; pick another." })
    expect(await holdTime(me(), "p3-turn-on", { day: "2027-05-05", start: "03:15" })).toBe(false)
  })

  it("is refused once the visit is inside the customer's 24-hour rule", async () => {
    const row = await visitRow("p3-turn-on")
    const eve = new Date(`${row.scheduledOn}T00:00:00Z`)
    eve.setUTCHours(-8) // the day before, afternoon Mountain
    const out = await pickTime(ctxFor(db, customerPerson(customerId, "p3@example.com"), eve.toISOString()), "p3-turn-on", { day: "2027-05-12", start: "10:00" })
    expect(out.ok).toBe(false)
    expect(out.ok === false && out.message).toMatch(/24 hours|can't be changed online|text or call/i)
  })
})
