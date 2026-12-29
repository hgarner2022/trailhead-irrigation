import { Grid } from "@/components/ui/grid"
import type { Metadata } from "next"
import { PageBanner } from "@/components/sections/PageBanner"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { SplitSection } from "@/components/sections/SplitSection"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { Droplets, Shield } from "lucide-react"
import { siteConfig, breadcrumbJsonLd, personJsonLd, reviewsJsonLd, withShare } from "@/lib/seo"
import { Testimonials } from "@/components/sections/Testimonials"
import { pickReviews } from "@/lib/reviews"
import { bookLink } from "@/lib/booking-links"
import { loadBookLinks } from "@/lib/site/book-links"

export const metadata: Metadata = withShare({
  title: "About Ryan Garner | Erie Sprinkler Contractor",
  description:
    "Trailhead Lawn & Irrigation is an owner-operated sprinkler company in Erie, CO. Licensed and insured, with over ten years of Front Range irrigation work.",
  alternates: { canonical: `${siteConfig.url}/about` },
})

const ABOUT_REVIEWS = pickReviews("Jodi L", "Nangchen", "Alyson Tobyne")

export default async function AboutPage() {
  // Book Online through the one booking helper (src/lib/booking-links.ts): /book while APP_BOOKING_LINKS is off.
  const book = await loadBookLinks()
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "About", url: `${siteConfig.url}/about` },
            ])
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd()) }}
      />

      <PageBanner
        title="About Trailhead Lawn & Irrigation"
        description="Ryan Garner's sprinkler company in Erie, Colorado. Over ten years on the Front Range, licensed and insured, 5.0 on Google."
      />

      {/* Ryan's story, in his words. The facts are Hannah's (Dec 15 2026): he started with his dad as a kid, loves taking care of
          people's yards and giving families their time back. Nothing here is a promise about a visit. */}
      <section className="bg-background section-padding-y" aria-labelledby="about-ryan">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitSection
            image={{ src: "/images/ryan.jpg", alt: "Ryan Garner, founder of Trailhead Lawn & Irrigation", priority: true }}
            imageSide="left"
          >
              <SectionHeader tagline="Locally owned and operated" taglineAsEyebrow title="Meet Ryan Garner" titleId="about-ryan" align="left" />
              <div className="flex flex-col gap-4 text-muted-foreground type-site-large leading-relaxed">
                <p>
                  I started in irrigation as a kid, working with my dad. More than ten years and hundreds of
                  Front Range yards later, it is still the work I love.
                </p>
                <p>
                  I love taking care of people&apos;s yards. When the sprinklers run the way they should, a family
                  spends less time on the yard and more time together, and that is what I am here to do.
                </p>
              </div>
          </SplitSection>
        </div>
      </section>

      {/* Two facts a stranger checks. Kept to two on purpose: a grid of six read as filler. */}
      <section className="bg-cream section-padding-y" aria-labelledby="about-trust">
        <div className="container-padding-x mx-auto max-w-5xl">
          <h2 id="about-trust" className="sr-only">Why homeowners choose Trailhead</h2>
          <Grid cols={{ base: 1, md: 2 }} gap="lg" align="stretch">
            <div className="flex gap-4 rounded-lg border border-border bg-background p-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-primary text-primary">
                <Droplets className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="type-site-card text-navy">Over ten years of irrigation work</h3>
                <p className="mt-1 text-muted-foreground">Hundreds of Front Range yards, through freeze-thaw winters, drought stages and heavy clay.</p>
              </div>
            </div>
            <div className="flex gap-4 rounded-lg border border-border bg-background p-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-primary text-primary">
                <Shield className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="type-site-card text-navy">Licensed and insured</h3>
                <p className="mt-1 text-muted-foreground">A licensed and insured Colorado sprinkler contractor, with a certificate of insurance available on request.</p>
              </div>
            </div>
          </Grid>
        </div>
      </section>

      {/* The family, and where "Go find your trail" comes from */}
      <section className="bg-background section-padding-y" aria-labelledby="about-family">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SplitSection image={{ src: "/images/ryan-boys.jpg", alt: "Ryan Garner's three boys sitting in a soccer goal in the backyard" }}>
              <SectionHeader tagline="Go find your trail" taglineAsEyebrow title="Three boys and a lot of trail" titleId="about-family" align="left" />
              <div className="flex flex-col gap-4 text-muted-foreground type-site-large leading-relaxed">
                <p>
                  I live in Erie with my wife and our three boys. We hike, bike and ski together, and
                  &quot;Go find your trail&quot; is how our family spends its time.
                </p>
                <p>
                  When I think about where Trailhead is going, I think about them. I want to leave something
                  for my boys, and I want this company to do some good in the community we live in.
                </p>
              </div>
              <Link href={bookLink(book)} className={cn(buttonVariants({ size: "lg" }), "w-fit mt-2")}>
                Book Online
              </Link>
          </SplitSection>
        </div>
      </section>

      {/* What customers say about Ryan: real Google reviews, chosen because each one is about how he treats people */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(ABOUT_REVIEWS)) }} />
      <Testimonials
        reviews={ABOUT_REVIEWS}
        heading="What customers say about Ryan"
        description="Google reviews from Front Range homeowners."
        bg="cream"
        headingId="about-reviews"
      />

      <CTAStrip />
    </>
  )
}
