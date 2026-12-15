import type { Metadata } from "next"
import Link from "next/link"
import { PageBanner } from "@/components/sections/PageBanner"
import { ServiceAreaMap } from "@/components/sections/ServiceAreaMap"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { FaqList } from "@/components/sections/FaqList"
import { CheckList } from "@/components/sections/CheckList"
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
    description: `Sprinkler repair for ${dollars(p.repair.visit)} a visit. We come out, diagnose the problem and take care of small fixes where we can. Heads, valves, leaks and controllers. Erie and the Front Range.`,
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

// The five repairs /pricing lists, word for word (Hannah, Dec 15 2026: "This is what it is").
const COMMON_REPAIRS = [
  "Sprinkler head replacement",
  "Valve repair or replacement",
  "Line break / pipe repair",
  "Controller troubleshooting",
  "Wiring repair",
]

const steps = () => [
  { title: "We run every zone", body: "You see the state of the whole system." },
  {
    title: "We take care of small fixes where we can",
    body: "A head, a nozzle or an adjustment, where it can be done in the visit.",
  },
  {
    title: "Anything bigger gets a price first",
    body: "A valve rebuild, a line repair or a controller swap is quoted before we start. If you say no, you've paid for the visit and nothing else.",
  },
  { title: "We show you what we did", body: "We show you which zone and which head, and what to watch." },
]

const repairFaqs = (p: Prices) => [
  {
    question: "How much does sprinkler repair cost?",
    answer:
      `A repair visit is ${dollars(p.repair.visit)}. That covers the diagnosis, and we take care of small fixes where we can, like a head, a nozzle or an adjustment. Anything bigger is priced before we start, at ${dollars(p.repair.hourly)} an hour plus parts.`,
  },
  {
    question: "What happens on a repair visit?",
    answer:
      "We run every zone and find the problem. Small fixes get done in the visit where we can. If a repair needs parts we don't carry or more time, you get a price before any of that work starts, and you decide.",
  },
  {
    question: "Can you find an underground leak?",
    answer:
      "Yes. A soggy spot that never dries, a zone with weak pressure at the far end, or a water bill that jumped are the usual signs. We trace it and price the repair before we start.",
  },
  {
    question: "We just moved in and don't know the system. Where do we start?",
    answer:
      "Book a repair visit. We run every zone, find the shut-off and the backflow, check the controller, and give you a list of anything that needs fixing with a price on each item. The small things we take care of during the visit where we can.",
  },
  {
    question: "Do you work on all sprinkler brands?",
    answer:
      "Yes. Hunter, Rain Bird, Toro, Orbit and the rest. If you don't know what pipe you have, book anyway and we'll sort it out on the phone. The one setup we don't work on is PVC pipe run straight to the spray heads, and we can usually tell from a photo.",
  },
  {
    question: "Do you fix controllers and wiring?",
    answer:
      "Yes. A controller that lost its program, a zone that won't come on from the controller, and broken or chewed valve wires are all repair-visit work.",
  },
  {
    question: "Is there a trip fee or a separate diagnostic fee?",
    answer: `The ${dollars(p.repair.visit)} visit is the diagnosis, and small fixes we can do during it are included. That is the whole charge for the visit.`,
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
  const STEPS = steps()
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
        title="Sprinkler repair in Erie, Colorado"
        description="We come out, diagnose the problem and take care of small fixes where we can."
        backgroundImage="/images/sprinkler-repair.jpg"
      />

      {/* Answer first: what the visit does on the left; the at-a-glance panel with price, visit and the one Book Online on the right */}
      <section aria-labelledby="repair-overview" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-16 items-stretch">
            <div className="max-w-[60ch] flex flex-col justify-center">
              <SectionHeader
                tagline="Repairs and service"
                taglineAsEyebrow
                title={`Sprinkler repair, ${dollars(p.repair.visit)} a visit`}
                titleId="repair-overview"
                align="left"
              />
              <p className="text-muted-foreground mt-5 mb-4">
                The visit covers the diagnosis, and we take care of small fixes where we can. Bigger repairs are
                quoted before we start, at {dollars(p.repair.hourly)} an hour plus parts.
              </p>
              <p className="text-muted-foreground">
                We work on heads, valves, lines, controllers and wiring. You get a price before any bigger work
                starts, and you decide what to do with it.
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
                    ["Included", "The diagnosis, and small fixes where we can"],
                    ["Bigger repairs", `${dollars(p.repair.hourly)} an hour plus parts`],
                    ["Before bigger work", "A price first"],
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

      {/* Common repairs: the same five /pricing lists, and the one setup we do not work on */}
      <section aria-labelledby="repair-problems" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
            <SectionHeader
              tagline="Common repairs"
              taglineAsEyebrow
              title="What we fix most"
              titleId="repair-problems"
              description="If one of these sounds like your yard, book a visit and we will come take a look."
              align="left"
            />
            <div className="flex flex-col gap-6">
              <CheckList items={COMMON_REPAIRS} />
              <p className="text-sm text-muted-foreground max-w-[60ch] border-t border-border pt-5">
                The one setup we don&apos;t work on is PVC pipe run straight to the spray heads. If you don&apos;t know
                what pipe you have, book anyway and we&apos;ll sort it out on the phone.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* What happens on the visit */}
      <section aria-labelledby="repair-visit" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitSection image={{ src: "/images/sprinkler-head.jpg", alt: "Pop-up sprinkler head being adjusted in a lawn" }} imageSide="left">
            <div>
              <SectionHeader tagline="The visit" taglineAsEyebrow title="What happens when we come out" titleId="repair-visit" align="left" />
              <StepList steps={STEPS} className="mt-8" />
            </div>
          </SplitSection>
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
            heading="What homeowners say about our repairs"
            description="Google reviews from repair visits."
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
            Not sure it needs a repair yet? Read{" "}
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
