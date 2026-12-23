import type { Metadata } from "next"
import { PageBanner } from "@/components/sections/PageBanner"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { ServiceAreaMap } from "@/components/sections/ServiceAreaMap"
import { FaqList } from "@/components/sections/FaqList"
import { DefinitionList } from "@/components/sections/DefinitionList"
import { CTAStrip } from "@/components/sections/CTAStrip"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { SERVICES } from "@/lib/nav"
import { dollars, type Prices } from "@/lib/catalogue/prices"

import { serviceJsonLd, faqJsonLd, breadcrumbJsonLd, siteConfig, reviewsJsonLd } from "@/lib/seo"
import { loadSiteFacts } from "@/lib/site/facts"
import { Testimonials } from "@/components/sections/Testimonials"
import { recentReviews } from "@/lib/reviews"

export const metadata: Metadata = {
  // Plain title (no brand). Root layout's title.template appends
  // "| Trailhead Lawn & Irrigation" once, so the final SERP title is
  // "Sprinkler Services in Erie, CO | Trailhead Lawn & Irrigation" (60 chars).
  title: "Sprinkler Services in Erie, CO",
  description:
    "Sprinkler repair, spring turn-ons, tune-ups, fall blowouts, new systems, smart controllers and drip, with prices, in Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield, CO.",
  alternates: { canonical: `${siteConfig.url}/services` },
}

const servicesFaqs = (p: Prices) => [
  {
    question: "What does your sprinkler company do?",
    answer:
      "We're a full-service sprinkler company in Erie, CO. We do spring sprinkler turn-ons, mid-season tune-ups, sprinkler repair, sprinkler blowouts (winterization) and lawn sprinkler installation. We also install smart controllers, convert beds and gardens to drip, fix sprinkler leaks and replace broken sprinkler heads.",
  },
  {
    question: "Do you fix sprinklers in Longmont and Weld County?",
    answer:
      "Yes. Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield, plus the rest of Weld County, at the same prices. We're based in Erie.",
  },
  {
    question: "How do I know if my sprinkler system needs repair?",
    answer:
      "Common signs your sprinkler is not working properly include brown spots on your lawn, puddles or soggy areas near heads, a water bill that's too high, sputtering or uneven spray, and zones that won't turn on or off. If you notice any of these, book a repair visit and we will diagnose it.",
  },
  {
    question: "When should I winterize my sprinklers in Colorado?",
    answer:
      `In Northern Colorado, you should winterize your sprinklers between ${p.season.blowoutFrom} and ${p.season.blowoutTo}, before the first hard freeze. A professional sprinkler blowout clears water from all lines and keeps the pipes and valves safe through the winter.`,
  },
  {
    question: "How do I get a quote for a sprinkler installation?",
    answer:
      "Most installs run $3,000 to $6,000. Ryan walks the yard, designs the zone layout and gives you the layout and the price before anyone digs.",
    relatedLink: {
      href: "/sprinkler-installation",
      label: "See installation costs and how systems are designed",
    },
  },
]

/**
 * One line and one price per service, keyed by the service's page. The list itself (names, order) is `SERVICES` in src/lib/nav.ts,
 * so this page, the header and the footer never disagree. Each line is the one the homepage tile or the service's own page uses.
 */
const serviceLines = (p: Prices): Record<string, { body: string; price: string }> => ({
  "/spring-turn-on": {
    body: "We bring the system up slowly, run every zone, adjust the heads, check for leaks and program the controller for spring.",
    price: `${dollars(p.turnOn.price)} up to ${p.turnOn.includedZones} zones`,
  },
  "/sprinkler-tune-up": {
    body: "A mid-season check of the whole system. We walk you through what we found and help you plan what's next.",
    price: `${dollars(p.inspection.price)} up to ${p.inspection.includedZones} zones`,
  },
  "/sprinkler-repair": {
    body: "We diagnose the problem, take care of small fixes where we can and price anything bigger before we start.",
    price: `${dollars(p.repair.hourly)} an hour`,
  },
  "/sprinkler-blowout": {
    body: "Every zone blown clear with compressed air before the first hard freeze.",
    price: `${dollars(p.blowout.price)} up to ${p.blowout.includedZones} zones`,
  },
  "/sprinkler-installation": {
    body: "A system designed for your yard, with the zone layout and the price before anyone digs.",
    price: "$3,000 to $6,000",
  },
  "/smart-controllers": {
    body: "A Rachio 3 installed, programmed and running from your phone before we leave.",
    price: `${dollars(p.rachio.controller8Zone)} installed`,
  },
  "/water-efficiency": {
    body: "Drip conversions, rotary nozzles and a zone-by-zone look at where your system can save water.",
    price: "Quoted for your yard",
  },
})

const SERVICE_REVIEWS = recentReviews(6)

// The JSON-LD prices follow the service rows Settings edits (`loadSiteFacts`); revalidated daily.
export const revalidate = 86400

export default async function ServicesPage() {
  const prices = (await loadSiteFacts()).prices
  const lines = serviceLines(prices)
  const SERVICES_FAQS = servicesFaqs(prices)
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": serviceJsonLd(prices),
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd(SERVICES_FAQS)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Services", url: `${siteConfig.url}/services` },
            ])
          ),
        }}
      />
      <PageBanner
        title="Sprinkler and irrigation services in Northern Colorado"
        description="Turn-ons, tune-ups, repairs, blowouts and new systems across the Northern Colorado Front Range."
        backgroundImage="/images/sprinkler-installation.jpg"
      />

      {/* Every service, one row each: the whole row is the link to that service's page */}
      <section aria-labelledby="services-list" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader
            tagline="Services"
            taglineAsEyebrow
            title="What we do, and what it costs"
            titleId="services-list"
            description="Same prices in all six cities. Pick a service to see what the visit covers."
            align="left"
          />
          <ul className="border-y border-border divide-y divide-border">
            {SERVICES.map((service) => {
              const line = lines[service.href]
              if (!line) return null
              return (
                <li key={service.href}>
                  <Link
                    href={service.href}
                    className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-6 md:grid-cols-[1.1fr_1.4fr_auto_auto] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <h3 className="font-display text-2xl font-semibold text-navy group-hover:text-primary transition-colors">{service.label}</h3>
                    <span className="row-span-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-white md:order-last md:row-span-1">
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <p className="text-muted-foreground leading-relaxed">{line.body}</p>
                    <p className="font-semibold text-foreground tabular-nums md:text-right md:whitespace-nowrap">{line.price}</p>
                  </Link>
                </li>
              )
            })}
          </ul>
          <p className="text-sm text-muted-foreground">
            For the turn-on and the blowout on one schedule, see the{" "}
            <Link href="/season-pass" className="text-primary hover:underline font-medium">
              Season Pass
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Service area map */}
      <ServiceAreaMap title="Where we work" bg="cream" />

      {/* Definition blocks — short 40–60 word answers AI engines can extract
          and cite directly. Mirrors common "what is …" search queries. */}
      <section
        className="bg-background section-padding-y"
        aria-labelledby="definitions-heading"
      >
        <div className="container-padding-x mx-auto max-w-7xl">
          <SectionHeader
            tagline="Good to know"
            taglineAsEyebrow
            title="Sprinkler services, explained"
            titleId="definitions-heading"
            align="left"
            className="mb-10"
          />

          <DefinitionList
            variant="card" itemBg="cream"
            items={[
              {
                term: "What is a sprinkler blowout?",
                definition:
                  `A sprinkler blowout is a winterization service that uses a high-volume air compressor to push water out of an irrigation system before winter. In Northern Colorado, blowouts run from ${prices.season.blowoutFrom} through ${prices.season.blowoutTo} and protect pipes, valves, and backflow assemblies from freeze-thaw damage.`,
              },
              {
                term: "What is a spring sprinkler turn-on?",
                definition:
                  "A spring turn-on is the seasonal service that activates an irrigation system after winter. It includes pressurizing the main line, checking every zone for leaks, adjusting heads, programming the controller for spring conditions, and verifying water-efficient operation before the watering season begins.",
              },
              {
                term: "What is a backflow preventer?",
                definition:
                  "A backflow preventer is a code-required valve assembly that stops irrigation water from siphoning back into the home's drinking-water supply. Most Colorado municipalities require annual testing by a certified backflow tester. The two common residential types are PVB (pressure vacuum breaker) and RPZ (reduced-pressure zone) assemblies.",
              },
              {
                term: "What is a smart sprinkler controller?",
                definition:
                  "A smart sprinkler controller is a Wi-Fi-enabled timer that adjusts watering automatically using local weather, soil-moisture data, and evapotranspiration rates. WaterSense-certified models like Rachio, Hunter Hydrawise, and Rain Bird ESP-Me3 can save an average home up to 15,000 gallons of water a year, according to EPA WaterSense.",
              },
              {
                term: "What is drip irrigation?",
                definition:
                  "Drip irrigation delivers water slowly through low-pressure tubing and emitters placed at the base of each plant. EPA WaterSense says it uses 20 to 50 percent less water than conventional sprinklers. It suits flower beds, vegetable gardens, tree wells, and xeriscape areas in Colorado's dry climate.",
              },
              {
                term: "What does a sprinkler repair include?",
                definition:
                  "A sprinkler repair visit covers the diagnosis, and we take care of small fixes where we can. Bigger repairs to heads, valves, lines, controllers and wiring are quoted before we start. The one setup we don't work on is PVC pipe run straight to the spray heads.",
              },
            ]}
          />
        </div>
      </section>

      {/* Reviews sit directly above the FAQ on every interior page. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(SERVICE_REVIEWS)) }} />
      <Testimonials
        reviews={SERVICE_REVIEWS}
        heading="What homeowners say about Trailhead"
        description="Google reviews from customers across the Front Range."
        bg="cream"
        headingId="services-reviews"
      />

      {/* FAQ Section for AEO */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="Sprinkler service questions" titleId="services-faq" className="mb-10" />
          <FaqList faqs={SERVICES_FAQS} itemBg="cream" />
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
