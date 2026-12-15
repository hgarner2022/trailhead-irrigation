import type { Opening } from "@/components/blocks/scheduler-panels-types"
import { clockWords } from "@/components/blocks/time-grid-model"
import { recommendedId } from "@/components/blocks/find-a-time-model"
import { shortDay } from "./format"
import { firstNameOf } from "./people"

// The server's offer rule (`schedule.suggest`, src/lib/scheduling/offer.ts) as the Schedule's prototype screen reads it (docs/DESIGN.md, "The live Schedule"). The live page asks for the
// days the rule offers for a visit after it has drawn; this turns the answer into the prototype's own shapes: one `Opening` per offered day (the day's first open start, the person whose
// start it is), the rule's preselected day first, and the one quiet line an Unscheduled row shows. Pure. Nothing here ranks or invents a time: only the server's rule offers one.

/** One offered day, as `schedule.suggest` answers it. */
export interface OfferedDay {
  day: string
  /** the day the rule preselects */
  best: boolean
  /** HH:MM, the day's first open start (least added drive first) */
  start: string
  end: string
  personId: string
  personName: string
  added: number
}

/** The offered days by visit id; a visit with an empty list has no open day in its dates, and one not in it has not been asked about (yet). */
export type OffersByVisit = Readonly<Record<string, readonly OfferedDay[]>>

/** The prototype's openings for a visit's offered days: the rule's day scores 0, the others follow in the rule's order. A person the calendar does not know is left out. */
export function openingsOfOffers(days: readonly OfferedDay[], knownPeople?: readonly { id: string }[]): Opening[] {
  const usable = days.filter((d) => !knownPeople || knownPeople.some((p) => p.id === d.personId))
  // when the rule's own day is not among them (a tech's own starts leave it out) the first day stands in
  const bestDay = (usable.find((d) => d.best) ?? usable[0])?.day
  return usable.map((d, n) => ({
    id: `o-${d.day}-${d.start}-${d.personId}`,
    day: d.day,
    start: d.start,
    end: d.end,
    personId: d.personId,
    personName: d.personName,
    addedMinutes: Math.round(d.added),
    score: d.day === bestDay ? 0 : n + 1 + d.added / 1000,
  }))
}

/** "Suggested: Thu, Nov 26, 9:00 am with Ryan": the one line under an Unscheduled row. */
export function suggestionWords(row: Pick<Opening, "day" | "start" | "personName">): string {
  const [h, m] = row.start.split(":").map(Number) as [number, number]
  return `Suggested: ${shortDay(row.day)}, ${clockWords(h * 60 + m)} with ${firstNameOf(row.personName) ?? row.personName}`
}

/** "Recommended: Tue, May 4 at 9:30 am · Ryan": the same line in the word the Schedule dialog uses for the best time (the Unscheduled worklist, design of Dec 15 2026; the live row still says Suggested). */
export function recommendedWords(row: Pick<Opening, "day" | "start" | "personName">): string {
  const [h, m] = row.start.split(":").map(Number) as [number, number]
  return `Recommended: ${shortDay(row.day)} at ${clockWords(h * 60 + m)} · ${firstNameOf(row.personName) ?? row.personName}`
}

/** The suggestion for a visit: the rule's preselected day, else nothing (not asked about yet, or no open day in its dates). */
export function suggestionOfOffers(days: readonly OfferedDay[] | undefined, knownPeople?: readonly { id: string }[]): { rowId: string; words: string } | null {
  if (!days?.length) return null
  const rows = openingsOfOffers(days, knownPeople)
  const row = rows.find((r) => r.id === recommendedId(rows))
  return row ? { rowId: row.id, words: suggestionWords(row) } : null
}
