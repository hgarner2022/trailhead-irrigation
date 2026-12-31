import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { QuotesScreen } from "@/app/(admin)/admin/_screens/QuotesScreen"
import { QUOTE_TABS, type QuoteTab } from "@/app/(admin)/admin/_screens/design/quotes/quote-list-model"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { getAdminData } from "@/lib/admin/data"
import { loadQuotesList, resolveQuoteId } from "@/lib/admin/requests-quotes-data"
import { requireAdmin } from "@/lib/auth/guard"

export const metadata: Metadata = { title: "Quotes" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

/**
 * The Quotes list: every quote, or for a tech only the ones they made. An old link, `?quote=<number>`, opens that quote's page. `?new=1` opens the New quote sheet over the list (the page's own
 * button and a customer's New quote both lead here, the second with `&customer=<id>`); the customers the sheet searches are read only then.
 */
export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ quote?: string; status?: string; new?: string; customer?: string }> }) {
  const principal = await requireAdmin()
  const { quote, status, new: making, customer } = await searchParams
  const ctx = await ctxFromSession()
  if (quote) {
    const id = await resolveQuoteId(ctx, quote).catch(() => null)
    redirect(id ? `/admin/quotes/${encodeURIComponent(id)}` : "/admin/quotes")
  }
  const { quotes, ids } = await loadQuotesList(ctx)
  const tab = QUOTE_TABS.find((t) => t === status) as QuoteTab | undefined
  const data = making === "1" ? await getAdminData("live") : null
  // a customer the signed-in person cannot see (a tech's other customer, a stale link) is not named: the sheet opens with no one chosen
  const customerId = data && customer && data.clients.some((c) => c.id === customer && c.app) ? customer : undefined
  return <QuotesScreen quotes={quotes} ids={ids} now={new Date().toISOString()} initialTab={tab} newQuote={data ? { data, customerId } : undefined} office={principal.role !== "tech"} />
}
