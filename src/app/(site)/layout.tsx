import type { Metadata } from "next"
import "../globals.css"
import { Header } from "@/components/sections/Header"
import { Footer } from "@/components/sections/Footer"
import { StickyBar } from "@/components/sections/StickyBar"
import { bookLink } from "@/lib/booking-links"
import { closedBlowout, loadBookLinks, pageBookLinks } from "@/lib/site/book-links"
import { ConversionTracking } from "@/components/ConversionTracking"
import { GoogleAnalytics } from "@/components/GoogleAnalytics"
import { localBusinessJsonLd, organizationJsonLd, siteConfig } from "@/lib/seo"
import { loadSiteFacts } from "@/lib/site/facts"
import { Analytics } from "@vercel/analytics/react"
import { fontClassName } from "@/lib/fonts"

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: "Sprinkler Repair & Irrigation Installation in Erie, CO",
    template: "%s | Trailhead Lawn & Irrigation",
  },
  description: siteConfig.description,
  keywords: [
    "sprinkler company Erie CO",
    "sprinkler service Erie CO",
    "sprinkler repair near me",
    "sprinkler repair Erie CO",
    "lawn sprinkler service Northern Colorado",
    "sprinkler installation Erie CO",
    "sprinkler blowout Longmont",
    "winterize sprinklers Colorado",
    "spring sprinkler turn on",
    "irrigation company Erie CO",
    "irrigation contractor Northern Colorado",
    "sprinkler contractor Weld County",
    "fix sprinklers Erie",
    "sprinkler leak repair",
    "smart sprinkler controller",
    "drip irrigation Colorado",
    "sprinkler system cost Colorado",
    "best sprinkler company Erie",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: "Sprinkler Repair & Irrigation Installation in Erie, CO",
    description: siteConfig.description,
    images: [{ url: "/images/logo-new.png", width: 800, height: 600, alt: siteConfig.name }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sprinkler Repair & Irrigation Installation in Erie, CO",
    description: siteConfig.description,
    images: ["/images/logo-new.png"],
  },
  alternates: {
    canonical: siteConfig.url,
  },
  verification: {
    // Google Search Console site verification.
    google: "N79GYrgm19hbQonfYMUtsmIqWkwpAP1xZ3eQzUUrJK4",
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // The company's details and the prices (Settings), read once when the page is built or revalidated; see src/lib/site/facts.ts.
  const { company, prices, reviewCount } = await loadSiteFacts()
  // Book Online in the header, the phone bar and the footer, through the one booking helper (src/lib/booking-links.ts): /book while APP_BOOKING_LINKS is off.
  const book = await loadBookLinks()
  // On a service page the header's Book Online and the phone bar go where that page's own button goes; nothing is handed down while the switch is off.
  const pageHrefs = pageBookLinks(book)
  const closed = closedBlowout(book)
  return (
    <html lang="en" className={fontClassName}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd(prices, company, reviewCount)) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd(company)) }}
        />
      </head>
      <body className="font-sans antialiased bg-background text-foreground">
        <Header company={{ phoneDisplay: company.phoneDisplay, phoneTel: company.phoneTel }} book={{ online: bookLink(book), turnOn: bookLink(book, "spring-turn-on") }} {...(pageHrefs ? { pageHrefs } : {})} {...(closed ? { closed } : {})} />
        {children}
        <StickyBar company={{ phoneTel: company.phoneTel }} bookHref={bookLink(book)} {...(pageHrefs ? { pageHrefs } : {})} {...(closed ? { closed } : {})} />
        <Footer company={company} bookHref={bookLink(book)} />
        <Analytics />
        <ConversionTracking />
        <GoogleAnalytics />
      </body>
    </html>
  )
}
