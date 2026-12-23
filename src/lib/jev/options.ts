import { weekdayOf } from "@/lib/scheduling/calendar"

// What Jev reads about a time, and the times Jev has been shown. Every record is named by a short made-up label ("T3", "P1", "V2"): no id, name, street, phone, email, card, gate code or note is ever in it.

/** A time the engine said is open. */
export interface OpenTime {
  day: string
  start: string
  end: string
  personId: string
  personName: string
  added: number
}

/** Labels handed out in the order things are met, the same label for the same thing. */
export function labels(prefix: string) {
  const byId = new Map<string, string>()
  return {
    of(id: string): string {
      const label = byId.get(id) ?? `${prefix}${byId.size + 1}`
      byId.set(id, label)
      return label
    },
    idOf: (label: string): string | undefined => [...byId].find(([, l]) => l === label)?.[0],
  }
}

/** The times the engine's answers held in this run. A label that is not here was never offered, so it cannot be proposed. */
export function shownTimes<T extends OpenTime>() {
  const times = labels("T")
  const people = labels("P")
  const byKey = new Map<string, { time: T; scope: string }>()
  return {
    /** the row as Jev reads it; `scope` is the visit it is for */
    show(scope: string, time: T, more: Record<string, unknown> = {}) {
      const key = `${scope}|${time.day}|${time.start}|${time.personId}`
      byKey.set(key, { time, scope })
      return { time: times.of(key), day: time.day, weekday: weekdayOf(time.day), start: time.start, end: time.end, person: people.of(time.personId), added_drive_minutes: Math.round(time.added), ...more }
    },
    get(label: string): { time: T; scope: string } | undefined {
      const key = times.idOf(label)
      return key === undefined ? undefined : byKey.get(key)
    },
  }
}

export const REASON_MAX = 160

/** Jev's one line of why, kept only when it is short, one line, and every number in it is one of the time's own. Jev does no arithmetic, so any other number is a guess. */
export function reasonOf(raw: string, time: OpenTime): string | null {
  const reason = raw.trim()
  if (!reason || reason.length > REASON_MAX || /[\n\r<>@]/.test(reason)) return null
  const hour = (hhmm: string) => Number(hhmm.slice(0, 2))
  const own = new Set([...`${time.day} ${time.start} ${time.end}`.matchAll(/\d+/g)].map((m) => Number(m[0])))
  for (const t of [time.start, time.end]) own.add(hour(t) % 12 || 12)
  own.add(Math.round(time.added))
  return [...reason.matchAll(/\d+/g)].every((m) => own.has(Number(m[0]))) ? reason : null
}
