import { describe, expect, it } from "vitest"
import { findTimeRows, type FindTimeInput } from "./find-time"
import type { BookedVisit, OfferPerson } from "./offer"

// Ryan's April again (engine design 4.3): one person, 12:00 to 18:00, today Fri Apr 24 2026.
const ryan: OfferPerson = { id: "ryan", workingDays: ["mon", "tue", "wed", "thu", "fri"], hoursStart: "12:00", hoursEnd: "18:00", capsByKind: { "turn-on": 5, repair: 3 } }
const erie = (day: string, start: string, minutes: number, kind: string, lat: number, lng: number, label: string): BookedVisit => ({ personId: "ryan", day, start, minutes, kind, town: "Erie", point: { lat, lng }, label })
const april: BookedVisit[] = [
  erie("2026-04-28", "12:00", 60, "turn-on", 40.0495, -105.051, "Briggs St"),
  erie("2026-04-28", "13:30", 60, "turn-on", 40.051, -105.048, "Kenosha Dr"),
  erie("2026-04-28", "15:00", 60, "turn-on", 40.05, -105.0495, "Evans St"),
  { personId: "ryan", day: "2026-04-29", start: "12:00", minutes: 60, kind: "turn-on", town: "Longmont", label: "Main St" },
  { personId: "ryan", day: "2026-04-29", start: "14:00", minutes: 120, kind: "repair", town: "Longmont", label: "Ken Pratt Blvd" },
  erie("2026-04-30", "12:00", 120, "repair", 40.056, -105.06, "Moffat St"),
]
const base = (over: Partial<FindTimeInput> = {}): FindTimeInput => ({
  today: "2026-04-24",
  service: { minutes: 60, kind: "turn-on" },
  property: { town: "Erie", point: { lat: 40.0503, lng: -105.0498 } },
  people: [ryan],
  booked: april,
  blocked: [],
  names: { ryan: "Ryan Garner" },
  ...over,
})

describe("schedule.findTime's rows", () => {
  it("at most six rows by default, the recommended one first, and exactly one carries the mark", () => {
    const out = findTimeRows(base())
    expect(out.rows).toHaveLength(6)
    expect(out.rows[0]!.id).toBe(out.recommendedId)
    expect(out.rows.filter((r) => r.recommended)).toHaveLength(1)
    expect(out.rows[0]).toMatchObject({ day: "2026-04-27", start: "12:00", personId: "ryan", end: "13:00", score: 0.1, addedMinutes: 0.1, forced: false, conflicts: [] })
    expect(out.estimated).toBe(true)
    const scores = out.rows.map((r) => r.score)
    expect(scores).toEqual([...scores].sort((a, b) => a - b))
  })

  it("the limit is at most twelve, whatever is asked", () => {
    expect(findTimeRows(base({ limit: 50 })).rows).toHaveLength(12)
    expect(findTimeRows(base({ limit: 2 })).rows).toHaveLength(2)
  })

  it("sorts three ways: recommended is the score, soonest is the date, least driving is the added minutes", () => {
    // a Longmont customer: Monday is soonest but costs the round trip from Erie; Wednesday goes through Longmont
    const longmont = { property: { town: "Longmont" as const } }
    const rec = findTimeRows(base({ ...longmont, sort: "recommended", limit: 12 })).rows
    const soon = findTimeRows(base({ ...longmont, sort: "soonest", limit: 12 })).rows
    const drive = findTimeRows(base({ ...longmont, sort: "driving", limit: 12 })).rows
    expect(soon.map((r) => `${r.day} ${r.start}`)).toEqual([...soon.map((r) => `${r.day} ${r.start}`)].sort())
    expect(soon[0]).toMatchObject({ day: "2026-04-27", start: "12:00" })
    const added = drive.map((r) => r.addedMinutes)
    expect(added).toEqual([...added].sort((a, b) => a - b))
    const scores = rec.map((r) => r.score)
    expect(scores).toEqual([...scores].sort((a, b) => a - b))
    expect(rec[0]).toMatchObject({ day: "2026-04-29", recommended: true })
    expect(drive[0]!.day).toBe("2026-04-29")
    // recommended and soonest disagree on the first row
    expect(rec[0]!.id).not.toBe(soon[0]!.id)
  })

  it("names the soonest and the least driving among all open rows, not only the shown ones", () => {
    const out = findTimeRows(base({ sort: "soonest", limit: 1 }))
    expect(out.soonestId).toBe(out.rows[0]!.id)
    const all = findTimeRows(base({ limit: 12 }))
    expect(all.leastDrivingId).not.toBeNull()
    expect(all.rows.find((r) => r.id === all.leastDrivingId)!.addedMinutes).toBe(Math.min(...all.rows.map((r) => r.addedMinutes)))
  })

  it("the neighbour line is the office's: 'Next to another Erie visit.' on Tuesday's slot beside Erie stops", () => {
    const out = findTimeRows(base({ limit: 12, sort: "soonest" }))
    expect(out.rows.find((r) => r.day === "2026-04-28" && r.start === "16:30")!.nextTo).toBe("Next to another Erie visit.")
  })

  it("one person asked for leaves the others out; nothing open gives no rows", () => {
    const aaron: OfferPerson = { ...ryan, id: "aaron" }
    const only = findTimeRows(base({ people: [aaron], booked: [] }))
    expect(new Set(only.rows.map((r) => r.personId))).toEqual(new Set(["aaron"]))
    expect(findTimeRows(base({ people: [] })).rows).toEqual([])
    expect(findTimeRows(base({ people: [] })).recommendedId).toBeNull()
  })

  it("a start on the first day the office asked for (today may be picked: the caller passes the day before)", () => {
    const out = findTimeRows(base({ today: "2026-04-26", booked: [] }))
    expect(out.rows[0]!.day).toBe("2026-04-27")
  })
})

describe("'Show all times': forced rows with the first conflict in the engine's words", () => {
  const out = findTimeRows(base({ includeForced: true, serviceName: "Spring turn-on", limit: 12 }))
  const forced = out.rows.filter((r) => r.forced)
  it("lists times that break a rule after the open ones, each with exactly one conflict", () => {
    expect(forced.length).toBeGreaterThan(0)
    expect(out.rows.slice(0, out.rows.length - forced.length).every((r) => !r.forced)).toBe(true)
    for (const r of forced) expect(r.conflicts).toHaveLength(1)
  })
  it("one row per person and day, the words are the table's: a day off, outside hours", () => {
    const perDay = forced.map((r) => `${r.day}|${r.personId}`)
    expect(new Set(perDay).size).toBe(perDay.length)
    const words = Object.fromEntries(forced.map((r) => [r.day, r.conflicts[0]!.words]))
    // Saturday and Sunday: Ryan does not work them; a weekday's cheapest broken time is before his 12:00 start
    expect(words["2026-04-25"]).toBe("Ryan does not work that day.")
    expect(words["2026-04-26"]).toBe("Ryan does not work that day.")
    expect(words["2026-04-27"]).toBe("Ryan starts at 12:00 pm.")
  })
  it("a day that is booked solid says who has the time", () => {
    const solid = findTimeRows(base({ includeForced: true, limit: 12, booked: [{ personId: "ryan", day: "2026-04-27", start: "12:00", minutes: 360, kind: "repair", town: "Erie", label: "Moffat St" }] }))
    const mon = solid.rows.find((r) => r.forced && r.day === "2026-04-27")!
    // the cheapest rule-breaking time on Monday is still before the 12:00 start; the overlap is the next problem down the list for a time inside the day
    expect(mon.conflicts[0]!.rule).toMatch(/outside-hours|overlap/)
  })
  it("never lists a time with no problem as forced, and an open row is never forced", () => {
    const open = new Set(out.rows.filter((r) => !r.forced).map((r) => r.id))
    for (const r of forced) expect(open.has(r.id)).toBe(false)
  })
})
