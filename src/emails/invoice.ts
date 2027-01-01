import { SEE_JOB, dollars, longDay } from "./format"
import { doneWords } from "./job-table"
import { moneyBlock } from "./account-messages"
import { button, customerDoc, links, summary, type Part } from "./layout"
import { visitReport } from "./visit-report"
import type { InvoiceData, RenderedEmail } from "./types"

// The invoice and its reminder on the one frame: the amount due and its day as the key figure with the invoice number, where and when under it, the one Pay button right
// after it, then the lines with Subtotal, Sales tax (only when a line is taxed) and Total, and one text link to the customer's account. The reminder is the same invoice
// under "A reminder about your invoice". CP 1: the preheader says "see it in your account", never "job".

function render(d: InvoiceData, subject: string, title: string, lead: string): RenderedEmail {
  const report = d.report ? visitReport(d.report) : null
  const facts: [string, string][] = [["Invoice", d.invoiceNumber], ...(d.address ? ([["Where", d.address]] as [string, string][]) : []), ...(d.day ? ([["Complete", doneWords(d.day, d.who)]] as [string, string][]) : [])]
  const out = customerDoc(d, {
    preheader: `Due ${longDay(d.dueOn)}. Pay online, or see it in your account.`,
    title,
    lead,
    parts: [
      summary({ key: { label: "Amount due", value: dollars(d.total), note: `Due ${longDay(d.dueOn)}` }, facts }),
      button(d.payUrl, `Pay ${dollars(d.total)}`),
      moneyBlock(d.lines, d.amount, d.tax, d.total),
      ...(report ? [{ html: report.html, text: report.text } as Part] : []),
      links([{ href: d.signInUrl, label: SEE_JOB }]),
    ],
    why: `You are getting this about invoice ${d.invoiceNumber} for your ${d.visitName}.`,
  })
  return { subject, ...out }
}

const where = (d: InvoiceData) => (d.address ? ` at ${d.address}` : "")

export const invoiceEmail = (d: InvoiceData): RenderedEmail =>
  render(d, `Your Trailhead invoice for the ${d.visitName}${where(d)}: ${dollars(d.total)}`, "Your invoice is ready", `Here is your invoice for the ${d.visitName}${where(d)}: ${dollars(d.total)}, due ${longDay(d.dueOn)}.`)

export const invoiceReminderEmail = (d: InvoiceData): RenderedEmail =>
  render(d, `Your Trailhead invoice, ${dollars(d.total)}, is still unpaid`, "A reminder about your invoice", `A reminder that ${dollars(d.total)} for the ${d.visitName} is still unpaid, due ${longDay(d.dueOn)}.`)
