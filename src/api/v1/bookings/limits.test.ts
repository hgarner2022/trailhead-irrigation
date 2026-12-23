// @vitest-environment node
// How many bookings and requests the website takes is Settings data (`settings.bookingLimits`), not a number in code: saving another number changes what is refused.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { DEFAULT_BOOKING_LIMITS } from "@/lib/settings/defaults"
import { bookingLimitsOf } from "@/lib/settings/booking-limits"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { adminKey, apiDb, ctxFor, ORG } from "../../test-helpers"
import { requestsCreate } from "../requests/handlers"
import { scheduleSlots } from "../schedule/handlers"
import { settingsGet, settingsUpdate } from "../settings/handlers"
import { bookingsCreate } from "./handlers"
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
    expect((await callApi(ctxFor(db, adminKey), settingsGet, {})).bookingLimits).toEqual({ siteBookingsPerHour: 10, siteBookingsPerDay: 40, bookingsPerEmailPerHour: 3, bookingsPerAddressPerHour: 3, siteRequestsPerHour: 20, siteRequestsPerDay: 100, requestsPerEmailPerHour: 3, requestsPerAddressPerHour: 3 })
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
})
