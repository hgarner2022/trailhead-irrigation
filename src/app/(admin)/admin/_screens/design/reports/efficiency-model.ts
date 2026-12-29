import { inRange, type DateRange } from "@/components/blocks/date-range"

// The pure model of the efficiency report, a PROTOTYPE (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 4; nothing is wired). It turns two lists into the
// figures: a person's days with their visits, and the times customers booked. A later reader in `src/lib/reports/` answers the same two lists from the database:
// days from `visit` (person, day, minutes, town) and the person's hours less time off, with driving worked out from the property points; bookings from the
// `recommended` and `tookRecommended` fields of the `visit.scheduled` and `visit.moved` events. Every figure is a sum over a sum, so a week, the total row and
// the tiles can never disagree. Only days before today count, and only days with a visit.

/** one person's one day */
export interface DayFact {
  /** "2027-10-04" */
  day: string
  personId: string
  visits: readonly { minutes: number; town: string }[]
  /** planned driving for the whole day, in minutes */
  driveMinutes: number
  /** the person's working hours that day, less time off, in minutes */
  workMinutes: number
}

/** a time a customer booked or changed to, where what was recommended was recorded (a booking with no record is left out) */
export interface BookingFact {
  /** the day of the visit */
  day: string
  tookRecommended: boolean
}

export interface Figures {
  visits: number
  /** person-days that had a visit */
  days: number
  /** to one decimal; null when there is no day */
  visitsPerDay: number | null
  /** whole minutes; null when there is no visit */
  drivePerVisit: number | null
  /** whole percent of the working hours spent at visits; null when there are no working hours */
  onSite: number | null
  booked: number
  took: number
  /** whole percent; null when no booking has a record */
  takenShare: number | null
  /** days whose visits were all in one town */
  oneTownDays: number
}

export interface WeekFigures extends Figures {
  /** the week's Monday */
  week: string
  /** the week holds today, so it is not over */
  soFar: boolean
}

export function mondayOf(day: string): string {
  const date = new Date(`${day}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return date.toISOString().slice(0, 10)
}

export function figuresOf(days: readonly DayFact[], bookings: readonly BookingFact[]): Figures {
  const worked = days.filter((d) => d.visits.length > 0)
  let visits = 0
  let visitMinutes = 0
  let drive = 0
  let work = 0
  for (const d of worked) {
    visits += d.visits.length
    visitMinutes += d.visits.reduce((n, v) => n + v.minutes, 0)
    drive += d.driveMinutes
    work += d.workMinutes
  }
  const took = bookings.filter((b) => b.tookRecommended).length
  return {
    visits,
    days: worked.length,
    visitsPerDay: worked.length ? Math.round((visits / worked.length) * 10) / 10 : null,
    drivePerVisit: visits ? Math.round(drive / visits) : null,
    onSite: work ? Math.round((visitMinutes / work) * 100) : null,
    booked: bookings.length,
    took,
    takenShare: bookings.length ? Math.round((took / bookings.length) * 100) : null,
    oneTownDays: worked.filter((d) => new Set(d.visits.map((v) => v.town)).size === 1).length,
  }
}

/** The days and bookings the report counts: inside the range and before today. */
export function counted<T extends { day: string }>(facts: readonly T[], range: DateRange, today: string): T[] {
  return facts.filter((f) => f.day < today && inRange(f.day, range))
}

/** One row a week that has a day with a visit, newest first. */
export function weekRows(days: readonly DayFact[], bookings: readonly BookingFact[], range: DateRange, today: string): WeekFigures[] {
  const inDays = counted(days, range, today).filter((d) => d.visits.length > 0)
  const inBookings = counted(bookings, range, today)
  const weeks = [...new Set(inDays.map((d) => mondayOf(d.day)))].sort().reverse()
  return weeks.map((week) => ({
    week,
    soFar: week === mondayOf(today),
    ...figuresOf(inDays.filter((d) => mondayOf(d.day) === week), inBookings.filter((b) => mondayOf(b.day) === week)),
  }))
}
