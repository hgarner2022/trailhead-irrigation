import { describe, expect, it } from "vitest"
import { soonestPick } from "./field-day"
import { needRowsFor } from "./field-app-lists"
import { STOPS, TODAY } from "./field-fixture"

describe("a new day always comes with a time", () => {
  it("is tomorrow at the start of the person's day, never Any time", () => {
    expect(soonestPick("2026-11-12")).toEqual({ day: "2026-11-13", start: "09:00" })
    expect(soonestPick("2026-11-12", undefined, { hoursStart: "08:00", hoursEnd: "17:00" })).toEqual({ day: "2026-11-13", start: "08:00" })
  })
  it("skips the visit's own day", () => {
    expect(soonestPick("2026-11-12", "2026-11-13").day).toBe("2026-11-14")
  })
})

describe("Needs action rows are the app's one sample world", () => {
  it("names nobody from the office prototype's second world", () => {
    const text = needRowsFor("admin", STOPS, TODAY).map((r) => r.message).join(" ")
    for (const name of ["Marcus Bell", "Rosa Delgado", "Andrea Dalton"]) expect(text).not.toContain(name)
  })
  it("includes the snapshot's own rows and a tech reads only his own visits' rows", () => {
    expect(needRowsFor("admin", STOPS, TODAY).some((r) => r.kind === "charge-failed")).toBe(true)
    expect(needRowsFor("tech", STOPS, TODAY).every((r) => STOPS.some((s) => s.id === r.visitId))).toBe(true)
  })
})
