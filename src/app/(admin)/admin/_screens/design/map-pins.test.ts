import { describe, expect, it } from "vitest"
import { mapPins } from "./map-pins"

const today = "2026-12-31"
const soon = { id: "soon", pick: { day: "2027-01-05" } }
const far = { id: "far", pick: { day: "2027-04-15" } }
const spring = { id: "spring", preference: { from: "2027-04-15" } }
const bare = { id: "bare" }
const ids = (r: { pins: { id: string }[] }) => r.pins.map((p) => p.id)

describe("mapPins", () => {
  it("draws the next two weeks, judged by the Recommended day or the Preference", () => {
    const r = mapPins([soon, far, spring, bare], { today, left: null })
    expect(ids(r)).toEqual(["soon", "bare"])
    expect(r.soonOnly).toBe(true)
  })
  it("draws them all when none is that soon", () => {
    const r = mapPins([far, spring], { today, left: null })
    expect(ids(r)).toEqual(["far", "spring"])
    expect(r.soonOnly).toBe(false)
  })
  it("adds the pressed visit and keeps the others", () => {
    const r = mapPins([soon, far], { today, left: null, chosen: far })
    expect(ids(r)).toEqual(["soon", "far"])
    expect(r.soonOnly).toBe(false)
    expect(ids(mapPins([soon, bare], { today, left: null, chosen: soon }))).toEqual(["soon", "bare"])
  })
  it("follows the list's filters", () => {
    expect(ids(mapPins([soon, far], { today, left: ["far"] }))).toEqual(["far"])
  })
})
