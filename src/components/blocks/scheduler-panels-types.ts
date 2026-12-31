import type { Town } from "@/lib/admin/types"

// The shapes the scheduler's side panels, Find a time, Notify and Jev's plan read (docs/plans/2026-11-25-scheduler-design.md, sections 7.6 to 7.11).
// Plain data in, strings already worded: a block never formats a date or a duration it was not given a word for.

/** The customer's timing choice for a Season Pass visit, as the Unscheduled list reads it. The dates come from the season's settings (`preferenceDates`), never typed. */
export interface JobPreference {
  /** "Early May", from `preferenceLabel` */
  label: string
  /** the first and last day the Preference names, YYYY-MM-DD */
  from: string
  to: string
  /** the day the visit's season opens: a season that opens far off starts folded in the list */
  opens: string
}

/** "Erie already on Tue, Apr 13", and the open time on that day it offers. */
export interface TownDay {
  words: string
  opening: Opening
}

/** A job with no day, one row of the Unscheduled panel. */
export interface UnscheduledJob {
  id: string
  customer: string
  town: Town
  /** "Spring turn-on" */
  service: string
  /** "1 h", "1 h 30 min" */
  length: string
  /** the day the job was made, YYYY-MM-DD: Oldest and Newest sort on it */
  addedOn: string
  lat?: number
  lng?: number
  /** the street, "903 Wells St": the list's search reads it beside the name */
  street?: string
  /** the street with its number as the row shows it, "903 Wells St", when `street` is not that (the live Schedule's `street` is the calendar block's title, "Wells St") */
  address?: string
  /** a Season Pass visit's Preference; a one-off job has none */
  preference?: JobPreference
  /** PROTOTYPE: a day that already has work in this town, offered beside the Recommended time */
  townDay?: TownDay
  /** the one quiet line of the best day and time, "Recommended: Thu, Nov 26 at 9:00 am · Ryan"; the row's Schedule button opens the Schedule dialog on it */
  suggestion?: string
}

/** One opening Find a time offers. `conflict` is set on a forced row: the engine's words for the first rule it breaks. */
export interface Opening {
  id: string
  /** YYYY-MM-DD */
  day: string
  /** HH:MM */
  start: string
  /** HH:MM */
  end: string
  personId: string
  personName: string
  /** minutes of driving this slot adds to the person's day */
  addedMinutes: number
  /** lower is better (section 2.2) */
  score: number
  /** office only: "Next to an Erie visit" */
  nextTo?: string
  conflict?: string
}

export type PlanKind = "move" | "stale" | "customer-picked"

/** One move in Jev's plan. */
export interface PlanMove {
  id: string
  /** the visit's street, "Dry Creek Rd" */
  visit: string
  /** "Tue, Dec 1" */
  from: string
  /** "Thu, Dec 3, 9:30 am" */
  to: string
  /** one plain reason, or the note on a stale or customer-picked row */
  reason: string
  kind: PlanKind
}
