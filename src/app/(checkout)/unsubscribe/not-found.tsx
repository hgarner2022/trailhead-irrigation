import type { Metadata } from "next"
import { UnsubscribeNotFound } from "./_screens/UnsubscribeNotFound"

// A wrong, missing or another purpose's token (`notFound()` from /unsubscribe) lands here instead of the marketing 404.
export const metadata: Metadata = { title: "Unsubscribe link", robots: { index: false, follow: false } }

export default function UnsubscribeNotFoundPage() {
  return <UnsubscribeNotFound />
}
