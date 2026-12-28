import { describe, expect, it } from "vitest"
import { recommendedOf, recommendedRecord } from "./recommended-record"

const slot = (start: string, score: number, recommended?: boolean) => ({ start, score, personId: "p", ...(recommended === undefined ? {} : { recommended }) })

describe("what was recommended", () => {
  it("is the marked time, else the lowest score, else nothing", () => {
    expect(recommendedOf([{ day: "2027-05-04", slots: [slot("09:00", 1), slot("10:00", 5, true)] }])).toEqual({ day: "2027-05-04", start: "10:00" })
    expect(recommendedOf([{ day: "2027-05-05", slots: [slot("09:00", 9)] }, { day: "2027-05-06", slots: [slot("11:00", 2)] }])).toEqual({ day: "2027-05-06", start: "11:00" })
    expect(recommendedOf([])).toBeNull()
  })

  it("is taken only when the day and the start both match", () => {
    const rec = { day: "2027-05-04", start: "10:00" }
    expect(recommendedRecord(rec, { day: "2027-05-04", start: "10:00" })).toEqual({ recommended: rec, tookRecommended: true })
    expect(recommendedRecord(rec, { day: "2027-05-04", start: "10:30" }).tookRecommended).toBe(false)
    expect(recommendedRecord(rec, { day: "2027-05-04" }).tookRecommended).toBe(false)
    expect(recommendedRecord(null, { day: "2027-05-04", start: "10:00" })).toEqual({ recommended: null, tookRecommended: false })
  })
})
