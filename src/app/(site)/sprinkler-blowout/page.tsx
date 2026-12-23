import type { Metadata } from "next"
import { PageBanner } from "@/components/sections/PageBanner"
import { ServiceAreaMap } from "@/components/sections/ServiceAreaMap"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { FaqList } from "@/components/sections/FaqList"
import { DefinitionList } from "@/components/sections/DefinitionList"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { AtAGlance } from "@/components/sections/AtAGlance"
import { SplitSection } from "@/components/sections/SplitSection"
import Link from "next/link"
import { faqJsonLd, reviewsJsonLd, breadcrumbJsonLd, siteConfig } from "@/lib/seo"
import { Testimonials } from "@/components/sections/Testimonials"
import { pickReviews } from "@/lib/reviews"
import { StepList } from "@/components/sections/StepList"
import { dollars, type Prices } from "@/lib/catalogue/prices"
import { loadSiteFacts } from "@/lib/site/facts"
import { blowoutPhase } from "@/lib/site/season-phase"
import { sentenceStart, type SeasonWords } from "@/lib/site/season-words"
import { bookLink } from "@/lib/booking-links"
import { loadBookLinks } from "@/lib/site/book-links"

// The page re-renders once a day so the season copy below tracks the calendar, and the price follows the service rows Settings edits (`loadSiteFacts`).
export const revalidate = 86400

/**
 * The copy follows the part of the blowout season it is (`blowoutPhase`, src/lib/site/season-phase.ts, by the dates Settings holds). The page used to say "Book your
 * blowout for October" and "booked solid by mid-October" all year, which told a November visitor they had missed it while Search Console showed them still searching.
 */
const seasonCopy = (w: SeasonWords) => ({
  early: {
    title: `Book your blowout for ${w.blowout}`,
    now: `Blowouts start in ${w.blowoutFrom} and we are usually booked solid by ${w.blowoutBest}, so booking now gives you the widest choice of days.`,
    banner: "Every zone blown clear with compressed air before the first hard freeze.",
  },
  peak: {
    title: `${w.blowout} is blowout season. Book your day online.`,
    now: "The first hard freeze near Erie usually lands in the second half of October, so this is the month to get your system cleared.",
    banner: "Every zone blown clear with compressed air before the first hard freeze.",
  },
  late: {
    title: "There's still time for your fall blowout",
    now: `We keep doing blowouts all through ${w.blowoutLast}. Book the next open day and we will take care of it.`,
    banner: `There's still time for a blowout. We keep going through ${w.blowoutLast}.`,
  },
  off: {
    title: `Blowouts start in ${w.blowoutFrom}`,
    now: `Book ahead and we put you on the calendar before the ${w.blowout} rush. You're charged after the visit is done.`,
    banner: `Compressed-air winterization every fall, ${w.blowoutFrom} through ${w.blowoutTo}.`,
  },
})

export const metadata: Metadata = {
  title: "Sprinkler Blowout & Winterization in Erie, CO",
  description:
    "Sprinkler blowout and winterization in Erie, CO and across the Northern Colorado Front Range. Every zone cleared with compressed air. Book online.",
  alternates: { canonical: `${siteConfig.url}/sprinkler-blowout` },
}

/**
 * Blowout / winterization landing page, on the service page template
 * (docs/SERVICE_PAGE_TEMPLATE.md).
 *
 * Every fact here is sourced from Trailhead's own published content: the
 * late-September-through-October window, the "booked solid by mid-October"
 * note and the below-28-degrees hard freeze threshold come from
 * /blog/when-to-winterize-sprinklers-colorado. Pricing matches the
 * winterization card on /pricing and the Service schema in seo.ts.
 *
 * Deliberately does NOT describe Ryan's on-site procedure step by step. If a
 * process section is wanted, it needs to come from Ryan. House style: warm,
 * plain, no em dashes, no fear framing in headings.
 */

const why = (p: Prices) => [
  {
    title: "Your system sits dry all winter",
    body: "With the water pushed out of the lines, your pipes, valves and heads ride out Colorado's freeze-thaw swings.",
  },
  {
    title: "Spring starts clean",
    body: "A dry system comes up clean at the spring turn-on, ready for the season ahead.",
  },
  {
    title: "A small price for years of watering",
    body: `The blowout is ${dollars(p.blowout.price)} for up to ${p.blowout.includedZones} zones, and clearing the lines each fall is the simplest way to keep the system healthy for years.`,
  },
]

const blowoutFaqs = (p: Prices) => [
  {
    question: "How much does a sprinkler blowout cost?",
    answer: `A sprinkler blowout costs ${dollars(p.blowout.price)} for up to ${p.blowout.includedZones} zones, plus ${dollars(p.blowout.extraZonePrice)} for each additional zone.`,
  },
  {
    question: "When should I winterize my sprinklers in Northern Colorado?",
    answer:
      `${sentenceStart(p.season.blowoutFrom)} through ${p.season.blowoutTo}. The first hard freeze, meaning below 28 degrees for several hours, can arrive any time from mid-October on. At the NOAA stations nearest Erie, the first hard freeze has come as early as October 10 and as late as mid-November, and it usually lands in the second half of October. Some years it holds off until November, so booking early is the easy choice. See our first freeze dates by year.`,
  },
  {
    question: "What happens if I skip winterization?",
    answer:
      "Clearing the lines each fall is the simplest way to keep the system healthy for years. Water left in the lines expands when it freezes, which can crack pipes and split valves, and it usually shows up at the spring turn-on.",
  },
  {
    question: "Can I blow out the system myself with a shop compressor?",
    answer:
      "A blowout takes a high-volume compressor that keeps air flowing long enough to push water out of every lateral and head. A typical shop compressor builds pressure but not that sustained flow, so water stays behind in the places that matter.",
  },
  {
    question: "It already froze and I haven't had my blowout. Can you still come?",
    answer:
      `Yes. Most systems come through the first freeze fine, and clearing it now protects it for the rest of the winter. We keep doing blowouts through ${p.season.blowoutLast}.`,
  },
  {
    question: "How late can I book?",
    answer:
      `Through the end of ${p.season.blowoutLast}. ${p.season.blowoutMonths.join(" and ")} ${p.season.blowoutMonths.length > 1 ? "are the busy months" : "is the busy month"}, so book early then. After that, take the next open day and we will come out.`,
  },
  {
    question: "Which cities do you serve for winterization?",
    answer:
      "Erie, Longmont, Louisville, Lafayette, Firestone, and Broomfield, plus surrounding Weld County and Front Range communities.",
  },
]

const definitions = (p: Prices) => [
  {
    term: "What is a sprinkler blowout?",
    definition:
      `A sprinkler blowout is a winterization service that uses a high-volume air compressor to push water out of an irrigation system before winter. In Northern Colorado, blowouts run from ${p.season.blowoutFrom} through ${p.season.blowoutTo} and protect pipes, valves, and backflow assemblies from freeze-thaw damage.`,
  },
  {
    term: "What is a hard freeze?",
    definition:
      "Temperatures below 28 degrees sustained for several hours. That's the point where water sitting in shallow irrigation lines and above-ground backflow assemblies freezes solid enough to crack the pipe.",
  },
  {
    term: "What is a backflow preventer?",
    definition:
      "A code-required valve assembly that stops irrigation water from siphoning back into the home's drinking water supply. It sits above ground, holds water, and freezes before anything else in the system. The two common residential types are PVB and RPZ assemblies.",
  },
  {
    term: "Why does freeze-thaw matter in Colorado?",
    definition:
      "Colorado swings above and below freezing repeatedly through winter rather than staying cold. Water left in a line freezes, expands, thaws, and does it again, so a cleared system is the one that sits dry through all of it.",
  },
]

// Proof on the page that sells the service: only reviews whose own
// text is about blowout, with schema matching what is displayed.
const BLOWOUT_REVIEWS = pickReviews("Daniel Cooperider", "Jen Wilbers", "Paul Griffin")

export default async function SprinklerBlowoutPage() {
  // The card's Book Online opens the blowout through the one booking helper (src/lib/booking-links.ts): /book?service=winterization while APP_BOOKING_LINKS is off.
  const book = await loadBookLinks()
  const { prices: p, season: timing } = await loadSiteFacts()
  const BLOWOUT_FAQS = blowoutFaqs(p)
  const season = seasonCopy(p.season)[blowoutPhase(new Date(), timing)]
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(BLOWOUT_FAQS)) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Sprinkler Blowout", url: `${siteConfig.url}/sprinkler-blowout` },
            ])
          ),
        }}
      />

      <PageBanner
        title="Sprinkler blowout and winterization in Northern Colorado"
        description={season.banner}
        backgroundImage="/images/fall-blowout-yard-erie.jpg"
      />

      {/* Answer first: what the visit does on the left; the at-a-glance panel with price, season and the one Book Online on the right */}
      <section aria-labelledby="blowout-overview" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-16 items-stretch">
            <div className="max-w-[60ch] flex flex-col justify-center">
              <SectionHeader tagline="Sprinkler blowout" taglineAsEyebrow title={season.title} titleId="blowout-overview" align="left" />
              <p className="text-muted-foreground mt-5 mb-4">
                We blow every zone clear with compressed air before the first hard freeze, so the system sits dry
                all winter and comes up clean in spring.
              </p>
              <p className="text-muted-foreground">
                {`The best time in Northern Colorado is ${p.season.blowoutFrom} through ${p.season.blowoutTo}, and we keep going through ${p.season.blowoutLast}.`}
              </p>
            </div>

            <AtAGlance
              headline={dollars(p.blowout.price)}
              sub={`for up to ${p.blowout.includedZones} zones`}
              points={["Every zone blown clear with compressed air", `${dollars(p.blowout.extraZonePrice)} for each additional zone`]}
              cta={{ href: bookLink(book, "winterization"), label: "Book Online" }}
            />
          </div>
        </div>
      </section>

      {/* Why it matters */}
      <section aria-labelledby="blowout-risk" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitSection image={{ src: "/images/sprinkler-repair.jpg", alt: "Irrigation valve and pipe being repaired" }} imageSide="left">
            <div>
              <SectionHeader tagline="Why it matters" taglineAsEyebrow title={`What the ${dollars(p.blowout.price)} protects`} titleId="blowout-risk" align="left" />
              <p className="text-muted-foreground mt-5 max-w-[60ch]">
                Colorado winters swing above and below freezing again and again. A system cleared in the fall sits
                dry through every one of those swings.
              </p>
              <StepList steps={why(p)} className="mt-8" />
            </div>
          </SplitSection>
        </div>
      </section>

      {/* Terms, as plain text */}
      <section aria-labelledby="blowout-terms" className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
          <SectionHeader tagline="Good to know" taglineAsEyebrow title="Winterization terms, explained" titleId="blowout-terms" align="left" />
          <DefinitionList items={definitions(p)} variant="card" itemBg="cream" columns={2} />
        </div>
      </section>

      {/* Service area map */}
      <ServiceAreaMap title="Where we winterize" bg="cream" />

      {/* Reviews from blowout visits */}
      {BLOWOUT_REVIEWS.length > 0 && (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(BLOWOUT_REVIEWS)) }} />
          <Testimonials
            reviews={BLOWOUT_REVIEWS}
            heading="What homeowners say about their blowout"
            description="Google reviews from customers who booked a blowout."
            bg="background"
            headingId="blowout-reviews"
          />
        </>
      )}

      {/* FAQs */}
      <section aria-labelledby="blowout-faq" className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="Sprinkler blowout questions" titleId="blowout-faq" className="mb-10" />
          <FaqList faqs={BLOWOUT_FAQS} itemBg="background" />
          <p className="text-sm text-muted-foreground text-center mt-8">
            For more on timing, see{" "}
            <Link href="/first-freeze-dates" className="text-primary hover:underline font-medium">
              first freeze dates by year
            </Link>{" "}
            for the six towns, or read our{" "}
            <Link href="/blog/when-to-winterize-sprinklers-colorado" className="text-primary hover:underline font-medium">
              winterization guide
            </Link>
            .
          </p>
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
