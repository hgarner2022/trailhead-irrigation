import type { Opening } from "@/components/blocks/scheduler-panels-types"
import type { FindQuery } from "./find-times"
import type { OffersByVisit } from "./schedule-offers"

// Jev on the office's screens (docs/JEV.md): which of the engine's open times carries Recommended. Everything here is a mark on a time the engine already answered; pressing a button is still the person's.
// Any failure is no pick, and the engine's own mark stays.

export interface JevPick {
  day: string
  start: string
  end: string
  personId: string
  personName: string
  added: number
}
export type JevTime = JevPick & { id: string }
export type JevDay = JevPick & { visitId: string }

export type AskJevTime = (query: FindQuery) => Promise<JevTime | null>
export type AskJevDays = (visitIds: string[]) => Promise<JevDay[]>

async function ask<T>(body: Record<string, unknown>): Promise<T | null> {
  try {
    const res = await fetch("/api/admin/jev", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    return res.ok ? ((await res.json()) as T) : null
  } catch {
    return null
  }
}

export const askJevTime: AskJevTime = async (query) => (await ask<{ pick: JevTime | null }>({ ask: "time", ...query }))?.pick ?? null

/** The most visits one question may name (`MAX_JEV_VISITS` in the handler). */
export const JEV_VISITS = 20
export const askJevDays: AskJevDays = async (visitIds) => (await ask<{ picks: JevDay[] }>({ ask: "days", visitIds: visitIds.slice(0, JEV_VISITS) }))?.picks ?? []

/** New job's rows with Jev's time among them: one Jev found past the short list joins it, after the listed ones. */
export function withJevTime(rows: readonly Opening[], pick: JevTime | null): readonly Opening[] {
  if (!pick || rows.some((r) => r.id === pick.id)) return rows
  const last = Math.max(0, ...rows.map((r) => r.score))
  return [...rows, { id: pick.id, day: pick.day, start: pick.start, end: pick.end, personId: pick.personId, personName: pick.personName, addedMinutes: Math.round(pick.added), score: last + 1 }]
}

/** Minutes kept clear between two recommended times, as `schedule.suggest` keeps. */
const PAD = 15
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
type Place = Pick<JevPick, "day" | "start" | "end" | "personId">
const clash = (a: Place, b: Place) => a.personId === b.personId && a.day === b.day && minutesOf(a.start) < minutesOf(b.end) + PAD && minutesOf(b.start) < minutesOf(a.end) + PAD

/**
 * The offers with Jev's day as each visit's recommended one. A pick is dropped when the engine no longer offers it (the list was read again) or when it is another row's recommended time (Jev is asked
 * about some of the rows, and two rows never recommend the same time).
 */
export function withJevDays(offers: OffersByVisit, picks: readonly JevDay[]): OffersByVisit {
  const out: Record<string, OffersByVisit[string]> = { ...offers }
  for (const p of picks) {
    const days = offers[p.visitId]
    if (!days?.some((d) => d.day === p.day && d.start === p.start && d.personId === p.personId)) continue
    if (Object.entries(out).some(([id, other]) => id !== p.visitId && other.some((d) => d.best && clash(d, p)))) continue
    out[p.visitId] = days.map((d) => ({ ...d, best: d.day === p.day }))
  }
  return out
}
