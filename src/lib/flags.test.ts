import { afterEach, describe, expect, it, vi } from "vitest"
import { bookingEnabled, bookingFormEnabled, bookingLinksEnabled, checkoutEnabled, jevEnabled, jevMode } from "./flags"

afterEach(() => vi.unstubAllEnvs())

describe("checkoutEnabled", () => {
  it("is off when the variable is unset", () => {
    vi.stubEnv("SEASON_PASS_CHECKOUT", "")
    expect(checkoutEnabled()).toBe(false)
  })
  it('is off for "true"', () => {
    vi.stubEnv("SEASON_PASS_CHECKOUT", "true")
    expect(checkoutEnabled()).toBe(false)
  })
  it('is on only for "on", read at call time', () => {
    vi.stubEnv("SEASON_PASS_CHECKOUT", "off")
    expect(checkoutEnabled()).toBe(false)
    vi.stubEnv("SEASON_PASS_CHECKOUT", "on")
    expect(checkoutEnabled()).toBe(true)
  })
})

describe("bookingEnabled", () => {
  it("is off when unset or \"true\"", () => {
    vi.stubEnv("APP_BOOKING", "")
    expect(bookingEnabled()).toBe(false)
    vi.stubEnv("APP_BOOKING", "true")
    expect(bookingEnabled()).toBe(false)
  })
  it('is on only for "on"', () => {
    vi.stubEnv("APP_BOOKING", "on")
    expect(bookingEnabled()).toBe(true)
  })
})

describe("bookingFormEnabled", () => {
  it("is off when unset, \"true\" or \"1\", and on only for \"on\", read at call time", () => {
    vi.stubEnv("APP_BOOKING_FORM", "")
    expect(bookingFormEnabled()).toBe(false)
    vi.stubEnv("APP_BOOKING_FORM", "true")
    expect(bookingFormEnabled()).toBe(false)
    vi.stubEnv("APP_BOOKING_FORM", "on")
    expect(bookingFormEnabled()).toBe(true)
  })
  it("is separate from the flag that swaps the Jobber embed at /book", () => {
    vi.stubEnv("APP_BOOKING", "on")
    vi.stubEnv("APP_BOOKING_FORM", "")
    expect(bookingEnabled()).toBe(true)
    expect(bookingFormEnabled()).toBe(false)
  })
})

describe("bookingLinksEnabled", () => {
  it("is on only for \"on\", and only while the form itself is on (never a button to a not-found page)", () => {
    vi.stubEnv("APP_BOOKING_FORM", "on")
    for (const v of ["", "true", "1", "off"]) {
      vi.stubEnv("APP_BOOKING_LINKS", v)
      expect(bookingLinksEnabled(), v).toBe(false)
    }
    vi.stubEnv("APP_BOOKING_LINKS", "on")
    expect(bookingLinksEnabled()).toBe(true)
    vi.stubEnv("APP_BOOKING_FORM", "")
    expect(bookingLinksEnabled()).toBe(false)
  })
})

describe("jevEnabled", () => {
  it("is on only for \"on\" and \"shadow\"", () => {
    for (const v of ["", "true", "1", "off"]) {
      vi.stubEnv("APP_JEV", v)
      expect(jevEnabled(), v).toBe(false)
      expect(jevMode(), v).toBe("off")
    }
    for (const v of ["on", "shadow"] as const) {
      vi.stubEnv("APP_JEV", v)
      expect(jevEnabled()).toBe(true)
      expect(jevMode()).toBe(v)
    }
  })
})
