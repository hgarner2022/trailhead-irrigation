// Fixtures for the account stories and tests: customer-safe jobs as `jobs.list` sends them. ONE customer: Andrea Dalton, 480 Briggs St, Erie CO 80516, 8 zones, Visa ending 4242; Dana has only
// one-off jobs. `TODAY` is Wednesday, April 14, 2027, two weeks before the Wednesday, April 28 turn-on. Every amount is the catalogue price for her 8 zones (`priceOf`: turn-on $145, repair $145,
// fall blowout $115) and account-fixtures.test.ts holds every fixture to it.
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { instantOf } from "@/lib/admin/shape"
import type { Pass, PassVisit } from "@/lib/admin/types"
import type { PortalCustomerType, PortalJobType, PortalVisitType } from "@/api/v1/portal/schemas"
import { serviceCost, serviceFor, type ServiceKind } from "@/lib/services"

export const TODAY = "2027-04-14"
/** Her yard: eight zones. */
export const ZONES = 8
/** What a visit of a kind costs at a zone count, from the catalogue (`SERVICE_LIST`): the one place a fixture's price comes from. */
export const priceOf = (kind: ServiceKind, zones = ZONES): number => serviceCost(serviceFor(kind, zones)!, zones)!

const NO_MONEY = { tone: "none" as const, label: "", paymentIds: [] }

/** A visit as the API sends it: nothing told yet, nothing priced, nothing the customer may do, until the case says so. */
export const visit = (over: Partial<PortalVisitType> & Pick<PortalVisitType, "id" | "kind" | "name" | "status">): PortalVisitType => ({
  jobId: "job_pass", scheduledOn: null, completedOn: null, canceledOn: null, windowTold: false, window: null, month: null, personFirstName: null, price: 0, money: NO_MONEY, mustBeHome: false, notDoneReason: null, preference: null, reschedule: "no", cancel: "no", cancelsBy: null, ...over,
})

export const line = (id: string, name: string, unitPrice: number, visitId: string | null = null, cancelledAt: string | null = null, description: string | null = null) => ({ id, name, description, quantity: 1, unitPrice, taxable: false, cancelledAt, visitId })

/** The Season Pass bought in April: the near visit (the spring turn-on) was booked with a day AND a time, so its exact time shows at once; the far visit (the fall blowout) has only a preference and no day (Hannah, Dec 3 2026). */
export const passJob: PortalJobType = {
  id: "job_pass", name: "Season Pass 2027", kind: "pass", passId: "job_pass", season: 2027, passNumber: "TH-2027-0014", soldOn: "2027-03-02", canceled: false, open: true, stage: "open", address: "480 Briggs St", town: "Erie",
  lines: [line("l1", "Spring turn-on", priceOf("turn-on"), "v1", null, "8 zones, start up, check each head"), line("l2", "Fall blowout", priceOf("blowout"), "v2")],
  total: priceOf("turn-on") + priceOf("blowout"), money: { paid: 0, owed: priceOf("turn-on") + priceOf("blowout"), words: `$${priceOf("turn-on") + priceOf("blowout")} unpaid` },
  visits: [
    visit({ id: "v1", kind: "turn-on", name: "Spring turn-on", status: "scheduled", scheduledOn: "2027-04-28", window: "10:30 am", month: "May", mustBeHome: true, price: priceOf("turn-on"), reschedule: "yes", cancel: "yes", cancelsBy: "Monday, April 26, 11:59 pm" }),
    visit({ id: "v2", kind: "blowout", name: "Fall blowout", status: "unscheduled", month: "October", price: priceOf("blowout"), preference: "recommended", reschedule: "no", cancel: "yes" }),
  ],
  payments: [], invoices: [],
}

/** The turn-on has a day and no chosen time (Ryan set the day: Place, or a day-only Reschedule): the day shows and the time is texted the day before. The one state where "We'll text you the time the day before." is still true. */
export const passJobDayOnly: PortalJobType = { ...passJob, visits: [{ ...passJob.visits[0]!, window: null }, passJob.visits[1]!] }

/** September: the turn-on is done and the blowout has no day yet, only a timing preference we are asking for. The customer does not pick a day for it (we schedule it), so it offers no Reschedule or Cancel. */
export const passJobAsking: PortalJobType = {
  ...passJob,
  visits: [{ ...passJob.visits[0]!, status: "completed", scheduledOn: "2027-04-28", completedOn: "2027-04-28", reschedule: "no", cancel: "no", cancelsBy: null }, { ...passJob.visits[1]!, reschedule: "no", cancel: "no" }],
}

/** The turn-on once the day-before text went out (the day before, so inside the 24 hours): the window and who is coming are told, and Text Ryan replaces the buttons. */
export const passJobWindowTold: PortalJobType = { ...passJob, visits: [{ ...passJob.visits[0]!, windowTold: true, window: "10:30 am", personFirstName: "Ryan", reschedule: "text", cancel: "text", cancelsBy: null }, passJob.visits[1]!] }

/** The turn-on is inside 24 hours: Text Ryan and Call Ryan replace Reschedule and Cancel. */
export const passJobInsideCutoff: PortalJobType = { ...passJob, visits: [{ ...passJob.visits[0]!, reschedule: "text", cancel: "text", cancelsBy: null }, passJob.visits[1]!] }

/** The turn-on was canceled (a pass skip); the blowout is still ahead. */
export const passJobCanceledVisit: PortalJobType = {
  ...passJob, lines: [line("l1", "Spring turn-on", priceOf("turn-on"), "v1", "2027-04-10T12:00:00.000Z"), line("l2", "Fall blowout", priceOf("blowout"), "v2")], total: priceOf("blowout"), money: { paid: 0, owed: priceOf("blowout"), words: `$${priceOf("blowout")} unpaid` },
  visits: [visit({ id: "v1", kind: "turn-on", name: "Spring turn-on", status: "skipped", canceledOn: "2027-04-10", month: "May" }), passJob.visits[1]!],
}

/** A Season Pass that was canceled: its visits read Canceled. */
export const passJobCanceled: PortalJobType = {
  ...passJob, canceled: true, open: false, stage: "cancelled",
  visits: passJob.visits.map((v) => ({ ...v, status: "skipped" as const, scheduledOn: null, canceledOn: "2027-04-10", reschedule: "no" as const, cancel: "no" as const })),
}

/** A one-off turn-on, booked for May 12 at 1:00 pm (a one-off picks a day and an exact time), on a job of its own. */
export const oneOffJob: PortalJobType = {
  id: "job_turn_on", name: "Spring turn-on", kind: "other", passId: null, season: null, passNumber: null, soldOn: "2027-04-02", canceled: false, open: true, stage: "open", address: "12 Cottonwood Way", town: "Erie",
  lines: [line("l7", "Spring turn-on", priceOf("turn-on"), "v6", null, "Start up, run every zone, check each head")],
  total: priceOf("turn-on"), money: { paid: 0, owed: priceOf("turn-on"), words: `$${priceOf("turn-on")} unpaid` },
  visits: [visit({ id: "v6", jobId: "job_turn_on", kind: "turn-on", name: "Spring turn-on", status: "scheduled", scheduledOn: "2027-05-12", window: "1:00 pm", month: "May", price: priceOf("turn-on"), reschedule: "yes", cancel: "yes", cancelsBy: "Monday, May 10, 11:59 pm" })],
  payments: [], invoices: [],
}

export const repairJob: PortalJobType = {
  id: "job_repair", name: "Repair", kind: "repair", passId: null, season: null, passNumber: null, soldOn: "2026-11-03", canceled: false, open: true, stage: "done", address: "480 Briggs St", town: "Erie",
  lines: [line("l3", "Repair", priceOf("repair"), "v3")],
  total: priceOf("repair"), money: { paid: priceOf("repair"), owed: 0, words: "Paid" },
  visits: [visit({ id: "v3", jobId: "job_repair", kind: "repair", name: "Repair", status: "completed", scheduledOn: "2026-11-03", completedOn: "2026-11-03", personFirstName: "Ryan", windowTold: true, price: priceOf("repair"), money: { tone: "paid", label: "Paid", paymentIds: ["pay_1"] } })],
  payments: [{ id: "pay_1", visitId: "v3", amount: priceOf("repair"), method: "card_on_file", reference: null, paidOn: "2026-11-03", refundsPaymentId: null, receiptUrl: "https://pay.stripe.com/receipts/example" }],
  invoices: [],
}

/** A repair done Thursday, April 8 that owes $145, with an invoice sent the same day (14 days to pay), due Thursday, April 22: the invoice the walk and the Home stories show on April 14. */
export const invoicedJob: PortalJobType = {
  ...repairJob, id: "job_invoiced", name: "Repair", soldOn: "2027-04-06", total: priceOf("repair"), money: { paid: 0, owed: priceOf("repair"), words: "Invoice sent" },
  lines: [line("l4", "Repair", priceOf("repair"), "v4")],
  visits: [visit({ id: "v4", jobId: "job_invoiced", kind: "repair", name: "Repair", status: "completed", scheduledOn: "2027-04-08", completedOn: "2027-04-08", personFirstName: "Ryan", windowTold: true, price: priceOf("repair"), money: { tone: "invoice-sent", label: "Invoice sent, due Apr 22", paymentIds: [] } })],
  payments: [], invoices: [{ id: "inv_1", number: "INV-2027-0001", total: priceOf("repair"), sentOn: "2027-04-08", dueOn: "2027-04-22", paidOn: null, status: "sent", payUrl: "/pay/inv_1?token=abc" }],
}

/** Part paid by check: $80 of $145 in, the rest unpaid, no invoice. */
export const partPaidJob: PortalJobType = {
  ...repairJob, id: "job_part", soldOn: "2027-02-10", total: priceOf("repair"), money: { paid: 80, owed: priceOf("repair") - 80, words: `$${priceOf("repair") - 80} unpaid` },
  lines: [line("l5", "Repair", priceOf("repair"), "v5"), line("l6", "Extra head", 20, null, "2027-02-11T12:00:00.000Z")],
  visits: [visit({ id: "v5", jobId: "job_part", kind: "repair", name: "Repair", status: "completed", scheduledOn: "2027-02-10", completedOn: "2027-02-10", personFirstName: "Ryan", windowTold: true, price: priceOf("repair"), money: { tone: "unpaid", label: `$${priceOf("repair") - 80} unpaid`, paymentIds: ["pay_2"] } })],
  payments: [{ id: "pay_2", visitId: "v5", amount: 80, method: "check", reference: "1043", paidOn: "2027-02-12", refundsPaymentId: null, receiptUrl: null }],
  invoices: [],
}

/** A repair done Thursday, March 18, invoiced the same day, due Thursday, April 1: past due on April 14. */
export const pastDueJob: PortalJobType = {
  ...invoicedJob, id: "job_late", soldOn: "2027-03-16",
  visits: [{ ...invoicedJob.visits[0]!, id: "v7", jobId: "job_late", scheduledOn: "2027-03-18", completedOn: "2027-03-18", money: { tone: "past-due", label: "Past due since Apr 1", paymentIds: [] } }],
  invoices: [{ ...invoicedJob.invoices[0]!, id: "inv_2", sentOn: "2027-03-18", dueOn: "2027-04-01", status: "overdue", payUrl: "/pay/inv_2?token=def" }],
}

/** A one-off repair booked online for Wednesday, April 28 at 10:30 am: any service booked online may be moved online. */
export const bookedRepairJob: PortalJobType = {
  ...repairJob, id: "job_repair_booked", soldOn: "2027-04-12", stage: "open", money: { paid: 0, owed: priceOf("repair"), words: `$${priceOf("repair")} unpaid` },
  lines: [line("l11", "Repair", priceOf("repair"), "v11")],
  visits: [{ ...passJob.visits[0]!, id: "v11", jobId: "job_repair_booked", kind: "repair", name: "Repair", month: null, price: priceOf("repair") }],
  payments: [], invoices: [],
}

/** A one-off repair that Andrea canceled: nothing was charged. */
export const canceledRepairJob: PortalJobType = {
  ...repairJob, id: "job_canceled", name: "Repair", soldOn: "2027-03-30", canceled: true, open: false, stage: "cancelled", total: 0, money: { paid: 0, owed: 0, words: "" },
  lines: [line("l8", "Repair", priceOf("repair"), "v8", "2027-04-02T12:00:00.000Z")],
  visits: [visit({ id: "v8", jobId: "job_canceled", kind: "repair", name: "Repair", status: "cancelled", canceledOn: "2027-04-02" })],
  payments: [], invoices: [],
}

export const andrea: PortalCustomerType = {
  id: "c1", firstName: "Andrea", lastName: "Dalton", email: "andrea.dalton@example.com", phone: "+19705550123", emailOffers: true,
  hasHeldPass: true,
  card: { brand: "visa", last4: "4242", expires: "2028-08", failedAt: null },
  properties: [{ id: "p1", address: "480 Briggs St", town: "Erie", zones: 8, controller: "Rachio 3", backflowLocation: "Left of the garage", gateCode: "4471", mustBeHome: true, accessNote: "Dog in the yard, use the side gate", contactName: "Marcus", contactPhone: "+19705550177" }],
}

export const dana: PortalCustomerType = { ...andrea, id: "c2", firstName: "Dana", lastName: "Quill", email: "dana@example.com", hasHeldPass: false, card: null, properties: [{ ...andrea.properties[0]!, id: "p2", address: "12 Cottonwood Way", mustBeHome: false, gateCode: null, accessNote: null, contactName: null, contactPhone: null }] }

/** Andrea with a second property, so rows name their street and Visits offers the street filter. */
export const andreaTwoProperties: PortalCustomerType = { ...andrea, properties: [...andrea.properties, { ...andrea.properties[0]!, id: "p3", address: "12 Cottonwood Way", gateCode: null, accessNote: null }] }

/** A Season Pass whose two visits are done this season: nothing coming up (Home with nothing booked). */
export const passJobAllDone: PortalJobType = {
  ...passJob,
  stage: "done",
  visits: [
    { ...passJob.visits[0]!, status: "completed", completedOn: "2027-04-28", reschedule: "no", cancel: "no", cancelsBy: null },
    { ...passJob.visits[1]!, status: "completed", scheduledOn: "2027-10-12", completedOn: "2027-10-12", preference: null, reschedule: "no", cancel: "no" },
  ],
}

/** A one-off fall blowout done Friday, October 8, paid by the card on file: $115 for her 8 zones ($95 up to 6, then $10 a zone). */
export const blowoutDoneJob: PortalJobType = {
  ...repairJob,
  id: "job_blowout", name: "Fall blowout", kind: "other", soldOn: "2027-09-27",
  lines: [line("l9", "Fall blowout", priceOf("blowout"), "v9")],
  total: priceOf("blowout"), money: { paid: priceOf("blowout"), owed: 0, words: "Paid" },
  visits: [visit({ id: "v9", jobId: "job_blowout", kind: "blowout", name: "Fall blowout", status: "completed", scheduledOn: "2027-10-08", completedOn: "2027-10-08", personFirstName: "Ryan", windowTold: true, price: priceOf("blowout"), money: { tone: "paid", label: "Paid", paymentIds: ["pay_3"] } })],
  payments: [{ id: "pay_3", visitId: "v9", amount: priceOf("blowout"), method: "card_on_file", reference: null, paidOn: "2027-10-08", refundsPaymentId: null, receiptUrl: "https://pay.stripe.com/receipts/example" }],
}

/** The walk's one upcoming visit: a one-off spring turn-on at her yard, booked Friday, April 2 for Wednesday, April 28 at 10:30 am, $145 for 8 zones. It is "v1" so the texts, links and the walk's steps all open the same visit. */
export const walkTurnOnJob: PortalJobType = {
  id: "job_turn_on_walk", name: "Spring turn-on", kind: "other", passId: null, season: null, passNumber: null, soldOn: "2027-04-02", canceled: false, open: true, stage: "open", address: "480 Briggs St", town: "Erie",
  lines: [line("l10", "Spring turn-on", priceOf("turn-on"), "v1", null, "8 zones, start up, check each head")],
  total: priceOf("turn-on"), money: { paid: 0, owed: priceOf("turn-on"), words: `$${priceOf("turn-on")} unpaid` },
  visits: [visit({ id: "v1", jobId: "job_turn_on_walk", kind: "turn-on", name: "Spring turn-on", status: "scheduled", scheduledOn: "2027-04-28", window: "10:30 am", month: "May", mustBeHome: true, price: priceOf("turn-on"), reschedule: "yes", cancel: "yes", cancelsBy: "Monday, April 26, 11:59 pm" })],
  payments: [], invoices: [],
}

/** The walk's turn-on inside 24 hours (read on April 27): Text Ryan and Call Ryan replace Reschedule and Cancel. */
export const walkTurnOnInsideCutoff: PortalJobType = { ...walkTurnOnJob, visits: [{ ...walkTurnOnJob.visits[0]!, reschedule: "text", cancel: "text", cancelsBy: null }] }

/** The walk's turn-on once the day-before text went out: the exact time picked (10:30 am) and who is coming are told. */
export const walkTurnOnWindowTold: PortalJobType = { ...walkTurnOnJob, visits: [{ ...walkTurnOnJob.visits[0]!, windowTold: true, personFirstName: "Ryan", reschedule: "text", cancel: "text", cancelsBy: null }] }

/** "10:30 am" gives "10:30"; "1:00 pm" gives "13:00": the start a visit's `window` carries, as a 24-hour clock. */
const startOf = (words: string): string => {
  const [, h, m, ap] = /^(\d+):(\d+) (am|pm)$/.exec(words)!
  return `${String((Number(h) % 12) + (ap === "pm" ? 12 : 0)).padStart(2, "0")}:${m}`
}

/**
 * The Season Pass the account's pass card and Season Pass tab show, read off the pass JOB so the two never disagree (Hannah, Dec 3 2026: the card said "May 3" while the next visit said April 28): the same
 * visits, days, chosen times, preferences, zones and number. A visit whose `window` carries a start was booked at that exact time (`timeChosen`); one with none and a day reads the day only.
 */
export function passOf(job: PortalJobType, customer: PortalCustomerType = andrea): Pass {
  const base = snapshot.passes[0] as Pass
  const visits: PassVisit[] = job.visits
    .filter((v) => v.kind === "turn-on" || v.kind === "inspection" || v.kind === "blowout")
    .map((v) => {
      const start = v.window ? startOf(v.window) : null
      return {
        kind: v.kind as PassVisit["kind"],
        window: v.month ?? "",
        id: v.id,
        amount: v.price,
        ...(v.scheduledOn ? { scheduledOn: v.scheduledOn, scheduledAt: instantOf(v.scheduledOn, start), ...(start ? { startTime: start, timeChosen: true } : {}) } : {}),
        ...(v.completedOn ? { completedAt: instantOf(v.completedOn, "17:10") } : {}),
      }
    })
  const preference = (kind: string) => job.visits.find((v) => v.kind === kind)?.preference ?? "recommended"
  return {
    id: job.id,
    number: job.passNumber ?? base.number,
    season: job.season ?? 2027,
    clientId: customer.id,
    firstName: customer.firstName,
    ...(customer.lastName ? { lastName: customer.lastName } : {}),
    town: "Erie",
    zones: customer.properties[0]?.zones ?? 8,
    turnOnPreference: preference("turn-on"),
    blowoutPreference: preference("blowout"),
    status: job.canceled ? "cancelled" : "active",
    visits,
    stripeUrl: base.stripeUrl,
    jobberUrl: base.jobberUrl,
    cardLast4: customer.card?.last4 ?? undefined,
    cardExpires: customer.card?.expires ?? undefined,
    consent: base.consent,
  }
}
