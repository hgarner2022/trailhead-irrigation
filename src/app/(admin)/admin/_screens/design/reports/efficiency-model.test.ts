import { describe, expect, it } from "vitest"
import { figuresOf, mondayOf, weekRows, type DayFact } from "./efficiency-model"
import { EFFICIENCY_TODAY, SAMPLE_BOOKINGS, SAMPLE_DAYS } from "./efficiency-fixtures"

const day = (d: string, towns: string[], driveMinutes: number, personId = "a"): DayFact => ({ day: d, personId, visits: towns.map((town) => ({ town, minutes: 30 })), driveMinutes, workMinutes: 480 })
const all = { from: "2027-01-01", to: "2027-12-31" }

describe("the efficiency figures", () => {
  it("divides visits by person-days, driving by visits and visit minutes by working minutes", () => {
    const f = figuresOf([day("2027-10-04", ["Erie", "Erie", "Erie"], 40), day("2027-10-04", ["Erie", "Longmont"], 45, "b")], [{ day: "2027-10-04", tookRecommended: true }, { day: "2027-10-04", tookRecommended: false }, { day: "2027-10-04", tookRecommended: true }])
    expect(f).toMatchObject({ visits: 5, days: 2, visitsPerDay: 2.5, drivePerVisit: 17, onSite: 16, booked: 3, took: 2, takenShare: 67, oneTownDays: 1 })
  })

  it("answers null, never zero, when there is nothing to divide by", () => {
    expect(figuresOf([day("2027-10-04", [], 0)], [])).toMatchObject({ visits: 0, days: 0, visitsPerDay: null, drivePerVisit: null, onSite: null, takenShare: null })
  })

  it("leaves a day with no working time out of the share and never counts past the hours there were", () => {
    const off = { ...day("2027-10-09", ["Erie", "Erie"], 20), workMinutes: 0 }
    const short = { ...day("2027-10-11", ["Erie", "Erie"], 20), workMinutes: 15 }
    expect(figuresOf([off], [])).toMatchObject({ visits: 2, days: 1, drivePerVisit: 10, onSite: null })
    expect(figuresOf([off, day("2027-10-04", ["Erie"], 20)], []).onSite).toBe(6)
    expect(figuresOf([short], []).onSite).toBe(100)
  })

  it("starts a week on Monday", () => {
    expect(mondayOf("2027-10-04")).toBe("2027-10-04")
    expect(mondayOf("2027-10-10")).toBe("2027-10-04")
  })

  it("leaves out today and later, marks the week not over, and puts the newest week first", () => {
    const rows = weekRows([day("2027-10-01", ["Erie"], 10), day("2027-10-04", ["Erie"], 10), day("2027-10-06", ["Erie"], 10)], [{ day: "2027-10-06", tookRecommended: true }], all, "2027-10-06")
    expect(rows.map((r) => [r.week, r.visits, r.soFar, r.booked])).toEqual([["2027-10-04", 1, true, 0], ["2027-09-27", 1, false, 0]])
  })

  it("has a sample season whose weeks add up to the whole", () => {
    const rows = weekRows(SAMPLE_DAYS, SAMPLE_BOOKINGS, all, EFFICIENCY_TODAY)
    const whole = figuresOf(SAMPLE_DAYS.filter((d) => d.day < EFFICIENCY_TODAY), [])
    expect(rows).toHaveLength(10)
    expect(rows.reduce((n, r) => n + r.visits, 0)).toBe(whole.visits)
    expect(Math.max(...SAMPLE_DAYS.map((d) => d.visits.length))).toBeLessThanOrEqual(11)
  })
})
