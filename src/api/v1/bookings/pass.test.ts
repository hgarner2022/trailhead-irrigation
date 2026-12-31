// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { passPlanFor, preferenceOfDay } from "@/lib/booking/pass-visits"
import { carryPassesOn } from "@/lib/pass/server/carry-on"
import { SLOT_REFUSAL } from "@/lib/scheduling/server/book-time"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { completeSession, stubStripe } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { apiDb, ctxFor, eventsOf, linesOfJob, ORG, writeKey } from "../../test-helpers"
import { scheduleHold } from "../schedule/handlers"
import { bookingsCreate, bookingsCreatePass, bookingsPassDays } from "./handlers"

const { getStripe, reachable } = vi.hoisted(() => ({ getStripe: vi.fn(), reachable: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

// A spring day: the turn-on's window is open (a day and exact time now), the blowout is months away (a Preference).
const SPRING = "2027-04-20T15:00:00Z"
// A late-summer day: the turn-on has passed, the blowout opens in a month.
const SUMMER = "2027-09-01T15:00:00Z"

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  db = await apiDb()
})
afterAll(() => db.close())
beforeEach(() => {
  resetPublicRate()
  reachable.mockResolvedValue(true)
})

const visitor = (): PublicPrincipal => ({ kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] })
let ips = 0
const asVisitor = (now = SPRING, ip = `203.0.113.${++ips}`) => makeCtx(db, visitor(), { now: new Date(now), clientIp: ip })

let n = 0
/** A pass as the form sends it, with its own finished card step. */
function fresh(over: Record<string, unknown> = {}) {
  n++
  const clientKey = `pass-client-key-${n}`
  const sessions = { [`cs_pass_${n}`]: completeSession(`cs_pass_${n}`, { purpose: "booking-setup", bookingKey: clientKey }, { last4: "4242", customer: `cus_pass_${n}`, pm: `pm_pass_${n}` }) }
  const stub = stubStripe({ sessions })
  getStripe.mockReturnValue(stub.stripe)
  return {
    stub,
    input: {
      clientKey,
      zones: 8,
      property: { address: `${200 + n} Pass Lane`, zip: "80516", city: "Erie" },
      contact: { firstName: "paula", lastName: "passer", email: `paula${n}@example.com`, phone: "(303) 555-0111" },
      card: { choice: "saved" as const, setupSessionId: `cs_pass_${n}` },
      consent: { termsAccepted: true as const },
      ...over,
    },
  }
}

/** The open times of one pass visit, as the form's calendar reads them; `pick` skips days so tests do not share one. */
async function openTimes(kind: "turn-on" | "inspection" | "blowout", ctx = asVisitor()) {
  const out = await callApi(ctx, bookingsPassDays, { kind, town: "Erie", zones: 8 })
  return out.data.map((d) => ({ kind, day: d.day, start: d.slots[0]!.start }))
}
const visitsOf = (jobId: string) => db.select().from(s.visit).where(eq(s.visit.jobId, jobId))
const jobsOfEmail = async (email: string) => {
  const [c] = await db.select().from(s.customer).where(eq(s.customer.email, email))
  return c ? db.select().from(s.job).where(eq(s.job.customerId, c.id)) : []
}

describe("bookings.createPass: a Season Pass bought in the booking form", () => {
  it("holds the visits the pass rule gives: the open visit on the day and exact time picked, the far one with its Preference and no day", async () => {
    const ctx = asVisitor()
    const [turnOn] = await openTimes("turn-on", ctx)
    const { input, stub } = fresh({ days: [turnOn], preferences: { blowout: "later" }, note: "Gate on the left", reach: "both" })
    const out = await callApi(ctx, bookingsCreatePass, input)
    expect(out).toMatchObject({ status: "reserved", season: 2027, zones: 8, address: { line1: input.property.address, town: "Erie" }, card: { brand: "visa", last4: "4242" } })
    expect(out.number).toMatch(/^TH-2027-\d{4}$/)

    // the rows a pass sale makes: the job with its season and number, sold today, from the site
    const [job] = await db.select().from(s.job).where(eq(s.job.id, out.jobId))
    expect(job).toMatchObject({ source: "site", season: 2027, soldOn: "2027-04-20", cancelledAt: null, passNumber: out.number })
    const visits = await visitsOf(out.jobId)
    expect(visits.map((v) => v.kind).sort()).toEqual(["blowout", "turn-on"])
    const timing = await loadSeasonTiming(ORG, { database: () => db })
    const plan = passPlanFor("2027-04-20", false, timing)
    // the turn-on: the exact day and time, saved as chosen by the customer, and the part of its window that day falls in
    const spring = visits.find((v) => v.kind === "turn-on")!
    expect(spring).toMatchObject({ status: "scheduled", scheduledOn: turnOn!.day, startTime: turnOn!.start, startChosenBy: "customer" })
    expect(spring.personId).toBeTruthy()
    expect(spring.preference).toBe(preferenceOfDay(plan.visits.find((v) => v.kind === "turn-on")!, turnOn!.day, timing))
    // the event says what the calendar recommended and whether it was taken
    const [spot] = await eventsOf(db, { kind: "visit.scheduled", visitId: spring.id })
    expect(spot!.detail).toMatchObject({ recommended: { day: expect.any(String), start: expect.any(String) }, tookRecommended: expect.any(Boolean) })
    // the blowout: a Preference and no day
    expect(visits.find((v) => v.kind === "blowout")).toMatchObject({ status: "unscheduled", scheduledOn: null, startTime: null, personId: null, preference: "later" })
    expect(out.visits).toEqual([
      expect.objectContaining({ kind: "turn-on", day: turnOn!.day, start: turnOn!.start }),
      expect.objectContaining({ kind: "blowout", day: null, start: null, preference: "later" }),
    ])
    // a line per visit, at the per-zone price, and the season total
    const lines = await linesOfJob(db, out.jobId)
    expect(lines).toHaveLength(2)
    expect(out.price).toBe(lines.reduce((sum, l) => sum + l.unitPrice, 0))

    // the customer and the card: kept on the customer, the default at Stripe, nothing charged
    const [customer] = await db.select().from(s.customer).where(eq(s.customer.id, job!.customerId))
    expect(customer).toMatchObject({ firstName: "Paula", lastName: "Passer", stripeCustomerId: `cus_pass_${n}`, cardLast4: "4242" })
    expect(stub.calls.customersUpdate).toHaveBeenCalledTimes(1)
    expect(stub.calls.paymentIntentsCreate).not.toHaveBeenCalled()
    expect(await db.select().from(s.charge).where(eq(s.charge.jobId, out.jobId))).toHaveLength(0)
    // consent: the Season Pass terms, no marketing, from the booking form
    const consents = await db.select().from(s.consent).where(eq(s.consent.customerId, customer!.id))
    expect(consents).toHaveLength(1)
    expect(consents[0]).toMatchObject({ source: "booking", marketingOptIn: false, marketingChannels: [] })
    expect(consents[0]!.termsAcceptedAt).not.toBeNull()
    // the story
    expect((await eventsOf(db, { jobId: out.jobId })).map((e) => e.kind)).toEqual(expect.arrayContaining(["job.sold", "visit.scheduled", "consent", "note"]))
    expect((await eventsOf(db, { kind: "card.saved", customerId: customer!.id })).length).toBe(1)
    // what the existing pass sale queues: the purchase confirmation, the onboarding task (the Home row) and the office's email; plus the date text for the visit with a day,
    // and its day-before text, because it is booked for tomorrow after today's customer-hour run
    expect(turnOn!.day).toBe("2027-04-21")
    const messages = await db.select().from(s.messageLog).where(eq(s.messageLog.customerId, customer!.id))
    expect(messages.map((m) => `${m.kind}:${m.channel}`).sort()).toEqual(["date-set:sms", "day-before:sms", "purchase-confirmation:email"])
    expect(await db.select().from(s.queueItem).where(and(eq(s.queueItem.kind, "pass-onboard"), eq(s.queueItem.key, out.jobId)))).toHaveLength(1)
    // no time range reaches the customer
    for (const m of messages) expect(m.body ?? "").not.toMatch(/between \d|\d (am|pm) (to|and) \d/i)
  })

  it("answers the pass already made for a repeat call with the same key, and makes one", async () => {
    const ctx = asVisitor()
    const [, second] = await openTimes("turn-on", ctx)
    const { input } = fresh({ days: [second] })
    const first = await callApi(ctx, bookingsCreatePass, input)
    const again = await callApi(ctx, bookingsCreatePass, input)
    expect(again.id).toBe(first.id)
    expect(await jobsOfEmail(input.contact.email)).toHaveLength(1)
    // the key is the booking's own: it cannot also make a single booking
    await expect(callApi(ctx, bookingsCreate, { clientKey: input.clientKey, service: "repair", property: input.property, contact: input.contact, day: second!.day, start: second!.start, consent: { termsAccepted: true } })).rejects.toMatchObject({ code: "conflict" })
  })

  it("refuses a time that is not open, or that others hold, and nothing of the pass stays", async () => {
    const ctx = asVisitor()
    const open = await openTimes("turn-on", ctx)
    const third = open[2]!
    // not one of the open times at all
    const never = fresh({ days: [{ ...third, start: "03:00" }] })
    await expect(callApi(ctx, bookingsCreatePass, never.input)).rejects.toMatchObject({ code: "unprocessable", message: SLOT_REFUSAL })
    // a day outside the visit's window
    const outside = fresh({ days: [{ ...third, day: "2027-08-02" }] })
    await expect(callApi(ctx, bookingsCreatePass, outside.input)).rejects.toMatchObject({ code: "unprocessable", message: SLOT_REFUSAL })
    // both people's place at that time is held by other visitors
    for (const key of ["other-hold-key-1", "other-hold-key-2"]) await callApi(asVisitor(), scheduleHold, { bookingKey: key, slots: [{ kind: "turn-on", town: "Erie", zones: 8, season: 2027, day: third.day, start: third.start }] })
    const taken = fresh({ days: [third] })
    await expect(callApi(ctx, bookingsCreatePass, taken.input)).rejects.toMatchObject({ code: "unprocessable", message: SLOT_REFUSAL })
    for (const x of [never, outside, taken]) {
      expect(await db.select().from(s.customer).where(eq(s.customer.email, x.input.contact.email))).toHaveLength(0)
      expect(await db.select().from(s.property).where(eq(s.property.address, x.input.property.address))).toHaveLength(0)
    }
    // a visit that is booked on a day now cannot be left without one
    await expect(callApi(ctx, bookingsCreatePass, fresh({ days: [] }).input)).rejects.toMatchObject({ code: "invalid" })
  })

  it("uses up the caller's own hold on the time", async () => {
    const ctx = asVisitor()
    const pick = (await openTimes("turn-on", ctx))[3]!
    const { input } = fresh({ days: [pick] })
    await callApi(ctx, scheduleHold, { bookingKey: input.clientKey, slots: [{ kind: "turn-on", town: "Erie", zones: 8, season: 2027, day: pick.day, start: pick.start }] })
    expect(await db.select().from(s.slotHold).where(eq(s.slotHold.bookingKey, input.clientKey))).toHaveLength(1)
    await callApi(ctx, bookingsCreatePass, input)
    expect(await db.select().from(s.slotHold).where(eq(s.slotHold.bookingKey, input.clientKey))).toHaveLength(0)
  })

  it("keeps the mid-season inspection's own Preference when it is added", async () => {
    const ctx = asVisitor()
    const pick = (await openTimes("turn-on", ctx))[4]!
    const { input } = fresh({ inspection: true, days: [pick], preferences: { inspection: "earlier" } })
    const out = await callApi(ctx, bookingsCreatePass, input)
    const visits = await visitsOf(out.jobId)
    expect(visits.map((v) => v.kind).sort()).toEqual(["blowout", "inspection", "turn-on"])
    expect(visits.find((v) => v.kind === "inspection")).toMatchObject({ status: "unscheduled", scheduledOn: null, preference: "earlier" })
    // left out, a far visit's Preference is the recommended one
    expect(visits.find((v) => v.kind === "blowout")!.preference).toBe("recommended")
    expect(await linesOfJob(db, out.jobId)).toHaveLength(3)
  })

  it("sells the same person a pass for a second home, and one more at either home is refused", async () => {
    const ctx = asVisitor()
    const open = await openTimes("turn-on", ctx)
    const first = fresh({ days: [open[1]] })
    await callApi(ctx, bookingsCreatePass, first.input)
    const contact = first.input.contact
    const second = fresh({ days: [open[2]], contact })
    const sold = await callApi(asVisitor(), bookingsCreatePass, second.input)
    expect(sold).toMatchObject({ status: "reserved", address: { line1: second.input.property.address } })
    const jobs = await jobsOfEmail(contact.email)
    expect(jobs).toHaveLength(2)
    expect(new Set(jobs.map((j) => j.propertyId)).size).toBe(2)
    const third = fresh({ days: [open[3]], contact, property: second.input.property })
    await expect(callApi(asVisitor(), bookingsCreatePass, third.input)).rejects.toMatchObject({ code: "invalid" })
    expect(await jobsOfEmail(contact.email)).toHaveLength(2)
  })

  it("needs a card from the anonymous caller, and is made only for the person the address belongs to", async () => {
    const ctx = asVisitor()
    const open = await openTimes("turn-on", ctx)
    const noCard = fresh({ days: [open[5]], card: { choice: "none" } })
    await expect(callApi(ctx, bookingsCreatePass, noCard.input)).rejects.toMatchObject({ code: "invalid" })
    expect(await db.select().from(s.customer).where(eq(s.customer.email, noCard.input.contact.email))).toHaveLength(0)
    // a card step made for another booking is not this pass's
    const wrong = fresh({ days: [open[5]] })
    await expect(callApi(ctx, bookingsCreatePass, { ...wrong.input, clientKey: "some-other-key-123" })).rejects.toMatchObject({ code: "unprocessable" })

    const owner = fresh({ days: [open[5]] })
    const sold = await callApi(ctx, bookingsCreatePass, owner.input)
    // the same person again already holds the season's pass
    const again = fresh({ days: [open[6]], property: owner.input.property, contact: owner.input.contact })
    await expect(callApi(asVisitor(), bookingsCreatePass, again.input)).rejects.toMatchObject({ code: "invalid" })
    // a different email at that address is not the person it belongs to
    const stranger = fresh({ days: [open[6]], property: owner.input.property })
    await expect(callApi(asVisitor(), bookingsCreatePass, stranger.input)).rejects.toMatchObject({ code: "invalid" })
    expect(await db.select().from(s.customer).where(eq(s.customer.email, stranger.input.contact.email))).toHaveLength(0)
    const [job] = await db.select().from(s.job).where(eq(s.job.id, sold.jobId))
    expect(await db.select().from(s.job).where(eq(s.job.customerId, job!.customerId))).toHaveLength(1)
  })

  it("refuses everything while the booking form is off", async () => {
    const ctx = asVisitor()
    const pick = (await openTimes("turn-on", ctx))[7]!
    const { input } = fresh({ days: [pick] })
    vi.stubEnv("APP_BOOKING_FORM", "")
    await expect(callApi(ctx, bookingsCreatePass, input)).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(ctx, bookingsPassDays, { kind: "turn-on", town: "Erie", zones: 8 })).rejects.toMatchObject({ code: "not_found" })
    expect(await db.select().from(s.customer).where(eq(s.customer.email, input.contact.email))).toHaveLength(0)
    vi.stubEnv("APP_BOOKING_FORM", "on")
    await expect(callApi(ctx, bookingsCreatePass, input)).resolves.toMatchObject({ status: "reserved" })
    await expect(callApi(ctx, bookingsPassDays, { kind: "turn-on", town: "Erie", zones: 8 })).resolves.toBeTruthy()
  })

  it("a key with the write scope may sell one with no card", async () => {
    const pick = (await openTimes("turn-on"))[8]!
    const { input } = fresh({ days: [pick], card: { choice: "none" } })
    const out = await callApi(ctxFor(db, writeKey), bookingsCreatePass, input)
    expect(out).toMatchObject({ status: "reserved", card: null })
  })
})

describe("bookings.passDays and the season dates Settings holds", () => {
  it("offers days only for a visit that is booked on a day now, inside its window, and never says who is free", async () => {
    const out = await callApi(asVisitor(), bookingsPassDays, { kind: "turn-on", town: "Erie", zones: 8 })
    const timing = await loadSeasonTiming(ORG, { database: () => db })
    expect(out.season).toBe(2027)
    expect(out.data.length).toBeGreaterThan(3)
    for (const d of out.data) {
      expect(d.day > "2027-04-20" && d.day <= `2027-${timing.windows["turn-on"].closes}`).toBe(true)
      expect(Object.keys(d.slots[0]!).sort()).toEqual(["end", "recommended", "start"])
    }
    expect(out.data.flatMap((d) => d.slots).filter((x) => x.recommended)).toHaveLength(1)
    // months away: a Preference, so no days
    expect((await callApi(asVisitor(), bookingsPassDays, { kind: "blowout", town: "Erie", zones: 8 })).data).toEqual([])
  })

  it("reads the exact-day rule from Settings, and keeps next spring's turn-on Preference for the pass that carries on", async () => {
    // On September 1 the blowout opens in a month: with the saved rule (two weeks) it takes a Preference.
    expect((await callApi(asVisitor(SUMMER), bookingsPassDays, { kind: "blowout", town: "Erie", zones: 8 })).data).toEqual([])
    const far = fresh({ preferences: { blowout: "earlier", "turn-on": "later" } })
    const sold = await callApi(asVisitor(SUMMER), bookingsCreatePass, far.input)
    const visits = await visitsOf(sold.jobId)
    // the turn-on has passed: the pass holds the blowout alone, with its Preference and no day
    expect(visits.map((v) => v.kind)).toEqual(["blowout"])
    expect(visits[0]).toMatchObject({ status: "unscheduled", scheduledOn: null, startTime: null, preference: "earlier" })
    expect((await eventsOf(db, { kind: "job.sold", jobId: sold.jobId }))[0]!.detail).toMatchObject({ source: "website", name: "Season Pass", renewalTurnOn: "later" })
    // no day, so no date text; the purchase confirmation still goes
    const [job] = await db.select().from(s.job).where(eq(s.job.id, sold.jobId))
    const sent = await db.select().from(s.messageLog).where(eq(s.messageLog.customerId, job!.customerId))
    expect(sent.map((m) => `${m.kind}:${m.channel}`)).toEqual(["purchase-confirmation:email"])
    // the email says the Preference the customer chose, in the account's words, and when it is scheduled, once; never "Ryan sets the day"
    expect(sent[0]!.body).toMatch(/Your visits\nFall blowout: Preference: Early season, [a-z]+ October\n/)
    expect(sent[0]!.body.match(/We'll schedule it about two weeks before and tell you the day and time\./g)).toHaveLength(1)
    expect(sent[0]!.body).not.toMatch(/Ryan sets the day|Who is coming/)

    // Settings › Services › Season Pass timing saved to 45 days: the same blowout is now booked on a day and exact time.
    const [org] = await db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, ORG))
    await db.update(s.organization).set({ settings: { ...org!.settings, seasonPass: { ...org!.settings.seasonPass, exactWithinDays: 45 } as never } }).where(eq(s.organization.id, ORG))
    try {
      const ctx = asVisitor(SUMMER)
      const days = await callApi(ctx, bookingsPassDays, { kind: "blowout", town: "Erie", zones: 8 })
      expect(days.data.length).toBeGreaterThan(0)
      const timing = await loadSeasonTiming(ORG, { database: () => db })
      expect(days.data[0]!.day >= `2027-${timing.windows.blowout.opens}`).toBe(true)
      const pick = { kind: "blowout" as const, day: days.data[0]!.day, start: days.data[0]!.slots[0]!.start }
      // the Preference alone is no longer enough
      await expect(callApi(ctx, bookingsCreatePass, fresh({ preferences: { blowout: "later" } }).input)).rejects.toMatchObject({ code: "invalid" })
      const exact = await callApi(ctx, bookingsCreatePass, fresh({ days: [pick] }).input)
      expect((await visitsOf(exact.jobId))[0]).toMatchObject({ kind: "blowout", status: "scheduled", scheduledOn: pick.day, startTime: pick.start, startChosenBy: "customer" })
    } finally {
      await db.update(s.organization).set({ settings: org!.settings }).where(eq(s.organization.id, ORG))
    }

    // the pass bought in September carries on once its blowout is done: next spring's turn-on has the Preference its buyer gave
    await db.update(s.visit).set({ status: "completed" }).where(eq(s.visit.jobId, sold.jobId))
    await carryPassesOn(db, { organizationId: ORG, today: "2027-11-20", now: new Date("2027-11-20T17:00:00Z") })
    const next = (await db.select().from(s.job).where(eq(s.job.customerId, job!.customerId))).find((j) => j.season === 2028)!
    const carried = await visitsOf(next.id)
    expect(carried.find((v) => v.kind === "turn-on")!.preference).toBe("later")
    expect(carried.find((v) => v.kind === "blowout")!.preference).toBe("earlier")
  })
})
