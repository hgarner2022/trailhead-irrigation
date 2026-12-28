import { describe, expect, it } from "vitest"
import { jevFigures, type LoggedRow } from "./report"

const rule = { day: "2027-05-04", start: "09:30", personId: "p1", added: 25 }
const jev = { day: "2027-05-05", start: "11:00", personId: "p1", added: 10 }
const booked = ({ day, start, personId }: typeof rule) => ({ day, start, personId })
const row = (over: Partial<LoggedRow> = {}): LoggedRow => ({ runId: "a", question: "day", mode: "shadow", answered: true, rule, jev: null, ms: 1000, createdAt: new Date("2027-04-01T12:00:00Z"), town: "Erie", serviceKey: "repair", chosen: null, ...over })

describe("jevFigures", () => {
  it("is all zeros with nothing logged", () => {
    expect(jevFigures([])).toEqual({ questions: 0, suggestions: 0, answered: 0, agreed: 0, differed: 0, tookJev: 0, tookRule: 0, tookOther: 0, minutesSaved: 0, medianMs: null, rows: [] })
  })
  it("counts questions by run, agreement, and whose time was booked among those that differed", () => {
    const out = jevFigures([
      row({ chosen: booked(rule) }),
      row({ answered: false }),
      row({ runId: "b", ms: 3000, jev, chosen: booked(jev) }),
      row({ runId: "b", ms: 3000, jev, chosen: booked(rule) }),
      row({ runId: "c", ms: 9000, jev, chosen: { ...booked(jev), personId: "p2" } }),
      row({ runId: "c", ms: 9000, jev }),
    ])
    expect(out).toMatchObject({ questions: 3, suggestions: 6, answered: 5, agreed: 1, differed: 4, tookJev: 1, tookRule: 1, tookOther: 1, minutesSaved: 60, medianMs: 3000 })
  })
  it("takes the middle of an even number of questions, and lists the newest first", () => {
    const newer = row({ runId: "b", ms: 2000, createdAt: new Date("2027-04-02T12:00:00Z") })
    const out = jevFigures([row(), newer])
    expect(out.medianMs).toBe(1500)
    expect(out.rows[0]).toBe(newer)
  })
  it("a booking with no time is neither choice", () => {
    expect(jevFigures([row({ jev, chosen: { day: jev.day, start: null, personId: "p1" } })])).toMatchObject({ tookOther: 1, tookJev: 0 })
  })
})
