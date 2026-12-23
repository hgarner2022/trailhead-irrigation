import { describe, expect, it } from "vitest"
import { heroSeason, seasonNote } from "@/components/sections/Hero"
import { getSeasonalPromo } from "@/lib/nav"
import { DEFAULT_TIMING, seasonTiming } from "@/lib/settings/season-windows"
import { blowoutPhase, seasonProp } from "./season-phase"

// What the site said month by month when the months were typed in the code (January first). The seed dates must keep saying it.
const at = (m: number) => new Date(2027, m, 15)
const all = <T,>(f: (d: Date) => T) => Array.from({ length: 12 }, (_, m) => f(at(m)))
const PASS = "Book your Season Pass now", INSTALLS = "Now scheduling: new installs", TURN_ON = "Now booking: spring turn-ons", BLOWOUT = "Now booking: fall blowouts", LATE = "Still time for your blowout. Book this week."
const SPRING_H1 = "Spring sprinkler turn-ons and tune-ups in Erie, CO, serving the Northern Colorado Front Range. Booking now for April and May."
const FALL_H1 = "Fall sprinkler blowouts in Erie, CO, serving the Northern Colorado Front Range. Booking now for October."
const LATE_H1 = "Fall sprinkler blowouts in Erie, CO, serving the Northern Colorado Front Range. Booking through November."
const REST_H1 = "Sprinkler repair and irrigation system installation in Erie, CO, serving the Northern Colorado Front Range."

describe("the seasonal switches at the seed's dates", () => {
  it("say what the site always said, in every month", () => {
    expect(all((d) => getSeasonalPromo(d).label)).toEqual([PASS, PASS, PASS, TURN_ON, TURN_ON, INSTALLS, INSTALLS, INSTALLS, BLOWOUT, BLOWOUT, LATE, PASS])
    expect(all((d) => heroSeason(d).h1)).toEqual([REST_H1, REST_H1, SPRING_H1, SPRING_H1, SPRING_H1, REST_H1, REST_H1, REST_H1, FALL_H1, FALL_H1, LATE_H1, REST_H1])
    expect(all((d) => blowoutPhase(d))).toEqual(["off", "off", "off", "off", "off", "off", "off", "early", "early", "peak", "late", "off"])
    expect([2, 8, 10, 0].map((m) => seasonNote(at(m)))).toEqual(["Spring turn-ons and tune-ups are booking now for April and May.", "Fall blowouts are booking now for October.", "Fall blowouts are booking through November.", "Repairs and new system quotes are booking now."])
  })
  it("add nothing to the page's own data", () => {
    expect(seasonProp(seasonTiming())).toEqual({})
    expect(seasonProp({ ...DEFAULT_TIMING, exactWithinDays: 3 })).toHaveProperty("season")
  })
})

describe("the seasonal switches at other saved dates", () => {
  const moved = seasonTiming({ services: [{ kind: "turn-on", bookableFrom: "02-20", bookableTo: "03-31" }, { kind: "blowout", bookableFrom: "08-10", bookableTo: "09-20" }], seasonPass: { blowoutRecommendedFrom: "08-20", blowoutRecommendedTo: "08-28" } })
  it("move with them", () => {
    expect(all((d) => getSeasonalPromo(d, "/book", moved).label)).toEqual([PASS, TURN_ON, TURN_ON, INSTALLS, INSTALLS, INSTALLS, BLOWOUT, BLOWOUT, LATE, PASS, PASS, PASS])
    expect(all((d) => blowoutPhase(d, moved))).toEqual(["off", "off", "off", "off", "off", "early", "early", "peak", "late", "off", "off", "off"])
    expect(heroSeason(at(0), moved).h1).toContain("Booking now for February and March.")
    expect(heroSeason(at(7), moved).h1).toContain("Booking now for August.")
    expect(heroSeason(at(8), moved).h1).toContain("Booking through September.")
    expect(heroSeason(at(9), moved).h1).toBe(REST_H1)
  })
  it("hold round the year's end and with no winter between the seasons", () => {
    const wrap = seasonTiming({ services: [{ kind: "turn-on", bookableFrom: "01-05", bookableTo: "02-28" }, { kind: "blowout", bookableFrom: "11-20", bookableTo: "12-20" }], seasonPass: { blowoutRecommendedFrom: "12-01", blowoutRecommendedTo: "12-10" } })
    expect(all((d) => getSeasonalPromo(d, "/book", wrap).label)).toEqual([TURN_ON, TURN_ON, ...Array(7).fill(INSTALLS), BLOWOUT, BLOWOUT, BLOWOUT])
    expect(blowoutPhase(at(8), wrap)).toBe("early")
  })
})
