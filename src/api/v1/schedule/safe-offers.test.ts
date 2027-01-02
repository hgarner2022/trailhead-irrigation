// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, adminKey, ctxFor, ORG, readKey } from "../../test-helpers"
import type { PublicPrincipal } from "@/lib/auth/types"
import { getLiveAdminData } from "@/lib/admin/live"
import { scheduleWorldOf } from "@/lib/admin/schedule-live"
import { settingsUpdate } from "../settings/handlers"
import { scheduleCheck } from "./find"
import { bookingsCreate } from "../bookings/handlers"
import { scheduleHold, scheduleOfferDays, scheduleSlots } from "./handlers"

// Every name resolves to a public address: tests never ask the real DNS.
vi.mock("node:dns/promises", async (original) => ({ ...(await original<typeof import("node:dns/promises")>()), lookup: async () => [{ address: "93.184.215.14", family: 4 }] }))

/**
 * The business while Jobber is still its calendar (Dec 2026): Ryan is blocked all day on weekdays by items that repeat, a second person has a real visit on one day and works the
 * rest, the company is closed on two days, and a booking needs some days' notice. Nothing may be offered inside any of it.
 */
const NOW = "2027-05-03T15:00:00Z" // Monday, May 3
const RYAN = "person_truck-1"
const TECH = "person_truck-2"
const CAL = (events: string) => `BEGIN:VCALENDAR\n${events}\nEND:VCALENDAR`
const RYAN_CAL = CAL(["BEGIN:VEVENT", "UID:block", "DTSTART;VALUE=DATE:20260907", "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "SUMMARY:Day job", "END:VEVENT", "BEGIN:VEVENT", "UID:block", "RECURRENCE-ID;VALUE=DATE:20270513", "DTSTART;VALUE=DATE:20270513", "STATUS:CANCELLED", "END:VEVENT"].join("\n"))
const TECH_CAL = CAL(["BEGIN:VEVENT", "UID:visit-77", "DTSTART;TZID=America/Denver:20270505T090000", "DTEND;TZID=America/Denver:20270505T130000", "SUMMARY:Repair", "END:VEVENT"].join("\n"))
const visitor: PublicPrincipal = { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] }

vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: async () => true }))

let db: TestDb
const office = () => ctxFor(db, readKey, NOW)
const stranger = () => ctxFor(db, visitor, NOW)
const save = (section: string, value: unknown) => callApi(ctxFor(db, adminKey, NOW), settingsUpdate, { section, value } as never)
const slots = async (ctx = office(), input: Record<string, unknown> = {}) => (await callApi(ctx, scheduleSlots, { service: "repair", town: "Erie", days: 28, ...input } as never)).data as { day: string; personId?: string; starts: string[] }[]
const daysOf = (rows: { day: string }[]) => [...new Set(rows.map((r) => r.day))].sort()

beforeAll(async () => {
  db = await apiDb()
  vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(String(url).includes("ryan") ? RYAN_CAL : TECH_CAL)))
  await db.delete(s.jobberVisit).where(eq(s.jobberVisit.isBlock, true))
  await db.update(s.visit).set({ status: "cancelled" }).where(eq(s.visit.organizationId, ORG))
  await db.update(s.person).set({ workingDays: ["mon", "tue", "wed", "thu", "fri"], hoursStart: "07:00", hoursEnd: "19:00", calendarFeedUrl: "http://getjobber.example/ryan.ics" }).where(eq(s.person.id, RYAN))
  await db.update(s.person).set({ workingDays: ["wed", "thu"], hoursStart: "09:00", hoursEnd: "17:00", calendarFeedUrl: "http://getjobber.example/tech.ics" }).where(eq(s.person.id, TECH))
})
beforeEach(async () => {
  await save("closedDates", { dates: [], yearly: [] })
  await save("bookingNotice", { days: 1 })
})
afterAll(() => {
  vi.unstubAllGlobals()
  return db.close()
})

describe("Jobber's calendar blocks our openings", () => {
  it("offers Ryan nothing on a blocked weekday, whatever his hours, except the one occurrence taken off the calendar", async () => {
    const rows = await slots()
    expect(daysOf(rows.filter((r) => r.personId === RYAN))).toEqual(["2027-05-13"])
  })
  it("offers the second person nothing before their real visit is over", async () => {
    const wed = (await slots()).find((r) => r.day === "2027-05-05" && r.personId === TECH)
    expect(wed!.starts.length).toBeGreaterThan(0)
    expect(wed!.starts.every((start) => start >= "13:00")).toBe(true)
  })
  it("a stranger reads the same open days and nothing about why", async () => {
    const rows = await slots(stranger())
    expect(daysOf(rows)).toEqual(daysOf(await slots()))
    expect(JSON.stringify(rows)).not.toMatch(/busy|Day job|personId|closed/i)
  })
  it("warns the office on a blocked day, with a time and without one", async () => {
    for (const start of ["10:00", undefined]) {
      const out = await callApi(office(), scheduleCheck, { serviceKey: "repair", town: "Erie", personId: RYAN, day: "2027-05-04", start } as never)
      expect(JSON.stringify(out)).toContain("Ryan is busy that day.")
    }
  })
  it("the Schedule draws every occurrence as the hatched band, all day", async () => {
    const data = await getLiveAdminData(ctxFor(db, adminKey, NOW))
    const band = scheduleWorldOf(data, NOW).timeOff.filter((o) => o.personId === RYAN)
    expect(band.find((o) => o.day === "2027-05-04")).toMatchObject({ start: null, end: null })
    expect(band.find((o) => o.day === "2027-09-07")).toMatchObject({ start: null, end: null })
    expect(band.some((o) => o.day === "2027-05-13" || o.day === "2027-05-08")).toBe(false)
  })
})

describe("the company's closed days", () => {
  it("offers nothing on a closed date or a day closed every year, and the office is told", async () => {
    expect(daysOf(await slots())).toEqual(expect.arrayContaining(["2027-05-06", "2027-05-12"]))
    await save("closedDates", { dates: ["2027-05-06"], yearly: ["05-12"] })
    for (const ctx of [office(), stranger()]) {
      const days = daysOf(await slots(ctx))
      expect(days).not.toContain("2027-05-06")
      expect(days).not.toContain("2027-05-12")
      expect(days).toContain("2027-05-05")
    }
    const out = await callApi(office(), scheduleCheck, { serviceKey: "repair", town: "Erie", personId: TECH, day: "2027-05-06", start: "10:00" } as never)
    expect(JSON.stringify(out)).toContain("is off")
    // the Schedule draws the day as the company's own Closed (its head and one band), not as each person's time off
    const world = scheduleWorldOf(await getLiveAdminData(ctxFor(db, adminKey, NOW)), NOW)
    expect(world.closed).toEqual(expect.arrayContaining(["2027-05-06", "2027-05-12"]))
    expect(world.closedYearly).toContain("2027-05-12")
    expect(world.timeOff.filter((o) => o.day === "2027-05-06" && o.start === null)).toEqual([])
  })
  it("refuses a day that is not one, and keeps the list in order with no repeats", async () => {
    await expect(save("closedDates", { dates: ["2027-02-30"], yearly: [] })).rejects.toThrow()
    await expect(save("closedDates", { dates: [], yearly: ["13-01"] })).rejects.toThrow()
    expect(await save("closedDates", { dates: ["2027-12-24", "2027-11-26", "2027-12-24"], yearly: ["12-25"] })).toMatchObject({ closedDates: { dates: ["2027-11-26", "2027-12-24"], yearly: ["12-25"] } })
  })
})

describe("the notice a customer's booking needs", () => {
  it("is tomorrow until someone saves another, for everyone", async () => {
    await db.update(s.person).set({ calendarFeedUrl: null }).where(and(eq(s.person.id, TECH), eq(s.person.organizationId, ORG)))
    await db.delete(s.jobberVisit).where(eq(s.jobberVisit.id, `feed:${TECH}:visit-77`))
    await db.update(s.person).set({ workingDays: ["mon", "tue", "wed", "thu", "fri"] }).where(eq(s.person.id, TECH))
    expect(daysOf(await slots(stranger()))[0]).toBe("2027-05-04")
    expect(daysOf(await slots())[0]).toBe("2027-05-04")
  })
  it("holds a stranger to the saved days, even when they ask from tomorrow, and never the office", async () => {
    await save("bookingNotice", { days: 7 })
    expect(daysOf(await slots(stranger()))[0]).toBe("2027-05-10")
    expect(daysOf(await slots(stranger(), { from: "2027-05-04" }))[0]).toBe("2027-05-10")
    expect(daysOf(await slots())[0]).toBe("2027-05-04")
    const offered = await callApi(stranger(), scheduleOfferDays, { kind: "turn-on", town: "Erie", season: 2027, zones: 8 } as never)
    expect((offered.offers as { day: string }[]).every((o) => o.day >= "2027-05-10")).toBe(true)
    expect((offered.offers as unknown[]).length).toBeGreaterThan(0)
  })
  it("refuses a notice of no days", async () => {
    await expect(save("bookingNotice", { days: 0 })).rejects.toThrow()
  })
})

describe("the days asked for and the days a booking takes are the same", () => {
  const book = (day: string, start: string) =>
    callApi(stranger(), bookingsCreate, { clientKey: `agree-${day}-${start}`, service: "repair", property: { address: "12 Agree Ln", zip: "80516", city: "Erie" }, day, start, contact: { firstName: "Dana", lastName: "Tester", email: "agree@example.com", phone: "(303) 555-0109" }, consent: { termsAccepted: true, marketingEmail: true } } as never)
  beforeAll(() => {
    vi.stubEnv("APP_BOOKING_FORM", "on")
    vi.stubEnv("APP_URL", "https://site.test")
  })
  afterAll(() => vi.unstubAllEnvs())

  it("the caller's own hold reads as free to them and busy to anyone else", async () => {
    // Ryan is blocked, so the second person is the only one free: a held start has nobody else to answer for it
    const first = (await slots(stranger())).find((d) => d.day === "2027-05-19")!
    const start = first.starts[0]!
    await callApi(stranger(), scheduleHold, { bookingKey: "agree-hold-0001", slots: [{ kind: "repair", service: "repair", town: "Erie", day: first.day, start }] } as never)
    const mine = (await slots(stranger())).find((d) => d.day === first.day)
    const theirs = (await slots()).find((d) => d.day === first.day)
    expect(mine!.starts).toContain(start)
    expect(theirs?.starts ?? []).not.toContain(start)
  })

  it("a service with no dates is offered no further ahead than a booking may go, however late the asked range starts", async () => {
    const far = await slots(stranger(), { from: "2027-06-24", days: 30 })
    // today is May 3: the rule looks 56 days on, to June 28
    expect(far.every((d) => d.day <= "2027-06-28")).toBe(true)
    const last = far.at(-1)!
    expect(await book(last.day, last.starts[0]!)).toMatchObject({ day: last.day })
    await expect(book("2027-07-07", "10:00")).rejects.toMatchObject({ code: "unprocessable" })
  })
})
