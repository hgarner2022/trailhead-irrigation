/**
 * Display formatting shared by blocks and screens: month names and the two
 * date forms DESIGN.md allows, written out where there is room ("October 4")
 * and short in table cells ("Oct 4"). Money is `formatMoney` in ./metrics.
 * A date is read from the ISO string's date prefix as-is. A timestamp is
 * read the same way unless a `timeZone` is given, in which case it is the
 * calendar day in that zone, so a 7 pm Denver visit stays on its day. A
 * date-only string is already a calendar day and is never shifted.
 */

import type { Pass, PassVisit, TimingPreference, Visit } from "./types"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { preferenceWords } from "@/lib/scheduling/timing"

/** Where the reader is: every clock and calendar word in the app is in Mountain time. */
export const TIME_ZONE = "America/Denver"

/** A person's name as it reads in a table and a panel: first and last when there is a last, the first alone otherwise. */
export const fullName = (first: string, last?: string | null) => [first, last].filter((x): x is string => Boolean(x?.trim())).map((x) => x.trim()).join(" ")

/** The three answers, in the order the checkout and the filters show them. */
export const TIMING_PREFERENCES: readonly TimingPreference[] = ["earlier", "recommended", "later"]

/**
 * The customer's month words for a timing preference, used the same way on
 * the card, the line, the grid and the checkout. They are read from the days
 * the preference really names (`preferenceWords`; Hannah, Dec 16 2026: keep
 * the dates, fix the words), so with the seed dates the turn-on reads Late
 * April, Early May, Late May and the blowout Early October, Late October,
 * Early November. Never typed, and no screen says the days themselves.
 */
export function preferenceLabel(kind: "turn-on" | "blowout" | "inspection", preference: TimingPreference, timing?: SeasonTiming): string {
  return preferenceWords(kind, preference, timing)
}

/** A preference inside a sentence: "early May", "late October". */
export function preferencePhrase(kind: "turn-on" | "blowout" | "inspection", preference: TimingPreference, timing?: SeasonTiming): string {
  const label = preferenceLabel(kind, preference, timing)
  return `${label.charAt(0).toLowerCase()}${label.slice(1)}`
}

/** The pass's preference for a visit kind; null for an inspection added with a day. */
export function preferenceOf(pass: Pick<Pass, "turnOnPreference" | "blowoutPreference"> & { inspectionPreference?: TimingPreference }, kind: PassVisit["kind"]): TimingPreference | null {
  return kind === "turn-on" ? pass.turnOnPreference : kind === "blowout" ? pass.blowoutPreference : (pass.inspectionPreference ?? null)
}

/**
 * The one-line reason under the recommendation.
 * Fall: the median first hard freeze (28°F) at the NOAA stations behind
 * /first-freeze-dates (src/lib/freeze-data.ts), 2015 to 2025, is Boulder
 * Oct 20, Brighton Oct 19, Northglenn Oct 27 and Longmont Oct 28, so a
 * second-week blowout sits a week or more ahead of it.
 * Spring: freeze-data.ts holds fall data only; "safe by early May" is
 * Ryan's rule of thumb and still needs his confirmation.
 */
export function preferenceReason(kind: "turn-on" | "blowout"): string {
  return kind === "turn-on"
    ? "Front Range systems are usually safe to run by early May."
    : "The first hard freeze usually arrives between mid and late October, so the second week leaves room."
}

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
]

export const monthName = (month: number) => MONTH_NAMES[month - 1]
export const monthShort = (month: number) => monthName(month).slice(0, 3)

const partFormatters = new Map<string, Intl.DateTimeFormat>()
const partFormatter = (timeZone: string) => {
  let f = partFormatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone, month: "numeric", day: "numeric" })
    partFormatters.set(timeZone, f)
  }
  return f
}

/** The month and day of `iso`: the prefix as-is, or, for a timestamp with a `timeZone`, the calendar day in that zone. */
export function monthDay(iso: string, timeZone?: string): { month: number; day: number } {
  if (timeZone && iso.length > 10) {
    const parts = Object.fromEntries(partFormatter(timeZone).formatToParts(new Date(iso)).map((p) => [p.type, p.value]))
    return { month: Number(parts.month), day: Number(parts.day) }
  }
  return { month: Number(iso.slice(5, 7)), day: Number(iso.slice(8, 10)) }
}

/** "Oct 4" from an ISO date or datetime, for table cells and chips. */
export function shortDate(iso: string, timeZone?: string): string {
  const { month, day } = monthDay(iso, timeZone)
  return `${monthShort(month)} ${day}`
}

/** "October 4" from an ISO date or datetime, where there is room. */
export function writtenDate(iso: string, timeZone?: string): string {
  const { month, day } = monthDay(iso, timeZone)
  return `${monthName(month)} ${day}`
}

/** "$1,234": whole dollars exactly as given, with the thousands comma. The one money format; a list, a card, a band and a message all read it. */
export const money = (n: number) => `$${n.toLocaleString("en-US")}`

/** "$1,235": rounds to the dollar first, for an amount that is computed (a deposit share). */
export const moneyRounded = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`

/** "-$45": a credit or a refund reads with the sign first, never "$-45". */
export const moneySigned = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-US")}`

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

/** "Tuesday" for a calendar day ("2026-05-05"). */
export const weekdayName = (day: string) => WEEKDAY_NAMES[new Date(`${day}T12:00:00Z`).getUTCDay()]!

/** "Tue, Apr 28": a day with its weekday, for a card, a band or a panel. */
export const shortDay = (day: string) => `${weekdayName(day).slice(0, 3)}, ${shortDate(day)}`

/** "Tuesday, May 5": a day written out, where there is room. */
export const longDay = (day: string) => `${weekdayName(day)}, ${writtenDate(day)}`

/** The word for each visit kind in a sentence; "other" reads as "visit". */
export const KIND_WORDS: Record<Visit["kind"], string> = {
  "turn-on": "turn-on",
  inspection: "inspection",
  blowout: "blowout",
  repair: "repair",
  install: "install",
  other: "visit",
}
