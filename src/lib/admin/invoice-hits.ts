import { INVOICE_LIST_WORDS, type InvoiceListStatus } from "@/lib/money/words"
import type { SearchHit } from "./search-hit"

/** What the invoice search needs of an invoice (the `invoices.rows` row). */
export interface InvoiceSearchRow {
  id: string
  number: string
  jobId: string
  customerName: string
  jobName: string
  amount: number
  status: InvoiceListStatus
}

/** The invoices group of Cmd+K: an invoice found by its number ("INV-2027-0042", or just "0042"), its customer or its street, paid or not. A hit opens the invoice's own page. */
export function invoiceHits(rows: readonly InvoiceSearchRow[], limit = 3): SearchHit[] {
  return rows.slice(0, limit).map((r) => ({
    kind: "invoice" as const,
    id: r.id,
    title: r.number,
    detail: `${r.customerName}, ${r.jobName}, $${r.amount.toLocaleString("en-US")} · ${INVOICE_LIST_WORDS[r.status]}`,
    href: `/admin/invoices/${encodeURIComponent(r.id)}`,
  }))
}
