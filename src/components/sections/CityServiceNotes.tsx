import { Grid } from "@/components/ui/grid"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { SERVICES } from "@/lib/nav"
import { SectionHeader } from "@/components/sections/SectionHeader"

// Six services as cards under a left-aligned section header, the same
// layout and whole-card-link pattern as the homepage tiles (border, lift on
// hover, corner arrow) so it is obvious each one is clickable. No photos,
// no icons: the service name and one local line.
// Each card links to the service page. Only services
// with a local note appear, so a half-filled city never shows empty rows.


export function CityServiceNotes({ name, notes }: { name: string; notes: Record<string, string> }) {
  const items = SERVICES.filter((s) => notes[s.href])
  if (items.length === 0) return null
  return (
    <section className="bg-background section-padding-y" aria-labelledby="local-notes-heading">
      <div className="container-padding-x mx-auto max-w-7xl flex flex-col gap-10">
        <SectionHeader
          tagline="Services"
          taglineAsEyebrow
          title={`Sprinkler services in ${name}`}
          titleId="local-notes-heading"
          description={`Here's what we do in ${name}, and what's worth knowing about each one here.`}
          align="left"
        />
        <Grid as="ul" cols={{ base: 1, sm: 2, lg: 3 }} gap="lg" align="stretch">
          {items.map((s) => (
            <li key={s.href}>
              <Link
                href={s.href}
                className="group flex h-full flex-col gap-2 rounded-lg border border-border bg-background p-6 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="type-site-card text-navy group-hover:text-primary transition-colors">{s.label}</h3>
                  <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="text-muted-foreground leading-relaxed">{notes[s.href]}</p>
              </Link>
            </li>
          ))}
        </Grid>
      </div>
    </section>
  )
}
