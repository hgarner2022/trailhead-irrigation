import "server-only"
import type { Metadata } from "next"
import { ApiError } from "@/api/core/errors"
import { QuoteScreen } from "@/app/(admin)/admin/_screens/QuoteScreen"
import { RecordNotFound } from "@/app/(admin)/admin/_screens/design/RecordStates"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { loadQuotePage, resolveQuoteId } from "@/lib/admin/requests-quotes-data"
import { requireAdmin } from "@/lib/auth/guard"

export const metadata: Metadata = { title: "Quote" }
export const dynamic = "force-dynamic"

/** One quote, on a page of its own, by its id or its number. A quote a tech did not make, or another organization's, reads as one that is not there. */
export default async function QuotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  await requireAdmin()
  const [{ id }, { new: made }] = await Promise.all([params, searchParams])
  const ctx = await ctxFromSession()
  const data = await loadQuotePage(ctx, await resolveQuoteId(ctx, id)).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  })
  if (!data) return <RecordNotFound section="quotes" />
  return <QuoteScreen key={data.id} data={data} now={new Date().toISOString()} justMade={made === "1"} />
}
