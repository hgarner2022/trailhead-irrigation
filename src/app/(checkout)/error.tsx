"use client"

import { CustomerError } from "@/components/blocks/CustomerError"

// The Season Pass checkout (or the quote page) threw: the shared customer error, inside the checkout's own layout.
export default function CheckoutError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main data-slot="checkout-error" className="mx-auto max-w-xl container-padding-x py-10">
      <CustomerError onRetry={reset} />
    </main>
  )
}
