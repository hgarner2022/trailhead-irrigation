import type { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { quotesView } from "@/api/v1/quotes/handlers"
import { ctxForQuote } from "@/lib/admin/api-ctx"
import { clientIpFrom } from "../../season-pass/checkout/client-ip"
import { resolveQuoteLink } from "../quote-link"
import { QuoteLive } from "../_screens/QuoteLive"
import { approveQuote, declineQuote } from "./actions"

// The quote page: one quote behind a signed link, public and never indexed. Dynamic, since the same address shows Sent, Approved, Declined, Replaced or Archived as the quote moves. The
// link's token is the only credential: it opens this one quote, the page reads it through `quotes.view` as the visitor of that link (which may call only the quote calls, for only that quote), and
// a wrong, missing or another quote's token is a 404, with the same answer for a number that does not exist.
export const dynamic = "force-dynamic"

export const metadata: Metadata = { title: "Your quote", robots: { index: false, follow: false } }

export default async function QuotePage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ token?: string | string[] }> }) {
  const { number } = await params
  const { token: given } = await searchParams
  const token = typeof given === "string" ? given : null
  const found = token ? await resolveQuoteLink(decodeURIComponent(number), token) : null
  if (!found || !token) notFound()
  const ctx = await ctxForQuote(found.id, { clientIp: clientIpFrom(await headers()) })
  if (!ctx) notFound()
  const view = await callApi(ctx, quotesView, { id: found.id }).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  })
  const n = decodeURIComponent(number)
  return <QuoteLive view={view} approve={approveQuote.bind(null, n, token)} decline={declineQuote.bind(null, n, token)} />
}
