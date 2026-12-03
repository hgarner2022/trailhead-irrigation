import { describe, expect, it } from "vitest"
import { timeIsChosen } from "./time-chosen"

describe("timeIsChosen", () => {
  it("is never chosen without a time", () => {
    expect(timeIsChosen({ isPass: false, startTime: null }, undefined)).toBe(false)
    expect(timeIsChosen({ isPass: true, startTime: null }, { detail: { startTime: "10:00" } })).toBe(false)
  })
  it("is chosen for a one-off whenever it has a time: only a person writes it", () => {
    expect(timeIsChosen({ isPass: false, startTime: "09:30" }, undefined)).toBe(true)
  })
  it("is chosen for a pass visit only while its time equals the time its newest placement event recorded", () => {
    expect(timeIsChosen({ isPass: true, startTime: "10:00" }, { detail: { startTime: "10:00" } })).toBe(true)
    expect(timeIsChosen({ isPass: true, startTime: "09:00" }, { detail: { startTime: "10:00" } })).toBe(false)
    expect(timeIsChosen({ isPass: true, startTime: "08:00" }, { detail: { day: "2027-05-04" } })).toBe(false)
    expect(timeIsChosen({ isPass: true, startTime: "08:00" }, undefined)).toBe(false)
  })
})
