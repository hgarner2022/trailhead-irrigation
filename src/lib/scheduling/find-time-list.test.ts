import { describe, expect, it } from "vitest"
import { findTimeRows, type FindTimeInput } from "./find-time"
import type { BookedVisit, OfferPerson } from "./offer"
import { placementProblems } from "./placement"

const ryan: OfferPerson = { id: "ryan", workingDays: ["mon", "tue", "wed", "thu", "fri"], hoursStart: "12:00", hoursEnd: "18:00", capsByKind: { "turn-on": 5, repair: 3 } }
const aaron: OfferPerson = { ...ryan, id: "aaron" }
const tue: BookedVisit = { personId: "ryan", day: "2026-04-28", start: "12:00", minutes: 60, kind: "turn-on", town: "Erie", label: "Briggs St" }
const base = (over: Partial<FindTimeInput> = {}): FindTimeInput => ({
  today: "2026-04-24",
  service: { minutes: 60, kind: "turn-on" },
  property: { town: "Erie", point: { lat: 40.0503, lng: -105.0498 } },
  people: [ryan, aaron],
  booked: [tue],
  blocked: [],
  names: { ryan: "Ryan Garner", aaron: "Aaron" },
  ...over,
})

describe("the default list is the best start of each person and day", () => {
  it("no two default rows share a person and a day, and exactly one is recommended", () => {
    const out = findTimeRows(base())
    const keys = out.rows.map((r) => `${r.day}|${r.personId}`)
    expect(out.rows).toHaveLength(6)
    expect(new Set(keys).size).toBe(keys.length)
    expect(out.rows.filter((r) => r.recommended)).toHaveLength(1)
    // each row is its person-day's lowest score
    const first = out.rows[0]!
    const day = findTimeRows(base({ onlyDay: first.day, onlyPersonId: first.personId }))
    expect(Math.min(...day.rows.map((r) => r.score))).toBe(first.score)
  })

  it("the three sorts still pick six different person-days", () => {
    for (const sort of ["recommended", "soonest", "driving"] as const) {
      const keys = findTimeRows(base({ sort })).rows.map((r) => `${r.day}|${r.personId}`)
      expect(new Set(keys).size, sort).toBe(6)
    }
  })

  it("onlyDay lists every open start of that day (one person when given), in time order, one recommended", () => {
    const out = findTimeRows(base({ booked: [], people: [ryan], onlyDay: "2026-04-27", onlyPersonId: "ryan" }))
    expect(out.rows).toHaveLength(11)
    expect(out.rows.every((r) => r.day === "2026-04-27" && r.personId === "ryan")).toBe(true)
    expect(out.rows.map((r) => r.start)).toEqual([...out.rows.map((r) => r.start)].sort())
    expect(out.rows.filter((r) => r.recommended)).toHaveLength(1)
  })
})

describe("starts that have passed today", () => {
  it("drops today's starts before the next half hour after now, and keeps other days whole", () => {
    // the office asks from Monday Apr 27 (the rule's `today` is the day before); it is 12:10 on Monday
    const monday = findTimeRows(base({ booked: [], people: [ryan], today: "2026-04-26", onlyDay: "2026-04-27", notBefore: { day: "2026-04-27", minutes: 12 * 60 + 10 } }))
    expect(monday.rows[0]!.start).toBe("12:30")
    const tuesday = findTimeRows(base({ booked: [], people: [ryan], today: "2026-04-26", onlyDay: "2026-04-28", notBefore: { day: "2026-04-27", minutes: 17 * 60 } }))
    expect(tuesday.rows[0]!.start).toBe("12:00")
  })

  it("schedule.check says so", () => {
    const person = { ...ryan, name: "Ryan Garner" }
    const now = { day: "2026-04-27", minutes: 13 * 60 + 5 }
    const at = (day: string, start: string) => placementProblems({ today: "2026-04-27", person, day, start, minutes: 60, kind: "turn-on", place: { town: "Erie" }, booked: [], now }).soft.map((c) => c.rule)
    expect(at("2026-04-27", "13:00")).toContain("time-passed")
    expect(at("2026-04-27", "13:30")).not.toContain("time-passed")
    expect(at("2026-04-28", "12:00")).not.toContain("time-passed")
  })
})

describe("forced rows are sane", () => {
  it("start between 7:00 am and 7:00 pm and never repeat an open row", () => {
    const out = findTimeRows(base({ includeForced: true, limit: 12 }))
    const open = new Set(out.rows.filter((r) => !r.forced).map((r) => r.id))
    const forced = out.rows.filter((r) => r.forced)
    expect(forced.length).toBeGreaterThan(0)
    for (const r of forced) {
      expect(r.start >= "07:00" && r.start <= "19:00").toBe(true)
      expect(open.has(r.id)).toBe(false)
    }
  })
})
