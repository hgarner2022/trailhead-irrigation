// The team's progress on Home and on the Everyone list (pure): who most needs Ryan comes first, the late, then the least done.
export interface TeamRow {
  id: string
  name: string
  done: number
  total: number
  late: number
}

/** Late first (most late on top), then the lowest share done, then the name so the order is stable. */
export const rankTeam = (team: readonly TeamRow[]): TeamRow[] => [...team].sort((a, b) => b.late - a.late || a.done / Math.max(a.total, 1) - b.done / Math.max(b.total, 1) || a.name.localeCompare(b.name))

/** "26 people, 40 of 110 complete, 3 late": one line that always fits (the people are the team and Ryan). */
export function teamSummary(team: readonly TeamRow[], mine: { done: number; total: number }): string {
  const done = team.reduce((n, t) => n + t.done, mine.done)
  const total = team.reduce((n, t) => n + t.total, mine.total)
  const late = team.reduce((n, t) => n + t.late, 0)
  return `${team.length + 1} people, ${done} of ${total} complete${late ? `, ${late} late` : ""}`
}
