import { describe, expect, it } from "vitest"
import { recommendedId, sortOpenings } from "@/components/blocks/find-a-time-model"
import { bestTimesFor, suggestionFor } from "../schedule-best-times"
import { changeWords } from "../schedule-prototype-model"
import { initialState } from "../schedule-prototype-data"
import { jobView, rowOf } from "./jobs-data"
import { WEEK_VISITS, weekFacts } from "./week-visits"
import { buildWalkWorld } from "./visits-data"

describe("the walkthrough's week", () => {
  const world = buildWalkWorld()
  it("is full: 14 to 18 visits Monday to Friday across both people, with the mix the calendar needs", () => {
    const week = world.visits.filter((v) => v.day >= "2026-11-09" && v.day <= "2026-11-13")
    expect(week.length).toBeGreaterThanOrEqual(14)
    expect(week.length).toBeLessThanOrEqual(18)
    expect(new Set(week.map((v) => v.personId)).size).toBe(2)
    expect(new Set(week.map((v) => v.minutes))).toEqual(new Set([30, 120]))
    // a visit that has a day has an exact start time (Hannah, Dec 3 2026): nothing in the week is Any time
    expect(week.filter((v) => v.start === null)).toHaveLength(0)
    expect(week.filter((v) => v.waiting)).toHaveLength(1)
    expect(week.filter((v) => v.done && v.start !== null).length).toBeGreaterThanOrEqual(1)
  })
  it("every block's job page and Jobs row say the same day, time and who", () => {
    for (const w of WEEK_VISITS) {
      const v = jobView(w.id)
      const f = weekFacts(w)
      if (w.pass) {
        // a Season Pass visit is a visit of the pass: its page is the pass's, and the visit of the week is the pass's second row
        expect(v.kind, w.id).toBe("trips")
        if (v.kind !== "trips") continue
        expect(v.data.trips[1]!.detail, w.id).toBe(`${f.day} · ${f.who.split(" ")[0]} · ${f.time}`)
        expect(rowOf(w.id)!.who).toBe(w.who)
        continue
      }
      expect(v.kind, w.id).toBe("page")
      if (v.kind !== "page") continue
      expect(v.data.when, w.id).toEqual([["Day", f.day], ["Time", f.time], ["Who", f.who]])
      expect(rowOf(w.id)!.who).toBe(w.who)
    }
  })
  it("says where a moved visit was in the app's words, the day once when it did not change", () => {
    expect(changeWords({ day: "2026-11-12", start: 540 }, { day: "2026-11-12", start: 570 })).toBe("Moved from 9:00 am to 9:30 am, Thu, Nov 12")
    expect(changeWords({ day: "2026-11-13", start: 540 }, { day: "2026-11-14", start: 540 })).toBe("Moved from Fri, Nov 13, 9:00 am to Sat, Nov 14, 9:00 am")
  })
})

describe("the best times", () => {
  const world = buildWalkWorld()
  const state = initialState({ visits: world.visits, meta: world.meta, unscheduled: world.unscheduled, timeOff: world.timeOff })
  const i = { state, people: world.people, today: world.today }
  it("take their minutes from the neighbours, so they are not all the same", () => {
    const best = bestTimesFor({ ...i, town: "Longmont", minutes: 60, point: { lat: 40.167, lng: -105.101 } })
    expect(new Set(best.rows.map((r) => r.addedMinutes)).size).toBeGreaterThan(1)
  })
  it("sort correctly under each of the three sorts", () => {
    const rows = bestTimesFor({ ...i, town: "Lafayette", minutes: 60 }).rows
    const soon = sortOpenings(rows, "soonest").map((r) => `${r.day} ${r.start}`)
    expect([...soon].sort()).toEqual(soon)
    const drive = sortOpenings(rows, "least-driving").map((r) => r.addedMinutes)
    expect([...drive].sort((a, b) => a - b)).toEqual(drive)
    const rec = sortOpenings(rows, "recommended").map((r) => r.score)
    expect([...rec].sort((a, b) => a - b)).toEqual(rec)
  })
  it("the suggestion, the row marked Recommended and the preselected row are one opening", () => {
    const job = world.unscheduled[0]!
    const best = bestTimesFor({ ...i, town: job.town, minutes: job.minutes, kind: job.kind, point: { lat: job.lat!, lng: job.lng! } })
    const s = suggestionFor(job, i)!
    expect(s.rowId).toBe(recommendedId(best.rows))
  })
})
