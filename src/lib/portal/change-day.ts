// The one rule for a customer changing their own visit, pure so the handlers that enforce it and the screens that word it read the
// same facts (docs/plans/2026-11-18-customer-portal-v2-design.md section 4; architecture section 3). Hannah's rule, settled Nov 18 2026:
// inside 24 hours of the visit's day a customer cannot cancel or reschedule online; the screen offers Text Ryan and Call Ryan.
// The cut-off is midnight Mountain at the start of the day before the visit's day: a Tuesday visit is free to change until Sunday
// 11:59 pm. A visit with no day is always changeable. Staff are not held to it. `withinCutoff` is the only place this is decided.
// How many whole days before the visit are closed is a setting (Settings › Services, "Changes online", `settings.changeOnline.closedDays`,
// Dec 18 2026): 1, the default, is the rule above; 2 closes one day earlier. Every function here takes it as `days` (read once by
// `loadCutoffDays` on the server, `cutoffDaysOf` from settings already in hand); left out it is the default.
import { writtenDate } from "@/lib/admin/format"
import type { ChangeOnlineSettings } from "@/lib/admin/types"

const ZONE = "America/Denver"

/** "yes": the customer may do it online; "text": too close (or a kind whose days are set with Ryan), text or call Ryan; "no": nothing to do online. */
export type ChangeState = "yes" | "text" | "no"

export interface CutoffFacts {
  scheduledOn: string | null
}

export interface ChangeFacts extends CutoffFacts {
  status: string
  /** the visit's kind has a season window in the settings (turn-on, inspection, blowout), so the customer may be offered other days */
  hasWindow: boolean
  /** the job is sold and not canceled (a pass: open) */
  jobOpen: boolean
}

/** Whole days before the visit's day that a customer may not change it online, until the office saves another number. */
export const DEFAULT_CUTOFF_DAYS = 1
export const MIN_CUTOFF_DAYS = 1
export const MAX_CUTOFF_DAYS = 14
export const DEFAULT_CHANGE_ONLINE: ChangeOnlineSettings = { closedDays: DEFAULT_CUTOFF_DAYS }

/** What is wrong with a number of closed days, in the words the Settings screen and the API both say; null when it is a whole number from 1 to 14. */
export function cutoffDaysProblem(n: unknown): string | null {
  return typeof n === "number" && Number.isInteger(n) && n >= MIN_CUTOFF_DAYS && n <= MAX_CUTOFF_DAYS ? null : `Closed days before the visit is a whole number from ${MIN_CUTOFF_DAYS} to ${MAX_CUTOFF_DAYS}.`
}

/** The number of closed days in saved settings: a row that never saved it, or holds a number the rule refuses, reads the default. */
export function cutoffDaysOf(settings: { changeOnline?: Partial<ChangeOnlineSettings> | null } | null | undefined): number {
  const n = settings?.changeOnline?.closedDays
  return cutoffDaysProblem(n) ? DEFAULT_CUTOFF_DAYS : (n as number)
}

/** The change log's words for the setting (the screen's own label) and its value: "Closed days before the visit" from "1 day" to "2 days". */
export const CHANGE_ONLINE_WORDS = { closedDays: "Closed days before the visit" } as const
export const closedDaysWords = (n: number) => `${n} ${n === 1 ? "day" : "days"}`

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

const hourIn = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, hour: "numeric", hourCycle: "h23" })
const dayIn = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" })

/** The Mountain calendar day an instant falls on. */
export const mountainDayOf = (at: Date): string => dayIn.format(at)

/** The instant of 00:00 Mountain on a YYYY-MM-DD day (UTC-6 in daylight time, UTC-7 otherwise). */
function mountainMidnight(day: string): Date {
  const base = Date.parse(`${day}T00:00:00Z`)
  for (const offsetHours of [6, 7]) {
    const at = new Date(base + offsetHours * 3_600_000)
    if (mountainDayOf(at) === day && Number(hourIn.format(at)) === 0) return at
  }
  return new Date(base + 7 * 3_600_000)
}

/** The instant after which a customer may no longer change this visit online: 00:00 Mountain on the first closed day (`days` before the visit; the day before at the default). */
export function cutoffAt(v: { scheduledOn: string }, days: number = DEFAULT_CUTOFF_DAYS): Date {
  return mountainMidnight(addDays(v.scheduledOn, -days))
}

/** Whether a booked day is inside the closed days a customer may not change online. A visit with no day is never inside it. */
export function withinCutoff(v: CutoffFacts, now: Date, days: number = DEFAULT_CUTOFF_DAYS): boolean {
  return v.scheduledOn !== null && now.getTime() >= cutoffAt({ scheduledOn: v.scheduledOn }, days).getTime()
}

/**
 * `withinCutoff` for a caller that holds today's Mountain calendar day and no instant (the admin's screens): the cut-off is a midnight, so
 * "now is at or after it" is "today is at or after the day before the visit".
 */
export const withinCutoffOn = (day: string | null | undefined, today: string, days: number = DEFAULT_CUTOFF_DAYS): boolean => Boolean(day) && today >= addDays(day!, -days)

/** The last Mountain day a customer may change the visit online: the day before the first closed day. */
export const lastChangeDayOf = (day: string, days: number = DEFAULT_CUTOFF_DAYS): string => addDays(day, -days - 1)

/** "Sunday, April 26, 11:59 pm": the last minute a customer may change the visit online. */
export function cutoffWords(v: { scheduledOn: string }, days: number = DEFAULT_CUTOFF_DAYS): string {
  const last = lastChangeDayOf(v.scheduledOn, days)
  const weekday = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][new Date(`${last}T12:00:00Z`).getUTCDay()]!
  return `${weekday}, ${writtenDate(last)}, 11:59 pm`
}

/** "Sun, Apr 25, 11:59 pm": the same last minute, as the office reads it. */
export function cutoffShortWords(v: { scheduledOn: string }, days: number = DEFAULT_CUTOFF_DAYS): string {
  const last = lastChangeDayOf(v.scheduledOn, days)
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(`${last}T12:00:00Z`).getUTCDay()]!
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(last.slice(5, 7)) - 1]!
  return `${weekday}, ${month} ${Number(last.slice(8, 10))}, 11:59 pm`
}

/** What a customer may do with a visit online: reschedule it and cancel it, each yes, text or no. */
export function changeFor(f: ChangeFacts, now: Date, days: number = DEFAULT_CUTOFF_DAYS): { reschedule: ChangeState; cancel: ChangeState } {
  const NONE = { reschedule: "no", cancel: "no" } as const
  if (!f.jobOpen) return NONE
  if (f.status !== "unscheduled" && f.status !== "scheduled") return NONE
  if (f.status === "scheduled" && f.scheduledOn) {
    // The day has passed and Ryan has not closed it: Booked, with no buttons.
    if (f.scheduledOn < mountainDayOf(now)) return NONE
    if (withinCutoff(f, now, days)) return { reschedule: "text", cancel: "text" }
  }
  // A visit with no day is scheduled by us ("about two weeks before"), never picked by the customer: only a scheduled visit can be moved online.
  if (f.status === "unscheduled") return { reschedule: "no", cancel: "yes" }
  return { reschedule: f.hasWindow ? "yes" : "text", cancel: "yes" }
}

/** Whether a customer may pick another day online for a kind of visit: only the kinds with a season window in the settings (turn-on, inspection, blowout) have self-serve days until the slots step. The one derivation the account and the admin both read. */
export const hasSelfServeDays = (kind: string, windows: ReadonlyArray<{ kind: string }>): boolean => windows.some((w) => w.kind === kind)
