"use client"

import { PageContainer } from "@/components/ui/page-container"
import { AdminErrorState } from "@/components/blocks/AdminErrorState"

// Shown in place of an admin page whose server read failed; reset tries the page again.
export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <PageContainer as="main" width="form" className="py-16">
      <AdminErrorState kind="error" onRetry={reset} />
    </PageContainer>
  )
}
