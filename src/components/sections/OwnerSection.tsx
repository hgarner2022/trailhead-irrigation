import { SectionHeader } from "@/components/sections/SectionHeader"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { SplitSection } from "@/components/sections/SplitSection"
import { bookLink } from "@/lib/booking-links"
import { loadBookLinks } from "@/lib/site/book-links"

// About the company, with the owner as the reason the quality holds.
// "Owner-operated" is the phrase homeowners trust in a contractor.
// Swap the photo for the park-lawn shot of Ryan and the boys when it lands.

/** Book Online goes through the one booking helper (src/lib/booking-links.ts): /book while APP_BOOKING_LINKS is off. */
export async function OwnerSection() {
  const book = await loadBookLinks()
  return (
    <section className="bg-background section-padding-y" aria-labelledby="owner-heading">
      <div className="container-padding-x mx-auto max-w-7xl">
        <SplitSection
          image={{
            src: "/images/ryan-family-2.jpg",
            alt: "Ryan, owner of Trailhead Lawn & Irrigation, outdoors with his family in Colorado",
          }}
          imageSide="left"
        >
            <SectionHeader
              tagline="Owner-operated"
              taglineAsEyebrow
              title="An owner-operated sprinkler company, based in Erie"
              titleId="owner-heading"
              align="left"
            />
            <div className="flex flex-col gap-4 text-muted-foreground type-site-large">
              <p>
                I&apos;m Ryan. I started in irrigation as a kid, working with my dad, and I&apos;ve spent over ten years taking care of Front Range yards. Trailhead is the company I started here in Erie.
              </p>
              <p>
                I&apos;m licensed and insured, and I live here too, so I run into my customers at the grocery store.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link href={bookLink(book)} className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-fit")}>
                Book Online
              </Link>
              <Link href="/about" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-fit")}>
                About Trailhead
              </Link>
            </div>
        </SplitSection>
      </div>
    </section>
  )
}
