import { receiptEmail } from "@/emails/account-messages"
import type { InvoiceData, VisitCancelledData, VisitData } from "@/emails/types"
import { dateMovedText, dateSetText, invoiceText, onTheWayText, visitCancelledText } from "@/sms/texts"
import { priceOf } from "@/app/(account)/account/_screens/account-fixtures"
import type { FlowText } from "./FlowFrame"

// The texts and emails the flows show, each built by the real renderer over fixture facts (src/sms/texts.ts, src/emails/account-messages.ts).
export const ORIGIN = "https://www.trailheadirrigation.com"
const base = { origin: ORIGIN, firstName: "Andrea", accountUrl: `${ORIGIN}/account`, signInUrl: `${ORIGIN}/account/sign-in` }
const visitFacts = (day: string, startTime: string | null, over: Partial<VisitData["visit"]> = {}): VisitData["visit"] => ({
  id: "v1", name: "spring turn-on", day, startTime, who: "Ryan", address: "480 Briggs St", location: "480 Briggs St, Erie", icsUrl: `${ORIGIN}/api/visits/v1/calendar.ics?token=t`, visitUrl: `${ORIGIN}/account/visits/v1?t=abc`, ...over,
})

// "Reply STOP to opt out." ends the first text a number gets and no later one (`isFirstText`, src/lib/messaging/saved.ts). The date-set text opens each flow's thread, so it is the one that carries it.
const LATER = { optOut: false }
export const dateSet = (day: string, start: string | null): FlowText => ({ id: `set-${day}`, channel: "text", body: dateSetText({ ...base, visit: visitFacts(day, start) }, { optOut: true }) })
export const dateMoved = (day: string, start: string | null, id: string): FlowText => ({ id, channel: "text", body: dateMovedText({ ...base, visit: visitFacts(day, start) }, LATER) })
export const onMyWay = (day: string, start: string | null, id: string): FlowText => ({ id, channel: "text", body: onTheWayText({ ...base, visit: visitFacts(day, start) }, LATER) })
export const canceled = (day: string | null, id: string, serviceName = "spring turn-on"): FlowText => {
  const d: VisitCancelledData = { ...base, serviceName, address: "480 Briggs St", day, paid: 0, visitUrl: `${ORIGIN}/account/visits/v1?t=abc` }
  return { id, channel: "text", body: visitCancelledText(d, LATER) }
}
export const invoice = (id: string): FlowText => {
  const d: InvoiceData = { ...base, invoiceNumber: "INV-2027-0001", visitName: "sprinkler repair", address: "480 Briggs St", lines: [{ name: "Sprinkler repair", amount: priceOf("repair") }], total: priceOf("repair"), dueOn: "2027-04-22", payUrl: `${ORIGIN}/pay/inv_1?token=abc` } as InvoiceData
  return { id, channel: "text", body: invoiceText(d, LATER) }
}
export const receipt = (id: string, paidOn: string): FlowText => {
  const e = receiptEmail({ ...base, amount: priceOf("repair"), serviceName: "sprinkler repair", address: "480 Briggs St", paidOn, total: priceOf("repair"), card: "Visa ending 4242", nextLine: "", receiptUrl: null })
  const lines = e.text.split("\n").map((l) => l.trim()).filter(Boolean)
  return { id, channel: "email", subject: e.subject, body: lines.slice(0, 3).join(" ") }
}
