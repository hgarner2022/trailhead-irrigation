// PROTOTYPE messages: the two that do not exist in the app yet (refund receipt, the tips email), built on the one live frame
// (src/emails/layout.ts) so they look exactly like the live emails. Nothing sends them and `render.ts` does not list them; whoever wires one adds a line to
// `EMAIL_TEMPLATES`, a queue site and a kind (inventory section 7, step 4). Each sentence of them comes from a sourced one: the fact, the amount, the street, the phone.
import { BUSINESS, SEE_JOB, dollars, longDay } from "./format"
import { button, customerDoc, paragraph, summary } from "./layout"
import type { RenderedEmail } from "./types"

const at = (address?: string | null) => (address ? ` at ${address}` : "")


export interface RefundData {
  origin: string
  firstName: string
  accountUrl: string
  signInUrl: string
  amount: number
  serviceName: string
  address: string
  /** "Visa ending 4242", or how the money went back */
  card: string
  /** ISO day of the refund row */
  refundedOn: string
  /** the refund's own receipt number */
  number: string
}

/** The refund receipt. Facts only: the amount, the card, the service and street, the day, the number. No timing sentence (the walkthrough's "5 to 10 days" has no source). */
export function refundEmail(d: RefundData): RenderedEmail {
  const out = customerDoc(d, {
    preheader: `Refunded ${dollars(d.amount)} to your ${d.card}, on ${longDay(d.refundedOn)}.`,
    title: "Refunded",
    lead: `We refunded ${dollars(d.amount)} to your ${d.card} for your ${d.serviceName}${at(d.address)}.`,
    parts: [summary({ key: { label: "Refunded", value: dollars(d.amount), note: `${d.card}, ${longDay(d.refundedOn)}` }, facts: [["Where", d.address], ["Receipt", d.number]] }), button(d.signInUrl, SEE_JOB)],
    why: "You are getting this because a payment of yours was refunded.",
  })
  return { subject: `Refund: ${dollars(d.amount)} to your ${d.card} for your ${d.serviceName}${at(d.address)}`, ...out }
}

export interface TipsData {
  origin: string
  firstName: string
  accountUrl: string
  unsubscribeUrl: string
}

/** The tips email: the layout of a marketing message. The tip itself is Ryan's to write, so the words here are marked placeholders, never real advice. */
export function tipsEmail(d: TipsData): RenderedEmail {
  const out = customerDoc(d, {
    preheader: "[Preheader: one line that adds to the subject]",
    title: "[Tip headline goes here]",
    lead: "[One or two sentences from Ryan go here.]",
    parts: [paragraph("[The tip, in Ryan's words, goes here.]"), button(`${d.origin}/book`, "Book Online")],
    why: "You are getting this because you chose marketing emails.",
    unsubscribeUrl: d.unsubscribeUrl,
  })
  return { subject: "[Subject: the tip, in a few words]", ...out }
}
