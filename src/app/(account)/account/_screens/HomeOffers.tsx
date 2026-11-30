import { Button } from "@/components/ui/button"
import { Stack } from "@/components/ui/grid"
import { OfferCard } from "@/components/blocks/OfferCard"
import { cn } from "@/lib/utils"
import type { HomeOffer } from "./home-offers-model"

// Home's offers when nothing is booked (docs/DESIGN.md, Patterns, "Home when nothing is booked"): the nav's word "Services" as the heading, up to three OfferCards (each whole card
// a link to the service's page) and under them the screen's one filled button, Book Online. One column on a phone and beside the pass card; two across when the list has the
// page's width. With an invoice to pay above them, Pay now is the one filled button and Book Online an outline (`quiet`). Pure composition, server-safe.

export function HomeOffers({ offers, wide, quiet = false }: { offers: readonly HomeOffer[]; wide: boolean; quiet?: boolean }) {
  return (
    <section aria-labelledby="home-offers-heading" data-slot="home-offers">
      <Stack gap="md">
        <h2 id="home-offers-heading" className="type-heading text-navy">
          Services
        </h2>
        <ul className={cn("grid gap-3", wide && offers.length > 1 && "md:grid-cols-2", wide && offers.length > 2 && "lg:grid-cols-3")}>
          {offers.map((o, i) => (
            <li key={o.key}>
              <OfferCard name={o.name} line={o.line} price={o.price} href={o.href} icon={o.icon} index={i} />
            </li>
          ))}
        </ul>
        <div>
          <Button asChild size="touch" variant={quiet ? "outline" : "default"}>
            <a href="/book">Book Online</a>
          </Button>
        </div>
      </Stack>
    </section>
  )
}
