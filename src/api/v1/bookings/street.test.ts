// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq, isNotNull, ne } from "drizzle-orm"
import { TOWN_CENTRES } from "@/components/blocks/day-map-helpers"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { SLOT_REFUSAL } from "@/lib/scheduling/server/book-time"
import { setStreetGeocoder, streetPoint, type StreetGeocoder } from "@/lib/scheduling/server/street-point"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { apiDb, eventsOf, ORG } from "../../test-helpers"
import { scheduleSlots } from "../schedule/handlers"
import { bookingsCreate } from "./handlers"
import type { BookedOutput } from "./schemas"

// Offers for a new booking are worked out from the customer's street, not the centre of the town (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 2).
const { getStripe, reachable } = vi.hoisted(() => ({ getStripe: vi.fn(), reachable: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

const NOW = "2027-04-20T15:00:00Z"
const DAY = "2027-06-08"
const [lng, lat] = TOWN_CENTRES.Erie
const CENTRE = { lat, lng }
/** About 15 km north of the middle of Erie: inside the town's reach, and too far to get to half an hour after a visit in the middle. */
const FAR = { lat: lat + 0.135, lng }
const FIRST = "1 Middle St"
const FAR_STREET = "9 Far Rd"

const geocoder = vi.fn<StreetGeocoder>(async (query) => (query.startsWith(FAR_STREET) ? FAR : CENTRE))
let db: TestDb

const visitor = (): PublicPrincipal => ({ kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] })
let ips = 0
const asVisitor = () => makeCtx(db, visitor(), { now: new Date(NOW), clientIp: `198.51.100.${++ips}` })

const starts = async (street?: string) => {
  const out = await callApi(asVisitor(), scheduleSlots, { service: "repair", town: "Erie", street, from: DAY, days: 1 })
  return out.data[0]?.starts ?? []
}
let n = 0
const booking = (street: string, start: string) => ({
  clientKey: `street-key-${++n}-abcdef`,
  service: "repair",
  day: DAY,
  start,
  property: { address: street, zip: "80516", city: "Erie" },
  contact: { firstName: "stella", lastName: "street", email: `stella${n}@example.com`, phone: "(303) 555-0122" },
  consent: { termsAccepted: true as const, marketingEmail: false },
})

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  db = await apiDb()
  setStreetGeocoder(geocoder)
  reachable.mockResolvedValue(true)
  // one person, so the day has one diary
  const [first] = await db.select().from(s.person).where(and(eq(s.person.organizationId, ORG), isNotNull(s.person.truck))).orderBy(s.person.id)
  await db.update(s.person).set({ truck: null }).where(and(eq(s.person.organizationId, ORG), ne(s.person.id, first!.id)))
  // the day's one visit: 10:00 in the middle of town, its property looked up (as the queue does after a booking)
  const made = (await callApi(asVisitor(), bookingsCreate, booking(FIRST, "10:00"))) as BookedOutput
  const [visit] = await db.select().from(s.visit).where(eq(s.visit.id, made.visitId))
  await db.update(s.property).set({ lat: CENTRE.lat, lng: CENTRE.lng, geocodedAt: new Date(NOW) }).where(eq(s.property.id, visit!.propertyId))
})
afterAll(async () => {
  setStreetGeocoder()
  await db.close()
})
beforeEach(() => resetPublicRate())

describe("offers from the customer's street", () => {
  it("a far street loses the tight gaps the middle of town would have offered", async () => {
    const atCentre = await starts()
    expect(atCentre).toContain("11:30")
    const far = await starts(FAR_STREET)
    expect(far).not.toContain("11:30")
    expect(far).toContain("12:00")
    // a street beside the day's visit reads as the town did
    expect(await starts("3 Middle St")).toEqual(atCentre)
  })

  it("a time the town centre offers is still taken for the far street, so a lookup that answers differently on another server never refuses an offered time", async () => {
    const far = await starts(FAR_STREET)
    const tight = (await starts()).find((x) => !far.includes(x))
    expect(tight).toBeDefined()
    expect(await callApi(asVisitor(), bookingsCreate, booking(FAR_STREET, tight!))).toMatchObject({ status: "booked", start: tight })
  })

  it("what is offered is what is booked: a taken time is refused and an offered one is taken", async () => {
    const offered = await starts(FAR_STREET)
    await expect(callApi(asVisitor(), bookingsCreate, booking(FAR_STREET, "10:00"))).rejects.toMatchObject({ code: "unprocessable", message: SLOT_REFUSAL })
    const later = offered.find((x) => x > "11:00")!
    const out = (await callApi(asVisitor(), bookingsCreate, booking(FAR_STREET, later))) as BookedOutput
    expect(out).toMatchObject({ status: "booked", start: later })
    // and what the calendar recommended is kept on the event, beside whether it was taken
    const [event] = await eventsOf(db, { kind: "visit.scheduled", visitId: out.visitId })
    const best = (event!.detail as { recommended: { day: string; start: string }; tookRecommended: boolean })
    expect(best.recommended).toEqual({ day: expect.any(String), start: expect.stringMatching(/^\d\d:\d\d$/) })
    expect(best.tookRecommended).toBe(best.recommended.day === DAY && best.recommended.start === later)
  })
})

describe("streetPoint", () => {
  const ask = (street: string | undefined) => streetPoint(db, ORG, { street, town: "Erie" })

  it("looks a street up once, and answers a property on file from its own point without looking", async () => {
    setStreetGeocoder(geocoder)
    geocoder.mockClear()
    expect(await ask("40 Cache Ct")).toEqual(CENTRE)
    expect(await ask("40 cache court")).toEqual(CENTRE)
    expect(geocoder).toHaveBeenCalledTimes(1)
    expect(await ask(FIRST)).toEqual(CENTRE)
    expect(geocoder).toHaveBeenCalledTimes(1)
  })

  it("asks nothing for no street or no house number", async () => {
    geocoder.mockClear()
    expect(await ask(undefined)).toBeNull()
    expect(await ask("Briggs")).toBeNull()
    expect(geocoder).not.toHaveBeenCalled()
  })

  it("falls back to the town on a miss, a failure, a slow lookup and a match far from the town", async () => {
    const cases: [string, StreetGeocoder][] = [
      ["miss", async () => null],
      ["failure", async () => Promise.reject(new Error("down"))],
      ["slow", () => new Promise(() => {})],
      ["far away", async () => ({ lat: lat + 0.5, lng })],
    ]
    for (const [name, fake] of cases) {
      const counted = vi.fn(fake)
      setStreetGeocoder(counted, 20)
      expect(await ask("50 Nowhere Ln"), name).toBeNull()
      expect(await ask("50 Nowhere Ln"), name).toBeNull()
      expect(counted, name).toHaveBeenCalledTimes(1)
      resetPublicRate()
      expect(await starts("50 Nowhere Ln"), name).toEqual(await starts())
    }
    setStreetGeocoder(geocoder)
  })
})
