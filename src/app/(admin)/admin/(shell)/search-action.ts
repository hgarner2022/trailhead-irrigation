"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { invoicesRows } from "@/api/v1/invoices/rows"
import { quotesList } from "@/api/v1/quotes/handlers"
import { requestsList } from "@/api/v1/requests/handlers"
import { searchRecords } from "@/app/(admin)/admin/_screens/record-search"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { getAdminData } from "@/lib/admin/data"
import { invoiceHits } from "@/lib/admin/invoice-hits"
import { quoteHits } from "@/lib/admin/quote-hits"
import { requestHits } from "@/lib/admin/request-hits"
import type { SearchHit } from "@/lib/admin/search-hit"
import { requireAdmin } from "@/lib/auth/guard"

/**
 * Cmd+K: customers, jobs and days of work found by name, street, phone or pass number, from the same data the screens read, requests still waiting, and quotes found by their number, for the signed-in admin (a tech too:
 * a tech finds only the quotes they made). A failure to read the quotes leaves the rest of the search as it is.
 */
export async function searchAdmin(query: string): Promise<SearchHit[]> {
  await requireAdmin()
  if (typeof query !== "string" || query.trim().length < 2 || query.length > 100) return []
  const found = searchRecords(await getAdminData("live"), new Date().toISOString(), query)
  const quotes = await ctxFromSession()
    .then((ctx) => callApi(ctx, quotesList, { search: query.trim() }))
    .then((r) => quoteHits(r.data))
    .catch(() => [])
  // An invoice is found by its number open or paid; the data above holds only the open ones, so a hit it already has is not repeated.
  const known = new Set(found.filter((h) => h.kind === "invoice").map((h) => h.id))
  const invoices = await ctxFromSession()
    .then((ctx) => callApi(ctx, invoicesRows, { search: query.trim(), limit: 6 }))
    .then((r) => invoiceHits(r.data.filter((i) => !known.has(i.id))))
    .catch(() => [])
  // a request still waiting is found by name, street, phone or service; a tech has no requests
  const requests = await ctxFromSession()
    .then((ctx) => callApi(ctx, requestsList, {}))
    .then((r) => requestHits(r.data, query))
    .catch(() => [])
  return [...found, ...requests, ...invoices, ...quotes]
}
