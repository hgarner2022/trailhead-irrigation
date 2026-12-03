import type { PortalJobType } from "@/api/v1/portal/schemas"
import { line, priceOf, TODAY, visit } from "@/app/(account)/account/_screens/account-fixtures"
import type { Booked, BookedPassSummary } from "@/app/(booking)/booking/_screens/BookingForm"
import { clock12 } from "@/lib/booking/day-time"
import { CATALOGUE } from "@/lib/booking/services"
import { cutoffWords, withinCutoffOn, type ChangeState } from "@/lib/portal/change-day"
import type { ServiceKind } from "@/lib/services"

// What the customer books or buys in the walk, as the account's own jobs (the shape `jobs.list` sends), so the Home, Your visits, A visit and Season Pass steps show it from then on, with its exact day and time
// and the catalogue's price for her zones. Pure; nothing is sent.

const MONTH = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleString("en-US", { month: "long", timeZone: "UTC" })

/** What a customer may do online with a visit on a day, read on `today`: inside the last 24 hours the screen says Text Ryan, so a new visit for tomorrow starts there. */
export const changeStates = (day: string | null, today = TODAY): { reschedule: ChangeState; cancel: ChangeState; cancelsBy: string | null } =>
  day ? (withinCutoffOn(day, today) ? { reschedule: "text", cancel: "text", cancelsBy: null } : { reschedule: "yes", cancel: "yes", cancelsBy: cutoffWords({ scheduledOn: day }) }) : { reschedule: "no", cancel: "yes", cancelsBy: null }

const KIND_OF: Record<string, ServiceKind> = { repair: "repair", "spring-turn-on": "turn-on", "fall-blowout": "blowout", inspection: "inspection" }

/** A one-off booked in the form, as the job it becomes: one visit with the day and exact time picked, priced by the catalogue at the zones booked. */
export function jobFromBooking(b: Booked, today = TODAY): { job: PortalJobType; times: Record<string, string>; visitId: string } {
  const entry = CATALOGUE.find((e) => e.name === b.service)
  const kind = (entry && KIND_OF[entry.key]) || "repair"
  const zones = b.zones ?? 8
  const price = entry && typeof entry.amount === "function" ? entry.amount(zones) : typeof entry?.amount === "number" ? entry.amount : priceOf(kind, zones)
  // the id is the booking's own, so a booking told twice is one job
  const slug = `${b.service}-${b.day}-${b.start}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  const id = `job_booked_${slug}`
  const vid = `vb_${slug}`
  const money = `$${price} unpaid`
  return {
    job: {
      id, name: b.service, kind: kind === "repair" ? "repair" : "other", passId: null, season: null, passNumber: null, soldOn: today, canceled: false, open: true, stage: "open", address: b.street, town: b.town,
      lines: [line(`l_${vid}`, b.service, price, vid, null, entry?.included ?? null)],
      total: price, money: { paid: 0, owed: price, words: money },
      visits: [visit({ id: vid, jobId: id, kind, name: b.service, status: "scheduled", scheduledOn: b.day, window: clock12(b.start), month: MONTH(b.day), mustBeHome: false, price, ...changeStates(b.day, today) })],
      payments: [], invoices: [],
    },
    times: { [vid]: b.start },
    visitId: vid,
  }
}

const NAME: Record<string, string> = { "turn-on": "Spring turn-on", inspection: "Mid-season inspection", blowout: "Fall blowout" }
/** The month a visit with only a preference is expected in (the account's own words: May, July, October). */
const WINDOW_MONTH: Record<string, string> = { "turn-on": "May", inspection: "July", blowout: "October" }

/** A Season Pass bought in the form, as its job: each visit with the day and time picked (a visit open now) or the timing preference chosen (a visit months away), priced by the catalogue at the zones bought. */
export function jobFromPass(p: BookedPassSummary, today = TODAY): { job: PortalJobType; times: Record<string, string> } {
  const kindOf = (k: string): ServiceKind => k as ServiceKind
  const rows = p.visits.map((v) => ({ v, id: `vp_${v.kind}`, price: priceOf(kindOf(v.kind), p.zones) }))
  const total = rows.reduce((n, r) => n + r.price, 0)
  const id = "job_pass_bought"
  return {
    job: {
      id, name: `Season Pass ${p.season}`, kind: "pass", passId: id, season: p.season, passNumber: `TH-${p.season}-0002`, soldOn: today, canceled: false, open: true, stage: "open", address: p.street, town: p.town,
      lines: rows.map((r) => line(`l_${r.id}`, NAME[r.v.kind]!, r.price, r.id)),
      total, money: { paid: 0, owed: total, words: `$${total} unpaid` },
      visits: rows.map(({ v, id: vid, price }) =>
        visit({
          id: vid, jobId: id, kind: kindOf(v.kind), name: NAME[v.kind]!, status: v.day ? "scheduled" : "unscheduled", scheduledOn: v.day, window: v.day && v.start ? clock12(v.start) : null,
          month: v.day ? MONTH(v.day) : WINDOW_MONTH[v.kind]!, mustBeHome: false, price, preference: v.preference, ...changeStates(v.day, today),
        }),
      ),
      payments: [], invoices: [],
    },
    times: Object.fromEntries(rows.flatMap(({ v, id: vid }) => (v.day && v.start ? [[vid, v.start]] : []))),
  }
}
