/**
 * How full a day is, for the Schedule's day headers (docs/plans/2026-11-18-admin-holistic-design.md, 5.2): the stops in it, the
 * time still open and the towns already in it, so Ryan sees the day filling by neighbourhood. Derived on read from the visits and
 * the people; nothing is stored. Open time is the hours of each person who works the day (their own, 09:00 to 17:00 when none
 * are saved) less the minutes the day's visits take. Pure.
 */
import type { Person, Town, Visit } from "./types"
import { dayVisits, worksOn } from "./calendar"
import { defaultMinutes } from "@/lib/scheduling/types"
import { hoursMinutes, hoursOf } from "./people"

/** The length of the default working day in minutes: 9 to 5, what a person with no saved hours works. */
export const DEFAULT_DAY_MINUTES = 8 * 60

export interface DayFill {
  stops: number
  /** how many people work the day */
  working: number
  /** working minutes still unbooked, over everyone who works the day */
  openMinutes: number
  /** the towns already in the day, the most stops first */
  towns: { town: Town; count: number }[]
}

/** One person's time off on a day, as the calendar draws it: minutes from midnight, both null for the whole day. */
export interface DayOff {
  personId: string
  day: string
  start: number | null
  end: number | null
}

const clockMinutes = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** The minutes of a person's working day that their time off takes (overlapping spans counted once; the whole day takes all of it). */
function offMinutes(p: Pick<Person, "hoursStart" | "hoursEnd">, spans: readonly DayOff[]): number {
  const { start, end } = hoursOf(p)
  const open = clockMinutes(start)
  const close = clockMinutes(end)
  if (spans.some((o) => o.start === null || o.end === null)) return Math.max(0, close - open)
  let total = 0
  let reach = open
  for (const o of [...spans].sort((a, b) => a.start! - b.start!)) {
    const from = Math.max(o.start!, reach, open)
    const to = Math.min(o.end!, close)
    if (to > from) {
      total += to - from
      reach = to
    }
  }
  return total
}

export function dayFill(visits: Visit[], day: string, people: (Pick<Person, "workingDays" | "seasonStart" | "seasonEnd" | "hoursStart" | "hoursEnd"> & { id?: string })[], timeZone: string, timeOff: readonly DayOff[] = []): DayFill {
  const stops = dayVisits(visits, day, undefined, timeZone)
  const present = people.filter((p) => worksOn(p, day) && (!p.seasonStart || day >= p.seasonStart.slice(0, 10)) && (!p.seasonEnd || day <= p.seasonEnd.slice(0, 10)))
  const working = present.length
  // a person's time off on the day is hours they cannot be booked: it comes off their open time
  const available = present.reduce((n, p) => n + Math.max(0, hoursMinutes(p) - offMinutes(p, timeOff.filter((o) => o.day === day && o.personId === p.id))), 0)
  const booked = stops.reduce((n, v) => n + (v.minutes ?? defaultMinutes(v.kind)), 0)
  const counts = new Map<Town, number>()
  for (const v of stops) counts.set(v.town, (counts.get(v.town) ?? 0) + 1)
  const towns = [...counts].map(([town, count]) => ({ town, count })).sort((a, b) => b.count - a.count || a.town.localeCompare(b.town))
  return { stops: stops.length, working, openMinutes: Math.max(0, available - booked), towns }
}

/** "3 h", "45 min", "3 h 30 min". */
export function hoursWords(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ") || "0 min"
}

/** "Erie 3, Lafayette 2"; empty for an empty day. */
export const townsWords = (fill: DayFill): string => fill.towns.map((t) => `${t.town} ${t.count}`).join(", ")
