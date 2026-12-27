"use client"

import * as Sentry from "@sentry/nextjs"
import { useEffect } from "react"
import "./app.css"
import { CustomerError } from "@/components/blocks/CustomerError"
import { fontClassName } from "@/lib/fonts"

// The last net: the route group's own layout threw, so there is no html around us. It brings its own shell (global-not-found does the same) on the app stylesheet. The error goes to Sentry (a no-op with no DSN); nothing about it is shown.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="en" className={fontClassName}>
      <body className="font-sans antialiased bg-cream text-foreground">
        <main data-slot="global-error" className="mx-auto w-full max-w-(--page-form) container-padding-x py-16">
          <CustomerError onRetry={reset} />
        </main>
      </body>
    </html>
  )
}
