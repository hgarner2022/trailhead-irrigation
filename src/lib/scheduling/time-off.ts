import { addDays, zonedToUtc } from "@/lib/admin/calendar"
import type { BlockedSpan } from "./offer"
import { TIME_ZONE, type BusyBlock } from "./types"

// A person's time off as the scheduler reads it (docs/plans/2026-11-25-scheduler-design.md, 6.1 and 7.9). Pure. Whole days when both times are null,
// else the hours on every day of the span. The same row becomes the offer rule's `BlockedSpan` and, for the callers that still read busy instants
// (the scheduler run, the slots, a visit's capacity), a `BusyBlock` like a Jobber calendar's.

export interface TimeOffSpan {
  personId: string
  fromDay: string
  toDay: string
  /** "HH:MM"; both null for whole days */
  startTime: string | null
  endTime: string | null
}

const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** The days a span touches, at most 62 so a typo never makes a long list. */
export function daysOf(span: Pick<TimeOffSpan, "fromDay" | "toDay">): string[] {
  const out: string[] = []
  for (let d = span.fromDay; d <= span.toDay && out.length < 62; d = addDays(d, 1)) out.push(d)
  return out
}

/** One blocked span per day: no start and no end for a whole day, the hours otherwise. */
export function spansOfTimeOff(rows: readonly TimeOffSpan[]): BlockedSpan[] {
  return rows.flatMap((r) => daysOf(r).map((day) => ({ personId: r.personId, day, start: r.startTime, end: r.endTime, off: true })))
}

/** Busy instants, one per day: midnight to midnight for a whole day (Mountain), the hours otherwise. */
export function blocksOfTimeOff(rows: readonly TimeOffSpan[], title = "Time off"): BusyBlock[] {
  return rows.flatMap((r) =>
    daysOf(r).map((day) => {
      const [y, m, d] = day.split("-").map(Number) as [number, number, number]
      const from = r.startTime && r.endTime ? minutesOf(r.startTime) : 0
      const to = r.startTime && r.endTime ? minutesOf(r.endTime) : 24 * 60
      return {
        personId: r.personId,
        startAt: zonedToUtc(y, m, d, Math.floor(from / 60), from % 60, 0, TIME_ZONE).toISOString(),
        endAt: zonedToUtc(y, m, d, Math.floor(to / 60), to % 60, 0, TIME_ZONE).toISOString(),
        title,
      }
    }),
  )
}

/** Whether a visit that starts at `start` (minutes) and runs `minutes` is inside the time off on its day. A visit with no time is inside only a whole day off. */
export function insideTimeOff(span: Pick<TimeOffSpan, "startTime" | "endTime">, start: number | null, minutes: number): boolean {
  if (!span.startTime || !span.endTime) return true
  if (start === null) return false
  return start < minutesOf(span.endTime) && start + minutes > minutesOf(span.startTime)
}
