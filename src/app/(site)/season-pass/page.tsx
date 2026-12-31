import { Grid } from "@/components/ui/grid"
import { SplitAside } from "@/components/sections/SplitAside"
import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { Sun, Search, Snowflake, ArrowRight } from "lucide-react"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { PassReservedNotice } from "@/components/sections/PassReservedNotice"
import { SeasonPassCalculator } from "@/components/sections/SeasonPassCalculator"
import { FaqList, type FaqItem } from "@/components/sections/FaqList"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { cn } from "@/lib/utils"
import { TAP_44 } from "@/components/sections/tap-target"
import { breadcrumbJsonLd, faqJsonLd, siteConfig, reviewsJsonLd, withShare } from "@/lib/seo"
import { Testimonials } from "@/components/sections/Testimonials"
import { reviewsFor } from "@/lib/reviews"
import { seasonPassTable } from "@/lib/season-pass"
import { zoneRuleWords, type Prices } from "@/lib/catalogue/prices"
import { loadSiteFacts } from "@/lib/site/facts"
import { carriesZones, loadBookLinks, seasonPassLink } from "@/lib/site/book-links"

// Every price is the turn-on, inspection and blowout rows Settings edits (`loadSiteFacts`), the same the checkout charges; revalidated daily.
export const revalidate = 86400

export async function generateMetadata(): Promise<Metadata> {
  const p = (await loadSiteFacts()).prices
  return withShare({
    title: "Sprinkler Season Pass: Turn-On and Blowout, Erie CO",
    description: `Spring turn-on and fall blowout on one schedule, from $${p.seasonPassFrom} for up to 6 zones, with a mid-season inspection if you want it. You pick your days when you reserve.`,
    alternates: { canonical: `${siteConfig.url}/season-pass` },
  })
}

const VISIT_ICONS = [Sun, Search, Snowflake]
const VISIT_DETAILS = [
  "We bring the system up slowly, run every zone, adjust the heads, check for leaks and program the controller for spring.",
  "A mid-season check of the whole system, with heads adjusted. We walk you through what we found and help you plan what's next.",
  "Every zone blown clear with compressed air before the first hard freeze, on the date you pick when you reserve.",
]

const faqs = (p: Prices): FaqItem[] => [
  {
    question: "How much is the Trailhead Season Pass?",
    answer: `From $${p.seasonPassFrom} per season for up to 6 zones: the spring turn-on is ${zoneRuleWords(p.turnOn)}, and the fall blowout is ${zoneRuleWords(p.blowout)}, each billed after the visit. A mid-season inspection in July can be added for $${p.inspectionFrom}.`,
  },
  {
    question: "What are the benefits of the Season Pass?",
    answer:
      "You pick both days when you reserve, and one card covers every visit. We schedule your visits every season, so you never have to remember, and you get priority scheduling for repairs.",
  },
  {
    question: "When do I pay?",
    answer:
      "After each visit. We keep a card on file and charge it once the visit is complete.",
  },
  {
    question: "What if a repair is needed during a visit?",
    answer:
      "Small fixes such as a head adjustment or a nozzle are taken care of during the visit where we can. Anything larger is quoted before work starts, at the same repair rates as any other customer, and the trip is already covered by your pass visit.",
  },
  {
    question: "Can I cancel?",
    answer:
      "Yes, any time. You're only charged after a visit is complete, so cancelling simply takes the remaining visits off the calendar.",
  },
  {
    question: "What is the mid-season inspection, and do I need it?",
    answer:
      "In July we run every zone and look for coverage gaps, clogged nozzles and zones that run long. We adjust what we find. The mid-season inspection is an add-on. Add it at checkout. You pay after the visit, like the others.",
    relatedLink: { href: "/sprinkler-tune-up", label: "What the mid-season inspection covers" },
  },
  {
    question: "Which cities can get the Season Pass?",
    answer:
      "Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield, at the same price.",
  },
]

const PASS_REVIEWS = reviewsFor("value", 3)

export default async function SeasonPassPage() {
  const p = (await loadSiteFacts()).prices
  // The card's button, through the one booking helper (src/lib/booking-links.ts): today the checkout (SEASON_PASS_CHECKOUT) or /contact; with
  // APP_BOOKING_LINKS on, the booking form's Season Pass. The checkout and the form open on the zones chosen; /contact does not take them.
  const reserve = seasonPassLink(await loadBookLinks())
  const FAQS = faqs(p)
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbJsonLd([
        { name: "Home", url: siteConfig.url },
        { name: "Season Pass", url: `${siteConfig.url}/season-pass` },
      ]),
      {
        "@type": "Service",
        "@id": `${siteConfig.url}/season-pass#service`,
        name: "Sprinkler Season Pass",
        serviceType: "Seasonal sprinkler maintenance plan",
        description:
          "Two sprinkler visits a year on one schedule, the spring turn-on and system check and the fall blowout and winterization with a reserved date, with a mid-season inspection and tune-up as an optional add-on.",
        provider: { "@id": `${siteConfig.url}/#business` },
        areaServed: siteConfig.serviceArea.map((name) => ({ "@type": "Place", name })),
        offers: {
          "@type": "Offer",
          priceCurrency: "USD",
          price: p.seasonPassFrom,
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: p.seasonPassFrom,
            priceCurrency: "USD",
            description: `Spring turn-on ${zoneRuleWords(p.turnOn)}; fall blowout ${zoneRuleWords(p.blowout)}`,
          },
          url: `${siteConfig.url}/season-pass`,
          availability: "https://schema.org/InStock",
        },
      },
      faqJsonLd(FAQS),
    ],
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <PassReservedNotice />

      {/* Hero: same treatment as the homepage, with the calculator card in
          the frame so the price and the action are the first thing seen. */}
      <section className="relative" aria-labelledby="pass-heading">
        <Image
          src="/images/sprinkler-golden-hour.jpg"
          alt="Sprinkler running at sunset beside a boardwalk"
          fill
          priority
          sizes="100vw"
          quality={80}
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-charcoal/90 via-charcoal/70 to-charcoal/40" aria-hidden="true" />
        <div className="relative container-padding-x mx-auto max-w-7xl pt-20 pb-14 md:pt-28 md:pb-20">
          <SplitAside align="center">
            <div className="flex flex-col gap-5 text-white">
              <p className="order-first type-site-fine font-semibold uppercase tracking-widest text-primary-light">Season Pass</p>
              <h1 className="font-sans type-site-large md:type-site-xl font-semibold text-white/95 leading-snug max-w-xl" style={{ letterSpacing: 0 }}>
                Sprinkler Season Pass in Erie, CO: spring turn-on and fall blowout on one schedule we keep for you, with a mid-season inspection if you want it.
              </h1>
              <p className="order-first type-site-hero">
                Less time in the yard.<br />More time on the trail.
              </p>
              <p className="type-site-body text-white/80 max-w-xl">
                Pass customers pick their October blowout date when they reserve, ahead of the busy weeks before the first freeze. We keep the schedule for you, and you pay after each visit.
              </p>
            </div>
            <SeasonPassCalculator ctaHref={reserve} carryZones={carriesZones(reserve)} ctaLabel="Get a Season Pass" visits={p.passVisits} />
          </SplitAside>
        </div>
      </section>

      {/* The two visits and the add-on */}
      <section className="bg-background section-padding-y" aria-labelledby="visits-heading">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader
            tagline="What's included"
            taglineAsEyebrow
            title="Two visits, and a mid-season inspection if you want it"
            titleId="visits-heading"
            align="left"
          />
          <Grid as="ol" cols={{ base: 1, md: 3 }} gap="lg" align="stretch">
            {p.passVisits.map((v, i) => {
              const Icon = VISIT_ICONS[i]
              return (
                <li key={v.key} className="flex flex-col gap-4 rounded-lg border border-border bg-cream p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-primary text-primary-dark">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    {v.key !== "inspection" && <span className="type-site-stat text-border">{v.key === "blowout" ? 2 : 1}</span>}
                  </div>
                  <div>
                    <p className="type-site-fine font-semibold uppercase tracking-widest text-muted-foreground">{v.key === "inspection" ? `${v.when} · Optional add-on` : v.when}</p>
                    <h3 className="type-site-card text-navy mt-1">{v.name}</h3>
                  </div>
                  <p className="type-site-small text-muted-foreground leading-relaxed">{VISIT_DETAILS[i]}</p>
                  <p className="mt-auto type-site-small font-semibold text-primary-dark tabular-nums">
                    ${v.base} up to {v.includedZones} zones, then ${v.extraZonePrice} a zone
                  </p>
                </li>
              )
            })}
          </Grid>
        </div>
      </section>

      {/* Price table */}
      <section className="bg-navy text-white section-padding-y" aria-labelledby="table-heading">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitAside wide="second" align="start">
            <div className="flex flex-col gap-5">
              <SectionHeader
                tagline="Pricing"
                taglineAsEyebrow
                title="What it costs, by zone count"
                titleId="table-heading"
                description="Each visit is charged after it's complete, at the price in this table. Pick your zone count in the card above for your exact total. Not sure how many zones you have? Count the stations on your controller, or we'll count them on the first visit."
                align="left"
                tone="dark"
              />
              <Link href="/pricing" className={cn(TAP_44, "inline-flex items-center gap-1 type-site-small font-semibold text-primary-light hover:text-white transition-colors w-fit")}>
                All service pricing <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="overflow-x-auto rounded-lg bg-white text-foreground">
              <table className="w-full type-site-small">
                <thead>
                  <tr className="text-left type-site-fine uppercase tracking-wider text-muted-foreground bg-stone">
                    <th scope="col" className="px-4 py-3">Zones</th>
                    <th scope="col" className="px-4 py-3">Turn-on</th>
                    <th scope="col" className="px-4 py-3">Blowout</th>
                    <th scope="col" className="px-4 py-3">Season Pass</th>
                    <th scope="col" className="px-4 py-3">With mid-season inspection</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {seasonPassTable(p.passVisits).map((row) => (
                    <tr key={row.zones} className="border-t border-border">
                      <th scope="row" className="px-4 py-3 font-semibold text-foreground text-left">
                        {row.zones === 6 ? "Up to 6" : row.zones}
                      </th>
                      <td className="px-4 py-3">${row.turnOn}</td>
                      <td className="px-4 py-3">${row.blowout}</td>
                      <td className="px-4 py-3 font-display type-site-large font-semibold text-navy">${row.total}</td>
                      <td className="px-4 py-3">${row.totalWithInspection}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SplitAside>
        </div>
      </section>

      {/* Reviews sit directly above the FAQ on every interior page. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(PASS_REVIEWS)) }} />
      <Testimonials
        reviews={PASS_REVIEWS}
        heading="What homeowners say about their seasonal visits"
        description="Google reviews from customers who booked a turn-on or a blowout."
        bg="cream"
        headingId="pass-reviews"
      />

      <section className="bg-background section-padding-y" aria-labelledby="pass-faq-heading">
        <div className="container-padding-x mx-auto max-w-3xl flex flex-col gap-10">
          <SectionHeader title="Season Pass questions" titleId="pass-faq-heading" />
          <FaqList faqs={FAQS} itemBg="cream" />
        </div>
      </section>

      <CTAStrip page="/season-pass" />
    </>
  )
}
