import "server-only"
import { bookingLinksEnabled, checkoutEnabled } from "@/lib/flags"
import { readOptionalEnv } from "@/lib/env"
import { bookLinksOf } from "@/lib/booking/bookable-links"
import { BOOK_LINKS_OFF, blowoutClosed, bookLink, quoteLink, withZones, type BookEntry, type BookLinks } from "@/lib/booking-links"
import type { BookingKey } from "@/lib/nav"
import { CITY_RACHIO } from "@/lib/rachio-data"
import { MIN_ZONES } from "@/lib/season-pass"
import { loadSiteFacts } from "./facts"

/**
 * What the booking buttons need, read when a marketing page is built or revalidated (static, like every `loadSiteFacts` read). Off
 * (APP_BOOKING_LINKS, src/lib/flags.ts) it reads nothing and every button keeps today's link. On, the entries a customer can book online are
 * the catalogue's "Book a day" services (Settings > Services, the same reading the form makes), and the Season Pass only while the form can sell
 * it: the form offers the pass only with Stripe's publishable key (`sellsPass` in src/app/(booking)/booking/BookingClient.tsx).
 */
export async function loadBookLinks(): Promise<BookLinks> {
  if (!bookingLinksEnabled()) return BOOK_LINKS_OFF
  const { catalogue } = await loadSiteFacts()
  return bookLinksOf(catalogue, Boolean(readOptionalEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY")))
}

/**
 * The pages whose own button starts from one service, each with that button's entry (book-links.test.ts holds every page's source to it). A page
 * that is not here has a plain Book Online, several services (/pricing) or a quote button. On a page that is here, every Book Online goes to its service: the page's own
 * button, the header's and the phone bar's (the layout hands both `pageBookLinks`) and the closing strip's (`<CTAStrip page="/spring-turn-on" />`).
 */
export const PAGE_BOOK_ENTRIES: Readonly<Record<string, BookEntry>> = {
  "/spring-turn-on": "spring-turn-on",
  "/sprinkler-tune-up": "inspection",
  "/sprinkler-repair": "repair",
  "/sprinkler-blowout": "winterization",
  "/first-freeze-dates": "winterization",
  "/smart-controllers": "rachio-install",
  "/smart-controllers/water-savings-calculator": "rachio-install",
  ...Object.fromEntries(CITY_RACHIO.map((c) => [`/smart-controllers/${c.slug}`, "rachio-install" as const])),
  "/season-pass": "season-pass",
}

/**
 * The pages whose own button asks for a quote on one service (`quoteLink`): while the form takes that request, every Book Online on the page (header, phone bar, closing strip)
 * opens the form on that service too. While it does not (the switch off, or the service turned Off in Settings) those keep the plain Book Online and the page's button is /contact.
 */
export const PAGE_QUOTE_ENTRIES: Readonly<Record<string, BookingKey>> = {
  "/sprinkler-installation": "install",
  "/water-efficiency": "water-efficiency",
}

/** The Season Pass card's link before its zones: today the checkout (SEASON_PASS_CHECKOUT) or /contact, the form's Season Pass with the switch on. */
export const seasonPassLink = (links: BookLinks): string => bookLink(links, "season-pass", { today: checkoutEnabled() ? "/season-pass/checkout" : "/contact" })
/** The checkout and the booking form open on the zones chosen; /contact does not take them. */
export const carriesZones = (href: string): boolean => href !== "/contact"

/**
 * Path to link for the phone bar (`StickyBar`), so below `lg`, where a page's own button is hidden, the bar goes where that button does (the Season
 * Pass with the card's default zones). Undefined while the switch is off: the bar's link, and the page's HTML, are then exactly today's.
 */
export function pageBookLinks(links: BookLinks): Record<string, string> | undefined {
  if (!links.on) return undefined
  const quotes = Object.entries(PAGE_QUOTE_ENTRIES).flatMap(([path, key]) => ((href) => (href !== quoteLink(BOOK_LINKS_OFF, key) ? [[path, href] as const] : []))(quoteLink(links, key)))
  return Object.fromEntries([
    ...Object.entries(PAGE_BOOK_ENTRIES).map(([path, entry]) => {
      if (entry !== "season-pass") return [path, bookLink(links, entry)] as const
      const href = seasonPassLink(links)
      return [path, carriesZones(href) ? withZones(href, MIN_ZONES) : href] as const
    }),
    ...quotes,
  ])
}

/** The Season Pass button's link while the blowout is not bookable online; undefined while it is, and while the switch is off. */
export const closedPassHref = (links: BookLinks): string | undefined => (blowoutClosed(links) ? seasonPassLink(links) : undefined)

/** For the header and the phone bar: the pages whose Book Online is the blowout's, and the Season Pass link that takes its place. Undefined while bookable. */
export function closedBlowout(links: BookLinks): { paths: string[]; passHref: string } | undefined {
  const passHref = closedPassHref(links)
  if (!passHref) return undefined
  return { paths: Object.entries(PAGE_BOOK_ENTRIES).flatMap(([path, entry]) => (entry === "winterization" ? [path] : [])), passHref }
}
