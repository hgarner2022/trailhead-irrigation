import { googleCalendarUrl } from "@/emails/calendar"
import { RYAN_DOES, filledLine, moneyLine, whenText } from "@/emails/format"
import { ryanSetsDayLine, timeLaterLine, type ContactChannel } from "@/lib/portal/channel-words"
import type { Pass } from "@/lib/admin/types"
import { SCHEDULE_NOTE } from "@/lib/booking/pass-words"
import { timingLine } from "@/lib/portal/preference-words"

/** The two calendar buttons under a dated visit: Google's link, and the signed .ics file for Apple and Outlook once the server has one. */
export interface CalendarLinks {
  google: string
  ics?: string
}

/** One line of "What happens next": the visit's day (the lead, in the display face), what Ryan does there, and its calendar buttons. */
export interface NextLine {
  key: string
  lead: string
  text: string
  /** said when the day the customer picked filled up before the card was saved */
  note?: string
  calendar?: CalendarLinks
}

const NAME = { "turn-on": "spring turn-on", inspection: "mid-season inspection", blowout: "fall blowout" } as const

const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`

/**
 * What the pass the customer holds promises, from the visits on it (a visit past its window is not on the pass, so it is not here):
 * each dated visit with its day and window, what Ryan does and the calendar buttons; a visit with no day says Ryan sets it. Then
 * the confirmation timeline and the money line with the amounts the pass holds. `chosen` is what the customer picked, so a day
 * that moved says so. `channel` is how the day messages reach the customer (a text to the mobile the checkout asks for), so the lines name it.
 */
export function nextLines(pass: Pass, chosen: readonly { kind: string; day: string }[] = [], channel?: ContactChannel | null, preferred: readonly string[] = []): NextLine[] {
  const visits = pass.visits.filter((v) => v.kind === "turn-on" || v.kind === "inspection" || v.kind === "blowout")
  const lines: NextLine[] = visits.map((v) => {
    const name = capital(NAME[v.kind])
    // A visit months away took only a timing preference: it says so and says when it is scheduled (the booking form's words); a visit with no open day to offer says Ryan sets it.
    if (!v.scheduledOn && preferred.includes(v.kind)) {
      const pref = v.kind === "turn-on" ? pass.turnOnPreference : v.kind === "blowout" ? pass.blowoutPreference : (pass.inspectionPreference ?? "recommended")
      return { key: v.kind, lead: `Preference: ${timingLine(v.kind, pref, pass.timing)}`, text: `${name}. ${SCHEDULE_NOTE}` }
    }
    if (!v.scheduledOn) return { key: v.kind, lead: v.window, text: `${name}. ${ryanSetsDayLine(channel)}` }
    // A time the customer chose is stated at once with its day; a day with no chosen time says the time is texted the day before.
    const timed = v.timeChosen && v.startTime ? v.startTime : null
    const when = timed ? `${name}.` : `${name}. ${timeLaterLine(channel)}`
    const wanted = chosen.find((c) => c.kind === v.kind)?.day
    const google = googleCalendarUrl({ id: v.id ?? v.kind, name: NAME[v.kind], day: v.scheduledOn, startTime: timed, location: `${pass.town}, CO`, icsUrl: v.calendarUrl ?? "" })
    return { key: v.kind, lead: whenText(v.scheduledOn, timed), text: `${when} ${RYAN_DOES[v.kind]}`, ...(wanted && wanted !== v.scheduledOn ? { note: filledLine(wanted, v.scheduledOn) } : {}), calendar: { google, ...(v.calendarUrl ? { ics: v.calendarUrl } : {}) } }
  })
  if (visits.length > 0) {
    lines.push({ key: "charge", lead: "What you pay", text: moneyLine(visits.map((v) => ({ name: NAME[v.kind], amount: v.amount })), pass.cardLast4) })
  }
  return lines
}
