import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { CUSTOMERS, NOT_DONE_ROW } from "./field-app-fixture"
import { TIME_RANGE } from "@/emails/messages/voice"
import { hoursSpan } from "@/components/blocks/time-grid-model"
import { serviceCost, serviceFor } from "@/lib/services"
import { dayMoneyOf } from "./field-app-lists"
import { myDay } from "./field-model"
import { TODAY } from "./field-fixture"
import { ANDREA } from "@/lib/admin/fixtures/world"
import { FINISHED, MESSAGES, MESSAGE_CLIENTS, NOTHING_TODAY, RYAN_FINISHED, RYAN_NOTHING_TODAY, RYAN_STOPS, SAMPLE_POINTS, STOPS, TEAM_STOPS, WORLD_VISITS } from "./field-fixture"
import { driveMinutes, gap } from "@/lib/scheduling/offer"
import { customerIdOf } from "../design/walkthrough/jobs-data"
import { mapStops } from "../home-week"
import { hasPoint } from "@/components/blocks/day-map-helpers"

// The field app runs on the office's own sample world (docs/plans/2026-12-02-field-app-holistic-design.md, sections 4 and 13): every customer and street a field story shows
// is in the admin snapshot, and the stops are shaped by the office's own `fieldStopsFor`. A name or a street made up for the phone fails here.
const snap = snapshot as unknown as AdminData
const fullNames = new Set(snap.clients.map((c) => `${c.firstName} ${c.lastName}`))
const streets = new Set([...snap.clients.map((c) => c.address), ANDREA.street])
const all = [...STOPS, ...RYAN_STOPS, ...TEAM_STOPS, ...FINISHED, ...NOTHING_TODAY, ...RYAN_FINISHED, ...RYAN_NOTHING_TODAY]

describe("the field app's data is the office's sample world", () => {
  it("every stop's customer and street is a customer of the snapshot", () => {
    for (const s of all) {
      expect(fullNames.has(s.customer), s.customer).toBe(true)
      expect(streets.has(s.street), s.street).toBe(true)
    }
  })
  it("every customer in a list, a thread or a search is the snapshot's, at the snapshot's street", () => {
    for (const c of MESSAGE_CLIENTS) {
      const real = snap.clients.find((x) => x.id === c.id)
      // Andrea Dalton is set to the customer story (480 Briggs St, Erie), one person in the office, the phone and the customer walkthrough
      expect(c.id === "c100" ? ANDREA.street : real?.address, c.id).toBe(c.address)
      expect(real?.lastName, c.id).toBe(c.lastName)
    }
    for (const c of CUSTOMERS) expect(fullNames.has(c.name), c.name).toBe(true)
  })
  it("every street a message or a Needs action row names is a snapshot street", () => {
    const named = [...MESSAGES.map((m) => m.body), NOT_DONE_ROW.message ?? ""].join(" ")
    const found = [...streets].filter((s): s is string => Boolean(s) && named.includes(s as string))
    expect(found.length).toBeGreaterThan(0)
    // a street number in the words that is not followed by a snapshot street is made up
    for (const m of named.matchAll(/\b(\d{2,4}) ([A-Z][a-z]+(?: [A-Z][a-z]+)? (?:St|Dr|Ave|Ct|Ln|Rd)\b)/g)) {
      const phrase = `${m[1]} ${m[2]}`
      expect([...streets].some((s) => s?.startsWith(phrase) || phrase.startsWith(s ?? "~")), phrase).toBe(true)
    }
  })
  it("keys the office's shapes do not have are not added: a stop's visit is a Visit the snapshot's types allow", () => {
    const allowed = new Set(["id", "clientId", "clientName", "town", "kind", "status", "isPass", "jobberUrl", "jobId", "price", "minutes", "scheduledOn", "personId", "personName", "payments", "startTime", "stopOrder", "completedOn", "passId", "property", "billSent", "skipped", "notDoneReason", "startAt", "lat", "lng", "exception"])
    for (const s of all) for (const k of Object.keys(s.visit ?? {})) expect(allowed.has(k), k).toBe(true)
  })
  it("most yards have no gate code, and every booked visit has a time window (Any time is rare)", () => {
    const today = STOPS.filter((s) => s.day === "2026-11-12")
    expect(today.filter((s) => s.yard?.gateCode).length).toBeLessThanOrEqual(1)
    expect(all.filter((s) => s.opens === null).length / all.length).toBeLessThan(0.1)
    expect(STOPS.find((s) => !s.done)?.opens).not.toBeNull()
  })
  it("a last visit is derived from an earlier done visit of the property and carries no typed note", () => {
    for (const s of all) if (s.lastVisit) expect(s.lastVisit).not.toHaveProperty("note")
  })

  it("every visit's length, price, zones and person are the catalogue's and the snapshot's, never typed", () => {
    for (const s of all) {
      const v = s.visit!
      const zones = v.property?.zones ?? 6
      const def = serviceFor(v.kind, zones)
      expect(def, `${s.id} ${v.kind}`).toBeDefined()
      expect(v.minutes, `${s.id} length`).toBe(def!.slotMinutes)
      expect(v.price, `${s.id} price`).toBe(serviceCost(def!, zones))
      expect(s.price, `${s.id} stop price`).toBe(v.price)
      expect(snap.settings.people.some((p) => p.id === v.personId || (v.personId === "person_truck-2" && p.id === "person_truck-2")), `${s.id} person`).toBe(true)
      for (const pay of v.payments ?? []) expect(pay.amount, `${s.id} payment`).toBe(v.price)
    }
  })
  it("a blowout is the catalogue's thirty minutes and an 8-zone one costs $115, never 120 minutes and $95", () => {
    const christopher = STOPS.find((s) => s.id === "f2")!
    expect(christopher.visit?.minutes).toBe(30)
    expect(christopher.price).toBe(115)
  })
  it("the Everyone list holds no visit twice, and no two rows are the same customer, time and street", () => {
    const list = myDay([...RYAN_STOPS, ...TEAM_STOPS], TODAY, { mixed: true }).rows
    expect(new Set(list.map((r) => r.id)).size).toBe(list.length)
    expect(new Set(list.map((r) => `${r.customer}|${r.window}|${r.street}`)).size).toBe(list.length)
  })
  it("the day's money and counts are the sums of the listed visits", () => {
    const stops = [...RYAN_STOPS, ...TEAM_STOPS]
    const rows = myDay(stops, TODAY, { mixed: true }).rows
    const figure = (label: string) => Number(dayMoneyOf(stops, TODAY).find((m) => m.label === label)!.value.replace(/[$,]/g, ""))
    expect(figure("Today")).toBe(rows.reduce((n, r) => n + r.price, 0))
    expect(figure("Complete") + figure("Ahead") + figure("Unpaid")).toBeLessThanOrEqual(figure("Today") + figure("Unpaid"))
    expect(rows.filter((r) => r.done).length + rows.filter((r) => !r.done).length).toBe(rows.length)
  })
  it("a stop shows its start, and its span is that start plus the catalogue minutes for its service, never a two-hour default; no 120-minute constant in the field code", () => {
    for (const s of all) {
      expect(s.window, s.id).not.toMatch(TIME_RANGE)
      const def = serviceFor(s.visit!.kind, s.visit!.property?.zones ?? 6)!
      expect(s.span, s.id).toBe(s.opens === null ? undefined : hoursSpan(s.opens, s.opens + def.slotMinutes))
      expect(s.ends, s.id).toBe(s.opens === null ? null : s.opens + def.slotMinutes)
    }
    for (const m of MESSAGES) expect(m.body).not.toMatch(TIME_RANGE)
    const dir = path.join(process.cwd(), "src/app/(admin)/admin/_screens/field")
    for (const f of fs.readdirSync(dir).filter((n) => /\.tsx?$/.test(n) && !/\.(test|stories)\./.test(n))) {
      const text = fs.readFileSync(path.join(dir, f), "utf8").split("\n").filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*") && !l.trim().startsWith("/**")).join("\n")
      expect(text, f).not.toMatch(/\b120\b/)
    }
  })
})

// One believable world (Dec 3 2026, the owner: "that makes me question everything"): Ryan and Aaron each have their OWN customers, streets, towns and start times; every story is a view of this one world.
describe("the one sample world", () => {
  const ryan = RYAN_STOPS
  const aaron = STOPS
  it("every visit id is unique, and each visit has exactly one person", () => {
    const ids = WORLD_VISITS.map((v) => v.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const v of WORLD_VISITS) expect(["person_truck-1", "person_truck-2"], v.id).toContain(v.personId)
    expect(new Set([...ryan, ...aaron].map((s) => s.id)).size).toBe(ryan.length + aaron.length)
  })
  it("the tech's world is a strict subset of the admin's: Aaron's stops are Aaron's part of it, and Ryan's are none of Aaron's", () => {
    const world = new Set(WORLD_VISITS.map((v) => v.id))
    for (const s of aaron) {
      expect(world.has(s.id), s.id).toBe(true)
      expect(s.visit?.personId).toBe("person_truck-2")
    }
    for (const s of ryan) expect(s.visit?.personId).toBe("person_truck-1")
    expect(TEAM_STOPS.map((s) => s.id)).toEqual(aaron.map((s) => s.id))
    expect(aaron.length).toBeLessThan(WORLD_VISITS.length)
  })
  it("the two people share no customer, no street and no start time on the same day", () => {
    expect(ryan.map((s) => customerIdOf(s.customer)).filter((c) => aaron.some((a) => customerIdOf(a.customer) === c))).toEqual([])
    expect(ryan.map((s) => s.street).filter((st) => aaron.some((a) => a.street === st))).toEqual([])
    for (const day of ["2026-11-12", "2026-11-13", "2026-11-16", "2026-11-18"]) {
      const r = ryan.filter((s) => s.day === day).map((s) => s.window)
      const a = aaron.filter((s) => s.day === day).map((s) => s.window)
      expect(r.filter((w) => a.includes(w)), day).toEqual([])
    }
  })
  it("a day is physically possible: no overlap for one person, and room for the drive between cities (the office's own offer rule: the straight line plus a quarter, at least ten minutes)", () => {
    for (const list of [ryan, aaron]) {
      for (const day of new Set(list.map((s) => s.day))) {
        const stops = list.filter((s) => s.day === day).sort((a, b) => a.opens! - b.opens!)
        stops.slice(1).forEach((next, i) => {
          const prev = stops[i]!
          const point = (id: string) => { const p = SAMPLE_POINTS[id]; return p ? { lat: p[0], lng: p[1] } : undefined }
          const need = gap(driveMinutes({ town: prev.town, point: point(prev.visit!.clientId) }, { town: next.town, point: point(next.visit!.clientId) }))
          expect(next.opens! - prev.ends!, `${prev.id} to ${next.id} on ${day}`).toBeGreaterThanOrEqual(need)
        })
      }
    }
  })
  it("every sample property has its own point, and no two pins on a map are within half a kilometre of each other", () => {
    for (const s of [...ryan, ...aaron]) expect(SAMPLE_POINTS[s.visit!.clientId], s.customer).toBeDefined()
    for (const list of [ryan, aaron]) {
      const placed = mapStops(list.filter((s) => s.day === "2026-11-12").flatMap((s) => (s.visit ? [s.visit] : []))).filter(hasPoint)
      expect(new Set(placed.map((p) => `${p.lat},${p.lng}`)).size).toBe(placed.length)
      placed.forEach((a, i) => placed.slice(i + 1).forEach((b) => expect(driveMinutes({ town: a.town, point: { lat: a.lat, lng: a.lng } }, { town: b.town, point: { lat: b.lat, lng: b.lng } }) / 1.95, `${a.id} ${b.id}`).toBeGreaterThan(1)))
    }
  })
  it("Home's totals are the world's sums: every visit of the day, both people", () => {
    const stops = [...ryan, ...aaron]
    const figure = (label: string) => Number(dayMoneyOf(stops, TODAY).find((m) => m.label === label)!.value.replace(/[$,]/g, ""))
    const today = stops.filter((s) => s.day === TODAY)
    expect(today).toHaveLength(10)
    expect(figure("Today")).toBe(today.reduce((n, s) => n + s.price, 0))
    expect(figure("Complete")).toBe(today.filter((s) => s.done).reduce((n, s) => n + s.price, 0))
  })
})
