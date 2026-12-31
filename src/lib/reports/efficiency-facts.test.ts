import { describe, expect, it } from "vitest"
import { estimateDriveTimes } from "@/lib/scheduling/drive-times"
import { START_POINT } from "@/lib/scheduling/offer"
import { driveOrder, efficiencyFacts, type EfficiencyPersonRow, type EfficiencyVisitRow } from "./efficiency-facts"

const ryan: EfficiencyPersonRow = { id: "r", workingDays: ["mon", "tue", "wed", "thu", "fri"], hoursStart: null, hoursEnd: null, start: null }
const visit = (id: string, day: string, over: Partial<EfficiencyVisitRow> = {}): EfficiencyVisitRow => ({ id, personId: "r", day, startTime: null, stopOrder: null, durationMinutes: 30, kind: "blowout", town: "Longmont", lat: null, lng: null, ...over })
const read = (over: Partial<Parameters<typeof efficiencyFacts>[0]> = {}) => efficiencyFacts({ visits: [], people: [ryan], timeOff: [], closed: { dates: [], yearly: [] }, events: [], today: "2027-10-20", ...over })

describe("efficiencyFacts", () => {
  it("is one row a person a day before today, with each visit's length or its kind's and its city", () => {
    const facts = read({ people: [ryan, { ...ryan, id: "s" }], visits: [visit("b", "2027-10-05", { durationMinutes: null, kind: "repair", town: "Erie" }), visit("a", "2027-10-05"), visit("c", "2027-10-05", { personId: "s" }), visit("d", "2027-10-20"), visit("e", "2027-10-21")] })
    expect(facts.days.map((d) => [d.day, d.personId, d.visits.length])).toEqual([["2027-10-05", "r", 2], ["2027-10-05", "s", 1]])
    expect(facts.days[0]!.visits).toEqual(expect.arrayContaining([{ minutes: 30, town: "Longmont" }, { minutes: 120, town: "Erie" }]))
    expect(facts.firstDay).toBe("2027-10-05")
    expect(read().firstDay).toBeNull()
  })

  it("drives from the start point through the visits and back by the straight-line estimate, city centres when a home has no point", async () => {
    const own = { town: "Erie" as const, point: { lat: 40.05, lng: -105.05 } }
    const at = { lat: 40.17, lng: -105.1 }
    const facts = read({ people: [{ ...ryan, start: own }], visits: [visit("a", "2027-10-05", { startTime: "09:00", lat: at.lat, lng: at.lng }), visit("b", "2027-10-05", { startTime: "10:00", town: "Louisville" })] })
    const places = [own, { town: "Longmont" as const, point: at }, { town: "Louisville" as const, point: null }, own]
    const { minutes } = await estimateDriveTimes.matrix({ from: places, to: places }, { timeoutMs: 1 })
    expect(facts.days[0]!.driveMinutes).toBeCloseTo(minutes[0]![1]! + minutes[1]![2]! + minutes[2]![3]!)
    // no start point of their own: the one the offer rule falls back to
    const { minutes: fallback } = await estimateDriveTimes.matrix({ from: [START_POINT], to: [places[2]!] }, { timeoutMs: 1 })
    expect(read({ visits: [visit("b", "2027-10-05", { town: "Louisville" })] }).days[0]!.driveMinutes).toBeCloseTo(2 * fallback[0]![0]!)
  })

  it("orders by start time, by stop order when a visit has no time, else the timed ones first", () => {
    const v = (id: string, startTime: string | null, stopOrder: number | null) => ({ id, startTime, stopOrder })
    expect(driveOrder([v("a", "10:00", 1), v("b", "09:00", 2)]).map((x) => x.id)).toEqual(["b", "a"])
    expect(driveOrder([v("a", "09:00", 2), v("b", null, 1)]).map((x) => x.id)).toEqual(["b", "a"])
    expect(driveOrder([v("a", null, null), v("b", "09:00", 2)]).map((x) => x.id)).toEqual(["b", "a"])
  })

  it("takes working time from the hours less time off, and none on a weekend not worked or a closed day", () => {
    const visits = ["2027-10-04", "2027-10-05", "2027-10-06", "2027-10-07", "2027-10-09"].map((d) => visit(d, d))
    const facts = read({
      people: [{ ...ryan, hoursStart: "08:00", hoursEnd: "16:00" }],
      visits,
      timeOff: [{ personId: "r", fromDay: "2027-10-05", toDay: "2027-10-05", startTime: "12:00", endTime: "14:00" }, { personId: "r", fromDay: "2027-10-06", toDay: "2027-10-06", startTime: null, endTime: null }],
      closed: { dates: ["2027-10-07"], yearly: [] },
    })
    expect(facts.days.map((d) => d.workMinutes)).toEqual([480, 360, 0, 0, 0])
  })

  it("keeps one booking a visit, the newest record, and none from today on", () => {
    const e = (visitId: string, id: string, at: string, tookRecommended: boolean, day = "2027-10-05") => ({ visitId, id, at: new Date(at), tookRecommended, day })
    const facts = read({ events: [e("a", "1", "2027-09-01T10:00:00Z", true), e("a", "2", "2027-09-02T10:00:00Z", false), e("b", "3", "2027-09-01T10:00:00Z", true, "2027-10-04"), e("c", "4", "2027-09-01T10:00:00Z", true, "2027-10-20")] })
    expect(facts.bookings).toEqual([{ day: "2027-10-04", tookRecommended: true }, { day: "2027-10-05", tookRecommended: false }])
  })
})
