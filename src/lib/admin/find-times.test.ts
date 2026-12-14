import { describe, expect, it } from "vitest"
import { foundOf, type ApiTimeRow } from "./find-times"

const row = (over: Partial<ApiTimeRow>): ApiTimeRow => ({ id: "2027-04-21T09:00|p1", day: "2027-04-21", start: "09:00", end: "10:00", personId: "p1", personName: "Ryan Garner", addedMinutes: 0, score: 3, nextTo: null, forced: false, conflicts: [], ...over })

describe("the openings Find a time draws from schedule.findTime", () => {
  it("keeps a row's day, times, person, added driving and score, and the neighbour line only when there is one", () => {
    const { openings, forced, estimated } = foundOf({ estimated: true, rows: [row({ addedMinutes: 12, nextTo: "Next to another Erie visit." }), row({ id: "b", start: "13:00", end: "14:00" })] })
    expect(forced).toEqual([])
    expect(estimated).toBe(true)
    expect(openings[0]).toEqual({ id: "2027-04-21T09:00|p1", day: "2027-04-21", start: "09:00", end: "10:00", personId: "p1", personName: "Ryan Garner", addedMinutes: 12, score: 3, nextTo: "Next to another Erie visit." })
    expect(openings[1]).not.toHaveProperty("nextTo")
    expect(openings[1]).not.toHaveProperty("conflict")
  })

  it("splits the times that break a rule out, carrying the engine's first sentence as the row's conflict", () => {
    const { openings, forced } = foundOf({ estimated: false, rows: [row({}), row({ id: "f", forced: true, conflicts: [{ words: "Ryan has Briggs St at 9:00 am." }, { words: "Another." }] })] })
    expect(openings).toHaveLength(1)
    expect(forced).toHaveLength(1)
    expect(forced[0]!.conflict).toBe("Ryan has Briggs St at 9:00 am.")
  })
  it("shows whole minutes of added driving, never tenths", () => {
    expect(foundOf({ estimated: false, rows: [row({ addedMinutes: 3.1 })] }).openings[0]!.addedMinutes).toBe(3)
    expect(foundOf({ estimated: false, rows: [row({ addedMinutes: 0.4 })] }).openings[0]!.addedMinutes).toBe(0)
  })
})
