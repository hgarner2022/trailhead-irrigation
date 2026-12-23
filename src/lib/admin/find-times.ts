import type { Opening } from "@/components/blocks/scheduler-panels-types"
import type { Town } from "./types"

// What New job asks the server for (docs/plans/2026-11-25-scheduler-design.md, 7.7) and what it gets back, in the shapes the Find a time block draws. Pure: the mapping from the
// API's `schedule.findTime` rows to the block's openings lives here so the server action and the tests share it.

/** One address and service. A customer's yard is named by its property id (the API reads the town, the point and the zones from it); a new customer by town. */
export interface FindQuery {
  propertyId?: string
  town?: Town
  serviceKey: string
  zones?: number
  /** the length when the office changed it from the service's own */
  minutes?: number
}

/** What the block draws: the open times and the ones that break a rule (each with the engine's words), and whether the drive times are the straight-line estimate. */
export interface FoundTimes {
  openings: Opening[]
  forced: Opening[]
  estimated: boolean
  /** Jev is on and may be asked which of these to recommend (docs/JEV.md); absent when it is off */
  jev?: true
}

/** What a hand-picked day breaks, in the engine's words. */
export interface PlaceProblems {
  problems: string[]
}

/** The row of `schedule.findTime` this module reads. */
export interface ApiTimeRow {
  id: string
  day: string
  start: string
  end: string
  personId: string
  personName: string
  addedMinutes: number
  score: number
  nextTo: string | null
  forced: boolean
  conflicts: readonly { words: string }[]
}

export function foundOf(out: { rows: readonly ApiTimeRow[]; estimated: boolean }): FoundTimes {
  const opening = (r: ApiTimeRow): Opening => ({
    id: r.id,
    day: r.day,
    start: r.start,
    end: r.end,
    personId: r.personId,
    personName: r.personName,
    // whole minutes on screen ("+3 min driving"): the tenths are for the score, not for a person on the phone
    addedMinutes: Math.round(r.addedMinutes),
    score: r.score,
    ...(r.nextTo ? { nextTo: r.nextTo } : {}),
    ...(r.forced ? { conflict: r.conflicts[0]?.words ?? "" } : {}),
  })
  return { openings: out.rows.filter((r) => !r.forced).map(opening), forced: out.rows.filter((r) => r.forced).map(opening), estimated: out.estimated }
}
