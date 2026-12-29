import { SplitAside } from "@/components/sections/SplitAside"
import { SectionHeader } from "@/components/sections/SectionHeader"
import Link from "next/link"
import { Droplets, Clock, ShieldCheck, BadgeDollarSign, Snowflake } from "lucide-react"
import type { CityData } from "@/lib/city-data"
import { DefinitionList, type DefinitionItem } from "@/components/sections/DefinitionList"

// The town's watering rules. Heading, summary, provider and the checked-on
// date on the left (so the heading column carries real information); the
// rules as a plain icon definition list on the right. No card chrome: the
// section background does the grouping. Everything comes from city-data.ts.

export function CityLocalSign({ data }: { data: CityData }) {
  const g = data.guide
  const items: DefinitionItem[] = [
    { term: "Watering days", definition: data.wateringDays, icon: Droplets },
    { term: "Time of day", definition: data.wateringTimeRestriction, icon: Clock },
    { term: "Backflow testing", definition: data.backflowDeadline, icon: ShieldCheck },
    {
      term: "First hard freeze",
      icon: Snowflake,
      definition: (
        <>
          Usually the second half of October at the nearest NOAA station.{" "}
          <Link href="/first-freeze-dates" className="underline underline-offset-4 decoration-primary/40 hover:decoration-primary text-foreground">
            First freeze dates by year
          </Link>
          .
        </>
      ),
    },
  ]
  if (g?.rebate) {
    items.push({
      term: "Rebates",
      icon: BadgeDollarSign,
      definition: (
        <Link href={g.rebate.href} className="underline underline-offset-4 decoration-primary/40 hover:decoration-primary text-foreground">
          {g.rebate.label}
        </Link>
      ),
    })
  }

  return (
    <section className="bg-background section-padding-y" aria-labelledby="sign-heading">
      <div className="container-padding-x mx-auto max-w-7xl">
        <SplitAside wide="second">
          <div className="flex flex-col gap-4 max-w-[60ch]">
            <SectionHeader
              tagline={`Watering in ${data.name}`}
              taglineAsEyebrow
              title={`${data.name}'s watering rules`}
              titleId="sign-heading"
              description={data.restrictionSummary}
              align="left"
            />
            <p className="text-muted-foreground">
              Water provider: {data.waterProvider}
              {data.waterProviderPhone && (
                <>
                  {" "}&middot;{" "}
                  <a href={`tel:${data.waterProviderPhone.replace(/[^0-9]/g, "")}`} className="text-primary-dark hover:underline">
                    {data.waterProviderPhone}
                  </a>
                </>
              )}
            </p>
            {g?.rulesCheckedOn && (
              <p className="type-site-small text-muted-foreground">
                Checked {g.rulesCheckedOn}. The town&apos;s current rules always apply.
              </p>
            )}
          </div>
          <DefinitionList items={items} variant="plain" columns={2} />
        </SplitAside>
      </div>
    </section>
  )
}
