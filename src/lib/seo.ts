import type { Metadata } from "next"
import { DEFAULT_COMPANY_DETAILS, type Company } from "@/lib/settings/company"
import { DEFAULT_REVIEW_COUNT } from "@/lib/settings/reviews"
import { DEFAULT_PRICES, dollars, zoneRuleWords, type Prices } from "@/lib/catalogue/prices"

const SITE_URL = "https://www.trailheadirrigation.com"

// Public profiles used as `sameAs` authority signals for SEO + AI citation.
// TODO: Add Instagram, Angi, BBB URLs as they're created.
const SAME_AS_PROFILES = [
  // Google Business Profile (Trailhead Lawn & Irrigation LLC, Erie, CO)
  "https://share.google/TylDvEow1tcqEBYHY",
  // Yelp Business Listing
  "https://www.yelp.com/biz/trailhead-lawn-and-irrigation-erie",
  // Nextdoor Business Page
  "https://nextdoor.com/page/trailhead-irrigation-erie-co",
  // Facebook Page
  "https://www.facebook.com/profile.php?id=61589563052470",
]

/** The public Google Business Profile, linked wherever reviews are shown so a visitor can verify them. */
export const GOOGLE_PROFILE_URL = SAME_AS_PROFILES[0]

/** The picture a shared link shows when the page has none of its own. */
export const SHARE_IMAGE = { url: "/images/logo-new.png", width: 800, height: 600, alt: "Trailhead Lawn & Irrigation LLC" }

export const siteConfig = {
  url: SITE_URL,
  name: "Trailhead Lawn & Irrigation LLC",
  description:
    "Owner-run sprinkler company in Erie, CO with ten years of Front Range experience. Repairs, spring turn-ons, fall blowouts and new systems. Book online.",
  serviceArea: ["Weld County", "Erie", "Longmont", "Louisville", "Lafayette", "Firestone", "Broomfield", "Northern Colorado"],
}

/**
 * A page's own sharing tags (`og:title`, `og:description`, `og:url`, the Twitter card), read from the title, description and canonical address it
 * already states. Without it a page inherits the layout's, which are the homepage's: Google reads `og:title` as a title source, and a link pasted into
 * a text or Nextdoor showed every page as the homepage (docs/plans/2026-12-28-search-listings-audit.md). Every (site) page that exports metadata
 * wraps it in this; `src/lib/site/share-tags.test.ts` fails on one that does not.
 */
export function withShare(meta: Metadata): Metadata {
  const title = typeof meta.title === "string" ? meta.title : undefined
  const description = meta.description ?? undefined
  const canonical = meta.alternates?.canonical
  const url = typeof canonical === "string" ? canonical : undefined
  return {
    ...meta,
    openGraph: { type: "website", locale: "en_US", siteName: siteConfig.name, images: [SHARE_IMAGE], title, description, url },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE.url] },
  }
}

// The phone, email and address are the company's (Settings, Company settings), handed in by the (site) layout from `loadSiteFacts`; the seed's when left out.
const postalAddress = (c: Company) => ({
  "@type": "PostalAddress",
  streetAddress: c.street,
  addressLocality: c.city,
  addressRegion: c.state,
  postalCode: c.zip,
  addressCountry: "US",
})

/** The business, with its price range from the cheapest published visit (the blowout) to the top of the installation range. */
export function localBusinessJsonLd(p: Prices = DEFAULT_PRICES, company: Company = DEFAULT_COMPANY_DETAILS, reviewCount: number = DEFAULT_REVIEW_COUNT) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${SITE_URL}/#business`,
    name: siteConfig.name,
    description: siteConfig.description,
    url: SITE_URL,
    telephone: company.phoneDisplay,
    email: company.email,
    image: `${SITE_URL}/images/logo-new.png`,
    address: postalAddress(company),
    geo: {
      "@type": "GeoCoordinates",
      latitude: 40.0503,
      longitude: -105.0499,
    },
    areaServed: [
      {
        "@type": "County",
        name: "Weld County",
        containedInPlace: { "@type": "State", name: "Colorado" },
      },
      { "@type": "City", name: "Erie", containedInPlace: { "@type": "State", name: "Colorado" } },
      { "@type": "City", name: "Longmont", containedInPlace: { "@type": "State", name: "Colorado" } },
      { "@type": "City", name: "Louisville", containedInPlace: { "@type": "State", name: "Colorado" } },
      { "@type": "City", name: "Lafayette", containedInPlace: { "@type": "State", name: "Colorado" } },
      { "@type": "City", name: "Firestone", containedInPlace: { "@type": "State", name: "Colorado" } },
      { "@type": "City", name: "Broomfield", containedInPlace: { "@type": "State", name: "Colorado" } },
    ],
    priceRange: `${dollars(Math.min(p.blowout.price, p.turnOn.price, p.repair.visit))} - $6,000`,
    // Must match the Google Business Profile exactly. Mismatched hours across
    // listings is a local-trust negative, and "open at search time" is a
    // top-five local pack ranking factor, so these are worth keeping accurate.
    // Updated 2026-08-17 when weekend hours were added to the GBP.
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "08:00",
        closes: "17:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Saturday", "Sunday"],
        opens: "09:00",
        closes: "17:00",
      },
    ],
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "5.0",
      // Settings data (settings.reviewCount, read through loadSiteFacts; the seed 39 was verified against the
      // public Google Business Profile on 2026-10-28). Re-check it whenever reviews are added; a count that
      // drifts from Google's real total is a structured-data mismatch.
      reviewCount: String(reviewCount),
      bestRating: "5",
      worstRating: "1",
    },
    sameAs: SAME_AS_PROFILES,
  }
}

export function organizationJsonLd(company: Company = DEFAULT_COMPANY_DETAILS) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: siteConfig.name,
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: `${SITE_URL}/images/logo-new.png`,
      width: 800,
      height: 600,
    },
    image: `${SITE_URL}/images/logo-new.png`,
    telephone: company.phoneDisplay,
    email: company.email,
    address: postalAddress(company),
    sameAs: SAME_AS_PROFILES,
  }
}

// ───────────────────────────────────────────────────────────────────────────
// Service schemas — split into individual Service entities so each can rank
// and be cited independently in AI overviews.
// ───────────────────────────────────────────────────────────────────────────

const SERVICE_AREAS = [
  "Erie, CO",
  "Longmont, CO",
  "Louisville, CO",
  "Lafayette, CO",
  "Firestone, CO",
  "Broomfield, CO",
  "Weld County, CO",
]

type ServiceDef = {
  id: string
  name: string
  description: string
  serviceType: string
  url?: string
  priceSpecification?: {
    price: string
    priceCurrency: string
    description: string
  }
}

/** The Service entities at the prices given (`loadSiteFacts`, from the service rows); every number is read, none typed. */
const servicesFor = (p: Prices): ServiceDef[] => [
  {
    id: "sprinkler-installation",
    name: "Irrigation System Installation",
    description:
      "Custom residential sprinkler system design and installation in Erie, Longmont, and Northern Colorado. Includes zone layout, head placement, trenching, controller setup, and final walkthrough.",
    serviceType: "Sprinkler System Installation",
    url: `${SITE_URL}/sprinkler-installation`,
    priceSpecification: {
      price: "3000",
      priceCurrency: "USD",
      description: "Typical residential install range $3,000–$6,000 depending on lot size and zones",
    },
  },
  {
    id: "sprinkler-repair",
    name: "Sprinkler Repair",
    description:
      "Sprinkler head replacement, valve repair, leak detection, broken pipe repair, controller troubleshooting, and wiring repair.",
    serviceType: "Sprinkler Repair",
    url: `${SITE_URL}/sprinkler-repair`,
    priceSpecification: {
      price: String(p.repair.hourly),
      priceCurrency: "USD",
      description: `${dollars(p.repair.hourly)} per hour plus parts`,
    },
  },
  {
    id: "sprinkler-winterization",
    name: "Sprinkler Winterization (Blowout)",
    description:
      "Professional compressed-air sprinkler blowout to protect your irrigation system from Colorado's freeze-thaw cycle. Recommended between late September and October, before the first hard freeze.",
    serviceType: "Sprinkler Winterization",
    url: `${SITE_URL}/sprinkler-blowout`,
    priceSpecification: {
      price: String(p.blowout.price),
      priceCurrency: "USD",
      description: zoneRuleWords(p.blowout),
    },
  },
  {
    // Quoted per property, so no priceSpecification. Hannah: "Remove price
    // and dates." Confirmed 2026-10-09: Trailhead supplies the lights and
    // January takedown is included.
    id: "christmas-lights",
    name: "Christmas Light Installation",
    description:
      "Residential Christmas light installation. Trailhead supplies the lights, C9 bulbs on socket wire cut to length for each run, and installs them on rooflines and peaks, trees and bushes, walkways and railings, and wreaths and garland, then returns in January to take them down, which is included.",
    serviceType: "Holiday Lighting Installation",
    url: `${SITE_URL}/christmas-lights`,
  },
  {
    id: "sprinkler-tune-up",
    name: "Mid-Season Sprinkler Inspection and Tune-Up",
    description:
      "A mid-season check of a running sprinkler system: every zone run, heads adjusted, the backflow and manifold checked for leaks, the controller programmed and a water efficiency check, with a priced list of anything that needs fixing. Repairs are quoted separately.",
    serviceType: "Sprinkler Inspection and Tune-Up",
    url: `${SITE_URL}/sprinkler-tune-up`,
    priceSpecification: {
      price: String(p.inspection.price),
      priceCurrency: "USD",
      description: zoneRuleWords(p.inspection),
    },
  },
  {
    id: "spring-turn-on",
    name: "Spring Sprinkler Turn-On",
    description:
      "Spring sprinkler startup with full system check, leak checks, head adjustments, controller programming, and a water efficiency check. Available late April through May.",
    serviceType: "Spring Sprinkler Activation",
    url: `${SITE_URL}/spring-turn-on`,
    priceSpecification: {
      price: String(p.turnOn.price),
      priceCurrency: "USD",
      description: zoneRuleWords(p.turnOn),
    },
  },
]

function buildService(s: ServiceDef) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${SITE_URL}/#service-${s.id}`,
    name: s.name,
    description: s.description,
    serviceType: s.serviceType,
    provider: { "@id": `${SITE_URL}/#business` },
    areaServed: SERVICE_AREAS,
    ...(s.url && { url: s.url }),
    ...(s.priceSpecification && {
      offers: {
        "@type": "Offer",
        priceSpecification: {
          "@type": "PriceSpecification",
          price: s.priceSpecification.price,
          priceCurrency: s.priceSpecification.priceCurrency,
          description: s.priceSpecification.description,
        },
        availability: "https://schema.org/InStock",
        seller: { "@id": `${SITE_URL}/#business` },
      },
    }),
  }
}

/**
 * Returns an array of individual Service JSON-LD objects (one per offering).
 * Wrap each in its own <script> tag, OR pass the array as a single
 * @graph payload — both are valid for Google.
 */
export function serviceJsonLd(p: Prices = DEFAULT_PRICES) {
  return servicesFor(p).map(buildService)
}

/** Individual service lookup — useful for service-specific landing pages. */
export function singleServiceJsonLd(id: string, p: Prices = DEFAULT_PRICES) {
  const svc = servicesFor(p).find((s) => s.id === id)
  return svc ? buildService(svc) : null
}

// ───────────────────────────────────────────────────────────────────────────
// Person schema — Ryan Garner. Major E-E-A-T signal for AI citation.
// ───────────────────────────────────────────────────────────────────────────

export function personJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${SITE_URL}/#ryan`,
    name: "Ryan Garner",
    givenName: "Ryan",
    familyName: "Garner",
    jobTitle: "Founder & Lead Sprinkler Contractor",
    description:
      "Ryan Garner is the founder of Trailhead Lawn & Irrigation LLC, a residential sprinkler company serving Erie, Longmont, Louisville, Lafayette, and Weld County, Colorado. Ryan personally handles installations, repairs, blowouts, and spring turn-ons across the Northern Colorado Front Range.",
    url: `${SITE_URL}/about`,
    image: `${SITE_URL}/images/ryan.jpg`,
    knowsAbout: [
      "Sprinkler system installation",
      "Irrigation repair",
      "Sprinkler winterization (blowout)",
      "Spring sprinkler turn-on",
      "Smart irrigation controllers (Rachio, Hunter Hydrawise, Rain Bird)",
      "Drip irrigation",
      "Water efficiency and conservation",
      "Colorado water restrictions",
      "Front Range soil and climate",
    ],
    worksFor: { "@id": `${SITE_URL}/#business` },
    workLocation: {
      "@type": "Place",
      name: "Erie, Colorado",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Erie",
        addressRegion: "CO",
        addressCountry: "US",
      },
    },
    sameAs: SAME_AS_PROFILES,
  }
}

// ───────────────────────────────────────────────────────────────────────────
// Review schema scaffold — populate with REAL reviews only.
// Google penalizes fake/synthetic Review markup. Pull text from genuine
// Google Business Profile reviews into `src/lib/reviews.ts` before wiring in.
// ───────────────────────────────────────────────────────────────────────────

export type ReviewItem = {
  author: string
  rating: number
  date: string // ISO YYYY-MM-DD
  body: string
  source?: string // e.g. "Google"
  /**
   * Topics this review actually speaks to, used to surface it on the page
   * that sells that service. Only tag a review when its own text supports
   * the tag -- a review that never mentions price is not a `value` review.
   */
  tags?: ReviewTopic[]
}

export type ReviewTopic =
  | "blowout"
  | "turn-on"
  | "installation"
  | "repair"
  | "smart-controller"
  | "value"

export function reviewJsonLd(review: ReviewItem) {
  return {
    "@context": "https://schema.org",
    "@type": "Review",
    itemReviewed: { "@id": `${SITE_URL}/#business` },
    author: { "@type": "Person", name: review.author },
    reviewRating: {
      "@type": "Rating",
      ratingValue: String(review.rating),
      bestRating: "5",
      worstRating: "1",
    },
    datePublished: review.date,
    reviewBody: review.body,
    ...(review.source && {
      publisher: { "@type": "Organization", name: review.source },
    }),
  }
}

/** Build an array of Review schema entries from a list of real reviews. */
export function reviewsJsonLd(reviews: ReviewItem[]) {
  return reviews.map(reviewJsonLd)
}

export function faqJsonLd(
  faqs: { question: string; answer: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  }
}

export function breadcrumbJsonLd(
  items: { name: string; url: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

export function blogPostJsonLd(post: {
  title: string
  excerpt: string
  date: string
  slug: string
  content?: string
  category?: string
}) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    dateModified: post.date,
    ...(post.content && { wordCount: post.content.split(/\s+/).length }),
    ...(post.category && { articleSection: post.category }),
    image: `${SITE_URL}/images/logo-new.png`,
    author: {
      "@type": "Person",
      name: "Ryan Garner",
      jobTitle: "Founder",
      worksFor: {
        "@type": "Organization",
        name: siteConfig.name,
      },
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/images/logo-new.png`,
      },
    },
    url: `${SITE_URL}/blog/${post.slug}`,
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
  }
}
