// The customer's words for a timing preference, in one place for the account's three doors to it (Details › Preferences, the Season Pass tab, and the quiet banner on Home and the
// Season Pass tab when we ask), and for the "Preference request" message (docs/plans/2026-11-19-customer-side-design.md, "Account structure (Nov 22 2026)").
//
// Hannah, Nov 22 2026: "what they prefer for spring turn-ons: our recommended, mid season, late season". The data model has three values (`TimingPreference`: earlier,
// recommended, later). There is no fourth value, so "Our recommended" IS the middle one: the same value, named for what it is to the customer, with the month words under it.
// Early and late are "Early season" and "Late season". The month words follow the days each choice really names (`preferenceLabel` over `preferenceWords`; Hannah, Dec 16 2026): with the
// seed dates the turn-on reads Late April, Early May, Late May and the blowout Early October, Mid October, Early November.
// The only sentence about scheduling is the one Hannah allowed (`SCHEDULE_NOTE`); nothing here is a promise she did not make.
import type { TimingPreference } from "@/lib/admin/types"
import { TIMING_PREFERENCES, preferenceLabel } from "@/lib/admin/format"
import { SCHEDULE_NOTE } from "@/lib/booking/pass-words"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { dayLaterLine, type ContactChannel } from "./channel-words"

export type TimingKind = "turn-on" | "blowout"
/** The visits a timing preference can be given for: the two, and the July inspection the customer adds. */
export type PreferenceKind = TimingKind | "inspection"

/** The visits a customer states a timing for, in the order of the season. */
export const TIMING_KINDS: readonly TimingKind[] = ["turn-on", "blowout"]

export const TIMING_NAME: Record<TimingKind, string> = { "turn-on": "spring turn-on", blowout: "fall blowout" }
export const TIMING_TITLE: Record<TimingKind, string> = { "turn-on": "Spring turn-on", blowout: "Fall blowout" }

/** The three choices, in calendar order. The value in the data is the key. */
export const TIMING_CHOICES: readonly TimingPreference[] = TIMING_PREFERENCES
export const TIMING_LABEL: Record<TimingPreference, string> = { earlier: "Early season", recommended: "Our recommended", later: "Late season" }

/** "Early May": the month words for the days a choice names (Early, Mid or Late with the month, read from the dates the choice really covers, never typed). */
export const timingMonth = (kind: PreferenceKind, preference: TimingPreference, timing?: SeasonTiming) => preferenceLabel(kind, preference, timing)

/** "Our recommended, early May": a saved choice in one line. */
export const timingLine = (kind: PreferenceKind, preference: TimingPreference, timing?: SeasonTiming) => {
  const month = timingMonth(kind, preference, timing)
  return `${TIMING_LABEL[preference]}, ${month.charAt(0).toLowerCase()}${month.slice(1)}`
}

/** What a visit with no day and no preference reads, on the account and in the Season Pass confirmation. */
export const NOT_SCHEDULED = "Not scheduled yet"

/**
 * What a visit with no day reads (Hannah, Nov 22 2026: a visit months away takes only a preference, and we schedule it about two weeks before and tell the customer). A Season Pass visit
 * reads its preference in her words and the one sentence she allowed; any other waiting visit says it is not scheduled and that we will tell the customer, by their channel, when it is. Never a prompt to pick a day.
 */
export function waitingDay(kind: string, preference: TimingPreference | null | undefined, channel?: ContactChannel | null, timing?: SeasonTiming): { heading: string; detail: string } {
  if (preference && (kind === "turn-on" || kind === "blowout" || kind === "inspection")) return { heading: timingLine(kind, preference, timing), detail: SCHEDULE_NOTE }
  return { heading: NOT_SCHEDULED, detail: dayLaterLine(channel) }
}

/** What is asked, as a heading: "When would you like your fall blowout?" */
export const timingQuestion = (kind: TimingKind) => `When would you like your ${TIMING_NAME[kind]}?`

/** The one sentence that says what happens next, Hannah's: we schedule it about two weeks before and tell the day. */
export const TIMING_NEXT = SCHEDULE_NOTE

/** What happens when a Preference request goes unanswered, in Hannah's words (Nov 30 2026): the scheduler uses Our recommended, and the customer can change it later. Said only where we ask. */
export const TIMING_UNANSWERED = "We'll still set a time for you, and you can change it later."

/** The preference kept for every season: where it is changed. */
export const TIMING_KEPT = "We use your choice every season."
