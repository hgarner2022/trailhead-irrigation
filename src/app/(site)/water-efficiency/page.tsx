import type { Metadata } from "next"
import Link from "next/link"
import { PageBanner } from "@/components/sections/PageBanner"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { WaterSavingsCalculator } from "@/components/sections/WaterSavingsCalculator"
import { FaqList } from "@/components/sections/FaqList"
import { DefinitionList } from "@/components/sections/DefinitionList"
import { ServiceAreaMap } from "@/components/sections/ServiceAreaMap"
import { Card, CardContent } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { faqJsonLd, breadcrumbJsonLd, siteConfig, reviewsJsonLd } from "@/lib/seo"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { SplitSection } from "@/components/sections/SplitSection"
import { CheckList } from "@/components/sections/CheckList"
import { Testimonials } from "@/components/sections/Testimonials"
import { recentReviews } from "@/lib/reviews"
import { dollars, type Prices } from "@/lib/catalogue/prices"
import { sitePrices } from "@/lib/catalogue/site"

export const metadata: Metadata = {
  title: "Water Efficiency Upgrades and Drip Irrigation in Erie, CO",
  description:
    "Drip zone conversions, rotary nozzle retrofits, layout evaluations and leak checks for sprinkler systems in Erie, Longmont, Louisville and Lafayette, CO. Request a quote.",
  alternates: { canonical: `${siteConfig.url}/water-efficiency` },
}

// Whether water efficiency work is quoted or booked at a price is the service row Settings edits (`sitePrices`); revalidated daily.
export const revalidate = 86400

/**
 * Water efficiency and drip, on the service page template (docs/SERVICE_PAGE_TEMPLATE.md), rebuilt Dec 15 2026 (Hannah: "match the
 * service page", "Request a quote", the smart controller is no longer one of the services here: it has its own page, and this one is
 * for drip and the other upgrades; the water savings estimate stays). The copy for each upgrade is what the page already said.
 * Drip figures (researched Dec 15 2026): CSU Extension fact sheet 4.702 "Drip Irrigation for Home Gardens" (over 90 percent efficient,
 * sprinklers 50 to 70) and EPA WaterSense "Microirrigation" (20 to 50 percent less water). No source supports a combined-upgrades figure.
 */

/** How the work is priced, in the row's own terms: We quote (the default) or a set visit price. */
const efficiencyPriceWords = (p: Prices) =>
  p.waterEfficiency.quoted || p.waterEfficiency.price === undefined
    ? "We quote it. We look at the yard first and give you a price before any work starts."
    : `A water efficiency visit is ${dollars(p.waterEfficiency.price)}.`

const UPGRADES = [
  {
    term: "MPR nozzle retrofit",
    definition:
      "Rotary nozzles that apply water at a quarter of the rate of standard spray heads, so it soaks in instead of running off. They swap onto the existing spray bodies with no trenching, and they matter most on slopes and clay.",
  },
  {
    term: "Yard layout evaluation",
    definition:
      "We walk the whole system zone by zone to find where water is wasted: head spacing, overlapping zones, coverage gaps and run times. You get written recommendations for improvements.",
  },
  {
    term: "Leak check",
    definition:
      "Hidden leaks in lines, valves and connections waste water you can't see. We pressure test the system and check the valves, lines and connections to find them.",
  },
]

const waterEfficiencyFaqs = (p: Prices) => [
  {
    question: "How is water efficiency work priced?",
    answer: efficiencyPriceWords(p),
  },
  {
    question: "What are MPR nozzles?",
    answer:
      "MPR (Matched Precipitation Rate) nozzles are rotary nozzles that apply water at about 1/4 the rate of standard spray heads. Water soaks in instead of running off, and every part of the zone gets even coverage.",
  },
  {
    question: "Which parts of a yard are best on drip?",
    answer:
      "Flower beds, shrubs and gardens. Drip runs low-pressure tubing directly to each plant, so there is no overspray, wind drift or runoff.",
  },
  {
    question: "Can I combine multiple upgrades?",
    answer:
      "Yes. A smart controller, MPR nozzles and drip zones each target a different source of waste.",
    relatedLink: { href: "/smart-controllers", label: "Smart controllers" },
  },
  {
    question: "Are there rebates available?",
    answer:
      "Erie, Longmont and Lafayette pay rebates on WaterSense controllers like the Rachio 3. Our Water Rebates page has the amounts and the forms for each city.",
    relatedLink: { href: "/water-rebates", label: "Water rebates by city" },
  },
]

const EFFICIENCY_REVIEWS = recentReviews(3)

export default async function WaterEfficiencyPage() {
  const p = await sitePrices()
  const FAQS = waterEfficiencyFaqs(p)
  const quoted = p.waterEfficiency.quoted || p.waterEfficiency.price === undefined
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQS)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Water Efficiency", url: `${siteConfig.url}/water-efficiency` },
            ])
          ),
        }}
      />

      <PageBanner
        title="Water efficiency upgrades and drip irrigation in Erie, Colorado"
        description="Drip conversions, rotary nozzles and a zone-by-zone look at where the system wastes water."
        backgroundImage="/images/raised-bed-garden.jpg"
      />

      {/* Answer first: what the work is on the left; the at-a-glance panel with how it is priced and the one quote action on the right */}
      <section aria-labelledby="efficiency-overview" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-16 items-stretch">
            <div className="max-w-[60ch] flex flex-col justify-center">
              <SectionHeader
                tagline="Water efficiency and drip"
                taglineAsEyebrow
                title="The same yard on less water"
                titleId="efficiency-overview"
                align="left"
              />
              <p className="text-muted-foreground mt-5 mb-4">
                We convert beds and gardens to drip, swap spray nozzles for rotary nozzles that soak in on Front
                Range clay, and walk the system zone by zone to find where water is wasted.
              </p>
              <p className="text-muted-foreground">
                Every yard is different, so we look at yours first and give you a price before any work starts.
              </p>
            </div>

            <Card className="bg-cream h-full">
              <CardContent className="p-8 flex flex-col h-full">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">At a glance</p>
                <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
                  <span className="font-display text-5xl font-bold text-navy leading-none">
                    {quoted ? "By quote" : dollars(p.waterEfficiency.price!)}
                  </span>
                  <span className="text-muted-foreground">{quoted ? "priced for your yard" : "a visit"}</span>
                </p>
                <dl className="mt-6 divide-y divide-border border-y border-border">
                  {[
                    ["What we do", "Drip zones, rotary nozzles, layout and leak checks"],
                    ["First step", "We look at the yard"],
                    ["Before any work starts", "A price"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-6 py-3">
                      <dt className="text-sm text-muted-foreground shrink-0">{k}</dt>
                      <dd className="text-sm font-semibold text-foreground text-right">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-auto pt-6">
                  <Link href="/contact" className={buttonVariants({ size: "lg", className: "w-full" })}>
                    Request a quote
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Drip, the lead upgrade, beside the second photo */}
      <section aria-labelledby="efficiency-drip" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitSection image={{ src: "/images/micro-spray-garden-bed.jpg", alt: "Low-pressure irrigation watering a garden bed" }} imageSide="left">
            <div>
              <SectionHeader
                tagline="Drip zone conversion"
                taglineAsEyebrow
                title="Water at the roots of each plant"
                titleId="efficiency-drip"
                description="Drip delivers water directly to each plant's root zone through low-pressure tubing. Colorado State University Extension puts drip at more than 90 percent efficient, against 50 to 70 percent for sprinklers, and EPA WaterSense says it uses 20 to 50 percent less water than conventional sprinklers."
                align="left"
                className="mb-6"
              />
              <CheckList
                items={[
                  "Low-pressure tubing runs directly to each plant",
                  "Eliminates overspray, wind drift and runoff",
                  "Ideal for flower beds, shrubs and gardens",
                ]}
              />
            </div>
          </SplitSection>
        </div>
      </section>

      {/* The other upgrades, as plain text */}
      <section aria-labelledby="efficiency-upgrades" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader tagline="Good to know" taglineAsEyebrow title="Other upgrades we quote" titleId="efficiency-upgrades" align="left" />
          <DefinitionList items={UPGRADES} variant="plain" columns={3} />
        </div>
      </section>

      {/* The water savings estimate (its own navy band) */}
      <WaterSavingsCalculator />

      {/* Service area map */}
      <ServiceAreaMap title="Where we do water efficiency work" bg="cream" />

      {/* Reviews sit directly above the FAQ on every interior page. No review is tagged for drip yet, so these are the most recent. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(EFFICIENCY_REVIEWS)) }} />
      <Testimonials
        reviews={EFFICIENCY_REVIEWS}
        heading="What homeowners say"
        description="Google reviews from across the Front Range."
        bg="background"
        headingId="efficiency-reviews"
      />

      {/* FAQs */}
      <section aria-labelledby="water-efficiency-faq" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="Water efficiency questions" titleId="water-efficiency-faq" className="mb-10" />
          <FaqList faqs={FAQS} itemBg="background" />
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
