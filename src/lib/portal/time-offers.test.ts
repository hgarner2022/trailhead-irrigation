import { describe, expect, it } from "vitest"
import { startOfPhrase, timeOffersOf } from "./time-offers"
import { timePhrase } from "./words"

describe("timeOffersOf", () => {
  it("leaves out a day with no open time, merges two people's one start, orders the starts and marks only the time the engine recommended", () => {
    const out = timeOffersOf([
      { day: "2027-05-06", slots: [{ start: "13:00", recommended: true }, { start: "09:00", recommended: false }, { start: "13:00", recommended: false }] },
      { day: "2027-05-05", slots: [] },
      { day: "2027-05-04", slots: [{ start: "10:30", recommended: false }] },
    ])
    // was: the first start of every day was marked. The engine's flag marks one time across the days
    expect(out).toEqual([
      { day: "2027-05-04", times: [{ start: "10:30" }] },
      { day: "2027-05-06", best: true, times: [{ start: "09:00" }, { start: "13:00", best: true }] },
    ])
  })

  it("marks nothing when the engine marked nothing, so no time is ever 'Recommended' by a stand-in", () => {
    const out = timeOffersOf([{ day: "2027-05-04", slots: [{ start: "09:00" }, { start: "10:30" }] }])
    expect(out).toEqual([{ day: "2027-05-04", times: [{ start: "09:00" }, { start: "10:30" }] }])
  })
})

describe("startOfPhrase", () => {
  it("reads the API's own wording back, midnight and noon included", () => {
    for (const s of ["00:30", "09:00", "10:30", "12:00", "13:00", "16:30"]) expect(startOfPhrase(timePhrase(s))).toBe(s)
    expect(startOfPhrase(null)).toBeNull()
  })
})
