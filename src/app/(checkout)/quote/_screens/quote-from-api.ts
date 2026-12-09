// The quote page's data from the API's customer view (`quotes.view`): the same `QuoteView` the prototype draws, and the status its page reads. Pure.
import type { QuoteViewOutType } from "@/api/v1/quotes/schemas"
import type { QuoteStatus, QuoteView } from "./quote-view"

export function quoteViewFromApi(v: QuoteViewOutType): QuoteView {
  return {
    number: v.number,
    firstName: v.firstName,
    email: "",
    service: v.serviceName,
    address: v.address,
    lines: v.lines.map((l) => ({ name: l.name, ...(l.description ? { description: l.description } : {}), amount: l.quantity * l.unitPrice })),
    tax: v.tax,
    total: v.total,
    deposit: null,
  }
}

/** An archived quote's old link opens the page for a link that no longer works; a replaced one has its own page. */
export function statusFromApi(status: QuoteViewOutType["status"]): QuoteStatus {
  return status === "archived" ? "old-link" : status
}
