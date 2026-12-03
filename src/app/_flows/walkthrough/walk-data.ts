import type { Pass } from "@/lib/admin/types"
import { fixtureCalendarDays } from "@/lib/booking/day-time"
import { serviceFor } from "@/lib/services"
import { andrea, passJob, passOf, priceOf, TODAY, ZONES } from "@/app/(account)/account/_screens/account-fixtures"
import type { PortalJobType } from "@/api/v1/portal/schemas"
import { reportFor } from "@/emails/fixtures"
import type { PlaceSuggestion } from "@/lib/places"
import { FIXTURE_PLACES } from "@/lib/places/fixture"
import type { CheckoutFields } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"

// The fixtures the customer phone shows: the pass, the open days, the receipt and the renewal. ONE customer: Andrea Dalton, 480 Briggs St, Erie CO 80516, 8 zones, Visa ending 4242
// (docs/review/2026-12-03-customer-run-through/README.md has the storyline); every amount is the catalogue's for her zones (`priceOf`).

/** Her yard as the address box finds it. */
export const HOME_PLACE: PlaceSuggestion = FIXTURE_PLACES[1]!

const withDescriptions = (base: Pass): Pass => ({ ...base, visits: base.visits.map((v) => ({ ...v, description: serviceFor(v.kind, base.zones)?.description })) })

/** The Season Pass the account's card and Season Pass tab show, read off the pass JOB (`passOf`), so the card, the next visit and the plan always agree and a Reschedule moves the card with it. Null while the customer holds none. */
export const passFor = (jobs: readonly PortalJobType[], zones = ZONES): Pass | null => {
  const job = jobs.find((j) => j.kind === "pass")
  return job ? withDescriptions(passOf(job, { ...andrea, properties: [{ ...andrea.properties[0]!, zones }] })) : null
}
/** The pass the Season Pass step shows when it is opened without buying one in the walk: the pass of `passJob`, bought on the walk's day. */
export const demoPass: Pass = withDescriptions(passOf(passJob))
export const offers = { v1: fixtureCalendarDays(60, "2027-04-15", "2027-05-14") }
export const receiptOf = {
  id: "pay_9",
  business: { name: "Trailhead Lawn & Irrigation LLC", phone: "(970) 692-7270" },
  customerName: "Andrea Dalton",
  address: "480 Briggs St",
  jobName: "Repair",
  lines: [{ name: "Repair", quantity: 1, unitPrice: priceOf("repair") }],
  amount: priceOf("repair"),
  method: "card_now" as const,
  reference: null,
  paidOn: TODAY,
  receiptUrl: "https://pay.stripe.com/receipts/example",
  // what the receipt says was done: the repair's checklist from the job page and the photos Ryan shared (Hannah, Nov 21 2026)
  report: reportFor("repair", 4, 2, ""),
}
export const RENEWAL = { passId: "p-last", season: 2028, firstName: "Andrea", lastName: "Dalton", email: "andrea.dalton@example.com", phone: "(970) 555-0123", place: { ...HOME_PLACE, id: "property-1" }, zones: ZONES, inspection: false, needsCustomerHome: false, accessNote: "", card: { last4: "4242", expires: "2029-08" } }
/** The renewal link's answers for the booking form: who and where the pass already is. */
export const renewalFields: Partial<CheckoutFields> = { firstName: RENEWAL.firstName, lastName: RENEWAL.lastName, email: RENEWAL.email, phone: RENEWAL.phone, address: RENEWAL.place.label, place: RENEWAL.place, town: "Erie" }

/** The invoice the pay page shows: the April 8 repair, $145 (the catalogue's repair visit), due April 22, with the card on file only when the prototype says there is one. */
export const billOf = (invoice: { id: string; number: string; dueOn: string } | undefined, payCard: "none" | "saved") => ({ id: invoice?.id ?? "inv_1", number: invoice?.number ?? "INV-2027-0001", firstName: "Andrea", serviceName: "repair", address: "480 Briggs St", lines: [{ name: "Repair", description: "One hour on site, parts at cost.", quantity: 1, unitPrice: priceOf("repair") }], tax: 0, total: priceOf("repair"), dueOn: invoice?.dueOn ?? "2027-04-22", paidOn: null as string | null, status: "sent" as "sent" | "paid", receiptUrl: null, savedCard: payCard === "saved" ? "Visa ending 4242" : null, report: reportFor("repair", 4, 2, "") })

/** The website checkout bought in August (the Mid-season story): the answers up to the zones step, the pass already down to the blowout. */
export const MID_SEASON: Partial<CheckoutFields> = { address: HOME_PLACE.label, place: HOME_PLACE, town: "Erie", access: "yes", accessNote: "Gate code 4471, controller in the garage.", zones: ZONES, inspection: false, turnOnPreference: "earlier", blowoutPreference: "recommended", firstName: "Andrea", lastName: "Dalton", email: "andrea.dalton@example.com", phone: "(970) 555-0123" }
