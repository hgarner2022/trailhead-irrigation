import "server-only"
import type { Metadata } from "next"
import { cache } from "react"
import { ApiError } from "@/api/core/errors"
import { QuoteScreen } from "@/app/(admin)/admin/_screens/QuoteScreen"
import { RecordNotFound } from "@/app/(admin)/admin/_screens/design/RecordStates"
import { quotePageHeading } from "@/app/(admin)/admin/_screens/design/quotes/quote-model"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { loadQuotePage, resolveQuoteId } from "@/lib/admin/requests-quotes-data"
import { recordMetadata } from "@/lib/admin/record-metadata"
import { requireAdmin } from "@/lib/auth/guard"
import { updateProperty, whoIsAt } from "../../actions"

export const dynamic = "force-dynamic"

// read once per request, for the tab and for the page; null for a quote that is not there
const load = cache(async (id: string) => {
  const principal = await requireAdmin()
  const ctx = await ctxFromSession()
  try {
    return { ...(await loadQuotePage(ctx, await resolveQuoteId(ctx, id))), tech: principal.role === "tech" }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
})

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const data = await load((await params).id)
  return recordMetadata(data && quotePageHeading(data.quote), "Quote")
}

/** One quote, on a page of its own, by its id or its number. A quote a tech did not make, or another organization's, reads as one that is not there. */
export default async function QuotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const [{ id }, { new: made }] = await Promise.all([params, searchParams])
  const data = await load(id)
  if (!data) return <RecordNotFound section="quotes" />
  return <QuoteScreen key={data.id} data={data} now={new Date().toISOString()} justMade={made === "1"} addressActions={data.tech ? undefined : { updateProperty, whoIsAt }} />
}
