// The Jev report's arithmetic (docs/JEV.md, "The log and shadow mode"): logged rows in, the figures of the report page out. No I/O. `chosen` is what the office then booked,
// read from the visit by the loader; null means not known.

export interface LoggedTime {
  day: string
  start: string
  personId: string
  /** minutes of drive this time adds to the person's day */
  added: number
}

export interface BookedTime {
  day: string
  start: string | null
  personId: string | null
}

export interface LoggedRow {
  runId: string
  question: "time" | "day"
  mode: "shadow" | "on"
  /** false: no usable answer */
  answered: boolean
  rule: LoggedTime | null
  /** only when Jev chose another time than the rule's */
  jev: LoggedTime | null
  ms: number
  createdAt: Date
  town: string | null
  serviceKey: string | null
  chosen: BookedTime | null
}

export interface JevFigures {
  questions: number
  suggestions: number
  answered: number
  agreed: number
  differed: number
  /** among the rows that differed and were booked */
  tookJev: number
  tookRule: number
  tookOther: number
  minutesSaved: number
  /** one time per question, null when there are none */
  medianMs: number | null
  /** newest first */
  rows: LoggedRow[]
}

const same = (a: LoggedTime, b: BookedTime) => a.day === b.day && a.start === b.start && a.personId === b.personId

const median = (values: number[]): number | null => {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2)
}

export function jevFigures(logged: readonly LoggedRow[]): JevFigures {
  const out: JevFigures = { questions: 0, suggestions: logged.length, answered: 0, agreed: 0, differed: 0, tookJev: 0, tookRule: 0, tookOther: 0, minutesSaved: 0, medianMs: null, rows: [] }
  const runs = new Map<string, number>()
  for (const row of logged) {
    runs.set(row.runId, row.ms)
    if (row.answered) out.answered++
    if (row.answered && !row.jev) out.agreed++
    if (!row.jev) continue
    out.differed++
    if (row.rule) out.minutesSaved += row.rule.added - row.jev.added
    if (!row.chosen) continue
    if (same(row.jev, row.chosen)) out.tookJev++
    else if (row.rule && same(row.rule, row.chosen)) out.tookRule++
    else out.tookOther++
  }
  out.questions = runs.size
  out.medianMs = median([...runs.values()])
  out.rows = [...logged].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  return out
}
