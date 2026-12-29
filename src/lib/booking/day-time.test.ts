import { describe, expect, it } from "vitest"
import { SERVICES, QUOTE_SERVICES } from "./services"
import { clock12, dayAtTime, fixtureDayTimes, startDay, withStarts } from "./day-time"

describe("day and time words", () => {
  it("writes a start on a 12 hour clock", () => {
    expect(clock12("09:00")).toBe("9:00 am")
    expect(clock12("12:30")).toBe("12:30 pm")
    expect(clock12("16:00")).toBe("4:00 pm")
  })
  it("joins a day and a time", () => {
    expect(dayAtTime("2027-04-20", "10:30")).toBe("Tuesday, April 20 at 10:30 am")
  })
})

describe("the fixture offer", () => {
  it("starts on the soonest open day, flags one best time per day and sizes the times to the service", () => {
    const offers = fixtureDayTimes(120)
    expect(startDay(offers)).toBe("2027-04-15")
    expect(startDay([{ day: "2027-04-14", times: [] }, ...offers])).toBe("2027-04-15")
    expect(startDay([])).toBeNull()
    // the days are soonest-first working days, not fixed weekdays, and no day or time carries a label of the engine's
    expect(offers.map((o) => o.day)).toEqual(["2027-04-15", "2027-04-16", "2027-04-20", "2027-04-21", "2027-04-23"])
    // no day carries a note or a day-level mark; every day flags exactly one best start (the one the forms call Recommended), and none is ever the default
    expect(offers.some((o) => o.note || o.best)).toBe(false)
    expect(offers.every((o) => o.times.filter((t) => t.best).length === 1)).toBe(true)
    const last = (m: number) => fixtureDayTimes(m)[4]!.times.at(-1)!.start
    expect(last(120)).toBe("15:00")
    expect(last(60)).toBe("16:00")
  })
})

describe("the services", () => {
  it("keeps quoted services out of the booking list", () => {
    expect(SERVICES.every((s) => s.kind !== "quote")).toBe(true)
    expect(QUOTE_SERVICES.every((s) => s.kind === "quote")).toBe(true)
    expect(SERVICES[0]!.kind).toBe("pass")
    expect(SERVICES.every((s) => s.online === "bookable") && QUOTE_SERVICES.every((s) => s.online === "quote")).toBe(true)
  })
})

describe("withStarts", () => {
  const halves = [{ start: "09:30" }, { start: "10:00" }]
  it("adds a held time off the list, in time order", () => {
    expect(withStarts(halves, "09:45", null, "", "10:00").map((o) => o.start)).toEqual(["09:30", "09:45", "10:00"])
  })
  it("leaves the list as it is when nothing is missing", () => {
    expect(withStarts(halves, "09:30", undefined)).toBe(halves)
  })
})
