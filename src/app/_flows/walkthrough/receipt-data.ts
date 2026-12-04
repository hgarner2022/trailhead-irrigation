import { priceOf, TODAY } from "@/app/(account)/account/_screens/account-fixtures"
import type { ReceiptOutType } from "@/api/v1/portal/schemas"
import { receiptEmail } from "@/emails/account-messages"
import { BUSINESS, SIGN_OFF, dollars, receiptNumber } from "@/emails/format"
import { REPORT_STEPS, reportFor } from "@/emails/fixtures"
import { emailLayout, paragraph } from "@/emails/layout"

// The receipt a customer gets for one payment, in every way it can be paid, built for the walkthroughs (Hannah, Nov 19 2026: "so we can see what it
// looks like to the user"): the text, the email from the real receipt renderer (src/emails/account-messages.ts), and the receipt page's data
// (the existing account ReceiptScreen). A refund has no renderer yet, so its email is the same layout with the refund's words. Pure.
// Andrea's repair is the default; the office walk passes `ReceiptFacts` so every other customer's receipt names that customer, street, service, amount and day (Dec 4 2026).

export type Way = "card" | "check" | "cash" | "venmo" | "refund"
export const WAYS: { way: Way; label: string; ref?: string }[] = [
  { way: "card", label: "Card" },
  { way: "check", label: "Check", ref: "2210" },
  { way: "cash", label: "Cash" },
  { way: "venmo", label: "Venmo", ref: "@andrea-d" },
  { way: "refund", label: "Refunded" },
]

/** Whose payment it is when it is not Andrea's. Every field defaults to Andrea's repair. */
export interface ReceiptFacts {
  /** the receipt number's body ("1058" reads "R-1058"); defaults to the payment's own id */
  id?: string
  customerName?: string
  /** "41 Cottonwood Dr, Erie" */
  address?: string
  /** the job's name as the office lists it: "Fall blowout", "Sprinkler repair" */
  jobName?: string
  amount?: number
  /** "2026-10-12" */
  paidOn?: string
}

const ORIGIN = "https://www.trailheadirrigation.com"
const SERVICE = "repair"
/** the repair visit at her 8 zones, from the catalogue */
const AMOUNT = priceOf("repair")
const STREET = "480 Briggs St, Erie"
const PAID_ON = TODAY
export const PAYMENT_ID = "pay_p1"
export const CARD = "Visa ending 4242"
const CARD_RECEIPT = "https://pay.stripe.com/receipts/example"

const firstOf = (f?: ReceiptFacts) => f?.customerName?.split(" ")[0] ?? "Andrea"
const serviceOf = (f?: ReceiptFacts) => (f?.jobName ? f.jobName.replace(/^Sprinkler repair$/i, "repair").toLowerCase() : SERVICE)
const reportKey = (f?: ReceiptFacts): keyof typeof REPORT_STEPS | null => /^Season Pass/i.test(f?.jobName ?? "") ? null : (/blowout/i.test(f?.jobName ?? "") ? "fall blowout" : /turn-on/i.test(f?.jobName ?? "") ? "spring turn-on" : /inspection/i.test(f?.jobName ?? "") ? "July inspection" : "repair")
const streetOf = (f?: ReceiptFacts) => f?.address ?? STREET
const amountOf = (f?: ReceiptFacts) => f?.amount ?? AMOUNT
const idOf = (f?: ReceiptFacts) => f?.id ?? PAYMENT_ID
// the card is Andrea's Visa 4242 only on Andrea's own receipt; another customer's card reads "card" (this world holds no card brand for them)
const cardOf = (f?: ReceiptFacts) => (f?.customerName && firstOf(f) !== "Andrea" ? "card" : CARD)

const clean = (ref?: string) => (ref ?? "").replace(/^#/, "").trim()
/** "check #2210", "Venmo @andrea-d", "cash", "Visa ending 4242": how the money came, as the email says it. */
export const paidBy = (way: Way, ref?: string, facts?: ReceiptFacts) => (way === "card" || way === "refund" ? cardOf(facts) : way === "check" ? (clean(ref) ? `check #${clean(ref)}` : "check") : way === "venmo" ? (ref ? `Venmo ${ref}` : "Venmo") : "cash")

/** The receipt page's data: what the account's ReceiptScreen draws. A card reads "Card, Visa ending 4242" with its card receipt link. */
export function receiptOf(way: Exclude<Way, "refund">, ref?: string, photos = 2, facts?: ReceiptFacts): ReceiptOutType {
  const key = reportKey(facts)
  return {
    id: idOf(facts),
    business: { name: BUSINESS.name, phone: BUSINESS.phone },
    customerName: facts?.customerName ?? "Andrea Dalton",
    address: streetOf(facts),
    jobName: facts?.jobName ?? "Sprinkler repair",
    lines: [{ name: facts?.jobName ?? "Repair", quantity: 1, unitPrice: amountOf(facts) }],
    amount: amountOf(facts),
    method: way === "card" ? "card_now" : way,
    reference: way === "card" ? (cardOf(facts) === CARD ? CARD : null) : way === "check" ? clean(ref) || null : way === "venmo" ? ref ?? null : null,
    paidOn: facts?.paidOn ?? PAID_ON,
    receiptUrl: way === "card" ? CARD_RECEIPT : null,
    // "What we did": the service's checklist (the repair's four of five done) and the two photos Ryan shared, the same on the page and in the email
    report: key ? reportFor(key, key === "repair" ? 4 : undefined, photos, "") : undefined,
  }
}

/** The receipt text: the fact first, the service and the street. */
export const receiptText = (way: Way, facts?: ReceiptFacts) =>
  way === "refund"
    ? `Trailhead: $${amountOf(facts)} refunded to your ${cardOf(facts)}. It can take 5 to 10 days to show on your statement.`
    : `Trailhead: receipt for $${amountOf(facts)}, your ${serviceOf(facts)} at ${streetOf(facts).replace(/, Erie$/, "")}.`

/** The receipt email as HTML, from the real renderer (a refund from the same frame). */
export function receiptEmailOf(way: Way, ref?: string, photos = 2, facts?: ReceiptFacts): { subject: string; html: string } {
  const amount = amountOf(facts)
  const street = streetOf(facts)
  const service = serviceOf(facts)
  const base = { origin: ORIGIN, firstName: firstOf(facts), accountUrl: `${ORIGIN}/account`, signInUrl: `${ORIGIN}/account/sign-in` }
  if (way === "refund") {
    const lead = `We refunded $${amount} to your ${cardOf(facts)} for your ${service} at ${street}.`
    return {
      subject: `Refund: $${amount} to your card for your ${service}`,
      html: emailLayout({ origin: ORIGIN, preheader: `Refunded $${amount} to your card.`, title: "Refunded", greet: { firstName: base.firstName }, lead, body: paragraph("It can take 5 to 10 days to show on your statement. You do not need to do anything."), why: "You are getting this because Ryan refunded a payment.", signOff: SIGN_OFF }),
    }
  }
  const key = reportKey(facts)
  const e = receiptEmail({ ...base, amount, serviceName: service, address: street, paidOn: facts?.paidOn ?? PAID_ON, total: amount, number: receiptNumber(idOf(facts)), card: way === "card" ? cardOf(facts) : null, paidBy: way === "card" ? null : paidBy(way, ref, facts), nextLine: "", receiptUrl: way === "card" ? CARD_RECEIPT : null, report: key ? reportFor(key, key === "repair" ? 4 : undefined, photos) : undefined })
  return { subject: e.subject, html: e.html }
}

export const refundLine = `${dollars(AMOUNT)} refunded to your card`
