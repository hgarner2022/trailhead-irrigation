import { Grid } from "@/components/ui/grid"
import type { Metadata } from "next"
import { cn } from "@/lib/utils"
import { notFound } from "next/navigation"
import Link from "next/link"
import { PageBanner } from "@/components/sections/PageBanner"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { MapPin, Calculator } from "lucide-react"
import { siteConfig, breadcrumbJsonLd, faqJsonLd, reviewsJsonLd, withShare } from "@/lib/seo"
import {
  CITY_RACHIO,
  estimateNetCost,
  getCityRachio,
} from "@/lib/rachio-data"
import { getCityData } from "@/lib/city-data"
import { loadSiteFacts } from "@/lib/site/facts"
import { bookLink } from "@/lib/booking-links"
import { loadBookLinks } from "@/lib/site/book-links"
import { FaqList } from "@/components/sections/FaqList"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { StepList } from "@/components/sections/StepList"
import { Testimonials } from "@/components/sections/Testimonials"
import { reviewsFor } from "@/lib/reviews"

export function generateStaticParams() {
  return CITY_RACHIO.map((c) => ({ city: c.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>
}): Promise<Metadata> {
  const { city } = await params
  const data = getCityRachio(city)
  if (!data) return { title: "Not Found" }

  // The installed prices are the Rachio service rows Settings edits (`loadSiteFacts`).
  const { rachio } = (await loadSiteFacts()).prices
  const eight = estimateNetCost(data, 8, rachio)
  const isNone = data.rebateType === "none"
  const desc = isNone
    ? `Rachio 3 installed in ${data.name}, CO for $${eight.gross}. EPA WaterSense says a labeled controller can save an average home up to 15,000 gallons of water a year.`
    : eight.isFree
    ? `Rachio 3 installation in ${data.name}, CO with a free-install path through Resource Central. We install it and you claim the rebate.`
    : eight.isUnknown
    ? `Rachio 3 installation in ${data.name}, CO. Installed price $${eight.gross}; the city runs a rebate program. Confirm the amount before booking.`
    : `Rachio 3 installation in ${data.name}, CO. Net cost about $${eight.net} after the city utility rebate. We install it and you claim the rebate.`

  return withShare({
    title: `Rachio Smart Controllers in ${data.name}, CO`,
    description: desc,
    alternates: {
      canonical: `${siteConfig.url}/smart-controllers/${data.slug}`,
    },
  })
}

const CONTROLLER_REVIEWS = reviewsFor("smart-controller", 3)

export default async function SmartControllerCityPage({
  params,
}: {
  params: Promise<{ city: string }>
}) {
  const { city: slug } = await params
  const program = getCityRachio(slug)
  if (!program) notFound()

  const cityMeta = getCityData(slug) // optional, provides soil, restrictions, etc.

  // The installed prices are the Rachio service rows Settings edits (`loadSiteFacts`).
  // Book Online opens the Rachio install through the one booking helper (src/lib/booking-links.ts): /book while APP_BOOKING_LINKS is off.
  const book = await loadBookLinks()
  const { rachio } = (await loadSiteFacts()).prices
  const est8 = estimateNetCost(program, 8, rachio)
  const est16 = estimateNetCost(program, 16, rachio)

  const lastUpdatedISO = new Date().toISOString()
  const lastUpdatedLabel = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })

  const cityFaqs = program.rebateType === "none" ? [
    {
      question: `How much does a Rachio installation cost in ${program.name}, CO?`,
      answer: `Trailhead's installed Rachio 3 price is $${rachio.controller8Zone} for 8 zones or fewer and $${rachio.controller16Zone} for 9 to 16 zones. The price includes the controller, the installation, Wi-Fi setup, zone naming and a walkthrough of the Rachio app.`,
    },
    {
      question: `Does ${program.name} offer a smart-controller rebate?`,
      answer: `${program.freeInstallProgram ? program.shortNote : `${program.name} doesn't currently run a city-administered smart-controller rebate program.`} EPA WaterSense says replacing a clock-based controller with a WaterSense labeled one can save an average home up to 15,000 gallons of water a year.`,
    },
    {
      question: `Why is a smart controller worth it without a rebate?`,
      answer: `A Rachio 3 waters to the weather. It uses live local weather to skip watering before rain or a freeze and adjusts run times by season, so the lawn gets water when it needs it. EPA WaterSense says replacing a clock-based controller with a WaterSense labeled one can save an average home up to 15,000 gallons of water a year.`,
    },
    {
      question: `Can Trailhead install a Rachio at my ${program.name} address?`,
      answer: `We do. We bring the right Rachio 3 model for your zone count, mount it, wire it to your existing valves, set up your Wi-Fi, build your zone schedules and walk you through the app before we leave.`,
    },
  ] : [
    {
      question: `How much does a Rachio cost in ${program.name}, CO after rebates?`,
      answer: est8.isFree
        ? `${program.name} water customers may qualify for a free Rachio 3 install through Resource Central's Slow the Flow program. ${program.freeInstallNote ?? ""} If a paid install fits your timing better, Trailhead's price is $${rachio.controller8Zone} for 8 zones or $${rachio.controller16Zone} for 16 zones, including the controller and the installation.`
        : est8.isUnknown
        ? `Trailhead's installed price is $${rachio.controller8Zone} for an 8-zone Rachio 3 or $${rachio.controller16Zone} for 16-zone. ${program.name} runs a smart-controller rebate program, and the city sets the amount, so confirm the current rebate with ${program.name} before booking. Your net cost is the install price minus that rebate.`
        : `Trailhead's installed price is $${rachio.controller8Zone} for an 8-zone Rachio 3. With ${program.name}'s utility rebate ${program.cashRebate ? `of $${program.cashRebate}` : ""}${program.bonusRebate ? ` plus a $${program.bonusRebate} Slow the Flow bonus` : ""}, your estimated net is approximately $${est8.net}. For 16-zone, net is approximately $${est16.net}. You apply for the rebate directly with the city, and we give you the itemized receipts.`,
    },
    {
      question: `What rebate does ${program.name} offer for a smart sprinkler controller?`,
      answer: program.shortNote,
    },
    {
      question: `Do I have to do anything special to qualify in ${program.name}?`,
      answer:
        program.rebateType === "free-install"
          ? `${program.name}'s free Rachio install runs through Resource Central's Slow the Flow program. Sign up for the 2026 interest list at slowtheflow.resourcecentral.org and complete the eligibility application. Slots fill quickly each season.`
          : program.rebateType === "cash-or-free"
          ? `${program.name} offers two paths. For the cash rebate, buy and install a WaterSense controller, then submit the receipts for credit. For the free install, complete a Slow the Flow evaluation and join the queue for Resource Central's free Rachio install. Take whichever opens up first.`
          : `Buy and install a WaterSense-certified controller (the Rachio 3 qualifies), then submit your application to ${program.name} with the receipt and model number. We give you itemized receipts for the application.`,
    },
    {
      question: `Can Trailhead install a Rachio at my ${program.name} address?`,
      answer: `We do. We bring the right Rachio 3 model for your zone count, mount it, wire it to your existing valves, set up your Wi-Fi, build your zone schedules and walk you through the app before we leave.`,
    },
  ]

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd(cityFaqs)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              {
                name: "Smart Controllers",
                url: `${siteConfig.url}/smart-controllers`,
              },
              {
                name: program.name,
                url: `${siteConfig.url}/smart-controllers/${program.slug}`,
              },
            ])
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Service",
            serviceType: "Rachio Smart Controller Installation",
            provider: { "@id": `${siteConfig.url}/#business` },
            areaServed: {
              "@type": "City",
              name: program.name,
              containedInPlace: { "@type": "State", name: "Colorado" },
            },
            description: `Professional Rachio 3 smart sprinkler controller installation in ${program.name}, CO.`,
            dateModified: lastUpdatedISO,
            offers: {
              "@type": "Offer",
              price: String(est8.net),
              priceCurrency: "USD",
              description: est8.isFree
                ? `Free install path available through Resource Central in ${program.name}`
                : est8.isUnknown
                ? `Trailhead installed price $${rachio.controller8Zone} (8-zone). ${program.name} rebate amount varies, contact city to confirm.`
                : `Estimated net ~$${est8.net} after ${program.name} utility rebate. Rebate processed by the city, not Trailhead.`,
            },
          }),
        }}
      />

      <PageBanner
        title={`Rachio smart controllers in ${program.name}, Colorado`}
        description={`Rachio 3 installed for ${program.name} water customers. ${
          program.rebateType === "none"
            ? `$${est8.gross} for 8 zones, with your watering schedule set up before we leave.`
            : est8.isFree
            ? "Free install path available."
            : est8.isUnknown
            ? `$${est8.gross} for 8 zones. ${program.name} publishes its own rebate amount; confirm it with the city.`
            : `Estimated net cost as low as $${est8.net} after the city utility rebate.`
        }`}
        backgroundImage="/images/rachio-3-controller.jpg"
      />

      {/* HERO COST SUMMARY */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-5xl">
          <div className="text-center mb-10">
            <SectionHeader
              taglineAsEyebrow
              tagline={program.rebateType === "free-install"
                ? "Free install available"
                : program.rebateType === "cash-or-free"
                ? "Cash rebate or free install"
                : program.rebateType === "cash"
                ? `Up to $${(program.cashRebate ?? 0) + (program.bonusRebate ?? 0)} in rebates`
                : "Water savings"}
              title={`Rachio 3, installed in ${program.name}`}
              titleId="rachio-city-heading"
              description={program.shortNote}
            />
            <p className="mt-4 type-site-fine text-muted-foreground">
              <time dateTime={lastUpdatedISO}>Last updated {lastUpdatedLabel}</time>
            </p>
          </div>

          <Grid cols={{ base: 1, md: 2 }} gap="lg" align="stretch" className="max-w-3xl mx-auto">
            <Card className="flex flex-col">
              <CardHeader>
                <p className="type-site-fine font-semibold uppercase tracking-widest text-primary-dark mb-2">
                  8 zones or fewer
                </p>
                <CardTitle>Rachio 3, 8 zones</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <div>
                  {est8.isFree ? (
                    <>
                      <span className="type-site-figure text-foreground">Free path</span>
                      <p className="type-site-small text-success font-semibold mt-1">
                        through Resource Central (limited slots)
                      </p>
                    </>
                  ) : est8.isUnknown ? (
                    <>
                      <span className="type-site-figure text-foreground">${est8.gross}</span>
                      <p className="type-site-small text-muted-foreground mt-1">
                        Trailhead installed price · {program.name} rebate amount varies
                      </p>
                    </>
                  ) : program.rebateType === "none" ? (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="type-site-figure text-foreground">${est8.gross}</span>
                        <span className="text-muted-foreground type-site-small">installed</span>
                      </div>
                      <p className="type-site-small text-muted-foreground mt-1">
                        Includes controller, install, Wi-Fi setup and walkthrough
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-2">
                        <span className="text-muted-foreground type-site-small line-through">
                          ${est8.gross}
                        </span>
                        <span className="type-site-figure text-foreground">
                          ${est8.net}
                        </span>
                      </div>
                      <p className="type-site-small text-success font-semibold mt-1">
                        Estimated after ${est8.rebates} {program.name} rebate
                      </p>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="flex flex-col border-primary/30">
              <CardHeader>
                <p className="type-site-fine font-semibold uppercase tracking-widest text-primary-dark mb-2">
                  9 to 16 zones
                </p>
                <CardTitle>Rachio 3, 16 zones</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <div>
                  {est16.isFree ? (
                    <>
                      <span className="type-site-figure text-foreground">Free path</span>
                      <p className="type-site-small text-success font-semibold mt-1">
                        through Resource Central (limited slots)
                      </p>
                    </>
                  ) : est16.isUnknown ? (
                    <>
                      <span className="type-site-figure text-foreground">${est16.gross}</span>
                      <p className="type-site-small text-muted-foreground mt-1">
                        Trailhead installed price · {program.name} rebate amount varies
                      </p>
                    </>
                  ) : program.rebateType === "none" ? (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="type-site-figure text-foreground">${est16.gross}</span>
                        <span className="text-muted-foreground type-site-small">installed</span>
                      </div>
                      <p className="type-site-small text-muted-foreground mt-1">
                        Includes controller, install, Wi-Fi setup and walkthrough
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-2">
                        <span className="text-muted-foreground type-site-small line-through">
                          ${est16.gross}
                        </span>
                        <span className="type-site-figure text-foreground">
                          ${est16.net}
                        </span>
                      </div>
                      <p className="type-site-small text-success font-semibold mt-1">
                        Estimated after ${est16.rebates} {program.name} rebate
                      </p>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          </Grid>

          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
            <Link href={bookLink(book, "rachio-install")} className={buttonVariants({ size: "lg" })}>
              Book Online
            </Link>
            <Link
              href="/smart-controllers/water-savings-calculator"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              <Calculator className="w-4 h-4" />
              Estimate your water savings
            </Link>
          </div>

          {/* Bulletproof rebate disclaimer — only shown for cities that
              actually offer a rebate. */}
          {program.rebateType !== "none" && (
            <div className="mt-8 max-w-3xl mx-auto rounded-lg border border-border bg-cream p-4 type-site-small text-foreground leading-relaxed">
              <strong>Estimate only.</strong> Your city or utility runs the rebate program. Trailhead does not administer, approve, submit or guarantee any rebate.
              Programs are{" "}
              <strong>first-come, first-served while funds last</strong>,
              and eligibility, amounts and availability can change without notice.
              Please confirm current details with{" "}
              {program.utilityRebateUrl ? (
                <a
                  href={program.utilityRebateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-primary"
                >
                  the {program.name} water rebate program
                </a>
              ) : (
                `the ${program.name} water department`
              )}{" "}
              before booking an install.
            </div>
          )}
        </div>
      </section>

      {/* WHY RACHIO IN YOUR CITY */}
      <section className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-4xl">
          <SectionHeader title={`Why a Rachio makes sense in ${program.name}`} align="left" className="mb-6" />
          <div className="max-w-none text-muted-foreground leading-relaxed flex flex-col gap-4">
            <p>
              <strong className="text-foreground">{program.name} water context.</strong>{" "}
              {cityMeta?.cityNote ??
                `${program.name} is part of the Northern Colorado Front Range, where dry summers and clay soils make an efficient system the best way to save water outdoors.`}
            </p>
            <p>
              <strong className="text-foreground">What a smart controller does.</strong>{" "}
              A Rachio 3 replaces your timer with a Wi-Fi controller you run from your phone. It uses live local weather to skip watering before rain or a freeze and adjusts run times across the season, so May gets a May schedule and July gets a July one. EPA WaterSense says replacing a clock-based controller with a WaterSense labeled one can save an average home up to 15,000 gallons of water a year.
            </p>
            {cityMeta?.soilType && (
              <p>
                <strong className="text-foreground">{program.name} soil note.</strong>{" "}
                {cityMeta.soilType}
              </p>
            )}
            <p>
              <strong className="text-foreground">How we install it.</strong>{" "}
              We bring the right Rachio 3 model for your zone count, mount it, connect it to the valve wiring your old controller already uses, set up the app on your phone and program your zones with you before we leave.
            </p>
          </div>
        </div>
      </section>

      {/* REBATE OR WATER-SAVINGS PITCH */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-4xl">
          {program.rebateType === "none" ? (
            <>
              <SectionHeader title={`Why a Rachio is worth it in ${program.name}`} align="left" className="mb-6" />
              <Card className="mb-6">
                <CardContent className="p-5">
                  <p className="type-site-figure text-foreground">Up to 15,000 gallons a year</p>
                  <p className="type-site-small text-muted-foreground mt-1">
                    What an average home can save by replacing a clock-based controller with a WaterSense labeled one (EPA WaterSense)
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6 flex flex-col gap-3 text-muted-foreground leading-relaxed">
                  <p>
                    {program.freeInstallProgram ? program.shortNote : `${program.name} doesn't run a smart-controller rebate.`} A Rachio waters each month to that month&apos;s weather, so May gets a May schedule.
                  </p>
                  <p className="pt-2">
                    <Link
                      href="/smart-controllers/water-savings-calculator"
                      className="text-primary-dark font-semibold hover:underline"
                    >
                      Estimate your savings
                    </Link>
                  </p>
                </CardContent>
              </Card>
            </>
          ) : (
            <>
              <SectionHeader title={`How to claim your ${program.name} rebate`} align="left" className="mb-6" />
              {/* The city's own rebate page is linked in the estimate note under the price cards. */}
              <StepList
                steps={[
                  {
                    title: "Book your install",
                    body: `We install the Rachio 3 at your ${program.name} address.`,
                  },
                  {
                    title: "We give you itemized receipts",
                    body: `Make, model, serial number, install date and total, which is what ${program.name}'s rebate program asks for.`,
                  },
                  {
                    title: "You apply for the rebate directly with the city",
                    body: `${
                      program.utilityRebateUrl
                        ? `Submit your application and receipts through the ${program.name} water rebate program.`
                        : `Submit your application and receipts to the ${program.name} water rebate program.`
                    } The city reviews the application and pays the rebate.`,
                  },
                ]}
              />

              {program.bonusCondition && (
                <Card className="mt-6 border-primary/30 bg-primary/5">
                  <CardContent className="p-6">
                    <p className="text-foreground font-semibold mb-2">
                      Bonus rebate available
                    </p>
                    <p className="text-muted-foreground leading-relaxed">
                      {program.bonusCondition}
                    </p>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </section>

      {/* OTHER CITIES */}
      <section className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-4xl">
          <SectionHeader title="Rachio install in another city?" className="mb-6" />
          <div className="flex flex-wrap justify-center gap-3">
            {CITY_RACHIO.filter((c) => c.slug !== program.slug).map((c) => (
              <Link
                key={c.slug}
                href={`/smart-controllers/${c.slug}`}
                className={cn(buttonVariants({ variant: "outline" }), "max-md:h-11")}
              >
                <MapPin className="w-4 h-4" />
                {c.name}, CO
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Reviews sit directly above the FAQ on every interior page. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(CONTROLLER_REVIEWS)) }} />
      <Testimonials
        reviews={CONTROLLER_REVIEWS}
        heading="What homeowners say about their smart controller"
        description="Google reviews from customers who had a smart controller installed."
        bg="background"
        headingId="controller-reviews"
      />

      {/* FAQ */}
      <section className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title={`Rachio questions for ${program.name}`} titleId="rachio-city-faq" className="mb-10" />
          <FaqList faqs={cityFaqs} itemBg="background" />
        </div>
      </section>


      <CTAStrip page="/smart-controllers" />
    </>
  )
}
