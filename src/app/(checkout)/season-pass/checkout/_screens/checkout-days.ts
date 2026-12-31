/**
 * The "Your days" step's data, pure: the days the server offers for each visit, the day the customer holds for each, and the
 * words for a day and its window. The first offer is preselected, so Continue with nothing touched gives good dates.
 */
import { longDay } from "@/lib/admin/format"
import { clock12 } from "@/lib/booking/day-time"
import { nextVisitPlan } from "@/lib/booking/pass-visits"
import { visitsOnSale } from "@/lib/season-pass"
import type { SeasonTiming } from "@/lib/settings/season-windows"

export type DayKind = "turn-on" | "inspection" | "blowout"

/**
 * One offered day: the day, the person behind it, the start of the best open time and that start in words ("8:00 am", `timeText`), and every start still open that day for that person (`times`, "HH:MM",
 * from `schedule.offerDays`' `offers[].slots`). A visit whose window is open or near is booked on a day AND a time the customer taps; a time is never told later (Hannah, Dec 3 2026).
 */
export interface DayOffer {
  day: string
  personId: string
  start: string
  window: string
  times?: readonly string[]
}

/** What the server offered per visit; a visit with no entry (or none open) gets its day from Ryan. */
export type Offers = Partial<Record<DayKind, DayOffer[]>>

/** The day the customer holds for one visit. */
export interface DayChoice extends DayOffer {
  kind: DayKind
  /** the customer tapped a time: `start` is theirs. False (or absent) on a day that is only selected, where `start` is the engine's offer and nothing is promised. */
  picked?: boolean
}

export const DAY_KINDS: readonly DayKind[] = ["turn-on", "inspection", "blowout"]

/** "Tuesday, May 5": the day as it is written on a card and in the done step (`longDay`). */
export const dayWords = longDay

/** The heading over each visit's three cards. */
export const DAY_HEADINGS: Record<DayKind, string> = { "turn-on": "Your spring turn-on", inspection: "Your mid-season inspection", blowout: "Your fall blowout" }

const same = (a: DayOffer, b: DayOffer) => a.day === b.day && a.personId === b.personId

/**
 * The visits of the pass that take a day AND a time now: the rule of the booking form's pass path (`nextVisitPlan`, docs/plans/2026-12-01-pass-timing-rule.md), a visit whose window is open or within the
 * two-week line. Every other visit takes only a timing preference (Early season, Our recommended, Late season) and is given its day and time about two weeks before.
 */
export function exactKindsOf(inspection: boolean, today: string, timing?: SeasonTiming): DayKind[] {
  return visitsOnSale(inspection, today, undefined, timing).map((v) => v.key as DayKind).filter((k) => nextVisitPlan(k, today, timing).mode === "exact")
}

/**
 * The days held after a fresh set of offers: a day (and time) the customer already chose stays when it is still offered; every other visit that takes a day takes the soonest offer, selected, its time
 * not yet tapped. A visit that takes only a preference, or has no offers, holds nothing.
 */
export function choicesAfterOffer(offers: Offers, held: readonly DayChoice[], exact: readonly DayKind[] = DAY_KINDS): DayChoice[] {
  return DAY_KINDS.flatMap((kind) => {
    if (!exact.includes(kind)) return []
    const list = offers[kind] ?? []
    const keep = held.find((h) => h.kind === kind && list.some((o) => same(o, h) && (h.start === o.start || !h.picked || o.times?.includes(h.start))))
    if (keep) return [keep]
    const pick = list[0]
    return pick ? [{ kind, day: pick.day, personId: pick.personId, start: pick.start, window: pick.window, ...(pick.times ? { times: pick.times } : {}) }] : []
  })
}

/** The held days with one visit's choice replaced; with a `start` the customer tapped that time (`picked`), without one the day is only selected. */
export const withChoice = (held: readonly DayChoice[], offer: DayOffer, kind: DayKind, start?: string): DayChoice[] => [
  ...held.filter((h) => h.kind !== kind),
  { kind, ...offer, ...(start ? { start, window: clockWords(start), picked: true } : {}) },
]

/** "8:00 am" from "08:00": the same words `timeText` gives on the server. */
export const clockWords = clock12

/**
 * Whether every visit that takes a day and has offers holds one the customer finished: a day with times needs its time tapped (the soonest day is selected for them, a time never is). A visit with no offers, or one that
 * takes only a preference, needs nothing here.
 */
export const daysComplete = (offers: Offers | null, held: readonly DayChoice[], exact: readonly DayKind[] = DAY_KINDS): boolean =>
  offers !== null && DAY_KINDS.every((kind) => {
    if (!exact.includes(kind) || (offers[kind]?.length ?? 0) === 0) return true
    const h = held.find((x) => x.kind === kind)
    return Boolean(h) && (h!.picked === true || !offers[kind]!.some((o) => o.times && o.times.length > 0))
  })

const nextWeekday = (iso: string, weekday: number): string => {
  const d = new Date(`${iso}T12:00:00Z`)
  while (d.getUTCDay() !== weekday) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** Stand-in offers for the stories and the unwired prototype, in the shape the server gives: early, middle and late in each window. */
export function fixtureOffers(season: number, kinds: readonly DayKind[]): Offers {
  const TIMES = ["08:00", "08:30", "09:30", "10:00", "11:00", "13:00", "14:30"]
  const make = (picks: [string, number][]) => picks.map(([from, weekday], i) => ({ day: nextWeekday(from, weekday), personId: "person_truck-1", start: "08:00", window: "8:00 am", times: TIMES.filter((_, t) => (t + i) % 5 !== 4) }))
  const all: Offers = {
    "turn-on": make([[`${season}-05-04`, 2], [`${season}-05-17`, 4], [`${season}-05-24`, 2]]),
    inspection: make([[`${season}-07-06`, 3], [`${season}-07-15`, 2], [`${season}-07-27`, 4]]),
    blowout: make([[`${season}-10-05`, 2], [`${season}-10-14`, 4], [`${season}-10-26`, 2]]),
  }
  return Object.fromEntries(kinds.map((k) => [k, all[k]])) as Offers
}
