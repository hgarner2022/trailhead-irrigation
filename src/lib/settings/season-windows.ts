// THE ONE READER of the Season Pass's season dates and timing numbers (Hannah, Dec 1 2026: "this should always be backend data, not hard coded"). Pure, no secrets.
//
// Where each value comes from, first that has it:
//   a visit's window    the service's own bookable dates ("MM-DD", Settings › Services: `bookable_from` and `bookable_to` on the turn-on, inspection and blowout), else the scheduler's
//                       older copy `settings.windows.<kind>` (kept in step by migration 0024's logic), else the seed (`defaultWindows`);
//   recommended span    `settings.seasonPass.recommendedFrom` and `recommendedTo` (the turn-on's "Our recommended"), else the seed; the blowout's is `blowoutRecommendedFrom` and `To` there, else the seed;
//   nextSeasonFrom      `settings.seasonPass.nextSeasonFrom`: the day a pass starts to be sold for next season, else the seed;
//   exactWithinDays     `settings.seasonPass.exactWithinDays`, else the seed.
// Everything that decides behaviour (the pass plan, the booking form, Add inspection, the scheduler's preferred range, the month words) takes the result as an input. The seed is data for an
// empty database and for Storybook; season-literals.test.ts fails when a season date is written anywhere else in src.
import type { SeasonPassSettings } from "@/lib/admin/types"
import { isMonthDay } from "@/lib/services-window"
import { DEFAULT_BLOWOUT_RECOMMENDED, DEFAULT_NEXT_SEASON_FROM, DEFAULT_SEASON_PASS, defaultWindows } from "./defaults"

export type SeasonKind = "turn-on" | "inspection" | "blowout"
export const SEASON_KINDS: readonly SeasonKind[] = ["turn-on", "inspection", "blowout"]

/** A window as month and day, repeating every year. */
export interface MonthDaySpan {
  opens: string
  closes: string
}

export interface SeasonTiming {
  windows: Record<SeasonKind, MonthDaySpan>
  /** the part of a window we recommend, for the kinds that have one; a kind with none splits its window in thirds */
  recommended: Partial<Record<SeasonKind, { from: string; to: string }>>
  /** a visit whose window is open now or opens within this many days takes an exact day */
  exactWithinDays: number
  /** from this day (MM-DD) a pass is sold for next season */
  nextSeasonFrom: string
}

export interface SeasonSource {
  /** catalogue services: a row or entry names its season by `kind` (a service row) or `window` (a booking entry), and carries its bookable dates */
  services?: readonly { kind?: string; window?: string; bookableFrom?: string | null; bookableTo?: string | null }[]
  /** `settings.windows`: whole dates, only their month-days are read */
  windows?: readonly { kind: string; opensOn: string; closesOn: string }[]
  seasonPass?: Partial<SeasonPassSettings> | null
}

const isKind = (k: string | undefined): k is SeasonKind => k === "turn-on" || k === "inspection" || k === "blowout"
const monthDay = (iso: string) => iso.slice(5, 10)

/** The seed windows as month-days: the last fallback of every kind. */
const SEED = Object.fromEntries(defaultWindows(2000).map((w) => [w.kind, { opens: monthDay(w.opensOn), closes: monthDay(w.closesOn) }])) as Record<SeasonKind, MonthDaySpan>

/** The saved timing numbers with the seed filled in for what is missing or not a real value. */
export function seasonPassOf(saved?: Partial<SeasonPassSettings> | null): Required<SeasonPassSettings> {
  const days = saved?.exactWithinDays
  // the blowout's span is one value: half of it, or an end before its start, is not a span
  const [from, to] = [saved?.blowoutRecommendedFrom, saved?.blowoutRecommendedTo]
  const blowout = from && to && isMonthDay(from) && isMonthDay(to) && from < to ? { from, to } : DEFAULT_BLOWOUT_RECOMMENDED
  return {
    exactWithinDays: typeof days === "number" && Number.isInteger(days) && days >= 1 && days <= 60 ? days : DEFAULT_SEASON_PASS.exactWithinDays,
    recommendedFrom: saved?.recommendedFrom && isMonthDay(saved.recommendedFrom) ? saved.recommendedFrom : DEFAULT_SEASON_PASS.recommendedFrom,
    recommendedTo: saved?.recommendedTo && isMonthDay(saved.recommendedTo) ? saved.recommendedTo : DEFAULT_SEASON_PASS.recommendedTo,
    blowoutRecommendedFrom: blowout.from,
    blowoutRecommendedTo: blowout.to,
    nextSeasonFrom: saved?.nextSeasonFrom && isMonthDay(saved.nextSeasonFrom) ? saved.nextSeasonFrom : DEFAULT_NEXT_SEASON_FROM,
  }
}

export function seasonTiming(source: SeasonSource = {}): SeasonTiming {
  const windows = {} as Record<SeasonKind, MonthDaySpan>
  for (const kind of SEASON_KINDS) {
    const service = source.services?.find((s) => (s.kind === kind || s.window === kind) && s.bookableFrom && s.bookableTo)
    const saved = source.windows?.find((w) => w.kind === kind)
    windows[kind] = service ? { opens: service.bookableFrom!, closes: service.bookableTo! } : saved ? { opens: monthDay(saved.opensOn), closes: monthDay(saved.closesOn) } : SEED[kind]
  }
  const pass = seasonPassOf(source.seasonPass)
  return { windows, recommended: { "turn-on": { from: pass.recommendedFrom, to: pass.recommendedTo }, blowout: { from: pass.blowoutRecommendedFrom, to: pass.blowoutRecommendedTo } }, exactWithinDays: pass.exactWithinDays, nextSeasonFrom: pass.nextSeasonFrom }
}

/** What a caller that has no data gets: the seed. Storybook fixtures and the places not yet handed the real windows read this; the real build passes `seasonTiming(...)` of the loaded rows. */
export const DEFAULT_TIMING: SeasonTiming = seasonTiming()

/** "April to May": the months a kind's window spans, read from its dates ("October" for a window inside one month). */
export function windowMonths(kind: SeasonKind, timing: SeasonTiming = DEFAULT_TIMING): string {
  const { opens, closes } = timing.windows[kind]
  const name = (md: string) => MONTHS[Number(md.slice(0, 2)) - 1]!
  return name(opens) === name(closes) ? name(opens) : `${name(opens)} to ${name(closes)}`
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
/**
 * The month a kind's window is known by ("May", "October"), for a visit's stored window word (`windowLabel`, `windowWord`): the month the recommended span starts in where the kind has one, else the
 * month its window opens. NOT the month words of a timing preference: those are `preferenceWords` (src/lib/scheduling/timing.ts), read from the days the preference names.
 */
export function timingMonthName(kind: SeasonKind, timing: SeasonTiming = DEFAULT_TIMING): string {
  const md = timing.recommended[kind]?.from ?? timing.windows[kind].opens
  return MONTHS[Number(md.slice(0, 2)) - 1]!
}

/** The last day of that same month in a season ("2027-10-31" for an October blowout): what a card has to outlive to be charged after the visit. */
export function seasonMonthEnd(kind: SeasonKind, season: number, timing: SeasonTiming = DEFAULT_TIMING): string {
  const month = MONTHS.indexOf(timingMonthName(kind, timing)) + 1
  return new Date(Date.UTC(season, month, 0)).toISOString().slice(0, 10)
}

/** The limits Settings and the API both keep: N is a whole number of days, and the recommended span is two real days with the end after the start. */
export const MIN_EXACT_DAYS = 1
export const MAX_EXACT_DAYS = 60
export function seasonPassProblem(v: SeasonPassSettings): string | null {
  if (!Number.isInteger(v.exactWithinDays) || v.exactWithinDays < MIN_EXACT_DAYS || v.exactWithinDays > MAX_EXACT_DAYS) return `Pick a day within a whole number of days from ${MIN_EXACT_DAYS} to ${MAX_EXACT_DAYS}.`
  if (!isMonthDay(v.recommendedFrom) || !isMonthDay(v.recommendedTo)) return "Give the recommended span two real days."
  if (v.recommendedFrom >= v.recommendedTo) return "The recommended span ends after it starts."
  const [from, to] = [v.blowoutRecommendedFrom, v.blowoutRecommendedTo]
  if (from !== undefined || to !== undefined) {
    if (!from || !to || !isMonthDay(from) || !isMonthDay(to)) return "Give the recommended span two real days."
    if (from >= to) return "The recommended span ends after it starts."
  }
  return null
}

/** The three fields Settings › Services shows; the blowout's span and `nextSeasonFrom` are saved through the API only, until they have words. */
export type ShownSeasonPassField = "exactWithinDays" | "recommendedFrom" | "recommendedTo"
/** How the change log words each field, the same on the screen's reducer and the API's log (`changeWords` maps the API's key to these). */
export const SEASON_PASS_WORDS: Record<ShownSeasonPassField, string> = {
  exactWithinDays: "Season Pass picks a day when a visit is within",
  recommendedFrom: "Turn-on recommended from",
  recommendedTo: "Turn-on recommended to",
}
