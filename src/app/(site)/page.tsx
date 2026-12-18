import { Hero } from "@/components/sections/Hero"
import { TrustStrip } from "@/components/sections/TrustStrip"
import { ProblemTiles } from "@/components/sections/ProblemTiles"
import { InstallationBand } from "@/components/sections/InstallationBand"
import { SeasonPassSection } from "@/components/sections/SeasonPassSection"
import { OwnerSection } from "@/components/sections/OwnerSection"
import { Testimonials } from "@/components/sections/Testimonials"
import { ServiceAreaSection } from "@/components/sections/ServiceAreaSection"
import { HomeFAQ, homeFaqs } from "@/components/sections/HomeFAQ"
import { loadSiteFacts } from "@/lib/site/facts"
import { CTAStrip } from "@/components/sections/CTAStrip"
import {
  serviceJsonLd,
  personJsonLd,
  reviewsJsonLd,
  faqJsonLd,
} from "@/lib/seo"
import { pickReviews } from "@/lib/reviews"

// Nine reviews in a carousel, three to a row on desktop, ordered so the first
// row answers what a first-time caller worries about: is it safe to have him
// in the yard, does he actually fix it, is the price fair. One-liners are
// left out. Schema is emitted for exactly these nine because Google expects
// review markup to match what a visitor can see on the page.
const HOME_REVIEWS = pickReviews(
  "Alexandra Nicole",
  "Aaron Connors",
  "Lori Ginn",
  "Daniel Cooperider",
  "Joanna Toy",
  "Reesa Rennecker",
  "Jeremy Hampton",
  "Karthik Ramadas",
  "Ed K",
)

// Re-rendered once a day so the seasonal hero reads the calendar and the prices follow the service rows Settings edits (`loadSiteFacts`).
export const revalidate = 86400

export default async function HomePage() {
  const { prices, company } = await loadSiteFacts()
  const faqs = homeFaqs(prices, company)
  // Single JSON-LD @graph payload combining:
  //  - 4 individual Service entities (installation / repair / blowout / turn-on)
  //  - Person schema for Ryan (E-E-A-T)
  //  - Review schema for the reviews actually shown on this page
  //  - FAQ schema for the homepage FAQ
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      ...serviceJsonLd(prices),
      personJsonLd(),
      ...reviewsJsonLd(HOME_REVIEWS),
      faqJsonLd(faqs),
    ],
  }

  // Every section has one job the others don't:
  //   Hero          the promise, and two doors (book / installation quote)
  //   TrustStrip    the four things a stranger checks before calling
  //   ProblemTiles  find your service, with its price; the site's map
  //   Installation  the highest-ticket service and the biggest search gap
  //   SeasonPass    the recurring product
  //   Owner         who is accountable
  //   Testimonials  proof, one review per core service
  //   ServiceArea   the six city pages, linked from the page with authority
  //   FAQ           the questions Google already shows under our result
  //   CTAStrip      book
  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
      />
      <Hero />
      <TrustStrip />
      <ProblemTiles />
      <InstallationBand />
      <SeasonPassSection visits={prices.passVisits} />
      <OwnerSection />
      <Testimonials
        reviews={HOME_REVIEWS}
        heading="What homeowners say"
        description="5.0 on Google. Every review is public on our Google Business Profile."
        bg="cream"
      />
      <ServiceAreaSection />
      <HomeFAQ faqs={faqs} />
      <CTAStrip />
    </main>
  )
}
