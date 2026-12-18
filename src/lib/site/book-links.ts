import "server-only"
import { bookingLinksEnabled } from "@/lib/flags"
import { readOptionalEnv } from "@/lib/env"
import { bookableOf, bookingCatalogue } from "@/lib/booking/services"
import { BOOK_LINKS_OFF, type BookLinks } from "@/lib/booking-links"
import type { ServiceDef } from "@/lib/services"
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

/** The switch on: the bookable entries of these service rows. Pure, for the tests. */
export function bookLinksOf(rows: readonly ServiceDef[], sellsPass: boolean): BookLinks {
  const bookable = bookableOf(bookingCatalogue(rows))
    .filter((e) => e.kind !== "pass" || sellsPass)
    .map((e) => e.key)
  return { on: true, bookable }
}
