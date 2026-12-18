import type { Metadata } from "next"
import "./globals.css"
import { Header } from "@/components/sections/Header"
import { Footer } from "@/components/sections/Footer"
import { StickyBar } from "@/components/sections/StickyBar"
import { fontClassName } from "@/lib/fonts"
import NotFound from "./(site)/not-found"
import { loadSiteFacts } from "@/lib/site/facts"

// An address that matches no route renders outside every route group, so it
// needs its own html shell. It is the marketing chrome around the same
// not-found page the (site) group shows for notFound().
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
}

export default async function GlobalNotFound() {
  const { company } = await loadSiteFacts()
  return (
    <html lang="en" className={fontClassName}>
      <body className="font-sans antialiased bg-background text-foreground">
        <Header company={{ phoneDisplay: company.phoneDisplay, phoneTel: company.phoneTel }} />
        <NotFound />
        <StickyBar company={{ phoneTel: company.phoneTel }} />
        <Footer company={company} />
      </body>
    </html>
  )
}
