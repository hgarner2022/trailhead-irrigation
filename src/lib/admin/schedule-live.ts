import { TOWN_CENTRES } from "@/components/blocks/day-map-helpers"
import { clockToMinutes, type GridBlock, type TimeOff } from "@/components/blocks/time-grid-model"
import { hoursWords } from "@/lib/admin/day-fill"
import { addDays, dayOf } from "@/lib/admin/calendar"
import { preferenceLabel, preferenceOf, TIME_ZONE } from "@/lib/admin/format"
import { preferenceDates } from "@/lib/booking/pass-visits"
import { SEASON_KINDS, seasonTiming, type SeasonKind } from "@/lib/settings/season-windows"
import type { JobPreference } from "@/components/blocks/scheduler-panels-types"
import { visitLabel } from "@/lib/admin/visit-defaults"
import { routePeople } from "@/lib/admin/people"
import { placeOf } from "@/lib/admin/properties"
import { cutoffDaysOf } from "@/lib/portal/change-day"
import { closedDatesOf, closedDaysBetween } from "@/lib/settings/scheduling"
import type { AdminData, BusyBlock, Client, Person, TimeOffItem, Visit } from "@/lib/admin/types"
import { defaultMinutes } from "@/lib/scheduling/types"
import { trayItems } from "@/app/(admin)/admin/_screens/schedule-model"
import type { Meta, ProtoJob, ProtoWorld } from "@/app/(admin)/admin/_screens/design/schedule-prototype-model"

// The live Schedule's one translator: the app's own `AdminData` (visits, people, customers, busy blocks) into the world the reviewed Schedule prototype draws (`ProtoWorld`), so the prototype's
// screen and the live page are the same component. Pure; nothing here reads a clock or the network. A visit with a day and a person who takes visits is a block on the calendar; a visit that needs
// a day (a pass visit waiting for one, a one-off job taken with no day: the same list as `trayItems`) is a row of Unscheduled; a canceled or skipped visit is neither. What the API cannot do yet is
// left out here, never invented: `was` (where a visit was before its last move) is empty because the app keeps no such record on the visit.


/** The street a customer's address names without its number: "480 Briggs St, Erie" is "Briggs St"; empty when the caller may not see addresses (a tech). */
const streetOf = (address: string | undefined): string => (address?.split(",")[0] ?? "").replace(/^\d+\s+/, "").trim()

/** The day and the minutes into it, Mountain, of an instant. */
export function nowIn(today: string): { day: string; minutes: number } {
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(new Date(today))
  return { day: dayOf(today, TIME_ZONE), minutes: clockToMinutes(clock) ?? 0 }
}

/** A busy block as the days it touches: one time off row per day, the hours on its first and last day, all day between. */
export function timeOffOf(blocks: readonly BusyBlock[]): TimeOff[] {
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hourCycle: "h23", hour: "2-digit", minute: "2-digit" })
  const rows: TimeOff[] = []
  blocks.forEach((b, i) => {
    const first = dayOf(b.startAt, TIME_ZONE)
    // a block that ends at midnight ends with the day before: it touches nothing of the day it ends on
    const last = dayOf(new Date(Date.parse(b.endAt) - 1).toISOString(), TIME_ZONE)
    for (let day = first, n = 0; day <= last && n < 400; day = addDays(day, 1), n++) {
      const s = day === first ? clockToMinutes(clock.format(new Date(b.startAt))) : null
      const e = day === last ? clockToMinutes(clock.format(new Date(b.endAt))) : null
      // a day covered from midnight to midnight is the whole day; one with a single end runs to the edge of the day it is on
      const [from, to] = [s ?? 0, e || 24 * 60]
      const whole = from === 0 && to === 24 * 60
      rows.push({ id: `off-${i}-${day}`, personId: b.personId, day, start: whole ? null : from, end: whole ? null : to })
    }
  })
  return rows
}

/** A person's time off (`time_off`, one row a day) as the band the calendar draws: the whole day when both times are null, else the hours. */
export function timeOffRowsOf(items: readonly TimeOffItem[]): TimeOff[] {
  return items.map((o) => {
    const start = clockToMinutes(o.startTime)
    const end = clockToMinutes(o.endTime)
    return { id: o.id, personId: o.personId, day: o.day, start: start === null || end === null ? null : start, end: start === null || end === null ? null : end }
  })
}

/** The street of the property the visit is at; a visit that names none reads the customer's first known one. */
const streetAt = (c: Client | undefined, propertyId: string | undefined): string | undefined =>
  propertyId ? placeOf(c, propertyId).address : (c?.properties?.find((p) => p.address)?.address ?? c?.address)

/**
 * People off the schedule who still hold a visit nobody has done: "Visits already theirs keep their day until you move them" (Settings, People, Remove
 * person), so those visits must stay on the calendar, in a column under their own name, last. The column goes when the last one is moved, done or canceled.
 */
function formerPeople(data: Pick<AdminData, "visits" | "settings">, active: readonly Person[]): Person[] {
  const on = new Set(active.map((p) => p.id))
  const out = new Map<string, Person>()
  for (const v of data.visits) {
    if (!v.personId || on.has(v.personId) || out.has(v.personId) || !v.startAt || v.status !== "scheduled" || v.skipped) continue
    const known = data.settings.people.find((p) => p.id === v.personId)
    const name = known?.name ?? v.personName
    if (!name) continue
    const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()
    out.set(v.personId, known ?? { id: v.personId, name, initials, role: "tech", workingDays: [], capacityByKind: { "turn-on": 0, inspection: 0, blowout: 0, repair: 0, other: 0 } })
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** The calendar the live Schedule opens over. `today` is an ISO instant. */
export function scheduleWorldOf(data: Pick<AdminData, "visits" | "clients" | "passes" | "blocks" | "settings" | "timeOff" | "services">, today: string): ProtoWorld {
  const active = routePeople(data.settings.people)
  const former = formerPeople(data, active)
  const people = [...active, ...former]
  const onSchedule = new Set(people.map((p) => p.id))
  const clientOf = (id: string) => data.clients.find((c) => c.id === id)
  const meta: Record<string, Meta> = {}
  /** The street of the visit's customer: from their property (a tech has it for their own visits) or their address; else the customer's name, never the town twice */
  const titleOf = (v: Pick<Visit, "clientId" | "clientName" | "propertyId">): string => {
    return streetOf(streetAt(clientOf(v.clientId), v.propertyId)) || v.clientName
  }
  const metaOf = (v: Pick<Visit, "clientId" | "clientName" | "town" | "lat" | "lng" | "propertyId">): Meta => {
    const c = clientOf(v.clientId)
    const [lng, lat] = TOWN_CENTRES[v.town]
    const address = streetAt(c, v.propertyId)?.split(",")[0]?.trim()
    return { customer: v.clientName, phone: c?.phone, email: c?.email, ...(address ? { address } : {}), lat: v.lat ?? lat, lng: v.lng ?? lng }
  }
  const visits: GridBlock[] = []
  for (const v of data.visits) {
    if (v.status === "cancelled" || v.skipped || !v.startAt || !v.personId || !onSchedule.has(v.personId)) continue
    visits.push({
      id: v.id, day: dayOf(v.startAt, TIME_ZONE), personId: v.personId, start: clockToMinutes(v.startTime), minutes: v.minutes ?? defaultMinutes(v.kind), title: titleOf(v),
      name: v.clientName.split(" ")[0] ?? v.clientName, kind: v.kind, town: v.town, service: visitLabel(v), done: v.status === "completed" || undefined, waiting: v.waiting || undefined,
    })
    meta[v.id] = metaOf(v)
  }
  // A Season Pass visit's Preference as the list reads it: the words and the days come from the saved season dates (`seasonTiming`), in the pass's own season
  const timing = seasonTiming({ services: data.services, windows: data.settings.windows, seasonPass: data.settings.seasonPass })
  const preferenceOfVisit = (v: Visit): JobPreference | undefined => {
    const pass = v.isPass ? data.passes.find((x) => x.id === v.passId) : undefined
    if (!pass || !(SEASON_KINDS as readonly string[]).includes(v.kind)) return undefined
    const kind = v.kind as SeasonKind
    const which = preferenceOf(pass, kind)
    const opens = `${pass.season}-${timing.windows[kind].opens}`
    const closes = `${pass.season}-${timing.windows[kind].closes}`
    // a pass visit with no choice on file (a July inspection added without one) waits with its season, under the month the pass already names for it ("July"), never among the one-off jobs
    if (!which) { const month = pass.visits.find((x) => x.kind === kind)?.window; return month ? { label: month, from: opens, to: closes, opens } : undefined }
    const dates = preferenceDates({ kind, opens, closes }, timing)[which]
    return { label: preferenceLabel(kind, which, timing), from: dates.from, to: dates.to, opens }
  }
  const unscheduled: ProtoJob[] = []
  for (const item of trayItems(data)) {
    // One number: Unscheduled is the visits the List counts as having no day (a visit row of ours with no day), never a pass visit that has no row yet
    const v = data.visits.find((x) => x.id === item.id)
    if (!v || !(v.isPass || v.jobId) || v.startAt) continue
    const minutes = v?.minutes ?? defaultMinutes(item.kind)
    const m: Meta = metaOf(v)
    meta[item.id] = m
    unscheduled.push({
      id: item.id, customer: item.clientName, town: item.town, service: visitLabel(v), length: hoursWords(minutes), minutes, kind: item.kind, addedOn: dayOf(today, TIME_ZONE),
      street: titleOf(v), ...(m.address ? { address: m.address } : {}), phone: m.phone, email: m.email, lat: m.lat, lng: m.lng, preference: preferenceOfVisit(v),
    })
  }
  const now = nowIn(today)
  // The company's closed days are the calendar's own "Closed" (its head and its band), so the whole-day busy rows the data carries for them (one a person) are left out here: one day, one band
  const closedDates = closedDatesOf(data.settings)
  const closed = closedDaysBetween(closedDates, addDays(now.day, -7), addDays(now.day, 400))
  const isClosed = new Set(closed)
  const timeOff = [...timeOffOf(data.blocks ?? []), ...timeOffRowsOf(data.timeOff ?? [])].filter((o) => !(o.start === null && isClosed.has(o.day)))
  return { today: now.day, now, people, ...(former.length ? { former: former.map((p) => p.id) } : {}), visits, meta, unscheduled, timeOff, ...(closed.length ? { closed, closedYearly: closed.filter((d) => closedDates.yearly.includes(d.slice(5))) } : {}), was: {}, ...(data.settings?.changeOnline ? { cutoffDays: cutoffDaysOf(data.settings) } : {}) }
}
