import { Grid } from "@/components/ui/grid"
import { buttonVariants } from "@/components/ui/button"
import Link from "next/link"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { SplitSection } from "@/components/sections/SplitSection"

// The one navy break in the page, at the most profitable message. Search
// Console shows installation searches rank 4 to 6 and almost never click,
// because nobody in the area publishes a number or a timeline. We do.

const FACTS = [
  { value: "$3k to $6k", label: "typical residential yard" },
  { value: "A clear plan", label: "the layout and the price before anyone digs" },
  { value: "Clay-soil design", label: "built for Front Range yards" },
  { value: "Licensed and insured", label: "Colorado sprinkler contractor" },
]

export function InstallationBand() {
  return (
    <section className="bg-navy text-white section-padding-y" aria-labelledby="install-heading">
      <div className="container-padding-x mx-auto max-w-7xl">
        <SplitSection
          image={{ src: "/images/new-lawn-home.jpg", alt: "Home with a freshly installed lawn and paver walkway" }}
          aspect="3/2"
        >
            <SectionHeader
              tagline="New sprinkler systems"
              taglineAsEyebrow
              title="What a new sprinkler system costs in Northern Colorado"
              titleId="install-heading"
              description="A typical yard runs $3,000 to $6,000. Ryan walks the property, lays out the zones and gives you the price before anyone digs."
              align="left"
              tone="dark"
            />
            <Grid as="dl" cols={{ base: 2 }} gap="lg" align="stretch">
              {FACTS.map((f) => (
                <div key={f.label} className="border-l-2 border-primary pl-3">
                  <dt className="sr-only">{f.label}</dt>
                  <dd className="type-site-stat">{f.value}</dd>
                  <dd className="type-site-small text-white/70 mt-1">{f.label}</dd>
                </div>
              ))}
            </Grid>
            <div>
              <Link href="/sprinkler-installation" className={buttonVariants({ size: "lg" })}>
                See installation pricing
              </Link>
            </div>
        </SplitSection>
      </div>
    </section>
  )
}
