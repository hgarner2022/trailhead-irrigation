// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq, inArray } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { completeSession, stubStripe } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { apiDb, ctxFor, eventsOf, linesOfJob, ORG, readKey, writeKey } from "../../test-helpers"
import { scheduleHold, scheduleSlots } from "../schedule/handlers"
import { bookingsCardSession, bookingsCreate } from "./handlers"
import type { BookedOutput } from "./schemas"
import { nextRun } from "@/lib/booking/pass-visits"
import { DEFAULT_TIMING } from "@/lib/settings/season-windows"
import { DEFAULT_BOOKING_LIMITS } from "@/lib/settings/defaults"
const { bookingsPerEmailPerHour: MAX_BOOKINGS_PER_EMAIL_PER_HOUR, siteRequestsPerDay: MAX_PUBLIC_REQUESTS_PER_DAY, siteRequestsPerHour: MAX_PUBLIC_REQUESTS_PER_HOUR, siteBookingsPerDay: MAX_SITE_BOOKINGS_PER_DAY, siteBookingsPerHour: MAX_SITE_BOOKINGS_PER_HOUR } = DEFAULT_BOOKING_LIMITS

const { getStripe, reachable } = vi.hoisted(() => ({ getStripe: vi.fn(), reachable: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
const NOW = "2027-04-20T15:00:00Z"
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  db = await apiDb()
})
afterAll(() => db.close())
// Each test runs five hours after the one before, so the site-wide caps on anonymous bookings count only the last few tests' own bookings.
let tick = 0
const STEP = 5 * 3_600_000
afterEach(() => { tick++ })
beforeEach(() => {
  resetPublicRate()
  reachable.mockResolvedValue(true)
})

/** A booking call that is expected to book: the answer is narrowed to the booked shape (a request answer is tested on its own). */
const callBooking = async (ctx: Parameters<typeof callApi>[0], input: unknown) => (await callApi(ctx, bookingsCreate, input)) as BookedOutput

const visitor = (): PublicPrincipal => ({ kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] })
const asVisitor = (ip = "203.0.113.5") => makeCtx(db, visitor(), { now: new Date(Date.parse(NOW) + tick * STEP), clientIp: ip })

let n = 0
const fresh = (over: Record<string, unknown> = {}) => {
  n++
  return {
    clientKey: `client-key-${n}-${Math.random().toString(36).slice(2, 8)}`,
    service: "repair",
    property: { address: `${100 + n} Test Lane`, zip: "80516", city: "Erie" },
    contact: { firstName: "dana", lastName: "tester", email: `dana${n}@example.com`, phone: "(303) 555-0101" },
    consent: { termsAccepted: true as const, marketingEmail: true },
    ...over,
  }
}

/** The open slots for a service in Erie, soonest first, as a visitor sees them. */
async function slots(service = "repair", zones?: number) {
  const out = await callApi(asVisitor(), scheduleSlots, { service, town: "Erie", zones, from: "2027-04-22", days: 45 })
  // a visitor is told the day and the start, never who is free (scheduler design 5.2)
  return out.data.flatMap((d) => d.starts.map((start) => ({ day: d.day, start })))
}
/** `n` open times on different days, so none overlaps another. */
const onDifferentDays = (open: Awaited<ReturnType<typeof slots>>, n: number, from = 0) => [...new Map(open.map((o) => [o.day, o])).values()].slice(from, from + n)
const book = async (over: Record<string, unknown> = {}, ctx = asVisitor(), pick = 0) => {
  const open = await slots(typeof over.service === "string" ? over.service : "repair", over.zones as number | undefined)
  const { day, start } = (over.day && over.start ? { day: over.day as string, start: over.start as string } : open[pick])!
  return callBooking(ctx, { ...fresh(over), day, start, ...over })
}

describe("bookings.create from the public booking form", () => {
  it("makes the customer, property, job, line and a visit with its exact time saved as chosen by the customer", async () => {
    const input = { ...fresh({ note: "Gate is on the left", mustBeHome: false, reach: "both" }), ...(await slots())[0]! }
    const out = await callBooking(asVisitor(), { ...input, day: input.day, start: input.start })
    expect(out).toMatchObject({ status: "booked", day: input.day, start: input.start, address: { line1: input.property.address, town: "Erie" }, price: 145, card: null })

    const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, out.visitId))
    expect(visit).toMatchObject({ status: "scheduled", scheduledOn: input.day, startTime: input.start, startChosenBy: "customer", kind: "repair" })
    // the visitor was never told who is free: the person is the slot's own
    expect(visit!.personId).toBeTruthy()
    const [job] = await db.select().from(s.job).where(eq(s.job.id, out.jobId))
    expect(job).toMatchObject({ source: "site", soldOn: "2027-04-20", season: null })
    const [customer] = await db.select().from(s.customer).where(eq(s.customer.id, job!.customerId))
    // stored the way it prints
    expect(customer).toMatchObject({ firstName: "Dana", lastName: "Tester", email: input.contact.email, phone: "+13035550101", contactBy: "both" })
    const lines = await linesOfJob(db, out.jobId)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ unitPrice: 145, visitId: out.visitId, serviceKey: "repair" })

    // the story: sold, scheduled by the customer with the time, consent, the note
    expect((await eventsOf(db, { jobId: out.jobId })).map((e) => [e.kind, e.who])).toEqual(expect.arrayContaining([["job.sold", "customer"], ["visit.scheduled", "customer"], ["consent", "customer"], ["note", "customer"]]))
    expect((await eventsOf(db, { kind: "visit.scheduled", visitId: out.visitId }))[0]!.detail).toMatchObject({ startTime: input.start, day: input.day })
    // consent: terms and the one-off's email opt-in, source "booking"
    const [consent] = await db.select().from(s.consent).where(eq(s.consent.customerId, customer!.id))
    expect(consent).toMatchObject({ source: "booking", marketingOptIn: true, marketingChannels: ["email"] })
    expect(consent!.termsAcceptedAt).not.toBeNull()
    // the address will be geocoded
    expect(await db.select().from(s.queueItem).where(and(eq(s.queueItem.kind, "geocode"), eq(s.queueItem.key, job!.propertyId)))).toHaveLength(1)
  })

  it("tells the customer with the confirmation email and the date text, and the office with one Home row and one email", async () => {
    const out = await book({ reach: "both" }, asVisitor(), 1)
    const rows = await db.select().from(s.messageLog).where(eq(s.messageLog.visitId, out.visitId))
    expect(rows.map((r) => `${r.kind}:${r.channel}`).sort()).toEqual(["booking-confirmation:email", "date-set:sms"])
    // the exact time is in both, at once
    for (const r of rows) expect(r.body).toContain(out.start.startsWith("0") ? out.start.slice(1, 2) : out.start.slice(0, 2))
    const alerts = await db.select().from(s.adminAlert).where(eq(s.adminAlert.jobId, out.jobId))
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toMatchObject({ kind: "customer-changed" })
    expect(alerts[0]!.message).toMatch(/booked Sprinkler repair/)
    expect(alerts[0]!.key.startsWith(`${out.visitId}:`)).toBe(true)
    const staff = (await db.select().from(s.queueItem).where(eq(s.queueItem.kind, "message"))).filter((q) => q.key.startsWith(`admin-alert:new-booking:${out.visitId}`))
    expect(staff.length).toBeGreaterThan(0)
  })

  it("sends only the channel the customer chose", async () => {
    const email = await book({ reach: "email" }, asVisitor(), 2)
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.visitId, email.visitId))).map((r) => r.kind)).toEqual(["booking-confirmation"])
    const text = await book({ reach: "text" }, asVisitor(), 3)
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.visitId, text.visitId))).map((r) => r.kind)).toEqual(["date-set"])
    // the answer is kept on the customer, for every later message (`customer.contact_by`)
    const kept = async (jobId: string) => (await db.select({ contactBy: s.customer.contactBy }).from(s.customer).innerJoin(s.job, eq(s.job.customerId, s.customer.id)).where(eq(s.job.id, jobId)))[0]!.contactBy
    expect([await kept(email.jobId), await kept(text.jobId)]).toEqual(["email", "text"])
  })

  it("is idempotent on the client key: a repeat answers the booking already made", async () => {
    const input = { ...fresh(), ...(await slots())[4]! }
    const a = await callBooking(asVisitor(), input)
    const b = await callBooking(asVisitor(), input)
    expect(b).toEqual(a)
    expect(await db.select().from(s.job).where(eq(s.job.propertyId, (await db.select().from(s.job).where(eq(s.job.id, a.jobId)))[0]!.propertyId))).toHaveLength(1)
    expect(await db.select().from(s.visit).where(eq(s.visit.jobId, a.jobId))).toHaveLength(1)
    // the same key for a different booking is refused, not merged
    await expect(callBooking(asVisitor(), { ...input, contact: { ...input.contact, firstName: "Other" } })).rejects.toMatchObject({ code: "conflict" })
  })

  it("uses up the hold this caller made on the slot", async () => {
    const pick = (await slots())[5]!
    const key = "hold-key-for-booking-1"
    await callApi(asVisitor("198.51.100.9"), scheduleHold, { bookingKey: key, slots: [{ kind: "repair", service: "repair", town: "Erie", day: pick.day, start: pick.start }] })
    expect(await db.select().from(s.slotHold).where(eq(s.slotHold.bookingKey, key))).toHaveLength(1)
    const out = await callBooking(asVisitor("198.51.100.9"), { ...fresh({ clientKey: key }), day: pick.day, start: pick.start })
    expect(out.start).toBe(pick.start)
    expect(await db.select().from(s.slotHold).where(eq(s.slotHold.bookingKey, key))).toHaveLength(0)
  })

  it("refuses a slot another caller holds", async () => {
    const pick = (await slots())[6]!
    // a start is open while anyone is free at it: other callers hold it once per person on the schedule, and then it is no longer on offer
    const crew = (await db.select().from(s.person)).filter((p) => p.active)
    for (let i = 0; i < crew.length; i++) await callApi(asVisitor(`198.51.100.${20 + i}`), scheduleHold, { bookingKey: `hold-key-other-person-${i}`, slots: [{ kind: "repair", service: "repair", town: "Erie", day: pick.day, start: pick.start }] }).catch(() => null)
    await expect(callBooking(asVisitor("198.51.100.11"), { ...fresh(), day: pick.day, start: pick.start })).rejects.toMatchObject({ code: "unprocessable", message: "That day is not one of the days on offer; pick another." })
  })
})

describe("what bookings.create refuses, leaving nothing behind", () => {
  const nothingNew = async (before: { jobs: number; customers: number }) => {
    expect((await db.select().from(s.job)).length).toBe(before.jobs)
    expect((await db.select().from(s.customer)).length).toBe(before.customers)
  }
  const counts = async () => ({ jobs: (await db.select().from(s.job)).length, customers: (await db.select().from(s.customer)).length })

  it("a time that is not open, a day with no time, a read key, and bad input", async () => {
    const before = await counts()
    const pick = (await slots())[0]!
    await expect(callBooking(asVisitor(), { ...fresh(), day: pick.day, start: "03:15" })).rejects.toMatchObject({ code: "unprocessable", message: "That day is not one of the days on offer; pick another." })
    await expect(callBooking(asVisitor(), { ...fresh(), day: "2027-04-25", start: pick.start })).rejects.toMatchObject({ code: "unprocessable" })
    await expect(callBooking(ctxFor(db, readKey), { ...fresh(), ...pick })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callBooking(asVisitor(), { ...fresh(), ...pick, consent: { termsAccepted: false } })).rejects.toMatchObject({ code: "invalid" })
    await expect(callBooking(asVisitor(), { ...fresh(), day: pick.day })).rejects.toMatchObject({ code: "invalid" })
    await nothingNew(before)
  })

  it("an address outside the six cities, and an email with no mail server", async () => {
    const before = await counts()
    const pick = (await slots())[0]!
    await expect(callBooking(asVisitor(), { ...fresh({ property: { address: "9 Far Rd", zip: "80301", city: "Boulder" } }), ...pick })).rejects.toMatchObject({ code: "unprocessable", issues: [{ message: "out-of-area" }] })
    reachable.mockResolvedValue(false)
    await expect(callBooking(asVisitor(), { ...fresh(), ...pick })).rejects.toMatchObject({ code: "unprocessable", issues: [{ message: "email-unreachable" }] })
    await nothingNew(before)
  })

  it("a service that is not booked online, one that is off, one that needs zones, and zones it does not cover (a quoted service lands as a request, tested below)", async () => {
    const pick = (await slots())[0]!
    await expect(callBooking(asVisitor(), { ...fresh({ service: "consult" }), ...pick })).rejects.toBeInstanceOf(Error)
    await expect(callBooking(asVisitor(), { ...fresh({ service: "no-such-service" }), ...pick })).rejects.toMatchObject({ code: "invalid" })
    await expect(callBooking(asVisitor(), { ...fresh({ service: "turn-on-8" }), ...pick })).rejects.toMatchObject({ code: "invalid", issues: [{ path: "zones" }] })
    await expect(callBooking(asVisitor(), { ...fresh({ service: "turn-on-8", zones: 99 }), ...pick })).rejects.toMatchObject({ code: "invalid" })
  })
})

describe("who the booking is for", () => {
  it("the same email at the same address is the same customer and property, and the yard answers update it", async () => {
    const first = await book({ contact: { firstName: "Rae", lastName: "Known", email: "rae.known@example.com", phone: "3035550142" }, property: { address: "777 Known Way", zip: "80516" }, zones: undefined, mustBeHome: false }, asVisitor(), 7)
    const again = await book({ contact: { firstName: "Rae", lastName: "Known", email: "RAE.known@example.com", phone: "3035550142" }, property: { address: "777 known way.", zip: "80516" }, mustBeHome: true }, asVisitor(), 8)
    const [a] = await db.select().from(s.job).where(eq(s.job.id, first.jobId))
    const [b] = await db.select().from(s.job).where(eq(s.job.id, again.jobId))
    expect(b).toMatchObject({ customerId: a!.customerId, propertyId: a!.propertyId })
    // the email is never verified, so an anonymous caller does not overwrite a yard fact that is already there
    expect((await db.select().from(s.property).where(eq(s.property.id, a!.propertyId)))[0]!.mustBeHome).toBe(false)
    expect(await db.select().from(s.customer).where(eq(s.customer.email, "rae.known@example.com"))).toHaveLength(1)
  })

  it("a different email at an address we know books as the same property, is flagged for the office, and changes nothing the customer holds", async () => {
    const mine = await book({ contact: { firstName: "Owner", lastName: "Person", email: "owner.person@example.com", phone: "3035550143" }, property: { address: "888 Owner Ct", zip: "80516" }, mustBeHome: false }, asVisitor(), 9)
    const [job] = await db.select().from(s.job).where(eq(s.job.id, mine.jobId))
    const stranger = await book({ contact: { firstName: "Someone", lastName: "Else", email: "someone.else@example.com", phone: "3035550144" }, property: { address: "888 owner ct", zip: "80516" }, mustBeHome: true, card: { choice: "none" } }, asVisitor(), 10)
    const [other] = await db.select().from(s.job).where(eq(s.job.id, stranger.jobId))
    expect(other).toMatchObject({ customerId: job!.customerId, propertyId: job!.propertyId })
    // not changed by someone who is not the customer
    expect((await db.select().from(s.property).where(eq(s.property.id, job!.propertyId)))[0]!.mustBeHome).toBe(false)
    const [cust] = await db.select().from(s.customer).where(eq(s.customer.id, job!.customerId))
    expect(cust).toMatchObject({ firstName: "Owner", email: "owner.person@example.com" })
    // no consent is recorded for the person on file; the office is told
    expect(await db.select().from(s.consent).where(eq(s.consent.customerId, cust!.id))).toHaveLength(1)
    expect((await eventsOf(db, { kind: "note", jobId: stranger.jobId })).some((e) => (e.detail as { text?: string }).text === "Email differs from the one on file.")).toBe(true)
    const [alert] = await db.select().from(s.adminAlert).where(eq(s.adminAlert.jobId, stranger.jobId))
    expect(alert!.message).toContain("Email differs from the one on file.")
  })

  it("an email we know at a new address adds a property to that customer and fills blanks only", async () => {
    const first = await book({ contact: { firstName: "Lee", lastName: "Two", email: "lee.two@example.com", phone: "3035550145" }, property: { address: "11 First St", zip: "80516" } }, asVisitor(), 11)
    const second = await book({ contact: { firstName: "Leigh", lastName: "Changed", email: "lee.two@example.com", phone: "3035550199" }, property: { address: "12 Second St", zip: "80516" } }, asVisitor(), 12)
    const [a] = await db.select().from(s.job).where(eq(s.job.id, first.jobId))
    const [b] = await db.select().from(s.job).where(eq(s.job.id, second.jobId))
    expect(b!.customerId).toBe(a!.customerId)
    expect(b!.propertyId).not.toBe(a!.propertyId)
    expect((await db.select().from(s.customer).where(eq(s.customer.id, a!.customerId)))[0]).toMatchObject({ firstName: "Lee", lastName: "Two", phone: "+13035550145" })
  })
})

describe("an anonymous caller who gives an email that is on file is not that customer (the email is never verified)", () => {
  const cardSession = (id: string, key: string, customer: string, last4: string) => completeSession(id, { purpose: "booking-setup", bookingKey: key }, { last4, customer })
  const customerOf = async (jobId: string) => {
    const [job] = await db.select().from(s.job).where(eq(s.job.id, jobId))
    return (await db.select().from(s.customer).where(eq(s.customer.id, job!.customerId)))[0]!
  }
  const noteTexts = async (jobId: string) => (await eventsOf(db, { kind: "note", jobId })).map((e) => (e.detail as { text?: string }).text)

  it("never replaces the card or Stripe customer on file, at a new address or at the address on file", async () => {
    const stub = stubStripe({ sessions: { cs_own: cardSession("cs_own", "own-card-key-1", "cus_own", "4242"), cs_theirs: cardSession("cs_theirs", "their-card-key-1", "cus_theirs", "1111"), cs_theirs2: cardSession("cs_theirs2", "their-card-key-2", "cus_theirs2", "2222") } })
    getStripe.mockReturnValue(stub.stripe)
    const contact = { firstName: "Vic", lastName: "Tim", email: "vic.tim@example.com", phone: "3035550160" }
    await book({ contact, property: { address: "31 Victim Way", zip: "80516" }, clientKey: "own-card-key-1", card: { choice: "saved", setupSessionId: "cs_own" } }, asVisitor(), 20)
    const updates = stub.calls.customersUpdate.mock.calls.length
    // a stranger gives the same email at a new address
    const atNew = await book({ contact, property: { address: "32 Stranger Way", zip: "80516" }, clientKey: "their-card-key-1", card: { choice: "saved", setupSessionId: "cs_theirs" } }, asVisitor(), 21)
    expect(atNew.card).toBeNull()
    expect(await customerOf(atNew.jobId)).toMatchObject({ stripeCustomerId: "cus_own", cardLast4: "4242" })
    // and the same email at the address on file
    const atOld = await book({ contact, property: { address: "31 Victim Way", zip: "80516" }, clientKey: "their-card-key-2", card: { choice: "saved", setupSessionId: "cs_theirs2" } }, asVisitor(), 22)
    expect(atOld.card).toBeNull()
    expect(await customerOf(atOld.jobId)).toMatchObject({ stripeCustomerId: "cus_own", cardLast4: "4242" })
    expect(stub.calls.customersUpdate.mock.calls.length).toBe(updates)
    for (const out of [atNew, atOld]) expect(await noteTexts(out.jobId)).toContain("A card was given and not kept: the customer already has a card on file.")
  })

  it("saves the card when the customer on file has none", async () => {
    const stub = stubStripe({ sessions: { cs_first: cardSession("cs_first", "first-card-key-1", "cus_first", "4242") } })
    getStripe.mockReturnValue(stub.stripe)
    const contact = { firstName: "No", lastName: "Card", email: "no.card@example.com", phone: "3035550161" }
    await book({ contact, property: { address: "41 Nocard Way", zip: "80516" }, card: { choice: "none" } }, asVisitor(), 23)
    const again = await book({ contact, property: { address: "42 Nocard Way", zip: "80516" }, clientKey: "first-card-key-1", card: { choice: "saved", setupSessionId: "cs_first" } }, asVisitor(), 24)
    expect(again.card).toEqual({ brand: "visa", last4: "4242" })
    expect(await customerOf(again.jobId)).toMatchObject({ stripeCustomerId: "cus_first" })
  })

  it("fills blank yard facts on a property on file and never overwrites a value", async () => {
    const contact = { firstName: "Yard", lastName: "Owner", email: "yard.owner@example.com", phone: "3035550162" }
    const first = await book({ contact, property: { address: "51 Yard Way", zip: "80516" }, zones: undefined, controller: "Rachio" }, asVisitor(), 25)
    const [job] = await db.select().from(s.job).where(eq(s.job.id, first.jobId))
    expect((await db.select().from(s.property).where(eq(s.property.id, job!.propertyId)))[0]).toMatchObject({ controller: "Rachio", zones: null })
    await book({ contact, property: { address: "51 Yard Way", zip: "80516" }, zones: 6, controller: "Hunter" }, asVisitor(), 26)
    expect((await db.select().from(s.property).where(eq(s.property.id, job!.propertyId)))[0]).toMatchObject({ controller: "Rachio", zones: 6 })
    await book({ contact, property: { address: "51 Yard Way", zip: "80516" }, zones: 8 }, asVisitor(), 27)
    expect((await db.select().from(s.property).where(eq(s.property.id, job!.propertyId)))[0]).toMatchObject({ zones: 6 })
  })

  it("a staff caller keeps today's behaviour: the yard answers update the property", async () => {
    const contact = { firstName: "Staff", lastName: "Made", email: "staff.made@example.com", phone: "3035550163" }
    const staff = () => ctxFor(db, writeKey, NOW)
    const first = await book({ contact, property: { address: "61 Staff Way", zip: "80516" }, controller: "Rachio" }, staff(), 28)
    const [job] = await db.select().from(s.job).where(eq(s.job.id, first.jobId))
    await book({ contact, property: { address: "61 Staff Way", zip: "80516" }, controller: "Hunter", mustBeHome: true }, staff(), 29)
    expect((await db.select().from(s.property).where(eq(s.property.id, job!.propertyId)))[0]).toMatchObject({ controller: "Hunter", mustBeHome: true })
  })

  it("an email on file at an address not on file adds a note for the office, on the booking and on its Home row", async () => {
    const contact = { firstName: "Em", lastName: "Match", email: "em.match@example.com", phone: "3035550164" }
    await book({ contact, property: { address: "71 Match Way", zip: "80516" } }, asVisitor(), 30)
    const second = await book({ contact, property: { address: "72 Other Way", zip: "80516" } }, asVisitor(), 31)
    expect(await noteTexts(second.jobId)).toContain("Email matches a customer on file; the address is new.")
    const [alert] = await db.select().from(s.adminAlert).where(eq(s.adminAlert.jobId, second.jobId))
    expect(alert!.message).toContain("Email matches a customer on file; the address is new.")
  })

  it("records no marketing opt-in for a customer who already exists", async () => {
    const contact = { firstName: "Op", lastName: "Tin", email: "op.tin@example.com", phone: "3035550165" }
    await book({ contact, property: { address: "81 Optin Way", zip: "80516" }, consent: { termsAccepted: true, marketingEmail: false } }, asVisitor(), 32)
    const again = await book({ contact, property: { address: "82 Optin Way", zip: "80516" }, consent: { termsAccepted: true, marketingEmail: true } }, asVisitor(), 33)
    const cust = await customerOf(again.jobId)
    const rows = await db.select().from(s.consent).where(eq(s.consent.customerId, cust.id))
    expect(rows.some((r) => r.marketingOptIn)).toBe(false)
  })
})

describe("the card", () => {
  it("saves a finished setup session's card on the customer and charges nothing; Not now keeps none", async () => {
    const key = "card-booking-key-1"
    const stub = stubStripe({ sessions: { cs_book: completeSession("cs_book", { purpose: "booking-setup", bookingKey: key }, { last4: "4242", customer: "cus_book" }) } })
    getStripe.mockReturnValue(stub.stripe)
    const out = await book({ clientKey: key, card: { choice: "saved", setupSessionId: "cs_book" } }, asVisitor(), 13)
    expect(out.card).toEqual({ brand: "visa", last4: "4242" })
    const [job] = await db.select().from(s.job).where(eq(s.job.id, out.jobId))
    expect((await db.select().from(s.customer).where(eq(s.customer.id, job!.customerId)))[0]).toMatchObject({ stripeCustomerId: "cus_book", cardLast4: "4242", stripePaymentMethodId: "pm_new" })
    expect(stub.calls.paymentIntentsCreate).not.toHaveBeenCalled()
    expect((await eventsOf(db, { kind: "card.saved", customerId: job!.customerId })).length).toBe(1)
    const none = await book({ card: { choice: "none" } }, asVisitor(), 14)
    expect(none.card).toBeNull()
  })

  it("refuses a card step made for another booking, or one that did not finish, and books nothing", async () => {
    const stub = stubStripe({ sessions: { cs_other: completeSession("cs_other", { purpose: "booking-setup", bookingKey: "someone-elses-key" }), cs_pass: completeSession("cs_pass", { purpose: "pass-setup", passId: "p1", bookingKey: "my-own-key-12345" }) } })
    getStripe.mockReturnValue(stub.stripe)
    const before = (await db.select().from(s.job)).length
    await expect(book({ clientKey: "my-own-key-12345", card: { choice: "saved", setupSessionId: "cs_other" } }, asVisitor(), 15)).rejects.toMatchObject({ code: "unprocessable", issues: [{ message: "card-not-this-booking" }] })
    await expect(book({ clientKey: "my-own-key-12345", card: { choice: "saved", setupSessionId: "cs_pass" } }, asVisitor(), 15)).rejects.toMatchObject({ code: "unprocessable", issues: [{ message: "card-not-this-booking" }] })
    await expect(book({ clientKey: "my-own-key-67890", card: { choice: "saved", setupSessionId: "cs_missing" } }, asVisitor(), 15)).rejects.toMatchObject({ code: "unprocessable", issues: [{ message: "card-not-saved" }] })
    expect((await db.select().from(s.job)).length).toBe(before)
  })

  it("makes the card step's session for the booking's key, saving a card and charging nothing", async () => {
    const stub = stubStripe()
    getStripe.mockReturnValue(stub.stripe)
    const out = await callApi(asVisitor(), bookingsCardSession, { clientKey: "session-key-12345", contact: { email: "Card@Example.com", firstName: "Card", lastName: "Person" } })
    expect(out).toMatchObject({ sessionId: expect.any(String), clientSecret: "cs_secret" })
    expect(stub.calls.sessionCreate.mock.calls[0]![0]).toMatchObject({ mode: "setup", customer_email: "card@example.com", metadata: { purpose: "booking-setup", bookingKey: "session-key-12345" } })
    expect(stub.calls.sessionCreate.mock.calls[0]![0]).not.toHaveProperty("metadata.passId")
  })
})

describe("the limits", () => {
  it(`stops a fourth booking for one email in an hour (${MAX_BOOKINGS_PER_EMAIL_PER_HOUR} are allowed)`, async () => {
    const contact = { firstName: "Busy", lastName: "Booker", email: "busy.booker@example.com", phone: "3035550150" }
    const open = onDifferentDays(await slots(), 5)
    for (let i = 0; i < MAX_BOOKINGS_PER_EMAIL_PER_HOUR; i++) await callBooking(asVisitor(), { ...fresh({ contact, property: { address: `${5 + i} Busy St`, zip: "80516" } }), ...open[i]! })
    await expect(callBooking(asVisitor(), { ...fresh({ contact, property: { address: "50 Busy St", zip: "80516" } }), ...open[3]! })).rejects.toMatchObject({ code: "rate_limited", issues: [{ message: "too-many" }] })
    // a different email at a different address is not held back
    await expect(callBooking(asVisitor(), { ...fresh(), ...open[4]! })).resolves.toMatchObject({ status: "booked" })
  })

  it("stops more than three bookings at one address in an hour, whoever's email", async () => {
    const open = onDifferentDays(await slots(), 4)
    for (let i = 0; i < 3; i++) await callBooking(asVisitor(), { ...fresh({ contact: { firstName: "P", lastName: `Q${i}`, email: `addr${i}@example.com`, phone: "3035550151" }, property: { address: "9 Addr Ave", zip: "80516" } }), ...open[i]! })
    await expect(callBooking(asVisitor(), { ...fresh({ contact: { firstName: "P", lastName: "Q4", email: "addr4@example.com", phone: "3035550151" }, property: { address: "9 addr ave", zip: "80516" } }), ...open[3]! })).rejects.toMatchObject({ code: "rate_limited" })
  })

  it("counts the email given, even for a customer made a moment ago: a brand-new email books three times and is stopped on the fourth", async () => {
    const contact = { firstName: "Brand", lastName: "New", email: "brand.new.email@example.com", phone: "3035550170" }
    const open = onDifferentDays(await slots(), 4)
    for (let i = 0; i < 3; i++) await callBooking(asVisitor(`198.51.100.${i + 1}`), { ...fresh({ contact, property: { address: `${200 + i} Brandnew St`, zip: "80516" } }), ...open[i]! })
    await expect(callBooking(asVisitor("198.51.100.9"), { ...fresh({ contact, property: { address: "209 Brandnew St", zip: "80516" } }), ...open[3]! })).rejects.toMatchObject({ code: "rate_limited", issues: [{ message: "too-many" }] })
  })

  it(`stops 50 bookings from 50 different emails, streets and addresses at ${MAX_SITE_BOOKINGS_PER_HOUR} an hour`, async () => {
    const open = await slots()
    let booked = 0
    let refused: unknown
    for (let i = 0; i < 50; i++) {
      const pick = open[i * 2]!
      const out = await callBooking(asVisitor(`192.0.2.${i + 1}`), { ...fresh({ contact: { firstName: "Flood", lastName: `N${i}`, email: `flood${i}.${n}@example.com`, phone: "3035550171" }, property: { address: `${300 + i} Flood Rd`, zip: "80516" } }), ...pick }).catch((e: unknown) => e)
      if ((out as { status?: string }).status === "booked") booked++
      else refused = out
    }
    expect(booked).toBe(MAX_SITE_BOOKINGS_PER_HOUR)
    expect(refused).toMatchObject({ code: "rate_limited", message: "Too many bookings in the last hour. Try again later or call us.", issues: [{ message: "too-many" }] })
  })

  it(`stops anonymous bookings at ${MAX_SITE_BOOKINGS_PER_DAY} in a day, even when each hour is under its cap`, async () => {
    const [anyone] = await db.select({ customerId: s.job.customerId, propertyId: s.job.propertyId }).from(s.job).limit(1)
    const base = Date.parse(NOW) + tick * STEP
    // forty site bookings spread over the last twenty hours, none in the last hour
    const made: string[] = []
    for (let i = 0; i < MAX_SITE_BOOKINGS_PER_DAY; i++) made.push((await db.insert(s.job).values({ organizationId: ORG, customerId: anyone!.customerId, propertyId: anyone!.propertyId, source: "site", createdAt: new Date(base - (2 + (i % 20)) * 3_600_000) }).returning({ id: s.job.id }))[0]!.id)
    const pick = (await slots())[2]!
    await expect(callBooking(asVisitor(), { ...fresh(), ...pick })).rejects.toMatchObject({ code: "rate_limited", message: "Too many bookings today. Try again later or call us.", issues: [{ message: "too-many" }] })
    // a staff key is not held to it
    await expect(callBooking(ctxFor(db, writeKey, NOW), { ...fresh(), ...pick })).resolves.toMatchObject({ status: "booked" })
    await db.delete(s.job).where(inArray(s.job.id, made))
  })

  it("holds the public caller to its per-minute brake", async () => {
    const pick = (await slots())[50]!
    let last: unknown
    for (let i = 0; i < 12; i++) last = await callBooking(asVisitor("203.0.113.77"), { ...fresh({ contact: { firstName: "Same", lastName: "Mail", email: "same.mail@example.com", phone: "3035550152" } }), ...pick, service: "no-such-service" }).catch((e: unknown) => e)
    expect(last).toMatchObject({ code: "rate_limited" })
  })
})

describe("two bookings for one time", () => {
  it("lets one win and refuses the other, leaving nothing of the loser", async () => {
    const pick = (await slots())[35]!
    const before = (await db.select().from(s.job)).length
    const a = { ...fresh({ contact: { firstName: "Race", lastName: "One", email: "race.one@example.com", phone: "3035550160" }, property: { address: "1 Race Rd", zip: "80516" } }), day: pick.day, start: pick.start }
    const b = { ...fresh({ contact: { firstName: "Race", lastName: "Two", email: "race.two@example.com", phone: "3035550161" }, property: { address: "2 Race Rd", zip: "80516" } }), day: pick.day, start: pick.start }
    const results = await Promise.allSettled([callBooking(asVisitor("203.0.113.1"), a), callBooking(asVisitor("203.0.113.2"), b)])
    const won = results.filter((r) => r.status === "fulfilled")
    expect(won).toHaveLength(1)
    const lost = results.find((r) => r.status === "rejected") as PromiseRejectedResult
    expect(lost.reason).toMatchObject({ code: "unprocessable", message: "That day is not one of the days on offer; pick another." })
    expect((await db.select().from(s.job)).length).toBe(before + 1)
    const at = await db.select().from(s.visit).where(and(eq(s.visit.scheduledOn, pick.day), eq(s.visit.startTime, pick.start)))
    expect(at).toHaveLength(1)
    // the loser's customer, property and messages did not stay
    const loserEmail = (won[0] as PromiseFulfilledResult<{ jobId: string }>).value.jobId && (a.contact.email === "race.one@example.com" && results[0]!.status === "rejected" ? a.contact.email : b.contact.email)
    const loser = results[0]!.status === "rejected" ? a.contact.email : b.contact.email
    expect(loserEmail).toBe(loser)
    expect(await db.select().from(s.customer).where(eq(s.customer.email, loser))).toHaveLength(0)
  })
})

describe("a turn-on or blowout whose service has no dates of its own", () => {
  // The booking form offers such a service in its season's window (singleRange: the saved windows, else the seed), so the booking, the hold and the "no day open" check read the same days.
  // Found walking /booking in December: the form offered a fall blowout on October 1 and the booking refused it ("That day is not one of the days on offer").
  it("books and holds a day in the season's window the form offered, months ahead, and does not take the 'no day open' path while the window has days", async () => {
    const before = await db.select({ id: s.service.id, from: s.service.bookableFrom, to: s.service.bookableTo }).from(s.service).where(eq(s.service.kind, "blowout"))
    await db.update(s.service).set({ bookableFrom: null, bookableTo: null }).where(eq(s.service.kind, "blowout"))
    try {
      const run = nextRun("blowout", "2027-04-20", DEFAULT_TIMING)
      const offered = await callApi(asVisitor(), scheduleSlots, { service: "blowout", town: "Erie", zones: 6, from: run.opens, days: 30 })
      const pick = offered.data.flatMap((d) => d.starts.map((start) => ({ day: d.day, start })))[0]!
      expect(pick.day >= run.opens && pick.day <= run.closes).toBe(true)
      const input = { ...fresh({ service: "blowout", zones: 6 }), ...pick }
      await callApi(asVisitor(), scheduleHold, { bookingKey: input.clientKey, slots: [{ kind: "blowout", service: "blowout", town: "Erie", zones: 6, day: pick.day, start: pick.start }] })
      const out = await callBooking(asVisitor(), input)
      expect(out).toMatchObject({ status: "booked", day: pick.day, start: pick.start })
      await expect(callApi(asVisitor(), bookingsCreate, fresh({ service: "blowout", zones: 6 }))).rejects.toMatchObject({ code: "invalid", issues: [{ path: "day" }] })
    } finally {
      for (const row of before) await db.update(s.service).set({ bookableFrom: row.from, bookableTo: row.to }).where(eq(s.service.id, row.id))
    }
  })
})

describe("a quoted service, or no day open, lands as a request", () => {
  const requests = () => db.select().from(s.request)
  const noDay = (over: Record<string, unknown> = {}) => ({ ...fresh(over), note: "Two stories, front only." })

  it("a service we only quote becomes a request held outside Customers and Jobs, with nothing sent to the person and the office told", async () => {
    const before = { customers: (await db.select().from(s.customer)).length, jobs: (await db.select().from(s.job)).length, messages: (await db.select().from(s.messageLog)).length }
    const pick = (await slots())[0]!
    for (const [i, service] of ["lights", "repair-large"].entries()) {
      // a day sent along with a quoted service is ignored: it is never booked
      const out = await callApi(asVisitor(), bookingsCreate, { ...fresh({ service, contact: { firstName: "Quinn", lastName: "Quoted", email: `quinn${i}@example.com`, phone: "3035550150" } }), ...pick, note: "Two stories." })
      expect(out).toMatchObject({ status: "requested", service: { key: service } })
      const [row] = await db.select().from(s.request).where(eq(s.request.id, (out as { requestId: string }).requestId))
      expect(row).toMatchObject({ firstName: "Quinn", serviceKey: service, source: "booking-quote", zip: "80516", words: "Two stories.", customerId: null, becameQuoteId: null, becameJobId: null })
      expect(await db.select().from(s.adminAlert).where(and(eq(s.adminAlert.kind, "quote-request"), eq(s.adminAlert.key, row!.id)))).toHaveLength(1)
    }
    expect({ customers: (await db.select().from(s.customer)).length, jobs: (await db.select().from(s.job)).length, messages: (await db.select().from(s.messageLog)).length }).toEqual(before)
  })

  it("a booking that names no day because none is open lands as a request; one that skips the day while days are open is refused", async () => {
    // nobody is working: no day is open
    const crew = (await db.select().from(s.person)).map((r) => ({ id: r.id, active: r.active }))
    await db.update(s.person).set({ active: false })
    try {
      const out = await callApi(asVisitor("203.0.113.77"), bookingsCreate, noDay({ service: "turn-on-8", zones: 8 }))
      expect(out).toMatchObject({ status: "requested", service: { key: expect.stringContaining("turn-on") } })
      expect((await requests()).some((r) => r.id === (out as { requestId: string }).requestId && r.source === "booking-quote")).toBe(true)
    } finally {
      for (const r of crew) await db.update(s.person).set({ active: r.active }).where(eq(s.person.id, r.id))
    }
    // with days open, leaving the day out is not a way round the open days
    await expect(callApi(asVisitor(), bookingsCreate, noDay())).rejects.toMatchObject({ code: "invalid", issues: [{ path: "day" }] })
  })

  it("the same brakes hold: three requests an hour for one email, and the idempotent key answers the first", async () => {
    const contact = { firstName: "Cap", lastName: "Test", email: "request.cap@example.com", phone: "3035550151" }
    const key = `req-key-${Math.random().toString(36).slice(2, 10)}`
    const same = { ...fresh({ service: "lights", contact, clientKey: key }), note: "a" }
    const first = await callApi(asVisitor("203.0.113.60"), bookingsCreate, same)
    expect(await callApi(asVisitor("203.0.113.60"), bookingsCreate, same)).toEqual(first)
    for (let i = 0; i < 2; i++) await callApi(asVisitor(`203.0.113.${61 + i}`), bookingsCreate, { ...fresh({ service: "lights", contact }), note: "b" })
    await expect(callApi(asVisitor("203.0.113.70"), bookingsCreate, { ...fresh({ service: "lights", contact }), note: "c" })).rejects.toMatchObject({ code: "rate_limited" })
    expect((await requests()).filter((r) => r.email === "request.cap@example.com")).toHaveLength(3)
  })

  it(`stops 50 requests from 50 different emails and streets at ${MAX_PUBLIC_REQUESTS_PER_HOUR} an hour`, async () => {
    let kept = 0
    let refused: unknown
    for (let i = 0; i < 50; i++) {
      const out = await callApi(asVisitor(`192.0.2.${100 + i}`), bookingsCreate, { ...fresh({ service: "lights", contact: { firstName: "Spam", lastName: `R${i}`, email: `spam${i}.${n}@example.com`, phone: "3035550172" }, property: { address: `${400 + i} Spam Rd`, zip: "80516" } }), note: "x" }).catch((e: unknown) => e)
      if ((out as { status?: string }).status === "requested") kept++
      else refused = out
    }
    expect(kept).toBe(MAX_PUBLIC_REQUESTS_PER_HOUR)
    expect(refused).toMatchObject({ code: "rate_limited", message: "Too many requests in the last hour. Try again later or call us.", issues: [{ message: "too-many" }] })
  })

  it(`stops anonymous requests at ${MAX_PUBLIC_REQUESTS_PER_DAY} in a day, even when each hour is under its cap`, async () => {
    const base = Date.parse(NOW) + tick * STEP
    const made: string[] = []
    for (let i = 0; i < MAX_PUBLIC_REQUESTS_PER_DAY; i++) made.push((await db.insert(s.request).values({ organizationId: ORG, firstName: "Day", phone: "+13035550173", source: "contact-form", receivedAt: new Date(base - (2 + (i % 20)) * 3_600_000) }).returning({ id: s.request.id }))[0]!.id)
    await expect(callApi(asVisitor(), bookingsCreate, { ...fresh({ service: "lights" }), note: "x" })).rejects.toMatchObject({ code: "rate_limited", message: "Too many requests today. Try again later or call us.", issues: [{ message: "too-many" }] })
    await db.delete(s.request).where(inArray(s.request.id, made))
  })

  it("an address outside the six cities is still refused, as before", async () => {
    await expect(callApi(asVisitor(), bookingsCreate, { ...fresh({ service: "lights", property: { address: "1 Far Away Rd", zip: "80202" } }), note: "x" })).rejects.toMatchObject({ code: "unprocessable" })
  })
})

describe("staff", () => {
  it("a key with the write scope books the same way", async () => {
    const pick = (await slots())[36]!
    const out = await callBooking(ctxFor(db, writeKey, NOW), { ...fresh(), ...pick })
    expect(out).toMatchObject({ status: "booked", start: pick.start })
    const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, out.visitId))
    expect(visit).toMatchObject({ startChosenBy: "customer" })
  })
})

describe("with the booking form off", () => {
  const tables = { job: s.job, visit: s.visit, slot_hold: s.slotHold, customer: s.customer, property: s.property, message_log: s.messageLog, admin_alert: s.adminAlert, consent: s.consent, event: s.event, line_item: s.lineItem, idempotency: s.idempotency, queue_item: s.queueItem }
  const counts = async () => Object.fromEntries(await Promise.all(Object.entries(tables).map(async ([k, t]) => [k, (await db.select().from(t)).length])))

  it("refuses the public caller on every booking call and writes nothing", async () => {
    const pick = (await slots())[0]!
    const before = await counts()
    for (const off of ["", "true", "off"]) {
      vi.stubEnv("APP_BOOKING_FORM", off)
      await expect(callBooking(asVisitor(), { ...fresh(), ...pick })).rejects.toMatchObject({ code: "not_found" })
      await expect(callApi(asVisitor(), bookingsCardSession, { clientKey: "closed-key-12345", contact: { email: "x@example.com", firstName: "X" } })).rejects.toMatchObject({ code: "not_found" })
      await expect(callApi(asVisitor(), scheduleHold, { bookingKey: "closed-key-12345", slots: [{ kind: "repair", service: "repair", town: "Erie", day: pick.day, start: pick.start }] })).rejects.toMatchObject({ code: "not_found" })
    }
    expect(await counts()).toEqual(before)
    vi.stubEnv("APP_BOOKING_FORM", "on")
  })

  it("leaves staff and keys alone, and the open-days read the Season Pass checkout uses", async () => {
    vi.stubEnv("APP_BOOKING_FORM", "")
    const pick = (await slots())[2]!
    await expect(callBooking(ctxFor(db, writeKey, NOW), { ...fresh(), ...pick })).resolves.toMatchObject({ status: "booked" })
    await expect(callApi(ctxFor(db, writeKey, NOW), scheduleHold, { bookingKey: "staff-hold-key-1", slots: [{ kind: "repair", service: "repair", town: "Erie", day: pick.day, start: "16:00" }] }).catch((e) => e)).resolves.not.toMatchObject({ code: "not_found" })
    await expect(callApi(asVisitor(), scheduleSlots, { service: "repair", town: "Erie", from: "2027-04-22", days: 3 })).resolves.toHaveProperty("data")
    vi.stubEnv("APP_BOOKING_FORM", "on")
  })
})
