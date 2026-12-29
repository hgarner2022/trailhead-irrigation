import { inRange, type DateRange } from "@/components/blocks/date-range"
import type { BookingFact, DayFact } from "@/lib/reports/efficiency-facts"

export type { BookingFact, DayFact }

// The pure model of the Efficiency report (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 4). It turns two lists into the figures: a person's
// days with their visits, and the times customers booked, both read from the database by `efficiencyFacts` (`src/lib/reports/`). Every figure is a sum over
// a sum, so a week, the total row and the tiles can never disagree. Only days before today count, and only days with a visit.
// Time at visits counts only days with working time left (not a day off, a weekday not worked or a closed day), and a day never counts more time at visits
// than it had to work, so it is never over 100 percent or a division by nothing.

export interface Figures {
  visits: number
  /** person-days that had a visit */
  days: number
  /** to one decimal; null when there is no day */
  visitsPerDay: number | null
  /** whole minutes; null when there is no visit */
  drivePerVisit: number | null
  /** whole percent of the working hours spent at visits, 0 to 100; null when there are no working hours */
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
  let atVisits = 0
  let drive = 0
  let work = 0
  for (const d of worked) {
    visits += d.visits.length
    if (d.workMinutes > 0) atVisits += Math.min(d.workMinutes, d.visits.reduce((n, v) => n + v.minutes, 0))
    drive += d.driveMinutes
    work += d.workMinutes
  }
  const took = bookings.filter((b) => b.tookRecommended).length
  return {
    visits,
    days: worked.length,
    visitsPerDay: worked.length ? Math.round((visits / worked.length) * 10) / 10 : null,
    drivePerVisit: visits ? Math.round(drive / visits) : null,
    onSite: work ? Math.round((atVisits / work) * 100) : null,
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
