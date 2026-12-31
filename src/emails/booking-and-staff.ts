import { longDay, whenText, whoIsComingFirst } from "./format"
import { calendarLinks, visitAsk, visitSummary } from "./date-messages"
import { button, compose, customerDoc, summary } from "./layout"
import type { AdminAlertData, BookingConfirmationData, NotClosedCrewData, RenderedEmail } from "./types"

export function bookingConfirmationEmail(d: BookingConfirmationData): RenderedEmail {
  const v = d.visit
  // With no account link the reader is not the customer on file (src/lib/messaging/booker.ts): the change goes through Ryan.
  const { ask, action } = visitAsk(d, { late: !d.accountUrl })
  const out = customerDoc(d, {
    // CP 3 (inventory section 3): "We remind you the day before" is true by either channel; the text promise was not.
    preheader: v.startTime ? "Add it to your calendar below." : "We remind you the day before. Add it to your calendar below.",
    title: `Your ${v.name} is booked`,
    lead: `${whoIsComingFirst(v)} will be there ${whenText(v.day, v.startTime)}.${v.startTime ? "" : " We remind you the day before."}`,
    parts: [visitSummary(v), ...(ask ? [ask] : []), action, calendarLinks(v, d.company)],
    why: "You are getting this because you booked a visit with Trailhead.",
  })
  return { subject: `Your ${d.serviceName} is booked for ${longDay(v.day)}`, ...out }
}

/** The crew's morning note about visits nobody marked done; goes to the office, not a customer. */
export function notClosedCrewEmail(d: NotClosedCrewData): RenderedEmail {
  const n = d.visits.length
  const out = compose({
    origin: d.origin,
    company: d.company,
    preheader: n === 1 ? "Open Home to mark it complete." : "Open Home to mark them complete.",
    title: "Late",
    lead: n === 1 ? "One visit is late. It had its day and was not marked complete. Nothing charges until it is." : `${n} visits are late. They had their day and were not marked complete. Nothing charges until they are.`,
    parts: [summary({ facts: d.visits.map((v) => [v.name, `${v.customer}, ${v.town}, ${longDay(v.day)}`] as [string, string]) }), button(`${d.origin}/admin`, "Open Home")],
    why: "A note for the Trailhead crew.",
  })
  return { subject: n === 1 ? "1 visit is late" : `${n} visits are late`, ...out }
}

export function adminAlertEmail(d: AdminAlertData): RenderedEmail {
  const out = compose({ origin: d.origin, company: d.company, preheader: "Open it in the admin to see the rest.", title: d.title, lead: d.detail, parts: [button(`${d.origin}${d.path}`, "Open it in the admin")], why: "A note for the Trailhead office." })
  return { subject: d.title, ...out }
}
