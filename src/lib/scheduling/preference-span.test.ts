import { describe, expect, it } from "vitest"
import { seasonTiming } from "@/lib/settings/season-windows"
import { preferenceSpan } from "./preference-span"

const timing = seasonTiming()

describe("preferenceSpan", () => {
  it("names the dates of each part of the turn-on's window in the season's year, from the timing", () => {
    const early = preferenceSpan("turn-on", "earlier", 2028, timing)!
    const mid = preferenceSpan("turn-on", "recommended", 2028, timing)!
    const late = preferenceSpan("turn-on", "later", 2028, timing)!
    expect(mid).toEqual({ from: `2028-${timing.recommended["turn-on"]!.from}`, to: `2028-${timing.recommended["turn-on"]!.to}` })
    expect(early.from).toBe(`2028-${timing.windows["turn-on"].opens}`)
    expect(late.to).toBe(`2028-${timing.windows["turn-on"].closes}`)
    expect(early.to < mid.from && mid.to < late.from).toBe(true)
  })

  it("splits a window with no recommended span in thirds, so the blowout's parts follow each other", () => {
    const a = preferenceSpan("blowout", "earlier", 2027, timing)!
    const b = preferenceSpan("blowout", "recommended", 2027, timing)!
    const c = preferenceSpan("blowout", "later", 2027, timing)!
    expect(a.from < b.from && b.from < c.from).toBe(true)
    expect(a.from.startsWith("2027-")).toBe(true)
  })

  it("has no span for a kind with no season window", () => {
    expect(preferenceSpan("repair", "recommended", 2027, timing)).toBeNull()
  })
})
