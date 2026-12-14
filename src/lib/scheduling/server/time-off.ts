import "server-only"
import { and, asc, eq, gte, isNull, lte } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { loadBlocks } from "@/lib/jobber-feed"
import { addDays } from "../calendar"
import { blocksOfTimeOff, type TimeOffSpan } from "../time-off"
import type { BusyBlock } from "../types"

// Time off as the loaders read it (docs/plans/2026-11-25-scheduler-design.md, 6.1): the rows that are not removed, between two Mountain days.

export type TimeOffRow = typeof s.timeOff.$inferSelect

/** The time off that touches `from` to `to` (both Mountain days, inclusive; `to` left out is open-ended), the soonest first; `personId` narrows to one person. */
export async function loadTimeOff(db: Database, organizationId: string, from: string, to?: string, personId?: string): Promise<TimeOffRow[]> {
  return db
    .select()
    .from(s.timeOff)
    .where(and(eq(s.timeOff.organizationId, organizationId), isNull(s.timeOff.removedAt), gte(s.timeOff.toDay, from), to ? lte(s.timeOff.fromDay, to) : undefined, personId ? eq(s.timeOff.personId, personId) : undefined))
    .orderBy(asc(s.timeOff.fromDay), asc(s.timeOff.startTime), asc(s.timeOff.id))
}

export const spanOf = (r: TimeOffRow): TimeOffSpan => ({ personId: r.personId, fromDay: r.fromDay, toDay: r.toDay, startTime: r.startTime, endTime: r.endTime })

/**
 * The Jobber calendar's busy blocks and the people's time off, as one list of busy instants: what the scheduler run subtracts. `visits.move` and `visits.create`
 * read the Jobber blocks alone (`loadBlocks`), because the office may book over time off (the calendar warns "Ryan is off 1:00 to 3:00 pm"), as the design says.
 */
export async function loadBusyBlocks(db: Database, organizationId: string, from: Date, to: Date): Promise<BusyBlock[]> {
  const day = (d: Date) => d.toISOString().slice(0, 10)
  const [feed, off] = await Promise.all([loadBlocks(db, organizationId, from, to), loadTimeOff(db, organizationId, addDays(day(from), -1), addDays(day(to), 1))])
  return [...feed, ...blocksOfTimeOff(off.map(spanOf))]
}
