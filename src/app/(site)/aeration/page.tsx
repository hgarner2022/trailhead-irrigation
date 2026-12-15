import type { Metadata } from "next"
import { PageBanner } from "@/components/sections/PageBanner"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { FaqList } from "@/components/sections/FaqList"
import { DefinitionList } from "@/components/sections/DefinitionList"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { JobberEmbed } from "@/components/sections/JobberEmbed"
import { JOBBER_FORMS, AERATION_BOOKING_OPEN } from "@/lib/jobber"
import Link from "next/link"
import { faqJsonLd, breadcrumbJsonLd, siteConfig, reviewsJsonLd } from "@/lib/seo"
import { SplitSection } from "@/components/sections/SplitSection"
import { Testimonials } from "@/components/sections/Testimonials"
import { reviewsFor } from "@/lib/reviews"

export const metadata: Metadata = {
  title: "Core Aeration in Erie, CO",
  description:
    "Core aeration for Front Range clay soil. $125 up to 5,000 sq ft, $160 up to 10,000. Reduces compaction so water, air, and nutrients reach the roots.",
  alternates: { canonical: `${siteConfig.url}/aeration` },
}

/**
 * Core aeration landing page.
 *
 * Grounded in Trailhead's own published content rather than invented:
 *   - "Annual aeration can reduce watering needs by up to 25%" comes from the
 *     Erie soilType entry in city-data.ts
 *   - "the single best thing you can do for your lawn all year", the plugs
 *     guidance and the late-August window opening come from
 *     /blog/erie-lawn-irrigation-month-by-month-guide
 *   - Trailhead does NOT offer overseeding. Do not reintroduce it here even
 *     though the blog post discusses it as lawn-care advice.
 *   - There is deliberately no "what's included" list. An earlier version
 *     invented one (grid pattern, heads located and avoided, plugs left in
 *     place). None of that came from Ryan. If a list is wanted it has to come
 *     from him.
 *   - Pricing per Ryan: $125 up to ~5,000 sq ft, $160 for ~5,001-10,000
 *     sq ft. Online booking is capped at 1/4 acre (~10,890 sq ft); anything
 *     larger routes to /contact for a quote. Keep the Jobber form's own
 *     limits in step with this if they change.
 *
 * Aeration has its own Jobber form (5164288), separate from the seasonal form
 * on /book, so the booking embed lives on this page directly.
 *
 * House style for new content: no em dashes (18c9a89). No "free quote"
 * language (3cca994).
 */

const AERATION_FAQS = [
  {
    question: "How much does core aeration cost?",
    answer:
      "Core aeration is $125 for lawns up to approximately 5,000 square feet, and $160 for lawns of roughly 5,001 to 10,000 square feet. Online booking is available for properties up to a quarter acre. If your property is larger than that, get in touch and we will quote it.",
  },
  {
    question: "When is the best time to aerate a lawn in Colorado?",
    answer:
      "Fall is the best window of the year on the Front Range. It opens at the end of August and runs through October. If you missed the spring window, the fall one is just as good, and the cooler soil means the lawn recovers faster.",
  },
  {
    question: "Why does aeration matter so much on Front Range clay?",
    answer:
      "Our clay-loam soil compacts hard and absorbs water slowly. Water applied to compacted clay tends to run off rather than soak in, so you can water on schedule and still have grass that never gets a drink. Pulling plugs opens paths for water, air, and fertilizer to reach the root zone. Annual aeration can reduce watering needs by up to 25%.",
  },
  {
    question: "What do I do with the plugs left on the lawn?",
    answer:
      "Leave them. They break down on their own within a couple of weeks and return soil and organic matter to the surface. Raking them up removes the benefit and makes extra work for no reason.",
  },
  {
    question: "Will aeration damage my sprinkler system?",
    answer:
      "Not when whoever is aerating knows where the heads and lines are. That is the advantage of having the same person who services your irrigation do the aeration. We already know your zone layout and where everything sits.",
  },
  {
    question: "How often should a lawn be aerated?",
    answer:
      "Once a year is right for most Front Range lawns. Heavy clay, heavy foot traffic, or a lawn that has never been aerated can benefit from twice in a season, spring and fall.",
  },
  {
    question: "Should I get aeration and a blowout together?",
    answer:
      "You do not have to. Plenty of people book one or the other and that is completely fine. The way it tends to work best is the blowout first. While we're clearing the zones we're walking the whole lawn anyway, so we can flag the spots that are compacted or thin, then come back and aerate those. That way the aeration is aimed at something rather than guessed at.",
  },
]

const DEFINITIONS = [
  {
    term: "What is core aeration?",
    definition:
      "Core aeration pulls small plugs of soil and thatch out of the lawn on a grid, leaving open channels behind. Unlike spike aeration, which just punches holes and pushes soil aside, coring physically removes material so the surrounding soil has somewhere to expand into.",
  },
  {
    term: "What is soil compaction?",
    definition:
      "Soil pressed tight enough that water, air, and roots struggle to move through it. Clay compacts more readily than sand, and foot traffic, mowing, and the freeze-thaw cycle all add to it over a season.",
  },
  {
    term: "What is thatch?",
    definition:
      "The layer of dead stems and roots that builds up between the grass blades and the soil. A thin layer is healthy. A thick one sheds water and keeps seed and fertilizer from ever reaching soil.",
  },
  {
    term: "Why leave the plugs on the lawn?",
    definition:
      "They break down within a couple of weeks and put soil and organic matter back on the surface, which helps topdress the lawn. Removing them throws away most of the benefit of the service.",
  },
]


const AERATION_REVIEWS = reviewsFor("repair", 3)

export default function AerationPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd(AERATION_FAQS)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Core Aeration", url: `${siteConfig.url}/aeration` },
            ])
          ),
        }}
      />

      <PageBanner
        title="Core aeration"
        description="Reduce compaction so water, air, and nutrients reach the roots. From $125."
        backgroundImage="/images/aeration.jpg"
      />

      {/* Booking first. No pricing card here: prices are in the page banner
          and the FAQs, and the card only pushed the form further down.

          Do NOT try to clip Jobber's iframe padding with a negative margin.
          That shipped on 2026-09-10 and took the whole form off the page:
          the iframe starts at 40px and only grows when Jobber posts a resize
          message, so a 64px clip swallowed it entirely whenever that message
          was slow or never arrived. Their padding stays. */}
      <section
        id="book-aeration"
        aria-labelledby="aeration-book"
        className="bg-background section-padding-y scroll-mt-24"
      >
        <div className="container-padding-x mx-auto max-w-2xl">
          <SectionHeader
            tagline="Fall aeration season"
            taglineAsEyebrow
            title="Book your aeration"
            titleId="aeration-book"
            align="left"
          />

          {AERATION_BOOKING_OPEN ? (
            <div className="mt-6">
              <JobberEmbed formId={JOBBER_FORMS.aeration} />
            </div>
          ) : (
            <div className="mt-6 rounded-lg border border-border bg-cream p-6">
              <p className="text-foreground font-semibold mb-2">
                We are not taking aeration bookings this season.
              </p>
              <p className="text-muted-foreground text-sm leading-relaxed">
                Everything below still applies if you are deciding whether your
                lawn needs it. For sprinkler winterization, which we are
                booking now,{" "}
                <Link href="/sprinkler-blowout" className="text-primary hover:underline font-medium">
                  see blowouts
                </Link>
                . For anything else,{" "}
                <Link href="/contact" className="text-primary hover:underline font-medium">
                  get in touch
                </Link>
                .
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Why it matters, image alongside. Merged the old separate intro in
          here rather than keeping two sections that both argued the same
          point. */}
      <section
        aria-labelledby="aeration-why"
        className="bg-cream section-padding-y"
      >
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitSection image={{ src: "/images/aeration.jpg", alt: "Core aerator pulling plugs of soil out of a lawn" }} imageSide="left">
            <div>
              <SectionHeader
                tagline="Up to 25% less watering needed"
                taglineAsEyebrow
                title="Why aeration matters on Front Range clay"
                titleId="aeration-why"
                description="Core aeration pulls plugs out of compacted clay so water, air and fertilizer can get down to the roots."
                align="left"
                className="mb-4"
              />
              <p className="text-muted-foreground mb-5">
                Compacted clay sheds water rather than absorbing it, so a lawn
                can be watered right on schedule and still never get a proper
                drink. The window runs from the end of August through
                October, when cooler soil means faster recovery.
              </p>
              <ul className="flex flex-col gap-4">
                <li>
                  <p className="font-semibold text-foreground text-sm mb-1">
                    Water goes down instead of sideways
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Channels give irrigation somewhere to go. Less runoff onto
                    the sidewalk, more water in the root zone, and annual
                    aeration can cut what the lawn needs by up to 25%.
                  </p>
                </li>
                <li>
                  <p className="font-semibold text-foreground text-sm mb-1">
                    Roots get room and air
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Grass roots cannot push through tight clay. Relieving the
                    compaction lets them grow deeper, which is what carries a
                    lawn through a hot, dry Front Range July.
                  </p>
                </li>
                <li>
                  <p className="font-semibold text-foreground text-sm mb-1">
                    Fertilizer actually gets down there
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Feed lands in an open hole rather than sitting on a mat of
                    thatch where it does very little. Fall fertilizer is the
                    one that matters most, so it is worth it reaching the roots.
                  </p>
                </li>
              </ul>
            </div>
          </SplitSection>
        </div>
      </section>

      {/* Definitions */}
      <section
        aria-labelledby="aeration-terms"
        className="bg-background section-padding-y"
      >
        <div className="container-padding-x mx-auto max-w-5xl">
          <SectionHeader
            title="Aeration terms, explained"
            titleId="aeration-terms"
            align="left"
            className="mb-10"
          />
          <DefinitionList items={DEFINITIONS} columns={2} variant="plain" />
        </div>
      </section>

      {/* Reviews sit directly above the FAQ on every interior page. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(AERATION_REVIEWS)) }} />
      <Testimonials
        reviews={AERATION_REVIEWS}
        heading="What homeowners say about working with us"
        description="Google reviews from customers across the Front Range."
        bg="cream"
        headingId="aeration-reviews"
      />

      {/* FAQs */}
      <section
        aria-labelledby="aeration-faq"
        className="bg-background section-padding-y"
      >
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader
            title="Aeration FAQs"
            titleId="aeration-faq"
            className="mb-10"
          />
          <FaqList faqs={AERATION_FAQS} itemBg="cream" />
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
