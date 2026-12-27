"use client"

import { CustomerError } from "@/components/blocks/CustomerError"
import { PageContainer } from "@/components/ui/page-container"

// The Season Pass checkout (or the quote page) threw: the shared customer error, inside the checkout's own layout.
export default function CheckoutError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PageContainer as="main" width="form" data-slot="checkout-error" className="py-10">
      <CustomerError onRetry={reset} />
    </PageContainer>
  )
}
