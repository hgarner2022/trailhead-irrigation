// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const m = vi.hoisted(() => ({
  after: vi.fn((fn: () => unknown) => void fn()),
  drain: vi.fn(async () => ({ done: 0, failed: 0 })),
  make: vi.fn(),
  ctxFor: vi.fn(async () => "context"),
  offers: vi.fn(async () => ["open"]),
  hold: vi.fn(async () => true),
  card: vi.fn(async () => ({ ok: true })),
  makePass: vi.fn(),
  passOffers: vi.fn(async () => ["pass day"]),
  holdPass: vi.fn(async () => true),
  knownAddress: vi.fn(async () => ({ onFile: true })),
  knownEmail: vi.fn(async () => ({ match: false })),
  makeRequest: vi.fn(),
}))
vi.mock("server-only", () => ({}))
vi.mock("next/server", () => ({ after: m.after }))
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }) }))
vi.mock("@/db", () => ({ db: () => "database" }))
vi.mock("@/lib/admin/api-ctx", () => ({ ctxForCheckout: m.ctxFor }))
vi.mock("@/lib/queue", () => ({ drain: m.drain }))
vi.mock("@/lib/queue/handlers", () => ({ handlers: { handlers: true } }))
vi.mock("@/lib/booking/server/actions", () => ({ GENERIC: "generic", makeBooking: m.make, bookingOffers: m.offers, holdBookingSlot: m.hold, beginBookingCard: m.card, makePassBooking: m.makePass, passOffers: m.passOffers, holdPassSlots: m.holdPass, knownAddress: m.knownAddress, knownEmail: m.knownEmail, makeRequest: m.makeRequest }))

import { beginBookingCard, checkEmail, createBooking, createPassBooking, createRequest, holdPassSlots, holdSlot, loadOffers, loadPassOffers, lookUpAddress } from "./actions"

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv("APP_BOOKING_FORM", "on")
})
afterEach(() => vi.unstubAllEnvs())

describe("the booking server actions", () => {
  it("run as the anonymous checkout caller with the visitor's address for the rate limit", async () => {
    m.make.mockResolvedValue({ ok: false, message: "x" })
    await createBooking({} as never, "key-12345678", null)
    expect(m.ctxFor).toHaveBeenCalledWith(undefined, { clientIp: "203.0.113.9" })
    expect(m.make).toHaveBeenCalledWith("context", {}, "key-12345678", null, false)
  })
  it("send the booking's messages after the response when it was made, and drain nothing when it was refused", async () => {
    m.make.mockResolvedValue({ ok: false, message: "That day is not one of the days on offer; pick another." })
    await expect(createBooking({} as never, "key-12345678", null)).resolves.toMatchObject({ ok: false })
    expect(m.after).not.toHaveBeenCalled()
    m.make.mockResolvedValue({ ok: true })
    await expect(createBooking({} as never, "key-12345678", "cs_1")).resolves.toEqual({ ok: true })
    expect(m.after).toHaveBeenCalledTimes(1)
    expect(m.drain).toHaveBeenCalledWith("database", { handlers: true })
  })
  it("a Season Pass goes the same way: the sale, then its messages after the response", async () => {
    m.makePass.mockResolvedValue({ ok: false, message: "That day is not one of the days on offer; pick another." })
    await expect(createPassBooking({} as never, "key-12345678", "cs_1")).resolves.toMatchObject({ ok: false })
    expect(m.after).not.toHaveBeenCalled()
    m.makePass.mockResolvedValue({ ok: true })
    await expect(createPassBooking({} as never, "key-12345678", "cs_1")).resolves.toEqual({ ok: true })
    expect(m.makePass).toHaveBeenLastCalledWith("context", {}, "key-12345678", "cs_1", false)
    expect(m.after).toHaveBeenCalledTimes(1)
    await expect(loadPassOffers({ kind: "turn-on", zones: 8, town: "Erie" })).resolves.toEqual(["pass day"])
    await expect(holdPassSlots({ clientKey: "key-12345678", zones: 8, town: "Erie", slots: [{ kind: "turn-on", day: "2027-05-05", start: "09:00" }] })).resolves.toBe(true)
  })
})

describe("a request from the booking form", () => {
  it("is sent with the booking's key and the photos flag, and its office messages go after the response only when it was made", async () => {
    m.makeRequest.mockResolvedValue({ ok: false, message: "Too many requests from this email in the last hour. Try again later or call us." })
    await expect(createRequest({ serviceName: "Christmas lights" } as never, "key-12345678")).resolves.toMatchObject({ ok: false })
    expect(m.after).not.toHaveBeenCalled()
    m.makeRequest.mockResolvedValue({ ok: true, photoGrant: "request.x" })
    await expect(createRequest({ serviceName: "Christmas lights" } as never, "key-12345678", true)).resolves.toEqual({ ok: true, photoGrant: "request.x" })
    expect(m.makeRequest).toHaveBeenLastCalledWith("context", { serviceName: "Christmas lights" }, "key-12345678", true)
    expect(m.after).toHaveBeenCalledTimes(1)
  })
})

describe("with the booking form off", () => {
  it("every action refuses first: no context, no logic, nothing drained", async () => {
    for (const off of ["", "true", "off"]) {
      vi.stubEnv("APP_BOOKING_FORM", off)
      await expect(loadOffers({ serviceKey: "repair", town: "Erie" })).resolves.toEqual([])
      await expect(holdSlot({ clientKey: "key-12345678", serviceKey: "repair", town: "Erie", day: "2027-05-05", start: "09:00" })).resolves.toBe(false)
      await expect(beginBookingCard({ clientKey: "key-12345678", email: "a@example.com", firstName: "A", lastName: "B" })).resolves.toMatchObject({ ok: false })
      await expect(createBooking({} as never, "key-12345678", null)).resolves.toEqual({ ok: false, message: "generic" })
      await expect(createPassBooking({} as never, "key-12345678", "cs_1")).resolves.toEqual({ ok: false, message: "generic" })
      await expect(createRequest({} as never, "key-12345678")).resolves.toEqual({ ok: false, message: "generic" })
      await expect(loadPassOffers({ kind: "turn-on", zones: 8, town: "Erie" })).resolves.toEqual([])
      await expect(holdPassSlots({ clientKey: "key-12345678", zones: 8, town: "Erie", slots: [{ kind: "turn-on", day: "2027-05-05", start: "09:00" }] })).resolves.toBe(false)
      await expect(lookUpAddress({ street: "480 Briggs St", zip: "80516", town: "Erie" })).resolves.toEqual({ onFile: false })
      await expect(checkEmail({ street: "480 Briggs St", zip: "80516", town: "Erie", email: "a@example.com" })).resolves.toEqual({ match: false })
    }
    expect(m.knownAddress).not.toHaveBeenCalled()
    expect(m.knownEmail).not.toHaveBeenCalled()
    expect(m.makePass).not.toHaveBeenCalled()
    expect(m.makeRequest).not.toHaveBeenCalled()
    expect(m.passOffers).not.toHaveBeenCalled()
    expect(m.holdPass).not.toHaveBeenCalled()
    expect(m.ctxFor).not.toHaveBeenCalled()
    expect(m.make).not.toHaveBeenCalled()
    expect(m.offers).not.toHaveBeenCalled()
    expect(m.hold).not.toHaveBeenCalled()
    expect(m.card).not.toHaveBeenCalled()
    expect(m.after).not.toHaveBeenCalled()
  })
  it("with it on they reach the logic as before", async () => {
    await expect(loadOffers({ serviceKey: "repair", town: "Erie" })).resolves.toEqual(["open"])
    await expect(holdSlot({ clientKey: "key-12345678", serviceKey: "repair", town: "Erie", day: "2027-05-05", start: "09:00" })).resolves.toBe(true)
    await expect(lookUpAddress({ street: "480 Briggs St", zip: "80516", town: "Erie" })).resolves.toEqual({ onFile: true })
    await expect(checkEmail({ street: "480 Briggs St", zip: "80516", town: "Erie", email: "a@example.com" })).resolves.toEqual({ match: false })
  })
})
