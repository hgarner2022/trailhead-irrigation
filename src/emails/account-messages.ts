import { ACCOUNT_NAME, SEE_JOB, businessOf, dollars, longDay, noteLine, type Company } from "./format"

/** The company's phone and first name in a sentence (Settings, Company settings); the seed's when the row carries none. */
const phoneOf = (d: { company?: Company }) => businessOf(d.company).phone
const nameOf = (d: { company?: Company }) => businessOf(d.company).company.contactName
import { BOOK_LINKS_OFF, bookLink } from "@/lib/booking-links"
import { doneWords, linesOf, sentence } from "./job-table"
import { button, customerDoc, links, paragraph, small, summary, type Part } from "./layout"
import { visitReport } from "./visit-report"
import type { CancelledData, CardExpiringData, CardFailedData, EmailLine, ReceiptData, RenderedEmail, VisitCancelledData } from "./types"

// The money and account emails on the one frame (src/emails/layout.ts), worded as docs/plans/2026-11-18-messages-design.md section 4 writes them, with the copy
// problems of docs/plans/2026-11-20-customer-messages-inventory.md section 3 corrected (CP 2, 4, 8). The fact first, the service and the address, one button,
// "The Trailhead crew" above the footer. The greeting ("Hi Andrea,") is its own line under the headline, added by the frame, so no sentence below begins with it.
// Only the purchase confirmation may say "Season Pass" and its number; everything else speaks of the service ("spring turn-on", "repair").

const at = (address?: string | null) => (address ? ` at ${address}` : "")
const account = `your ${ACCOUNT_NAME}`

// ---- money -----------------------------------------------------------------------------------------------------------------

/** The money rows of a message: the name, its amount, and "2 x $10" under it when the quantity is not 1. */
export const lineRows = (lines: EmailLine[]) => lines.map((l) => ({ label: sentence(l.name), value: dollars(l.amount), detail: l.quantity && l.quantity !== 1 && l.unitPrice !== undefined ? `${l.quantity} x ${dollars(l.unitPrice)}` : undefined }))
/** The lines with Subtotal and Sales tax only when there is tax or more than one line, then a ruled bold total. */
export const moneyBlock = (lines: EmailLine[], subtotal: number, tax: number | undefined, total: number, totalLabel = "Total"): Part =>
  summary({ lines: lineRows(lines), totals: (tax ?? 0) > 0 || lines.length > 1 ? [{ label: "Subtotal", value: dollars(subtotal) }, ...((tax ?? 0) > 0 ? [{ label: "Sales tax", value: dollars(tax!) }] : [])] : [], total: [totalLabel, dollars(total)] })

/** The receipt for a visit paid, or an invoice paid on the pay page: the amount paid and how, where and when, the number, then the lines with their totals. */
export function receiptEmail(d: ReceiptData): RenderedEmail {
  const lines = linesOf(d)
  const subtotal = d.subtotal ?? lines.reduce((sum, l) => sum + l.amount, 0)
  const total = d.total ?? subtotal + (d.tax ?? 0)
  const how = d.paidBy ?? d.card
  const facts: [string, string][] = [
    ...(d.address ? ([["Where", d.address]] as [string, string][]) : []),
    ...(d.day ? ([["Complete", doneWords(d.day, d.who)]] as [string, string][]) : []),
    ...(d.number ? ([["Receipt", d.number]] as [string, string][]) : []),
    ...(d.invoiceNumber ? ([["Invoice", d.invoiceNumber]] as [string, string][]) : []),
  ]
  const why = d.invoiceNumber ? `You are getting this because you paid invoice ${d.invoiceNumber}.` : "You are getting this because a visit of yours was completed."
  const report = d.report ? visitReport(d.report, "receipt") : null
  const out = customerDoc(d, {
    preheader: `Paid ${dollars(d.amount)}${how ? `, ${how}` : ""}${d.paidOn ? `, on ${longDay(d.paidOn)}` : ""}.`,
    title: "Paid, thank you",
    lead: `Thank you. Your ${d.serviceName}${at(d.address)} is paid.`,
    parts: [
      summary({ key: { label: "Paid", value: dollars(d.amount), note: `${how ? sentence(how) : ""}${how && d.paidOn ? ", " : ""}${d.paidOn ? longDay(d.paidOn) : ""}` || undefined }, facts }),
      moneyBlock(lines, subtotal, d.tax, total),
      ...(report ? [{ html: report.html, text: report.text } as Part] : []),
      ...(d.nextLine ? [paragraph(d.nextLine)] : []),
      button(d.signInUrl, SEE_JOB),
      ...(d.receiptUrl ? [links([{ href: d.receiptUrl, label: "View the receipt" }])] : []),
    ],
    why,
  })
  return { subject: `Receipt: ${dollars(d.amount)} for your ${d.serviceName}${at(d.address)}`, ...out }
}

const WHY_CARD = `You are getting this about the card in ${account}.`

export function cardFailedEmail(d: CardFailedData): RenderedEmail {
  const lead = d.visitName
    ? `Your ${d.visitName}${at(d.address)} is complete, but your ${d.card ?? "card"} didn't go through${d.amount !== null ? ` for ${dollars(d.amount)}` : ""}.`
    : `Here is the link to update the card in ${account}.`
  // CP 2: no "right away", no "it takes a minute", no promise of a reply; with no link the phone is the way.
  const how = d.updateUrl ? (d.visitName ? "Add a new card." : "") : `Call or text ${nameOf(d)} at ${phoneOf(d)} to update your card.`
  const out = customerDoc(d, {
    preheader: d.updateUrl ? "The link is good for 24 hours." : `Call or text ${nameOf(d)} at ${phoneOf(d)}.`,
    title: d.visitName ? "Your card needs a quick update" : "Update your card",
    lead,
    parts: [...(how ? [paragraph(how)] : []), d.updateUrl ? button(d.updateUrl, "Update your card") : button(d.signInUrl, `Open ${account}`), ...(d.updateUrl ? [small(`The link is good for 24 hours. Your ${ACCOUNT_NAME} can make a new one.`)] : [])],
    why: WHY_CARD,
  })
  return { subject: d.visitName ? `The card for your ${d.visitName} didn't go through` : `Update the card in your ${ACCOUNT_NAME}`, ...out }
}

export function cardExpiringEmail(d: CardExpiringData): RenderedEmail {
  const card = d.card ?? "card"
  // CP 8: stop at the fact; "on schedule" was a consequence nobody decided.
  const lead = `The card we have for your visits ${d.cardState}${d.left > 0 ? `, and ${dollars(d.left)} of visits are still to come` : ""}.`
  const out = customerDoc(d, {
    preheader: d.updateUrl ? "The link is good for 24 hours." : `Call or text ${nameOf(d)} at ${phoneOf(d)}.`,
    title: d.cardState.includes("expires") ? "Your card expires soon" : "Your card needs replacing",
    lead,
    parts: [
      summary({ key: { label: card, value: d.cardState } }),
      ...(d.updateUrl ? [] : [paragraph(`Call or text ${nameOf(d)} at ${phoneOf(d)} to add a new card.`)]),
      d.updateUrl ? button(d.updateUrl, "Add a new card") : button(d.signInUrl, `Open ${account}`),
      ...(d.updateUrl ? [small("The link is good for 24 hours.")] : []),
    ],
    why: WHY_CARD,
  })
  return { subject: `Your ${card} ${d.cardState}`, ...out }
}

// ---- Season Pass and visits canceled ---------------------------------------------------------------------------------------

export function cancelledEmail(d: CancelledData): RenderedEmail {
  const pass = d.season ? `${d.season} Season Pass` : "Season Pass"
  const out = customerDoc(d, {
    preheader: d.address ? `Nothing more will be charged for ${d.address}. Book Online whenever you want a visit.` : "Nothing more will be charged. Book Online whenever you want a visit.",
    title: "Your Season Pass is canceled",
    lead: `Your ${pass}${at(d.address)} is canceled and ${d.address ? "its" : "your"} remaining visits are off the schedule. We won't charge you ${d.address ? "for it " : ""}again.`,
    parts: [paragraph(`If you want a visit later, Book Online or call ${phoneOf(d)}.`), button(`${d.origin}${d.bookPath ?? bookLink(BOOK_LINKS_OFF)}`, "Book Online")],
    why: `You are getting this because your ${pass}${at(d.address)} was canceled.`,
  })
  return { subject: `Your ${pass}${at(d.address)} is canceled`, ...out }
}

/** What a customer reads after canceling a visit: the fact, what is and is not charged. Transactional; the office does not edit it. CP 4: no promise of what Ryan will do about the money. */
export const visitCancelledMoney = (paid: number) => (paid > 0 ? `The ${dollars(paid)} you paid stays as it is.` : "Nothing was charged.")

export function visitCancelledEmail(d: VisitCancelledData): RenderedEmail {
  const when = d.day ? ` on ${longDay(d.day)}` : ""
  const out = customerDoc(d, {
    preheader: `Text or call ${nameOf(d)} whenever you want it back on the schedule.`,
    title: `Your ${d.serviceName} is canceled`,
    lead: `Your ${d.serviceName}${at(d.address)}${when} is canceled. ${visitCancelledMoney(d.paid)}`,
    parts: [paragraph(`Changed your mind? Text or call ${nameOf(d)} at ${phoneOf(d)} to add it back.`), button(d.visitUrl ?? d.signInUrl, "See your visit")],
    why: "You are getting this because you canceled a visit in your Trailhead account.",
  })
  return { subject: `Canceled: your ${d.serviceName}${at(d.address)}`, ...out }
}

export interface CanceledByUsData {
  origin: string
  firstName: string
  accountUrl: string
  signInUrl: string
  serviceName: string
  address: string
  day: string | null
  /** whole dollars already paid on the job; 0 when nothing was paid */
  paid: number
  visitUrl: string
  /** the first name of the person who was on the visit; the text opens with it */
  person?: string | null
  /** Ryan's one line, said after the money sentence; the text carries it the same way */
  note?: string
  /** the business's details, laid on at send time; absent reads the seed */
  company?: Company
}

/** A visit the office canceled, sent only when the office presses Cancel and text the customer (kind `visit-cancelled-by-us`). The fact, what is and is not charged (the same two sentences as a canceled-by-you visit, without the promise), and the phone. */
export function canceledByUsEmail(d: CanceledByUsData): RenderedEmail {
  const when = d.day ? ` on ${longDay(d.day)}` : ""
  const money = d.paid > 0 ? `The ${dollars(d.paid)} you paid stays as it is.` : "Nothing was charged."
  const out = customerDoc(d, {
    preheader: `See your visit in your ${ACCOUNT_NAME}.`,
    title: `Your ${d.serviceName} is canceled`,
    lead: `Your ${d.serviceName}${at(d.address)}${when} is canceled. ${money}`,
    parts: [...(noteLine(d.note) ? [paragraph(noteLine(d.note))] : []), paragraph(`Text or call ${nameOf(d)} at ${phoneOf(d)}.`), button(d.visitUrl, "See your visit")],
    why: "You are getting this because a visit of yours was canceled.",
  })
  return { subject: `Canceled: your ${d.serviceName}${at(d.address)}`, ...out }
}

// ---- refund ----------------------------------------------------------------------------------------------------------------

export interface RefundData {
  origin: string
  firstName: string
  accountUrl: string
  signInUrl: string
  amount: number
  serviceName: string
  address: string
  /** "Visa ending 4242" for a card refund; null for a check, Venmo or cash refund, whose receipt leaves the card phrase out and adds nothing */
  card: string | null
  /** ISO day of the refund row */
  refundedOn: string
  /** the refund's own receipt number */
  number: string
}

/**
 * The refund receipt (kind `refund`, queued by `payments.refund` for every refund, inventory row 15). Facts only: the amount, the card when it was a card, the service and street,
 * the day, the number. A check, Venmo or cash refund is the same receipt with the card phrase left out and nothing added (the owner, Dec 17 2026): it never says how the money
 * went back or how long it takes. No timing sentence (the walkthrough's "5 to 10 days" has no source).
 */
export function refundEmail(d: RefundData): RenderedEmail {
  const toCard = d.card ? ` to your ${d.card}` : ""
  const out = customerDoc(d, {
    preheader: `Refunded ${dollars(d.amount)}${toCard}, on ${longDay(d.refundedOn)}.`,
    title: "Refunded",
    lead: `We refunded ${dollars(d.amount)}${toCard} for your ${d.serviceName}${at(d.address)}.`,
    parts: [summary({ key: { label: "Refunded", value: dollars(d.amount), note: d.card ? `${d.card}, ${longDay(d.refundedOn)}` : longDay(d.refundedOn) }, facts: [["Where", d.address], ["Receipt", d.number]] }), button(d.signInUrl, SEE_JOB)],
    why: "You are getting this because a payment of yours was refunded.",
  })
  return { subject: `Refund: ${dollars(d.amount)}${toCard} for your ${d.serviceName}${at(d.address)}`, ...out }
}
