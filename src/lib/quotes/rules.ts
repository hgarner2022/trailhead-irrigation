// Requests and quotes as pure rules (docs/plans/2026-12-08-requests-and-quotes-data-model.md): the state each is read as, the table of what may be done in
// each state, the number and the money. No database and no React; the handlers in `src/api/v1/requests/` and `src/api/v1/quotes/` write the rows.
import { jobTax, type TaxRule } from "@/lib/jobs/tax"
import { invoiceAmount } from "@/lib/money/invoice"

export type QuoteState = "draft" | "sent" | "approved" | "declined" | "replaced" | "archived"

export interface QuoteFacts {
  sentOn: string | null
  outcome: "approved" | "declined" | null
  replacedByQuoteId: string | null
  archivedAt: Date | string | null
}

/** Archived wins, then Replaced, then the customer's decision, then Sent; a quote with none of them is a Draft. The one function every list, count and handler reads. */
export function quoteStateOf(q: QuoteFacts): QuoteState {
  if (q.archivedAt) return "archived"
  if (q.replacedByQuoteId) return "replaced"
  if (q.outcome) return q.outcome
  return q.sentOn ? "sent" : "draft"
}

export const QUOTE_ACTIONS = ["edit", "send", "remind", "revise", "approve", "decline", "archive"] as const
export type QuoteAction = (typeof QUOTE_ACTIONS)[number]

/** What may be done to a quote in each state: lines change only on a Draft; only a Sent quote is reminded, revised, approved or declined; a Draft, a Sent or a Declined quote may be archived; the rest is final. */
const ALLOWED: Record<QuoteAction, readonly QuoteState[]> = {
  edit: ["draft"],
  send: ["draft"],
  remind: ["sent"],
  revise: ["sent"],
  approve: ["sent"],
  decline: ["sent"],
  archive: ["draft", "sent", "declined"],
}
export const canQuote = (state: QuoteState, action: QuoteAction): boolean => ALLOWED[action].includes(state)

const NUMBER = /^Q-(\d{4})-(\d+)$/

/** "Q-2027-0007": the next number of the year after `max` (the organization's highest of that year), or the first of the year when `max` is another year's or absent. */
export function nextQuoteNumber(year: number, max: string | null | undefined): string {
  const m = max ? NUMBER.exec(max) : null
  const next = m && Number(m[1]) === year ? Number(m[2]) + 1 : 1
  return `Q-${year}-${String(next).padStart(4, "0")}`
}

export interface QuoteLine {
  name: string
  description: string | null
  quantity: number
  /** whole dollars */
  unitPrice: number
  taxable: boolean
}

/** What a quote's lines come to: the lines added up, the sales tax per line (0 while nothing is collected, the same rule as the invoice and the job), and their sum. */
export function quoteMoney(lines: readonly QuoteLine[], rule: TaxRule): { amount: number; tax: number; total: number } {
  const amount = invoiceAmount(lines)
  const tax = jobTax(lines, rule)
  return { amount, tax, total: amount + tax }
}

export type RequestState = "new" | "seen" | "archived"

export interface RequestFacts {
  seenAt: Date | string | null
  archivedAt: Date | string | null
  becameJobId: string | null
  becameQuoteId: string | null
}

/** Archived wins, then Seen; nothing is "accepted". */
export const requestStateOf = (r: Pick<RequestFacts, "seenAt" | "archivedAt">): RequestState => (r.archivedAt ? "archived" : r.seenAt ? "seen" : "new")

/** A request is on the Requests list until it becomes a job or a quote; a quote that was archived brings its request back as Archived. */
export const requestOnList = (r: RequestFacts): boolean => Boolean(r.archivedAt) || (!r.becameJobId && !r.becameQuoteId)
