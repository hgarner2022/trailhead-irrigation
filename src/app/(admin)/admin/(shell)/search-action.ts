"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { quotesList } from "@/api/v1/quotes/handlers"
import { searchRecords } from "@/app/(admin)/admin/_screens/record-search"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { getAdminData } from "@/lib/admin/data"
import { quoteHits } from "@/lib/admin/quote-hits"
import type { SearchHit } from "@/lib/admin/search-hit"
import { requireAdmin } from "@/lib/auth/guard"

/**
 * Cmd+K: customers, jobs and days of work found by name, street, phone or pass number, from the same data the screens read, and quotes found by their number, for the signed-in admin (a tech too:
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
  return [...found, ...quotes]
}
