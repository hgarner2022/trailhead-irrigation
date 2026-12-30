import "server-only"
import { and, eq, isNotNull, ne, notInArray, sql } from "drizzle-orm"
import { ApiError } from "@/api/core/errors"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { defaultMinutes } from "../types"

/**
 * The one writer of a booked time (docs/plans/2026-12-03-exact-time-backend-changes.md items 1, 3 and 5). A visit's time is a fact somebody chose:
 * `start_chosen_by` says who (the customer from the offered slots, or the office), `start_chosen_at` is the database clock at the moment it was booked.
 * A time that has this fact is never changed by anything automatic: not ordering the day, not Place or Place all, not the scheduler run, not the
 * nightly runs. Only a person (the customer's own change, or the office's move) writes it again.
 */
export type StartChosenBy = "customer" | "office"

/** The refusal for a day or time that is not on offer (any more): the app's existing sentence for it, so the screen never shows a new one. */
export const SLOT_REFUSAL = "That day is not one of the days on offer; pick another."

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** The columns that write a booked time, or clear it when there is none. The stamp is the database clock, so two writers are ordered by the one clock. */
export function bookedTimeColumns(start: string | null | undefined, by: StartChosenBy) {
  return start
    ? { startTime: start, startChosenBy: by, startChosenAt: sql`clock_timestamp()` as unknown as Date }
    : { startTime: null, startChosenBy: null, startChosenAt: null }
}

/** True when this visit has the fact: somebody chose its time. */
export const hasBookedTime = (v: { startTime: string | null; startChosenBy: string | null }) => Boolean(v.startTime) && v.startChosenBy !== null

/**
 * After a booked time is written: whether another booked visit of the same person and day overlaps it and was written first (by the database clock, then by id).
 * Both of two callers who raced for one slot check after both have written, so exactly one finds the other first and loses; the winner never loses to the loser.
 */
async function lostTheRace(db: Database, visitId: string): Promise<boolean> {
  const [mine] = await db.select().from(s.visit).where(eq(s.visit.id, visitId))
  if (!mine || !mine.personId || !mine.scheduledOn || !mine.startTime || !mine.startChosenAt) return false
  const others = await db
    .select()
    .from(s.visit)
    .where(and(eq(s.visit.organizationId, mine.organizationId), eq(s.visit.personId, mine.personId), eq(s.visit.scheduledOn, mine.scheduledOn), ne(s.visit.id, mine.id), notInArray(s.visit.status, ["cancelled", "skipped"]), isNotNull(s.visit.startChosenBy), isNotNull(s.visit.startChosenAt)))
  const a0 = toMinutes(mine.startTime)
  const a1 = a0 + (mine.durationMinutes ?? defaultMinutes(mine.kind))
  return others.some((o) => {
    if (!o.startTime || !o.startChosenAt) return false
    const b0 = toMinutes(o.startTime)
    const b1 = b0 + (o.durationMinutes ?? defaultMinutes(o.kind))
    if (!(a0 < b1 && b0 < a1)) return false
    const first = o.startChosenAt.getTime() - mine.startChosenAt!.getTime()
    return first < 0 || (first === 0 && o.id < mine.id)
  })
}

export interface BookTimeInput {
  visitId: string
  personId: string
  day: string
  /** "HH:MM"; none books the day only (no time) */
  start: string | null
  by: StartChosenBy
  /** the time is the one the visit already had: who chose it (if anyone did) stays as it was */
  keepChoice?: boolean
  /** a customer's booking checks that nobody took an overlapping time at the same moment; the office may double book on purpose */
  guardRace: boolean
}

/**
 * Puts the visit on the person's day and writes the time as a booked fact, in one update (the visit leaves its stop order to be set again). With
 * `guardRace` the write is checked against a booking made at the same moment and undone, with the refusal, when it lost.
 */
export async function bookVisitTime(db: Database, input: BookTimeInput): Promise<void> {
  const [before] = await db.select().from(s.visit).where(eq(s.visit.id, input.visitId))
  if (!before) return
  // On my way made the visit Active on its day with its person (`started_at`): another day or another person and it is no longer active work. A new time on the same day keeps it.
  const leftItsDay = before.scheduledOn !== input.day || before.personId !== input.personId
  await db
    .update(s.visit)
    .set({ status: "scheduled", personId: input.personId, scheduledOn: input.day, ...(input.keepChoice ? { startTime: input.start } : bookedTimeColumns(input.start, input.by)), awaitingPick: false, stopOrder: null, exception: null, notDoneReason: null, ...(leftItsDay ? { startedAt: null } : {}) })
    .where(eq(s.visit.id, input.visitId))
  if (!input.start || !input.guardRace) return
  if (await lostTheRace(db, input.visitId)) {
    await db
      .update(s.visit)
      .set({ status: before.status, personId: before.personId, scheduledOn: before.scheduledOn, startTime: before.startTime, startChosenBy: before.startChosenBy, startChosenAt: before.startChosenAt, startedAt: before.startedAt, awaitingPick: before.awaitingPick, stopOrder: before.stopOrder, exception: before.exception, notDoneReason: before.notDoneReason })
      .where(eq(s.visit.id, input.visitId))
    throw new ApiError("unprocessable", SLOT_REFUSAL)
  }
}
