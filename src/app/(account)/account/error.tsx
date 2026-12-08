"use client"

import { CustomerError } from "@/components/blocks/CustomerError"

// A /account page that threw: the shared customer error under the account header (the layout stays).
export default function AccountError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main data-slot="account-error" className="mx-auto max-w-xl container-padding-x py-10">
      <CustomerError onRetry={reset} />
    </main>
  )
}
