import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageBanner } from "@/components/sections/PageBanner"
import { SeasonalPill } from "@/components/sections/SeasonalPill"
import { CityLocalSign } from "@/components/sections/CityLocalSign"
import { CityNeighborhoods } from "@/components/sections/CityNeighborhoods"
import { CityServiceNotes } from "@/components/sections/CityServiceNotes"
import { Testimonials } from "@/components/sections/Testimonials"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { pickReviews, reviewsFor } from "@/lib/reviews"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { breadcrumbJsonLd, faqJsonLd, reviewsJsonLd, siteConfig } from "@/lib/seo"
import { FaqList } from "@/components/sections/FaqList"
import { CITY_DATA, cityFaqs, getCityData } from "@/lib/city-data"
import { loadSiteFacts } from "@/lib/site/facts"
import { seasonProp } from "@/lib/site/season-phase"
import { bookLink } from "@/lib/booking-links"
import { loadBookLinks } from "@/lib/site/book-links"

export function generateStaticParams() {
  return CITY_DATA.map((city) => ({ city: city.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>
}): Promise<Metadata> {
  const { city } = await params
  const data = getCityData(city)
  if (!data) return { title: "Not Found" }
  return {
    title: `Sprinkler Repair & Service in ${data.name}, CO`,
    description: `Sprinkler repair, spring turn-ons, fall blowouts and new systems in ${data.name}, CO. ${data.name}'s watering days, backflow deadline and rebates in one place, plus reviews from local homeowners. Book online or call Ryan.`,
    alternates: { canonical: `${siteConfig.url}/services/${data.slug}` },
  }
}


export default async function CityPage({
  params,
}: {
  params: Promise<{ city: string }>
}) {
  const { city } = await params
  const data = getCityData(city)
  if (!data) notFound()
  // The answers that state a price read the service rows Settings edits (`loadSiteFacts`).
  const { prices, season } = await loadSiteFacts()
  const faqs = cityFaqs(data, prices)
  const g = data.guide
  // Reviews from customers in this town when we have them (matched to Jobber
  // job addresses), otherwise recent repair reviews from across the area.
  const localReviews = g?.reviewAuthors?.length ? pickReviews(...g.reviewAuthors) : []
  const cityReviews = localReviews.length > 0 ? localReviews : reviewsFor("repair", 3)
  const reviewsAreLocal = localReviews.length > 0


  // Build a stable "last updated" timestamp at build time. Surfaced visibly
  // and in the JSON-LD `dateModified` so AI engines treat the page as fresh.
  const lastUpdatedISO = new Date().toISOString()

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Services", url: `${siteConfig.url}/services` },
              { name: data.name, url: `${siteConfig.url}/services/${data.slug}` },
            ])
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd(faqs)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Service",
            serviceType: "Sprinkler Company",
            provider: { "@id": `${siteConfig.url}/#business` },
            areaServed: {
              "@type": "City",
              name: data.name,
              containedInPlace: { "@type": "State", name: "Colorado" },
            },
            description: `Sprinkler installation, repair, winterization and spring turn-on in ${data.name}, CO.`,
            dateModified: lastUpdatedISO,
          }),
        }}
      />

      <PageBanner
        title={`Sprinkler service in ${data.name}, Colorado`}
        description={`Repairs, spring turn-ons, fall blowouts and new systems for ${data.name} yards.`}
      >
        <SeasonalPill onDark turnOnHref={bookLink(await loadBookLinks(), "spring-turn-on")} {...seasonProp(season)} />
      </PageBanner>
      {/* Watering rules, backflow, provider, rebate */}
      <CityLocalSign data={data} />

      {g?.ryanNote && g.neighborhoods && (
        <CityNeighborhoods
          name={data.name}
          note={g.ryanNote}
          neighborhoods={g.neighborhoods}
          image={g.placeImage}
          alt={g.placeAlt ?? `${data.name}, Colorado`}
        />
      )}

      {/* One local line per service, linking to the service page */}
      <CityServiceNotes
        name={data.name}
        notes={{
          ...(data.winterNote ? { "/sprinkler-blowout": data.winterNote } : {}),
          ...(g?.serviceNotes ?? {}),
        }}
      />

      {/* Where we work here: Ryan, the neighborhoods, a photo from the town */}

      {/* Reviews from customers in this town */}
      {cityReviews.length > 0 && (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(cityReviews)) }} />
          <Testimonials
            reviews={cityReviews}
            heading={reviewsAreLocal ? `What ${data.name} homeowners say` : "What homeowners say"}
            description={reviewsAreLocal ? "Google reviews from customers in this town." : "Google reviews from customers across the Front Range."}
            bg="cream"
            headingId="city-reviews"
          />
        </>
      )}

      {/* FAQ, worded the way people here search */}
      <section className="bg-background section-padding-y" aria-labelledby={`faq-${data.slug}`}>
        <div className="container-padding-x mx-auto max-w-3xl flex flex-col gap-10">
          <SectionHeader title={`${data.name} sprinkler questions`} titleId={`faq-${data.slug}`} />
          <FaqList faqs={faqs} itemBg="cream" />
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
