import { describe, expect, it } from "vitest"
import { defaultWindows } from "@/lib/settings/defaults"
import { EXACT_WITHIN_DAYS, PASS_WINDOWS, SEASON_ROLLS, WINDOWS, askedPreferences, exactVisits, nextRun, passPlanFor, preferenceDates, preferenceOfDay, preferenceVisits, rangeWords, seasonOf, shortDate } from "./pass-visits"

// What a pass bought on a day holds, month by month and on the edge days (docs/plans/2026-12-01-pass-timing-rule.md): the pass runs on the calendar year, so it holds this year's turn-on and blowout whose
// window has not closed; next spring's turn-on is not held, only its timing is asked (`renewal`) and carried into the January renewal. Each held visit takes a day when its window is open now or
// opens within 14 days, else a preference. The windows are the scheduler's settings (turn-on April 15 to May 31, inspection July 1 to 31, blowout October 1 to November 15).
type Row = [string, string, string[], string[], string[], number, boolean]
const MONTH_TABLE: Row[] = [
  // [today, label, exact, preference, renewal, season, startsNextSeason]; each visit is kind:year
  ["2027-01-15", "January", [], ["turn-on:2027", "blowout:2027"], [], 2027, false],
  ["2027-03-15", "March", [], ["turn-on:2027", "blowout:2027"], [], 2027, false],
  ["2027-04-14", "April", ["turn-on:2027"], ["blowout:2027"], [], 2027, false],
  ["2027-05-14", "May", ["turn-on:2027"], ["blowout:2027"], [], 2027, false],
  ["2027-06-14", "June, the turn-on has passed", [], ["blowout:2027"], ["turn-on:2028"], 2027, false],
  ["2027-07-14", "July", [], ["blowout:2027"], ["turn-on:2028"], 2027, false],
  ["2027-09-14", "September", [], ["blowout:2027"], ["turn-on:2028"], 2027, false],
  ["2027-10-14", "October", ["blowout:2027"], [], ["turn-on:2028"], 2027, false],
  ["2027-11-15", "November 15, the last day of the blowout", ["blowout:2027"], [], ["turn-on:2028"], 2027, false],
  ["2027-11-16", "November 16, the blowout has closed", [], ["turn-on:2028", "blowout:2028"], [], 2028, true],
  ["2027-12-14", "December", [], ["turn-on:2028", "blowout:2028"], [], 2028, true],
]

describe("passPlanFor, month by month", () => {
  const ids = (vs: { kind: string; season: number }[]) => vs.map((v) => `${v.kind}:${v.season}`)
  it.each(MONTH_TABLE)("%s (%s)", (today, _label, exact, preference, renewal, season, next) => {
    const plan = passPlanFor(today)
    expect(ids(exactVisits(plan))).toEqual(exact)
    expect(ids(preferenceVisits(plan))).toEqual(preference)
    expect(ids(plan.renewal)).toEqual(renewal)
    expect(plan.season).toBe(season)
    expect(plan.startsNextSeason).toBe(next)
  })
  it("gives a July buyer this year's blowout only, and asks next spring's turn-on for the renewal", () => {
    const july = passPlanFor("2027-07-14")
    expect(july.visits.map((v) => `${v.kind}:${v.season}:${v.opens}:${v.nextSeason}`)).toEqual(["blowout:2027:2027-10-01:false"])
    expect(july.renewal.map((v) => `${v.kind}:${v.season}:${v.opens}:${v.nextSeason}:${v.mode}`)).toEqual(["turn-on:2028:2028-04-15:true:preference"])
    expect(askedPreferences(july).map((v) => v.kind)).toEqual(["blowout", "turn-on"])
  })
  it("never holds a visit outside its calendar year, and asks a renewal turn-on only once this year's has closed", () => {
    for (const [today] of MONTH_TABLE) {
      const plan = passPlanFor(today)
      expect(plan.visits.every((v) => v.season === plan.season)).toBe(true)
      expect(plan.visits.length).toBeGreaterThan(0)
      expect(plan.renewal.length).toBe(plan.visits.some((v) => v.kind === "turn-on") || plan.startsNextSeason ? 0 : 1)
    }
  })
})

describe("the July add-on, the same rule", () => {
  const modes = (today: string) => passPlanFor(today, true).visits.map((v) => `${v.kind}:${v.season}:${v.mode}`)
  it("is a day while July is open or opens within 14 days, else a preference", () => {
    expect(modes("2027-06-16")).toContain("inspection:2027:preference")
    expect(modes("2027-06-17")).toContain("inspection:2027:exact")
    expect(modes("2027-07-14")).toEqual(["inspection:2027:exact", "blowout:2027:preference"])
    expect(modes("2027-07-31")).toContain("inspection:2027:exact")
  })
  it("is a preference in January, and not part of this year's pass once July has passed", () => {
    expect(modes("2027-01-15")).toEqual(["turn-on:2027:preference", "inspection:2027:preference", "blowout:2027:preference"])
    expect(modes("2027-08-01")).toEqual(["blowout:2027:preference"])
  })
  it("is a visit that can take a preference", () => {
    expect(preferenceVisits(passPlanFor("2027-01-15", true)).map((v) => v.kind)).toEqual(["turn-on", "inspection", "blowout"])
  })
})

describe("passPlanFor, the edge days", () => {
  const kinds = (today: string) => passPlanFor(today).visits.map((v) => `${v.kind}:${v.mode}`)
  it("turns a visit from a preference to a day 14 days before its window opens", () => {
    expect(EXACT_WITHIN_DAYS).toBe(14)
    expect(kinds("2027-03-31")).toEqual(["turn-on:preference", "blowout:preference"])
    expect(kinds("2027-04-01")).toEqual(["turn-on:exact", "blowout:preference"])
    expect(kinds("2027-09-16")[0]).toBe("blowout:preference")
    expect(kinds("2027-09-17")[0]).toBe("blowout:exact")
  })
  it("keeps the turn-on through the last day of its window and drops it the day after", () => {
    expect(kinds("2027-05-31")).toEqual(["turn-on:exact", "blowout:preference"])
    expect(kinds("2027-06-01")).toEqual(["blowout:preference"])
    expect(passPlanFor("2027-06-01").renewal.map((v) => v.kind)).toEqual(["turn-on"])
  })
  it("rolls to next season when the blowout window has closed, and is this season again from January 1", () => {
    expect(SEASON_ROLLS).toBe("11-01")
    expect(passPlanFor("2027-12-31").season).toBe(2028)
    expect(passPlanFor("2027-12-31").startsNextSeason).toBe(true)
    expect(passPlanFor("2028-01-01").season).toBe(2028)
    expect(passPlanFor("2028-01-01").startsNextSeason).toBe(false)
    expect(kinds("2028-01-01")).toEqual(["turn-on:preference", "blowout:preference"])
  })
  it("reads a leap year's windows the same way", () => {
    expect(passPlanFor("2028-04-01").visits[0]).toMatchObject({ kind: "turn-on", mode: "exact", opens: "2028-04-15" })
    expect(passPlanFor("2028-03-31").visits[0]!.mode).toBe("preference")
  })
})

describe("the windows", () => {
  it("are the scheduler's settings, read in one place (not the booking fixture's old April 25)", () => {
    const settings = Object.fromEntries(defaultWindows(2027).map((w) => [w.kind, { opens: w.opensOn.slice(5), closes: w.closesOn.slice(5) }]))
    expect(WINDOWS).toEqual(settings)
    expect(PASS_WINDOWS["turn-on"]).toEqual({ opens: "04-15", closes: "05-31" })
    expect(PASS_WINDOWS.blowout).toEqual({ opens: "10-01", closes: "11-15" })
  })
  it("give a single visit its next run: this year's while it is not closed, else next year's", () => {
    expect(nextRun("turn-on", "2027-01-12")).toEqual({ opens: "2027-04-15", closes: "2027-05-31" })
    expect(nextRun("turn-on", "2027-05-20")).toEqual({ opens: "2027-04-15", closes: "2027-05-31" })
    expect(nextRun("turn-on", "2027-06-01")).toEqual({ opens: "2028-04-15", closes: "2028-05-31" })
    expect(nextRun("blowout", "2027-11-15").closes).toBe("2027-11-15")
    expect(nextRun("blowout", "2027-11-16").opens).toBe("2028-10-01")
  })
  it("read the season from the date, the checkout's way", () => {
    expect(seasonOf("2027-10-31")).toBe(2027)
    expect(seasonOf("2027-11-01")).toBe(2028)
  })
})

describe("the turn-on's preferences (Hannah, Nov 23 2026: our recommended is early to mid May)", () => {
  const turnOn = { kind: "turn-on" as const, ...PASS_WINDOWS["turn-on"] }
  const window = { kind: "turn-on" as const, opens: `2027-${PASS_WINDOWS["turn-on"].opens}`, closes: `2027-${PASS_WINDOWS["turn-on"].closes}` }
  it("name May 1 to May 15 as recommended, the days before it as early and the days after it as late", () => {
    const t = preferenceDates(window)
    expect(rangeWords(t.earlier)).toBe("Apr 15 to Apr 30")
    expect(rangeWords(t.recommended)).toBe("May 1 to May 15")
    expect(rangeWords(t.later)).toBe("May 16 to May 31")
  })
  it("read a day's preference from those ranges", () => {
    expect(preferenceOfDay(window, "2027-04-15")).toBe("earlier")
    expect(preferenceOfDay(window, "2027-04-30")).toBe("earlier")
    expect(preferenceOfDay(window, "2027-05-01")).toBe("recommended")
    expect(preferenceOfDay(window, "2027-05-15")).toBe("recommended")
    expect(preferenceOfDay(window, "2027-05-16")).toBe("later")
    expect(preferenceOfDay(window, "2027-05-31")).toBe("later")
  })
  it("split a window with no days before the span in thirds, as before", () => {
    expect(rangeWords(preferenceDates({ ...turnOn, opens: "2027-05-01", closes: "2027-05-31" }).recommended)).toBe("May 11 to May 20")
  })
})

describe("preference thirds", () => {
  it("cover a window with no recommended span", () => {
    const t = preferenceDates({ opens: "2027-05-01", closes: "2027-05-31" })
    expect(rangeWords(t.earlier)).toBe("May 1 to May 10")
    expect(rangeWords(t.recommended)).toBe("May 11 to May 20")
    expect(rangeWords(t.later)).toBe("May 21 to May 31")
  })
  it("cover the blowout window and cross the month", () => {
    const t = preferenceDates({ opens: "2027-10-01", closes: "2027-11-15" })
    expect(rangeWords(t.earlier)).toBe("Oct 1 to Oct 15")
    expect(rangeWords(t.recommended)).toBe("Oct 16 to Oct 30")
    expect(rangeWords(t.later)).toBe("Oct 31 to Nov 15")
  })
  it("writes a short date", () => {
    expect(shortDate("2027-05-01")).toBe("May 1")
    expect(shortDate("10-01")).toBe("Oct 1")
  })
})

describe("the preference a kind booked exactly starts with", () => {
  const blowout = { opens: "2027-10-01", closes: "2027-11-15" }
  it("is the part of the window of the day picked", () => {
    expect(preferenceOfDay(blowout, "2027-10-01")).toBe("earlier")
    expect(preferenceOfDay(blowout, "2027-10-15")).toBe("earlier")
    expect(preferenceOfDay(blowout, "2027-10-16")).toBe("recommended")
    expect(preferenceOfDay(blowout, "2027-10-30")).toBe("recommended")
    expect(preferenceOfDay(blowout, "2027-10-31")).toBe("later")
    expect(preferenceOfDay(blowout, "2027-11-15")).toBe("later")
    expect(preferenceOfDay({ opens: "2027-05-01", closes: "2027-05-31" }, "2027-05-04")).toBe("earlier")
  })
})
