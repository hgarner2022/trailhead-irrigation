import type { Metadata } from "next"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { FaqList } from "@/components/sections/FaqList"
import { DefinitionList } from "@/components/sections/DefinitionList"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { SplitSection } from "@/components/sections/SplitSection"
import { PageBanner } from "@/components/sections/PageBanner"
import { ServiceAreaMap } from "@/components/sections/ServiceAreaMap"
import { Testimonials } from "@/components/sections/Testimonials"
import { StepList } from "@/components/sections/StepList"
import { faqJsonLd, reviewsJsonLd, breadcrumbJsonLd, siteConfig } from "@/lib/seo"
import { reviewsFor } from "@/lib/reviews"
import { dollars, type Prices } from "@/lib/catalogue/prices"
import { sitePrices } from "@/lib/catalogue/site"

// The price and the zone rule are the inspection rows Settings edits (`sitePrices`); revalidated daily.
export const revalidate = 86400

export async function generateMetadata(): Promise<Metadata> {
  const p = await sitePrices()
  return {
    title: "Sprinkler Inspection and Tune-Up in Erie, CO",
    description: `Mid-season sprinkler inspection and tune-up in Erie, CO: ${dollars(p.inspection.price)} up to ${p.inspection.includedZones} zones. We run every zone, adjust the heads, check for leaks and give you a priced list of anything that needs fixing.`,
    alternates: { canonical: `${siteConfig.url}/sprinkler-tune-up` },
  }
}

/**
 * Mid-season inspection and tune-up landing page, on the service page template (docs/SERVICE_PAGE_TEMPLATE.md), added Dec 15 2026
 * (Hannah: "we need a service page for the tune-ups"). Every fact is one already published: the price card on /pricing (what the
 * visit covers, "Repairs not included"), the inspection's description in the catalogue (Ryan's Jobber wording: head adjustments,
 * the backflow and manifold checked for leaks, controller programming, a water efficiency evaluation), the Season Pass page (the
 * July add-on) and the spring turn-on FAQ (coverage gaps, clogged nozzles, zones running long). Nothing new is promised here.
 */

const STEPS = [
  {
    title: "Run every zone and walk the yard",
    body: "We look for coverage gaps, clogged nozzles and zones running longer than they should.",
  },
  {
    title: "Adjust the heads",
    body: "Heads get adjusted as we go, so each zone waters the lawn and beds it is meant to.",
  },
  {
    title: "Check the backflow and manifold for leaks",
    body: "Both get looked over for leaks during the visit.",
  },
  {
    title: "Program the controller",
    body: "We go through the schedule and set it for the season.",
  },
  {
    title: "Tell you what we found",
    body: "You get a list of anything that needs fixing, with a price on each item. Repairs are quoted separately, and you decide what to do with them.",
  },
]

const definitions = (p: Prices) => [
  {
    term: "What is a mid-season inspection and tune-up?",
    definition:
      "A full check of a sprinkler system that is already running for the year. We run every zone, adjust the heads, look at the backflow and manifold for leaks, program the controller and check how efficiently the system is watering.",
  },
  {
    term: "How is it different from a repair visit?",
    definition: `A repair visit starts from a problem you have noticed and is ${dollars(p.repair.visit)}. A tune-up checks the whole system and leaves you with a priced list of anything that needs fixing.`,
  },
  {
    term: "What is a seasonal adjustment?",
    definition:
      "A percentage setting on the controller that scales every zone's run time up or down. Spring runs at a lower percentage than July. Smart controllers such as the Rachio 3 adjust it from the weather.",
  },
  {
    term: "Is it part of the Season Pass?",
    definition:
      "The Season Pass is the spring turn-on and the fall blowout. The July inspection is an add-on at the same per-zone price, and you pay after the visit like the others.",
  },
]

const tuneUpFaqs = (p: Prices) => [
  {
    question: "How much does a sprinkler inspection and tune-up cost?",
    answer: `A mid-season inspection and tune-up is ${dollars(p.inspection.price)} for up to ${p.inspection.includedZones} zones, plus ${dollars(p.inspection.extraZonePrice)} for each additional zone.`,
  },
  {
    question: "What does the tune-up include?",
    answer:
      "A full system check and adjustments: every zone run, heads adjusted, the backflow and manifold checked for leaks, the controller programmed and a water efficiency check. You get a list of anything that needs fixing, priced.",
  },
  {
    question: "Are repairs included?",
    answer:
      "Repairs are not included. Anything that needs fixing goes on a list with a price, and you decide what to do with it.",
  },
  {
    question: "Is it the same as the spring turn-on?",
    answer:
      "Same visit, same price. By mid-summer the system has been running for a couple of months, so the focus shifts to coverage gaps, clogged nozzles and zones running longer than they should.",
  },
  {
    question: "Can I add it to a Season Pass?",
    answer:
      "Yes. The July inspection is an add-on to the Season Pass, at the same per-zone price as booking it on its own.",
  },
  {
    question: "Which cities do you serve for tune-ups?",
    answer:
      "Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield, plus surrounding Weld County and Front Range communities.",
  },
]

const TUNE_UP_REVIEWS = reviewsFor("turn-on", 3)

export default async function SprinklerTuneUpPage() {
  const p = await sitePrices()
  const FAQS = tuneUpFaqs(p)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQS)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Inspection and Tune-Up", url: `${siteConfig.url}/sprinkler-tune-up` },
            ])
          ),
        }}
      />

      <PageBanner
        title="Sprinkler inspection and tune-up in Erie, Colorado"
        description="A mid-season check of the whole system: every zone run, heads adjusted, and a priced list of anything that needs fixing."
        backgroundImage="/images/lawn-sprinkler-water.jpg"
      />

      {/* Answer first: what the visit does on the left; the at-a-glance panel with the price, what is included and the one Book Online on the right */}
      <section aria-labelledby="tune-up-overview" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-16 items-stretch">
            <div className="max-w-[60ch] flex flex-col justify-center">
              <SectionHeader
                tagline="Mid-season inspection and tune-up"
                taglineAsEyebrow
                title="A full check of the system while it's running"
                titleId="tune-up-overview"
                align="left"
              />
              <p className="text-muted-foreground mt-5 mb-4">
                We run every zone and look for coverage gaps, clogged nozzles and zones running longer than they
                should. Heads get adjusted, the backflow and manifold get checked for leaks, and the controller is
                programmed for the season.
              </p>
              <p className="text-muted-foreground">
                You get a list of anything that needs fixing, with a price on each item. Repairs are not included
                in the visit, and you decide what to do with the list.
              </p>
            </div>

            <Card className="bg-cream h-full">
              <CardContent className="p-8 flex flex-col h-full">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">At a glance</p>
                <p className="mt-3 flex items-baseline gap-2">
                  <span className="font-display text-6xl font-bold text-navy leading-none">{dollars(p.inspection.price)}</span>
                  <span className="text-muted-foreground">for up to {p.inspection.includedZones} zones</span>
                </p>
                <dl className="mt-6 divide-y divide-border border-y border-border">
                  {[
                    ["Each additional zone", dollars(p.inspection.extraZonePrice)],
                    ["Included", "Full system check, adjustments and a water efficiency check"],
                    ["Repairs", "Not included. You get a priced list"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-6 py-3">
                      <dt className="text-sm text-muted-foreground shrink-0">{k}</dt>
                      <dd className="text-sm font-semibold text-foreground text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-auto pt-6 hidden lg:block">
                  <Link href="/book" className={buttonVariants({ size: "lg", className: "w-full" })}>
                    Book Online
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* What happens on the visit */}
      <section aria-labelledby="tune-up-steps" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitSection image={{ src: "/images/sprinkler-head.jpg", alt: "Pop-up sprinkler head being adjusted in a lawn" }} imageSide="left">
            <div>
              <SectionHeader
                tagline="What happens on the visit"
                taglineAsEyebrow
                title="Five steps, from the first zone to your list"
                titleId="tune-up-steps"
                align="left"
              />
              <StepList steps={STEPS} className="mt-8" />
            </div>
          </SplitSection>
        </div>
      </section>

      {/* Terms, as plain text */}
      <section aria-labelledby="tune-up-terms" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader tagline="Good to know" taglineAsEyebrow title="Tune-ups, explained" titleId="tune-up-terms" align="left" />
          <DefinitionList items={definitions(p)} variant="plain" columns={2} />
        </div>
      </section>

      {/* Service area map */}
      <ServiceAreaMap title="Where we do tune-ups" bg="cream" />

      {/* Reviews: there is no tune-up tag yet, so these are the system-check reviews the spring page shows */}
      {TUNE_UP_REVIEWS.length > 0 && (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(TUNE_UP_REVIEWS)) }} />
          <Testimonials
            reviews={TUNE_UP_REVIEWS}
            heading="What homeowners say about our system checks"
            description="Google reviews from customers who booked a seasonal visit."
            bg="background"
            headingId="tune-up-reviews"
          />
        </>
      )}

      {/* FAQs */}
      <section aria-labelledby="tune-up-faq" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="Tune-up questions" titleId="tune-up-faq" className="mb-10" />
          <FaqList faqs={FAQS} itemBg="background" />
          <p className="text-sm text-muted-foreground text-center mt-8">
            Want the turn-on and the blowout on one schedule? See the{" "}
            <Link href="/season-pass" className="text-primary hover:underline font-medium">
              Season Pass
            </Link>
            .
          </p>
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
