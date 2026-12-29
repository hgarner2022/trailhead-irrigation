import { Grid } from "@/components/ui/grid"
import type { Metadata } from "next"
import { cn } from "@/lib/utils"
import { notFound } from "next/navigation"
import { PageBanner } from "@/components/sections/PageBanner"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { breadcrumbJsonLd, faqJsonLd, siteConfig, reviewsJsonLd, withShare } from "@/lib/seo"
import { FaqList } from "@/components/sections/FaqList"
import { CITIES, SLOW_THE_FLOW } from "@/lib/rebate-data"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { CheckList } from "@/components/sections/CheckList"
import { Testimonials } from "@/components/sections/Testimonials"
import { reviewsFor } from "@/lib/reviews"

export function generateStaticParams() {
  return CITIES.map((city) => ({ slug: city.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const city = CITIES.find((c) => c.slug === slug)
  if (!city) return {}
  return withShare({
    title: `${city.name} Water Efficiency Rebates`,
    description: `Water efficiency rebates for ${city.name}, ${city.state}, on smart controllers, nozzles and drip conversions, with the amounts, who qualifies and how to apply.`,
    alternates: { canonical: `${siteConfig.url}/water-rebates/${city.slug}` },
  })
}

const REBATE_REVIEWS = reviewsFor("smart-controller", 3)

export default async function CityRebatePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const city = CITIES.find((c) => c.slug === slug)
  if (!city) notFound()

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Water Rebates", url: `${siteConfig.url}/water-rebates` },
              { name: city.name, url: `${siteConfig.url}/water-rebates/${city.slug}` },
            ])
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd(city.faqs)),
        }}
      />

      <PageBanner
        title={`${city.name} water efficiency rebates`}
        description={city.tagline}
      />

      {/* Breadcrumb */}
      <div className="bg-background border-b border-border">
        <nav className="container-padding-x mx-auto max-w-7xl py-3 type-site-small text-muted-foreground" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-primary transition-colors">Home</Link>
          <span className="mx-2">/</span>
          <Link href="/water-rebates" className="hover:text-primary transition-colors">Water Rebates</Link>
          <span className="mx-2">/</span>
          <span className="text-foreground font-semibold">{city.name}</span>
        </nav>
      </div>

      {/* Rebate Cards */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SectionHeader title="Available rebates" align="left" className="mb-8" />
          <Grid cols={{ base: 1, md: 2 }} gap="lg" align="stretch">
            {city.rebates.map((rebate) => (
              <Card key={rebate.name} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center h-10 w-10 rounded-full bg-navy/10">
                        <rebate.icon className="h-5 w-5 text-navy" />
                      </div>
                      <CardTitle>{rebate.name}</CardTitle>
                    </div>
                    <Badge variant="green" className="shrink-0">{rebate.amount}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <CheckList size="sm" items={rebate.details} />
                  {rebate.brands && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="type-site-fine text-muted-foreground font-semibold">Approved brands:</span>
                      {rebate.brands.map((brand) => (
                        <Badge key={brand} variant="secondary" className="type-site-fine">{brand}</Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </Grid>
        </div>
      </section>

      {/* How to Apply */}
      <section className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="How to apply" className="mb-8" />
          {city.howToApply.purchaseWindow && (
            <p className="text-center text-muted-foreground mb-6">
              <strong>Purchase window:</strong> {city.howToApply.purchaseWindow}
              {city.howToApply.submissionDeadline && (
                <> &middot; <strong>Deadline:</strong> {city.howToApply.submissionDeadline}</>
              )}
            </p>
          )}
          <ol className="flex flex-col gap-4">
            {city.howToApply.steps.map((step, index) => (
              <li key={index} className="flex items-start gap-4">
                <span className="flex items-center justify-center h-8 w-8 rounded-full bg-primary-dark text-white type-site-small font-bold shrink-0">
                  {index + 1}
                </span>
                <p className="text-foreground leading-relaxed pt-1">{step}</p>
              </li>
            ))}
          </ol>
          <div className="flex justify-center mt-8">
            <a
              href={city.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ size: "lg" })}
            >
              {city.applicationLabel}
              <ExternalLink className="h-4 w-4 ml-2" />
            </a>
          </div>
        </div>
      </section>

      {/* Additional Resources */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="Additional resources" className="mb-8" />

          {/* Slow the Flow */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Slow the Flow: free sprinkler evaluation</CardTitle>
              {city.slowTheFlowRequired && (
                <Badge variant="default" className="w-fit">Required for {city.name} rebates</Badge>
              )}
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground leading-relaxed mb-3">
                {city.slowTheFlowNote}
              </p>
              <a
                href={SLOW_THE_FLOW.signupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "max-md:h-11 max-md:type-site-small")}
              >
                Sign up at Resource Central
                <ExternalLink className="h-4 w-4 ml-1" />
              </a>
            </CardContent>
          </Card>

          {/* City-specific additional programs */}
          {city.additionalPrograms?.map((program) => (
            <Card key={program.name} className="mb-6">
              <CardHeader>
                <CardTitle>{program.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed mb-3">
                  {program.description}
                </p>
                {program.url && (
                  <a
                    href={program.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }), "max-md:h-11 max-md:type-site-small")}
                  >
                    Learn more
                    <ExternalLink className="h-4 w-4 ml-1" />
                  </a>
                )}
              </CardContent>
            </Card>
          ))}

          {/* Official city link */}
          <div className="text-center mt-8">
            <a href={city.officialUrl} target="_blank" rel="noopener noreferrer" className="text-primary-dark hover:underline font-semibold">
              Visit {city.officialLabel}
              <ExternalLink className="h-3 w-3 inline ml-1" />
            </a>
          </div>
        </div>
      </section>

      {/* Reviews sit directly above the FAQ on every interior page. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(reviewsJsonLd(REBATE_REVIEWS)) }} />
      <Testimonials
        reviews={REBATE_REVIEWS}
        heading="What smart controller customers say"
        description="Google reviews from homeowners running a controller we installed."
        bg="cream"
        headingId="rebate-reviews"
      />

      {/* FAQ */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title={`Rebate questions for ${city.name}`} titleId="rebate-faq" className="mb-10" />
          <FaqList faqs={city.faqs} itemBg="cream" />
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
