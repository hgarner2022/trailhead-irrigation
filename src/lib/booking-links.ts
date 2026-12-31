import { BOOKING_KEYS, BOOKING_PATH, JOBBER_BOOK_PATH, bookHref, type BookingKey } from "@/lib/nav"

// THE one helper behind every booking button on the marketing site, in the customer account and in the emails (sweep: booking-links.test.ts). Pure, so a client component may import it;
// the switch and the catalogue are read on the server by `loadBookLinks` (src/lib/site/book-links.ts) and handed down as `BookLinks`; the account and
// the emails read them per request and per send (`src/lib/booking/server/book-links.ts`).
//
// Off (APP_BOOKING_LINKS unset, production today): every button goes exactly where it always has, the Jobber page `/book` (the blowout links
// `/book?service=winterization`), or the `today` a call names (the Season Pass card's `/contact` or checkout).
// On: a button opens the new form by where the customer started. With no entry it is the form's list (`/booking`); with a service it is that
// service (`/booking?service=fall-blowout`), the Season Pass with its zones; a service the form does not book online (Settings > Services,
// Online "We quote" or "Off") keeps its button's destination of today.

/** What the server read: the switch, and the booking form's entries a customer can book online. */
export interface BookLinks {
  readonly on: boolean
  /** booking keys whose Online value is "Book a day" (the Season Pass only while the form can sell it); empty while off */
  readonly bookable: readonly string[]
  /** booking keys whose Online value is "We quote": the form takes a request for them ("Send to Ryan"); read only by `quoteLink` */
  readonly quotable?: readonly string[]
}

/** The switch off: every link is today's. */
export const BOOK_LINKS_OFF: BookLinks = { on: false, bookable: [] }

/** Where a button starts: a booking form entry, or "winterization", the blowout links' own key of today (`/book?service=winterization`). */
export type BookEntry = BookingKey | "winterization"

/** Where a button goes today when it is not the plain Jobber page. */
export type BookToday = "/contact" | "/season-pass/checkout" | `${typeof JOBBER_BOOK_PATH}?service=${BookingKey}`

const keyOf = (entry: BookEntry): BookingKey => (entry === "winterization" ? "fall-blowout" : entry)

/** Today's destination: the `today` given, else the Jobber page (the blowout's `?service=winterization` kept as it is written now). */
function todayOf(entry: BookEntry | undefined, today: BookToday | undefined): string {
  if (today) return today
  return entry === "winterization" ? `${JOBBER_BOOK_PATH}?service=winterization` : JOBBER_BOOK_PATH
}

/** The link of one booking button. `entry` is where it starts (none for a plain Book Online), `zones` a zone count already known. */
export function bookLink(links: BookLinks, entry?: BookEntry, options: { zones?: number; today?: BookToday } = {}): string {
  const today = todayOf(entry, options.today)
  if (!links.on) return today
  if (!entry) return BOOKING_PATH
  const key = keyOf(entry)
  return links.bookable.includes(key) ? bookHref(key, options.zones) : today
}

/**
 * The link of a quote button on a service's own page ("Get an installation quote", "Request a quote"; Hannah, Dec 26 2026: it "should go to a request"). On, and while Settings >
 * Services holds that service as We quote (or Book a day), it opens the booking form on that service: a request that ends "Send to Ryan" and lands in Requests, or the booking.
 * Off, or for a service Settings has turned Off, it is today's /contact.
 */
export function quoteLink(links: BookLinks, key: BookingKey, today: BookToday = "/contact"): string {
  return links.on && (links.bookable.includes(key) || Boolean(links.quotable?.includes(key))) ? bookHref(key) : today
}

/** The account's offer cards name their service on today's link too (`/book?service=repair`); with the switch on they are `bookLink`'s, with the yard's zone count when the card priced it (the Season Pass). */
export function offerLink(links: BookLinks, key: BookingKey, zones?: number): string {
  return bookLink(links, key, { zones, today: `${JOBBER_BOOK_PATH}?service=${key}` })
}

/** The booking entry a visit's kind books again; a kind the form has no single entry for has none, and its link is the plain one. */
const ENTRY_OF_KIND: Readonly<Record<string, BookingKey>> = { "turn-on": "spring-turn-on", inspection: "inspection", blowout: "fall-blowout", repair: "repair" }

/** Book a visit on one visit's page: that visit's own service, today's plain link while the switch is off. */
export const visitBookLink = (links: BookLinks, kind: string): string => bookLink(links, ENTRY_OF_KIND[kind])

/** A link with the zone count a calculator holds (`?zones=8`, or `&zones=8` after a service). */
export function withZones(href: string, zones: number): string {
  return `${href}${href.includes("?") ? "&" : "?"}zones=${zones}`
}

/**
 * The fall blowout is not bookable online (Settings > Services: Office only, We quote or off), so its booking buttons say so and offer the
 * Season Pass instead. Only with the switch on: off, every link is today's. It comes back by itself when the service is bookable again.
 */
export const blowoutClosed = (links: BookLinks): boolean => links.on && !links.bookable.includes("fall-blowout")

/** A link written inside a blog post's words: today's two booking paths become `bookLink`'s; any other link is returned as written. */
export function bookLinkForPath(links: BookLinks, href: string): string {
  if (href === JOBBER_BOOK_PATH) return bookLink(links)
  if (href === `${JOBBER_BOOK_PATH}?service=winterization`) return bookLink(links, "winterization")
  return href
}

/** Every key `bookLink` takes, for the tests. */
export const BOOK_ENTRIES: readonly BookEntry[] = [...BOOKING_KEYS, "winterization"]
