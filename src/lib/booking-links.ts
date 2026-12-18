import { BOOKING_KEYS, BOOKING_PATH, JOBBER_BOOK_PATH, bookHref, type BookingKey } from "@/lib/nav"

// THE one helper behind every booking button on the marketing site (sweep: booking-links.test.ts). Pure, so a client component may import it;
// the switch and the catalogue are read on the server by `loadBookLinks` (src/lib/site/book-links.ts) and handed down as `BookLinks`.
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
}

/** The switch off: every link is today's. */
export const BOOK_LINKS_OFF: BookLinks = { on: false, bookable: [] }

/** Where a button starts: a booking form entry, or "winterization", the blowout links' own key of today (`/book?service=winterization`). */
export type BookEntry = BookingKey | "winterization"

/** Where a button goes today when it is not the Jobber page. */
export type BookToday = "/contact" | "/season-pass/checkout"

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

/** A link with the zone count a calculator holds (`?zones=8`, or `&zones=8` after a service). */
export function withZones(href: string, zones: number): string {
  return `${href}${href.includes("?") ? "&" : "?"}zones=${zones}`
}

/** A link written inside a blog post's words: today's two booking paths become `bookLink`'s; any other link is returned as written. */
export function bookLinkForPath(links: BookLinks, href: string): string {
  if (href === JOBBER_BOOK_PATH) return bookLink(links)
  if (href === `${JOBBER_BOOK_PATH}?service=winterization`) return bookLink(links, "winterization")
  return href
}

/** Every key `bookLink` takes, for the tests. */
export const BOOK_ENTRIES: readonly BookEntry[] = [...BOOKING_KEYS, "winterization"]
