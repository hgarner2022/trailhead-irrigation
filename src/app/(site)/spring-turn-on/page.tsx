import type { Metadata } from "next"
import Link from "next/link"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { FaqList } from "@/components/sections/FaqList"
import { DefinitionList } from "@/components/sections/DefinitionList"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { AtAGlance } from "@/components/sections/AtAGlance"
import { SplitSection } from "@/components/sections/SplitSection"
import { PageBanner } from "@/components/sections/PageBanner"
import { ServiceAreaMap } from "@/components/sections/ServiceAreaMap"
import { Testimonials } from "@/components/sections/Testimonials"
import { faqJsonLd, reviewsJsonLd, breadcrumbJsonLd, siteConfig } from "@/lib/seo"
import { reviewsFor } from "@/lib/reviews"
import { StepList } from "@/components/sections/StepList"
import { aboutLength, dollars, type Prices } from "@/lib/catalogue/prices"
import { loadSiteFacts } from "@/lib/site/facts"
import { sentenceStart } from "@/lib/site/season-words"
import { bookLink } from "@/lib/booking-links"
import { loadBookLinks } from "@/lib/site/book-links"

// The price, the zone rule and the visit length are read from the service rows Settings edits (`loadSiteFacts`); revalidated daily.
export const revalidate = 86400

export async function generateMetadata(): Promise<Metadata> {
  const p = (await loadSiteFacts()).prices
  return {
    title: "Spring Sprinkler Turn-On in Erie, CO",
    description: `Spring sprinkler turn-on in Erie, CO: ${dollars(p.turnOn.price)} up to ${p.turnOn.includedZones} zones. We run every zone, adjust heads, check for leaks and program the controller. ${sentenceStart(p.season.turnOnSpan)}.`,
    alternates: { canonical: `${siteConfig.url}/spring-turn-on` },
  }
}

/**
 * Spring turn-on landing page, the exemplar for the service page template
 * (docs/SERVICE_PAGE_TEMPLATE.md). Two photos (banner, beside the steps), the price, window and duration answered first with one
 * Book Online, five steps, reviews from customers who booked a turn-on,
 * terms as plain text, the service-area map, FAQs, the closing strip. No
 * cards outside the FAQ. Every fact comes from /pricing, the spring startup
 * blog post and Ryan. House style: warm, plain, sentence case, no em dashes,
 * no numbers that are not published.
 */

const STEPS = [
  {
    title: "Inspect the backflow preventer",
    body: "It sits above ground all winter, so it gets our first look. We check the fittings, seals and test cocks before any water goes through it.",
  },
  {
    title: "Pressurize the system slowly",
    body: "We open the main valve a quarter turn at a time over five to ten minutes. Bringing the water up gently keeps every fitting and valve seal in good shape.",
  },
  {
    title: "Run every zone and walk the yard",
    body: "We watch every head pop up and rotate, check for water coming up through the ground, dry spots and spray on the sidewalk, and adjust what we can during the visit.",
  },
  {
    title: "Program the controller",
    body: "We set the schedule for spring, or the seasonal adjustment on a smart controller, so the lawn gets the right amount of water from the start.",
  },
  {
    title: "Tell you what we found",
    body: "We walk you through what we found. Any repair gets a price before we leave, at our standard repair rates, and we help you plan it.",
  },
]

const definitions = (p: Prices) => [
  {
    term: "What is a sprinkler turn-on?",
    definition:
      `The first pressurization of an irrigation system after winter, with a check of every zone. In Northern Colorado it happens ${p.season.turnOnBest}, after the last overnight freezes, and it is the first look at how the system came through the winter.`,
  },
  {
    term: "What is water hammer?",
    definition:
      "The bang in the pipes when water hits a closed valve or a dead end at speed. Opening the main valve all at once sends a slug of water through empty lines, which can crack fittings and blow valve seals. Opening it slowly keeps the whole system safe.",
  },
  {
    term: "Why does the backflow preventer matter in spring?",
    definition:
      "It is the one part of the system that sits above ground, so it is the part that feels winter first. We inspect it before any water goes through. Most Front Range towns also require a certified backflow test every year.",
  },
  {
    term: "What is a seasonal adjustment?",
    definition:
      "A percentage setting on the controller that scales every zone's run time up or down. Spring runs at a lower percentage than July. Smart controllers such as the Rachio 3 adjust it from the weather.",
  },
]

const turnOnFaqs = (p: Prices) => [
  {
    question: "How much does a spring sprinkler turn-on cost?",
    answer:
      `A spring turn-on and system check costs ${dollars(p.turnOn.price)} for up to ${p.turnOn.includedZones} zones, plus ${dollars(p.turnOn.extraZonePrice)} for each additional zone. The visit takes ${aboutLength(p.minutes.turnOn)}. Any repair is priced before any work starts.`,
  },
  {
    question: "When should I turn on my sprinklers in Colorado?",
    answer:
      `${sentenceStart(p.season.turnOnBest)}, once nighttime temperatures have stayed above 32 degrees for at least a week. The Front Range gets overnight freezes through mid-April and snow some years in May, so a little patience protects the pipes.`,
  },
  {
    question: "What does the turn-on include?",
    answer:
      "Backflow inspection, slow pressurization, a manual run of every zone with head adjustments, a leak check at every visible connection, controller programming and a water efficiency check. We take care of small fixes where we can, such as a nozzle or a head adjustment.",
  },
  {
    question: "What if something needs a repair?",
    answer:
      "You get a price before we leave, at our standard repair rates. We take care of the small ones during the visit where we can. The usual spring fixes are a cracked fitting, a head a snowplow clipped or a valve that stuck over the winter.",
  },
  {
    question: "Is a mid-summer tune-up the same thing?",
    answer:
      "Same visit, same price. In July the system has been running for two months, so the focus shifts to coverage gaps, clogged nozzles and zones running longer than they should.",
  },
  {
    question: "How early should I book?",
    answer:
      "Turn-on booking opens in early April and the schedule fills fast. Booking in April gets you a late-April or early-May date, right when the lawn starts asking for water.",
  },
  {
    question: "Which cities do you serve for spring turn-ons?",
    answer:
      "Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield, plus surrounding Weld County and Front Range communities.",
  },
]

const TURN_ON_REVIEWS = reviewsFor("turn-on", 3)

export default async function SpringTurnOnPage() {
  // The card's Book Online opens this service through the one booking helper (src/lib/booking-links.ts): /book while APP_BOOKING_LINKS is off.
  const book = await loadBookLinks()
  const p = (await loadSiteFacts()).prices
  const TURN_ON_FAQS = turnOnFaqs(p)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(TURN_ON_FAQS)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Spring Turn-On", url: `${siteConfig.url}/spring-turn-on` },
            ])
          ),
        }}
      />

      <PageBanner
        title="Spring sprinkler turn-on in Northern Colorado"
        description="We bring the system up slowly, run every zone, set the heads and program the controller for spring."
        backgroundImage="/images/sprinkler-spring.jpg"
      />

      {/* Answer first: what the visit does on the left; an at-a-glance panel with the price, what is included and the one Book Online on the right */}
      <section aria-labelledby="turn-on-overview" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-16 items-stretch">
            <div className="max-w-[60ch] flex flex-col justify-center">
              <SectionHeader
                tagline="Spring turn-on"
                taglineAsEyebrow
                title="Your system, ready for the season"
                titleId="turn-on-overview"
                align="left"
              />
              <p className="text-muted-foreground mt-5 mb-4">
                We bring your system up slowly, run every zone, adjust the heads, check for leaks and program the
                controller for spring. Your lawn gets the water it needs from the first week, with the heads
                straightened after a winter of snowplows.
              </p>
              <p className="text-muted-foreground">
                We walk you through what we found. Any repair gets a price before we leave, at our standard repair
                rates, and we help you plan it.
              </p>
            </div>

            <AtAGlance
              headline={dollars(p.turnOn.price)}
              sub={`for up to ${p.turnOn.includedZones} zones`}
              points={[
                "Every zone run, heads adjusted, leaks checked and the controller programmed",
                `${dollars(p.turnOn.extraZonePrice)} for each additional zone`,
              ]}
              cta={{ href: bookLink(book, "spring-turn-on"), label: "Book Online" }}
            />
          </div>
        </div>
      </section>

      {/* What happens on the visit */}
      <section aria-labelledby="turn-on-steps" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitSection image={{ src: "/images/sprinkler-spray-head-lawn.jpg", alt: "Pop-up sprinkler head spraying across a green lawn" }} imageSide="left">
            <div>
              <SectionHeader
                tagline="What happens on the visit"
                taglineAsEyebrow
                title="Five steps, in the order that protects the pipes"
                titleId="turn-on-steps"
                align="left"
              />
              <StepList steps={STEPS} className="mt-8" />
            </div>
          </SplitSection>
        </div>
      </section>

      {/* Terms, as plain text */}
      <section aria-labelledby="turn-on-terms" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader tagline="Good to know" taglineAsEyebrow title="Spring startup terms, explained" titleId="turn-on-terms" align="left" />
          <DefinitionList items={definitions(p)} variant="card" itemBg="cream" columns={2} />
        </div>
      </section>

      {/* Service area map */}
      <ServiceAreaMap title="Where we do spring turn-ons" bg="cream" />

      {/* Reviews from customers who booked a turn-on */}
      {TURN_ON_REVIEWS.length > 0 && (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(TURN_ON_REVIEWS)) }} />
          <Testimonials
            reviews={TURN_ON_REVIEWS}
            heading="What homeowners say about their spring turn-on"
            description="Google reviews from customers who booked a spring turn-on."
            bg="background"
            headingId="turn-on-reviews"
          />
        </>
      )}

      {/* FAQs */}
      <section aria-labelledby="turn-on-faq" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="Spring turn-on questions" titleId="turn-on-faq" className="mb-10" />
          <FaqList faqs={TURN_ON_FAQS} itemBg="background" />
          <p className="text-sm text-muted-foreground text-center mt-8">
            For more on timing, read our{" "}
            <Link href="/blog/spring-sprinkler-startup-colorado" className="text-primary hover:underline font-medium">
              spring startup guide
            </Link>
            .
          </p>
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
