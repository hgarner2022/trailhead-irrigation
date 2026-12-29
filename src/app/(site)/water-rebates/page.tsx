import { Grid } from "@/components/ui/grid"
import type { Metadata } from "next"
import { cn } from "@/lib/utils"
import { PageBanner } from "@/components/sections/PageBanner"
import { CTAStrip } from "@/components/sections/CTAStrip"
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import Link from "next/link"
import { Droplets, ExternalLink } from "lucide-react"
import { breadcrumbJsonLd, siteConfig, withShare } from "@/lib/seo"
import { CITIES, SLOW_THE_FLOW } from "@/lib/rebate-data"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { StepList } from "@/components/sections/StepList"
import { CheckList } from "@/components/sections/CheckList"

export const metadata: Metadata = withShare({
  title: "Water Efficiency Rebates",
  description:
    "Water efficiency rebates and free programs for Erie, Longmont, Louisville and Lafayette homeowners: smart controllers, efficient nozzles, drip and more.",
  alternates: { canonical: `${siteConfig.url}/water-rebates` },
})

const HOW_IT_WORKS = [
  {
    title: "We do the work",
    body: "We install your smart controller, efficient nozzles, drip conversion or other qualifying upgrade.",
  },
  {
    title: "We give you the receipts",
    body: "After the job you get itemized receipts with the make, model and purchase details your rebate application asks for.",
  },
  {
    title: "You apply for your rebate",
    body: "Submit your application through your city's rebate portal. Each city page above links to its form.",
  },
]

export default function WaterRebatesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Water Rebates", url: `${siteConfig.url}/water-rebates` },
            ])
          ),
        }}
      />
      <PageBanner
        title="Water efficiency rebates"
        description="Rebates and free programs for smart controllers, nozzles and drip in Erie, Longmont, Louisville and Lafayette."
      />

      {/* Intro */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl text-center">
          <p className="type-site-large text-muted-foreground leading-relaxed">
            Erie, Longmont and Lafayette pay rebates on smart controllers, high-efficiency nozzles and drip conversions. Resource Central runs a free sprinkler evaluation program across the area and has offered free Rachio installs in Louisville and Lafayette. Every program is first-come, first-served while the money lasts.
          </p>
          <p className="type-site-large text-foreground font-semibold mt-4">
            We do the irrigation work and give you the receipts, and you apply for the rebate through your city.
          </p>
        </div>
      </section>

      {/* City Selector Grid */}
      <section className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-7xl">
          <SectionHeader
            title="Find rebates in your city"
            description="Pick your city for the rebates, who qualifies and how to apply."
            className="mb-10"
          />
          <Grid cols={{ base: 1, md: 2 }} gap="lg" align="stretch">
            {CITIES.map((city) => (
              <Link key={city.slug} href={`/water-rebates/${city.slug}`} className="block">
                <Card className="overflow-hidden hover:shadow-md transition-shadow h-full">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="type-site-xl">{city.name}, {city.state}</CardTitle>
                      <Badge variant="green">{city.badgeText}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <CheckList size="sm" items={city.highlights} />
                  </CardContent>
                  <CardFooter>
                    <span className={buttonVariants({ variant: "default", size: "sm" })}>
                      View {city.name} rebates
                    </span>
                  </CardFooter>
                </Card>
              </Link>
            ))}
          </Grid>
        </div>
      </section>

      {/* Slow the Flow Callout */}
      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-4xl">
          <Card className="border-2 border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center h-10 w-10 rounded-full bg-primary/10">
                  <Droplets className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="type-site-xl">Slow the Flow: free sprinkler evaluation</CardTitle>
                  <p className="type-site-small text-muted-foreground mt-1">A free community resource from Resource Central</p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground leading-relaxed mb-4">
                {SLOW_THE_FLOW.description}
              </p>
              <CheckList size="sm" items={SLOW_THE_FLOW.includes} className="mb-4" />
              <p className="type-site-small text-muted-foreground">
                <strong>Note:</strong> {SLOW_THE_FLOW.note}
              </p>
            </CardContent>
            <CardFooter className="gap-3 flex-wrap">
              <a
                href={SLOW_THE_FLOW.signupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ size: "sm" }), "max-md:h-11 max-md:type-site-small")}
              >
                Sign up at Resource Central
                <ExternalLink className="h-4 w-4 ml-1" />
              </a>
              <a
                href={SLOW_THE_FLOW.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "max-md:h-11 max-md:type-site-small")}
              >
                Learn more
                <ExternalLink className="h-4 w-4 ml-1" />
              </a>
            </CardFooter>
          </Card>
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-cream section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl">
          <SectionHeader title="How it works" className="mb-10" />
          <StepList steps={HOW_IT_WORKS} />
        </div>
      </section>

      <CTAStrip />
    </>
  )
}
