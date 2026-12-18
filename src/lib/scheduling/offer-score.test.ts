import { describe, expect, it } from "vitest"
import { driveMinutes, emptyDayDrive, nearestTown, offerFor, personStart, START_POINT, startOf, type BookedVisit, type OfferInputs, type OfferPerson, type OfferSlot } from "./offer"

// The one score of docs/plans/2026-11-25-scheduler-design.md sections 2.2 to 2.4, on Ryan's April (engine doc 4.3).
const week = ["mon", "tue", "wed", "thu", "fri"] as const
const ryan: OfferPerson = { id: "ryan", workingDays: [...week], hoursStart: "12:00", hoursEnd: "18:00", capsByKind: { "turn-on": 5, repair: 3, blowout: 8 } }
const today = "2026-04-24"
const briggs = { town: "Erie" as const, point: { lat: 40.0503, lng: -105.0498 } }
const erie = (day: string, start: string, minutes: number, kind: string, lat: number, lng: number): BookedVisit => ({ personId: "ryan", day, start, minutes, kind, town: "Erie", point: { lat, lng } })
const april: BookedVisit[] = [
  erie("2026-04-28", "12:00", 60, "turn-on", 40.0495, -105.051),
  erie("2026-04-28", "13:30", 60, "turn-on", 40.051, -105.048),
  erie("2026-04-28", "15:00", 60, "turn-on", 40.05, -105.0495),
  { personId: "ryan", day: "2026-04-29", start: "12:00", minutes: 60, kind: "turn-on", town: "Longmont" },
  { personId: "ryan", day: "2026-04-29", start: "14:00", minutes: 120, kind: "repair", town: "Longmont" },
  erie("2026-04-30", "12:00", 120, "repair", 40.056, -105.06),
  { personId: "ryan", day: "2026-05-01", start: "13:00", minutes: 60, kind: "turn-on", town: "Lafayette" },
]
const base = (over: Partial<OfferInputs> = {}): OfferInputs => ({ today, service: { minutes: 60, kind: "turn-on" }, property: briggs, people: [ryan], booked: april, blocked: [], ...over })
const bestSlot = (o: { slots: OfferSlot[] }) => [...o.slots].sort((a, b) => a.score - b.score)[0]!
const all = (offers: { slots: { recommended: boolean }[] }[]) => offers.flatMap((o) => o.slots)

describe("the April table of design 2.3, recomputed from the real run (customer A, Briggs St, turn-on)", () => {
  // Real straight-line run (1.95 minutes a kilometre; the start point is the centre of Erie). Added drive and score of each day's best slot.
  const table = offerFor(base({ count: 5 })).map((o) => ({ day: o.day, start: bestSlot(o).start, added: bestSlot(o).added, score: bestSlot(o).score }))
  it("has the real numbers: Monday is 0.1 minutes from Erie's centre, not the 1 minute of the older rule", () => {
    expect(table).toEqual([
      { day: "2026-04-27", start: "12:00", added: 0.1, score: 0.1 },
      { day: "2026-04-28", start: "16:30", added: 0.1, score: 6.19 },
      { day: "2026-04-29", start: "17:00", added: 26.8, score: 38.9 },
      { day: "2026-04-30", start: "14:30", added: 2.1, score: 20.15 },
      { day: "2026-05-01", start: "14:30", added: 13.8, score: 37.85 },
    ])
  })
  it("recommends Monday 12:00, the lowest score; Tuesday is second", () => {
    const sorted = [...table].sort((a, b) => a.score - b.score)
    expect(sorted.slice(0, 2).map((r) => `${r.day} ${r.start}`)).toEqual(["2026-04-27 12:00", "2026-04-28 16:30"])
    const offers = offerFor(base())
    expect(all(offers).filter((x) => x.recommended)).toHaveLength(1)
    expect(offers.find((o) => o.best)!.slots.find((x) => x.recommended)).toMatchObject({ start: "12:00", score: 0.1 })
  })
})

describe("the Longmont illustration of design 2.3 (customer F), with the illustration's own drive minutes injected", () => {
  // The doc chose these minutes: Wed 5 pm adds 3, Erie to Longmont and Lafayette to Longmont 15 and 20, the round trip from Erie 30.
  const minutes: Record<string, number> = { "Longmont/Longmont": 3, "Erie/Longmont": 15, "Lafayette/Longmont": 20 }
  const illustration = (a: { town: string }, b: { town: string }): number => minutes[[a.town, b.town].sort().join("/")] ?? 0
  const offers = offerFor(base({ property: { town: "Longmont" }, drive: illustration, count: 5 }))
  const rows = offers.map((o) => ({ day: o.day, ...bestSlot(o) })).sort((a, b) => a.score - b.score)
  it("orders the days Wednesday, Tuesday, Monday, Thursday, Friday, as the table does", () => {
    expect(rows.map((r) => r.day)).toEqual(["2026-04-29", "2026-04-28", "2026-04-27", "2026-04-30", "2026-05-01"])
    expect(rows.map((r) => Math.round(r.score))).toEqual([15, 21, 30, 33, 44])
  })
  it("recommends Wednesday; the soonest is Monday and the least driving is Wednesday", () => {
    expect(rows[0]).toMatchObject({ day: "2026-04-29", added: 3, recommended: true })
    const soonest = offers[0]!
    expect(soonest.day).toBe("2026-04-27")
    expect(bestSlot(soonest).added).toBe(30)
    expect(Math.min(...rows.map((r) => r.added))).toBe(3)
  })
})

describe("on the real straight-line drive, the same Longmont customer", () => {
  it("is still recommended Wednesday; the empty Monday adds the real round trip from Erie (53.6 minutes) and ranks fourth", () => {
    const offers = offerFor(base({ property: { town: "Longmont" }, count: 5 }))
    const rows = offers.map((o) => ({ day: o.day, ...bestSlot(o) })).sort((a, b) => a.score - b.score)
    expect(rows.map((r) => r.day)).toEqual(["2026-04-29", "2026-04-28", "2026-04-30", "2026-04-27", "2026-05-01"])
    expect(rows.find((r) => r.day === "2026-04-27")!.added).toBe(53.6)
    expect(rows[0]).toMatchObject({ recommended: true })
  })
})

describe("EMPTY_DAY_DRIVE", () => {
  it("an empty day adds the round trip from the start point", () => {
    const mon = offerFor(base({ property: { town: "Longmont" }, booked: [], count: 1 }))[0]!.slots[0]!
    expect(mon.added).toBeCloseTo(2 * driveMinutes(START_POINT, { town: "Longmont" }), 0)
    expect(mon.added).toBeGreaterThan(40)
    expect(emptyDayDrive({ town: "Longmont" })).toBe(2 * driveMinutes(START_POINT, { town: "Longmont" }))
  })
  it("an injected drive changes the round trip, and the start point is one constant", () => {
    expect(emptyDayDrive({ town: "Longmont" }, () => 7)).toBe(14)
    expect(START_POINT.town).toBe("Erie")
  })
})

describe("each person's own start point (Settings, People, Start point)", () => {
  const longmontHome = { lat: 40.1672, lng: -105.1019 }
  const tech: OfferPerson = { id: "tech", workingDays: [...week], hoursStart: "12:00", hoursEnd: "18:00", capsByKind: {} }
  const longmontCustomer = { town: "Longmont" as const, point: { lat: 40.17, lng: -105.1 } }
  const emptyDay = (people: OfferPerson[]) => offerFor(base({ property: longmontCustomer, people, booked: [], count: 1 }))[0]!.slots

  it("no start point of their own reads the Erie fallback, unchanged", () => {
    const [slot] = emptyDay([{ ...ryan, start: null }])
    expect(slot!.added).toBeCloseTo(2 * driveMinutes(START_POINT, longmontCustomer), 0)
    expect(emptyDay([ryan])[0]!.added).toBe(slot!.added)
    expect(startOf({})).toBe(START_POINT)
  })

  it("two people starting from different places cost the same empty day differently, each from their own start", () => {
    const fromErie = { ...ryan, id: "a-erie" }
    const fromLongmont = { ...tech, id: "b-longmont", start: personStart({ startLat: longmontHome.lat, startLng: longmontHome.lng }) }
    const slots = emptyDay([fromErie, fromLongmont])
    // one person per start: the one whose day adds the least drive wins the start, and that is the Longmont start
    expect(slots.every((x) => x.personId === "b-longmont")).toBe(true)
    expect(slots[0]!.added).toBeLessThan(2)
    const erieOnly = emptyDay([fromErie])
    expect(erieOnly[0]!.added).toBeGreaterThan(40)
    expect(erieOnly[0]!.score).toBeGreaterThan(slots[0]!.score)
  })

  it("emptyDayDrive takes the start it is given; a stored pair becomes a place in the nearest town, an empty one none", () => {
    const start = personStart({ startLat: longmontHome.lat, startLng: longmontHome.lng })!
    expect(start.town).toBe("Longmont")
    expect(emptyDayDrive(longmontCustomer, driveMinutes, start)).toBe(2 * driveMinutes(start, longmontCustomer))
    expect(personStart({ startLat: null, startLng: -105 })).toBeNull()
    expect(personStart({})).toBeNull()
    expect(nearestTown({ lat: 40.0503, lng: -105.0498 })).toBe("Erie")
  })
})

describe("one Recommended, the offered days, and a repair's first day", () => {
  it("exactly one slot across the offered days is recommended, whatever the count", () => {
    for (const count of [1, 2, 3, 5]) {
      for (const property of [briggs, { town: "Longmont" as const }, { town: "Firestone" as const }]) {
        const offers = offerFor(base({ property, count }))
        expect(all(offers).filter((x) => x.recommended), `${property.town} x${count}`).toHaveLength(1)
        expect(offers.filter((o) => o.best)).toHaveLength(1)
      }
    }
  })
  it("the recommended slot is the lowest score of the offered days; a tie goes to the earlier day, earlier start, lower person id", () => {
    const aaron: OfferPerson = { ...ryan, id: "aaron" }
    // Two people with the same hours and nothing booked: every start ties, so the earliest start of the first day is recommended
    const got = offerFor(base({ booked: [], people: [ryan, aaron], count: 3 }))
    const rec = got.flatMap((o) => o.slots.filter((x) => x.recommended).map((x) => ({ day: o.day, ...x })))
    expect(rec).toHaveLength(1)
    expect(rec[0]).toMatchObject({ day: "2026-04-27", start: "12:00" })
    expect(rec[0]!.score).toBe(Math.min(...got.flatMap((o) => o.slots.map((x) => x.score))))
  })
  it("a repair's first offered day is always the earliest open day, even when a later day scores lower", () => {
    // for a Longmont repair Wednesday scores lower than the empty Monday, yet Monday is offered first
    const offers = offerFor(base({ property: { town: "Longmont" }, service: { minutes: 60, kind: "repair" }, count: 3 }))
    expect(offers[0]!.day).toBe("2026-04-27")
    expect(offers[0]!.label).toBe("Soonest we can come.")
  })
  it("slots inside a day are in score order", () => {
    for (const o of offerFor(base({ count: 5 }))) expect(o.slots.map((x) => x.score)).toEqual([...o.slots.map((x) => x.score)].sort((a, b) => a - b))
  })
  it("a repair weighs soonness at 20 a day: Tuesday's score is 20 more than Monday's, plus the drive", () => {
    const offers = offerFor(base({ service: { minutes: 60, kind: "repair" }, count: 2 }))
    expect(bestSlot(offers[1]!).score).toBeGreaterThan(20)
  })
})
