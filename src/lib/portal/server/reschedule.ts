import "server-only"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import { callApi } from "@/api/core/call"
import type { Ctx } from "@/api/core/context"
import { ApiError } from "@/api/core/errors"
import { scheduleHold } from "@/api/v1/schedule/handlers"
import { visitsAreaDays, visitsPick } from "@/api/v1/visits/handlers"
import type { Town } from "@/lib/admin/types"
import type { DayTimeOffer } from "@/lib/booking/day-time"
import { DAY_FAILED } from "@/lib/portal/words"
import { loadVisitService } from "@/lib/portal/server/visit-service"
import { timeOffersOf } from "@/lib/portal/time-offers"

// What the account's Reschedule does, with the caller's context given, so it is tested without Next: the open days with their exact times (`visits.areaDays`), the hold on the time
// the customer tapped (`schedule.hold`, as the booking form does), and the pick of a day AND a time (`visits.pick` with `start`). A refusal is answered in the handler's own words and
// never thrown: the sheet shows a sentence, not an error page.

export type Result = { ok: true } | { ok: false; message: string }

const failure = (error: unknown): Result => ({ ok: false, message: error instanceof ApiError && error.status < 500 ? error.message : DAY_FAILED })

/** The open days with their open start times for each visit given, up to five days each. A visit with nothing open (or one the 24-hour rule refuses) has an empty list, so the sheet says there are no open days. */
export async function loadTimeOffers(ctx: Ctx, visitIds: readonly string[], count = 5): Promise<Record<string, DayTimeOffer[]>> {
  const entries = await Promise.all(
    visitIds.map(async (id) => {
      try {
        return [id, timeOffersOf((await callApi(ctx, visitsAreaDays, { id, count })).offers)] as const
      } catch {
        return [id, []] as const
      }
    }),
  )
  return Object.fromEntries(entries)
}

/** Moves the visit to the day and time the customer tapped; the customer is texted the date and time. A time taken a moment ago answers the existing refusal wording. */
export async function pickTime(ctx: Ctx, visitId: string, pick: { day: string; start: string }): Promise<Result> {
  try {
    await callApi(ctx, visitsPick, { id: visitId, day: pick.day, start: pick.start })
    return { ok: true }
  } catch (error) {
    return failure(error)
  }
}

/** Holds the tapped time while the sheet is open so nobody else is offered it; best effort (the pick itself checks the time is still open, so a refused hold says nothing). */
export async function holdTime(ctx: Ctx, visitId: string, pick: { day: string; start: string }): Promise<boolean> {
  try {
    const [v] = await ctx.db
      .select({ id: s.visit.id, organizationId: s.visit.organizationId, kind: s.visit.kind, serviceId: s.visit.serviceId, town: s.property.town, zones: s.property.zones, season: s.job.season })
      .from(s.visit)
      .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
      .innerJoin(s.job, eq(s.job.id, s.visit.jobId))
      .where(and(eq(s.visit.id, visitId), eq(s.visit.organizationId, ctx.organizationId)))
    if (!v) return false
    const { serviceKey } = await loadVisitService(ctx.db, v, v.season !== null)
    await callApi(ctx, scheduleHold, { bookingKey: `reschedule-${visitId}`.slice(0, 64).padEnd(8, "0"), slots: [{ kind: v.kind, ...(serviceKey ? { service: serviceKey } : {}), town: v.town as Town, ...(v.zones ? { zones: v.zones } : {}), day: pick.day, start: pick.start }] })
    return true
  } catch {
    return false
  }
}
