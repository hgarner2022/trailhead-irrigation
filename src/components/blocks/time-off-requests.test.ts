import { describe, expect, it } from "vitest"
import { requestRowWords, requestWords, sortRequests, type TimeOffRequest } from "./time-off-requests"

const base: TimeOffRequest = { id: "r1", personId: "p", personName: "Aaron Lee", from: "2027-04-23", to: "2027-04-23", start: null, end: null, note: "", state: "pending" }

describe("time off request words", () => {
  it("says one day, a span of days, and hours on a day", () => {
    expect(requestWords(base)).toBe("Fri, Apr 23")
    expect(requestWords({ ...base, from: "2027-05-03", to: "2027-05-05" })).toBe("Mon, May 3 to Wed, May 5")
    expect(requestWords({ ...base, start: 720, end: 840 })).toBe("Fri, Apr 23, 12 to 2 pm")
  })
  it("words the Home row", () => {
    expect(requestRowWords(base)).toBe("Time off request: Aaron Lee asked for Fri, Apr 23")
  })
  it("lists what waits first, then by first day", () => {
    const list = [
      { ...base, id: "a", from: "2027-04-16", state: "declined" as const },
      { ...base, id: "b", from: "2027-05-03", state: "approved" as const },
      { ...base, id: "c", from: "2027-04-23", state: "pending" as const },
    ]
    expect(sortRequests(list).map((r) => r.id)).toEqual(["c", "a", "b"])
  })
})
