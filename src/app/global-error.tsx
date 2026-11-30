"use client"

import "./app.css"
import { CustomerError } from "@/components/blocks/CustomerError"
import { fontClassName } from "@/lib/fonts"

// The last net: the route group's own layout threw, so there is no html around us. It brings its own shell (global-not-found does the same) on the app stylesheet.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en" className={fontClassName}>
      <body className="font-sans antialiased bg-cream text-foreground">
        <main data-slot="global-error" className="mx-auto max-w-xl container-padding-x py-16">
          <CustomerError onRetry={reset} />
        </main>
      </body>
    </html>
  )
}
