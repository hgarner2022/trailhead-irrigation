import { ryanSetsDayLine } from "@/lib/portal/channel-words"
import { quoteApprovedLead, quoteApprovedSubject, quoteLead, quoteReminderLead, quoteReminderSubject, quoteSubject, serviceAt, type QuoteFacts } from "@/lib/portal/quote-words"
import { dollars } from "./format"
import { moneyBlock } from "./account-messages"
import { button, customerDoc, paragraph, summary, type Part } from "./layout"
import type { QuoteData, RenderedEmail } from "./types"

// The quote, its reminder and the confirmation of an approval, on the one frame. Every sentence is built from the facts by `src/lib/portal/quote-words.ts`
// (Hannah's words, Nov 20 2026): the service, the street, the total, the deposit when the quote asks for one, the number and the link. Nothing promises a time, a refund or a
// guarantee. The quote and its reminder go only when a person presses Send or Remind; the confirmation goes when the customer approves.

const facts = (d: QuoteData): QuoteFacts & { depositPaid?: boolean } => ({ first: d.firstName, service: d.serviceName, address: d.address, total: dollars(d.total), ...(d.deposit ? { deposit: dollars(d.deposit) } : {}), number: d.number, link: d.quoteUrl, depositPaid: d.depositPaid })

const WHY_QUOTE = (d: QuoteData) => `You are getting this about quote ${d.number} for your ${d.serviceName}.`
const preheader = (d: QuoteData) => `${dollars(d.total)} for ${serviceAt({ service: d.serviceName, address: d.address })}.`

/** The quote as the customer reads it: the total as the key figure, the number and the street under it, then the lines with Sales tax only when the quote carries tax. */
const quoteSummary = (d: QuoteData): Part[] => [
  summary({ key: { label: "Total", value: dollars(d.total) }, facts: [["Quote", d.number], ["Where", d.address]] }),
  moneyBlock(d.lines, d.lines.reduce((sum, l) => sum + l.amount, 0), d.tax, d.total),
]

export function quoteEmail(d: QuoteData): RenderedEmail {
  const f = facts(d)
  const out = customerDoc(d, { preheader: preheader(d), title: "Your quote is ready", lead: quoteLead(f), parts: [...quoteSummary(d), button(d.quoteUrl, "View your quote")], why: WHY_QUOTE(d) })
  return { subject: quoteSubject(f), ...out }
}

export function quoteReminderEmail(d: QuoteData): RenderedEmail {
  const f = facts(d)
  const out = customerDoc(d, { preheader: preheader(d), title: "A reminder about your quote", lead: quoteReminderLead(f), parts: [...quoteSummary(d), button(d.quoteUrl, "View your quote")], why: WHY_QUOTE(d) })
  return { subject: quoteReminderSubject(f), ...out }
}

export function quoteApprovedEmail(d: QuoteData): RenderedEmail {
  const f = facts(d)
  const out = customerDoc(d, {
    preheader: preheader(d),
    title: "Quote approved",
    lead: quoteApprovedLead(f),
    parts: [summary({ key: { label: "Approved", value: dollars(d.total) }, facts: [["Quote", d.number], ["Where", d.address]] }), paragraph(ryanSetsDayLine("email")), button(d.quoteUrl, "View your quote")],
    why: WHY_QUOTE(d),
  })
  return { subject: quoteApprovedSubject(f), ...out }
}
