import "server-only"
import { BOOK_LINKS_OFF, bookLink, type BookLinks } from "@/lib/booking-links"
import { bookLinksOf } from "@/lib/booking/bookable-links"
import { loadCatalogue } from "@/lib/catalogue/load"
import { readOptionalEnv } from "@/lib/env"
import { bookingLinksEnabled } from "@/lib/flags"
import type { ServiceDef } from "@/lib/services"

// The booking links of the app's own surfaces (the customer account, the emails), through the same switch and the same helper as the website
// (`bookLink`, src/lib/booking-links.ts). Read on every request and every send, so the switch applies to them at once.

/** What the account's booking links need: today's while the switch is off (nothing is read), else the services this organization books online. `rows` when the page has them already. */
export async function loadAccountBookLinks(organizationId: string, rows?: readonly ServiceDef[] | null): Promise<BookLinks> {
  if (!bookingLinksEnabled()) return BOOK_LINKS_OFF
  return bookLinksOf(rows ?? (await loadCatalogue(organizationId)), Boolean(readOptionalEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY")))
}

/** The path of an email's Book Online, read when it is rendered to send. A plain Book Online names no service, so no catalogue is read. */
export const emailBookPath = (): string => bookLink(bookingLinksEnabled() ? { on: true, bookable: [] } : BOOK_LINKS_OFF)
