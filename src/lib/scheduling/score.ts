/**
 * The one score of docs/plans/2026-11-25-scheduler-design.md section 2.2, pure. Every candidate slot gets one number and lower is better:
 * it mixes how soon the day is with how much driving the slot adds. The constants are plain code, changed here and nowhere else (they are
 * not settings).
 *
 *   score = DAY_COST x openDayIndex + DRIVE_COST x addedMinutes + EARLY_COST x startIndex
 */

/** One open working day later costs as much as this many minutes of added driving. */
export const DAY_COST = 6
/** One added minute of driving. */
export const DRIVE_COST = 1
/** Breaks a tie toward the earlier start: this much for each half hour into the person's day. */
export const EARLY_COST = 0.01
/** A repair weighs soonness more: a broken head waits a day only if it saves this many minutes. Replaces DAY_COST for a repair. */
export const REPAIR_DAY_COST = 20

export interface ScoreFacts {
  /** open working days before this slot's day: 0 for the soonest open day, 1 for the next open day (a weekend or a closed day counts nothing) */
  openDayIndex: number
  /** minutes of driving this slot adds to the person's day */
  addedMinutes: number
  /** half hours from the start of the person's day to the slot's start */
  startIndex: number
  /** a repair weighs the day at REPAIR_DAY_COST */
  repair?: boolean
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000

/** The score of one candidate slot; lower is better. Rounded to three places so a sum never shows floating dust. */
export function scoreSlot(f: ScoreFacts): number {
  return round3((f.repair ? REPAIR_DAY_COST : DAY_COST) * f.openDayIndex + DRIVE_COST * f.addedMinutes + EARLY_COST * f.startIndex)
}

/** The half-hour index of a start inside a person's day ("HH:MM" against their first hour). */
export function startIndexOf(start: string, dayStart: string, gridMinutes = 30): number {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  return Math.max(0, Math.round((m(start) - m(dayStart)) / gridMinutes))
}
