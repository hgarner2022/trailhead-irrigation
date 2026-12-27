"use client"

import Image from "next/image"
import { CustomerError } from "@/components/blocks/CustomerError"
import { Card, CardContent } from "@/components/ui/card"

// The quote page threw: the same card as the quote page and its not-found, no marketing chrome.
export default function QuoteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main data-slot="quote-error" className="flex min-h-dvh justify-center px-4 py-8 sm:py-12">
      <Card className="h-fit w-full max-w-(--page-form)">
        <CardContent className="p-5 pt-5 sm:p-8 sm:pt-8">
          <Image src="/images/logo-badge.png" alt="Trailhead Lawn & Irrigation" width={57} height={40} className="h-12 w-auto" priority />
          <CustomerError onRetry={reset} className="mt-5" />
        </CardContent>
      </Card>
    </main>
  )
}
