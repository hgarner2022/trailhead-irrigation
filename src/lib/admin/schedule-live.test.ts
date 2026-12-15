import { describe, expect, it } from "vitest"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, Visit } from "@/lib/admin/types"
import { nowIn, scheduleWorldOf, timeOffOf, timeOffRowsOf } from "./schedule-live"
import { visitRows } from "@/app/(admin)/admin/_screens/visits-model"

const data = snapshot as unknown as AdminData
// 12:56 pm in Denver on Thursday, November 12, 2026.
const TODAY = "2026-11-12T19:56:30Z"

const visit = (over: Partial<Visit>): Visit => ({ id: "x", clientId: data.clients[0]!.id, clientName: "Andrea Reyes", town: "Erie", kind: "repair", status: "scheduled", startAt: "2026-11-12T16:00:00Z", startTime: "09:00", isPass: false, jobberUrl: "", personId: "person_truck-1", minutes: 90, ...over })
const withVisits = (visits: Visit[]): AdminData => ({ ...data, visits, passes: [], blocks: [] })

describe("the live Schedule's world", () => {
  it("reads today and the clock in Mountain time", () => {
    expect(nowIn(TODAY)).toEqual({ day: "2026-11-12", minutes: 12 * 60 + 56 })
    expect(scheduleWorldOf(data, TODAY).today).toBe("2026-11-12")
  })

  it("puts a visit with a day and a person who takes visits on the calendar, with its real minutes and time", () => {
    const w = scheduleWorldOf(withVisits([visit({ id: "v1" })]), TODAY)
    expect(w.visits).toEqual([expect.objectContaining({ id: "v1", day: "2026-11-12", personId: "person_truck-1", start: 9 * 60, minutes: 90, kind: "repair", service: "Repair", name: "Andrea" })])
    expect(w.meta.v1).toMatchObject({ customer: "Andrea Reyes" })
  })

  it("keeps a visit with a day and no time as Any time, never inventing one", () => {
    const w = scheduleWorldOf(withVisits([visit({ id: "v1", startTime: undefined })]), TODAY)
    expect(w.visits[0]!.start).toBeNull()
  })

  it("leaves a canceled or skipped visit, and one with nobody on a truck, off the calendar", () => {
    const w = scheduleWorldOf(withVisits([visit({ id: "a", status: "cancelled" }), visit({ id: "b", skipped: true }), visit({ id: "c", personId: undefined }), visit({ id: "d", personId: "someone-with-no-truck" })]), TODAY)
    expect(w.visits).toEqual([])
  })

  it("lists a one-off with no day under Unscheduled, with its length in words", () => {
    const w = scheduleWorldOf(withVisits([visit({ id: "u1", jobId: "j1", status: "unscheduled", startAt: undefined, startTime: undefined, scheduledOn: undefined, personId: undefined, minutes: 90 })]), TODAY)
    expect(w.visits).toEqual([])
    expect(w.unscheduled).toEqual([expect.objectContaining({ id: "u1", customer: "Andrea Reyes", service: "Repair", minutes: 90, length: "1 h 30 min" })])
  })

  it("gives a Season Pass visit's preference in the customer's words and the first day it names; a one-off has none", () => {
    const pv = (id: string, kind: "turn-on" | "blowout") => ({ id, kind, window: kind === "turn-on" ? "May" : "October", status: "unscheduled" as const })
    const pass = { ...data.passes[0]!, id: "p-carry", status: "active" as const, season: 2028, clientId: data.clients[0]!.id, turnOnPreference: "earlier" as const, blowoutPreference: "recommended" as const, visits: [pv("a", "turn-on"), pv("b", "blowout")] }
    const passVisit = (id: string, kind: "turn-on" | "blowout") => visit({ id, jobId: "j", isPass: true, passId: "p-carry", kind, status: "unscheduled", startAt: undefined, startTime: undefined, scheduledOn: undefined, personId: undefined })
    const oneOff = visit({ id: "d", jobId: "j2", status: "unscheduled", startAt: undefined, startTime: undefined, scheduledOn: undefined, personId: undefined })
    const w = scheduleWorldOf({ ...withVisits([passVisit("a", "turn-on"), passVisit("b", "blowout"), oneOff]), passes: [pass as never] }, TODAY)
    const by = Object.fromEntries(w.unscheduled.map((j) => [j.id, j]))
    expect(by.a).toMatchObject({ preference: "Early May" })
    expect(by.a!.preferenceFrom!.startsWith("2028-04")).toBe(true)
    expect(by.b).toMatchObject({ preference: "Mid October" })
    expect(by.b!.preferenceFrom!.startsWith("2028-1")).toBe(true)
    expect(by.d!.preference).toBeUndefined()
  })

  it("marks a done visit done and carries Waiting on customer", () => {
    const w = scheduleWorldOf(withVisits([visit({ id: "v1", status: "completed", waiting: true })]), TODAY)
    expect(w.visits[0]).toMatchObject({ done: true, waiting: true })
  })

  it("titles a block with the street, from the property a tech has for their own visit; with none it is the customer's name, never the town", () => {
    const base = withVisits([visit({ id: "v1" })])
    const noAddress: AdminData = { ...base, clients: data.clients.map((c) => ({ ...c, address: undefined, properties: undefined })) }
    expect(scheduleWorldOf(noAddress, TODAY).visits[0]!.title).toBe("Andrea Reyes")
    const own: AdminData = { ...base, clients: data.clients.map((c) => ({ ...c, address: undefined, properties: [{ id: "p", town: "Erie" as const, address: "480 Briggs St", mustBeHome: false }] })) }
    expect(scheduleWorldOf(own, TODAY).visits[0]!.title).toBe("Briggs St")
  })

  it("counts Unscheduled by the List's own rule: one number on one screen", () => {
    const w = scheduleWorldOf({ ...data, visits: data.visits.map((v) => ({ ...v, jobId: `job_${v.id}` })) }, TODAY)
    const list = visitRows({ ...data, visits: data.visits.map((v) => ({ ...v, jobId: `job_${v.id}` })) }, TODAY)
    expect(w.unscheduled.map((j) => j.id).sort()).toEqual(list.filter((r) => !r.day).map((r) => r.id).sort())
    // a pass visit with no row of its own is not a row of Unscheduled
    expect(scheduleWorldOf(data, TODAY).unscheduled).toEqual([])
  })

  it("says a visit by the admin's own word for it", () => {
    expect(scheduleWorldOf(withVisits([visit({ id: "o", kind: "other" })]), TODAY).visits[0]!.service).toBe("Other")
  })

  it("reads the snapshot's whole week without losing a person", () => {
    const w = scheduleWorldOf(data, TODAY)
    expect(w.people.map((p) => p.id)).toEqual(["person_truck-1", "person_truck-2"])
    expect(w.visits.length).toBeGreaterThan(10)
    expect(w.unscheduled.length).toBeGreaterThanOrEqual(0)
  })
})

describe("busy blocks as time off", () => {
  it("is one row per day: the hours on a one day block, all day across a span", () => {
    const rows = timeOffOf([{ personId: "p1", title: "Dentist", startAt: "2026-11-13T16:00:00Z", endAt: "2026-11-13T18:30:00Z" }])
    expect(rows).toEqual([{ id: "off-0-2026-11-13", personId: "p1", day: "2026-11-13", start: 9 * 60, end: 11 * 60 + 30 }])
    const span = timeOffOf([{ personId: "p1", title: "Away", startAt: "2026-11-16T16:00:00Z", endAt: "2026-11-18T16:00:00Z" }])
    // the first and last days of a span have only one end inside them, so the calendar draws them as the whole day
    expect(span.map((r) => [r.day, r.start, r.end])).toEqual([["2026-11-16", null, null], ["2026-11-17", null, null], ["2026-11-18", null, null]])
  })
})

describe("time off as the band", () => {
  it("the world carries the real time off beside the Jobber calendar's busy blocks", () => {
    const w = scheduleWorldOf({ ...withVisits([]), blocks: [{ personId: "person_truck-1", title: "Dentist", startAt: "2026-11-13T16:00:00Z", endAt: "2026-11-13T18:30:00Z" }], timeOff: [{ id: "off_1", personId: "person_truck-1", day: "2026-11-20", startTime: null, endTime: null, note: null }] }, TODAY)
    expect(w.timeOff.map((o) => o.id)).toEqual(["off-0-2026-11-13", "off_1"])
  })

  it("is the hours in minutes, or the whole day when either time is missing", () => {
    expect(timeOffRowsOf([
      { id: "a", personId: "p1", day: "2026-11-13", startTime: "13:00", endTime: "15:30", note: null },
      { id: "b", personId: "p1", day: "2026-11-14", startTime: null, endTime: null, note: "Dentist" },
    ])).toEqual([
      { id: "a", personId: "p1", day: "2026-11-13", start: 13 * 60, end: 15 * 60 + 30 },
      { id: "b", personId: "p1", day: "2026-11-14", start: null, end: null },
    ])
  })
})
