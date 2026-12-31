import "server-only"
import { noticeFrom } from "@/api/v1/schedule/offers"
import type { Ctx } from "@/api/core/context"
import { ownOffers, ownPersonId } from "@/api/v1/visible"
import { seasonVisitPlan, type PassVisitPlan } from "@/lib/booking/pass-visits"
import { lowestScore, type OfferSlot } from "@/lib/scheduling/offer"
import { holderOf } from "@/lib/scheduling/server/holds"
import { loadOpenDays } from "@/lib/scheduling/server/offers"
import type { Town } from "@/lib/scheduling/types"
import type { SeasonTiming } from "@/lib/settings/season-windows"

/**
 * The open days and exact start times for the July inspection added to a pass already sold ("Add July inspection" on the account; docs/plans/2026-12-01-pass-timing-rule.md), by the same rule
 * the booking form's pass path reads (`bookings.passDays`): the inspection's window in the pass's own season, booked on a day and a time when it is open now or opens within
 * `timing.exactWithinDays`, else by a Preference. The days run from the later of tomorrow and the opening day to the closing day, on the one offer rule for the pass's yard (its town and zones),
 * the caller's own holds counting as free; a tech is offered only their own starts. `passes.inspectionDays` answers it and `passes.addInspection` books from it, so a time shown is a time accepted.
 */
export interface InspectionDays {
  plan: PassVisitPlan
  /** each open day with its slots (the person each belongs to), soonest first; empty for a Preference */
  open: { day: string; slots: OfferSlot[] }[]
  /** the one slot to recommend: the lowest score across the days */
  best: { day: string; start: string; personId: string } | null
}

const plusDay = (day: string) => new Date(new Date(`${day}T12:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10)

export async function inspectionDays(ctx: Ctx, pass: { season: number; town: string; zones: number }, timing: SeasonTiming, day: string): Promise<InspectionDays> {
  const plan = seasonVisitPlan("inspection", pass.season, day, timing)
  if (plan.mode !== "exact") return { plan, open: [], best: null }
  const tomorrow = plusDay(day)
  const first = plan.opens > tomorrow ? plan.opens : tomorrow
  const { open } = await loadOpenDays(ctx.db, { organizationId: ctx.organizationId, kind: "inspection", town: pass.town as Town, zones: pass.zones || undefined, season: pass.season, today: day, noticeFrom: noticeFrom(ctx), holder: holderOf(ctx), onlyPersonId: ownPersonId(ctx), now: ctx.now }, 120)
  const inRange = ownOffers(ctx, open.filter((o) => o.day >= first && o.day <= plan.closes).map((o) => ({ day: o.day, slots: o.slots })))
  const pick = lowestScore(inRange.flatMap((o) => o.slots.map((slot) => ({ day: o.day, slot }))))
  return { plan, open: inRange, best: pick ? { day: pick.day, start: pick.slot.start, personId: pick.slot.personId } : null }
}
