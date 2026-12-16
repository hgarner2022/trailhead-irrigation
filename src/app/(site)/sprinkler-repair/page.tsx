import type { Metadata } from "next"
import Link from "next/link"
import { PageBanner } from "@/components/sections/PageBanner"
import { ServiceAreaMap } from "@/components/sections/ServiceAreaMap"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { FaqList } from "@/components/sections/FaqList"
import { DefinitionList } from "@/components/sections/DefinitionList"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { SplitSection } from "@/components/sections/SplitSection"
import { Testimonials } from "@/components/sections/Testimonials"
import { Card, CardContent } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { faqJsonLd, reviewsJsonLd, breadcrumbJsonLd, siteConfig } from "@/lib/seo"
import { reviewsFor } from "@/lib/reviews"
import { StepList } from "@/components/sections/StepList"
import { dollars, type Prices } from "@/lib/catalogue/prices"
import { sitePrices } from "@/lib/catalogue/site"

// The visit price is the repair row Settings edits; no visit length is published (nobody has said how long a repair takes, Hannah Nov 30 2026), the hourly rate is REPAIR_HOURLY_RATE (`sitePrices`); revalidated daily.
export const revalidate = 86400

export async function generateMetadata(): Promise<Metadata> {
  const p = await sitePrices()
  return {
    title: "Sprinkler Repair in Erie, CO",
    description: `Sprinkler repair in Erie, CO for ${dollars(p.repair.visit)} a visit. We diagnose the problem, take care of small fixes where we can and price anything bigger before we start. Heads, valves, lines, controllers and wiring.`,
    alternates: { canonical: `${siteConfig.url}/sprinkler-repair` },
  }
}

/**
 * Sprinkler repair landing page, on the service page template
 * (docs/SERVICE_PAGE_TEMPLATE.md). "Sprinkler repair" is the biggest click
 * earner in Search Console, so the page answers price and what the visit
 * covers first.
 *
 * Facts: the visit price is the `repair` service row (Settings > Services) and what it covers comes from Jobber's "Sprinkler
 * Repair Assessment" service. The hourly labor rate is Hannah's number (Nov 2026), kept once in
 * REPAIR_HOURLY_RATE (src/lib/catalogue/prices.ts). The opening, the five common repairs and the PVC note are the repair block
 * on /pricing, word for word (Hannah, Dec 15 2026). No timing row in the panel (same day: "take the time out"). House style: warm, plain, no em dashes.
 */

const PROBLEMS = [
  {
    term: "Sprinkler head replacement",
    definition: "A worn or broken head replaced, so the zone is back to watering the lawn.",
  },
  {
    term: "Valve repair or replacement",
    definition: "A valve repaired, or replaced when it needs it, so the zone runs when the controller calls for it.",
  },
  {
    term: "Line and pipe repair",
    definition: "A break in the line found and repaired, so the water gets to the heads.",
  },
  {
    term: "Controller troubleshooting",
    definition: "We work out what the controller needs and get your zones back on their schedule.",
  },
  {
    term: "Wiring repair",
    definition: "Valve wiring repaired, so every zone answers the controller again.",
  },
]

const steps = (p: Prices) => [
  {
    title: "We find the cause",
    body: "The visit starts with the diagnosis, so you know exactly what your system needs.",
  },
  {
    title: "We take care of small fixes where we can",
    body: "When it's a small fix, we take care of it during the visit.",
  },
  {
    title: "We help you plan anything bigger",
    body: `For a bigger repair, we walk you through what we found and what it takes to fix. It is quoted before we start, at ${dollars(p.repair.hourly)} an hour plus parts.`,
  },
]

const repairFaqs = (p: Prices) => [
  {
    question: "How much does sprinkler repair cost?",
    answer:
      `A repair visit is ${dollars(p.repair.visit)}. The visit covers the diagnosis, and we take care of small fixes where we can. Bigger repairs are quoted before we start, at ${dollars(p.repair.hourly)} an hour plus parts.`,
  },
  {
    question: "What happens on a repair visit?",
    answer:
      "We diagnose what's going on and take care of small fixes where we can while we're there. If it needs a bigger repair, we walk you through it and quote it before we start.",
  },
  {
    question: "We just moved in and don't know the system. Where do we start?",
    answer:
      "Book a repair visit. We diagnose the system, take care of small fixes where we can, and give you a price on anything bigger before we start.",
  },
  {
    question: "Do you work on all sprinkler brands?",
    answer:
      "Yes. Hunter, Rain Bird, Toro, Orbit and the rest. The one setup we don't work on is PVC pipe run straight to the spray heads. If you don't know what pipe you have, book anyway and we'll sort it out on the phone.",
  },
  {
    question: "Do you fix controllers and wiring?",
    answer:
      "Yes. Controllers and wiring are part of what a repair visit covers, along with heads, valves and lines.",
  },
  {
    question: "Is there a trip fee or a separate diagnostic fee?",
    answer: `The ${dollars(p.repair.visit)} visit is the diagnosis, and small fixes we can do during it are included. That one price is the whole visit.`,
  },
  {
    question: "Which cities do you serve for sprinkler repair?",
    answer:
      "Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield, plus surrounding Weld County and Front Range communities. Same price in every city.",
  },
]

const REPAIR_REVIEWS = reviewsFor("repair", 3)

export default async function SprinklerRepairPage() {
  const p = await sitePrices()
  const REPAIR_FAQS = repairFaqs(p)
  const STEPS = steps(p)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(REPAIR_FAQS)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Sprinkler Repair", url: `${siteConfig.url}/sprinkler-repair` },
            ])
          ),
        }}
      />

      <PageBanner
        title="Sprinkler repair in Northern Colorado"
        description="Your sprinklers running right again, with a clear price before anything bigger."
        backgroundImage="/images/sprinkler-repair.jpg"
      />

      {/* Answer first: what the visit does on the left; the at-a-glance panel with price, visit and the one Book Online on the right */}
      <section aria-labelledby="repair-overview" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-16 items-stretch">
            <div className="max-w-[60ch] flex flex-col justify-center">
              <SectionHeader
                tagline="Sprinkler repair"
                taglineAsEyebrow
                title={`Sprinkler repair, ${dollars(p.repair.visit)} a visit`}
                titleId="repair-overview"
                align="left"
              />
              <p className="text-muted-foreground mt-5 mb-4">
                One visit gets your system diagnosed, and we take care of small fixes where we can while we&apos;re
                there. If it needs something bigger, you get the price before we start, at {dollars(p.repair.hourly)} an
                hour plus parts.
              </p>
              <p className="text-muted-foreground">
                We work on heads, valves, lines, controllers and wiring. For anything bigger, we walk you
                through what we found and help you plan the repair.
              </p>
            </div>

            <Card className="bg-cream h-full">
              <CardContent className="p-8 flex flex-col h-full">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">At a glance</p>
                <p className="mt-3 flex items-baseline gap-2">
                  <span className="font-display text-6xl font-bold text-navy leading-none">{dollars(p.repair.visit)}</span>
                  <span className="text-muted-foreground">a visit</span>
                </p>
                <dl className="mt-6 divide-y divide-border border-y border-border">
                  {[
                    ["What you get", "The diagnosis, and small fixes where we can"],
                    ["Bigger repairs", `Quoted before we start, at ${dollars(p.repair.hourly)} an hour plus parts`],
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
      <section aria-labelledby="repair-visit" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitSection image={{ src: "/images/sprinkler-head.jpg", alt: "Pop-up sprinkler head being adjusted in a lawn" }} imageSide="left">
            <div>
              <SectionHeader tagline="What happens on the visit" taglineAsEyebrow title="How a repair visit works" titleId="repair-visit" align="left" />
              <StepList steps={STEPS} className="mt-8" />
            </div>
          </SplitSection>
        </div>
      </section>

      {/* Good to know: what we fix most, as plain text (the template's terms section) */}
      <section aria-labelledby="repair-problems" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader tagline="Good to know" taglineAsEyebrow title="What we fix most" titleId="repair-problems" align="left" />
          <DefinitionList items={PROBLEMS} variant="plain" columns={2} />
        </div>
      </section>

      {/* Service area map */}
      <ServiceAreaMap title="Where we repair sprinklers" bg="cream" />

      {/* Reviews from repair visits */}
      {REPAIR_REVIEWS.length > 0 && (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(REPAIR_REVIEWS)) }} />
          <Testimonials
            reviews={REPAIR_REVIEWS}
            heading="What homeowners say about their repair"
            description="Google reviews from customers who booked a repair visit."
            bg="background"
            headingId="repair-reviews"
          />
        </>
      )}

      {/* FAQs */}
      <section aria-labelledby="repair-faq" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="Sprinkler repair questions" titleId="repair-faq" className="mb-10" />
          <FaqList faqs={REPAIR_FAQS} itemBg="background" />
          <p className="text-sm text-muted-foreground text-center mt-8">
            For more on what to look for, read{" "}
            <Link href="/blog/signs-irrigation-system-needs-repair" className="text-primary hover:underline font-medium">
              seven signs your sprinkler system needs repair
            </Link>
            .
          </p>
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
