import "server-only"
import { noticeFrom } from "@/api/v1/schedule/offers"
import { and, eq } from "drizzle-orm"
import { ApiError } from "@/api/core/errors"
import { resolvePersonId } from "@/api/v1/people/handlers"
import { who } from "@/api/v1/visits/schemas"
import { emitEvent } from "@/api/v1/webhooks/deliver"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { visitName } from "@/lib/events/names"
import { orderDay } from "@/lib/scheduling/server/order-day"
import { bookedTimeColumns, hasBookedTime, SLOT_REFUSAL } from "@/lib/scheduling/server/book-time"
import { loadOpenDays } from "@/lib/scheduling/server/offers"
import { consumeHold, holderOf } from "@/lib/scheduling/server/holds"
import type { Ctx } from "@/api/core/context"
import type { LatLng } from "@/lib/scheduling/order"
import type { Town } from "@/lib/scheduling/types"
import { recommendedRecord } from "@/lib/scheduling/recommended-record"
import { openSlots, personFor, type Slot } from "./area-days"

export interface ChosenDayInput {
  kind: "turn-on" | "inspection" | "blowout"
  day: string
  /** the person offered with the day: their id, or for one season the id of the truck they were made from ("truck-1"). Left out by a customer, who is never told who is free (scheduler design 5.2): the person whose slot is open at that start */
  personId?: string
  start: string
}

/** Where a visit ended up when its chosen day was gone: the day it was asked for and the day it got. */
export interface ShiftedDay {
  visitId: string
  kind: string
  from: string
  to: string
}

const pickable = (row: { id: string; organizationId: string; kind: string }, town: string) => ({ id: row.id, organizationId: row.organizationId, kind: row.kind, town })

/** The person's own id, or null for an id (person or legacy truck) the organization does not know. */
async function knownPersonId(db: Database, organizationId: string, id: string): Promise<string | null> {
  try {
    return await resolvePersonId({ db, organizationId }, id)
  } catch (error) {
    if (error instanceof ApiError && error.code === "not_found") return null
    throw error
  }
}

/** Who is asking: the caller's holds are theirs to book over (`loadOpenDays` treats every other caller's hold as busy) and are used up once the time is booked. */
export type ChosenDayCaller = Pick<Ctx, "principal" | "clientIp" | "now" | "organizationId">

/** Where the yard is, when the caller knows: the point of its street and its zone count, so a time is checked exactly as it was offered. */
export interface ChosenDayPlace {
  point?: LatLng | null
  zones?: number
}

/**
 * Whether the day AND the start the customer tapped is still an open slot of that person (the one offer rule), the caller's own hold on it counting as free.
 * A person the organization does not know is `null` (the day is not stored, as before); a time that is open is the person's id; one that is not is `false`.
 */
async function openFor(db: Database, organizationId: string, caller: ChosenDayCaller | undefined, kind: string, chosen: ChosenDayInput, town: string, season: number, today: string, visitId?: string, place: ChosenDayPlace = {}, seen?: (days: OpenDays) => void): Promise<string | null | false> {
  // a named person is checked as before; with none named, the slot open at that day and start names its own person
  const named = chosen.personId ? await knownPersonId(db, organizationId, chosen.personId) : undefined
  if (chosen.personId && !named) return null
  const { open } = await loadOpenDays(db, { organizationId, kind, town: town as Town, point: place.point, zones: place.zones, ...(visitId ? { visitId } : {}), season, today, noticeFrom: caller ? noticeFrom(caller) : null, ...(caller ? { holder: holderOf(caller), now: caller.now } : {}) })
  seen?.(open)
  const slot = open.find((o) => o.day === chosen.day)?.slots.find((x) => x.start === chosen.start && (named === undefined || x.personId === named))
  return slot ? slot.personId : false
}

type OpenDays = Awaited<ReturnType<typeof loadOpenDays>>["open"]

/**
 * Refuses, before anything is sold, a day the customer picked that is not an open time any more (another caller booked or holds it): the app's own sentence for it, so the screen sends the
 * customer back to pick again. The caller's own hold on a time does not count against it. A person the organization does not know is left to `holdChosenDays` (that visit waits for the scheduler).
 */
export async function assertChosenDaysOpen(db: Database, organizationId: string, caller: ChosenDayCaller, days: ChosenDayInput[], town: string, season: number, today: string, place: ChosenDayPlace = {}): Promise<Partial<Record<ChosenDayInput["kind"], OpenDays>>> {
  // the open days read for each visit are answered, so a caller can say what was recommended without asking again
  const read: Partial<Record<ChosenDayInput["kind"], OpenDays>> = {}
  for (const chosen of days) if ((await openFor(db, organizationId, caller, chosen.kind, chosen, town, season, today, undefined, place, (open) => (read[chosen.kind] = open))) === false) throw new ApiError("unprocessable", SLOT_REFUSAL)
  return read
}

/**
 * Holds the days the customer picked on the pending pass's visits: day, person and the exact start, the visit still
 * `unscheduled`. A held day counts against that person's day (the scheduler reads every visit assigned to someone), so two buyers are not
 * offered the last place. The time must still be open by the one offer rule, the caller's own hold on it (`schedule.hold`) counting as free, and the hold is used up once the
 * time is on the visit. With `strict` a time that is not open any more is refused with the app's own sentence (`passes.create`: the customer picks again); otherwise it is not stored
 * and that visit waits for the scheduler, as is a day with a person the organization does not know.
 */
export async function holdChosenDays(db: Database, jobId: string, days: ChosenDayInput[], town: string, season: number, today: string, opts: { caller?: ChosenDayCaller; strict?: boolean } & ChosenDayPlace = {}): Promise<number> {
  const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, jobId))
  // Every day is checked before any is written, so a refusal leaves no visit half booked.
  const planned: { visitId: string; personId: string; chosen: ChosenDayInput }[] = []
  for (const v of visits) {
    const chosen = days.find((d) => d.kind === v.kind)
    if (!chosen) continue
    const personId = await openFor(db, v.organizationId, opts.caller, v.kind, chosen, town, season, today, v.id, opts)
    if (personId === false && opts.strict) throw new ApiError("unprocessable", SLOT_REFUSAL)
    if (personId) planned.push({ visitId: v.id, personId, chosen })
  }
  for (const { visitId, personId, chosen } of planned) {
    // saved as a booked time the customer chose: the scheduler and the ordering of the day never move it
    await db.update(s.visit).set({ personId, scheduledOn: chosen.day, ...bookedTimeColumns(chosen.start, "customer"), awaitingPick: false }).where(eq(s.visit.id, visitId))
    if (opts.caller) await consumeHold(db, opts.caller, { personId, day: chosen.day, start: chosen.start })
  }
  return planned.length
}

/**
 * Holds the days the office typed on a pass's visits, one day per visit kind. An open day is held with the person `personFor` picks,
 * with its window start; a day that is not open (a weekend, a full day, outside the window) is held as typed with the first
 * person with any open day, so `scheduleChosenDays` moves it to the next open day and records the move for the confirmation.
 * A kind with no open day at all is left with no day yet. Returns the kinds held.
 */
export async function holdOfficeDays(db: Database, jobId: string, days: Partial<Record<ChosenDayInput["kind"], string | undefined>>, town: string, season: number, today: string, only?: string): Promise<string[]> {
  const held: string[] = []
  const visits = await db.select().from(s.visit).where(eq(s.visit.jobId, jobId))
  for (const v of visits) {
    const day = days[v.kind as ChosenDayInput["kind"]]
    if (!day) continue
    // `only` is the technician making the sale: a day they give lands on their own day, never a colleague's (docs/plans/2026-12-02-tech-scope.md), with no time when they have none open
    const slots = await openSlots(db, pickable(v, town), today, season, only)
    const slot = personFor(slots, day) ?? slots[0]
    const personId = only ?? slot?.personId
    if (!personId) continue
    await db.update(s.visit).set({ personId, scheduledOn: day, startTime: slot?.day === day ? slot.start : null, awaitingPick: false }).where(eq(s.visit.id, v.id))
    held.push(v.kind)
  }
  return held
}

/** The slot a visit takes when its chosen day filled up: the next open day after it, else the earliest open one; none when nothing is open. */
export function nextOpen(slots: Slot[], chosenDay: string): Slot | undefined {
  const later = slots.filter((x) => x.day > chosenDay)
  const days = [...new Set((later.length ? later : slots).map((x) => x.day))].sort()
  return days[0] ? personFor(slots, days[0]) : undefined
}

/** What was recommended for each visit kind when its time was picked (`bookings.createPass`). */
export type Recommended = Record<string, { day: string; start: string } | null>

/**
 * Turns the held days into scheduled visits once the pass is active: each goes to its chosen person and day, or, when that filled up
 * since, on the next open day. The touched days are ordered. A visit with no held day stays for the scheduler; one that is
 * already scheduled is left alone, so the webhook and the page both calling this changes nothing the second time.
 */
export async function scheduleChosenDays(db: Database, jobId: string, town: string, season: number, today: string, now = new Date(), recommended?: Recommended, only?: string): Promise<ShiftedDay[]> {
  const visits = await db.select().from(s.visit).where(and(eq(s.visit.jobId, jobId), eq(s.visit.status, "unscheduled")))
  const shifted: ShiftedDay[] = []
  const touched = new Map<string, { personId: string; day: string }>()
  for (const v of visits) {
    if (!v.scheduledOn || !v.personId) continue
    // A booked time is never moved by the scheduler: it goes onto its person and day as chosen (two buyers could not both hold it, `holdChosenDays` checked it).
    if (hasBookedTime(v)) {
      await db.update(s.visit).set({ status: "scheduled", stopOrder: null }).where(eq(s.visit.id, v.id))
      touched.set(`${v.personId}|${v.scheduledOn}`, { personId: v.personId, day: v.scheduledOn })
      await emitEvent(db, v.organizationId, "visit.scheduled", { visitId: v.id, ...who(v.personId), scheduledOn: v.scheduledOn, from: null }, {
        about: "visit", aboutId: v.id, customerId: v.customerId, jobId: v.jobId, visitId: v.id, who: "system", at: now,
        detail: { name: visitName(v.kind), day: v.scheduledOn, from: null, personId: v.personId, ...(recommended && v.kind in recommended ? recommendedRecord(recommended[v.kind] ?? null, { day: v.scheduledOn, start: v.startTime }) : {}) },
      })
      continue
    }
    const slots = await openSlots(db, pickable(v, town), today, season, only)
    const stillOpen = slots.some((x) => x.day === v.scheduledOn && x.personId === v.personId)
    const slot = stillOpen ? { personId: v.personId, day: v.scheduledOn } : nextOpen(slots, v.scheduledOn)
    if (!slot) {
      await db.update(s.visit).set({ personId: null, scheduledOn: null, startTime: null, startChosenBy: null, startChosenAt: null, startedAt: null }).where(eq(s.visit.id, v.id))
      shifted.push({ visitId: v.id, kind: v.kind, from: v.scheduledOn, to: "" })
      continue
    }
    await db.update(s.visit).set({ status: "scheduled", personId: slot.personId, scheduledOn: slot.day, stopOrder: null, ...(stillOpen ? {} : { startTime: null, startChosenBy: null, startChosenAt: null, startedAt: null }) }).where(eq(s.visit.id, v.id))
    touched.set(`${slot.personId}|${slot.day}`, { personId: slot.personId, day: slot.day })
    if (!stillOpen) shifted.push({ visitId: v.id, kind: v.kind, from: v.scheduledOn, to: slot.day })
    await emitEvent(db, v.organizationId, "visit.scheduled", { visitId: v.id, ...who(slot.personId), scheduledOn: slot.day, from: null }, {
      about: "visit", aboutId: v.id, customerId: v.customerId, jobId: v.jobId, visitId: v.id, who: "system", at: now,
      detail: { name: visitName(v.kind), day: slot.day, from: null, personId: slot.personId },
    })
  }
  for (const t of touched.values()) await orderDay(db, t)
  return shifted
}
