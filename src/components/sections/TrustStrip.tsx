import { Grid } from "@/components/ui/grid"
import { Star, MapPin, ShieldCheck, Map } from "lucide-react"

// The four things a stranger checks before calling a contractor. Static,
// server-rendered, no counters. The review count is deliberately not here:
// it changes constantly and a stale number is a trust negative.

const ITEMS = [
  { icon: Star, value: "5.0 on Google", label: "Read them on Google" },
  { icon: MapPin, value: "10+ years", label: "Ryan's irrigation experience on the Front Range" },
  { icon: ShieldCheck, value: "Licensed and insured", label: "Certificate of insurance on request" },
  { icon: Map, value: "Six cities", label: "Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield" },
]

export function TrustStrip() {
  return (
    <section className="bg-cream border-b border-border" aria-label="Why homeowners choose Trailhead">
      <div className="container-padding-x mx-auto max-w-7xl">
        <Grid as="ul" cols={{ base: 2, lg: 4 }} gap="none" align="stretch">
          {ITEMS.map((item, i) => (
            <li
              key={item.value}
              className={`flex items-start gap-3 py-5 pr-4 ${i % 2 === 1 ? "pl-4 border-l border-border" : ""} ${i >= 2 ? "border-t border-border lg:border-t-0 lg:border-l lg:pl-4" : ""}`}
            >
              <item.icon className="h-5 w-5 text-primary shrink-0 mt-1" aria-hidden="true" />
              <div>
                <p className="type-site-card text-navy leading-none">{item.value}</p>
                <p className="type-site-small text-muted-foreground mt-1">{item.label}</p>
              </div>
            </li>
          ))}
        </Grid>
      </div>
    </section>
  )
}
