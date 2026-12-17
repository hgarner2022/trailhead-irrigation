// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { apiDb, passJobOf, setPass, ctxFor, customerPerson, eventsOf } from "../../test-helpers"
import { passesGet } from "../passes/handlers"
import { visitsAreaDays, visitsPick } from "./handlers"

let db: TestDb
let customerId: string
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  customerId = (await passJobOf(db, "p3")).customerId
  await setPass(db, "p3", { needsCustomerHome: true })
  await db.update(s.customer).set({ phone: "303-555-0100", email: "p3@example.com" }).where(eq(s.customer.id, customerId))
})
afterAll(() => db.close())

const me = () => ctxFor(db, customerPerson(customerId, "p3@example.com"))

describe("a canceled job", () => {
  it("refuses a pick and the area days once the job is canceled", async () => {
    const job = await passJobOf(db, "p3")
    await db.update(s.job).set({ cancelledAt: new Date("2027-04-01T12:00:00Z") }).where(eq(s.job.id, job.id))
    try {
      await expect(callApi(me(), visitsAreaDays, { id: "p3-turn-on" })).rejects.toMatchObject({ code: "unprocessable", message: "This pass is not open" })
      await expect(callApi(me(), visitsPick, { id: "p3-turn-on", day: "2027-05-05" })).rejects.toMatchObject({ code: "unprocessable", message: "This pass is not open" })
    } finally {
      await db.update(s.job).set({ cancelledAt: null }).where(eq(s.job.id, job.id))
    }
  })
})

describe("a Season Pass visit with a Preference", () => {
  const prefer = (preference: "earlier" | "recommended" | "later" | null) => db.update(s.visit).set({ preference }).where(eq(s.visit.id, "p3-turn-on"))

  it("is offered the open days inside its Preference, with one time recommended, and the plain soonest days without one", async () => {
    const plain = (await callApi(me(), visitsAreaDays, { id: "p3-turn-on", count: 5 })).days
    try {
      await prefer("later")
      const { days, offers } = await callApi(me(), visitsAreaDays, { id: "p3-turn-on", count: 5 })
      expect(days).toHaveLength(5)
      for (const d of days) expect(d >= "2027-05-16" && d <= "2027-05-31").toBe(true)
      expect(days).not.toEqual(plain)
      expect(offers.flatMap((o) => o.slots).filter((x) => x.recommended)).toHaveLength(1)
      // a day outside the Preference that the plain rule offers is not accepted while the Preference has days of its own
      await expect(callApi(me(), visitsPick, { id: "p3-turn-on", day: plain[0]! })).rejects.toMatchObject({ code: "unprocessable" })
    } finally {
      await prefer(null)
    }
  })

  it("falls back to the season's open days once the Preference has passed", async () => {
    const plain = (await callApi(me(), visitsAreaDays, { id: "p3-turn-on", count: 5 })).days
    const late = ctxFor(db, customerPerson(customerId, "p3@example.com"), "2027-05-20T18:00:00Z")
    try {
      await prefer("earlier")
      const { days } = await callApi(late, visitsAreaDays, { id: "p3-turn-on", count: 5 })
      expect(days.length).toBeGreaterThan(0)
      for (const d of days) expect(d > "2027-05-20").toBe(true)
    } finally {
      await prefer(null)
    }
    expect((await callApi(me(), visitsAreaDays, { id: "p3-turn-on", count: 5 })).days).toEqual(plain)
  })
})

describe("visits.areaDays and visits.pick", () => {
  it("offers up to three days inside the window, none earlier than tomorrow, each with its open starts and exactly one time marked recommended, and nothing about why", async () => {
    const { days } = await callApi(me(), visitsAreaDays, { id: "p3-turn-on" })
    expect(days.length).toBeGreaterThan(0)
    expect(days.length).toBeLessThanOrEqual(3)
    expect(days).toEqual([...days].sort())
    for (const d of days) {
      expect(d >= "2027-04-21").toBe(true)
      expect(d <= "2027-05-31").toBe(true)
      expect([0, 6]).not.toContain(new Date(`${d}T12:00:00Z`).getUTCDay())
    }
    const { offers } = await callApi(me(), visitsAreaDays, { id: "p3-turn-on" })
    expect(offers.map((o) => o.day)).toEqual(days)
    // the customer reads the day, the open starts and the one the engine suggests (design 5.2): no person, label, tier or added minutes
    expect(offers.flatMap((o) => o.slots).filter((x) => x.recommended)).toHaveLength(1)
    for (const o of offers) {
      expect(Object.keys(o).sort()).toEqual(["day", "slots"])
      expect(o.slots.length).toBeGreaterThan(0)
      expect(Object.keys(o.slots[0]!).sort()).toEqual(["end", "recommended", "start"])
      expect(o.slots[0]).toMatchObject({ end: expect.stringMatching(/^\d\d:\d\d$/) })
    }
  })

  it("books the picked day with a person, texts the date, and texts again when the day changes", async () => {
    // Tomorrow is offered but is inside the 24-hour rule once picked, so this test picks the first day that can still be changed.
    const days = (await callApi(me(), visitsAreaDays, { id: "p3-turn-on", count: 5 })).days.filter((d) => d >= "2027-04-22")
    const out = await callApi(me(), visitsPick, { id: "p3-turn-on", day: days[0]! })
    expect(out).toMatchObject({ status: "scheduled", scheduledOn: days[0], awaitingPick: false })
    expect(out.personName).toMatch(/^(Ryan Garner|Tech Two)$/)
    expect(out.truckName).toBe(out.personName)
    const pass = await callApi(me(), passesGet, { id: "p3" })
    expect(pass.visits.find((v) => v.kind === "turn-on")).toMatchObject({ scheduledOn: days[0], personName: out.personName })
    let texts = (await db.select().from(s.messageLog)).filter((m) => m.visitId === "p3-turn-on")
    expect(texts).toHaveLength(1)
    expect(texts[0]).toMatchObject({ channel: "sms", kind: "date-set", to: "303-555-0100", status: "queued" })
    expect(texts[0]!.body).toMatch(/Doesn't work\? Pick another day: https:\/\/site\.test\/account\/visits\/p3-turn-on\?t=\d+\.[A-Za-z0-9_-]+/)
    const second = (await callApi(me(), visitsAreaDays, { id: "p3-turn-on", count: 5 })).days.find((d) => d !== days[0] && d >= "2027-04-22")
    await callApi(me(), visitsPick, { id: "p3-turn-on", day: second! })
    texts = (await db.select().from(s.messageLog)).filter((m) => m.visitId === "p3-turn-on")
    expect(texts.map((m) => m.kind).sort()).toEqual(["date-moved", "date-set"])
    // One event per pick, written by the customer: `visit.scheduled` the first time, `visit.moved` once the visit had a day (never both for one action).
    expect(await eventsOf(db, { visitId: "p3-turn-on", kind: "visit.scheduled" })).toMatchObject([{ about: "visit", aboutId: "p3-turn-on", customerId, who: "customer", detail: { name: "Spring turn-on", day: days[0], from: null, personId: expect.any(String) } }])
    expect(await eventsOf(db, { visitId: "p3-turn-on", kind: "visit.moved" })).toMatchObject([{ who: "customer", detail: { day: second, from: days[0] } }])
  })

  it("refuses a day that was not offered, and another customer's visit", async () => {
    await expect(callApi(me(), visitsPick, { id: "p3-turn-on", day: "2027-05-02" })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(callApi(me(), visitsPick, { id: "p3-turn-on", day: "2027-09-01" })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(callApi(ctxFor(db, customerPerson("someone-else")), visitsAreaDays, { id: "p3-turn-on" })).rejects.toMatchObject({ code: "forbidden" })
    expect(await eventsOf(db, { visitId: "p3-turn-on" })).toHaveLength(2)
  })

  it("offers the same choice whether or not the pass is marked as needing the customer home", async () => {
    await setPass(db, "p3", { needsCustomerHome: false })
    const days = (await callApi(me(), visitsAreaDays, { id: "p3-turn-on", count: 5 })).days.filter((d) => d >= "2027-04-22")
    expect(days.length).toBeGreaterThan(0)
    await expect(callApi(me(), visitsPick, { id: "p3-turn-on", day: days[0]! })).resolves.toMatchObject({ status: "scheduled", scheduledOn: days[0] })
    await setPass(db, "p3", { needsCustomerHome: true })
  })

  it("emails the date when the customer has no mobile number", async () => {
    await setPass(db, "p3", { needsCustomerHome: true })
    await db.update(s.customer).set({ phone: null }).where(eq(s.customer.id, customerId))
    await db.update(s.visit).set({ status: "unscheduled", scheduledOn: null, personId: null }).where(eq(s.visit.id, "p3-turn-on"))
    const { days } = await callApi(me(), visitsAreaDays, { id: "p3-blowout" })
    expect(days.length).toBeGreaterThan(0)
    const offered = (await callApi(me(), visitsAreaDays, { id: "p3-turn-on" })).days
    expect(offered).toHaveLength(3)
    // a day not texted before, since a repeat of the same day adds no second message
    const out = await callApi(me(), visitsPick, { id: "p3-turn-on", day: offered[2]! })
    expect(out.status).toBe("scheduled")
    const mail = (await db.select().from(s.messageLog)).filter((m) => m.visitId === "p3-turn-on" && m.channel === "email")
    expect(mail).toHaveLength(1)
    expect(mail[0]).toMatchObject({ kind: "date-set", to: "p3@example.com" })
  })

  it("leaves off a day both people's Jobber calendars block", async () => {
    await db.update(s.visit).set({ status: "unscheduled", scheduledOn: null, personId: null }).where(eq(s.visit.id, "p3-turn-on"))
    const before = (await callApi(me(), visitsAreaDays, { id: "p3-turn-on" })).days
    const day = before[0]!
    const trucks = (await db.select().from(s.person)).filter((p) => p.truck !== null)
    const at = (d: string, h: number) => new Date(`${d}T${String(h).padStart(2, "0")}:00:00Z`)
    for (const [i, truck] of trucks.entries())
      await db.insert(s.jobberVisit).values({ id: `feed:${truck.id}:block-${i}`, organizationId: truck.organizationId, isBlock: true, title: "Out", startAt: at(day, 6), endAt: new Date(at(day, 6).getTime() + 30 * 3_600_000) })
    const after = (await callApi(me(), visitsAreaDays, { id: "p3-turn-on" })).days
    expect(after).not.toContain(day)
    expect(after.length).toBeGreaterThan(0)
  })
})
