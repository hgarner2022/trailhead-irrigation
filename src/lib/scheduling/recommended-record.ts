import { lowestScore } from "./offer"

// What the engine recommended when a time was booked, and whether it was taken: two staff-only fields on the event that records the scheduling
// (`visit.scheduled`, `visit.moved`), read from the offers the handler already holds. Pure.

export interface RecommendedRecord {
  recommended: { day: string; start: string } | null
  tookRecommended: boolean
}

interface OfferedDay {
  day: string
  slots: readonly { score: number; start: string; personId: string; recommended?: boolean }[]
}

/** The one time marked `recommended` among the days on offer, else the one the engine would mark (the lowest score); null when nothing was on offer. */
export function recommendedOf(days: readonly OfferedDay[]): { day: string; start: string } | null {
  const rows = days.flatMap((o) => o.slots.map((slot) => ({ day: o.day, slot })))
  const pick = rows.find((r) => r.slot.recommended) ?? lowestScore(rows)
  return pick ? { day: pick.day, start: pick.slot.start } : null
}

/** `taken` with no start is a day booked without a time: never the recommended time. */
export function recommendedRecord(recommended: { day: string; start: string } | null, taken: { day: string; start?: string | null }): RecommendedRecord {
  return { recommended, tookRecommended: Boolean(recommended && recommended.day === taken.day && recommended.start === taken.start) }
}
