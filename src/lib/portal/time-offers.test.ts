import { describe, expect, it } from "vitest"
import { startOfPhrase, timeOffersOf } from "./time-offers"
import { timePhrase } from "./words"

describe("timeOffersOf", () => {
  it("leaves out a day with no open time, merges two people's one start, orders the starts and marks the engine's first", () => {
    const out = timeOffersOf([
      { day: "2027-05-06", slots: [{ start: "13:00" }, { start: "09:00" }, { start: "13:00" }] },
      { day: "2027-05-05", slots: [] },
      { day: "2027-05-04", slots: [{ start: "10:30" }] },
    ])
    expect(out).toEqual([
      { day: "2027-05-04", times: [{ start: "10:30", best: true }] },
      { day: "2027-05-06", times: [{ start: "09:00" }, { start: "13:00", best: true }] },
    ])
  })
})

describe("startOfPhrase", () => {
  it("reads the API's own wording back, midnight and noon included", () => {
    for (const s of ["00:30", "09:00", "10:30", "12:00", "13:00", "16:30"]) expect(startOfPhrase(timePhrase(s))).toBe(s)
    expect(startOfPhrase(null)).toBeNull()
  })
})
