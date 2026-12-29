import type { Metadata } from "next"
import { PageBanner } from "@/components/sections/PageBanner"
import { JobberEmbed } from "@/components/sections/JobberEmbed"
import { AERATION_BOOKING_OPEN } from "@/lib/jobber"
import Link from "next/link"
import Image from "next/image"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Phone } from "lucide-react"
import { breadcrumbJsonLd, siteConfig, withShare } from "@/lib/seo"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { loadSiteFacts } from "@/lib/site/facts"

export const metadata: Metadata = withShare({
  // Plain title (no brand). Root layout's title.template appends
  // "| Trailhead Lawn & Irrigation" once.
  title: "Book a Service",
  description:
    "Book a sprinkler repair, spring turn-on or fall blowout online. Pick the service and a day that works, in Erie and across Northern Colorado.",
  alternates: { canonical: `${siteConfig.url}/book` },
})

export default async function BookPage() {
  // The phone (and email and address) are the company's, from Settings (`loadSiteFacts`), read when the page is built.
  const { company } = await loadSiteFacts()
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: "Home", url: siteConfig.url },
              { name: "Book a Service", url: `${siteConfig.url}/book` },
            ])
          ),
        }}
      />

      <PageBanner
        title="Book your service"
        description="Pick the service, then a time that works for you."
      />

      <section className="bg-background section-padding-y">
        <div className="container-padding-x mx-auto max-w-3xl flex flex-col gap-6">
          <JobberEmbed />
          <p className="type-site-fine text-muted-foreground leading-relaxed text-center">
            By booking, you agree to our{" "}
            <Link href="/privacy" className="text-primary-dark hover:underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/terms" className="text-primary-dark hover:underline">
              Terms and Conditions
            </Link>
            , including the cancellation policy, and consent to receive
            scheduling and service-related text messages and emails about your
            appointment. Message and data rates may apply. Reply STOP to opt out.
          </p>
        </div>
      </section>


      {/* Core aeration runs on its own Jobber form (see src/lib/jobber.ts), so
          it cannot appear in the list above. Without a signpost here, anyone
          who came to /book for aeration hits a form that does not offer it.
          Facts are the ones Ryan gave: $125 up to ~5,000 sq ft, window from
          the end of August through October. No process detail, no overseeding. */}
      {AERATION_BOOKING_OPEN && (
      <section
        aria-labelledby="book-aeration-cross"
        className="bg-cream section-padding-y"
      >
        <div className="container-padding-x mx-auto max-w-3xl">
          <div className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex flex-col sm:flex-row">
              <div className="relative h-44 sm:h-auto sm:w-2/5 shrink-0">
                <Image
                  src="/images/aeration.jpg"
                  alt="Core aerator pulling plugs of soil out of a lawn"
                  fill
                  sizes="(min-width: 640px) 40vw, 100vw"
                  className="object-cover"
                />
              </div>
              <div className="flex flex-col items-start gap-3 p-6 sm:p-7">
                <SectionHeader
                  tagline="Aeration season is open"
                  taglineAsEyebrow
                  title="Booking core aeration? It has its own form."
                  titleId="book-aeration-cross"
                  align="left"
                />
                <p className="type-site-small text-muted-foreground leading-relaxed">
                  Aeration opens up compacted soil so water, air and nutrients
                  reach the roots, which Front Range clay needs. It starts at
                  $125, the window runs from the end of August through October,
                  and you can book it on its own.
                </p>
                <Link
                  href="/aeration"
                  className={cn(buttonVariants(), "mt-1 max-md:h-11")}
                >
                  Book core aeration
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Alternates with the aeration card above it when that is open. */}
      <section className={cn(AERATION_BOOKING_OPEN ? "bg-background" : "bg-cream", "section-padding-y")}>
        <div className="container-padding-x mx-auto max-w-2xl text-center">
          <SectionHeader
            title="Need a new sprinkler system?"
            description="Ryan walks the yard, designs the zone layout and gives you the layout and the price before anyone digs. Call or send us the address to set up the visit."
            className="mb-6"
          />
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/contact"
              className={buttonVariants({ size: "lg" })}
            >
              Get an installation quote
            </Link>
            <a
              href={company.phoneTel}
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              <Phone className="w-4 h-4" />
              {company.phoneDisplay}
            </a>
          </div>
        </div>
      </section>
    </>
  )
}
