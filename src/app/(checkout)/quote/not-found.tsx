import type { Metadata } from "next"
import { QuoteNotFound } from "./_screens/QuoteNotFound"

// A wrong, missing or another quote's link (`notFound()` from /quote/[number]) lands here instead of the marketing 404.
export const metadata: Metadata = { title: "Quote link", robots: { index: false, follow: false } }

export default function QuoteNotFoundPage() {
  return <QuoteNotFound />
}
