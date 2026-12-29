import type { Metadata } from "next"
import { PageBanner } from "@/components/sections/PageBanner"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { siteConfig, breadcrumbJsonLd, faqJsonLd, reviewsJsonLd, withShare } from "@/lib/seo"
import { FaqList } from "@/components/sections/FaqList"
import { CalculatorClient } from "./calculator-client"
import { loadSiteFacts } from "@/lib/site/facts"
import { bookLink } from "@/lib/booking-links"
import { loadBookLinks } from "@/lib/site/book-links"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { StepList } from "@/components/sections/StepList"
import { Testimonials } from "@/components/sections/Testimonials"
import { reviewsFor } from "@/lib/reviews"

export const metadata: Metadata = withShare({
  title: "Rachio Water Savings Calculator",
  description:
    "Estimate how much water and money a Rachio 3 smart controller could save on your lawn each year. Based on EPA WaterSense averages.",
  alternates: {
    canonical: `${siteConfig.url}/smart-controllers/water-savings-calculator`,
  },
})

const CALCULATOR_FAQS = [
  {
    question: "How does the water savings calculator work?",
    answer:
      "It multiplies your lawn size by an industry-average watering figure (about 0.62 gallons per square foot per week for cool-season turf in semi-arid climates, per EPA WaterSense) and a typical 26-week Northern Colorado watering season, then applies a 20 percent reduction, the lower end of EPA WaterSense's published range for smart controllers. The dollar estimate uses a mid-tier Front Range water rate.",
  },
  {
    question: "Are these Rachio's published numbers?",
    answer:
      "The percentages and gallon figures here are general industry averages from EPA WaterSense and Cooperative Extension data, not from Rachio's own marketing. The Rachio 3 is WaterSense certified, so it falls within this range, and Trailhead doesn't cite any Rachio-specific savings claims.",
  },
  {
    question: "How accurate is this for my specific home?",
    answer:
      "Treat it as a rough estimate. Actual savings depend on your lawn size, soil, slope, sun, plant mix, current watering schedule, your utility's pricing tiers and how much your old controller was watering. Two homes with identical lawns can see very different savings.",
  },
  {
    question: "Where do the water rate numbers come from?",
    answer:
      "The calculator uses about $0.008 per gallon, a rough mid-tier residential rate across Northern Colorado cities in 2026. Actual rates vary by city, tier, season and whether your water is billed through an HOA. Your last summer water bill has your real per-gallon rate if you want to refine the estimate.",
  },
]

const CONTROLLER_REVIEWS = reviewsFor("smart-controller", 3)

export default async function WaterSavingsCalculatorPage() {
  // The installed prices are the Rachio service rows Settings edits (`loadSiteFacts`).
  const { rachio } = (await loadSiteFacts()).prices
  // The result's Book Online opens the Rachio install through the one booking helper (src/lib/booking-links.ts): /book while APP_BOOKING_LINKS is off.
  const book = await loadBookLinks()
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd(CALCULATOR_FAQS)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Smart Controllers", url: `${siteConfig.url}/smart-controllers` },
              {
                name: "Water Savings Calculator",
                url: `${siteConfig.url}/smart-controllers/water-savings-calculator`,
              },
            ])
          ),
        }}
      />

      <PageBanner
        title="Rachio water savings calculator"
        description="Estimate the water and money a smart controller could save on your lawn, using EPA WaterSense averages. It is an estimate, not a guarantee."
      />

      <CalculatorClient rachio={rachio} bookHref={bookLink(book, "rachio-install")} />

      {/* HOW IT WORKS */}
      <section className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="What this calculator estimates" className="mb-6" />
          <StepList
            steps={[
              {
                title: "Lawn size to baseline water use",
                body: "EPA WaterSense uses an average of 0.62 gallons per square foot per week during the watering season for cool-season turf in semi-arid climates like the Front Range.",
              },
              {
                title: "Watering season to annual gallons",
                body: "Northern Colorado's irrigation season runs roughly mid-April through mid-October, about 26 weeks.",
              },
              {
                title: "Smart-controller reduction to savings",
                body: "EPA WaterSense's published range for weather-based smart controllers is roughly 15 to 30 percent. The calculator applies 20 percent, near the low end, to keep the estimate conservative. It is a general WaterSense figure, not a number Rachio publishes.",
              },
              {
                title: "Local water rate to dollars",
                body: "We apply about $0.008 per gallon, a rough mid-tier residential rate across Front Range cities in 2026. Your rate may differ.",
              },
            ]}
          />
          <p className="mt-6 type-site-fine text-muted-foreground italic">
            Sources: EPA WaterSense Outdoor Water Use Statistics and smart-controller efficiency range, average 2026 Northern Colorado residential water rates. Not pulled from Rachio&apos;s own marketing data.
          </p>
        </div>
      </section>

      {/* Reviews sit directly above the FAQ on every interior page. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(CONTROLLER_REVIEWS)) }} />
      <Testimonials
        reviews={CONTROLLER_REVIEWS}
        heading="What smart controller customers say"
        description="Google reviews from homeowners running a controller we installed."
        bg="background"
        headingId="controller-reviews"
      />

      {/* FAQ */}
      <section className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="Calculator questions" titleId="calculator-faq" className="mb-10" />
          <FaqList faqs={CALCULATOR_FAQS} itemBg="background" />
        </div>
      </section>

      <CTAStrip page="/smart-controllers/water-savings-calculator" />
    </>
  )
}
