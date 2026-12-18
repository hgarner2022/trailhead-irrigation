import type { Person, Town } from "@/lib/admin/types"
import { recommendedWords } from "@/lib/admin/schedule-offers"
import type { JobPreference, Opening } from "@/components/blocks/scheduler-panels-types"
import { recommendedId } from "@/components/blocks/find-a-time-model"
import type { BestTimes } from "@/components/blocks/best-times"
import { dayOpenings, openingsFor } from "./schedule-prototype-find"
import { windowLines } from "./schedule-window"
import { placementProblems, type ProtoJob, type ProtoState } from "./schedule-prototype-model"

// The best times for one job over the calendar as it stands (the product's offer rule in `schedule-engine.ts`, dressed for the Schedule dialog): the clear openings ranked by the
// dialog, each with the engine's reason line and the minutes of driving it adds, the ones that break a rule, the day's booked stops, one chosen day's own openings, and the words
// of what a chosen place breaks. Pure.

export interface BestInput { /** the live Schedule: the id the server's offers are kept under (a job with no day, or a visit being edited) */ offerId?: string; /** Edit: the visit's own place, the dialog opens on it */ current?: BestTimes["current"]; state: Pick<ProtoState, "visits" | "timeOff"> & Partial<Pick<ProtoState, "meta">>; people: readonly Person[]; today: string; town: Town; minutes: number; kind?: string; point?: { lat: number; lng: number } | null; /** the visit being moved: its own place does not count */ excludeId?: string; initialPickId?: string; currentDay?: string; dates?: { bookableFrom?: string | null; bookableTo?: string | null }
  /** a Season Pass visit's Preference: the ranked times are days inside it (every open day when it has none left), and a day outside it carries a quiet note */
  prefer?: Pick<JobPreference, "label" | "from" | "to">
  /** the note for a day outside the service's dates (the walkthrough's Settings, Services); the live page has none until the dates reach the Schedule */
  outside?: (kind: string, day: string) => string | null
  /** the saved closed days before a visit (Settings › Services, "Changes online"); absent reads the default */
  cutoffDays?: number }

export function bestTimesFor(i: BestInput): BestTimes {
  const state = { visits: i.state.visits.filter((b) => b.id !== i.excludeId), timeOff: i.state.timeOff, meta: i.state.meta }
  const find = { state: i.state, people: i.people, town: i.town, point: i.point, minutes: i.minutes, kind: i.kind, today: i.today, excludeId: i.excludeId, dates: i.dates }
  // the Preference's days as the engine's own dates ("MM-DD"), for the ranked list only: any day may still be picked under Another day
  const inside = i.prefer ? openingsFor({ ...find, dates: { bookableFrom: i.prefer.from.slice(5), bookableTo: i.prefer.to.slice(5) } }) : null
  const found = inside?.openings.length ? inside : openingsFor(find)
  // when the Preference has no open time the dialog says so once, at the top; the note under the times would only repeat it
  const off = (day: string) => (i.prefer && inside?.openings.length && (day < i.prefer.from || day > i.prefer.to) ? [outsidePreference()] : [])
  const nameOf = (id: string) => i.people.find((p) => p.id === id)?.name ?? id
  const idOf = (name: string) => i.people.find((p) => p.name === name)?.id ?? name
  return {
    today: i.today,
    people: i.people.map((p) => p.name),
    rows: found.openings,
    forced: found.forced,
    preferFull: Boolean(inside && !inside.openings.length),
    initialPickId: i.initialPickId,
    currentDay: i.currentDay,
    current: i.current,
    stopsOf: (iso) => state.visits.filter((b) => b.day === iso && b.start !== null).map((b) => ({ start: b.start!, minutes: b.minutes, name: b.name, town: b.town, person: nameOf(b.personId) })),
    dayRows: (iso) => { const d = dayOpenings(find, iso); return { rows: d.openings, forced: d.forced } },
    notes: (day) => { const n = i.kind && i.outside ? i.outside(i.kind, day) : null; return [...off(day), ...(n && !i.dates ? [n] : []), ...windowLines(i.today, { old: i.currentDay, next: day }, i.cutoffDays)] },
    problems: ({ day, person, start }) => placementProblems(state, i.people, { id: i.excludeId ?? "new", day, personId: idOf(person), start, minutes: i.minutes, town: i.town, kind: i.kind, point: i.point, driving: false }),
  }
}

/** What a day outside the customer's Preference says under the times, quietly; it stops nothing. */
export const outsidePreference = () => "Outside the preference."
/** What the dialog says under the Preference when none of its days has an open time. */
export const PREFERENCE_FULL = "No open time in the preference."

/** The one line an Unscheduled row shows for its job: "Recommended: Thu, Nov 26 at 9:00 am · Ryan", with the opening it names. Null when nothing is open. */
export function suggestionFor(job: Pick<ProtoJob, "town" | "minutes" | "kind" | "lat" | "lng">, i: Omit<BestInput, "town" | "minutes" | "kind" | "point">): { rowId: string; words: string; row: Opening } | null {
  const best = bestTimesFor({ ...i, town: job.town, minutes: job.minutes, kind: job.kind, point: typeof job.lat === "number" && typeof job.lng === "number" ? { lat: job.lat, lng: job.lng } : null })
  // a Preference with no open day gets no Recommended time on its row: a time outside what the customer asked for is the person's call, in the dialog
  const row = best.preferFull ? undefined : best.rows.find((r) => r.id === recommendedId(best.rows))
  if (!row) return null
  return { rowId: row.id, words: recommendedWords(row), row }
}
