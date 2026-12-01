// Which visits a Season Pass bought today holds, and how each one gets its day (docs/plans/2026-11-20-season-pass-booking-research.md, and Hannah's decisions of Nov 20, 21 and 22 2026), pure.
//
// **Which visits** and **how each is booked** are the rule in docs/plans/2026-12-01-pass-timing-rule.md: the next two of the turn-on and the blowout whose window has not closed (the calendar year: a July buyer's pass holds this year's blowout, and next spring's turn-on is asked as a
// preference for the January renewal), and the July inspection when added. A visit whose window is open now or opens within two weeks (`EXACT_WITHIN_DAYS`) takes a day now ("exact", a day only: the time is told the day before);
// every other visit takes only a preference ("preference") and is scheduled about two weeks before. The preference is kept per visit kind for every season, so a renewal schedules the
// visit without asking again; for a kind booked exactly it defaults to the part of the window of the day picked (`preferenceOfDay`). **The windows are the scheduler's own settings**
// (`defaultWindows` in src/lib/settings/defaults.ts: turn-on April 15 to May 31, inspection July 1 to 31, blowout October 1 to November 15), read here and nowhere else in the booking form. Hannah, Nov 22 2026: the
// old fixture's "Opens Apr 25" was not true, and no opening day is shown to a customer until the dates are confirmed. Nothing here knows about React or the server.
import type { TimingPreference } from "@/lib/admin/types"
import { PASS_SEASON_ROLLS, passSeasonOn } from "@/lib/season-pass"
import { timingRanges } from "@/lib/scheduling/timing"
import { defaultWindows } from "@/lib/settings/defaults"

export type PassVisitKind = "turn-on" | "blowout"
export type WindowKind = PassVisitKind | "inspection"

const monthDay = (iso: string) => iso.slice(5, 10)

/** The one place the booking form reads a visit's window: month and day, repeating every year, from the scheduler's settings. */
export const WINDOWS = Object.fromEntries(defaultWindows(2000).map((w) => [w.kind, { opens: monthDay(w.opensOn), closes: monthDay(w.closesOn) }])) as Record<WindowKind, { opens: string; closes: string }>
export const PASS_WINDOWS: Record<PassVisitKind, { opens: string; closes: string }> = { "turn-on": WINDOWS["turn-on"], blowout: WINDOWS.blowout }

/** The visits in season order. */
export const PASS_KINDS: readonly PassVisitKind[] = ["turn-on", "blowout"]

/** A visit whose window is open now or opens within this many days takes an exact day now; any other takes a timing preference (docs/plans/2026-12-01-pass-timing-rule.md). */
export const EXACT_WITHIN_DAYS = 14

/** From this day (MM-DD) the pass is sold for next season: the checkout's November 1 (`PASS_SEASON_ROLLS`). */
export const SEASON_ROLLS = PASS_SEASON_ROLLS

export type VisitMode = "exact" | "preference"

/** A visit a pass can hold: the two, and the July inspection when the customer adds it. */
export type PlanKind = WindowKind

export interface PassVisitPlan {
  kind: PlanKind
  season: number
  /** the visit belongs to a season after this calendar year (a July buyer's spring turn-on) */
  nextSeason: boolean
  mode: VisitMode
  /** YYYY-MM-DD */
  opens: string
  closes: string
}

export interface PassPlan {
  /** the season the pass is named for: this year, or next year once the last window has closed */
  season: number
  /** each kind's next visit, soonest first; every one has a day to come */
  visits: PassVisitPlan[]
  /** nothing is left this year, so the pass is next year's and every visit is next season's */
  startsNextSeason: boolean
  /** next spring's turn-on when this year's has closed: not part of this pass, only its timing preference is asked now and kept for the January renewal (always a preference) */
  renewal: PassVisitPlan[]
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const toDays = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000
const fromDays = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10)

/** "Apr 25" from "2027-04-25" or "04-25". */
export function shortDate(iso: string): string {
  const md = iso.slice(-5)
  return `${MONTHS[+md.slice(0, 2) - 1]} ${+md.slice(3, 5)}`
}

/**
 * The days a single visit of this kind may be offered: its window this year while today is before it closes, else next year's (the engine offers a service with dates "through its next run of dates and
 * no further"). The booking form starts its days from the later of the opening day and tomorrow, and stops at the closing day.
 */
export function nextRun(kind: WindowKind, today: string): { opens: string; closes: string } {
  const year = +today.slice(0, 4)
  const w = WINDOWS[kind]
  const y = monthDay(today) <= w.closes ? year : year + 1
  return { opens: `${y}-${w.opens}`, closes: `${y}-${w.closes}` }
}

/** The season a purchase today belongs to: the checkout's rule, the calendar year until November 1, the next year from then. */
export const seasonOf = passSeasonOn

const modeOn = (opens: string, today: string): VisitMode => (toDays(opens) - toDays(today) <= EXACT_WITHIN_DAYS ? "exact" : "preference")

/** One visit's window in a season, with its mode for a buyer today. */
function planVisit(kind: PlanKind, season: number, today: string): PassVisitPlan {
  const opens = `${season}-${WINDOWS[kind].opens}`
  const closes = `${season}-${WINDOWS[kind].closes}`
  return { kind, season, nextSeason: season > +today.slice(0, 4), mode: modeOn(opens, today), opens, closes }
}

/**
 * The visits a pass bought today holds (docs/plans/2026-12-01-pass-timing-rule.md): the pass runs on the calendar year, so it holds the turn-on, the inspection (when added) and the blowout of THIS year
 * whose window has not closed. Once the blowout window has closed (after Nov 15) nothing is left, so the pass is next year's and holds both of next season. A buyer whose turn-on has passed also gives
 * next spring's turn-on timing (`renewal`): not held by this pass, carried into the January renewal. Each held visit has its mode: a day when its window is open now or opens within
 * `EXACT_WITHIN_DAYS`, else a preference. `today` is YYYY-MM-DD in Mountain time.
 */
export function passPlanFor(today: string, inspection = false): PassPlan {
  const year = +today.slice(0, 4)
  const open = (y: number) => PASS_KINDS.map((kind) => planVisit(kind, y, today)).filter((v) => v.closes >= today)
  const left = open(year)
  const startsNextSeason = left.length === 0
  const season = startsNextSeason ? year + 1 : year
  const core = startsNextSeason ? open(season) : left
  const extraFor = (y: number) => (planVisit("inspection", y, today).closes >= today ? [planVisit("inspection", y, today)] : [])
  const extra = inspection ? extraFor(season) : []
  const visits = [...core, ...extra].sort((a, b) => (a.opens < b.opens ? -1 : 1))
  const renewal = !startsNextSeason && !core.some((v) => v.kind === "turn-on") ? [{ ...planVisit("turn-on", season + 1, today), mode: "preference" as const }] : []
  return { season, visits, startsNextSeason, renewal }
}

/** The next run of one kind's window not yet closed, and how it is booked for a buyer today: the July inspection the account adds follows the same two-week rule as the booking form. */
export const nextVisitPlan = (kind: PlanKind, today: string): PassVisitPlan => planVisit(kind, +nextRun(kind, today).opens.slice(0, 4), today)

/** The visits that take a day now, and those that take a preference (the turn-on, the blowout and the July inspection when added). */
export const exactVisits = (plan: PassPlan) => plan.visits.filter((v) => v.mode === "exact")
export const preferenceVisits = (plan: PassPlan) => plan.visits.filter((v) => v.mode === "preference")
/** Every visit whose timing is asked: the held visits that take a preference, then next spring's turn-on carried to the renewal. */
export const askedPreferences = (plan: PassPlan) => [...preferenceVisits(plan), ...plan.renewal]

/**
 * The days of a visit's window each preference names; the form shows the names only. A kind with a recommended span (the turn-on's is early to mid May) has it as "recommended",
 * the days before it "earlier" and the days after it "later"; any other window is split in thirds (the last gets the remainder).
 */
export function preferenceDates(v: Pick<PassVisitPlan, "opens" | "closes"> & { kind?: WindowKind }): Record<TimingPreference, { from: string; to: string }> {
  const around = timingRanges(v.kind, v.opens, v.closes)
  if (around) return around
  const start = toDays(v.opens)
  const total = toDays(v.closes) - start + 1
  const third = Math.floor(total / 3)
  const at = (offset: number) => fromDays(start + offset)
  return {
    earlier: { from: at(0), to: at(third - 1) },
    recommended: { from: at(third), to: at(2 * third - 1) },
    later: { from: at(2 * third), to: at(total - 1) },
  }
}

/** The part of a visit's window a day falls in: the preference a kind booked exactly starts with, kept for the seasons after. */
export function preferenceOfDay(v: Pick<PassVisitPlan, "opens" | "closes"> & { kind?: WindowKind }, day: string): TimingPreference {
  const dates = preferenceDates(v)
  return day <= dates.earlier.to ? "earlier" : day <= dates.recommended.to ? "recommended" : "later"
}

/** "Oct 1 to Oct 10" */
export const rangeWords = (r: { from: string; to: string }) => `${shortDate(r.from)} to ${shortDate(r.to)}`
