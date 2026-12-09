import "server-only"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { QuotesScreen } from "@/app/(admin)/admin/_screens/QuotesScreen"
import { QUOTE_TABS, type QuoteTab } from "@/app/(admin)/admin/_screens/design/quotes/quote-list-model"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { loadQuotesList, resolveQuoteId } from "@/lib/admin/requests-quotes-data"
import { requireAdmin } from "@/lib/auth/guard"

export const metadata: Metadata = { title: "Quotes" }
// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

/** The Quotes list: every quote, or for a tech only the ones they made. An old link, `?quote=<number>`, opens that quote's page. */
export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ quote?: string; status?: string }> }) {
  await requireAdmin()
  const { quote, status } = await searchParams
  const ctx = await ctxFromSession()
  if (quote) {
    const id = await resolveQuoteId(ctx, quote).catch(() => null)
    redirect(id ? `/admin/quotes/${encodeURIComponent(id)}` : "/admin/quotes")
  }
  const { quotes, ids } = await loadQuotesList(ctx)
  const tab = QUOTE_TABS.find((t) => t === status) as QuoteTab | undefined
  return <QuotesScreen quotes={quotes} ids={ids} now={new Date().toISOString()} initialTab={tab} />
}
