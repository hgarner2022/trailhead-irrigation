import { describe, expect, it } from "vitest"
import { CATALOGUE } from "@/lib/booking/services"
import { BOOKING_KEYS, BOOKING_PATH, bookHref } from "./nav"

describe("bookHref", () => {
  it("names every booking form entry, and only those", () => {
    expect([...BOOKING_KEYS]).toEqual(CATALOGUE.map((e) => e.key))
  })
  it("opens the form on a service, with the zones when they are known", () => {
    expect(bookHref("fall-blowout")).toBe("/booking?service=fall-blowout")
    expect(bookHref("spring-turn-on", 10)).toBe("/booking?service=spring-turn-on&zones=10")
    expect(bookHref("season-pass", 8)).toBe("/booking?service=season-pass&zones=8")
  })
  it("reads the blowout page's old name, and drops a key or zone count it does not know", () => {
    expect(bookHref("winterization")).toBe("/booking?service=fall-blowout")
    expect(bookHref("nope")).toBe(BOOKING_PATH)
    expect(bookHref("repair", 0)).toBe("/booking?service=repair")
    expect(bookHref("repair", 2.5)).toBe("/booking?service=repair")
  })
})
