import { ryanSetsDayLine } from "@/lib/portal/channel-words"
import { quoteApprovedLead, quoteApprovedSubject, quoteLead, quoteReminderLead, quoteReminderSubject, quoteSubject, type QuoteFacts } from "@/lib/portal/quote-words"
import { SIGN_OFF, dollars } from "./format"
import { jobTable } from "./job-table"
import { button, emailLayout, greetingText, paragraph, plainText } from "./layout"
import type { QuoteData, RenderedEmail } from "./types"

// The quote, its reminder and the confirmation of an approval, on the live frame. Every sentence is built from the facts by `src/lib/portal/quote-words.ts`
// (Hannah's words, Nov 20 2026): the service, the street, the total, the number and the link. Nothing promises a time, a refund or a guarantee, and the quote has
// no deposit yet. The quote and its reminder go only when a person presses Send or Remind; the confirmation goes when the customer approves.

const facts = (d: QuoteData): QuoteFacts => ({ first: d.firstName, service: d.serviceName, address: d.address, total: dollars(d.total), number: d.number, link: d.quoteUrl })

function render(d: QuoteData, o: { subject: string; title: string; lead: string; action: string; extra?: string; lines?: boolean }): RenderedEmail {
  const table = jobTable({ facts: [["Quote", d.number], ["Where", d.address]], lines: o.lines === false ? [] : d.lines, ...(d.tax && o.lines !== false ? { subtotal: d.lines.reduce((sum, l) => sum + l.amount, 0) } : {}), tax: o.lines === false ? 0 : (d.tax ?? 0), total: d.total })
  const body = table.html + (o.extra ? paragraph(o.extra) : "") + button(d.quoteUrl, o.action)
  const why = `You are getting this about quote ${d.number} for your ${d.serviceName}.`
  const text = plainText([...greetingText(d.firstName), o.lead, "", ...table.text, ...(o.extra ? ["", o.extra] : []), "", `${o.action}: ${d.quoteUrl}`], SIGN_OFF, why)
  return { subject: o.subject, text, html: emailLayout({ origin: d.origin, preheader: `${dollars(d.total)} for ${d.serviceName} at ${d.address}.`, title: o.title, greet: { firstName: d.firstName }, lead: o.lead, body, why, signOff: SIGN_OFF }) }
}

export const quoteEmail = (d: QuoteData): RenderedEmail => render(d, { subject: quoteSubject(facts(d)), title: "Your quote is ready", lead: quoteLead(facts(d)), action: "View your quote" })
export const quoteReminderEmail = (d: QuoteData): RenderedEmail => render(d, { subject: quoteReminderSubject(facts(d)), title: "A reminder about your quote", lead: quoteReminderLead(facts(d)), action: "View your quote" })
export const quoteApprovedEmail = (d: QuoteData): RenderedEmail =>
  render(d, { subject: quoteApprovedSubject(facts(d)), title: "Quote approved", lead: quoteApprovedLead(facts(d)), action: "View your quote", extra: ryanSetsDayLine("email"), lines: false })
