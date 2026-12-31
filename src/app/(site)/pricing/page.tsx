import { Grid } from "@/components/ui/grid"
import type { Metadata } from "next"
import { PageBanner } from "@/components/sections/PageBanner"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { ServicePriceCard } from "@/components/sections/ServicePriceCard"
import { FaqList } from "@/components/sections/FaqList"
import { CheckList } from "@/components/sections/CheckList"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { Sun, Search, Snowflake } from "lucide-react"
import { faqJsonLd, reviewsJsonLd, breadcrumbJsonLd, siteConfig, withShare } from "@/lib/seo"
import { dollars, type Prices } from "@/lib/catalogue/prices"
import { loadSiteFacts } from "@/lib/site/facts"
import { Testimonials } from "@/components/sections/Testimonials"
import { pickReviews } from "@/lib/reviews"
import { bookLink } from "@/lib/booking-links"
import { closedPassHref, loadBookLinks } from "@/lib/site/book-links"
import { NotBookingBlowouts } from "@/components/sections/NotBookingBlowouts"

// The description states the three prices people look up, read from the service rows Settings edits. The installation range is kept out of it (and out of
// Google's snippet, see `data-nosnippet` below): under a link that says only "Pricing" it read as the price of everything (Hannah, Dec 28 2026).
export async function generateMetadata(): Promise<Metadata> {
  const p = (await loadSiteFacts()).prices
  return withShare({
    title: "Sprinkler Pricing in Erie, CO",
    description: `Spring turn-on ${dollars(p.turnOn.price)} up to ${p.turnOn.includedZones} zones. Fall blowout ${dollars(p.blowout.price)} up to ${p.blowout.includedZones} zones. Sprinkler repair ${dollars(p.repair.hourly)} an hour, plus parts. Book online.`,
    alternates: { canonical: `${siteConfig.url}/pricing` },
  })
}

// Every price on the page is read from the service rows Settings edits (`loadSiteFacts`); revalidated daily.
export const revalidate = 86400

const pricingFaqs = (p: Prices) => [
  {
    question: "How much does a spring sprinkler turn-on cost?",
    answer:
      `Spring turn-on and system check is ${dollars(p.turnOn.price)} for up to ${p.turnOn.includedZones} zones, plus ${dollars(p.turnOn.extraZonePrice)} per additional zone. This includes turn-on, full system check, adjustments, leak check, controller programming, and a water efficiency check.`,
  },
  {
    question: "How much does sprinkler winterization cost in Northern Colorado?",
    answer:
      `Winterization (sprinkler blowout) costs ${dollars(p.blowout.price)} for up to ${p.blowout.includedZones} zones, plus ${dollars(p.blowout.extraZonePrice)} for each additional zone. We recommend scheduling between late September and October, before the first hard freeze.`,
    relatedLink: {
      href: "/blog/when-to-winterize-sprinklers-colorado",
      label: "Read the full winterization timing guide",
    },
  },
  {
    question: "How do I get a repair quote?",
    answer:
      `Book a repair visit. Sprinkler repair is ${dollars(p.repair.hourly)} an hour, plus parts. We come out, diagnose the problem and take care of small fixes where we can. If there's more going on, we walk you through what we found before we start.`,
  },
  {
    question: "Do you install new irrigation systems?",
    answer:
      "Yes. Most installs run $3,000 to $6,000. We walk the yard, then give you a layout and a price before anyone digs.",
    noSnippet: true,
  },
  {
    question: "What areas do you serve?",
    answer:
      "Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield, at the same prices, plus the rest of Weld County.",
  },
  {
    question: "Are there rebates available for irrigation upgrades?",
    answer:
      "Yes. Erie, Longmont and Lafayette offer rebates on WaterSense smart controllers such as the Rachio 3. Search your zip code at rachio.com/rebates, or see our Water Rebates page for each city's program.",
    relatedLink: { href: "/water-rebates", label: "Water rebates by city" },
  },
]

// Proof on the page that sells the service: only reviews whose own
// text is about value, with schema matching what is displayed.
const VALUE_REVIEWS = pickReviews("Lori Ginn", "Lauren Shields", "Nicole Duke")

export default async function PricingPage() {
  // Each card's Book Online opens its service through the one booking helper (src/lib/booking-links.ts): /book while APP_BOOKING_LINKS is off.
  const book = await loadBookLinks()
  const passHref = closedPassHref(book)
  const p = (await loadSiteFacts()).prices
  const PRICING_FAQS = pricingFaqs(p)
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd(PRICING_FAQS)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Pricing", url: `${siteConfig.url}/pricing` },
            ])
          ),
        }}
      />

      <PageBanner
        title="Pricing"
        description="Clear prices for turn-ons, tune-ups, blowouts, repairs and new systems, the same in all six cities."
      />

      {/* ════════════════════════════════════════════
          SEASONAL SERVICES
          ════════════════════════════════════════════ */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SectionHeader
            tagline="Seasonal services"
            taglineAsEyebrow
            title="Individual services"
            description="Book one visit at a time. The price on the card is what you pay, with the trip included."
            className="mb-12"
          />

          <Grid cols={{ base: 1, md: 3 }} gap="lg" align="stretch">
            <ServicePriceCard
              title="Spring turn-on and system check"
              bookHref={bookLink(book, "spring-turn-on")}
              icon={Sun}
              price={dollars(p.turnOn.price)}
              priceUnit={`up to ${p.turnOn.includedZones} zones`}
              perZoneNote={`+${dollars(p.turnOn.extraZonePrice)} per additional zone`}
              features={[
                "Turn-on and full system check",
                "Head adjustments and leak check",
                "Controller programming",
                "Water efficiency check",
              ]}
              footnote="We walk you through anything that needs fixing, with a price before we leave."
              learnMoreLink={{
                href: "/spring-turn-on",
                label: "What a turn-on covers",
              }}
            />
            <ServicePriceCard
              title="Mid-season sprinkler inspection and tune-up"
              bookHref={bookLink(book, "inspection")}
              icon={Search}
              price={dollars(p.inspection.price)}
              priceUnit={`up to ${p.inspection.includedZones} zones`}
              perZoneNote={`+${dollars(p.inspection.extraZonePrice)} per additional zone`}
              features={[
                "Full system check and adjustments",
                "Coverage gaps, clogged nozzles, zones running long",
                "Water efficiency check",
                "A list of anything that needs fixing, priced",
              ]}
              footnote="We walk you through what we found and help you plan what's next."
              learnMoreLink={{
                href: "/sprinkler-tune-up",
                label: "What a tune-up covers",
              }}
            />
            <ServicePriceCard
              title="Winterization (blowout)"
              bookHref={bookLink(book, "fall-blowout")}
              notice={passHref ? <NotBookingBlowouts passHref={passHref} size="sm" className="text-navy" buttonClassName="w-full max-md:h-11 max-md:type-site-small" /> : undefined}
              icon={Snowflake}
              price={dollars(p.blowout.price)}
              priceUnit={`up to ${p.blowout.includedZones} zones`}
              perZoneNote={`+${dollars(p.blowout.extraZonePrice)} per additional zone`}
              features={[
                "Every zone blown clear with compressed air",
              ]}
              learnMoreLink={{
                href: "/sprinkler-blowout",
                label: "How a blowout works",
              }}
            />
          </Grid>

          {/* The turn-on and the blowout on one schedule, the July inspection as
              an add-on. Same per-zone prices as the cards above, added up; the
              page has the table by zone. */}
          <Link
            href="/season-pass"
            className="group mt-6 flex flex-col gap-4 rounded-lg border-2 border-primary bg-cream p-6 md:flex-row md:items-center md:justify-between transition-colors hover:bg-primary/5"
          >
            <div className="flex flex-col gap-1">
              <p className="type-site-fine font-semibold uppercase tracking-widest text-primary-dark">Season Pass</p>
              <p className="type-site-heading text-navy">
                Turn-on and blowout on one schedule, with your days picked when you reserve
              </p>
              <p className="type-site-small text-muted-foreground">
                From {dollars(p.seasonPassFrom)} for up to 6 zones, charged after each visit at the prices above.
              </p>
            </div>
            <span className={cn(buttonVariants({ size: "lg" }), "shrink-0 w-fit")}>
              See zone prices and reserve
            </span>
          </Link>
        </div>
      </section>

      {/* ════════════════════════════════════════════
          REPAIRS & SERVICE
          ════════════════════════════════════════════ */}
      <section className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="flex flex-col md:flex-row items-center gap-8 md:gap-16">
            <div className="flex-1">
              <SectionHeader
                tagline="Repairs and service"
                taglineAsEyebrow
                title={`Sprinkler repair, ${dollars(p.repair.hourly)} an hour`}
                description={`We come out, diagnose the problem and take care of small fixes where we can. If there's more going on, we walk you through what we found before we start. Parts are added to the repair.`}
                align="left"
                className="mb-6"
              />
              <CheckList
                className="mb-8"
                items={[
                  "Troubleshooting and diagnostics",
                  "Heads, valves, lines, controllers and wiring",
                  "A price before any bigger work starts",
                ]}
              />
              <Link href={bookLink(book, "repair")} className={cn(buttonVariants({ size: "lg" }), "w-fit")}>
                Book Online
              </Link>
            </div>
            <div className="flex-1 w-full">
              <div className="bg-background rounded-lg border border-border p-6 md:p-8">
                <h3 className="type-site-card text-foreground mb-4">Common repairs</h3>
                <CheckList
                  size="sm"
                  items={[
                    "Sprinkler head replacement",
                    "Valve repair or replacement",
                    "Line break / pipe repair",
                    "Controller troubleshooting",
                    "Wiring repair",
                  ]}
                />
                <div className="mt-5 pt-4 border-t border-border">
                  <p className="type-site-fine text-muted-foreground">
                    <strong className="text-foreground">Note:</strong> The one setup we don&apos;t work on is PVC pipe run straight to the spray heads. If you don&apos;t know what pipe you have, book anyway and we&apos;ll sort it out on the phone.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════
          IRRIGATION INSTALLS
          ════════════════════════════════════════════ */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-4xl text-center">
          <div data-nosnippet className="bg-cream rounded-lg border border-border p-8 md:p-12">
            <SectionHeader
              tagline="New installations"
              taglineAsEyebrow
              title="Irrigation system installation"
              description="Most installs run $3,000 to $6,000, depending on lot size, soil, zones and water source. We walk the yard and give you a layout and a price before anyone digs."
              className="mb-6"
            />
            <Link href="/contact" className={buttonVariants({ size: "lg" })}>
              Get an installation quote
            </Link>
          </div>
        </div>
      </section>

      {VALUE_REVIEWS.length > 0 && (
        <>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify(reviewsJsonLd(VALUE_REVIEWS)),
            }}
          />
          <Testimonials
            reviews={VALUE_REVIEWS}
            heading="What customers say about our pricing"
            description="Google reviews from homeowners on the value they got for the price."
            bg="cream"
            headingId="pricing-reviews"
          />
        </>
      )}

      {/* ════════════════════════════════════════════
          FAQs
          ════════════════════════════════════════════ */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="Pricing questions" titleId="pricing-faq" className="mb-10" />
          <FaqList faqs={PRICING_FAQS} itemBg="cream" />
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
