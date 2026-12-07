"use client"

import * as Sentry from "@sentry/nextjs"
import { useEffect } from "react"
import "./globals.css"
import { fontClassName } from "@/lib/fonts"

// The last-resort screen when a root layout itself fails to render. The error goes to Sentry (a no-op with no DSN); nothing about it is shown.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="en" className={fontClassName}>
      <body className="font-sans antialiased bg-background text-foreground">
        <main className="mx-auto max-w-xl px-4 py-24">
          <h1 className="font-display text-4xl text-navy">Something went wrong</h1>
          <p className="mt-4 text-lg">Reload the page to try again.</p>
        </main>
      </body>
    </html>
  )
}
