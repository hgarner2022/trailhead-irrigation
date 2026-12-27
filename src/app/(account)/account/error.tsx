"use client"

import { CustomerError } from "@/components/blocks/CustomerError"
import { PageContainer } from "@/components/ui/page-container"

// A /account page that threw: the shared customer error under the account header (the layout stays).
export default function AccountError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PageContainer as="main" width="form" data-slot="account-error" className="py-10">
      <CustomerError onRetry={reset} />
    </PageContainer>
  )
}
