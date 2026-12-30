import { z } from "zod"
import { Day, Id, Iso } from "../shared"

/** A line as the invoice froze it: a copy of the job's line when the invoice was sent, so a later price edit never rewrites it. */
export const InvoiceLineOut = z.object({
  name: z.string(),
  description: z.string().nullable(),
  quantity: z.number().int(),
  unitPrice: z.number().int().describe("Whole dollars; negative for the line that takes off money already paid."),
  taxable: z.boolean(),
  visitId: Id.nullable().optional().describe("The visit the line was invoiced after, when it had one."),
})

/** An invoice: the job's lines frozen, what they come to, the tax on them and the days it was sent, due and paid. */
export const InvoiceOut = z.object({
  id: Id,
  jobId: Id,
  customerId: Id,
  number: z.string().describe("INV-2026-0001: unique per organization, counting up each year."),
  lines: z.array(InvoiceLineOut),
  amount: z.number().int().describe("Whole dollars: the lines added up, before tax."),
  tax: z.number().int().describe("Whole dollars; 0 while the organization does not collect sales tax."),
  total: z.number().int().describe("Whole dollars: the amount plus the tax, what the invoice asks for."),
  sentOn: Day,
  dueOn: Day,
  paidOn: Day.nullable(),
  paymentId: Id.nullable().describe("The payment row that settled the invoice."),
  cancelledAt: Iso.nullable(),
  status: z.enum(["sent", "paid", "overdue", "cancelled"]).describe("Read from the dates: overdue once the day after dueOn has come."),
  payUrl: z.string().optional().describe("The customer's pay link; only for a key or person that may write."),
  createdAt: Iso,
})
export type InvoiceOutType = z.infer<typeof InvoiceOut>

/**
 * What the pay page may show of one invoice and nothing more: the frozen lines, the amounts, the days, how it stands, the
 * customer's first name and, once paid, the card receipt. No contact details, no ids of other records, no pay link.
 */
export const PayViewOut = z.object({
  id: Id,
  number: z.string(),
  firstName: z.string().describe("The customer's first name, for the greeting."),
  lines: z.array(z.object({ name: z.string(), description: z.string().nullable(), quantity: z.number().int(), unitPrice: z.number().int() })),
  amount: z.number().int(),
  tax: z.number().int(),
  total: z.number().int(),
  dueOn: Day,
  paidOn: Day.nullable(),
  status: z.enum(["sent", "paid", "overdue", "cancelled"]),
  receiptUrl: z.string().nullable().describe("The card receipt of the payment that settled the invoice, once there is one."),
  receiptId: Id.nullable().describe("The payment that settled the invoice, whose printable receipt page is the one receipt the customer is sent to, once there is one."),
  savedCard: z.string().nullable().describe("The card on file, \"Visa ending 4242\", told only to the visitor of the signed pay link and only while the invoice is open and the customer has a card Stripe can charge: the page then offers to pay with it in one tap."),
  report: z
    .object({ items: z.array(z.object({ label: z.string(), done: z.boolean() })), photos: z.array(z.object({ url: z.string() })) })
    .optional()
    .describe("\"What we did\": the done checklist items and the photos the customer may see of the visits the invoice covers, each photo at a link bound to this invoice. Absent when the office left the report out, the invoice was voided, or there is nothing to show."),
})
export type PayViewOutType = z.infer<typeof PayViewOut>

export const InvoiceListStatus = z.enum(["sent", "past-due", "paid", "refunded", "canceled"])

/** One row of the office's Invoices list: the invoice with the words the list shows beside it, so the screen needs no second call. */
export const InvoiceRowOut = z.object({
  id: Id,
  number: z.string(),
  customerId: Id,
  customerName: z.string(),
  doNotService: z.boolean().optional().describe("The customer is marked Do not service (the red mark beside the name)."),
  street: z.string().nullable().describe("The street of the job's property."),
  jobId: Id,
  jobName: z.string().describe("The first line the invoice froze, which is the service."),
  amount: z.number().int().describe("Whole dollars: what the invoice asks for (its total)."),
  balance: z.number().int().describe("Whole dollars still to pay: the total while the invoice is open, less what arrived on its job since it was sent (a part payment), else 0."),
  sentOn: Day,
  dueOn: Day,
  paidOn: Day.nullable(),
  status: InvoiceListStatus,
  who: z.string().nullable().describe("The person on the visit the invoice was sent after, else the job's first visit; null when nobody has one."),
  whoId: Id.nullable(),
  remindedToday: z.boolean().describe("A reminder was already sent today, so Remind waits until tomorrow."),
})

/** The four tiles above the list, over every invoice the caller may see, whatever filter the list has. */
export const InvoiceTotalsOut = z.object({
  unpaid: z.object({ total: z.number().int(), count: z.number().int() }),
  pastDue: z.object({ total: z.number().int(), count: z.number().int() }),
  sentThisMonth: z.object({ total: z.number().int(), count: z.number().int() }),
  paidThisMonth: z.object({ total: z.number().int(), count: z.number().int() }),
})

/** What a card-on-file payment of an invoice answers: paid (with the payment row, whose receipt page the customer can open) or declined (nothing written, the invoice still open). */
export const InvoiceCardOut = z.object({
  outcome: z.enum(["paid", "declined"]),
  paymentId: Id.nullable().describe("The payment row, once paid."),
})
