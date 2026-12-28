// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PersonPrincipal, PublicPrincipal } from "@/lib/auth/types"
import { CUSTOMER_FORBIDDEN_KEYS, CUSTOMER_FORBIDDEN_WORDS } from "@/lib/scheduling/customer-view"
import { setStreetGeocoder } from "@/lib/scheduling/server/street-point"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { adminKey, apiDb, customerPerson, ctxFor, ORG, owner, passJobOf, readKey, setPass } from "../../test-helpers"
import { visitsAreaDays } from "../visits/handlers"
import { bookingsPassDays } from "../bookings/handlers"
import { scheduleHold, scheduleOfferDays, scheduleSlots } from "./handlers"
import { PUBLIC_TOOLS } from "../../public/tools"

/**
 * Customer scope never says why (docs/plans/2026-11-25-scheduler-design.md section 5.2): a signed-in customer, a signed one-visit link and the anonymous
 * checkout read the day, the open start times and the one time marked `recommended`, and nothing else: no label, tier, same-town or near count, added
 * minutes, score, person, neighbour or town. The office reads all of it.
 */
const NOW = "2027-04-20T15:00:00Z"
let db: TestDb
let customerId: string
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("SEASON_PASS_CHECKOUT", "on")
  db = await apiDb()
  customerId = (await passJobOf(db, "p3")).customerId
  await setPass(db, "p3", { needsCustomerHome: true })
  await db.update(s.customer).set({ phone: "303-555-0100", email: "p3@example.com" }).where(eq(s.customer.id, customerId))
})
afterAll(() => db.close())

const customer = (): PersonPrincipal => customerPerson(customerId, "p3@example.com")
const link = (): PersonPrincipal => ({ ...customer(), onlyVisitId: "p3-turn-on" })
const anonymous = (): PublicPrincipal => ({ kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] })
const asVisitor = (ip: string) => makeCtx(db, anonymous(), { now: new Date(NOW), clientIp: ip })

/** Every key and every string of an answer, walked: the removed keys and the words of a reason must not appear anywhere. */
function problemsIn(value: unknown, path = "$"): string[] {
  if (typeof value === "string") return CUSTOMER_FORBIDDEN_WORDS.test(value) ? [`${path}: "${value}"`] : []
  if (Array.isArray(value)) return value.flatMap((v, i) => problemsIn(v, `${path}[${i}]`))
  if (value && typeof value === "object")
    return Object.entries(value).flatMap(([k, v]) => [...(CUSTOMER_FORBIDDEN_KEYS.includes(k) ? [`${path}.${k}`] : []), ...problemsIn(v, `${path}.${k}`)])
  return []
}

describe("a person's start point (Settings, People) never reaches a customer, a visit link or the anonymous caller", () => {
  it("with a start address and point set on everyone, no customer-scoped or public answer carries the keys or the address", async () => {
    const SECRET = "77 Hidden Start Ln, Longmont, CO"
    await db.update(s.person).set({ startAddress: SECRET, startLat: 40.17, startLng: -105.1 }).where(eq(s.person.organizationId, ORG))
    try {
      const answers = [
        await callApi(ctxFor(db, customer(), NOW), visitsAreaDays, { id: "p3-turn-on", count: 5 }),
        await callApi(ctxFor(db, link(), NOW), visitsAreaDays, { id: "p3-turn-on", count: 5 }),
        await callApi(asVisitor("5.5.6.1"), scheduleOfferDays, { town: "Erie", kind: "turn-on", season: 2027, zones: 8 }),
        await callApi(asVisitor("5.5.6.2"), scheduleSlots, { service: "turn-on-8", town: "Erie", from: "2027-04-21", days: 14 }),
      ]
      for (const out of answers) {
        expect(problemsIn(out)).toEqual([])
        expect(JSON.stringify(out)).not.toContain("Hidden Start")
      }
    } finally {
      await db.update(s.person).set({ startAddress: null, startLat: null, startLng: null }).where(eq(s.person.organizationId, ORG))
    }
  })
})

describe("the customer's view of an offer", () => {
  it("visits.areaDays for a signed-in customer and for a signed one-visit link: day, open starts and one recommended time", async () => {
    for (const principal of [customer(), link()]) {
      const out = await callApi(ctxFor(db, principal, NOW), visitsAreaDays, { id: "p3-turn-on", count: 5 })
      expect(out.offers.length).toBeGreaterThan(0)
      expect(problemsIn(out)).toEqual([])
      for (const o of out.offers) {
        expect(Object.keys(o).sort()).toEqual(["day", "slots"])
        for (const x of o.slots) expect(Object.keys(x).sort()).toEqual(["end", "recommended", "start"])
      }
      expect(out.offers.flatMap((o) => o.slots).filter((x) => "recommended" in x && x.recommended)).toHaveLength(1)
    }
  })

  it("schedule.offerDays and schedule.slots for the anonymous checkout: the same", async () => {
    const days = await callApi(asVisitor("5.5.5.1"), scheduleOfferDays, { town: "Erie", kind: "turn-on", season: 2027, zones: 8 })
    expect(days.offers.length).toBeGreaterThan(0)
    expect(problemsIn(days)).toEqual([])
    for (const d of days.days) expect(Object.keys(d).sort()).toEqual(["day", "start", "window"])
    expect(days.offers.flatMap((o) => o.slots).filter((x) => "recommended" in x && x.recommended)).toHaveLength(1)

    const slots = await callApi(asVisitor("5.5.5.2"), scheduleSlots, { service: "turn-on-8", town: "Erie", from: "2027-04-21", days: 14 })
    expect(slots.data.length).toBeGreaterThan(0)
    expect(problemsIn(slots)).toEqual([])
    for (const d of slots.data) {
      expect(Object.keys(d).sort()).toEqual(["day", "slots", "starts"])
      expect(d.starts).toEqual([...d.starts].sort())
    }
    expect(slots.data.flatMap((d) => d.slots).filter((x) => x.recommended)).toHaveLength(1)
    // one entry per day: two people free at one start is one choice
    expect(new Set(slots.data.map((d) => d.day)).size).toBe(slots.data.length)
  })

  it("schedule.hold for the anonymous checkout names no person", async () => {
    const [day] = (await callApi(asVisitor("5.5.5.3"), scheduleSlots, { service: "turn-on-8", town: "Erie", from: "2027-04-21", days: 14 })).data
    const held = await callApi(asVisitor("5.5.5.3"), scheduleHold, { bookingKey: "scope-hold-key-0123", purpose: "season-pass", slots: [{ kind: "turn-on", town: "Erie", zones: 8, season: 2027, day: day!.day, start: day!.starts[0]! }] })
    expect(problemsIn(held)).toEqual([])
    expect(held.holds).toHaveLength(1)
    expect(Object.keys(held.holds[0]!).sort()).toEqual(["day", "expiresAt", "start"])
  })

  it("the public endpoint's tools answer the same stripped shapes", async () => {
    resetPublicRate()
    const tool = (name: string) => PUBLIC_TOOLS.find((t) => t.name === name)!
    const slots = await callApi(asVisitor("5.5.5.4"), tool("schedule.slots") as never, { service: "turn-on-8", town: "Erie", from: "2027-04-21", days: 14 })
    expect(problemsIn(slots)).toEqual([])
    expect((slots as { data: unknown[] }).data.length).toBeGreaterThan(0)
  })
})

describe("a street changes which times are offered, never the shape of the answer", () => {
  it("slots, hold and a pass visit's days with a street: the same stripped shapes, and no point or distance", async () => {
    vi.stubEnv("APP_BOOKING_FORM", "on")
    setStreetGeocoder(async () => ({ lat: 40.06, lng: -105.04 }))
    try {
      resetPublicRate()
      const street = "480 Briggs St"
      const slots = await callApi(asVisitor("5.5.7.1"), scheduleSlots, { service: "turn-on-8", town: "Erie", street, from: "2027-04-21", days: 14 })
      expect(slots.data.length).toBeGreaterThan(0)
      for (const d of slots.data) expect(Object.keys(d).sort()).toEqual(["day", "slots", "starts"])
      const held = await callApi(asVisitor("5.5.7.2"), scheduleHold, { bookingKey: "scope-street-key-01", purpose: "season-pass", street, slots: [{ kind: "turn-on", town: "Erie", zones: 8, season: 2027, day: slots.data[1]!.day, start: slots.data[1]!.starts[0]! }] })
      const pass = await callApi(asVisitor("5.5.7.3"), bookingsPassDays, { kind: "turn-on", town: "Erie", zones: 8, street })
      expect(pass.data.length).toBeGreaterThan(0)
      for (const out of [slots, held, pass]) {
        expect(problemsIn(out)).toEqual([])
        expect(JSON.stringify(out)).not.toMatch(/40\.06|-105\.04|Briggs/)
      }
    } finally {
      setStreetGeocoder()
    }
  })
})

describe("the office still reads everything", () => {
  it("a key and an admin get the label, tier, added minutes, score, person and the recommended flag", async () => {
    for (const principal of [readKey, adminKey, owner]) {
      const out = await callApi(ctxFor(db, principal, NOW), visitsAreaDays, { id: "p3-turn-on", count: 5 })
      const first = out.offers[0] as unknown as { label: string | null; tier: number; slots: { personId: string; personName: string; added: number; score: number; recommended: boolean }[] }
      expect(first).toMatchObject({ tier: expect.any(Number) })
      expect(first.slots[0]).toMatchObject({ personId: expect.any(String), personName: expect.any(String), added: expect.any(Number), score: expect.any(Number), recommended: expect.any(Boolean) })
    }
    const slots = await callApi(ctxFor(db, readKey, NOW), scheduleSlots, { service: "turn-on-8", town: "Erie", from: "2027-04-21", days: 7 })
    expect(slots.data[0]).toMatchObject({ personId: expect.any(String), personName: expect.any(String), remaining: expect.any(Number), slotMinutes: 60 })
  })

  it("the words of a reason really are in the office's answer (so the check above could fail)", async () => {
    const out = await callApi(ctxFor(db, readKey, NOW), visitsAreaDays, { id: "p3-turn-on", count: 5 })
    expect(problemsIn(out).length).toBeGreaterThan(0)
  })
})
