// Who sees which quotes in the field (docs/ROLES.md, Dec 1 2026: a tech sees only their own schedule's work). A tech sees the quotes of the customers they have visits with and the quotes they made themselves;
// an admin sees every quote. Pure: the caller says whose customers they are.
import type { QuoteRecord } from "../design/quotes/quote-model"

export interface QuoteViewer {
  role: "tech" | "admin"
  /** the signed-in person's id: the quotes they made by hand are theirs */
  me: string
  /** the customers the person has visits with */
  customerIds: readonly string[]
}

export const canSeeQuote = (q: QuoteRecord, v: QuoteViewer): boolean => v.role === "admin" || q.createdBy === v.me || v.customerIds.includes(q.customerId)

export const quotesFor = (quotes: readonly QuoteRecord[], v: QuoteViewer): QuoteRecord[] => quotes.filter((q) => canSeeQuote(q, v))
