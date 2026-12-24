// @vitest-environment node
// How many bookings and requests the website takes is Settings data (`settings.bookingLimits`), not a number in code: saving another number changes what is refused.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { DEFAULT_BOOKING_LIMITS } from "@/lib/settings/defaults"
import { bookingLimitsOf, holdRenewMs } from "@/lib/settings/booking-limits"
import { loadBookingLimits } from "@/lib/settings/server/booking-limits"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { adminKey, apiDb, ctxFor, ORG } from "../../test-helpers"
import { requestsCreate } from "../requests/handlers"
import { scheduleHold, scheduleSlots } from "../schedule/handlers"
import { settingsGet, settingsUpdate } from "../settings/handlers"
import { publicOpenapiDocument } from "../../public/openapi"
import { resetEndpointRate, retryAfterSeconds } from "../../public/limits"
import { handlePublicCall } from "../../public/serve"
import { bookingsCreate, bookingsKnownAddress, bookingsKnownEmail } from "./handlers"
import type { BookedOutput } from "./schemas"

const { reachable } = vi.hoisted(() => ({ reachable: vi.fn() }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

let db: TestDb
let n = 0
beforeAll(async () => { vi.stubEnv("APP_URL", "https://site.test"); vi.stubEnv("APP_BOOKING_FORM", "on"); db = await apiDb() })
afterAll(() => db.close())
beforeEach(() => { resetPublicRate(); reachable.mockResolvedValue(true) })

const visitor: PublicPrincipal = { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] }
const at = (now: string) => makeCtx(db, visitor, { now: new Date(now), clientIp: `203.0.113.${(n % 200) + 1}` })
const save = (over: Partial<typeof DEFAULT_BOOKING_LIMITS>) => callApi(ctxFor(db, adminKey), settingsUpdate, { section: "bookingLimits", value: { ...DEFAULT_BOOKING_LIMITS, ...over } })
async function book(now: string, who: { email?: string; street?: string } = {}) {
  n++
  const open = (await callApi(at(now), scheduleSlots, { service: "repair", town: "Erie", from: "2027-05-03", days: 60 })).data
  const day = open[n % open.length]!
  return (await callApi(at(now), bookingsCreate, {
    clientKey: `limits-${n}-key`, service: "repair", day: day.day, start: day.starts[0], property: { address: who.street ?? `${n} Limit Ln`, zip: "80516", city: "Erie" },
    contact: { firstName: "Lee", lastName: "Limit", email: who.email ?? `limit${n}@example.com`, phone: "(303) 555-0101" }, consent: { termsAccepted: true, marketingEmail: false },
  })) as BookedOutput
}
const ask = (now: string, over: Record<string, unknown> = {}) => { n++; return callApi(at(now), requestsCreate, { firstName: "Lee", email: `ask${n}@example.com`, street: `${n} Ask Ln`, zip: "80516", source: "contact-form", ...over }) }
const tooMany = { code: "rate_limited", issues: [{ path: "reason", message: "too-many" }] }

describe("the limits on what the website takes", () => {
  it("read today's numbers until something is saved, and any one that is not a whole number from 1", async () => {
    expect((await callApi(ctxFor(db, adminKey), settingsGet, {})).bookingLimits).toEqual({
      siteBookingsPerHour: 10, siteBookingsPerDay: 40, bookingsPerEmailPerHour: 3, bookingsPerAddressPerHour: 3, siteRequestsPerHour: 20, siteRequestsPerDay: 100, requestsPerEmailPerHour: 3, requestsPerAddressPerHour: 3,
      holdMinutes: 10, holdLifetimeMinutes: 30, heldTimesPerCaller: 4, heldTimesSite: 30,
      callsPerCallerPerMinute: 20, callsPerEmailPerMinute: 10, addressLookupsPerCallerPerHour: 10, emailChecksPerCallerPerHour: 10, emailChecksPerAddressPerHour: 5, publicRequestsPerCallerPerMinute: 60,
    })
    expect(bookingLimitsOf({ bookingLimits: { siteBookingsPerHour: 0, siteBookingsPerDay: 2.5, bookingsPerEmailPerHour: 7 } })).toEqual({ ...DEFAULT_BOOKING_LIMITS, bookingsPerEmailPerHour: 7 })
    await expect(save({ siteBookingsPerHour: 0 })).rejects.toMatchObject({ code: "invalid" })
  })

  it("the site's hour and day follow what is saved, and each change is logged", async () => {
    await save({ siteBookingsPerHour: 1, siteBookingsPerDay: 2 })
    expect((await db.select().from(s.settingsChange).where(eq(s.settingsChange.field, "bookingLimits.siteBookingsPerHour")))[0]).toMatchObject({ fromValue: "10", toValue: "1" })
    await book("2027-04-20T15:00:00Z")
    await expect(book("2027-04-20T15:10:00Z")).rejects.toMatchObject(tooMany)
    await book("2027-04-20T17:00:00Z")
    await expect(book("2027-04-20T19:00:00Z")).rejects.toMatchObject(tooMany)
    await save({ siteBookingsPerHour: 5, siteBookingsPerDay: 50 })
    await book("2027-04-20T19:00:00Z")
  })

  it("one email and one address follow what is saved", async () => {
    await save({ bookingsPerEmailPerHour: 1, bookingsPerAddressPerHour: 5 })
    await book("2027-04-22T15:00:00Z", { email: "one@example.com" })
    await expect(book("2027-04-22T15:05:00Z", { email: "one@example.com" })).rejects.toMatchObject(tooMany)
    await save({ bookingsPerEmailPerHour: 9, bookingsPerAddressPerHour: 1 })
    await book("2027-04-23T15:00:00Z", { email: "two@example.com", street: "900 Same St" })
    await expect(book("2027-04-23T15:05:00Z", { email: "two@example.com", street: "900 Same St" })).rejects.toMatchObject(tooMany)
  })

  it("requests follow what is saved: the site's hour and day, one email, one address", async () => {
    await save({ siteRequestsPerHour: 1, siteRequestsPerDay: 2 })
    await ask("2027-04-25T15:00:00Z")
    await expect(ask("2027-04-25T15:05:00Z")).rejects.toMatchObject(tooMany)
    await ask("2027-04-25T17:00:00Z")
    await expect(ask("2027-04-25T19:00:00Z")).rejects.toMatchObject(tooMany)
    await save({ requestsPerEmailPerHour: 1 })
    await ask("2027-04-27T15:00:00Z", { email: "same@example.com" })
    await expect(ask("2027-04-27T15:05:00Z", { email: "same@example.com" })).rejects.toMatchObject(tooMany)
    await save({ requestsPerAddressPerHour: 1 })
    await ask("2027-04-28T15:00:00Z", { street: "77 Ask Ave" })
    await expect(ask("2027-04-28T15:05:00Z", { street: "77 Ask Ave" })).rejects.toMatchObject(tooMany)
  })

  it("a save of some of them keeps the others, and a hold that would outlive its own longest time is refused", async () => {
    await save({ siteBookingsPerHour: 7 })
    await callApi(ctxFor(db, adminKey), settingsUpdate, { section: "bookingLimits", value: { holdMinutes: 5 } })
    expect((await callApi(ctxFor(db, adminKey), settingsGet, {})).bookingLimits).toEqual({ ...DEFAULT_BOOKING_LIMITS, siteBookingsPerHour: 7, holdMinutes: 5 })
    await expect(save({ holdMinutes: 40 })).rejects.toMatchObject({ code: "invalid" })
    // a Season Pass holds up to three visit times in one call
    await expect(save({ heldTimesPerCaller: 2 })).rejects.toMatchObject({ code: "invalid" })
    expect(bookingLimitsOf({ bookingLimits: { holdMinutes: 45 } })).toMatchObject({ holdMinutes: 45, holdLifetimeMinutes: 45 })
  })

  const NOW = "2027-05-10T15:00:00Z"
  const from = (clientIp: string, now = NOW) => makeCtx(db, visitor, { now: new Date(now), clientIp })
  const openTimes = async (clientIp: string) =>
    (await callApi(from(clientIp), scheduleSlots, { service: "repair", town: "Erie", from: "2027-05-11", days: 60 })).data.map((d) => ({ kind: "repair" as const, service: "repair", town: "Erie" as const, day: d.day, start: d.starts[0]! }))
  const hold = (clientIp: string, key: string, slots: Awaited<ReturnType<typeof openTimes>>, now = NOW) => callApi(from(clientIp, now), scheduleHold, { bookingKey: `limits-hold-${key}`, slots })

  it("how long a time is held, and how long it may be renewed, follow what is saved", async () => {
    await save({ holdMinutes: 4, holdLifetimeMinutes: 6 })
    const [a] = await openTimes("198.18.0.1")
    expect((await hold("198.18.0.1", "a", [a!])).expiresAt).toBe("2027-05-10T15:04:00.000Z")
    expect((await hold("198.18.0.1", "a", [a!], "2027-05-10T15:03:00Z")).expiresAt).toBe("2027-05-10T15:06:00.000Z")
    await db.delete(s.slotHold)
  })

  it("how many times one caller holds, and everyone together, follow what is saved; the wait is the saved minutes", async () => {
    await save({ holdMinutes: 4, heldTimesPerCaller: 3, heldTimesSite: 4 })
    const t = await openTimes("198.18.0.2")
    await hold("198.18.0.2", "b", t.slice(0, 3))
    const refused = await hold("198.18.0.2", "c", [t[3]!]).catch((e) => e)
    expect(refused).toMatchObject({ code: "rate_limited", issues: [{ path: "reason", message: "slow-down" }] })
    expect(retryAfterSeconds(refused)).toBe(240)
    await hold("198.18.0.3", "d", [t[3]!])
    const full = await hold("198.18.0.4", "e", [t[4]!]).catch((e) => e)
    expect(full).toMatchObject({ code: "rate_limited", issues: [{ path: "reason", message: "holds-full" }] })
    expect(retryAfterSeconds(full)).toBe(240)
    await db.delete(s.slotHold)
  })

  it("the minute's brakes on calls follow what is saved, at once on the instance that saved it", async () => {
    await save({ callsPerCallerPerMinute: 2, callsPerEmailPerMinute: 1 })
    const look = (clientIp: string) => callApi(from(clientIp), scheduleSlots, { service: "repair", town: "Erie", from: "2027-05-11", days: 3 })
    await look("198.18.1.1")
    await look("198.18.1.1")
    await expect(look("198.18.1.1")).rejects.toMatchObject({ code: "rate_limited" })
    const check = (clientIp: string) => callApi(from(clientIp), bookingsKnownEmail, { property: { address: "1 Brake St", zip: "80516" }, email: "brake@example.com" })
    await check("198.18.1.2")
    await expect(check("198.18.1.3")).rejects.toMatchObject({ code: "rate_limited" })
  })

  it("the repeat-customer lookups follow what is saved", async () => {
    await save({ addressLookupsPerCallerPerHour: 1, emailChecksPerCallerPerHour: 2, emailChecksPerAddressPerHour: 3 })
    const later = (min: number) => new Date(Date.parse(NOW) + min * 60_000).toISOString()
    const address = (street: string, min: number) => callApi(from("198.18.2.1", later(min)), bookingsKnownAddress, { property: { address: street, zip: "80516" } })
    await address("1 Look St", 0)
    await expect(address("2 Look St", 2)).rejects.toMatchObject({ code: "rate_limited" })
    const email = (ip: string, street: string, min: number) => callApi(from(ip, later(min)), bookingsKnownEmail, { property: { address: street, zip: "80516" }, email: `m${min}@example.com` })
    await email("198.18.2.2", "3 Look St", 0)
    await email("198.18.2.2", "3 Look St", 2)
    await expect(email("198.18.2.2", "4 Look St", 4)).rejects.toMatchObject({ code: "rate_limited" })
    await email("198.18.2.3", "5 Look St", 6)
    await email("198.18.2.4", "5 Look St", 8)
    await email("198.18.2.5", "5 Look St", 10)
    await expect(email("198.18.2.6", "5 Look St", 12)).rejects.toMatchObject({ code: "rate_limited" })
  })

  it("the public endpoint's request cap follows what is saved, and its document states the saved numbers", async () => {
    await save({ publicRequestsPerCallerPerMinute: 2, callsPerCallerPerMinute: 9, holdMinutes: 7 })
    vi.stubEnv("APP_PUBLIC_API", "on")
    resetEndpointRate()
    const get = () => handlePublicCall(new Request("https://site.test/api/public/v1/public.checkAddress?zip=80516", { headers: { "x-forwarded-for": "198.18.3.1" } }), "public.checkAddress", { database: () => db as never, now: () => new Date(NOW) })
    expect((await get()).status).toBe(200)
    expect((await get()).status).toBe(200)
    expect((await get()).status).toBe(429)
    expect(publicOpenapiDocument(await loadBookingLimits(db, ORG)).info.description).toContain("9 tool calls a minute per address")
  })

  it("the screen renews a hold well inside the saved minutes: every four at ten, as before", () => {
    expect(holdRenewMs(10)).toBe(4 * 60_000)
    for (const m of [2, 3, 5, 10, 60]) expect(holdRenewMs(m) * 2).toBeLessThan(m * 60_000)
  })
})
