import type { JobPreference, UnscheduledJob } from "./scheduler-panels-types"

// The Unscheduled list as a worklist for a season (docs/plans/2026-12-15-season-scheduling-research.md): filter by service, town and Preference, search by name or street, and group by
// Preference (in calendar order, the jobs with none first: they are one-off work and the most urgent) or by town. A season that opens more than a month from today starts folded, so the autumn's
// visits stay out of the way in April. Pure: the panel holds the choices, this reads them.

export type GroupBy = "preference" | "town"

export interface WorklistFilters {
  service: readonly string[]
  town: readonly string[]
  /** Preference labels ("Early May"); NO_PREFERENCE for the jobs with none */
  preference: readonly string[]
  query: string
}

export const NO_FILTERS: WorklistFilters = { service: [], town: [], preference: [], query: "" }
/** The group, and the filter option, of a job with no Preference. */
export const NO_PREFERENCE = "No preference"
/** A season that opens later than this many days after the nearest one (or after today, once a season is open) starts folded. */
export const FOLD_AFTER_DAYS = 31
/** A list this short is read at once: nothing in it starts folded (Dec 26 2026: eight visits, every one behind a folded heading). */
export const FOLD_FROM = 13

export interface FilterOption { value: string; label: string; count: number }

const byName = (a: UnscheduledJob, b: UnscheduledJob) => a.customer.localeCompare(b.customer) || a.id.localeCompare(b.id)
const prefKey = (j: UnscheduledJob) => j.preference?.label ?? NO_PREFERENCE
/** A job with no Preference sorts before every Preference. */
const prefOrder = (p: JobPreference | undefined) => p?.from ?? ""
const days = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000)

function counted(jobs: readonly UnscheduledJob[], key: (j: UnscheduledJob) => string, order: (a: string, b: string) => number): FilterOption[] {
  const counts = new Map<string, number>()
  for (const j of jobs) counts.set(key(j), (counts.get(key(j)) ?? 0) + 1)
  return [...counts.keys()].sort(order).map((value) => ({ value, label: value, count: counts.get(value)! }))
}

/** What each filter offers, with how many jobs each choice holds: services and towns A to Z, Preferences in calendar order after "No Preference". */
export function filterOptions(jobs: readonly UnscheduledJob[]): { service: FilterOption[]; town: FilterOption[]; preference: FilterOption[] } {
  const firstDay = new Map<string, string>()
  for (const j of jobs) if (!firstDay.has(prefKey(j)) || prefOrder(j.preference) < firstDay.get(prefKey(j))!) firstDay.set(prefKey(j), prefOrder(j.preference))
  const az = (a: string, b: string) => a.localeCompare(b)
  return {
    service: counted(jobs, (j) => j.service, az),
    town: counted(jobs, (j) => j.town, az),
    preference: counted(jobs, prefKey, (a, b) => firstDay.get(a)!.localeCompare(firstDay.get(b)!) || az(a, b)),
  }
}

export const isFiltered = (f: WorklistFilters): boolean => f.service.length + f.town.length + f.preference.length > 0 || f.query.trim() !== ""

/** The jobs every filter lets through: a filter with nothing chosen lets all through; the search reads the name and the street. */
export function filterJobs(jobs: readonly UnscheduledJob[], f: WorklistFilters): UnscheduledJob[] {
  const q = f.query.trim().toLowerCase()
  return jobs.filter(
    (j) =>
      (!f.service.length || f.service.includes(j.service)) &&
      (!f.town.length || f.town.includes(j.town)) &&
      (!f.preference.length || f.preference.includes(prefKey(j))) &&
      (!q || j.customer.toLowerCase().includes(q) || (j.street ?? "").toLowerCase().includes(q) || (j.address ?? "").toLowerCase().includes(q)),
  )
}

export interface WorklistGroup {
  key: string
  /** "Late April", "No Preference", "Erie" */
  label: string
  jobs: UnscheduledJob[]
  /** the group's Preference, when it is grouped by one */
  preference?: JobPreference
  /** starts folded: the list is long and its season opens more than a month after the nearest one */
  far: boolean
}

/**
 * By Preference: the jobs with none first, then each Preference in calendar order; inside a group by town, then name. By town: towns A to Z; inside a town by Preference date (none first), then name.
 * Folding (Dec 26 2026): the customers are on screen without a click. A short list (`FOLD_FROM`) folds nothing; a longer one folds only the seasons that open more than a month after the season
 * that is next (today, once one is open), so the next season is always open, in December as in April.
 */
export function groupJobs(jobs: readonly UnscheduledJob[], by: GroupBy, today: string): WorklistGroup[] {
  const groups = new Map<string, WorklistGroup>()
  const opens = jobs.flatMap((j) => (j.preference ? [j.preference.opens] : [])).sort()
  // the day the folding counts from: the nearest season's first day, never earlier than today
  const base = opens.length && opens[0]! > today ? opens[0]! : today
  const long = jobs.length >= FOLD_FROM
  for (const j of jobs) {
    const key = by === "town" ? `t:${j.town}` : j.preference ? `p:${j.preference.from}:${j.preference.label}` : "p:"
    const g = groups.get(key) ?? { key, label: by === "town" ? j.town : prefKey(j), jobs: [], preference: by === "preference" ? j.preference : undefined, far: long && by === "preference" && !!j.preference && days(j.preference.opens) - days(base) > FOLD_AFTER_DAYS }
    g.jobs.push(j)
    groups.set(key, g)
  }
  const out = [...groups.values()].sort((a, b) => a.key.localeCompare(b.key))
  for (const g of out) g.jobs.sort(by === "town" ? (a, b) => prefOrder(a.preference).localeCompare(prefOrder(b.preference)) || byName(a, b) : (a, b) => a.town.localeCompare(b.town) || byName(a, b))
  return out
}

/**
 * One label is one group (Dec 26 2026): a list that holds two seasons (a pass that carries on has next year's visits waiting beside this year's) names the year on every Preference, "Early May 2027"
 * and "Early May 2028", in the heading, the filter and the row's chip alike. A list of one season keeps the plain words. The year is the season's (the day its window opens).
 */
export function withSeasonYears<J extends UnscheduledJob>(jobs: readonly J[]): readonly J[] {
  const years = new Set(jobs.flatMap((j) => (j.preference ? [j.preference.opens.slice(0, 4)] : [])))
  if (years.size < 2) return jobs
  return jobs.map((j) => (j.preference ? { ...j, preference: { ...j.preference, label: `${j.preference.label} ${j.preference.opens.slice(0, 4)}` } } : j))
}

/** The days on screen that are inside a Preference's dates. */
export const daysInPreference = (shown: readonly string[], p: Pick<JobPreference, "from" | "to">): string[] => shown.filter((d) => d >= p.from && d <= p.to)
