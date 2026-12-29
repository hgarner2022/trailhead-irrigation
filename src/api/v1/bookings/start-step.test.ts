// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq, isNotNull, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { adminKey, apiDb, ctxFor, ORG, readKey } from "../../test-helpers"
import { scheduleCheck, scheduleFindTime } from "../schedule/find"
import { scheduleHold, scheduleSlots } from "../schedule/handlers"
import { settingsUpdate } from "../settings/handlers"
import { bookingsCreate } from "./handlers"

// A blowout's start times are every 15 minutes, every other kind's every 30 (`settings.startEvery`), and a time offered is a time taken.
const { getStripe, reachable } = vi.hoisted(() => ({ getStripe: vi.fn(), reachable: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

const NOW = "2027-09-20T15:00:00Z"
const DAY = "2027-10-05"
let db: TestDb
let blowout: string
let person: string

const visitor = (): PublicPrincipal => ({ kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] })
let ips = 0
const asVisitor = () => makeCtx(db, visitor(), { now: new Date(NOW), clientIp: `198.51.100.${++ips}` })
const save = (value: unknown) => callApi(ctxFor(db, adminKey, NOW), settingsUpdate, { section: "startEvery", value } as never)

const starts = async (service: string) => {
  const out = await callApi(asVisitor(), scheduleSlots, { service, town: "Erie", from: DAY, days: 1 })
  return out.data[0]?.starts ?? []
}
const offGrid = (list: string[]) => list.filter((x) => !/:(00|30)$/.test(x))

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  db = await apiDb()
  reachable.mockResolvedValue(true)
  await db.update(s.visit).set({ status: "cancelled" }).where(eq(s.visit.organizationId, ORG))
  const [first] = await db.select().from(s.person).where(and(eq(s.person.organizationId, ORG), isNotNull(s.person.truck))).orderBy(s.person.id)
  person = first!.id
  await db.update(s.person).set({ truck: null }).where(and(eq(s.person.organizationId, ORG), ne(s.person.id, person)))
  await db.update(s.person).set({ workingDays: ["mon", "tue", "wed", "thu", "fri"], hoursStart: "09:00", hoursEnd: "17:00" }).where(eq(s.person.id, person))
  const rows = await db.select().from(s.service).where(and(eq(s.service.organizationId, ORG), eq(s.service.kind, "blowout"), eq(s.service.active, true), eq(s.service.bookable, true)))
  blowout = rows[0]!.key
})
afterAll(() => db.close())
beforeEach(() => resetPublicRate())

describe("start times by kind", () => {
  it("offers a blowout at :15 and :45, holds and books it, and the office's check and list agree", async () => {
    const offered = await starts(blowout)
    expect(offered).toContain("09:45")
    expect(offered).toContain("10:15")
    expect(offGrid(await starts("repair"))).toEqual([])

    const found = await callApi(ctxFor(db, readKey, NOW), scheduleFindTime, { serviceKey: blowout, town: "Erie", day: DAY, oneDay: "true" } as never)
    expect((found as { rows: { day: string; start: string }[] }).rows.map((r) => r.start)).toContain("09:45")
    expect(await callApi(ctxFor(db, readKey, NOW), scheduleCheck, { serviceKey: blowout, town: "Erie", personId: person, day: DAY, start: "09:45" } as never)).toMatchObject({ ok: true })

    await callApi(asVisitor(), scheduleHold, { bookingKey: "quarter-hold-1", slots: [{ day: DAY, start: "09:45", kind: "blowout", serviceKey: blowout, town: "Erie" }] } as never)
    await db.delete(s.slotHold)

    const out = await callApi(asVisitor(), bookingsCreate, {
      clientKey: "quarter-key-1-abcdef",
      service: blowout,
      zones: 6,
      day: DAY,
      start: "09:45",
      property: { address: "1 Quarter St", zip: "80516", city: "Erie" },
      contact: { firstName: "quinn", lastName: "quarter", email: "quinn@example.com", phone: "(303) 555-0122" },
      consent: { termsAccepted: true as const, marketingEmail: false },
    })
    expect(out).toMatchObject({ status: "booked", start: "09:45" })
    // back to back: 30 minutes and the 10 minute gap, so 10:30 is the next start after it (10:00 and 10:15 are gone)
    const after = await starts(blowout)
    expect(after).not.toContain("10:15")
    expect(after).toContain("10:30")
  })

  it("a saved step changes that kind and leaves the others", async () => {
    await expect(save({ repair: 7 })).rejects.toThrow()
    await expect(save({ nothing: 15 })).rejects.toThrow()
    expect(await save({ repair: 15 })).toMatchObject({ startEvery: { blowout: 15, repair: 15 } })
    expect(offGrid(await starts("repair")).length).toBeGreaterThan(0)
    expect(await save({ blowout: 30 })).toMatchObject({ startEvery: { blowout: 30, repair: 15 } })
    expect(offGrid(await starts(blowout))).toEqual([])
  })
})
