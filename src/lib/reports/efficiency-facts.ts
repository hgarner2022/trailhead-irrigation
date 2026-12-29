// The ONE reader of the Efficiency report (`reports.efficiency`, docs/plans/2026-12-28-scheduling-efficiency-research.md, step 4). Pure: the app's own
// visits, the people, their time off, the closed days and the customers' booking records come in. It answers the two lists the report's model adds up.
//
// A day is one person on one Mountain day before today with a visit that is not canceled or skipped (a visit with no person is nobody's day). A visit is as
// long as the schedule takes it to be (`durationMinutes`, else the kind's default). Driving is the straight-line estimate, never Mapbox (`driveMinutes`, the
// function `estimateDriveTimes` answers with): the person's start point to the first visit, visit to visit, and back. Working time is the person's hours as
// they are now (`hoursOf`), less their time off, and none on a weekday they do not work or a day the company is closed.
// A booking is the newest record a customer's own scheduling event left of what was recommended (`recommendedRecord`), one per visit.
import { worksOn } from "@/lib/admin/calendar"
import { offMinutes } from "@/lib/admin/day-fill"
import { hoursMinutes } from "@/lib/admin/people"
import type { Town, Weekday } from "@/lib/admin/types"
import { driveMinutes, startOf, type OfferLocus, type OfferPerson } from "@/lib/scheduling/offer"
import { spansOfTimeOff, type TimeOffSpan } from "@/lib/scheduling/time-off"
import { defaultMinutes } from "@/lib/scheduling/types"
import { closedDaysBetween } from "@/lib/settings/scheduling"

/** one person's one day */
export interface DayFact {
  /** "2027-10-04" */
  day: string
  personId: string
  visits: { minutes: number; town: string }[]
  /** planned driving for the whole day, in minutes */
  driveMinutes: number
  /** the person's working hours that day, less time off, in minutes; 0 on a day they were not down to work */
  workMinutes: number
}

/** a time a customer booked or changed to, where what was recommended was recorded (a booking with no record is left out) */
export interface BookingFact {
  /** the day of the visit */
  day: string
  tookRecommended: boolean
}

export interface EfficiencyFacts {
  /** oldest first */
  days: DayFact[]
  /** oldest first */
  bookings: BookingFact[]
  /** the first counted day; null while there is none */
  firstDay: string | null
}

/** a visit on a day before today, with a person, not canceled or skipped */
export interface EfficiencyVisitRow {
  id: string
  personId: string
  day: string
  startTime: string | null
  stopOrder: number | null
  durationMinutes: number | null
  kind: string
  town: Town
  lat: number | null
  lng: number | null
}

export interface EfficiencyPersonRow {
  id: string
  workingDays: Weekday[]
  hoursStart: string | null
  hoursEnd: string | null
  start: OfferPerson["start"]
}

/** a customer's scheduling event that recorded what was recommended, on a visit that counts */
export interface EfficiencyEventRow {
  visitId: string
  /** the visit's day now */
  day: string
  at: Date
  id: string
  tookRecommended: boolean
}

const clockMinutes = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

const locusOf = (v: EfficiencyVisitRow): OfferLocus => ({ town: v.town, point: v.lat !== null && v.lng !== null ? { lat: v.lat, lng: v.lng } : null })

/** A day's visits in the order they are driven: by start time; by stop order when a visit has no time and all have an order; else the timed ones first. */
export function driveOrder<V extends Pick<EfficiencyVisitRow, "id" | "startTime" | "stopOrder">>(visits: readonly V[]): V[] {
  const useStops = visits.some((v) => v.startTime === null) && visits.every((v) => v.stopOrder !== null)
  return [...visits].sort((a, b) =>
    (useStops ? a.stopOrder! - b.stopOrder! : (a.startTime ?? "99:99").localeCompare(b.startTime ?? "99:99") || (a.stopOrder ?? Infinity) - (b.stopOrder ?? Infinity)) || a.id.localeCompare(b.id),
  )
}

/** Start point, each visit in turn, and back. */
function dayDrive(start: OfferLocus, ordered: readonly EfficiencyVisitRow[]): number {
  const stops = [start, ...ordered.map(locusOf), start]
  return stops.slice(1).reduce((n, to, i) => n + driveMinutes(stops[i]!, to), 0)
}

export function efficiencyFacts(i: {
  visits: readonly EfficiencyVisitRow[]
  people: readonly EfficiencyPersonRow[]
  timeOff: readonly TimeOffSpan[]
  closed: Parameters<typeof closedDaysBetween>[0]
  events: readonly EfficiencyEventRow[]
  today: string
}): EfficiencyFacts {
  const people = new Map(i.people.map((p) => [p.id, p]))
  const byDay = new Map<string, EfficiencyVisitRow[]>()
  for (const v of i.visits) {
    if (v.day >= i.today) continue
    const key = `${v.day}|${v.personId}`
    const list = byDay.get(key)
    if (list) list.push(v)
    else byDay.set(key, [v])
  }
  const keys = [...byDay.keys()].sort()
  const first = keys[0]?.slice(0, 10) ?? null
  const closed = new Set(first ? closedDaysBetween(i.closed, first, i.today) : [])
  const off = new Map<string, { personId: string; day: string; start: number | null; end: number | null }[]>()
  for (const span of spansOfTimeOff(i.timeOff)) {
    const key = `${span.day}|${span.personId}`
    off.set(key, [...(off.get(key) ?? []), { personId: span.personId, day: span.day, start: span.start ? clockMinutes(span.start) : null, end: span.end ? clockMinutes(span.end) : null }])
  }
  const days = keys.map((key): DayFact => {
    const mine = driveOrder(byDay.get(key)!)
    const { day, personId } = mine[0]!
    const person = people.get(personId)
    const works = person !== undefined && !closed.has(day) && worksOn(person, day)
    return {
      day,
      personId,
      visits: mine.map((v) => ({ minutes: v.durationMinutes ?? defaultMinutes(v.kind), town: v.town })),
      driveMinutes: dayDrive(startOf(person), mine),
      workMinutes: works ? Math.max(0, hoursMinutes(person) - offMinutes(person, off.get(key) ?? [])) : 0,
    }
  })
  const newest = new Map<string, EfficiencyEventRow>()
  for (const e of i.events) {
    if (e.day >= i.today) continue
    const have = newest.get(e.visitId)
    if (!have || e.at > have.at || (e.at.getTime() === have.at.getTime() && e.id > have.id)) newest.set(e.visitId, e)
  }
  const bookings = [...newest.values()].map((e) => ({ day: e.day, tookRecommended: e.tookRecommended })).sort((a, b) => a.day.localeCompare(b.day))
  return { days, bookings, firstDay: first }
}
