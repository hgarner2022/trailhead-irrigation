import type { BookLinks } from "@/lib/booking-links"
import { bookableOf, bookingCatalogue, quotableOf } from "@/lib/booking/services"
import type { ServiceDef } from "@/lib/services"

/** The switch on: the bookable entries of these service rows. Pure, and apart from the website's cached reads so the account and the message senders never load those. */
export function bookLinksOf(rows: readonly ServiceDef[], sellsPass: boolean): BookLinks {
  const catalogue = bookingCatalogue(rows)
  const bookable = bookableOf(catalogue)
    .filter((e) => e.kind !== "pass" || sellsPass)
    .map((e) => e.key)
  return { on: true, bookable, quotable: quotableOf(catalogue).map((e) => e.key) }
}
