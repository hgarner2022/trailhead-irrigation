/**
 * The pure derivations behind PassPageScreen: each visit's row (name, when,
 * state), the card on file line and the season caption. Kept out of the
 * screen so the wording can be unit tested.
 */
import { timingMonthName, type SeasonTiming } from "@/lib/settings/season-windows"
import { withinCutoffOn } from "@/lib/portal/change-day"
import type { Pass, PassVisit, TimingPreference } from "@/lib/admin/types"
import { earlierPasses } from "@/lib/pass/current"
import { TIME_ZONE, preferenceOf, preferencePhrase, writtenDate } from "@/lib/admin/format"
import { formatMoney } from "@/lib/admin/metrics"
import { customerFacingFirstName } from "@/lib/portal/words"
import { timeLaterLine, type ContactChannel } from "@/lib/portal/channel-words"
import { passVisitJob, visitPaidTotal, type JobState } from "@/lib/admin/jobs"
import { SCHEDULE_NOTE } from "@/lib/booking/pass-words"
import { addOnOf, visitPrice } from "@/lib/season-pass"
import { clock12 } from "@/lib/booking/day-time"
import { timingLine, type PreferenceKind } from "@/lib/portal/preference-words"

/** "Preference: Our recommended, mid October": a saved timing in the one phrasing the Season Pass tab uses. */
export const prefStatement = (kind: PreferenceKind, preference: TimingPreference, timing?: SeasonTiming) => `Preference: ${timingLine(kind, preference, timing)}`

export const VISIT_NAMES: Record<PassVisit["kind"], string> = { "turn-on": "Spring turn-on", inspection: "Mid-season inspection", blowout: "Fall blowout" }

export type RowStatus = JobState

export interface VisitRow {
  kind: PassVisit["kind"]
  name: string
  /** the date once there is one, else the customer's preference, else the window (the inspection's July) */
  when: string
  status: RowStatus
  /** the customer's word for the state: Done, Booked, Preference, or July while the inspection waits for its day */
  label: string
}

/** The visit's job state, from the one derivation the admin uses (`src/lib/admin/jobs.ts`). */
export const visitStatus = (visit: PassVisit): RowStatus => passVisitJob({}, visit, "", TIME_ZONE).state

const FINISHED: readonly RowStatus[] = ["done", "charged", "charge-failed"]
const HAS_DAY: readonly RowStatus[] = ["scheduled", "routed"]

/** The pass's preference for a visit in the customer's words; the inspection has one only when it was added with a preference. */
function preferenceWords(visit: PassVisit, pass: Pass): string | null {
  const preference = preferenceOf(pass, visit.kind)
  return preference ? prefStatement(visit.kind, preference, pass.timing) : null
}

export function visitRow(visit: PassVisit, pass: Pass): VisitRow {
  const status = visitStatus(visit)
  const preference = preferenceWords(visit, pass)
  const when = visit.completedAt ? writtenDate(visit.completedAt) : visit.scheduledAt ? writtenDate(visit.scheduledAt) : (preference ?? visit.window)
  const label = FINISHED.includes(status) ? "Complete" : HAS_DAY.includes(status) ? "Booked" : preference ? "Preference" : visit.window
  return { kind: visit.kind, name: VISIT_NAMES[visit.kind], when, status, label }
}

const OPEN: readonly RowStatus[] = ["needs-a-day", "scheduled", "routed"]

/**
 * Whether the customer may cancel this visit from the Season Pass tab: the visit page's one flow (`CancelVisitSheet`, `visits.cancelSelf`, which makes a pass visit the pass skip), offered on a
 * visit that has not happened and is not canceled or skipped, until the cut-off (`withinCutoffOn`, the saved closed days; 24 hours by default); inside it the visit's own page offers Text Ryan.
 */
export const cancelsOnline = (visit: PassVisit, today: string, cutoffDays?: number): boolean => Boolean(visit.id) && OPEN.includes(visitStatus(visit)) && !withinCutoffOn(visit.scheduledOn, today, cutoffDays)

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

/** "Tuesday, May 5" for a booked visit, with the first name of who is coming when it has someone: "Tuesday, May 5 with Ryan". Null before a day is set or once the visit is done. */
export function bookedWhen(visit: PassVisit, start?: string): string | null {
  if (!visit.scheduledAt || visit.completedAt) return null
  const weekday = WEEKDAYS[new Date(`${visit.scheduledAt.slice(0, 10)}T12:00:00Z`).getUTCDay()]
  const who = customerFacingFirstName(visit.personName)
  return `${weekday}, ${writtenDate(visit.scheduledAt)}${start ? ` at ${clock12(start)}` : ""}${who ? ` with ${who}` : ""}`
}

/** The visit's price ("$145") and what it includes, both from its line; the description is absent when the line has none. */
export function visitLineInfo(visit: PassVisit): { price: string; description?: string } {
  return { price: formatMoney(visit.amount), ...(visit.description ? { description: visit.description } : {}) }
}

export const visitRows = (pass: Pass): VisitRow[] => pass.visits.map((v) => visitRow(v, pass))

/** The turn-on and the blowout can be moved by the customer until a day is set; the inspection has no preference. */
export const canChange = (visit: PassVisit): visit is PassVisit & { kind: "turn-on" | "blowout" } => visit.kind !== "inspection" && !visit.scheduledAt && !visit.completedAt

export type HeadlineAction = "change-day" | "update-card" | "book" | null

export interface Headline {
  title: string
  line: string
  action: HeadlineAction
  /** the visit the action is about, when there is one */
  kind?: PassVisit["kind"]
}

const upcoming = (pass: Pass) => pass.visits.find((v) => !v.completedAt)

/**
 * The one thing that matters to this customer right now, read top to bottom:
 * a failed card first, then cancelled, then the next
 * visit, then a season that is done (the pass renews by itself). Hannah, 2026-11-13: "think through the different states".
 */
export function passHeadline(pass: Pass, today: string, channel?: ContactChannel | null): Headline {
  if (pass.status === "cancelled") return { title: "This pass is canceled.", line: "We won't charge you again. Book any visit online whenever you like.", action: "book" }
  if (pass.cardFailedAt) return { title: "Your card didn't go through.", line: "Update it and we'll try again. Your visits stay as they are until then.", action: "update-card" }
  const next = upcoming(pass)
  if (!next) return { title: `Your ${pass.season} season is complete.`, line: `We'll email you in January about ${pass.season + 1}.`, action: null }
  const row = visitRow(next, pass)
  // A visit with a time somebody chose says it at once, the way the booking says it; a day with no chosen time says the time is texted the day before.
  if (next.scheduledAt && next.startTime) return { title: `Next up: ${row.name.toLowerCase()}, ${writtenDate(next.scheduledAt)} at ${clock12(next.startTime)}.`, line: "", action: "change-day", kind: next.kind }
  if (next.scheduledAt) return { title: `Next up: ${row.name.toLowerCase()}, ${writtenDate(next.scheduledAt)}.`, line: timeLaterLine(channel), action: "change-day", kind: next.kind }
  // A visit with no day yet is never a prompt to pick one: it reads its preference and that we schedule it (below).
  const done = pass.visits.filter((v) => v.completedAt)
  const last = done[done.length - 1]
  const lastWords = last ? `${VISIT_NAMES[last.kind]} done ${writtenDate(last.completedAt!)}. ` : ""
  const when = next.kind === "inspection" && !preferenceOf(pass, "inspection") ? `in ${next.window}` : preferencePhrase(next.kind, preferenceOf(pass, next.kind) ?? "recommended", pass.timing)
  // A visit with a preference and no day says the preference and when it is scheduled (Hannah, Nov 20 2026); the July inspection, an add-on, keeps its own line.
  const tell = SCHEDULE_NOTE
  const asked = next.kind === "inspection" && !preferenceOf(pass, "inspection") ? `${row.name} ${when}. ${tell}` : `${prefStatement(next.kind, preferenceOf(pass, next.kind) ?? "recommended", pass.timing)}. ${tell}`
  return { title: last ? `${lastWords}Next up: ${row.name.toLowerCase()}, ${when}.` : `Your ${pass.season} season is reserved.`, line: last ? tell : asked, action: null, kind: next.kind }
}

/** "3 of 3 visits done, $385 paid" for an earlier season; a skipped or canceled season says how many were done. */
export function seasonSummary(pass: Pass): string {
  const done = pass.visits.filter((v) => v.completedAt).length
  const paid = pass.visits.reduce((sum, v) => sum + visitPaidTotal(v), 0)
  const visits = `${done} of ${pass.visits.length} visit${pass.visits.length === 1 ? "" : "s"} done`
  return paid > 0 ? `${visits}, $${paid.toLocaleString("en-US")} paid` : visits
}

/** Earlier seasons newest first, the current ones (one per home) left out. */
export const earlierSeasons = (passes: Pass[], ...current: Pass[]): Pass[] => earlierPasses(passes, current)

/** "08/28" from the stored "2028-08". */
export const expiry = (yearMonth: string) => `${yearMonth.slice(5, 7)}/${yearMonth.slice(2, 4)}`

/** the card's own brand; sample passes that name none read Visa */
const cardBrandWord = (pass: Pick<Pass, "cardBrand">) => (pass.cardBrand === undefined ? "Visa" : pass.cardBrand ? pass.cardBrand.charAt(0).toUpperCase() + pass.cardBrand.slice(1) : "Card")

/** "Visa ending 4242, expires 08/28". A pass sold by the office may have no card: the customer pays at each visit, or adds one here. */
export function cardLine(pass: Pass): string {
  if (!pass.cardLast4) return "No card on file yet. Pay at each visit by check, Venmo or cash, or add a card and we charge it after each visit."
  const ending = `${cardBrandWord(pass)} ending ${pass.cardLast4}`
  return pass.cardExpires ? `${ending}, expires ${expiry(pass.cardExpires)}` : ending
}

/** The one line on the plan about how it is paid: after each visit, to the card on file, or at each visit when there is none. The card itself is changed on Details. */
export const chargeLine = (pass: Pick<Pass, "cardLast4" | "cardBrand">): string => (pass.cardLast4 ? `You pay after each visit, to your ${cardBrandWord(pass)} ending ${pass.cardLast4}.` : "No card on file yet. You pay at each visit.")

/** The card button's verb: a pass with a card updates it, a pass with none adds one. Both open Stripe's hosted page. */
export const cardAction = (pass: Pick<Pass, "cardLast4">): string => (pass.cardLast4 ? "Update your card" : "Add your card")

/** One line under the season line: what is next, or that the season is done. */
export function seasonCaption(pass: Pass): string {
  const next = pass.visits.find((v) => !v.completedAt)
  if (!next) return `Every visit is complete. We'll email you in January about ${pass.season + 1}.`
  const row = visitRow(next, pass)
  if (next.scheduledAt) return `Next up: ${row.name.toLowerCase()} on ${row.when}.`
  if (next.kind === "blowout") return `${prefStatement("blowout", pass.blowoutPreference, pass.timing)}. ${SCHEDULE_NOTE}`
  if (next.kind === "turn-on") return `${prefStatement("turn-on", pass.turnOnPreference, pass.timing)}. ${SCHEDULE_NOTE}`
  return `Next up: ${row.name.toLowerCase()} in ${row.when}.`
}

/**
 * The pass with the July inspection added, as the Season Pass tab shows it: a day picked reads as a scheduled visit (a day only, the time comes the day before), a preference as the
 * customer's timing line. The visit goes in date order. Used by the prototype, where nothing is saved; the live page reads the saved visit.
 */
export function withInspection(pass: Pass, choice: { day: string } | { preference: TimingPreference } | undefined, zones = pass.zones): Pass {
  if (pass.visits.some((v) => v.kind === "inspection")) return pass
  const visit: PassVisit = { kind: "inspection", window: timingMonthName("inspection", pass.timing), amount: visitPrice(addOnOf(), zones), ...(choice && "day" in choice ? { scheduledAt: `${choice.day}T08:00:00`, scheduledOn: choice.day } : {}) }
  const at = pass.visits.findIndex((v) => v.kind === "blowout")
  const visits = at < 0 ? [...pass.visits, visit] : [...pass.visits.slice(0, at), visit, ...pass.visits.slice(at)]
  return { ...pass, visits, ...(choice && "preference" in choice ? { inspectionPreference: choice.preference } : {}) }
}
