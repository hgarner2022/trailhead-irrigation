/**
 * Find a time (docs/plans/2026-11-25-scheduler-design.md sections 2.4 and 5.1), pure: the office's short ranked list of openings for one address and
 * service. It reads the same open slots the customer's offer reads (`openDaysFor`) and scores them with the one score; the office sees every slot with the
 * minutes it adds, three sorts, and, on request, the times that break a rule with the first problem in the engine design's words. Nothing is booked or sent.
 */
import { addDays } from "./calendar"
import { GRID_MINUTES, lowestScore, openDaysFor, type OfferInputs, type OfferSlot } from "./offer"
import { placementProblems, type Conflict } from "./placement"
import { scoreSlot, startIndexOf } from "./score"

export type FindSort = "recommended" | "soonest" | "driving"

/** The most rows asked for, and the default. */
export const FIND_LIMIT_DEFAULT = 6
export const FIND_LIMIT_MAX = 12
/** Open days the list reads before it ranks (the soonest fourteen: a month of weekdays is never needed to fill six rows). */
const OPEN_DAYS_READ = 14
/** Calendar days of times that break a rule that "Show all times" lists. */
const FORCED_DAYS = 10
/** The half-hour starts "Show all times" tries: 7:00 am to 7:00 pm. */
const FORCED_FIRST = 7 * 60
const FORCED_LAST = 19 * 60

export interface TimeRow {
  /** `YYYY-MM-DDTHH:MM|personId`, unique per person, day and start */
  id: string
  day: string
  start: string
  end: string
  personId: string
  /** minutes of driving this time adds to the person's day */
  addedMinutes: number
  score: number
  /** exactly one open row, the lowest score, carries this */
  recommended: boolean
  /** "Next to another Erie visit." The office's line; never a name or an address */
  nextTo: string | null
  /** a time that breaks a rule, shown only under "Show all times" */
  forced: boolean
  conflicts: Conflict[]
}

export interface FindTimeInput extends OfferInputs {
  /** people's names, for the conflict words ("Ryan has Briggs St at 3:00 pm.") */
  names: Record<string, string>
  sort?: FindSort
  limit?: number
  includeForced?: boolean
  /** today's Mountain day and minute of the request: starts earlier than the next half hour after it are never listed */
  notBefore?: { day: string; minutes: number }
  /** list every open start of this one day (and `onlyPersonId`) instead of the best start of each person-day */
  onlyDay?: string
  onlyPersonId?: string
  /** the visit being placed leaves its own day (its present booking never blocks it); matched on `BookedVisit.id` */
  exceptVisitId?: string
  /** the service's name, for "Fall blowout opens Sep 28." */
  serviceName?: string
}

export interface FindTimeResult {
  rows: TimeRow[]
  /** the id of the recommended row, the soonest and the least driving among all open rows (not only the shown ones) */
  recommendedId: string | null
  soonestId: string | null
  leastDrivingId: string | null
  /** the drive minutes are the straight-line estimate, not road times */
  estimated: boolean
}

const rowId = (day: string, start: string, personId: string): string => `${day}T${start}|${personId}`
const clock = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`

const bySoonest = (a: TimeRow, b: TimeRow): number => a.day.localeCompare(b.day) || a.start.localeCompare(b.start) || a.personId.localeCompare(b.personId)
const byScore = (a: TimeRow, b: TimeRow): number => a.score - b.score || bySoonest(a, b)
const byDriving = (a: TimeRow, b: TimeRow): number => a.addedMinutes - b.addedMinutes || bySoonest(a, b)
const SORTS: Record<FindSort, (a: TimeRow, b: TimeRow) => number> = { recommended: byScore, soonest: bySoonest, driving: byDriving }

const rowOf = (day: string, x: OfferSlot): TimeRow => ({ id: rowId(day, x.start, x.personId), day, start: x.start, end: x.end, personId: x.personId, addedMinutes: x.added, score: x.score, recommended: false, nextTo: x.label, forced: false, conflicts: [] })

/** The ranked rows for one address and service. At most `limit` open rows (default 6, at most 12), then, with `includeForced`, up to `limit` rows that break a rule. */
export function findTimeRows(input: FindTimeInput): FindTimeResult {
  const sort = input.sort ?? "recommended"
  const limit = Math.min(FIND_LIMIT_MAX, Math.max(1, input.limit ?? FIND_LIMIT_DEFAULT))
  const open = openDaysFor(input, OPEN_DAYS_READ)
  // A start that has already passed today is never listed: the first step of this kind (a half hour unless saved otherwise) at or after `notBefore`.
  const step = input.service.grid ?? GRID_MINUTES
  const first = input.notBefore ? Math.ceil(input.notBefore.minutes / step) * step : 0
  const passed = (day: string, start: string) => input.notBefore !== undefined && day === input.notBefore.day && Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5)) < first
  const rows = open.flatMap((o) => o.slots.filter((x) => !passed(o.day, x.start)).map((x) => rowOf(o.day, x)))
  const winner = lowestScore(rows.map((r) => ({ day: r.day, slot: { start: r.start, personId: r.personId, score: r.score } as OfferSlot, row: r })))
  if (winner) winner.row.recommended = true
  const soonest = [...rows].sort(bySoonest)[0]
  const driving = [...rows].sort(byDriving)[0]
  let shown: TimeRow[]
  if (input.onlyDay) {
    // every open start of one day (and one person when given), in time order: a picked row's other times
    shown = rows.filter((r) => r.day === input.onlyDay && (!input.onlyPersonId || r.personId === input.onlyPersonId)).sort(bySoonest)
  } else {
    // the best (lowest score) start of each person and day, then the top `limit` by the chosen sort: six rows are six different person-days
    const best = new Map<string, TimeRow>()
    for (const r of [...rows].sort(byScore)) if (!best.has(`${r.day}|${r.personId}`)) best.set(`${r.day}|${r.personId}`, r)
    shown = [...best.values()].sort(SORTS[sort]).slice(0, limit)
  }

  const openIds = new Set(rows.map((r) => r.id))
  const forced = input.includeForced && !input.onlyDay ? forcedRows(input, open.map((o) => o.day)).filter((r) => !openIds.has(r.id) && !passed(r.day, r.start)).slice(0, limit) : []
  return { rows: [...shown, ...forced], recommendedId: winner?.row.id ?? null, soonestId: soonest?.id ?? null, leastDrivingId: driving?.id ?? null, estimated: input.estimated ?? true }
}

/** Times that break a rule: each with its first problem. A hard problem (a person off the schedule) is never offered. Lowest score first. */
function forcedRows(input: FindTimeInput, openDays: string[]): TimeRow[] {
  const first = addDays(input.today, 1)
  const out: TimeRow[] = []
  const minutes = input.service.minutes
  for (let i = 0; i < FORCED_DAYS; i++) {
    const day = addDays(first, i)
    const openBefore = openDays.filter((d) => d < day).length
    for (const person of input.people) {
      if (person.active === false) continue
      const dayStart = person.hoursStart ?? "09:00"
      for (let start = FORCED_FIRST; start <= FORCED_LAST; start += 30) {
        const result = placementProblems({
          today: input.today,
          person: { ...person, name: input.names[person.id] ?? person.id },
          day,
          start: clock(start),
          minutes,
          kind: input.service.kind,
          place: input.property,
          service: input.serviceName ? { name: input.serviceName, bookableFrom: input.service.bookableFrom, bookableTo: input.service.bookableTo } : undefined,
          booked: input.booked,
          blocked: input.blocked,
          exceptVisitId: input.exceptVisitId,
          drive: input.drive,
        })
        // an open time is on the main list; a hard problem cannot be ticked past
        if (result.hard.length || result.soft.length === 0) continue
        const score = scoreSlot({ openDayIndex: openBefore, addedMinutes: result.addedMinutes, startIndex: startIndexOf(clock(start), dayStart), repair: input.service.kind === "repair" })
        out.push({ id: rowId(day, clock(start), person.id), day, start: clock(start), end: clock(start + minutes), personId: person.id, addedMinutes: result.addedMinutes, score, recommended: false, nextTo: null, forced: true, conflicts: [result.soft[0]!] })
      }
    }
  }
  // One row per person and day, the lowest score of that day's times that break a rule: the list shows what each day would cost, not forty starts of one Saturday.
  const best = new Map<string, TimeRow>()
  for (const r of out.sort(byScore)) if (!best.has(`${r.day}|${r.personId}`)) best.set(`${r.day}|${r.personId}`, r)
  return [...best.values()]
}
