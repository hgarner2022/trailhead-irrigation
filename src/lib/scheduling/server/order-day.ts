import "server-only"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { hoursOf } from "@/lib/admin/people"
import { mapPoint } from "@/lib/geocode"
import { timeChosen } from "@/lib/portal/window-told"
import { orderStops } from "../order"
import { defaultMinutes } from "../types"

const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`

/**
 * Orders one person's day and stores it: `stop_order` from 1, and `start_time` from the person's day start (9:00 unless their hours say otherwise), each Season Pass visit starting when
 * the one before it ends (its own length, or the kind's usual one). A one-off job's visit gets its stop order and keeps the
 * time it was given: none means "Any time", and ordering the day never turns that into 8:00 (the office picks a time or the
 * customer is told a day only). A time somebody CHOSE (`timeChosen`: the office gave it when it placed the visit) is never restacked: the visit keeps its time and only takes its stop order; the visits
 * stacked after it start no earlier than it ends. App-computed from the visits' geocoded points; a visit with no point goes last. The person
 * starts at the centre of the day's most common town. Returns the visit ids in order.
 *
 * `stack: false` (every move, pick, cancel and edit; docs/plans/2026-11-25-scheduler-design.md 5.3: nothing automatic changes a visit's time) writes `stop_order` only, so moving or freeing one visit never writes
 * another visit's `start_time`. The default still stacks, for the scheduler run and the checkout, which time a Season Pass visit when it is first placed.
 */
export async function orderDay(db: Database, { personId, day }: { personId: string; day: string }, opts: { stack?: boolean } = {}): Promise<string[]> {
  const rows = await db
    .select({ visit: s.visit, town: s.property.town, lat: s.property.lat, lng: s.property.lng, season: s.job.season })
    .from(s.visit)
    .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
    .innerJoin(s.job, eq(s.job.id, s.visit.jobId))
    .where(and(eq(s.visit.personId, personId), eq(s.visit.scheduledOn, day), eq(s.visit.status, "scheduled")))
  if (rows.length === 0) return []
  const counts = new Map<string, number>()
  for (const r of rows) counts.set(r.town, (counts.get(r.town) ?? 0) + 1)
  const town = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0] as (typeof rows)[number]["town"]
  const { lat, lng } = mapPoint({ lat: null, lng: null, town })
  const order = orderStops(rows.map((r) => ({ id: r.visit.id, lat: r.lat, lng: r.lng })), { lat, lng })
  // The day starts when the person's day starts (`hoursOf`: their saved hours, else 9 to 5), the one truth for hours.
  const [person] = await db.select({ hoursStart: s.person.hoursStart, hoursEnd: s.person.hoursEnd }).from(s.person).where(eq(s.person.id, personId))
  const start = hoursOf(person ?? {}).start
  const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
  let minute = toMinutes(start)
  const chosen = await timeChosen(db, rows[0]!.visit.organizationId, rows.filter((r) => r.season !== null).map((r) => ({ id: r.visit.id, scheduledOn: day, startTime: r.visit.startTime })))
  // A booked time is a fixed place in the day: the visits that are stacked go around it, never onto it.
  const fixed = rows.filter((r) => chosen.has(r.visit.id)).map((r) => ({ from: toMinutes(r.visit.startTime!), to: toMinutes(r.visit.startTime!) + (r.visit.durationMinutes ?? defaultMinutes(r.visit.kind)) }))
  const clear = (at: number, length: number) => {
    for (const f of [...fixed].sort((a, b) => a.from - b.from)) if (at < f.to && f.from < at + length) at = f.to
    return at
  }
  for (const [i, id] of order.entries()) {
    const { visit, season } = rows.find((r) => r.visit.id === id)!
    // A job with a season is a Season Pass: the app times its visits. Any other job's visit keeps its own time, or none. With `stack: false` nobody's time is written.
    if (season === null || opts.stack === false) {
      await db.update(s.visit).set({ stopOrder: i + 1 }).where(eq(s.visit.id, id))
      continue
    }
    if (chosen.has(id)) {
      await db.update(s.visit).set({ stopOrder: i + 1 }).where(eq(s.visit.id, id))
      minute = Math.max(minute, toMinutes(visit.startTime!) + (visit.durationMinutes ?? defaultMinutes(visit.kind)))
      continue
    }
    const length = visit.durationMinutes ?? defaultMinutes(visit.kind)
    minute = clear(minute, length)
    await db.update(s.visit).set({ stopOrder: i + 1, startTime: clock(minute), startChosenBy: null, startChosenAt: null }).where(eq(s.visit.id, id))
    minute += length
  }
  return order
}
