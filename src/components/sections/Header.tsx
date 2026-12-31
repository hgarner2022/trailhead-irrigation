"use client"

import { Grid } from "@/components/ui/grid"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useId, useRef, useState, type CSSProperties } from "react"
import { Menu, X, ChevronDown } from "lucide-react"
import { SeasonalPill } from "@/components/sections/SeasonalPill"
import type { Company } from "@/lib/settings/company"
import { BOOK_LINKS_OFF, bookLink } from "@/lib/booking-links"
import {
  CITY_LINKS,
  GET_SEASON_PASS,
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

type Menu = "services" | "areas"

function Dropdown({
  label,
  active,
  links,
  width,
  open,
  instant,
  onOpen,
  onClose,
}: {
  label: string
  active: boolean
  links: readonly { label: string; href: string }[]
  width: string
  open: boolean
  instant: boolean
  onOpen: () => void
  onClose: () => void
}) {
  const id = useId()
  const ref = useRef<HTMLLIElement>(null)
  const [left, setLeft] = useState(0)

  // The panel hangs from the bar, its links lined up under their own button (6 = the shadow's room plus the panel's own padding).
  const show = () => {
    setLeft(ref.current?.getBoundingClientRect().left ?? 0)
    onOpen()
  }

  return (
    <li
      ref={ref}
      className="flex items-center self-stretch"
      onMouseEnter={show}
      onMouseLeave={onClose}
      onBlur={(e) => {
        if (!ref.current?.contains(e.relatedTarget as Node)) onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose()
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={show}
        className={cn(
          "inline-flex items-center gap-1 px-3 py-2 type-site-small font-semibold text-foreground hover:text-primary transition-colors border-b-2 border-transparent",
          active && "border-primary text-primary-dark"
        )}
      >
        {label}
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      <div
        id={id}
        data-open={open || undefined}
        data-instant={instant || undefined}
        className={cn("menu-surface absolute top-full max-w-full", width)}
        style={{ left: `min(${left}px - var(--spacing) * 6, 100% - var(--menu-width))` }}
      >
        <div>
          {/* The padding is room for the shadow inside the clipped edge; the panel itself has no top edge, so it reads as part of the bar. */}
          <div className="px-4 pb-4">
            <div className="rounded-b-lg border-x border-b border-border bg-background p-2 shadow-lg">
              <Grid as="ul" cols={{ base: 2 }} gapX="md" gapY="xs" align="stretch" className="menu-links">
                {links.map((link, i) => (
                  <li key={link.label} style={{ "--i": i } as CSSProperties}>
                    <DropdownLink link={link} />
                  </li>
                ))}
              </Grid>
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}

function DropdownLink({ link }: { link: { label: string; href: string } }) {
  return (
    <Link
      href={link.href}
      className="flex min-h-(--control-touch) items-center rounded-lg px-3 type-site-small font-semibold text-navy hover:text-primary"
    >
      {link.label}
    </Link>
  )
}

/**
 * The phone comes from the company's details (Settings), read by the (site) layout through `loadSiteFacts` and handed in. So do the booking links
 * (`bookLink`, src/lib/booking-links.ts): Book Online and the spring chip's turn-on, /book while APP_BOOKING_LINKS is off.
 * `pageHrefs` (only with the switch on) is the link of each page whose own button starts from one service: on that page Book Online opens the form on that service, as the phone bar does.
 * `closed` (`closedBlowout`): while the blowout is not bookable, the pages whose Book Online is the blowout's show the Season Pass button in its place (no line in the top bar: the owner, Dec 31 2026).
 */
export function Header({ company, book = HEADER_BOOK_OFF, pageHrefs, closed }: { company: Pick<Company, "phoneDisplay" | "phoneTel">; book?: { online: string; turnOn: string }; pageHrefs?: Readonly<Record<string, string>>; closed?: { paths: readonly string[]; passHref: string } }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname()
  // One menu open at a time. Going straight from one to the other swaps without replaying the growth.
  const [menu, setMenu] = useState<{ open: Menu | null; instant: boolean }>({ open: null, instant: false })
  const openMenu = (name: Menu) => setMenu((m) => (m.open === name ? m : { open: name, instant: m.open !== null }))
  const closeMenu = (name: Menu) => setMenu((m) => (m.open === name ? { open: null, instant: false } : m))
  const menuProps = (name: Menu) => ({
    open: menu.open === name,
    instant: menu.instant,
    onOpen: () => openMenu(name),
    onClose: () => closeMenu(name),
  })

  // Keep the page from scrolling under the open sheet. The sheet closes
  // itself when any link inside it is tapped (see the nav's onClick).
  // The phone menu is a dialog: it takes the focus, keeps it, closes on Escape and hands it back to the button that opened it.
  const sheetRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sheet = sheetRef.current
    if (!mobileOpen || !sheet) return
    const opener = document.activeElement as HTMLElement | null
    const stops = () => [...sheet.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")]
    stops()[0]?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setMobileOpen(false)
      if (e.key !== "Tab") return
      const all = stops()
      const [from, to] = e.shiftKey ? [all[0], all.at(-1)] : [all.at(-1), all[0]]
      if (document.activeElement === from || !sheet.contains(document.activeElement)) {
        e.preventDefault()
        to?.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      if (sheet.contains(document.activeElement) || document.activeElement === document.body) opener?.focus()
    }
  }, [mobileOpen])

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
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-border has-[button[aria-expanded=true]]:bg-background">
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
            <nav className="hidden lg:flex items-center self-stretch" aria-label="Main navigation">
              <ul className="flex items-center self-stretch gap-1">
                <Dropdown label="Services" active={servicesActive} links={SERVICES} width="w-[600px] [--menu-width:600px]" {...menuProps("services")} />
                <Dropdown label="Service Areas" active={areasActive} links={CITY_LINKS} width="w-[320px] [--menu-width:320px]" {...menuProps("areas")} />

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
                <Link href={(closed?.paths.includes(pathname) ? closed.passHref : pageHrefs?.[pathname]) ?? book.online} className={cn(buttonVariants({ size: "sm" }), "h-9 px-4 type-site-small")}>
                  {closed?.paths.includes(pathname) ? GET_SEASON_PASS : "Book Online"}
                </Link>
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
        ref={sheetRef}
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
