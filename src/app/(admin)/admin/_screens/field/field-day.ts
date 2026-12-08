// The phone app's default for a new day (Hannah, Dec 3 2026: a day comes with a time; "Any time" is never the default for a visit): the soonest open day, which is tomorrow (the offer rule's earliest), and its first open start,
// the start of the person's day (09:00 when the person has no hours, as `hoursOf` reads it). A day that is the visit's own is skipped. Pure. The office's dialogs keep their own defaults.
import { OFFICE_STARTS } from "@/lib/booking/day-time"
import { hoursOf } from "@/lib/admin/people"
import type { Person } from "@/lib/admin/types"

const plus = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

export function soonestPick(today: string, current?: string | null, person?: Pick<Person, "hoursStart" | "hoursEnd">): { day: string; start: string } {
  let day = plus(today, 1)
  if (current && day === current) day = plus(day, 1)
  const from = person ? hoursOf(person as Person).start : "09:00"
  const start = OFFICE_STARTS.find((s) => s.start >= from)?.start ?? OFFICE_STARTS[0]!.start
  return { day, start }
}
