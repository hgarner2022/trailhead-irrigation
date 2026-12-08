// What the office's visit plans read, for one field stop (pure; Storybook only). The field's stops are the admin's visits read for one person; the office's footer, dialogs and collect plan want the whole visit,
// so this puts the stop's current state (done, how it is paid, its price) back on the visit behind it and reads `visitFacts`, `visitFooter` and `visitBar` exactly as the visit panel does.
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, AdminPayment, Client, SoldJob, Visit, VisitKind } from "@/lib/admin/types"
import { visitFacts, type VisitFacts } from "../visit-panel-model"
import type { FieldStop } from "./field-model"
import type { ConfirmFacts } from "../design/confirm-copy"
import { money } from "@/lib/admin/format"
import { formatPhone } from "@/lib/format/contact"
import type { PageLine } from "../design/record-page-model"

const KIND: Record<string, VisitKind> = { "Spring turn-on": "turn-on", "Mid-season inspection": "inspection", "Fall blowout": "blowout", Repair: "repair" }

const methodOf = (word: string): AdminPayment["method"] => (/check/i.test(word) ? "check" : /cash/i.test(word) ? "cash" : /card/i.test(word) ? "card_on_file" : "venmo")

/** The visit as the stop reads now: done or not, with the payment rows its money word says. */
export function visitOfStop(stop: FieldStop): Visit {
  const base: Visit = stop.visit ?? { id: stop.id, clientId: `client-${stop.id}`, clientName: stop.customer, town: stop.town, kind: KIND[stop.service] ?? "repair", status: "scheduled", isPass: stop.isPass, jobberUrl: "", jobId: `job-${stop.id}`, scheduledOn: stop.day }
  const paid = stop.money === "paid"
  const payments: AdminPayment[] = paid ? (base.payments?.length ? base.payments : [{ id: `pay-${stop.id}`, visitId: stop.id, amount: stop.price, method: methodOf(stop.moneyWord), status: "succeeded" }]) : []
  const { invoice: _invoice, billSent: _billSent, ...rest } = base
  return { ...rest, status: stop.done ? "completed" : "scheduled", ...(stop.done ? { completedOn: stop.day } : { completedOn: undefined }), price: stop.price, payments, ...(stop.money === "bill-sent" ? { billSent: true } : {}), ...(stop.yard ? { property: stop.yard } : {}) }
}

/** The one line a stop's job has: the service at the stop's price (an unpriced visit is 0, and its amount is typed). */
export const jobOfStop = (stop: FieldStop, visit: Visit): SoldJob =>
  ({ id: visit.jobId ?? `job-${stop.id}`, customerId: visit.clientId, visitIds: [visit.id], lines: [{ id: `line-${stop.id}`, name: stop.service, description: stop.included, quantity: 1, unitPrice: stop.price, taxable: false, visitId: visit.id }] }) as unknown as SoldJob

/** The stop's customer, from what the stop carries. */
export const clientOfStop = (stop: FieldStop, visit: Visit): Client => ({ id: visit.clientId, firstName: stop.firstName, lastName: stop.customer.split(" ").slice(1).join(" ") || undefined, address: stop.street, town: stop.town, jobberUrl: "", hasPass: stop.isPass, ...(stop.phone ? { phone: stop.phone } : {}), ...(stop.card ? { card: stop.card } : {}) }) as Client

/** `visitFacts` for a stop. `today` is the Mountain day the app is on. */
export function factsOfStop(stop: FieldStop, today: string, lines?: readonly PageLine[]): VisitFacts {
  const visit = visitOfStop(stop)
  const job = jobOfStop(stop, visit)
  const data = { ...(snapshot as unknown as AdminData), clients: [clientOfStop(stop, visit)], visits: [visit], passes: [], jobs: [lines ? { ...job, lines: lines.map((l) => ({ id: l.id, name: l.name, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, taxable: false, visitId: visit.id, ...(l.canceled ? { cancelledAt: today } : {}) })) } : job] } as AdminData
  return visitFacts(data, visit.id, today)!
}

/** The facts the office's confirmations and Send a message read, for a stop: the customer's first name, how they are reached, the street, the amount and the person who is coming. */
export function confirmFactsOf(stop: FieldStop, facts: VisitFacts, who: string): ConfirmFacts {
  const phone = facts.client?.phone
  return {
    first: stop.firstName,
    customer: stop.customer,
    who,
    channel: phone ? "text" : "email",
    ...(facts.client?.email ? { email: facts.client.email } : {}),
    firstText: !facts.messages.some((m) => m.channel === "sms"),
    service: stop.service.toLowerCase(),
    amount: money(facts.price),
    phone: phone ? formatPhone(phone) : "",
    address: stop.street,
    dueOn: "",
  }
}
