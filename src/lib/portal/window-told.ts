import "server-only"
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { timeIsChosen, type PlacementEvent } from "./time-chosen"

/** Past this many visits the day-before rows of the whole organization are read instead of a list of ids. */
const ID_LIST_LIMIT = 500

/** The `message_log` key of a visit's day-before message, the one `dayBeforeMessages` writes. */
export const dayBeforeKey = (visitId: string, day: string) => `${visitId}-${day}`

/**
 * Which of these visits have had their window told: the `day-before` message row for the visit on its present day exists
 * (docs/plans/2026-11-18-customer-portal-architecture.md section 4). A day is a promise and a window is a message, so a customer
 * (and every text, email and card that states a time) sees a window only from this fact, never from `visit.start_time` alone.
 * A visit that moved has a row for its old day, which is not this day's, so it reads as not told until a new row exists.
 */
export async function windowTold(db: Database, organizationId: string, visits: readonly { id: string; scheduledOn: string | null }[]): Promise<Set<string>> {
  const dated = visits.filter((v) => v.scheduledOn)
  if (!dated.length) return new Set()
  const rows = await db
    .select({ visitId: s.messageLog.visitId, key: s.messageLog.key })
    .from(s.messageLog)
    // past a few hundred visits (the admin's whole-organization load) the ids are not listed: a key names its own visit and day, so another visit's row never matches
    .where(and(eq(s.messageLog.organizationId, organizationId), eq(s.messageLog.kind, "day-before"), dated.length <= ID_LIST_LIMIT ? inArray(s.messageLog.visitId, dated.map((v) => v.id)) : undefined))
  const keys = new Set(rows.map((r) => r.key))
  return new Set(dated.filter((v) => keys.has(dayBeforeKey(v.id, v.scheduledOn!))).map((v) => v.id))
}

/** A visit as `timeChosen` reads it: `isPass` is whether its job is a Season Pass (left out, it is read as one: the stricter rule). */
export interface PlacedVisit {
  id: string
  scheduledOn: string | null
  startTime: string | null
  isPass?: boolean
}

/**
 * Which of these visits have a start time somebody CHOSE (`timeIsChosen`): a one-off's time, or a pass visit whose stored time still equals the time its newest `visit.scheduled` / `visit.moved` event recorded.
 * The customer or the office picked it, so it is a promise from the moment it is booked, not a message told the day before.
 */
export async function timeChosen(db: Database, organizationId: string, visits: readonly PlacedVisit[]): Promise<Set<string>> {
  const timed = visits.filter((v) => v.scheduledOn && v.startTime)
  if (!timed.length) return new Set()
  // The stored fact first (`visit.start_chosen_by`, written with the time by `bookVisitTime`): a visit that has it is chosen, whatever else happened to its day.
  // Only a visit with no fact (a time written before the fact existed) falls back to reading the newest placement event.
  const stored = await db.select({ id: s.visit.id }).from(s.visit).where(and(eq(s.visit.organizationId, organizationId), inArray(s.visit.id, timed.map((v) => v.id)), isNotNull(s.visit.startChosenBy)))
  const fact = new Set(stored.map((r) => r.id))
  const legacy = timed.filter((v) => !fact.has(v.id))
  if (!legacy.length) return fact
  const rows = await db
    .select({ visitId: s.event.visitId, detail: s.event.detail })
    .from(s.event)
    .where(and(eq(s.event.organizationId, organizationId), inArray(s.event.kind, ["visit.scheduled", "visit.moved"]), inArray(s.event.visitId, legacy.map((v) => v.id))))
    .orderBy(desc(s.event.at), desc(s.event.id))
  const newest = new Map<string, PlacementEvent>()
  for (const r of rows) if (r.visitId && !newest.has(r.visitId)) newest.set(r.visitId, { detail: r.detail })
  return new Set([...fact, ...legacy.filter((v) => timeIsChosen({ isPass: v.isPass ?? true, startTime: v.startTime }, newest.get(v.id))).map((v) => v.id)])
}

/** The visits whose start time a customer may see: the day-before text told it, or it was chosen. (Who is coming stays with `windowTold`.) */
export async function timeShown(db: Database, organizationId: string, visits: readonly PlacedVisit[]): Promise<Set<string>> {
  const [told, chosen] = await Promise.all([windowTold(db, organizationId, visits), timeChosen(db, organizationId, visits)])
  return new Set([...told, ...chosen])
}
