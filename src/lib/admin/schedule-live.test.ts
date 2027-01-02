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
    expect(w.visits).toEqual([expect.objectContaining({ id: "v1", day: "2026-11-12", personId: "person_truck-1", start: 9 * 60, minutes: 90, kind: "repair", service: "Sprinkler repair", name: "Andrea" })])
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

  it("keeps the visits of a person who was removed on the calendar, in a last column under their name, until they are done or moved", () => {
    const theirs = { personId: "person_gone", personName: "Sam Reed" }
    const w = scheduleWorldOf(withVisits([visit({ id: "a", ...theirs }), visit({ id: "old", ...theirs, status: "completed", startAt: "2026-11-10T16:00:00Z" })]), TODAY)
    expect(w.people.at(-1)).toMatchObject({ id: "person_gone", name: "Sam Reed", initials: "SR" })
    expect(w.former).toEqual(["person_gone"])
    expect(w.visits.map((v) => v.id)).toEqual(["a", "old"])
    // nothing left to do: the column goes
    const done = scheduleWorldOf(withVisits([visit({ id: "old", ...theirs, status: "completed" })]), TODAY)
    expect(done.people.some((p) => p.id === "person_gone")).toBe(false)
    expect(done.former).toBeUndefined()
  })

  it("does the same for a person who no longer takes visits but still works here", () => {
    const people = data.settings.people.map((p, i) => (i === 0 ? { ...p, truck: undefined } : p))
    const w = scheduleWorldOf({ ...withVisits([visit({ id: "a", personId: people[0]!.id, personName: people[0]!.name })]), settings: { ...data.settings, people } }, TODAY)
    expect(w.former).toEqual([people[0]!.id])
    expect(w.visits).toHaveLength(1)
  })

  it("lists a one-off with no day under Unscheduled, with its length in words", () => {
    const w = scheduleWorldOf(withVisits([visit({ id: "u1", jobId: "j1", status: "unscheduled", startAt: undefined, startTime: undefined, scheduledOn: undefined, personId: undefined, minutes: 90 })]), TODAY)
    expect(w.visits).toEqual([])
    expect(w.unscheduled).toEqual([expect.objectContaining({ id: "u1", customer: "Andrea Reyes", service: "Sprinkler repair", minutes: 90, length: "1 h 30 min" })])
  })

  it("marks a done visit done and carries Waiting on customer", () => {
    const w = scheduleWorldOf(withVisits([visit({ id: "v1", status: "completed", waiting: true })]), TODAY)
    expect(w.visits[0]).toMatchObject({ done: true, waiting: true })
  })

  it("titles a block with the street, from the property a tech has for their own visit; with none it is the customer's name, never the city", () => {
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
    // the first day runs from 9 am to midnight and the last from midnight to 9 am: the hours the offer rule blocks
    expect(span.map((r) => [r.day, r.start, r.end])).toEqual([["2026-11-16", 540, 1440], ["2026-11-17", null, null], ["2026-11-18", 0, 540]])
  })
  it("a day from midnight to midnight is that one day, all day, and a long list of blocks is drawn to its end", () => {
    const day = (i: number) => new Date(Date.parse("2027-05-03T06:00:00Z") + i * 86_400_000).toISOString()
    const rows = timeOffOf(Array.from({ length: 80 }, (_, i) => ({ personId: "p1", title: "Blocked", startAt: day(i), endAt: day(i + 1) })))
    expect(rows).toHaveLength(80)
    expect(rows[0]).toMatchObject({ day: "2027-05-03", start: null, end: null })
    expect(rows.every((r) => r.start === null && r.end === null)).toBe(true)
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

describe("an Unscheduled row's Preference", () => {
  const pass = { ...data.passes[0]!, id: "pass-x", season: 2027, status: "active" as const, turnOnPreference: "earlier" as const, blowoutPreference: "recommended" as const, visits: [{ kind: "turn-on" as const, id: "u-turn-on", window: "May", amount: 145 }, { kind: "blowout" as const, id: "u-blowout", window: "October", amount: 115 }] }
  const row = (kind: Visit["kind"], isPass = true) => visit({ id: `u-${kind}`, jobId: "j1", kind, isPass, passId: isPass ? "pass-x" : undefined, status: "unscheduled", startAt: undefined, startTime: undefined, scheduledOn: undefined, personId: undefined })
  const world = (visits: Visit[]) => scheduleWorldOf({ ...withVisits(visits), passes: [pass] }, TODAY)

  it("is the pass's own choice, in the words and the days of the saved season dates, in the pass's season", () => {
    const [turnOn, blowout] = world([row("turn-on"), row("blowout")]).unscheduled
    expect(turnOn!.preference).toEqual({ label: "Late April", from: "2027-04-15", to: "2027-04-30", opens: "2027-04-15" })
    expect(blowout!.preference).toEqual({ label: "Mid October", from: "2027-10-08", to: "2027-10-20", opens: "2027-10-01" })
  })

  it("of a pass visit with no choice on file is its season's month and whole window, so it waits with its season", () => {
    const withJuly = { ...pass, visits: [...pass.visits, { kind: "inspection" as const, id: "u-inspection", window: "July", amount: 145 }] }
    const [job] = scheduleWorldOf({ ...withVisits([row("inspection")]), passes: [withJuly] }, TODAY).unscheduled
    expect(job!.preference).toEqual({ label: "July", from: "2027-07-01", to: "2027-07-31", opens: "2027-07-01" })
  })

  it("of the same choice in two seasons has the same words and each season's own days, which is how the list tells them apart", () => {
    const next = { ...pass, id: "pass-y", season: 2028, visits: [{ kind: "turn-on" as const, id: "u-next", window: "May", amount: 145 }] }
    const second = { ...row("turn-on"), id: "u-next", passId: "pass-y" }
    const [a, b] = scheduleWorldOf({ ...withVisits([row("turn-on"), second]), passes: [pass, next] }, TODAY).unscheduled
    expect([a!.preference!.label, b!.preference!.label]).toEqual(["Late April", "Late April"])
    expect([a!.preference!.opens, b!.preference!.opens]).toEqual(["2027-04-15", "2028-04-15"])
  })

  it("a row carries the street with its number for the list, beside the block's title without it", () => {
    const w = world([row("turn-on")])
    const [job] = w.unscheduled
    expect(job!.address).toBe(w.meta[job!.id]!.address)
    if (job!.address) expect(job!.address.endsWith(job!.street)).toBe(true)
  })

  it("is absent for a one-off job", () => {
    expect(world([row("repair", false)]).unscheduled[0]!.preference).toBeUndefined()
  })
})


describe("the company's closed days", () => {
  it("are the calendar's own Closed: the world names them, says which come back every year, and drops the whole-day busy rows the data carries for them", () => {
    const settings = { ...data.settings, closedDates: { dates: ["2026-11-13"], yearly: ["12-25"] } }
    const blocks = [{ personId: "person_truck-1", title: "Closed", startAt: "2026-11-13T07:00:00Z", endAt: "2026-11-14T07:00:00Z" }, { personId: "person_truck-1", title: "Dentist", startAt: "2026-11-16T16:00:00Z", endAt: "2026-11-16T18:30:00Z" }]
    const w = scheduleWorldOf({ ...withVisits([]), settings, blocks }, TODAY)
    expect(w.closed).toEqual(["2026-11-13", "2026-12-25"])
    expect(w.closedYearly).toEqual(["2026-12-25"])
    expect(w.timeOff.map((o) => o.day)).toEqual(["2026-11-16"])
  })

  it("a world with none carries no closed days", () => {
    expect(scheduleWorldOf(withVisits([]), TODAY).closed).toBeUndefined()
  })
})
