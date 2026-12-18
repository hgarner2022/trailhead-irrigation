import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { Sun, Search, Snowflake, ArrowRight } from "lucide-react"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { PassReservedNotice } from "@/components/sections/PassReservedNotice"
import { SeasonPassCalculator } from "@/components/sections/SeasonPassCalculator"
import { FaqList, type FaqItem } from "@/components/sections/FaqList"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { breadcrumbJsonLd, faqJsonLd, siteConfig, reviewsJsonLd } from "@/lib/seo"
import { Testimonials } from "@/components/sections/Testimonials"
import { reviewsFor } from "@/lib/reviews"
import { checkoutEnabled } from "@/lib/flags"
import { seasonPassTable } from "@/lib/season-pass"
import { type Prices } from "@/lib/catalogue/prices"
import { loadSiteFacts } from "@/lib/site/facts"
import { bookLink } from "@/lib/booking-links"
import { loadBookLinks } from "@/lib/site/book-links"

// Every price is the turn-on, inspection and blowout rows Settings edits (`loadSiteFacts`), the same the checkout charges; revalidated daily.
export const revalidate = 86400

export async function generateMetadata(): Promise<Metadata> {
  const p = (await loadSiteFacts()).prices
  return {
    title: "Sprinkler Season Pass: Turn-On and Blowout, Erie CO",
    description: `Spring turn-on and fall blowout on one schedule, from $${p.seasonPassFrom} for up to 6 zones, with a July inspection if you want it. You pick your days when you reserve. You pay after each visit.`,
    alternates: { canonical: `${siteConfig.url}/season-pass` },
  }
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
    answer: `From $${p.seasonPassFrom} per season for up to 6 zones: the spring turn-on is $${p.turnOn.price} and the fall blowout is $${p.blowout.price}, each billed after the visit. A mid-season inspection in July can be added for $${p.inspectionFrom}. Each zone beyond the included count adds $${p.turnOn.extraZonePrice} per visit.`,
  },
  {
    question: "What are the benefits of the Season Pass?",
    answer:
      "You pick both days when you reserve, and one card covers every visit. We schedule your visits every season, so you never have to remember, and you get priority scheduling for repairs.",
  },
  {
    question: "When do I pay?",
    answer:
      "After each visit. We keep a card on file and charge it once the visit is done.",
  },
  {
    question: "What if a repair is needed during a visit?",
    answer:
      "Small fixes such as a head adjustment or a nozzle are taken care of during the visit where we can. Anything larger is quoted before work starts, at the same repair rates as any other customer, and the trip is already covered by your pass visit.",
  },
  {
    question: "Can I cancel?",
    answer:
      "Yes, any time. You're only charged after a visit is done, so cancelling simply takes the remaining visits off the calendar.",
  },
  {
    question: "What is the mid-season inspection, and do I need it?",
    answer:
      "In July we run every zone and look for coverage gaps, clogged nozzles and zones that run long. We adjust what we find. The July inspection is an add-on. Add it at checkout, or later by replying to any of our emails. You pay after the visit, like the others.",
    relatedLink: { href: "/sprinkler-tune-up", label: "What the inspection and tune-up covers" },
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
  const reserve = bookLink(await loadBookLinks(), "season-pass", { today: checkoutEnabled() ? "/season-pass/checkout" : "/contact" })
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
            description: `Up to 6 zones; $${p.turnOn.extraZonePrice} per additional zone per visit`,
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
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-16 items-center">
            <div className="flex flex-col gap-5 text-white">
              <p className="order-first text-xs font-semibold uppercase tracking-widest text-primary-light">Season Pass</p>
              <h1 className="font-sans text-lg md:text-xl font-semibold text-white/95 leading-snug max-w-xl" style={{ letterSpacing: 0 }}>
                Sprinkler Season Pass in Erie, CO: spring turn-on and fall blowout on one schedule we keep for you, with a July inspection if you want it.
              </h1>
              <p className="order-first font-display text-5xl sm:text-6xl md:text-7xl font-bold leading-[0.95]">
                Less time in the yard.<br />More time on the trail.
              </p>
              <p className="text-base text-white/80 max-w-xl">
                Pass customers pick their October blowout date when they reserve, ahead of the busy weeks before the first freeze. We keep the schedule for you, and you pay after each visit.
              </p>
            </div>
            <SeasonPassCalculator ctaHref={reserve} carryZones={reserve !== "/contact"} ctaLabel="Reserve my season" visits={p.passVisits} />
          </div>
        </div>
      </section>

      {/* The two visits and the add-on */}
      <section className="bg-background section-padding-y" aria-labelledby="visits-heading">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader
            tagline="What's included"
            taglineAsEyebrow
            title="Two visits, and a July inspection if you want it"
            titleId="visits-heading"
            align="left"
          />
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {p.passVisits.map((v, i) => {
              const Icon = VISIT_ICONS[i]
              return (
                <li key={v.key} className="flex flex-col gap-4 rounded-lg border border-border bg-cream p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-primary text-primary">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    {v.key !== "inspection" && <span className="font-display text-4xl font-bold text-border">{v.key === "blowout" ? 2 : 1}</span>}
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{v.key === "inspection" ? `${v.when} · Optional add-on` : v.when}</p>
                    <h3 className="font-display text-2xl font-semibold text-navy mt-1">{v.name}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">{VISIT_DETAILS[i]}</p>
                  <p className="mt-auto text-sm font-semibold text-primary-dark tabular-nums">
                    ${v.base} up to {v.includedZones} zones, +${v.extraZonePrice} per zone beyond
                  </p>
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      {/* Price table */}
      <section className="bg-navy text-white section-padding-y" aria-labelledby="table-heading">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-10 lg:gap-16 items-start">
            <div className="flex flex-col gap-5">
              <SectionHeader
                tagline="Pricing"
                taglineAsEyebrow
                title="What it costs, by zone count"
                titleId="table-heading"
                description="Each visit is charged after it's done, at the price in this table. Pick your zone count in the card above for your exact total. Not sure how many zones you have? Count the stations on your controller, or we'll count them on the first visit."
                align="left"
                tone="dark"
              />
              <Link href="/pricing" className="inline-flex items-center gap-1 text-sm font-semibold text-primary-light hover:text-white transition-colors w-fit">
                All service pricing <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="overflow-x-auto rounded-lg bg-white text-foreground">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-muted-foreground bg-stone">
                    <th scope="col" className="px-4 py-3">Zones</th>
                    <th scope="col" className="px-4 py-3">Turn-on</th>
                    <th scope="col" className="px-4 py-3">Blowout</th>
                    <th scope="col" className="px-4 py-3">Season Pass</th>
                    <th scope="col" className="px-4 py-3">With July inspection</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {seasonPassTable(p.passVisits).map((row) => (
                    <tr key={row.zones} className="border-t border-border">
                      <th scope="row" className="px-4 py-3 font-medium text-foreground text-left">
                        {row.zones === 6 ? "Up to 6" : row.zones}
                      </th>
                      <td className="px-4 py-3">${row.turnOn}</td>
                      <td className="px-4 py-3">${row.blowout}</td>
                      <td className="px-4 py-3 font-display text-lg font-semibold text-navy">${row.total}</td>
                      <td className="px-4 py-3">${row.totalWithInspection}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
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

      <CTAStrip />
    </>
  )
}
