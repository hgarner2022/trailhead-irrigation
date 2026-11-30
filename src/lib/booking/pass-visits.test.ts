import { describe, expect, it } from "vitest"
import { defaultWindows } from "@/lib/settings/defaults"
import { passSeasonOn, visitsOnSale } from "@/lib/season-pass"
import { EXACT_WITHIN_DAYS, PASS_WINDOWS, SEASON_ROLLS, WINDOWS, exactVisits, nextRun, passPlanFor, preferenceDates, preferenceOfDay, preferenceVisits, rangeWords, seasonOf, shortDate } from "./pass-visits"

// What a pass bought on a day holds, month by month and on the edge days: the checkout's rule (`passKindsOn`, journeys audit finding 5, owner's decision Nov 30 2026). The turn-on and the blowout
// still ahead this season; once the turn-on window has closed (June on) the blowout alone, with no next-spring turn-on; from November 1 both of next season's. Each visit's mode: a day now (its
// window opens within 30 days or is open), else a preference. The windows are the scheduler's settings (turn-on April 15 to May 31, inspection July 1 to 31, blowout October 1 to November 15).
type Kind = "turn-on" | "blowout" | "inspection"
type Row = [string, string, Kind[], Kind[], number, boolean]
const MONTH_TABLE: Row[] = [
  // [today, label, exact, preference, season, startsNextSeason]
  ["2027-01-15", "January", [], ["turn-on", "blowout"], 2027, false],
  ["2027-02-15", "February", [], ["turn-on", "blowout"], 2027, false],
  ["2027-03-15", "March", [], ["turn-on", "blowout"], 2027, false],
  ["2027-04-14", "April", ["turn-on"], ["blowout"], 2027, false],
  ["2027-05-14", "May", ["turn-on"], ["blowout"], 2027, false],
  ["2027-06-14", "June, the turn-on has passed", [], ["blowout"], 2027, false],
  ["2027-07-14", "July", [], ["blowout"], 2027, false],
  ["2027-08-14", "August", [], ["blowout"], 2027, false],
  ["2027-09-14", "September", ["blowout"], [], 2027, false],
  ["2027-10-14", "October", ["blowout"], [], 2027, false],
  ["2027-10-31", "October 31", ["blowout"], [], 2027, false],
  ["2027-11-01", "November 1, next season on sale", [], ["turn-on", "blowout"], 2028, true],
  ["2027-11-20", "November", [], ["turn-on", "blowout"], 2028, true],
  ["2027-12-14", "December", [], ["turn-on", "blowout"], 2028, true],
]

describe("passPlanFor, month by month", () => {
  it.each(MONTH_TABLE)("%s (%s)", (today, _label, exact, preference, season, next) => {
    const plan = passPlanFor(today)
    expect(exactVisits(plan).map((v) => v.kind)).toEqual(exact)
    expect(preferenceVisits(plan).map((v) => v.kind)).toEqual(preference)
    expect(plan.season).toBe(season)
    expect(plan.startsNextSeason).toBe(next)
  })
  it("never adds next spring's turn-on mid-season: a July pass is this season's blowout alone", () => {
    const july = passPlanFor("2027-07-14")
    expect(july.visits.map((v) => `${v.kind}:${v.season}:${v.opens}`)).toEqual(["blowout:2027:2027-10-01"])
    expect(july.visits.map((v) => v.nextSeason)).toEqual([false])
  })
})

describe("the same visits as the checkout, for every date", () => {
  const days = MONTH_TABLE.map((r) => r[0]).concat(["2027-05-31", "2027-06-01", "2027-07-31", "2027-08-01", "2027-11-15", "2027-11-16", "2028-01-01"])
  it.each(days.flatMap((d) => [[d, false], [d, true]] as [string, boolean][]))("%s, inspection %s", (today, inspection) => {
    expect(passPlanFor(today, inspection).visits.map((v) => v.kind)).toEqual(visitsOnSale(inspection, today).map((v) => v.key))
    expect(passPlanFor(today, inspection).season).toBe(passSeasonOn(today))
  })
})

describe("the July add-on", () => {
  it("is a day now in June and July while its window is ahead, and never a preference to choose", () => {
    const june = passPlanFor("2027-06-14", true)
    expect(june.visits.map((v) => `${v.kind}:${v.mode}`)).toEqual(["inspection:exact", "blowout:preference"])
    expect(preferenceVisits(june).map((v) => v.kind)).toEqual(["blowout"])
  })
  it("waits for Ryan when it is months away, and is gone once July has passed", () => {
    expect(passPlanFor("2027-01-15", true).visits.map((v) => `${v.kind}:${v.mode}`)).toEqual(["turn-on:preference", "inspection:preference", "blowout:preference"])
    expect(preferenceVisits(passPlanFor("2027-01-15", true)).map((v) => v.kind)).toEqual(["turn-on", "blowout"])
    expect(passPlanFor("2027-08-01", true).visits.map((v) => v.kind)).toEqual(["blowout"])
  })
})

describe("passPlanFor, the edge days", () => {
  const kinds = (today: string) => passPlanFor(today).visits.map((v) => `${v.kind}:${v.mode}`)
  it("turns the turn-on from a preference to a day 30 days before it opens, so from March 16 on it is a day", () => {
    expect(EXACT_WITHIN_DAYS).toBe(30)
    expect(kinds("2027-03-15")).toEqual(["turn-on:preference", "blowout:preference"])
    expect(kinds("2027-03-16")).toEqual(["turn-on:exact", "blowout:preference"])
    expect(kinds("2027-04-30")[0]).toBe("turn-on:exact")
  })
  it("keeps the turn-on through the last day of its window and drops it the day after", () => {
    expect(kinds("2027-05-31")).toEqual(["turn-on:exact", "blowout:preference"])
    expect(kinds("2027-06-01")).toEqual(["blowout:preference"])
  })
  it("turns the blowout to a day 30 days before October 1", () => {
    expect(kinds("2027-08-31")).toEqual(["blowout:preference"])
    expect(kinds("2027-09-01")).toEqual(["blowout:exact"])
    expect(kinds("2027-10-31")).toEqual(["blowout:exact"])
  })
  it("sells next season from November 1, as the checkout does", () => {
    expect(SEASON_ROLLS).toBe("11-01")
    const next = passPlanFor("2027-11-01")
    expect(next.visits.map((v) => `${v.kind}:${v.season}:${v.mode}`)).toEqual(["turn-on:2028:preference", "blowout:2028:preference"])
    expect(next.startsNextSeason).toBe(true)
  })
  it("is next season through December 31 and this season again from January 1", () => {
    expect(passPlanFor("2027-12-31").season).toBe(2028)
    expect(passPlanFor("2027-12-31").startsNextSeason).toBe(true)
    expect(passPlanFor("2028-01-01").season).toBe(2028)
    expect(passPlanFor("2028-01-01").startsNextSeason).toBe(false)
    expect(kinds("2028-01-01")).toEqual(["turn-on:preference", "blowout:preference"])
  })
  it("reads a leap year's windows the same way", () => {
    expect(passPlanFor("2028-03-16").visits[0]).toMatchObject({ kind: "turn-on", mode: "exact", opens: "2028-04-15" })
    expect(passPlanFor("2028-03-15").visits[0]!.mode).toBe("preference")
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
