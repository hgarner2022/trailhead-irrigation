import type { Metadata } from "next"
import "../app.css"
import { GoogleAnalytics } from "@/components/GoogleAnalytics"
import { CompanyProvider } from "@/components/blocks/company-context"
import { loadCompany } from "@/lib/settings/server/company"
import { ServiceAreaProvider } from "@/components/blocks/service-area-context"
import { loadServiceArea } from "@/lib/settings/server/service-area"
import { fontClassName } from "@/lib/fonts"

// The booking group is empty until the app form replaces the Jobber iframe at
// /book. Its layout exists now so the manifest and the gate already know it.
export const metadata: Metadata = {
  title: { default: "Book Online", template: "%s | Trailhead Lawn & Irrigation" },
  robots: { index: false, follow: false },
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fontClassName}>
      <body className="font-sans antialiased bg-cream text-foreground">
        <CompanyProvider company={await loadCompany()}>
          <ServiceAreaProvider area={await loadServiceArea()}>{children}</ServiceAreaProvider>
        </CompanyProvider>
        <GoogleAnalytics />
      </body>
    </html>
  )
}
