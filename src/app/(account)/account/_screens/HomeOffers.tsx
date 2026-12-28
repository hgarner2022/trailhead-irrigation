import { Button } from "@/components/ui/button"
import { Grid, Stack } from "@/components/ui/grid"
import { OfferCard } from "@/components/blocks/OfferCard"
import { BOOK_LINKS_OFF, bookLink, offerLink, type BookLinks } from "@/lib/booking-links"
import { cn } from "@/lib/utils"
import type { HomeOffer } from "./home-offers-model"

// Home's offers when nothing is booked (docs/DESIGN.md, Patterns, "Home when nothing is booked"): the nav's word "Services" as the heading, up to three OfferCards (each whole card
// a link into the booking with that service already chosen: the customer is signed in, so the form asks only for a day and a time, Hannah, Dec 1 2026) and under them the screen's one filled button, Book a visit. One column on a phone and beside the pass card; two across when the list has the
// page's width. With an invoice to pay above them, Pay now is the one filled button and Book a visit an outline (`quiet`). Pure composition, server-safe.

export function HomeOffers({ offers, wide, quiet = false, book = BOOK_LINKS_OFF }: { offers: readonly HomeOffer[]; wide: boolean; quiet?: boolean; book?: BookLinks }) {
  return (
    <section aria-labelledby="home-offers-heading" data-slot="home-offers">
      <Stack gap="md">
        <h2 id="home-offers-heading" className="type-heading text-navy">
          Services
        </h2>
        <Grid as="ul" cols={{ md: wide && offers.length > 1 ? 2 : undefined, lg: wide && offers.length > 2 ? 3 : undefined }} gap="snug" align="stretch">
          {offers.map((o, i) => (
            <li key={o.key}>
              <OfferCard name={o.name} line={o.line} price={o.price} href={offerLink(book, o.key)} icon={o.icon} index={i} />
            </li>
          ))}
        </Grid>
        <div>
          <Button asChild variant={quiet ? "outline" : "default"}>
            <a href={bookLink(book)}>Book a visit</a>
          </Button>
        </div>
      </Stack>
    </section>
  )
}
