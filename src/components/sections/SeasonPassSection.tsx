import { SplitAside } from "@/components/sections/SplitAside"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { SeasonPassCalculator } from "@/components/sections/SeasonPassCalculator"
import type { SeasonPassVisit } from "@/lib/season-pass"
import { CalendarCheck, CreditCard, Wrench } from "lucide-react"
import { PASS_CHARGED_AFTER, PASS_REPAIR_PRIORITY, PASS_WE_SCHEDULE } from "@/lib/season-pass-benefits"

const POINTS = [
  { icon: CreditCard, title: PASS_CHARGED_AFTER },
  { icon: CalendarCheck, title: PASS_WE_SCHEDULE },
  { icon: Wrench, title: PASS_REPAIR_PRIORITY },
]

// The card is the only action in this section; it leads to the Season Pass
// page, which has the full table and the reserve button.
export function SeasonPassSection({ visits }: { visits?: readonly SeasonPassVisit[] }) {
  return (
    <section className="bg-cream section-padding-y" aria-labelledby="season-pass-heading">
      <div className="container-padding-x mx-auto max-w-7xl">
        <SplitAside wide="even" align="start">
          <div className="flex flex-col gap-8">
            <SectionHeader
              tagline="Season Pass"
              taglineAsEyebrow
              title="Turn-on and blowout, on a schedule we keep for you"
              titleId="season-pass-heading"
              description="We turn your system on in spring and blow it out in October, and you never have to remember to call. Add a mid-season inspection if you want a second look in the heat."
              align="left"
            />
            <ul className="flex flex-col gap-5">
              {POINTS.map((p) => (
                <li key={p.title} className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-primary text-primary">
                    <p.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="type-site-large font-semibold leading-snug text-navy">{p.title}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <SeasonPassCalculator ctaHref="/season-pass" ctaLabel="See details and reserve" visits={visits} />
        </SplitAside>
      </div>
    </section>
  )
}
