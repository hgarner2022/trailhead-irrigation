"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { scheduleCheck, scheduleFindTime } from "@/api/v1/schedule/find"
import { scheduleSuggest } from "@/api/v1/schedule/suggest"
import { foundOf, type FindQuery, type FoundTimes, type PlaceProblems } from "@/lib/admin/find-times"
import type { OfferedDay } from "@/lib/admin/schedule-offers"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { jevAvailable } from "@/lib/jev/door"
import { failure, type ActionOutcome } from "./act"

// The live Schedule's one read that is not part of the page's data (docs/DESIGN.md, "The live Schedule"): the days the offer rule gives each visit, asked for after the page has drawn so the Schedule
// does not wait on it. It only reads (`schedule.suggest` holds, books, records and sends nothing) and does not refresh the page, so a screen can ask again whenever it needs. A tech asks only about their own
// visits (the API answers not found for a colleague's and offers only their own starts).

// New job's Find a time (docs/plans/2026-11-25-scheduler-design.md, 7.7) reads the same way, through `schedule.findTime` and `schedule.check` below; a tech is shown only their own schedule's times.
const place = (q: FindQuery) => ({ ...(q.propertyId ? { propertyId: q.propertyId } : { town: q.town }), serviceKey: q.serviceKey, ...(q.zones ? { zones: q.zones } : {}), ...(q.minutes ? { minutes: q.minutes } : {}) })

/** `schedule.findTime`: the best few openings, with the ones that break a rule behind "Show all times". */
export const findTimes = async (q: FindQuery): Promise<ActionOutcome<FoundTimes>> => {
  await requireAdmin("tech")
  try {
    const found = foundOf(await callApi(await ctxFromSession(), scheduleFindTime, { ...place(q), includeForced: "true", sort: "recommended", limit: 6 } as never))
    return { ok: true, data: jevAvailable() ? { ...found, jev: true } : found }
  } catch (error) {
    return failure(error)
  }
}

/** `schedule.findTime` for one day: every open start of it, for "I can only do Thursday". */
export const findDayTimes = async (q: FindQuery & { day: string }): Promise<ActionOutcome<FoundTimes>> => {
  await requireAdmin("tech")
  try {
    return { ok: true, data: foundOf(await callApi(await ctxFromSession(), scheduleFindTime, { ...place(q), day: q.day, oneDay: "true", sort: "soonest", limit: 12 } as never)) }
  } catch (error) {
    return failure(error)
  }
}

/** `schedule.check`: what putting the job on this person's day (at a start, or any time) breaks, in the engine's words. */
export const checkPlace = async (q: FindQuery & { day: string; personId: string; start?: string }): Promise<ActionOutcome<PlaceProblems>> => {
  await requireAdmin("tech")
  try {
    const out = await callApi(await ctxFromSession(), scheduleCheck, { ...(q.propertyId ? { propertyId: q.propertyId } : { town: q.town }), serviceKey: q.serviceKey, personId: q.personId, day: q.day, ...(q.start ? { start: q.start } : {}), ...(q.minutes ? { durationMinutes: q.minutes } : {}) } as never)
    return { ok: true, data: { problems: [...out.hard, ...out.soft].map((c) => c.words) } }
  } catch (error) {
    return failure(error)
  }
}

/** `schedule.suggest`: the offered days by visit id; a visit the API leaves out (done, canceled, not sold) is not in the answer. */
export const suggestDays = async (visitIds: string[]): Promise<ActionOutcome<Record<string, OfferedDay[]>>> => {
  await requireAdmin("tech")
  try {
    const out = await callApi(await ctxFromSession(), scheduleSuggest, { visitIds })
    return { ok: true, data: Object.fromEntries(out.visits.map((v) => [v.id, v.days])) }
  } catch (error) {
    return failure(error)
  }
}
