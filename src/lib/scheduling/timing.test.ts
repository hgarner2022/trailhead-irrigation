import { describe, expect, it } from "vitest"
import { preferenceLabel, preferencePhrase } from "@/lib/admin/format"
import { preferenceDates } from "@/lib/booking/pass-visits"
import { DEFAULT_SEASON_PASS, defaultWindows } from "@/lib/settings/defaults"
import { DEFAULT_TIMING, SEASON_KINDS, seasonTiming, type SeasonKind } from "@/lib/settings/season-windows"
import { preferenceRanges, preferenceWords } from "./timing"

// Hannah, Dec 16 2026: keep the dates, fix the words. The month words beside a timing preference are read from the days the preference really names, with the seed dates as below.
const SEASON = 2027
const seed = (kind: SeasonKind) => defaultWindows(SEASON).find((w) => w.kind === kind)!
const ranges = (kind: SeasonKind) => preferenceRanges(kind, seed(kind).opensOn, seed(kind).closesOn, DEFAULT_TIMING)
const words = (kind: SeasonKind) => [preferenceWords(kind, "earlier", DEFAULT_TIMING), preferenceWords(kind, "recommended", DEFAULT_TIMING), preferenceWords(kind, "later", DEFAULT_TIMING)]

describe("the days each preference names, from the seed dates", () => {
  it("splits the turn-on around its recommended span: Apr 15 to Apr 30, May 1 to May 15, May 16 to May 31", () => {
    const { opensOn, closesOn } = seed("turn-on")
    expect(ranges("turn-on")).toEqual({
      earlier: { from: opensOn, to: "2027-04-30" },
      recommended: { from: `${SEASON}-${DEFAULT_SEASON_PASS.recommendedFrom}`, to: `${SEASON}-${DEFAULT_SEASON_PASS.recommendedTo}` },
      later: { from: "2027-05-16", to: closesOn },
    })
  })
  it("splits the blowout around its recommended span, mid October: Oct 1 to Oct 7, Oct 8 to Oct 20, Oct 21 to Nov 15", () => {
    const { opensOn, closesOn } = seed("blowout")
    expect(ranges("blowout")).toEqual({ earlier: { from: opensOn, to: "2027-10-07" }, recommended: { from: "2027-10-08", to: "2027-10-20" }, later: { from: "2027-10-21", to: closesOn } })
  })
  it("splits the mid-season inspection in thirds: Jul 1 to Jul 10, Jul 11 to Jul 20, Jul 21 to Jul 31", () => {
    const { opensOn, closesOn } = seed("inspection")
    expect(ranges("inspection")).toEqual({ earlier: { from: opensOn, to: "2027-07-10" }, recommended: { from: "2027-07-11", to: "2027-07-20" }, later: { from: "2027-07-21", to: closesOn } })
  })
  it("leaves no day of a window out and none in two parts", () => {
    for (const kind of SEASON_KINDS) {
      const r = ranges(kind)
      const next = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
      expect(r.earlier.from).toBe(seed(kind).opensOn)
      expect(r.recommended.from).toBe(next(r.earlier.to))
      expect(r.later.from).toBe(next(r.recommended.to))
      expect(r.later.to).toBe(seed(kind).closesOn)
    }
  })
  it("is the one rule: the booking form's dates are the days each Preference names", () => {
    for (const kind of SEASON_KINDS) {
      const w = seed(kind)
      expect(preferenceDates({ kind, opens: w.opensOn, closes: w.closesOn })).toEqual(ranges(kind))
    }
  })
})

describe("the month words follow the dates", () => {
  it("spring: Late April, Early May, Late May", () => {
    expect(words("turn-on")).toEqual(["Late April", "Early May", "Late May"])
  })
  it("fall: Early October, Mid October, Early November", () => {
    expect(words("blowout")).toEqual(["Early October", "Mid October", "Early November"])
  })
  it("July inspection: Early July, Mid July, Late July", () => {
    expect(words("inspection")).toEqual(["Early July", "Mid July", "Late July"])
  })
  it("is what every label and phrase reads", () => {
    expect(preferenceLabel("turn-on", "earlier", DEFAULT_TIMING)).toBe("Late April")
    expect(preferenceLabel("blowout", "later", DEFAULT_TIMING)).toBe("Early November")
    expect(preferencePhrase("turn-on", "recommended")).toBe("early May")
    expect(preferencePhrase("blowout", "recommended")).toBe("mid October")
  })
  it("moves with the saved dates: a recommended span of May 10 to May 20 reads Mid May, with Early May before it", () => {
    const timing = seasonTiming({ seasonPass: { recommendedFrom: "05-10", recommendedTo: "05-20" } })
    expect([preferenceWords("turn-on", "earlier", timing), preferenceWords("turn-on", "recommended", timing), preferenceWords("turn-on", "later", timing)]).toEqual(["Late April", "Mid May", "Late May"])
  })
  it("a blowout whose bookable dates are November 1 to 30 reads Early, Mid and Late November: the recommended span (Oct 8 to 20) is outside those dates, so they are split in thirds", () => {
    // Where "Mid November" on the live Unscheduled list came from (Dec 26 2026): Settings, Services, Fall blowout, Bookable from and to. The words are true to the saved dates.
    const timing = seasonTiming({ services: [{ kind: "blowout", bookableFrom: "11-01", bookableTo: "11-30" }] })
    expect([preferenceWords("blowout", "earlier", timing), preferenceWords("blowout", "recommended", timing), preferenceWords("blowout", "later", timing)]).toEqual(["Early November", "Mid November", "Late November"])
    expect(preferenceRanges("blowout", "2027-11-01", "2027-11-30", timing).recommended).toEqual({ from: "2027-11-11", to: "2027-11-20" })
  })
})
