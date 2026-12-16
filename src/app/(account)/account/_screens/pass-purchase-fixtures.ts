// Season Passes as a customer sees them right after buying on a date (docs/plans/2026-11-20-season-pass-booking-research.md): the April buyer has the spring turn-on booked at an exact day and time and the
// fall blowout with only a preference; the January buyer has two preferences and no day. Visit ids match `passJob` (v1, v2) so the same stories read the visit's exact time from `times`.
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { Pass } from "@/lib/admin/types"
import type { BookedTimes } from "@/lib/portal/booked-time"
import { passJob, passOf } from "./account-fixtures"

const base = snapshot.passes[0] as Pass
void base

/** April 14 2027: the turn-on is Wednesday, April 28 at 10:30 am; the blowout is "Preference: Our recommended, late October". Read off `passJob`, so the pass card, the next visit and the plan agree. */
export const aprilPass: Pass = passOf(passJob)
export const aprilTimes: BookedTimes = { v1: "10:30" }

/** January 12 2027: two preferences, no day for either. */
export const januaryPass: Pass = {
  ...aprilPass,
  turnOnPreference: "earlier",
  blowoutPreference: "later",
  visits: [
    { ...aprilPass.visits[0]!, scheduledAt: undefined, scheduledOn: undefined, startTime: undefined },
    aprilPass.visits[1]!,
  ],
}
