import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { TAP_44 } from "@/components/sections/tap-target"
import Link from "next/link"
import { RidgeEdge } from "@/components/sections/RidgeEdge"
import { loadSiteFacts } from "@/lib/site/facts"
import { bookLink } from "@/lib/booking-links"
import { closedBlowout, loadBookLinks, pageBookLinks } from "@/lib/site/book-links"
import { NotBookingBlowouts } from "@/components/sections/NotBookingBlowouts"

// One primary action, one quiet secondary. The phone number is a text link
// rather than a second button so the block never reads as a choice. The
// brand line is the heading; the sentence under it stays short and plain.

// The phone and the address are the company's (Settings, Company settings), read when the page is built (`loadSiteFacts`).
// `page` is the page the strip closes, when that page's own button starts from one service (`PAGE_BOOK_ENTRIES`): Book Online then goes where that button goes, the form opened on that service.
export async function CTAStrip({ page }: { page?: string } = {}) {
  const { company } = await loadSiteFacts()
  // Book Online goes through the one booking helper (src/lib/booking-links.ts): /book while APP_BOOKING_LINKS is off.
  const book = await loadBookLinks()
  const href = (page && pageBookLinks(book)?.[page]) ?? bookLink(book)
  const closed = closedBlowout(book)
  const passHref = page && closed?.paths.includes(page) ? closed.passHref : undefined
  return (
    <>
      {/* The page ends at the Front Range skyline. The edge overlaps only
          the previous section's bottom padding, so it never covers copy. It is a sibling of the section, not its first
          child: inside, its negative margin would collapse through the
          section's top and the navy would paint over the ridge. */}
      <RidgeEdge to="navy" />
      <section className="bg-navy pt-14 md:pt-20 pb-16 md:pb-24" aria-labelledby="cta-heading">
        <div className="container-padding-x mx-auto max-w-7xl text-center">
          <div className="flex flex-col items-center gap-6">
            {/* Page-title size (same as PageBanner's h1), not bigger: Hannah picked this over the larger display size, Nov 5 2026. */}
            <h2 id="cta-heading" className="type-site-title text-white">
              Go find your trail.
            </h2>
            <p className="type-site-lead text-white/80 max-w-xl">
              Pick a time online and we&apos;ll take it from there. Repairs, turn-ons, blowouts and new systems, in Erie and across the Front Range.
            </p>
            <div className="flex flex-col items-center gap-4">
              {passHref ? (
                <NotBookingBlowouts passHref={passHref} className="text-white" />
              ) : (
                <Link href={href} className={buttonVariants({ size: "lg" })}>
                  Book Online
                </Link>
              )}
              <a
                href={company.phoneTel}
                className={cn(TAP_44, "type-site-small font-semibold text-white underline underline-offset-4 decoration-white/50 hover:decoration-white")}
              >
                or call {company.phoneDisplay}
              </a>
            </div>
            <p className="type-site-fine text-white/60">
              Licensed and insured &middot; {company.street}, {company.city}{`, ${company.state} `}{company.zip}
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
