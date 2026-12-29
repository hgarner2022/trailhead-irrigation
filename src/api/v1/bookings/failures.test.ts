// @vitest-environment node
// What a booking leaves behind when something goes wrong, and who hears about it (backend check, Dec 23 2026).
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { completeSession, stubStripe } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { apiDb, ORG } from "../../test-helpers"
import { scheduleHold, scheduleSlots } from "../schedule/handlers"
import { bookingsCreate, bookingsCreatePass, bookingsPassDays } from "./handlers"
import type { BookedOutput } from "./schemas"

const { getStripe, reachable } = vi.hoisted(() => ({ getStripe: vi.fn(), reachable: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
let tick = 0
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  db = await apiDb()
})
afterAll(() => db.close())
afterEach(() => { tick++; vi.stubEnv("TEXTS_PAUSED", "") })
beforeEach(() => { resetPublicRate(); reachable.mockResolvedValue(true) })

const visitor = (): PublicPrincipal => ({ kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] })
const as = () => makeCtx(db, visitor(), { now: new Date(Date.parse("2027-04-20T15:00:00Z") + tick * 5 * 3_600_000), clientIp: "203.0.113.5" })
const book = async (input: Record<string, unknown>) => (await callApi(as(), bookingsCreate, input)) as BookedOutput
const slot = async (i: number) => (await callApi(as(), scheduleSlots, { service: "repair", town: "Erie", from: "2027-04-22", days: 45 })).data.flatMap((d) => d.starts.map((start) => ({ day: d.day, start })))[i]!
const messagesOf = (visitId: string) => db.select().from(s.messageLog).where(eq(s.messageLog.visitId, visitId))
const input = (street: string, email: string, over: Record<string, unknown> = {}) => ({
  clientKey: `failures-${street.replace(/\W/g, "-")}-${email}`, service: "repair", property: { address: street, zip: "80516", city: "Erie" },
  contact: { firstName: "Dana", lastName: "Tester", email, phone: "(303) 555-0101" }, consent: { termsAccepted: true, marketingEmail: true }, ...over,
})

describe("Stripe not answering while a booking keeps its card", () => {
  it("leaves nothing of the booking, so the same press again books the same time", async () => {
    const at = await slot(3)
    const one = input("1 Stripe Down Ln", "stripe.down@example.com", { ...at, card: { choice: "saved", setupSessionId: "cs_down" } })
    const stub = stubStripe({ sessions: { cs_down: completeSession("cs_down", { purpose: "booking-setup", bookingKey: one.clientKey }, { customer: "cus_down" }) } })
    getStripe.mockReturnValue(stub.stripe)
    stub.calls.customersUpdate.mockRejectedValueOnce(new Error("Stripe is not answering"))
    const before = { jobs: (await db.select().from(s.job)).length, visits: (await db.select().from(s.visit)).length, lines: (await db.select().from(s.lineItem)).length, events: (await db.select().from(s.event)).length }
    await expect(book(one)).rejects.toThrow()
    expect({ jobs: (await db.select().from(s.job)).length, visits: (await db.select().from(s.visit)).length, lines: (await db.select().from(s.lineItem)).length, events: (await db.select().from(s.event)).length }).toEqual(before)
    expect(await db.select().from(s.customer).where(eq(s.customer.email, "stripe.down@example.com"))).toEqual([])
    const out = await book(one)
    expect(out).toMatchObject({ status: "booked", day: at.day, start: at.start, card: { last4: "4242" } })
    expect((await messagesOf(out.visitId)).map((m) => m.kind).sort()).toEqual(["booking-confirmation", "date-set"])
  })
})

describe("a different email at an address on file (a new owner of the house)", () => {
  it("gives the office the person who booked, on the Home row and in the staff email", async () => {
    await book(input("2 New Owner Ct", "old.owner@example.com", { ...(await slot(6)), contact: { firstName: "Olga", lastName: "Old", email: "old.owner@example.com", phone: "3035550111" } }))
    const out = await book(input("2 New Owner Ct", "new.owner@example.com", { ...(await slot(9)), contact: { firstName: "Nate", lastName: "New", email: "new.owner@example.com", phone: "3035550122" } }))
    const [alert] = await db.select().from(s.adminAlert).where(eq(s.adminAlert.jobId, out.jobId))
    expect(alert!.message).toContain("Email differs from the one on file. Nate New, new.owner@example.com, (303) 555-0122.")
    const staff = (await db.select().from(s.queueItem).where(eq(s.queueItem.kind, "message"))).filter((q) => q.key.startsWith(`admin-alert:new-booking:${out.visitId}`))
    expect(JSON.stringify(staff.map((q) => q.payload))).toContain("new.owner@example.com")
  })
})

describe("texts that cannot go", () => {
  it("sends one email about a booking, not the confirmation and the date text's email", async () => {
    vi.stubEnv("TEXTS_PAUSED", "on")
    const out = await book(input("3 Paused Way", "paused@example.com", { ...(await slot(12)), reach: "both" }))
    expect((await messagesOf(out.visitId)).filter((m) => m.channel === "email").map((m) => m.kind)).toEqual(["booking-confirmation"])
  })
  it("still tells a customer who asked for texts only", async () => {
    vi.stubEnv("TEXTS_PAUSED", "on")
    const out = await book(input("4 Paused Way", "paused.text@example.com", { ...(await slot(15)), reach: "text" }))
    expect((await messagesOf(out.visitId)).filter((m) => m.channel === "email")).toHaveLength(1)
  })
  it("sends one email about a Season Pass, not the confirmation and each day's", async () => {
    vi.stubEnv("TEXTS_PAUSED", "on")
    const day = (await callApi(as(), bookingsPassDays, { kind: "turn-on", zones: 8, town: "Erie" })).data[2]!
    const clientKey = "failures-paused-pass"
    getStripe.mockReturnValue(stubStripe({ sessions: { cs_pass: completeSession("cs_pass", { purpose: "booking-setup", bookingKey: clientKey }, { customer: "cus_pass" }) } }).stripe)
    const out = await callApi(as(), bookingsCreatePass, {
      clientKey, zones: 8, inspection: false, property: { address: "5 Paused Way", zip: "80516", city: "Erie" }, contact: { firstName: "Dana", lastName: "Tester", email: "paused.pass@example.com", phone: "(303) 555-0101" },
      reach: "both", days: [{ kind: "turn-on", day: day.day, start: day.slots[0]!.start }], preferences: { blowout: "recommended" }, card: { choice: "saved", setupSessionId: "cs_pass" }, consent: { termsAccepted: true },
    })
    const [v] = await db.select().from(s.visit).where(eq(s.visit.id, out.visits[0]!.visitId))
    expect((await db.select().from(s.messageLog).where(eq(s.messageLog.customerId, v!.customerId))).map((m) => [m.kind, m.channel])).toEqual([["purchase-confirmation", "email"]])
  })
})

describe("a phone that changes network between the day step and Book", () => {
  it("books the time it holds; another visitor is still refused it", async () => {
    const [one, ...rest] = (await db.select().from(s.person)).filter((p) => p.active && p.truck)
    for (const p of rest) await db.update(s.person).set({ active: false }).where(eq(s.person.id, p.id))
    try {
      expect(one).toBeTruthy()
      const at = await slot(40)
      const mine = input("6 Wifi Way", "wifi@example.com", at)
      const wifi = { ...as(), clientIp: "198.51.100.7" }
      await callApi(wifi, scheduleHold, { bookingKey: mine.clientKey, slots: [{ kind: "repair", service: "repair", town: "Erie", ...at }] })
      await expect(book(input("7 Other Way", "other.way@example.com", at))).rejects.toThrow("pick another")
      const out = await book(mine)
      expect([out.day, out.start]).toEqual([at.day, at.start])
      expect(await db.select().from(s.slotHold).where(eq(s.slotHold.bookingKey, mine.clientKey))).toEqual([])
    } finally {
      for (const p of rest) await db.update(s.person).set({ active: true }).where(eq(s.person.id, p.id))
    }
  })
})

describe("a write that fails after the time is on the schedule", () => {
  it("takes the whole booking back, so the same press again books the same time", async () => {
    const at = await slot(60)
    const one = input("8 Ghost Visit Ln", "ghost@example.com", at)
    const count = async () => ({ jobs: (await db.select().from(s.job)).length, visits: (await db.select().from(s.visit)).length, lines: (await db.select().from(s.lineItem)).length, events: (await db.select().from(s.event)).length, consents: (await db.select().from(s.consent)).length })
    const before = await count()
    // the consent insert is the last write before the customer is told; make it fail once
    const insert = db.insert.bind(db)
    const spy = vi.spyOn(db, "insert").mockImplementation(((table: unknown) => {
      if (table === s.consent) { spy.mockRestore(); throw new Error("database is not answering") }
      return insert(table as never)
    }) as never)
    await expect(book(one)).rejects.toThrow()
    spy.mockRestore()
    expect(await count()).toEqual(before)
    expect(await db.select().from(s.customer).where(eq(s.customer.email, "ghost@example.com"))).toEqual([])
    const out = await book(one)
    expect(out).toMatchObject({ status: "booked", day: at.day, start: at.start })
  })
  it("keeps a booking that stands when only telling the office fails", async () => {
    const at = await slot(63)
    const insert = db.insert.bind(db)
    const spy = vi.spyOn(db, "insert").mockImplementation(((table: unknown) => {
      if (table === s.adminAlert) throw new Error("database is not answering")
      return insert(table as never)
    }) as never)
    const out = await book(input("9 Alert Down Ln", "alert.down@example.com", at)).finally(() => spy.mockRestore())
    expect(out).toMatchObject({ status: "booked", day: at.day, start: at.start })
    expect((await messagesOf(out.visitId)).map((m) => m.kind).sort()).toEqual(["booking-confirmation", "date-set"])
  })
})
