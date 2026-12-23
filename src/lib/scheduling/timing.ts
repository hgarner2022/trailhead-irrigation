// The days each timing preference names for one visit kind's window (Early season, Our recommended, Late season), pure.
//
// A kind with a recommended span (`seasonTiming().recommended`, from Settings › Services › Season Pass timing: the turn-on's is May 1 to May 15 in the seed, Hannah, Nov 23 2026) gets three parts around it: the days
// from the window's start to the day before the span, the span, and the days after it to the window's close. That only splits a window that has days before and after the
// span; any other window, and any kind with no span, returns null and `preferenceRanges` splits it in thirds.
import type { SeasonKind, SeasonTiming } from "@/lib/settings/season-windows"

export type TimingRanges = Record<"earlier" | "recommended" | "later", { from: string; to: string }>

const shift = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

export function timingRanges(kind: string | undefined, opens: string, closes: string, timing: SeasonTiming): TimingRanges | null {
  const span = kind ? timing.recommended[kind as keyof SeasonTiming["recommended"]] : undefined
  if (!span) return null
  const year = opens.slice(0, 4)
  const from = `${year}-${span.from}`
  const to = `${year}-${span.to}`
  if (!(opens < from && closes > to)) return null
  return { earlier: { from: opens, to: shift(from, -1) }, recommended: { from, to }, later: { from: shift(to, 1), to: closes } }
}

const days = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000)

/**
 * The days each preference names, for every window: around the recommended span where the kind has one (`timingRanges`), else the window in thirds (the last takes the remainder).
 * THE one rule: the booking form, the scheduler's preferred range and the month words all read it.
 */
export function preferenceRanges(kind: string | undefined, opens: string, closes: string, timing: SeasonTiming): TimingRanges {
  const around = timingRanges(kind, opens, closes, timing)
  if (around) return around
  const total = days(closes) - days(opens) + 1
  const third = Math.max(1, Math.floor(total / 3))
  return { earlier: { from: opens, to: shift(opens, third - 1) }, recommended: { from: shift(opens, third), to: shift(opens, 2 * third - 1) }, later: { from: shift(opens, 2 * third), to: closes } }
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
/** "Early October" for 10-08: the 1st to the 10th is Early, the 11th to the 20th Mid, the 21st on Late. `md` is MM-DD. */
export function partOfMonth(md: string): string {
  const day = Number(md.slice(3, 5))
  return `${day <= 10 ? "Early" : day <= 20 ? "Mid" : "Late"} ${MONTH_NAMES[Number(md.slice(0, 2)) - 1]}`
}

// any year that is not a leap year: the words name a part of a month, never a year
const WORD_YEAR = 2001

/**
 * "Late April", "Early May", "Late May": the month words for a preference, read from the days it really names (Hannah, Dec 16 2026: the words must match the dates). The middle day of the
 * preference's dates gives the month, and its day of the month the part: the 1st to the 10th is Early, the 11th to the 20th Mid, the 21st on Late. Never typed, never the window's month by default.
 */
export function preferenceWords(kind: SeasonKind, preference: keyof TimingRanges, timing: SeasonTiming): string {
  const w = timing.windows[kind]
  const opens = `${WORD_YEAR}-${w.opens}`
  const closes = `${w.closes < w.opens ? WORD_YEAR + 1 : WORD_YEAR}-${w.closes}`
  const range = preferenceRanges(kind, opens, closes, timing)[preference]
  const middle = shift(range.from, Math.floor((days(range.to) - days(range.from)) / 2))
  return partOfMonth(middle.slice(5))
}
