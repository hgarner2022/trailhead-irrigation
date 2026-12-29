import { Grid } from "@/components/ui/grid"
import { Separator } from "@/components/ui/separator"
import Image from "next/image"
import Link from "next/link"
import { Phone, Mail, MapPin } from "lucide-react"
import { AccountLink } from "@/components/sections/AccountLink"
import type { Company } from "@/lib/settings/company"
import { CITY_LINKS, PRIMARY_LINKS, RESOURCE_LINKS, SERVICES } from "@/lib/nav"
import { BOOK_LINKS_OFF, bookLink } from "@/lib/booking-links"

// Every link the header keeps inside a dropdown is rendered here as plain
// HTML. This is the crawlable copy of the navigation; see src/lib/nav.ts.

/** Book Online is the one booking helper's plain link (src/lib/booking-links.ts), handed in by the layout; /book while APP_BOOKING_LINKS is off. */
const companyLinks = (bookHref: string) => [
  ...PRIMARY_LINKS,
  { label: "All Services", href: "/services" },
  ...RESOURCE_LINKS,
  { label: "Book Online", href: bookHref },
  { label: "Contact", href: "/contact" },
]

function FooterLinks({ heading, links, account }: { heading: string; links: { label: string; href: string }[]; account?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-semibold type-site-small uppercase tracking-wider text-white/50">{heading}</h3>
      <nav className="flex flex-col gap-0 md:gap-2" aria-label={heading}>
        {links.map((link) => (
          <Link
            key={`${heading}-${link.label}`}
            href={link.href}
            className="flex min-h-(--control-touch) w-fit items-center type-site-small text-white/70 hover:text-primary-light transition-colors md:min-h-0"
          >
            {link.label}
          </Link>
        ))}
        {account && <AccountLink className="flex min-h-(--control-touch) w-fit items-center type-site-small text-white/70 hover:text-primary-light transition-colors md:min-h-0" />}
      </nav>
    </div>
  )
}

/** The phone, email and address are the company's (Settings, Company settings), read by the layout through `loadSiteFacts` and handed in. */
export function Footer({ company, bookHref = bookLink(BOOK_LINKS_OFF) }: { company: Company; bookHref?: string }) {
  return (
    <footer className="bg-charcoal text-white" role="contentinfo" aria-label="Site footer">
      <div className="container-padding-x mx-auto max-w-7xl section-padding-y">
        <div className="flex flex-col gap-12">
          <Grid cols={{ base: 2, md: 3, lg: 5 }} gap="2xl" align="stretch">
            {/* Brand. `data-nosnippet`: Google was showing this sentence, the phone and the address as the description of other pages' listings. */}
            <div data-nosnippet className="col-span-2 md:col-span-3 lg:col-span-2 flex flex-col gap-4">
              <Link href="/" aria-label="Trailhead Lawn & Irrigation, home">
                <Image src="/images/logo-badge.png" alt="Trailhead Lawn & Irrigation" width={200} height={150} className="h-24 w-auto" />
              </Link>
              <p className="type-site-sub text-white">Go find your trail.</p>
              <p className="type-site-small text-white/70 max-w-xs">
                Sprinkler turn-ons, repairs, blowouts and new systems across Northern Colorado. Locally owned and owner-operated.
              </p>
              <div className="flex flex-col gap-0 md:gap-2.5 mt-2">
                <a href={company.phoneTel} className="flex min-h-(--control-touch) items-center gap-2 md:min-h-0 type-site-small text-white/70 hover:text-primary-light transition-colors">
                  <Phone className="h-4 w-4 shrink-0" />
                  {company.phoneDisplay}
                </a>
                <a href={`mailto:${company.email}`} className="flex min-h-(--control-touch) items-center gap-2 md:min-h-0 type-site-small text-white/70 hover:text-primary-light transition-colors">
                  <Mail className="h-4 w-4 shrink-0" />
                  {company.email}
                </a>
                <div className="flex items-start gap-2 type-site-small text-white/70">
                  <MapPin className="h-4 w-4 shrink-0 mt-0.5" />
                  {company.addressLine}
                </div>
              </div>
            </div>

            <FooterLinks heading="Services" links={SERVICES} />
            <FooterLinks heading="Service areas" links={CITY_LINKS} />
            <FooterLinks heading="Company" links={companyLinks(bookHref)} account />
          </Grid>

          <Separator className="bg-white/10" />

          <div data-nosnippet className="flex flex-col sm:flex-row items-center justify-between gap-3 type-site-small text-white/50">
            <p>
              &copy; {new Date().getFullYear()} Trailhead Lawn & Irrigation LLC. All rights reserved.
            </p>
            <nav aria-label="Legal" className="flex items-center gap-4">
              <Link href="/privacy" className="inline-flex min-h-(--control-touch) items-center hover:text-primary-light transition-colors md:min-h-0">
                Privacy Policy
              </Link>
              <span aria-hidden="true">&middot;</span>
              <Link href="/terms" className="inline-flex min-h-(--control-touch) items-center hover:text-primary-light transition-colors md:min-h-0">
                Terms & Conditions
              </Link>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  )
}
