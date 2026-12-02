import { describe, expect, it } from "vitest"
import { accessFacts, accessLine, addDays, dayFinished, directionsUrl, isPastWindow, myDay, myWeek, nextStop, numberRoute, smsHref, type FieldStop } from "./field-model"
import { FINISHED, LATE_NOW, NOTHING_TODAY, NOW, PAST_WINDOW, STOPS, TODAY, byId } from "./field-fixture"
import { minutesAt } from "./field-model"

const stop = (id: string, over: Partial<FieldStop> = {}): FieldStop => ({
  id, street: `${id} Main St`, town: "Erie", customer: "Amy Dawson", firstName: "Amy", service: "Fall blowout", window: "Any time", opens: null, ends: null,
  day: TODAY, done: false, money: "not-yet", moneyWord: "", price: 95, isPass: false, ...over,
})

describe("route numbering", () => {
  it("numbers by the Schedule's stop order first", () => {
    const rows = numberRoute([stop("b", { stopOrder: 2 }), stop("a", { stopOrder: 1 }), stop("c", { stopOrder: 3 })])
    expect(rows.map((r) => [r.id, r.route])).toEqual([["a", 1], ["b", 2], ["c", 3]])
  })

  it("falls back to the window's start, Any time last, then the id", () => {
    const rows = numberRoute([stop("z"), stop("late", { opens: 900, ends: 1020 }), stop("early", { opens: 480, ends: 600 }), stop("y")])
    expect(rows.map((r) => r.id)).toEqual(["early", "late", "y", "z"])
  })
})

describe("the next stop", () => {
  it("is the first stop in route order that is not done", () => {
    const rows = numberRoute([stop("a", { stopOrder: 1, done: true }), stop("b", { stopOrder: 2 }), stop("c", { stopOrder: 3 })])
    expect(nextStop(rows)?.id).toBe("b")
  })

  it("is still the stop that is past its window", () => {
    const day = myDay(PAST_WINDOW, TODAY)
    expect(day.next?.street).toBe("206 Coal Creek Dr")
    expect(isPastWindow(day.next!, minutesAt(LATE_NOW))).toBe(true)
  })

  it("leaves the rest in route order without the next one", () => {
    const day = myDay(STOPS, TODAY)
    expect(day.next?.id).toBe("f2")
    expect(day.next?.route).toBe(2)
    expect(day.rest.map((r) => r.route)).toEqual([1, 3, 4, 5])
  })
})

describe("past its window", () => {
  it("is past once the window has ended and the stop is not done", () => {
    expect(isPastWindow({ done: false, ends: 720 }, 721)).toBe(true)
    expect(isPastWindow({ done: false, ends: 720 }, 720)).toBe(false)
  })

  it("is never past for a done stop or one at Any time", () => {
    expect(isPastWindow({ done: true, ends: 600 }, 900)).toBe(false)
    expect(isPastWindow({ done: false, ends: null }, 1400)).toBe(false)
  })

  it("reads the fixture's clock in Mountain time", () => {
    expect(minutesAt(NOW)).toBe(11 * 60 + 20)
    expect(isPastWindow(byId("f2"), minutesAt(NOW))).toBe(false)
  })
})

describe("the day", () => {
  it("is finished when every stop is done, and only when there was one", () => {
    expect(dayFinished([{ done: true }, { done: true }])).toBe(true)
    expect(dayFinished([{ done: true }, { done: false }])).toBe(false)
    expect(dayFinished([])).toBe(false)
    const done = myDay(FINISHED, TODAY)
    expect(done.finished).toBe(true)
    expect(done.next).toBeUndefined()
  })

  it("is empty with nothing booked", () => {
    const day = myDay(NOTHING_TODAY, TODAY)
    expect(day.empty).toBe(true)
    expect(day.finished).toBe(false)
    expect(day.dayWords).toBe("Thursday, November 12")
  })
})

describe("reading the admin's data", () => {
  it("names the street, the customer, the service and the window", () => {
    const s = byId("f2")
    expect(s).toMatchObject({ street: "206 Coal Creek Dr", customer: "Christopher Bishop", firstName: "Christopher", service: "Fall blowout", window: "10 am to 12 pm", isPass: true })
    expect(s.card?.last4).toBe("4242")
    expect(s.included).toMatch(/^Blow out every zone/)
  })

  it("gives a done visit its money word and a repair its booked window", () => {
    expect(byId("f1")).toMatchObject({ done: true, money: "paid", moneyWord: "Paid, Venmo" })
    expect(byId("f3")).toMatchObject({ opens: 11 * 60 + 30, price: 145 })
    expect(byId("f3").window).not.toBe("Any time")
    expect(byId("f3", FINISHED).moneyWord).toBe("$145 unpaid")
  })
})

describe("the week", () => {
  it("lists the next seven days, tomorrow first, empty days kept", () => {
    const week = myWeek(STOPS, TODAY)
    expect(week).toHaveLength(7)
    expect(week[0]).toMatchObject({ day: "2026-11-13", dayWords: "Friday, November 13" })
    expect(week[0]!.rows.map((r) => r.street)).toEqual(["418 Aspen Ct", "471 Meadowlark Ln"])
    expect(week[1]!.rows).toEqual([])
    expect(week[3]!.rows.map((r) => r.route)).toEqual([1, 2])
  })

  it("adds days across a month's end", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01")
  })
})

describe("the gate and the links", () => {
  it("lists only what the yard has, in the Property block's labels", () => {
    expect(accessFacts(byId("f2").yard).map((f) => f.label)).toEqual(["Gate code", "Access note", "Controller", "Backflow", "Zones"])
    expect(accessFacts(byId("f3").yard).map((f) => f.label)).toEqual(["Must be home", "Zones"])
    expect(accessFacts(undefined)).toEqual([])
  })

  it("puts the gate code and the access note on one line", () => {
    expect(accessLine(byId("f2").yard)).toBe("Gate code 4512. Side gate sticks. Lift the latch and push.")
    expect(accessLine(byId("f4").yard)).toBe("")
  })

  it("links to maps and the phone", () => {
    expect(directionsUrl(byId("f2"))).toBe("https://www.google.com/maps/dir/?api=1&destination=206%20Coal%20Creek%20Dr%2C%20Erie%2C%20CO")
    expect(smsHref("(303) 555-0102")).toBe("sms:+13035550102")
  })
})

describe("a stop's checklist", () => {
  it("is the service's template: a blowout's differs from a repair's", () => {
    expect(byId("f2").checklist?.[0]).toBe("Hook up the compressor")
    expect(byId("f3").checklist?.[0]).toBe("Run every zone")
    expect(byId("f2").checklist).not.toEqual(byId("f3").checklist)
  })
})
