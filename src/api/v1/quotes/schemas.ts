import { z } from "zod"
import { Day, Id, Iso } from "../shared"
import { ArchiveReason } from "../requests/schemas"

export const QuoteLineIn = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  quantity: z.number().int().min(1).max(999),
  unitPrice: z.number().int().min(0).max(1_000_000).describe("Whole dollars."),
  taxable: z.boolean().default(false),
  serviceKey: z.string().max(60).nullable().optional().describe("The catalogue service the line is for; copied onto the job's line at approval."),
})

export const QuoteLineOut = z.object({
  name: z.string(),
  description: z.string().nullable(),
  quantity: z.number().int(),
  unitPrice: z.number().int(),
  taxable: z.boolean(),
  serviceKey: z.string().nullable().optional(),
})

export const QUOTE_STATES = ["draft", "sent", "approved", "declined", "replaced", "archived"] as const

/** A quote as the office reads it: the lines, what they come to, and every date and id its state is read from. */
export const QuoteOut = z.object({
  id: Id,
  number: z.string().describe("Q-2027-0007: unique per organization, counting up each year."),
  state: z.enum(QUOTE_STATES).describe("Read from the dates and ids: archived wins, then replaced, then the decision, then sent."),
  customerId: Id,
  propertyId: Id,
  requestId: Id.nullable(),
  jobId: Id.nullable().describe("The job made when the customer approved; empty before."),
  createdBy: z.string(),
  serviceName: z.string(),
  words: z.string().nullable(),
  lines: z.array(QuoteLineOut),
  amount: z.number().int().describe("Whole dollars: the lines added up, before tax."),
  tax: z.number().int().describe("Whole dollars; 0 while the organization does not collect sales tax."),
  total: z.number().int(),
  createdOn: Day,
  sentOn: Day.nullable(),
  sentVia: z.enum(["text", "email", "both", "none"]).nullable(),
  decidedOn: Day.nullable(),
  outcome: z.enum(["approved", "declined"]).nullable(),
  decidedBy: z.string().nullable(),
  replacedByQuoteId: Id.nullable(),
  replacesQuoteId: Id.nullable(),
  archivedAt: Iso.nullable(),
  archiveReason: ArchiveReason.nullable(),
  quoteUrl: z.string().optional().describe("The customer's quote link; only for a key or person that may write, and only once the quote was sent."),
  createdAt: Iso,
})
export type QuoteOutType = z.infer<typeof QuoteOut>

/** What the customer's page may show of one quote and nothing more: customer words, no ids of other records, no staff data. */
export const QuoteViewOut = z.object({
  id: Id,
  number: z.string(),
  firstName: z.string(),
  serviceName: z.string(),
  address: z.string(),
  lines: z.array(z.object({ name: z.string(), description: z.string().nullable(), quantity: z.number().int(), unitPrice: z.number().int() })),
  amount: z.number().int(),
  tax: z.number().int(),
  total: z.number().int(),
  status: z.enum(["open", "approved", "declined", "replaced", "archived"]).describe("open: waiting for the customer. The others are final; a replaced or archived quote's old link says so."),
  decidedOn: Day.nullable(),
})
export type QuoteViewOutType = z.infer<typeof QuoteViewOut>

export { ArchiveReason }
