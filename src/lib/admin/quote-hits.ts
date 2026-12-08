import { customerUrl, jobUrl } from "./links"
import type { SearchHit } from "./search-hit"

/** What the quote search needs of a quote (the `quotes.list` row). */
export interface QuoteSearchRow {
  id: string
  number: string
  state: string
  customerId: string
  jobId: string | null
  customerName: string
  serviceName: string
  address: string
  total: number
}

const STATE_WORDS: Record<string, string> = { draft: "Draft", sent: "Sent", approved: "Approved", declined: "Declined", replaced: "Replaced", archived: "Archived" }

/** The quotes group of Cmd+K: a quote found by its number ("Q-2027-0005", or just "0005"), its customer or its street, with its state in the detail line. It opens the job it made once approved, else its customer (the quote pages wait for the screens). */
export function quoteHits(rows: readonly QuoteSearchRow[], limit = 3): SearchHit[] {
  return rows.slice(0, limit).map((q) => ({
    kind: "quote" as const,
    id: q.id,
    title: `${q.number}, ${q.customerName}`,
    detail: `${q.serviceName}, ${q.address} · $${q.total.toLocaleString("en-US")} · ${STATE_WORDS[q.state] ?? q.state}`,
    href: q.jobId && q.state === "approved" ? jobUrl(q.jobId) : customerUrl(q.customerId),
  }))
}
