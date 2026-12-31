// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { makeCtx } from "@/api/core/context"
import { ApiError } from "@/api/core/errors"
import { resetPublicRate } from "@/api/core/public-rate"
import { apiDb, ORG } from "@/api/test-helpers"
import type { BookRequest, PassBookRequest } from "@/app/(booking)/booking/_screens/booking-form-types"
import { givenConsent } from "@/lib/consent/given"
import { completeSession, stubStripe } from "@/lib/stripe/test-stripe"
import { readPhotoGrant } from "@/lib/messaging/tokens"
import { addBookingPhoto, beginBookingCard, bookingCardSaved, bookingInputOf, bookingOffers as readOffers, GENERIC, holdBookingSlot, holdPassSlots, makeBooking, makePassBooking, passInputOf, passOffers as readPassOffers, problemWords, zipOf } from "./actions"

// the photo store is mocked: nothing reaches the real one
const { blobFiles } = vi.hoisted(() => ({ blobFiles: new Map<string, { size: number; contentType: string }>() }))
vi.mock("@vercel/blob", () => ({
  head: async (key: string) => {
    const f = blobFiles.get(key)
    if (!f) throw new Error("not found")
    return f
  },
  del: async (key: string) => void blobFiles.delete(key),
  get: async () => null,
}))
const { getStripe, reachable } = vi.hoisted(() => ({ getStripe: vi.fn(), reachable: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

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
const ctx = (ip = "203.0.113.20") => makeCtx(db, { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] }, { now: new Date("2027-04-20T15:00:00Z"), clientIp: ip })

const request = (over: Partial<BookRequest> = {}): BookRequest => ({
  serviceKey: "repair", zones: undefined, street: "31 Action Ave", zip: "80516", city: "Erie", day: "2027-04-22", start: "09:00", firstName: "Ann", lastName: "Actor", email: "ann.actor@example.com", phone: "(303) 555-0170",
  channel: "both", mustBeHome: false, controller: "", note: "", card: "skipped", consent: givenConsent("booking", "2027-04-20T15:00:00Z", { pass: false }), ...over,
})

/** The open days as they were read; a read that failed (null) fails the test. */
const read = <T,>(days: T[] | null): T[] => {
  if (days === null) throw new Error("the open days could not be read")
  return days
}
const bookingOffers = async (...q: Parameters<typeof readOffers>) => read(await readOffers(...q))
const passOffers = async (...q: Parameters<typeof readPassOffers>) => read(await readPassOffers(...q))

describe("the booking page's server logic", () => {
  it("days that could not be read are null, never an empty calendar: the minute's brake, and a database that does not answer", async () => {
    const busy = ctx("198.51.100.99")
    const ask = { serviceKey: "repair", town: "Erie", from: "2027-04-22", until: "2027-05-05" }
    let last: Awaited<ReturnType<typeof readOffers>> = []
    for (let i = 0; i < 25; i++) last = await readOffers(busy, ask)
    expect(last).toBeNull()
    expect(await readPassOffers(busy, { kind: "turn-on", zones: 8, town: "Erie" })).toBeNull()
    const broken = { ...ctx("198.51.100.98"), db: { select: () => { throw new Error("connection lost") } } } as never
    expect(await readOffers(broken, ask)).toBeNull()
  })

  it("offers each open day once, with every start a person has, soonest day first", async () => {
    const offers = await bookingOffers(ctx(), { serviceKey: "repair", town: "Erie", from: "2027-04-22", until: "2027-05-05" })
    expect(offers.length).toBeGreaterThan(3)
    expect(offers.map((o) => o.day)).toEqual([...offers.map((o) => o.day)].sort())
    expect(new Set(offers.map((o) => o.day)).size).toBe(offers.length)
    expect(offers[0]!.times.length).toBeGreaterThan(0)
    // a service sold by zone: the band for the count is picked from the catalogue key
    expect((await bookingOffers(ctx(), { serviceKey: "turn-on-8", zones: 14, town: "Erie", from: "2027-04-22", until: "2027-05-10" })).length).toBeGreaterThan(0)
    // nothing on offer is an empty list, never an error
    expect(await bookingOffers(ctx(), { serviceKey: "lights", town: "Erie" })).toEqual([])
  })

  it("holds a time for the booking and says nothing about a time it could not hold", async () => {
    const [first] = await bookingOffers(ctx(), { serviceKey: "repair", town: "Erie", from: "2027-04-22", until: "2027-05-05" })
    const pick = { day: first!.day, start: first!.times[0]!.start }
    expect(await holdBookingSlot(ctx("198.51.100.30"), { clientKey: "page-hold-key-1", serviceKey: "repair", town: "Erie", ...pick })).toBe(true)
    expect(await db.select().from(s.slotHold).where(eq(s.slotHold.bookingKey, "page-hold-key-1"))).toHaveLength(1)
    // two people work the day, so a second visitor may hold the same time with the other person; a third finds none left
    expect(await holdBookingSlot(ctx("198.51.100.31"), { clientKey: "page-hold-key-2", serviceKey: "repair", town: "Erie", ...pick })).toBe(true)
    expect(await holdBookingSlot(ctx("198.51.100.32"), { clientKey: "page-hold-key-3", serviceKey: "repair", town: "Erie", ...pick })).toBe(false)
  })

  it("answers an upload grant for the visit it booked only when photos are coming, the store is set up and the email is the visit customer's own; the grant adds a photo there and nowhere else", async () => {
    vi.stubEnv("API_KEY_PEPPER", "test-pepper")
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token")
    const offers = await bookingOffers(ctx(), { serviceKey: "repair", town: "Erie", from: "2027-04-23", until: "2027-05-05" })
    const at = (i: number) => ({ day: offers[i]!.day, start: offers[i]!.times[0]!.start })
    // no photos: no grant
    await expect(makeBooking(ctx("198.51.100.60"), request({ ...at(1), email: "photo.none@example.com", street: "61 Photo Ave" }), "page-photo-key-0", null)).resolves.toMatchObject({ ok: true })
    const made = await makeBooking(ctx("198.51.100.61"), request({ ...at(2), email: "photo.owner@example.com", street: "62 Photo Ave" }), "page-photo-key-1", null, true)
    expect(made).toMatchObject({ ok: true, photoGrant: expect.stringMatching(/^visit\./) })
    const grant = (made as { photoGrant: string }).photoGrant
    const visitId = readPhotoGrant(grant, new Date("2027-04-20T15:00:00Z"))!.id
    const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, visitId))
    const [owner] = await db.select().from(s.customer).where(eq(s.customer.id, visit!.customerId))
    expect(owner!.email).toBe("photo.owner@example.com")
    blobFiles.set(`photos/${visitId}/a.jpg`, { size: 1000, contentType: "image/jpeg" })
    expect(await addBookingPhoto(ctx("198.51.100.62"), grant, `photos/${visitId}/a.jpg`)).toEqual({ ok: true })
    expect(await addBookingPhoto(ctx("198.51.100.62"), grant, "photos/another-visit/a.jpg")).toEqual({ ok: false, message: "Upload failed. Try again." })
    expect(await db.select().from(s.photo).where(eq(s.photo.visitId, visitId))).toEqual([expect.objectContaining({ addedBy: "customer", blobKey: `photos/${visitId}/a.jpg` })])
    // the same address with another email books as that customer: no grant, so nothing of this person lands on their visit
    await expect(makeBooking(ctx("198.51.100.63"), request({ ...at(3), email: "someone.else@example.com", street: "62 Photo Ave" }), "page-photo-key-2", null, true)).resolves.not.toHaveProperty("photoGrant")
    // the store not set up: no grant
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "")
    await expect(makeBooking(ctx("198.51.100.64"), request({ ...at(4), email: "photo.nostore@example.com", street: "64 Photo Ave" }), "page-photo-key-3", null, true)).resolves.not.toHaveProperty("photoGrant")
  })

  it("books from the form's request, and a refusal is a sentence", async () => {
    const [first] = await bookingOffers(ctx(), { serviceKey: "repair", town: "Erie", from: "2027-04-22", until: "2027-05-05" })
    const pick = { day: first!.day, start: first!.times.at(-1)!.start }
    // the answer the Booked screen reads: no card kept ("Not now"), and the visit with who is coming as the emails say it (the first name of the person the booked time belongs to; the Trailhead crew is the screen's word when there is none) and its calendar links
    const booked = await makeBooking(ctx(), request(pick), "page-book-key-1", null)
    expect(booked).toEqual({
      ok: true,
      card: null,
      visits: [{ kind: "repair", who: expect.any(String), calendar: { googleHref: expect.stringMatching(/^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&text=Trailhead/), icsHref: expect.stringMatching(/^https:\/\/site\.test\/api\/visits\/[^/]+\/calendar\.ics\?token=/) } }],
    })
    const [customer] = await db.select().from(s.customer).where(eq(s.customer.email, "ann.actor@example.com"))
    expect(customer).toMatchObject({ firstName: "Ann", lastName: "Actor" })
    // the same time again by a second customer takes the other person; a third finds none left and is refused in the app's own words
    await expect(makeBooking(ctx(), request({ ...pick, email: "other.actor@example.com", street: "32 Action Ave" }), "page-book-key-2", null)).resolves.toMatchObject({ ok: true })
    await expect(makeBooking(ctx(), request({ ...pick, email: "third.actor@example.com", street: "34 Action Ave" }), "page-book-key-4", null)).resolves.toEqual({ ok: false, message: "That day is not one of the days on offer; pick another.", problem: "slot-taken" })
    // an address out of the area
    await expect(makeBooking(ctx(), request({ ...pick, street: "1 Pearl St", zip: "80301", city: "Boulder" }), "page-book-key-3", null)).resolves.toMatchObject({ ok: false, message: expect.stringContaining("We don't serve Boulder yet.") })
  })

  it("makes the card step's session and passes the finished session to the booking", async () => {
    const stub = stubStripe({ sessions: { cs_page: completeSession("cs_page", { purpose: "booking-setup", bookingKey: "page-card-key-1" }, { last4: "1111", customer: "cus_page" }) } })
    getStripe.mockReturnValue(stub.stripe)
    expect(await beginBookingCard(ctx(), { clientKey: "page-card-key-1", email: "card.page@example.com", firstName: "Cara", lastName: "Page" })).toMatchObject({ ok: true, clientSecret: "cs_secret" })
    const [first] = await bookingOffers(ctx(), { serviceKey: "repair", town: "Erie", from: "2027-04-23", until: "2027-05-05" })
    // Stripe's form said saved: the card is read back from this booking's own session for Review, and a session made for another booking names nothing
    expect(await bookingCardSaved(ctx(), { clientKey: "page-card-key-1", sessionId: "cs_page" })).toBe("Visa ending 1111")
    expect(await bookingCardSaved(ctx(), { clientKey: "page-card-key-2", sessionId: "cs_page" })).toBeNull()
    expect(await bookingCardSaved(ctx(), { clientKey: "page-card-key-1", sessionId: "cs_missing" })).toBeNull()
    const out = await makeBooking(ctx(), request({ day: first!.day, start: first!.times[1]!.start, email: "card.page@example.com", street: "33 Action Ave", card: "saved" }), "page-card-key-1", "cs_page")
    expect(out).toMatchObject({ ok: true, card: "Visa ending 1111" })
    expect((await db.select().from(s.customer).where(eq(s.customer.email, "card.page@example.com")))[0]).toMatchObject({ cardLast4: "1111" })
  })

  it("turns the form's answers into the clean booking input, and words refusals", () => {
    expect(bookingInputOf(request({ zones: 8, controller: "Rachio 3", note: "Gate left", mustBeHome: true, card: "saved" }), "key-1234567", "cs_1")).toMatchObject({
      clientKey: "key-1234567", service: "repair", zones: 8, property: { address: "31 Action Ave", zip: "80516", city: "Erie" }, contact: { email: "ann.actor@example.com" }, reach: "both", mustBeHome: true, controller: "Rachio 3", note: "Gate left",
      card: { choice: "saved", setupSessionId: "cs_1" }, consent: { termsAccepted: true, marketingEmail: true },
    })
    // a card said to be saved with no session is no card
    expect(bookingInputOf(request({ card: "saved" }), "key-1234567", null).card).toEqual({ choice: "none" })
    expect(zipOf({ zip: "", town: "Longmont" })).toMatch(/^805/)
    expect(problemWords(new ApiError("rate_limited", "Too many bookings for this email in the last hour. Try again later or call us."))).toContain("Too many bookings")
    expect(problemWords(new ApiError("invalid", "The input did not match the schema"))).toBe(GENERIC)
    expect(problemWords(new Error("boom"))).toBe(GENERIC)
  })
})

describe("a Season Pass from the booking page", () => {
  const pass = (over: Partial<PassBookRequest> = {}): PassBookRequest => ({
    zones: 8, inspection: false, street: "51 Pass Ave", zip: "80516", city: "Erie", visits: [], renewal: [], firstName: "Pat", lastName: "Passer", email: "pat.passer@example.com", phone: "(303) 555-0171",
    channel: "both", mustBeHome: false, controller: "", note: "", card: "saved", ...over,
  })

  it("turns the form's visits into the clean input: a day and time for a visit that has one, a preference for one that does not", () => {
    const input = passInputOf(pass({ inspection: true, visits: [{ kind: "turn-on", day: "2027-04-28", start: "10:30", preference: null }, { kind: "inspection", day: null, start: null, preference: "earlier" }, { kind: "blowout", day: null, start: null, preference: "later" }] }), "key-1234567", "cs_1")
    expect(input).toMatchObject({ clientKey: "key-1234567", zones: 8, inspection: true, property: { address: "51 Pass Ave", zip: "80516" }, days: [{ kind: "turn-on", day: "2027-04-28", start: "10:30" }], preferences: { inspection: "earlier", blowout: "later" }, card: { choice: "saved", setupSessionId: "cs_1" }, consent: { termsAccepted: true } })
    // a pass bought after its spring: next spring's turn-on preference goes with it
    expect(passInputOf(pass({ visits: [{ kind: "blowout", day: null, start: null, preference: "recommended" }], renewal: [{ kind: "turn-on", preference: "later" }] }), "key-1234567", "cs_1").preferences).toEqual({ blowout: "recommended", "turn-on": "later" })
    // no marketing consent goes with a pass
    expect(Object.keys(input.consent)).toEqual(["termsAccepted"])
  })

  it("reads a visit's open days from the server, holds the tapped time and sells the pass; a refusal is a sentence", async () => {
    const offers = await passOffers(ctx(), { kind: "turn-on", zones: 8, town: "Erie" })
    expect(offers.length).toBeGreaterThan(3)
    expect(offers.flatMap((o) => o.times).filter((x) => x.best)).toHaveLength(1)
    // months away: a preference, no days
    expect(await passOffers(ctx(), { kind: "blowout", zones: 8, town: "Erie" })).toEqual([])
    const pick = { kind: "turn-on" as const, day: offers[1]!.day, start: offers[1]!.times[0]!.start }
    const buyer = ctx("198.51.100.40")
    expect(await holdPassSlots(buyer, { clientKey: "page-pass-key-1", zones: 8, town: "Erie", slots: [pick] })).toBe(true)
    expect(await db.select().from(s.slotHold).where(eq(s.slotHold.bookingKey, "page-pass-key-1"))).toHaveLength(1)
    expect(await holdPassSlots(buyer, { clientKey: "page-pass-key-1", zones: 8, town: "Erie", slots: [] })).toBe(false)

    const stub = stubStripe({ sessions: { cs_pp: completeSession("cs_pp", { purpose: "booking-setup", bookingKey: "page-pass-key-1" }, { last4: "4242", customer: "cus_pp" }) } })
    getStripe.mockReturnValue(stub.stripe)
    const request = pass({ visits: [{ ...pick, preference: null }, { kind: "blowout", day: null, start: null, preference: "recommended" }] })
    // without the card a pass is not sold, and the customer reads the generic line
    await expect(makePassBooking(buyer, { ...request, card: "skipped" }, "page-pass-key-1", null)).resolves.toEqual({ ok: false, message: GENERIC })
    const sold = await makePassBooking(buyer, request, "page-pass-key-1", "cs_pp")
    // the card kept, the one visit with a day (its calendar links, nobody named yet) and what season_pass_purchase carries
    expect(sold).toMatchObject({ ok: true, card: "Visa ending 4242", visits: [{ kind: "turn-on", who: expect.any(String), calendar: { icsHref: expect.stringContaining("/calendar.ics?token=") } }], purchase: { number: expect.stringMatching(/^TH-\d{4}-\d{4}$/), zones: 8, inspection: false } })
    expect((sold as { visits: unknown[] }).visits).toHaveLength(1)
    const [customer] = await db.select().from(s.customer).where(eq(s.customer.email, "pat.passer@example.com"))
    expect(customer).toMatchObject({ cardLast4: "4242" })
    expect(await db.select().from(s.slotHold).where(eq(s.slotHold.bookingKey, "page-pass-key-1"))).toHaveLength(0)
    // a time that is not open is refused in the app's own words
    await expect(makePassBooking(ctx(), pass({ email: "late.passer@example.com", street: "52 Pass Ave", visits: [{ ...pick, start: "03:00", preference: null }] }), "page-pass-key-2", null)).resolves.toMatchObject({ ok: false })
  })
})

describe("a refusal about the request key itself", () => {
  it("never reaches the customer in developer words", () => {
    for (const m of ["This Idempotency-Key was already used for a different request", "Another request with this Idempotency-Key is running"]) expect(problemWords(new ApiError("conflict", m))).toBe(GENERIC)
  })
})
