import type { Pass } from "@/lib/admin/types"
import { fixtureCalendarDays } from "@/lib/booking/day-time"
import { serviceFor } from "@/lib/services"
import { passJob, passOf, TODAY } from "@/app/(account)/account/_screens/account-fixtures"
import type { PortalJobType } from "@/api/v1/portal/schemas"
import { reportFor } from "@/emails/fixtures"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import type { CheckoutFields } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"

// The fixtures the customer phone shows: the pass, the open days, the receipt and the renewal.

// The pass the account's card and Season Pass tab show is read off the pass JOB (`passOf`), so the card, the next visit and the plan always agree, and a Reschedule in the walk moves the card with it.
// The July inspection is an add-on the customer chooses, so the walkthrough's pass has the usual two visits.
export const passFor = (jobs: readonly PortalJobType[]): Pass => {
  const base = passOf(jobs.find((j) => j.kind === "pass") ?? passJob)
  return { ...base, visits: base.visits.map((v) => ({ ...v, description: serviceFor(v.kind, base.zones)?.description })) }
}
export const pass = passFor([passJob])
export const offers = { v1: fixtureCalendarDays(60, "2027-04-15", "2027-05-14") }
export const receiptOf = {
  id: "pay_9",
  business: { name: "Trailhead Lawn & Irrigation LLC", phone: "(970) 692-7270" },
  customerName: "Andrea Lopez",
  address: "412 Briggs Street",
  jobName: "Repair",
  lines: [{ name: "Repair", quantity: 1, unitPrice: 115 }],
  amount: 115,
  method: "card_now" as const,
  reference: null,
  paidOn: TODAY,
  receiptUrl: "https://pay.stripe.com/receipts/example",
  // what the receipt says was done: the repair's checklist from the job page and the photos Ryan shared (Hannah, Nov 21 2026)
  report: reportFor("repair", 4, 2, ""),
}
export const RENEWAL = { passId: "p-last", season: 2028, firstName: "Andrea", lastName: "Anderson", email: "andrea@example.com", phone: "(970) 555-0123", place: { id: "property-1", label: "123 Trailhead Way, Erie, CO", line1: "123 Trailhead Way", town: "Erie", state: "CO", zip: "80516" }, zones: 8, inspection: false, needsCustomerHome: false, accessNote: "", card: { last4: "4242", expires: "2029-08" } }
/** The renewal link's answers for the booking form: who and where the pass already is. */
export const renewalFields: Partial<CheckoutFields> = { firstName: RENEWAL.firstName, lastName: RENEWAL.lastName, email: RENEWAL.email, phone: RENEWAL.phone, address: RENEWAL.place.label, place: RENEWAL.place, town: "Erie" }


/** The invoice the pay page shows: the repair, $115, with the card on file only when the prototype says there is one. */
export const billOf = (invoice: { id: string; number: string; dueOn: string } | undefined, payCard: "none" | "saved") => ({ id: invoice?.id ?? "inv_1", number: invoice?.number ?? "INV-2027-0001", firstName: "Andrea", serviceName: "repair", address: "412 Briggs Street", lines: [{ name: "Repair", description: "One hour on site, parts at cost.", quantity: 1, unitPrice: 115 }], tax: 0, total: 115, dueOn: invoice?.dueOn ?? "2027-12-01", paidOn: null as string | null, status: "sent" as "sent" | "paid", receiptUrl: null, savedCard: payCard === "saved" ? "Visa ending 4242" : null, report: reportFor("repair", 4, 2, "") })

/** The website checkout bought in August (the Mid-season story): the answers up to the zones step, the pass already down to the blowout. */
export const MID_SEASON: Partial<CheckoutFields> = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie", access: "yes", accessNote: "Gate code 4471, controller in the garage.", zones: 8, inspection: false, turnOnPreference: "earlier", blowoutPreference: "recommended", firstName: "Andrea", lastName: "Anderson", email: "andrea@example.com", phone: "(970) 555-0123" }
