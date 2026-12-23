import { describe, expect, it } from "vitest"
import { reasonOf, shownTimes } from "./options"

const time = { day: "2027-04-27", start: "13:30", end: "14:30", personId: "person_truck-1", personName: "Ryan Garner", added: 4.2 }

describe("what Jev reads and says", () => {
  it("names a time and a person by a label, never by an id or a name", () => {
    const shown = shownTimes()
    const row = shown.show("visit-abc", time)
    expect(row).toEqual({ time: "T1", day: "2027-04-27", weekday: "tue", start: "13:30", end: "14:30", person: "P1", added_drive_minutes: 4 })
    expect(shown.show("visit-abc", time).time).toBe("T1")
    expect(shown.show("visit-def", time)).toMatchObject({ time: "T2", person: "P1" })
    expect(shown.get("T1")).toEqual({ time, scope: "visit-abc" })
    expect(shown.get("T9")).toBeUndefined()
  })
  it("keeps a reason only when every number in it is the time's own", () => {
    expect(reasonOf(" Tuesday at 1:30 adds only 4 minutes of driving. ", time)).toBe("Tuesday at 1:30 adds only 4 minutes of driving.")
    expect(reasonOf("Saves 25 minutes of driving.", time)).toBeNull()
    expect(reasonOf("x".repeat(161), time)).toBeNull()
    expect(reasonOf("Two\nlines", time)).toBeNull()
    expect(reasonOf("", time)).toBeNull()
  })
})
