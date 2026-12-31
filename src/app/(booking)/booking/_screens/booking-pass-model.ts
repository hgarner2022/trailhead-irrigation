// What the booking form says about a Season Pass bought on a date, pure (docs/plans/2026-11-20-season-pass-booking-research.md): the review receipt's lines, one per visit, and the lines of the booked card.
// A visit that is open now (or within a month) shows its exact day and time (the customer taps both); a visit that is months away shows its preference and, on the booked
// card, when it is scheduled; the July inspection months away is "Not scheduled yet" (`waitingDay`). A preference is named "Our recommended", "Early season" or "Late season" with its month, in the
// account's own words (`timingLine`; Hannah, Nov 23 2026). Each visit row says what it costs, and the review ends with the season total, as the checkout shows it (journeys audit finding 5).
import type { PriceLine } from "@/components/blocks/PriceLines"
import type { BookedVisitLine } from "@/components/blocks/BookedCard"
import type { TimingPreference } from "@/lib/admin/types"
import { dayAtTime, type DayTimePick } from "@/lib/booking/day-time"
import { exactVisits, passPlanFor, type PassPlan, type PassVisitPlan, type PlanKind } from "@/lib/booking/pass-visits"
import { RENEWAL_NOTE, SCHEDULE_NOTE } from "@/lib/booking/pass-words"
import { money } from "@/lib/booking/services"
import { SEASON_PASS_VISITS, visitPrice, type SeasonPassVisit } from "@/lib/season-pass"
import { timingLine } from "@/lib/portal/preference-words"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { longDay } from "@/lib/portal/words"
import type { BookedPassSummary } from "./booking-form-types"

export const VISIT_NAMES: Record<PlanKind, string> = { "turn-on": "Spring turn-on", inspection: "Mid-season inspection", blowout: "Fall blowout" }
/** "Spring turn-on", or "Spring turn-on 2028" for a visit that belongs to next season. */
export const visitName = (v: Pick<PassVisitPlan, "kind" | "season" | "nextSeason">) => (v.nextSeason ? `${VISIT_NAMES[v.kind]} ${v.season}` : VISIT_NAMES[v.kind])

type Picks = Record<string, DayTimePick>
type Prefs = Record<string, TimingPreference>

type Rates = readonly SeasonPassVisit[]
/** What a pass visit of a kind costs at a zone count, at the rates given (the pass entry's `passRates`, from the service rows), the defaults when left out. */
export const passVisitCost = (kind: PlanKind, zones: number, rates: Rates = SEASON_PASS_VISITS) => visitPrice(rates.find((r) => r.key === kind) ?? SEASON_PASS_VISITS.find((r) => r.key === kind)!, zones)

/** What a visit costs at the customer's zones: the only place the pass shows a price (a setup is not an order, so there is no total). */
export const visitCostWords = (kind: PlanKind, zones: number, rates?: Rates) => `${money(passVisitCost(kind, zones, rates))}`

/** The Season Pass offer's two price lines for a zone count: each visit of the pass and what it costs, exactly. */
export const upsellPrices = (today: string, zones: number, rates?: Rates, timing?: SeasonTiming) => passPlanFor(today, false, timing).visits.map((v) => ({ name: visitName(v), price: visitCostWords(v.kind, zones, rates) }))

/** "Preference: Our recommended, early May": the account's own phrasing (`timingLine`), so the form, the confirmation and the Season Pass tab read alike. */
export const choiceStatement = (kind: PlanKind, preference: TimingPreference, timing?: SeasonTiming) => `Preference: ${timingLine(kind, preference, timing)}`

/** What a visit with no day yet reads: its preference, or for the July inspection (which takes none) "Not scheduled yet" (`waitingDay`, the account's words). */
const waitingWords = (kind: PlanKind, prefs: Prefs, timing?: SeasonTiming) => choiceStatement(kind, prefs[kind] ?? "recommended", timing)

/**
 * The review receipt's lines for a pass: one per visit with what it costs and, under its name, its exact day and time or its preference. The turn-on the pass carries into next season has its
 * preference and no price: it is not sold here. The preference a visit booked exactly keeps for the seasons after is not said: it is changed in the account.
 */
export function passReceiptLines(plan: PassPlan, picks: Picks, prefs: Prefs, zones = 8, rates?: Rates, timing?: SeasonTiming): PriceLine[] {
  const visits = plan.visits.map((v): PriceLine => {
    const p = picks[v.kind]
    const when = v.mode === "exact" ? (p?.day ? (p.start ? dayAtTime(p.day, p.start) : longDay(p.day)) : "Unscheduled") : waitingWords(v.kind, prefs, timing)
    return { name: visitName(v), value: visitCostWords(v.kind, zones, rates), notes: [when] }
  })
  const renewal = plan.renewal.map((v): PriceLine => ({ name: visitName(v), value: "", notes: [waitingWords(v.kind, prefs, timing)] }))
  return [...visits, ...renewal]
}

/** What a Season Pass bought in the form holds, for the host (`onPassBooked`): each visit open now with the day and time picked, every other with its timing preference. */
export function passSummaryOf(plan: PassPlan, picks: Picks, prefs: Prefs, who: Omit<BookedPassSummary, "season" | "visits">): BookedPassSummary {
  const exact = (v: PassPlan["visits"][number]) => v.mode === "exact"
  return { ...who, season: plan.season, visits: plan.visits.map((v) => ({ kind: v.kind, day: exact(v) ? picks[v.kind]?.day ?? null : null, start: exact(v) ? picks[v.kind]?.start ?? null : null, preference: exact(v) ? null : prefs[v.kind] ?? "recommended" })) }
}

/** The booked card's lines and the visits with an exact day, from what the customer chose. */
export function bookedPassOf(name: string, plan: PassPlan, picks: Picks, prefs: Prefs, timing?: SeasonTiming): { name: string; lines: BookedVisitLine[]; exact: { kind: string; name: string; day: string; start: string | null }[] } {
  const lines = plan.visits.map((v): BookedVisitLine => {
    const p = picks[v.kind]
    if (v.mode === "exact") return { name: visitName(v), when: p?.day ? (p.start ? dayAtTime(p.day, p.start) : longDay(p.day)) : "Unscheduled" }
    return { name: visitName(v), when: waitingWords(v.kind, prefs, timing), note: SCHEDULE_NOTE }
  })
  const carried = plan.renewal.map((v): BookedVisitLine => ({ name: visitName(v), when: waitingWords(v.kind, prefs, timing), note: RENEWAL_NOTE }))
  const exact = exactVisits(plan).flatMap((v) => {
    const p = picks[v.kind]
    return p?.day ? [{ kind: v.kind, name: visitName(v), day: p.day, start: p.start }] : []
  })
  return { name, lines: [...lines, ...carried], exact }
}
