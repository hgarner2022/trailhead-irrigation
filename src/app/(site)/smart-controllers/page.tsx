import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { PageBanner } from "@/components/sections/PageBanner"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { SplitSection } from "@/components/sections/SplitSection"
import { StepList } from "@/components/sections/StepList"
import { ServiceAreaMap } from "@/components/sections/ServiceAreaMap"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { Card, CardContent } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { siteConfig, faqJsonLd, reviewsJsonLd, breadcrumbJsonLd } from "@/lib/seo"
import { Testimonials } from "@/components/sections/Testimonials"
import { pickReviews } from "@/lib/reviews"
import { CITY_RACHIO, estimateNetCost, type RachioCityProgram } from "@/lib/rachio-data"
import { FaqList } from "@/components/sections/FaqList"
import { DefinitionList, type DefinitionItem } from "@/components/sections/DefinitionList"
import { dollars, type Prices } from "@/lib/catalogue/prices"
import { sitePrices } from "@/lib/catalogue/site"

// The installed prices are the Rachio service rows Settings edits (`sitePrices`); revalidated daily.
export const revalidate = 86400

export async function generateMetadata(): Promise<Metadata> {
  const p = await sitePrices()
  return {
    title: "Rachio Smart Controllers in Erie, CO",
    description: `Rachio 3 smart controller installation in Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield, ${dollars(p.rachio.controller8Zone)} installed for up to 8 zones. We install, you claim the rebate.`,
    alternates: { canonical: `${siteConfig.url}/smart-controllers` },
  }
}

/**
 * Smart controllers (the Rachio funnel hub), on the service page template (docs/SERVICE_PAGE_TEMPLATE.md), rebuilt Dec 15 2026
 * (Hannah: "this page needs to match the other one"). Banner, answer first with the "At a glance" panel, the install steps beside
 * a photo, then the two things only this page has (rebates by city, the comparison), terms as plain text, the map, reviews, FAQ,
 * the closing strip. The steps are the install as the page's own FAQ already described it. No install length is published: the
 * page used to say 60 to 90 minutes here and 30 on /water-efficiency.
 */

const STEPS = [
  { title: "We bring the right model", body: "An 8-zone or a 16-zone Rachio 3, matched to your zone count. The controller is part of the price." },
  { title: "Mount it and wire it to your existing valves", body: "It connects to the valve wiring your old controller already uses." },
  { title: "Connect the Wi-Fi", body: "We get it online and into the app on your phone." },
  { title: "Name the zones and build the schedules", body: "Each zone is named and scheduled, with your city's watering days set." },
  { title: "Walk you through the app", body: "Before we leave you know how to run a zone, change a schedule and see what it skipped." },
]

/** One line on a city's program, from the same data the city pages read. */
const programWords = (city: RachioCityProgram) =>
  city.rebateType === "free-install"
    ? "Free install available"
    : city.rebateType === "cash-or-free"
      ? "Cash rebate or free install"
      : city.rebateType === "cash"
        ? `Up to $${(city.cashRebate ?? 0) + (city.bonusRebate ?? 0)} rebate`
        : "No utility rebate"

const RACHIO_DEFINITIONS: DefinitionItem[] = [
  {
    term: "What is a Rachio?",
    definition:
      "Rachio is a Wi-Fi-enabled smart sprinkler controller that replaces a traditional irrigation timer. The Rachio 3, the current flagship, uses hyperlocal weather data and an EPA WaterSense-certified algorithm to skip watering before rain or freeze and adjust run times across the season.",
  },
  {
    term: "What is WaterSense certification?",
    definition:
      "WaterSense is the EPA's certification program for water-efficient products. WaterSense-certified controllers are the only ones eligible for utility rebates in Erie, Longmont and Lafayette. Rachio 3, Hunter Hydrawise, and Rain Bird ESP-Me3 all qualify.",
  },
  {
    term: "What is Slow the Flow?",
    definition:
      "Slow the Flow is a free sprinkler-evaluation program run by Resource Central for Front Range water customers. In Louisville and Lafayette, Resource Central has also offered free Rachio installs to eligible customers. Trailhead is not affiliated with Resource Central; it's a community program.",
  },
  {
    term: "What is evapotranspiration (ET)?",
    definition:
      "ET is the rate at which water evaporates from soil and transpires from plants. Smart controllers combine ET with local weather to work out how much water each zone needs that day, instead of running the same schedule all year.",
  },
]

const smartControllerFaqs = (p: Prices) => [
  {
    question: "How much does a Rachio installation cost in Erie, CO?",
    answer:
      `Trailhead's installed Rachio 3 price is ${dollars(p.rachio.controller8Zone)} for an 8-zone controller and ${dollars(p.rachio.controller16Zone)} for a 16-zone controller. ` +
      "Erie offers a $100 utility-bill rebate on any WaterSense-certified smart controller, applied for separately by the homeowner.",
  },
  {
    question: "Is the Rachio 3 worth it in Northern Colorado?",
    answer:
      "EPA WaterSense says replacing a clock-based controller with a WaterSense labeled one can save an average home up to 15,000 gallons of water a year. The Rachio 3 is WaterSense certified. It skips watering before rain or a freeze and adjusts run times by season.",
  },
  {
    question: "What rebates are available for a Rachio in my city?",
    answer:
      "Erie offers $100, Longmont offers up to $65 plus a $50 bonus (with a free Slow the Flow evaluation), Louisville has no city rebate but has offered free installs to eligible customers through Resource Central, and Lafayette offers either a utility rebate or a free install path. Programs are first-come, first-served and amounts can change. Visit your city's water rebate page to confirm current amounts before booking.",
  },
  {
    question: "Do I need to buy the Rachio before you install it?",
    answer:
      "You don't need to. Trailhead's installed price includes the controller and professional installation. We bring the right model for your zone count, mount it, wire it to your existing valves, set up your Wi-Fi, build your zone schedules, and walk you through the app before we leave.",
  },
  {
    question: "Will Rachio work with my existing sprinkler valves?",
    answer:
      "Yes. Rachio is compatible with virtually all standard 24V residential sprinkler valves (Hunter, Rain Bird, Toro, Irritrol, etc.). If your system uses an unusual valve type, we'll spot it when we look at your system and tell you what will work.",
  },
]

const competitors = (p: Prices) => [
  {
    name: "Rachio 3",
    isHighlight: true,
    setup: "App-driven setup",
    zones: "8 / 16 zone models",
    weatherIntel: "Hyperlocal weather + EPA WaterSense",
    rebates: "Erie, Longmont and Lafayette rebates",
    installPrice: `${dollars(p.rachio.controller8Zone)} / ${dollars(p.rachio.controller16Zone)} installed`,
    bestFor: "Most homeowners, for the simplest app and setup.",
  },
  {
    name: "Hunter Hydrawise",
    isHighlight: false,
    setup: "Web + app, deeper menus",
    zones: "6 / 12 / 24 zone models",
    weatherIntel: "Predictive Watering™ algorithm",
    rebates: "Eligible (WaterSense)",
    installPrice: "Comparable",
    bestFor: "Pros and large lots that need fine-grained scheduling.",
  },
  {
    name: "Rain Bird ESP-Me3",
    isHighlight: false,
    setup: "Hardwired wifi module",
    zones: "Up to 22 zones modular",
    weatherIntel: "ET-based via Rain Bird app",
    rebates: "Eligible (WaterSense)",
    installPrice: "Comparable",
    bestFor: "Existing Rain Bird systems where compatibility matters.",
  },
]

const SERVICE_AREA_CITIES = [
  "Erie, CO",
  "Longmont, CO",
  "Louisville, CO",
  "Lafayette, CO",
  "Firestone, CO",
  "Broomfield, CO",
]

// Proof on the page that sells the service: only reviews whose own
// text is about smart-controller, with schema matching what is displayed.
const CONTROLLER_REVIEWS = pickReviews("Brian Taylor", "Jeremy Hampton")

export default async function SmartControllersPage() {
  const p = await sitePrices()
  const FAQS = smartControllerFaqs(p)
  const COMPETITORS = competitors(p)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQS)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Smart Controllers", url: `${siteConfig.url}/smart-controllers` },
            ])
          ),
        }}
      />
      {/* Service schema for the Rachio install.
          Deliberately Service rather than Product: Trailhead sells the
          installation, not a boxed retail item. Product markup put this page
          into Google's Merchant listings pipeline, which reported a "Missing
          field image" issue on 2026-08-20 and would keep demanding
          retail-only fields (shipping, returns) that don't apply to a local
          contractor. Both priced offers are preserved. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Service",
            "@id": `${siteConfig.url}/#service-rachio-install`,
            name: "Rachio 3 Smart Sprinkler Controller Installation",
            description:
              "Professional installation of the WaterSense-certified Rachio 3 Wi-Fi smart sprinkler controller by a licensed Erie sprinkler contractor. Includes the controller, mounting, wiring, Wi-Fi setup, zone programming, and an app walkthrough.",
            serviceType: "Smart Sprinkler Controller Installation",
            brand: { "@type": "Brand", name: "Rachio" },
            provider: { "@id": `${siteConfig.url}/#business` },
            areaServed: SERVICE_AREA_CITIES,
            url: `${siteConfig.url}/smart-controllers`,
            offers: [
              {
                "@type": "Offer",
                name: "Rachio 3, 8 Zone, Installed",
                price: String(p.rachio.controller8Zone),
                priceCurrency: "USD",
                availability: "https://schema.org/InStock",
                seller: { "@id": `${siteConfig.url}/#business` },
                areaServed: SERVICE_AREA_CITIES,
              },
              {
                "@type": "Offer",
                name: "Rachio 3, 16 Zone, Installed",
                price: String(p.rachio.controller16Zone),
                priceCurrency: "USD",
                availability: "https://schema.org/InStock",
                seller: { "@id": `${siteConfig.url}/#business` },
                areaServed: SERVICE_AREA_CITIES,
              },
            ],
          }),
        }}
      />


      <PageBanner
        title="Rachio smart sprinkler controller installation in Northern Colorado"
        description="A Rachio 3 installed, programmed and running from your phone before we leave."
        backgroundImage="/images/lawn-sprinkler-water.jpg"
      />

      {/* Answer first: what you get on the left; the at-a-glance panel with the price, what is included and the one Book Online on the right */}
      <section aria-labelledby="controller-overview" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-16 items-stretch">
            <div className="max-w-[60ch] flex flex-col justify-center">
              <SectionHeader
                tagline="Smart controller installation"
                taglineAsEyebrow
                title={`A Rachio 3, installed and programmed, from ${dollars(p.rachio.controller8Zone)}`}
                titleId="controller-overview"
                align="left"
              />
              <p className="text-muted-foreground mt-5 mb-4">
                A Rachio 3 replaces your timer with a Wi-Fi controller you run from your phone. It skips watering
                before rain or a freeze and adjusts run times by season. EPA WaterSense says a labeled controller can save an
                average home up to 15,000 gallons of water a year.
              </p>
              <p className="text-muted-foreground">
                The price includes the controller and the installation, and Erie, Longmont, Louisville and
                Lafayette each have a rebate or an install program that can bring it down. You can also{" "}
                <Link href="/smart-controllers/water-savings-calculator" className="text-primary hover:underline font-medium">
                  estimate your water savings
                </Link>
                .
              </p>
            </div>

            <Card className="bg-cream h-full">
              <CardContent className="p-8 flex flex-col h-full">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">At a glance</p>
                <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
                  <span className="font-display text-6xl font-bold text-navy leading-none">{dollars(p.rachio.controller8Zone)}</span>
                  <span className="text-muted-foreground">installed, up to 8 zones</span>
                </p>
                <dl className="mt-6 divide-y divide-border border-y border-border">
                  {[
                    ["What you get", "The controller, installation, Wi-Fi setup and an app walkthrough"],
                    ["Up to 16 zones", `${dollars(p.rachio.controller16Zone)} installed`],
                    ["Rebate or install programs", "Erie, Longmont, Louisville and Lafayette"],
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
      <section aria-labelledby="controller-steps" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitSection image={{ src: "/images/rachio-3-studio.jpg", alt: "Rachio 3 smart sprinkler controller" }} imageSide="left">
            <div>
              <SectionHeader
                tagline="What happens on the visit"
                taglineAsEyebrow
                title="Five steps, and it is running before we leave"
                titleId="controller-steps"
                align="left"
              />
              <StepList steps={STEPS} className="mt-8" />
            </div>
          </SplitSection>
        </div>
      </section>

      {/* Rebates by city: every card is a link to that city's page */}
      <section aria-labelledby="controller-rebates" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader
            tagline="Rebates"
            taglineAsEyebrow
            title="Rachio rebates by city"
            titleId="controller-rebates"
            description="Every city runs its own program. Pick yours for the amounts, who qualifies and what the controller costs you after the rebate."
            align="left"
          />
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {CITY_RACHIO.map((city) => {
              const est = estimateNetCost(city, 8)
              return (
                <li key={city.slug}>
                  <Link
                    href={`/smart-controllers/${city.slug}`}
                    className="group flex h-full items-start justify-between gap-3 rounded-lg border border-border bg-background p-5 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex flex-col gap-1">
                      <h3 className="font-display text-2xl font-semibold text-navy group-hover:text-primary transition-colors">{city.name}, CO</h3>
                      <p className="text-sm text-foreground">{programWords(city)}</p>
                      <p className="text-sm text-muted-foreground">
                        {est.isFree
                          ? "Free through the Resource Central program"
                          : est.rebates > 0
                            ? `${dollars(est.net)} for 8 zones after the rebate`
                            : `${dollars(est.net)} installed for 8 zones`}
                      </p>
                    </div>
                    <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-white">
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      {/* Comparison */}
      <section aria-labelledby="controller-comparison" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader
            tagline="Comparison"
            taglineAsEyebrow
            title="Rachio 3, Hunter Hydrawise and Rain Bird ESP-Me3"
            titleId="controller-comparison"
            description="All three are WaterSense certified and qualify for Northern Colorado rebates. The differences are the app and the setup."
            align="left"
          />
          <div className="overflow-x-auto rounded-lg border border-border bg-background">
            <table className="w-full text-left text-sm md:text-base">
              <thead className="bg-stone">
                <tr>
                  <th scope="col" className="p-4 font-semibold text-foreground">Feature</th>
                  {COMPETITORS.map((c) => (
                    <th key={c.name} scope="col" className={cn("p-4 font-semibold", c.isHighlight ? "text-primary-dark" : "text-foreground")}>
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {[
                  { label: "Setup", key: "setup" as const },
                  { label: "Models", key: "zones" as const },
                  { label: "Weather", key: "weatherIntel" as const },
                  { label: "Rebates", key: "rebates" as const },
                  { label: "Installed price", key: "installPrice" as const },
                  { label: "Best for", key: "bestFor" as const },
                ].map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="p-4 font-medium text-foreground">{row.label}</th>
                    {COMPETITORS.map((c) => (
                      <td key={c.name + row.key} className={cn("p-4 text-muted-foreground", c.isHighlight && "text-foreground")}>
                        {c[row.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted-foreground max-w-[60ch]">
            We install Hunter and Rain Bird too. We recommend the Rachio 3 to most homeowners for the simplest app.
          </p>
        </div>
      </section>

      {/* Terms, as plain text */}
      <section aria-labelledby="rachio-definitions" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader tagline="Good to know" taglineAsEyebrow title="Smart controller terms, explained" titleId="rachio-definitions" align="left" />
          <DefinitionList items={RACHIO_DEFINITIONS} variant="plain" columns={2} />
        </div>
      </section>

      {/* Service area map */}
      <ServiceAreaMap title="Where we install smart controllers" bg="cream" />

      {CONTROLLER_REVIEWS.length > 0 && (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(CONTROLLER_REVIEWS)) }} />
          <Testimonials
            reviews={CONTROLLER_REVIEWS}
            heading="What homeowners say about their smart controller"
            description="Google reviews from customers who had a smart controller installed."
            bg="background"
            headingId="controller-reviews"
          />
        </>
      )}

      {/* FAQs */}
      <section aria-labelledby="rachio-faq" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="Smart controller questions" titleId="rachio-faq" className="mb-10" />
          <FaqList faqs={FAQS} itemBg="background" />
          <p className="text-sm text-muted-foreground text-center mt-8">
            For each program&apos;s amounts and forms, see{" "}
            <Link href="/water-rebates" className="text-primary hover:underline font-medium">
              water rebates by city
            </Link>
            .
          </p>
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
