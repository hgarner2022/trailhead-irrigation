import { describe, expect, it } from "vitest"
import { placementProblems, type PlacementInput, type PlacementPerson } from "./placement"
import type { BookedVisit } from "./offer"

// Ryan's April (engine design 4.3), with the street of each visit so the words can name it. Today is Fri Apr 24 2026.
const ryan: PlacementPerson = { id: "ryan", name: "Ryan Garner", workingDays: ["mon", "tue", "wed", "thu", "fri"], hoursStart: "12:00", hoursEnd: "18:00", capsByKind: { "turn-on": 5, repair: 1, blowout: 8 } }
const visit = (id: string, day: string, start: string | null, minutes: number, kind: string, label: string, town: "Erie" | "Longmont" = "Erie"): BookedVisit => ({ id, personId: "ryan", day, start, minutes, kind, town, label })
const booked: BookedVisit[] = [
  visit("v1", "2026-04-28", "12:00", 60, "turn-on", "Briggs St"),
  visit("v2", "2026-04-28", "13:30", 60, "turn-on", "Kenosha Dr"),
  visit("v3", "2026-04-28", "15:00", 60, "turn-on", "Evans St"),
  visit("v4", "2026-04-30", "12:00", 120, "repair", "Moffat St"),
]
const base = (over: Partial<PlacementInput> = {}): PlacementInput => ({ today: "2026-04-24", person: ryan, day: "2026-04-27", start: "12:00", minutes: 60, kind: "turn-on", place: { town: "Erie" }, booked, ...over })
const words = (r: ReturnType<typeof placementProblems>) => [...r.hard, ...r.soft].map((c) => c.words)

describe("placementProblems: the conflict table of engine design section 6", () => {
  it("a clean place says nothing, and adds the round trip from the start point on an empty day", () => {
    const r = placementProblems(base({ place: { town: "Erie", point: { lat: 40.0503, lng: -105.0498 } } }))
    expect(r).toMatchObject({ ok: true, hard: [], soft: [], addedMinutes: 0.1 })
  })

  it("overlaps a booked visit: 'Ryan has Briggs St at 12:00 pm.'", () => {
    const r = placementProblems(base({ day: "2026-04-28", start: "12:30" }))
    expect(r.ok).toBe(false)
    expect(r.soft).toEqual([{ rule: "overlap", words: "Ryan has Briggs St at 12:00 pm." }])
  })

  it("not enough room for the drive: 'Needs 10 minutes after Evans St; there are 5.' and 'before' for the next one", () => {
    expect(words(placementProblems(base({ day: "2026-04-28", start: "16:05" })))).toEqual(["Needs 10 minutes after Evans St; there are 5."])
    expect(words(placementProblems(base({ day: "2026-04-28", start: "11:05", minutes: 45 })))).toEqual(["Ryan starts at 12:00 pm."])
    expect(words(placementProblems(base({ day: "2026-04-28", start: "14:35", minutes: 20 })))).toEqual(["Needs 10 minutes after Kenosha Dr; there are 5.", "Needs 10 minutes before Evans St; there are 5."])
  })

  it("at or over the person's count for the kind: 'Ryan has 1 repair that day.'", () => {
    const r = placementProblems(base({ day: "2026-04-30", start: "15:00", kind: "repair", minutes: 120 }))
    expect(words(r)).toEqual(["Ryan has 1 repair that day."])
    expect(placementProblems(base({ day: "2026-04-28", start: "16:30", minutes: 60, person: { ...ryan, capsByKind: { "turn-on": 3 } } })).soft.map((c) => c.words)).toEqual(["Ryan has 3 turn-ons that day."])
  })

  it("outside the person's hours or working day", () => {
    expect(words(placementProblems(base({ start: "17:30" })))).toEqual(["Ryan works until 6:00 pm."])
    expect(words(placementProblems(base({ start: "11:00" })))).toEqual(["Ryan starts at 12:00 pm."])
    expect(words(placementProblems(base({ day: "2026-04-25" })))).toEqual(["Ryan does not work that day."])
  })

  it("outside the service's bookable dates: 'Fall blowout opens Sep 28.'", () => {
    const service = { name: "Fall blowout", bookableFrom: "09-28", bookableTo: "11-15" }
    expect(words(placementProblems(base({ service, day: "2026-09-01", kind: "blowout" })))).toEqual(["Fall blowout opens Sep 28."])
    expect(words(placementProblems(base({ service, day: "2026-12-01", kind: "blowout" })))).toEqual(["Fall blowout days are Sep 28 to Nov 15."])
    expect(placementProblems(base({ service, day: "2026-10-05", kind: "blowout" })).soft).toEqual([])
  })

  it("time off is its own rule, in the design's words, apart from a Jobber calendar block", () => {
    const off = { personId: "ryan", day: "2026-04-27", start: "13:00", end: "15:00", off: true }
    expect(placementProblems(base({ start: "14:00", blocked: [off] })).soft).toEqual([{ rule: "time-off", words: "Ryan is off 1:00 to 3:00 pm." }])
    expect(placementProblems(base({ start: "14:00", blocked: [{ ...off, off: undefined }] })).soft).toEqual([{ rule: "overlap", words: "Ryan is busy 1:00 pm to 3:00 pm." }])
    expect(placementProblems(base({ start: "15:30", blocked: [off] })).soft).toEqual([])
    expect(words(placementProblems(base({ start: "13:00", blocked: [{ personId: "ryan", day: "2026-04-27", off: true }] })))).toEqual(["Ryan is off that day."])
    // an Any time visit has no hours to overlap: only a whole day off breaks it
    expect(placementProblems(base({ start: null, blocked: [off] })).soft).toEqual([])
    expect(words(placementProblems(base({ start: null, blocked: [{ personId: "ryan", day: "2026-04-27", off: true }] })))).toEqual(["Ryan is off that day."])
  })

  it("an address outside the six cities", () => {
    expect(words(placementProblems(base({ place: { town: "Denver" as never } })))).toEqual(["Outside the six cities."])
  })

  it("inside the customer's 24 hours, only when the visit's customer can change it online", () => {
    expect(words(placementProblems(base({ day: "2026-04-25", person: { ...ryan, workingDays: ["sat"] }, customerWindow: true })))).toEqual(["This is inside the customer's 24-hour window, so they can no longer change the day online."])
    expect(placementProblems(base({ day: "2026-04-25", person: { ...ryan, workingDays: ["sat"] } })).soft).toEqual([])
    expect(placementProblems(base({ customerWindow: true })).soft).toEqual([])
  })

  it("follows the saved closed days before a visit, and says closed days when they are not the default", () => {
    // Mon Apr 27 from Fri Apr 24: outside the one closed day (Sun), inside three (Fri, Sat, Sun)
    expect(placementProblems(base({ customerWindow: true, cutoffDays: 1 })).soft).toEqual([])
    expect(words(placementProblems(base({ customerWindow: true, cutoffDays: 3 })))).toEqual(["This is inside the customer's closed days, so they can no longer change the day online."])
    expect(placementProblems(base({ customerWindow: true, cutoffDays: 2 })).soft).toEqual([])
  })

  it("hard: a visit that is done, canceled or skipped, and a person not on the schedule", () => {
    expect(placementProblems(base({ visitStatus: "completed" })).hard).toEqual([{ rule: "visit-closed", words: "This visit is complete." }])
    expect(placementProblems(base({ visitStatus: "cancelled" })).hard[0]!.words).toBe("This visit is canceled.")
    expect(placementProblems(base({ person: { ...ryan, name: "Tech Two", onSchedule: false } })).hard).toEqual([{ rule: "person-off-schedule", words: "Tech Two is not on the schedule." }])
    expect(placementProblems(base({ visitStatus: "completed" })).ok).toBe(false)
  })

  it("the visit being checked never overlaps itself; a calendar block is busy time", () => {
    expect(placementProblems(base({ day: "2026-04-28", start: "12:00" })).soft.map((c) => c.rule)).toEqual(["overlap"])
    expect(placementProblems(base({ day: "2026-04-28", start: "12:00", exceptVisitId: "v1" })).soft).toEqual([])
    const r = placementProblems(base({ blocked: [{ personId: "ryan", day: "2026-04-27", start: "13:00", end: "14:00" }], start: "13:30" }))
    expect(words(r)).toEqual(["Ryan is busy 1:00 pm to 2:00 pm."])
  })

  it("an Any time visit is checked on its day only, and adds the nearest stop's drive", () => {
    expect(placementProblems(base({ day: "2026-04-28", start: null })).soft).toEqual([])
    expect(placementProblems(base({ day: "2026-04-25", start: null })).soft.map((c) => c.rule)).toEqual(["not-working-day"])
  })

  it("never says anything a customer must not read: it is an office list", () => {
    const r = placementProblems(base({ day: "2026-04-28", start: "12:30" }))
    expect(JSON.stringify(r)).not.toMatch(/already in/i)
  })
})
