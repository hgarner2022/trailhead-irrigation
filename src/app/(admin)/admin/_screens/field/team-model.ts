// The team's progress on Home and on the Everyone list (pure): who most needs Ryan comes first, the late, then the least done.
export interface TeamRow {
  id: string
  name: string
  done: number
  total: number
  late: number
  /** the signed-in person: first in the list */
  me?: boolean
  /** visits with no person: the last row, named "No one yet" (the office's word) */
  none?: boolean
  /** the person's next visit (the start and the street) and whether On my way has gone for it: the quiet second line of the row */
  next?: { time: string; street: string; active: boolean }
}

/** The signed-in person first, then the rest: late first (most late on top), then the lowest share done, then the name so the order is stable. */
export const rankTeam = (team: readonly TeamRow[]): TeamRow[] =>
  [...team].sort((a, b) => Number(Boolean(b.me)) - Number(Boolean(a.me)) || Number(Boolean(a.none)) - Number(Boolean(b.none)) || b.late - a.late || a.done / Math.max(a.total, 1) - b.done / Math.max(b.total, 1) || a.name.localeCompare(b.name))

/** The whole business today as the top card counts it: every listed visit, how many are complete, how many are late. */
export function teamCounts(team: readonly TeamRow[]): { total: number; done: number; late: number } {
  return { total: team.reduce((n, t) => n + t.total, 0), done: team.reduce((n, t) => n + t.done, 0), late: team.reduce((n, t) => n + t.late, 0) }
}

export type PeopleFilter = "all" | "complete" | "active" | "late" | "ahead"
/** The status chips on People, in the office's words (Complete, Active, Late, Scheduled): a row stays when the person has a visit in that state. */
export const PEOPLE_FILTERS: readonly { value: PeopleFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "complete", label: "Complete" },
  { value: "active", label: "Active" },
  { value: "late", label: "Late" },
  { value: "ahead", label: "Scheduled" },
]
export function hasStatus(t: TeamRow, f: PeopleFilter): boolean {
  if (f === "all") return true
  if (f === "complete") return t.done > 0
  if (f === "late") return t.late > 0
  if (f === "active") return Boolean(t.next?.active)
  return t.total - t.done - t.late > 0
}
