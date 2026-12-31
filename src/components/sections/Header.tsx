"use client"

import { Grid } from "@/components/ui/grid"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useId, useRef, useState } from "react"
import { Menu, X, ChevronDown } from "lucide-react"
import { SeasonalPill } from "@/components/sections/SeasonalPill"
import { NotBookingBlowouts } from "@/components/sections/NotBookingBlowouts"
import type { Company } from "@/lib/settings/company"
import { BOOK_LINKS_OFF, bookLink } from "@/lib/booking-links"
import {
  CITY_LINKS,
  PRIMARY_LINKS,
  SERVICES,
} from "@/lib/nav"

// Header: logo · Services ▾ · Service Areas ▾ · Pricing · About ·
// Blog · phone (plain text) · [Book Online]. One button, nothing else boxed.
//
// Dropdowns are hand-rolled rather than a Radix NavigationMenu so the panel
// markup (and its links) is always in the server HTML; Radix unmounts closed
// panels. Hover and click open, Escape / focus-out / mouse-leave close.

const HEADER_BOOK_OFF = { online: bookLink(BOOK_LINKS_OFF), turnOn: bookLink(BOOK_LINKS_OFF, "spring-turn-on") }

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/" && pathname.startsWith(href))
}

function Dropdown({
  label,
  active,
  children,
  width,
}: {
  label: string
  active: boolean
  children: React.ReactNode
  width: string
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const ref = useRef<HTMLLIElement>(null)

  return (
    <li
      ref={ref}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onBlur={(e) => {
        if (!ref.current?.contains(e.relatedTarget as Node)) setOpen(false)
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false)
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex items-center gap-1 px-3 py-2 type-site-small font-semibold text-foreground hover:text-primary transition-colors border-b-2 border-transparent",
          active && "border-primary text-primary-dark"
        )}
      >
        {label}
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      <div id={id} className={cn("absolute left-0 top-full pt-2 z-50", open ? "block" : "hidden")}>
        <div className={cn("rounded-lg border border-border bg-background p-4 shadow-lg", width)}>{children}</div>
      </div>
    </li>
  )
}

function DropdownLink({ link }: { link: { label: string; href: string } }) {
  return (
    <Link
      href={link.href}
      className="block rounded-lg px-2 py-1.5 type-site-small font-semibold text-navy hover:bg-stone hover:text-primary transition-colors"
    >
      {link.label}
    </Link>
  )
}

/**
 * The phone comes from the company's details (Settings), read by the (site) layout through `loadSiteFacts` and handed in. So do the booking links
 * (`bookLink`, src/lib/booking-links.ts): Book Online and the spring chip's turn-on, /book while APP_BOOKING_LINKS is off.
 * `pageHrefs` (only with the switch on) is the link of each page whose own button starts from one service: on that page Book Online opens the form on that service, as the phone bar does.
 * `closed` (`closedBlowout`): while the blowout is not bookable, the pages whose Book Online is the blowout's show the line and the Season Pass button.
 */
export function Header({ company, book = HEADER_BOOK_OFF, pageHrefs, closed }: { company: Pick<Company, "phoneDisplay" | "phoneTel">; book?: { online: string; turnOn: string }; pageHrefs?: Readonly<Record<string, string>>; closed?: { paths: readonly string[]; passHref: string } }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname()

  // Keep the page from scrolling under the open sheet. The sheet closes
  // itself when any link inside it is tapped (see the nav's onClick).
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [mobileOpen])

  const servicesActive =
    pathname === "/services" ||
    SERVICES.some((l) => l.href !== "/pricing" && isActive(pathname, l.href))
  const areasActive = CITY_LINKS.some((l) => isActive(pathname, l.href))

  return (
    <>
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-border">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="flex items-center justify-between gap-4 h-16 md:h-20">
            <Link href="/" className="inline-flex min-h-(--control-touch) shrink-0 items-center" aria-label="Trailhead Lawn & Irrigation, home">
              <Image
                src="/images/logo-horizontal-trim.png"
                alt="Trailhead Lawn & Irrigation"
                width={360}
                height={90}
                className="h-10 md:h-12 w-auto"
                priority
              />
            </Link>

            {/* Desktop */}
            <nav className="hidden lg:flex items-center" aria-label="Main navigation">
              <ul className="flex items-center gap-1">
                <Dropdown label="Services" active={servicesActive} width="w-[480px]">
                  <Grid as="ul" cols={{ base: 2 }} gapX="md" gapY="xs" align="stretch">
                    {SERVICES.map((link) => (
                      <li key={link.label}>
                        <DropdownLink link={link} />
                      </li>
                    ))}
                  </Grid>
                </Dropdown>

                <Dropdown label="Service Areas" active={areasActive} width="w-[320px]">
                  <Grid as="ul" cols={{ base: 2 }} gapX="md" gapY="xs" align="stretch">
                    {CITY_LINKS.map((link) => (
                      <li key={link.href}>
                        <DropdownLink link={link} />
                      </li>
                    ))}
                  </Grid>
                </Dropdown>

                {PRIMARY_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={isActive(pathname, link.href) ? "page" : undefined}
                      className={cn(
                        "inline-block px-3 py-2 type-site-small font-semibold text-foreground hover:text-primary transition-colors border-b-2 border-transparent",
                        isActive(pathname, link.href) && "border-primary text-primary-dark"
                      )}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="ml-6 flex items-center gap-5">
                <a href={company.phoneTel} className="type-site-small font-semibold text-navy hover:text-primary transition-colors whitespace-nowrap">
                  {company.phoneDisplay}
                </a>
                {closed?.paths.includes(pathname) ? (
                  <NotBookingBlowouts passHref={closed.passHref} size="sm" className="gap-1 text-navy" lineClassName="hidden xl:block" />
                ) : (
                  <Link href={pageHrefs?.[pathname] ?? book.online} className={cn(buttonVariants({ size: "sm" }), "h-9 px-4 type-site-small")}>
                    Book Online
                  </Link>
                )}
              </div>
            </nav>

            {/* Mobile: logo and the hamburger; the sticky bottom bar carries Call + Book. */}
            <div className="ml-auto flex items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="-mr-0.5 inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-stone"
                aria-label="Open menu"
                aria-expanded={mobileOpen}
                aria-controls="mobile-menu"
              >
                <Menu className="h-6 w-6" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile sheet. A sibling of <header>, not a child: the header's
          backdrop-blur would trap a fixed-position child inside the bar. */}
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        className={cn("lg:hidden fixed inset-0 z-[60] bg-background overflow-y-auto", mobileOpen ? "block" : "hidden")}
      >
        <div className="container-padding-x flex items-center justify-between h-16 border-b border-border">
          <Image src="/images/logo-horizontal-trim.png" alt="Trailhead Lawn & Irrigation" width={360} height={90} className="h-10 w-auto" />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="-mr-0.5 inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-stone"
            aria-label="Close menu"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        <nav
          className="container-padding-x py-6 flex flex-col gap-8 pb-24"
          aria-label="Mobile navigation"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) setMobileOpen(false)
          }}
        >
          <SeasonalPill className="w-fit" turnOnHref={book.turnOn} passHref={closed?.passHref} />
          <div>
            <h3 className="type-site-fine font-semibold uppercase tracking-wider text-muted-foreground mb-2">Services</h3>
            <ul className="flex flex-col">
              {SERVICES.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="block py-2.5 type-site-body font-semibold text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="type-site-fine font-semibold uppercase tracking-wider text-muted-foreground mb-2">Service areas</h3>
            <Grid as="ul" cols={{ base: 2 }} gapX="md" align="stretch">
              {CITY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="block py-2.5 type-site-body font-semibold text-foreground">
                    {link.label}
                  </Link>
                </li>
              ))}
            </Grid>
          </div>
          <ul className="flex flex-col border-t border-border pt-4">
            {[...PRIMARY_LINKS, { label: "Contact", href: "/contact" }].map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="block py-2.5 type-site-body font-semibold text-foreground">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  )
}
