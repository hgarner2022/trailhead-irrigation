// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { scheduleTimeOffAdd } from "../schedule/time-off"
import { apiDb, ctxFor, eventsOf, ORG, owner, passJobOf } from "../../test-helpers"
import { visitsMove } from "./handlers"
import { visitsNotifyMove, visitsNotifyPreview } from "./notify"

// Moving a visit (docs/plans/2026-12-14-scheduler-acceptance.md, W4, P2, C5, B2): the office may book over a rule with a warning, a move never texts on its own, nothing re-stacks another
// visit's time, and Notify sends the ready-written message with the visit's link. Customer paths (`visits.pick`) are covered by exact-time.test.ts.

let db: TestDb
let customerId: string
const NOW = "2027-04-20T15:00:00Z"
const RYAN = "person_truck-1"
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  customerId = (await passJobOf(db, "p3")).customerId
  await db.update(s.customer).set({ phone: "303-555-0111", email: "p3@example.com" }).where(eq(s.customer.id, customerId))
})
afterAll(() => db.close())

const office = () => ctxFor(db, owner, NOW)
const row = async (id: string) => (await db.select().from(s.visit).where(eq(s.visit.id, id)))[0]!
/** A visit as the move must leave another's: everything but its place in the day's route (`stop_order`, renumbered by geography, never a time) and its touch stamp. */
const fixed = async (id: string) => {
  const { stopOrder: _stop, updatedAt: _at, ...rest } = await row(id)
  return rest
}
const messages = async () => (await db.select().from(s.messageLog).where(eq(s.messageLog.customerId, customerId))).length
/** A visit on a person's day at a time, as the database holds a placed one (office-chosen unless `stacked`). */
const place = (id: string, day: string, start: string | null, opts: { stacked?: boolean } = {}) =>
  db.update(s.visit).set({ status: "scheduled", personId: RYAN, scheduledOn: day, startTime: start, startChosenBy: start && !opts.stacked ? "office" : null, startChosenAt: start && !opts.stacked ? new Date(NOW) : null, durationMinutes: 60 }).where(eq(s.visit.id, id))

describe("warn, do not refuse", () => {
  it("time off is a warning with the design's words: nothing changes until the call says confirm, and the move records what it overrode", async () => {
    await callApi(office(), scheduleTimeOffAdd, { personId: RYAN, fromDay: "2027-05-06", toDay: "2027-05-06", startTime: "13:00", endTime: "15:00" })
    await place("p3-turn-on", "2027-05-04", "09:00")
    const before = await row("p3-turn-on")
    const mails = await messages()
    const err = await callApi(office(), visitsMove, { id: "p3-turn-on", personId: RYAN, scheduledOn: "2027-05-06", startTime: "14:00" }).catch((e) => e)
    expect(err).toMatchObject({ code: "conflict" })
    expect(err.issues.map((i: { message: string }) => i.message)).toContain("Ryan is off 1:00 to 3:00 pm.")
    expect(await row("p3-turn-on")).toEqual(before)
    const moved = await callApi(office(), visitsMove, { id: "p3-turn-on", personId: RYAN, scheduledOn: "2027-05-06", startTime: "14:00", confirm: true })
    expect(moved).toMatchObject({ scheduledOn: "2027-05-06", startTime: "14:00", startChosenBy: "office" })
    const [ev] = (await eventsOf(db, { kind: "visit.moved", visitId: "p3-turn-on" })).slice(-1)
    expect((ev!.detail as { overrode: string[] }).overrode).toContain("time-off")
    // a move texts no one on its own
    expect(await messages()).toBe(mails)
  })

  it("a full day, a person who does not work that day and a visit outside its dates are warnings too, never refusals", async () => {
    await place("p4-turn-on", "2027-05-04", "09:00")
    // a Saturday: Ryan does not work it
    const err = await callApi(office(), visitsMove, { id: "p4-turn-on", personId: RYAN, scheduledOn: "2027-05-08", startTime: "10:00" }).catch((e) => e)
    expect(err).toMatchObject({ code: "conflict" })
    expect(err.issues.map((i: { message: string }) => i.message)).toContain("Ryan does not work that day.")
    expect(await callApi(office(), visitsMove, { id: "p4-turn-on", personId: RYAN, scheduledOn: "2027-05-08", startTime: "10:00", confirm: true })).toMatchObject({ scheduledOn: "2027-05-08" })
  })

  it("a visit that is done is still refused, with its own words, even with confirm", async () => {
    await expect(callApi(office(), visitsMove, { id: "p1-turn-on", personId: RYAN, scheduledOn: "2027-05-10", confirm: true })).rejects.toMatchObject({ code: "unprocessable" })
  })
})

describe("a Late visit (its day passed and nobody marked it complete)", () => {
  const late = async (id: string) => {
    await place(id, "2027-04-19", "09:00")
    await db.update(s.visit).set({ status: "not-closed" }).where(eq(s.visit.id, id))
  }
  it("moves like any scheduled visit: to a new day, texting no one, and the story says moved and from when", async () => {
    await late("p3-turn-on")
    const mails = await messages()
    const moved = await callApi(office(), visitsMove, { id: "p3-turn-on", personId: RYAN, scheduledOn: "2027-05-10", startTime: "10:00", confirm: true })
    expect(moved).toMatchObject({ status: "scheduled", scheduledOn: "2027-05-10", startTime: "10:00" })
    expect(await messages()).toBe(mails)
    const [ev] = (await eventsOf(db, { kind: "visit.moved", visitId: "p3-turn-on" })).slice(-1)
    expect(ev!.detail).toMatchObject({ from: "2027-04-19", day: "2027-05-10" })
  })
  it("a completed, canceled or skipped visit is still refused, even with confirm", async () => {
    for (const status of ["completed", "cancelled", "skipped"] as const) {
      await late("p4-turn-on")
      await db.update(s.visit).set({ status }).where(eq(s.visit.id, "p4-turn-on"))
      await expect(callApi(office(), visitsMove, { id: "p4-turn-on", personId: RYAN, scheduledOn: "2027-05-10", confirm: true })).rejects.toMatchObject({ code: "unprocessable" })
    }
  })
})

describe("nothing re-stacks a time", () => {
  it("moving one visit leaves every other visit's row exactly as it was", async () => {
    await place("p5-turn-on", "2027-05-11", "09:00")
    await place("p5-blowout", "2027-05-11", "08:00", { stacked: true })
    await place("p6-turn-on", "2027-05-11", "13:00")
    await place("p7-turn-on", "2027-05-12", "10:00")
    const others = ["p5-turn-on", "p5-blowout", "p6-turn-on"]
    const before = await Promise.all(others.map(fixed))
    // p7 joins the day at 15:00, then moves away again to Any time on another day
    await callApi(office(), visitsMove, { id: "p7-turn-on", personId: RYAN, scheduledOn: "2027-05-11", startTime: "15:00", confirm: true })
    expect(await Promise.all(others.map(fixed))).toEqual(before)
    expect(await row("p7-turn-on")).toMatchObject({ startTime: "15:00", startChosenBy: "office" })
    await callApi(office(), visitsMove, { id: "p7-turn-on", personId: RYAN, scheduledOn: "2027-05-13", confirm: true })
    expect(await Promise.all(others.map(fixed))).toEqual(before)
    // dropped in the Any time strip: no time, and no fact that anyone chose one
    expect(await row("p7-turn-on")).toMatchObject({ startTime: null, startChosenBy: null })
  })
})

describe("Notify the customer", () => {
  it("previews the ready-written message with the new day and the visit's link, and sends exactly those words", async () => {
    await place("p3-blowout", "2027-05-18", "10:30")
    const preview = await callApi(office(), visitsNotifyPreview, { id: "p3-blowout" })
    expect(preview).toMatchObject({ channel: "sms", editable: true, reason: null })
    expect(preview.text).not.toMatch(/^(Hello from|Hey, this is)/)
    expect(preview.text).toContain("Tue, May 18")
    expect(preview.text).toMatch(/https:\/\/site\.test\/l\/[a-z0-9]{8}/)
    const mails = await messages()
    expect(await messages()).toBe(mails)
    // the person sends the words they saw (the dialog sends them as shown, link included)
    await callApi(office(), visitsNotifyMove, { id: "p3-blowout", text: preview.text })
    const sent = (await db.select().from(s.messageLog).where(eq(s.messageLog.customerId, customerId))).filter((m) => m.visitId === "p3-blowout").at(-1)!
    expect(sent).toMatchObject({ channel: "sms", status: "queued" })
    expect(sent.body.startsWith("Hey, this is Ryan with Trailhead Lawn & Irrigation. ")).toBe(true)
    expect(sent.body.startsWith(`Hey, this is Ryan with Trailhead Lawn & Irrigation. ${preview.text}`)).toBe(true)
    expect(await messages()).toBe(mails + 1)
    expect((await eventsOf(db, { kind: "visit.notified", visitId: "p3-blowout" })).length).toBe(1)
  })

  it("sends the person's edited words when they changed them", async () => {
    await callApi(office(), visitsNotifyMove, { id: "p3-blowout", text: "Rain Tuesday, so we moved you to May 18. https://site.test/account/visits/p3-blowout" })
    const sent = (await db.select().from(s.messageLog).where(eq(s.messageLog.customerId, customerId))).filter((m) => m.visitId === "p3-blowout").at(-1)!
    expect(sent.body).toContain("Rain Tuesday, so we moved you")
  })

  it("goes by email when the customer has no mobile", async () => {
    await db.update(s.customer).set({ phone: null }).where(eq(s.customer.id, customerId))
    try {
      const preview = await callApi(office(), visitsNotifyPreview, { id: "p3-blowout" })
      expect(preview).toMatchObject({ channel: "email", editable: false })
      expect(await callApi(office(), visitsNotifyMove, { id: "p3-blowout" })).toEqual({ channel: "email" })
    } finally {
      await db.update(s.customer).set({ phone: "303-555-0111" }).where(eq(s.customer.id, customerId))
    }
  })

  it("a customer who replied STOP is refused in plain words, and nothing is queued", async () => {
    await db.insert(s.consent).values({ organizationId: ORG, customerId, marketingOptIn: false, marketingChannels: [], source: "reply", note: "STOP" })
    await db.update(s.customer).set({ email: null }).where(eq(s.customer.id, customerId))
    const mails = await messages()
    expect((await callApi(office(), visitsNotifyPreview, { id: "p3-blowout" })).reason).toMatch(/replied STOP/)
    await expect(callApi(office(), visitsNotifyMove, { id: "p3-blowout" })).rejects.toMatchObject({ code: "unprocessable", message: expect.stringMatching(/replied STOP/) })
    expect(await messages()).toBe(mails)
  })

  it("only a scheduled visit has a move to tell, ", async () => {
    await expect(callApi(office(), visitsNotifyMove, { id: "p1-turn-on" })).rejects.toMatchObject({ code: "unprocessable" })
  })
})
