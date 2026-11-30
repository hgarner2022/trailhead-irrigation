"use client"

import { CustomerError } from "@/components/blocks/CustomerError"

// A marketing page threw: the shared customer error between the site's header and footer (the layout stays).
export default function SiteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main data-slot="site-error" className="mx-auto max-w-xl container-padding-x py-16">
      <CustomerError onRetry={reset} />
    </main>
  )
}
