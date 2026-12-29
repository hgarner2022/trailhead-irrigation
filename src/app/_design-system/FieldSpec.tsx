import type { ReactNode } from "react"
import { Grid } from "@/components/ui/grid"

// One entry of the Field components index: the component's name, one line on when to use it and one on when never, its React Native or Expo equivalent (the build is a translation, not a redesign), and its states side by side,
// each with a label. `data-ds-targets` marks the stage so the page's play function measures every control in it.

export function State({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <figure className={`flex min-w-0 flex-col gap-1 ${wide ? "basis-full" : ""}`}>
      <figcaption className="text-xs font-semibold text-muted-foreground">{label}</figcaption>
      <div className="min-w-0">{children}</div>
    </figure>
  )
}

export function Spec({ name, use, never, rn, children, built = true }: { name: string; use: string; never: string; rn: string; children?: ReactNode; built?: boolean }) {
  return (
    <section data-slot="field-spec" aria-label={name} className="rounded-lg border border-border bg-background p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-sans text-base font-semibold text-foreground">{name}</h3>
        {!built && <span className="rounded-full bg-stone px-2 text-xs font-semibold">Not built yet</span>}
      </div>
      <Grid as="dl" columns="label-tiny" gapX="lg" className="mt-1 gap-y-0.5 text-sm">
        <dt className="font-semibold">Use</dt>
        <dd>{use}</dd>
        <dt className="font-semibold">Never</dt>
        <dd>{never}</dd>
        <dt className="font-semibold">RN</dt>
        <dd className="text-muted-foreground">{rn}</dd>
      </Grid>
      {children && (
        <div data-ds-targets className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-4 rounded-lg bg-cream p-4">
          {children}
        </div>
      )}
    </section>
  )
}
