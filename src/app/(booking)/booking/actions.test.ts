// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const m = vi.hoisted(() => ({
  after: vi.fn((fn: () => unknown) => void fn()),
  drain: vi.fn(async () => ({ done: 0, failed: 0 })),
  make: vi.fn(),
  ctxFor: vi.fn(async () => "context"),
}))
vi.mock("server-only", () => ({}))
vi.mock("next/server", () => ({ after: m.after }))
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }) }))
vi.mock("@/db", () => ({ db: () => "database" }))
vi.mock("@/lib/admin/api-ctx", () => ({ ctxForCheckout: m.ctxFor }))
vi.mock("@/lib/queue", () => ({ drain: m.drain }))
vi.mock("@/lib/queue/handlers", () => ({ handlers: { handlers: true } }))
vi.mock("@/lib/booking/server/actions", () => ({ makeBooking: m.make, bookingOffers: vi.fn(), holdBookingSlot: vi.fn(), beginBookingCard: vi.fn() }))

import { createBooking } from "./actions"

beforeEach(() => vi.clearAllMocks())

describe("the booking server actions", () => {
  it("run as the anonymous checkout caller with the visitor's address for the rate limit", async () => {
    m.make.mockResolvedValue({ ok: false, message: "x" })
    await createBooking({} as never, "key-12345678", null)
    expect(m.ctxFor).toHaveBeenCalledWith(undefined, { clientIp: "203.0.113.9" })
    expect(m.make).toHaveBeenCalledWith("context", {}, "key-12345678", null)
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
})
