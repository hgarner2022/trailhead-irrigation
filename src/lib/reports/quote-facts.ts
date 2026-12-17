// The ONE reader of requests and quotes for the Quotes report (`reports.quotes`). Pure: the rows come in, and every state is read by the rules
// the lists read (`quoteStateOf` in `src/lib/quotes/rules.ts`), never a second definition.
//   - A quote is counted once it was SENT, on the day it was sent, at the total fixed when it was sent. A Draft is not counted.
//   - A Replaced quote is not counted: Revise makes a new quote under a new number, and that one is counted when it is sent, so one piece of
//     work is never two quotes sent.
//   - Its outcome is the customer's decision (approved or declined, whoever recorded it, on `decided_on`); a sent quote with no decision is
//     waiting, or archived when the office archived it with no answer (counted as sent, and as neither approved, declined nor waiting).
//   - A request is counted on the Mountain day it came in, by what it became: archived wins (as on the Requests list), then a job, then a
//     quote; anything else is still on the Requests list, seen or not.
import { quoteStateOf, type QuoteFacts as QuoteStateFacts, type RequestFacts as RequestStateFacts } from "@/lib/quotes/rules"
import { mountainDay } from "./revenue-facts"

export type QuoteOutcome = "approved" | "declined" | "waiting" | "archived"
export const QUOTE_OUTCOMES = ["approved", "declined", "waiting", "archived"] as const satisfies readonly QuoteOutcome[]

/** one sent quote as the report counts it */
export interface QuoteFact {
  number: string
  /** whole dollars, as sent */
  total: number
  sentOn: string
  outcome: QuoteOutcome
  /** the day the customer approved or declined */
  decidedOn?: string | null
}

export type RequestOutcome = "quote" | "job" | "archived" | "new"
export const REQUEST_OUTCOMES = ["quote", "job", "archived", "new"] as const satisfies readonly RequestOutcome[]

export interface RequestFact {
  id: string
  receivedOn: string
  outcome: RequestOutcome
}

export interface QuoteReportFacts {
  /** every sent quote that was not replaced, oldest first */
  quotes: QuoteFact[]
  /** every request, oldest first */
  requests: RequestFact[]
  /** the first day a request came in or a quote was sent; null while there is neither */
  firstDay: string | null
}

export interface QuoteRowFact extends QuoteStateFacts {
  number: string
  total: number
  decidedOn: string | null
}
export interface RequestRowFact extends RequestStateFacts {
  id: string
  receivedAt: Date
}

export function quoteFacts(i: { quotes: readonly QuoteRowFact[]; requests: readonly RequestRowFact[] }): QuoteReportFacts {
  const quotes: QuoteFact[] = []
  for (const q of i.quotes) {
    const state = quoteStateOf(q)
    if (!q.sentOn || state === "draft" || state === "replaced") continue
    const outcome: QuoteOutcome = q.outcome ?? (state === "archived" ? "archived" : "waiting")
    quotes.push({ number: q.number, total: q.total, sentOn: q.sentOn, outcome, ...(q.outcome && q.decidedOn ? { decidedOn: q.decidedOn } : {}) })
  }
  quotes.sort((a, b) => a.sentOn.localeCompare(b.sentOn) || a.number.localeCompare(b.number))
  const requests = i.requests
    .map((r): RequestFact => ({ id: r.id, receivedOn: mountainDay(r.receivedAt), outcome: r.archivedAt ? "archived" : r.becameJobId ? "job" : r.becameQuoteId ? "quote" : "new" }))
    .sort((a, b) => a.receivedOn.localeCompare(b.receivedOn) || a.id.localeCompare(b.id))
  const first = [quotes[0]?.sentOn, requests[0]?.receivedOn].filter((d): d is string => Boolean(d)).sort()[0]
  return { quotes, requests, firstDay: first ?? null }
}
