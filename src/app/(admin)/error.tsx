"use client"

import { AdminErrorState } from "@/components/blocks/AdminErrorState"

// Shown in place of an admin page whose server read failed; reset tries the page again.
export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <AdminErrorState kind="error" onRetry={reset} />
    </main>
  )
}
