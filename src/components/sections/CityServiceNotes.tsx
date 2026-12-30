import { Grid } from "@/components/ui/grid"
import { ServiceLinkCard } from "@/components/sections/ServiceLinkCard"
import { SERVICES } from "@/lib/nav"
import { SectionHeader } from "@/components/sections/SectionHeader"

// Six services as cards under a left-aligned section header, the same
// layout and whole-card-link pattern as the homepage tiles (border, lift on
// hover) so it is obvious each one is clickable. No photos: a drawn icon
// (ServiceCardArt), the service name and one local line.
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
              <ServiceLinkCard href={s.href} title={s.label} body={notes[s.href]} />
            </li>
          ))}
        </Grid>
      </div>
    </section>
  )
}
