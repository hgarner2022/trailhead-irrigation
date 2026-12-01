import type { ReactNode } from "react"

// The frame of the two Design system pages: a page, a group of items, and an item (a name, one plain line on when to use it, and the REAL component
// on a quiet stage). Nothing here styles a component; it only lays them out. Server-safe.

export function DsPage({ title, intro, groups, children }: { title: string; intro: string; groups: readonly string[]; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl space-y-12 px-6 py-8 text-foreground">
      <header>
        <h1 className="font-display text-3xl font-semibold text-navy">{title}</h1>
        <p className="mt-2 text-base text-muted-foreground">{intro}</p>
        <nav aria-label="On this page" className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {groups.map((g) => (
            <a key={g} href={`#${slug(g)}`} className="font-semibold text-primary-dark underline underline-offset-2">{g}</a>
          ))}
        </nav>
      </header>
      {children}
    </div>
  )
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-")

export function DsGroup({ title, line, children }: { title: string; line?: string; children: ReactNode }) {
  return (
    <section id={slug(title)} aria-labelledby={`${slug(title)}-h`} className="scroll-mt-6">
      <h2 id={`${slug(title)}-h`} className="font-display text-2xl font-semibold text-navy">{title}</h2>
      {line && <p className="mt-1 text-base text-muted-foreground">{line}</p>}
      <div className="mt-5 space-y-8">{children}</div>
    </section>
  )
}

export function DsItem({ name, use, children, tone = "white" }: { name: string; use: string; children: ReactNode; tone?: "white" | "cream" }) {
  return (
    <div data-slot="ds-item">
      <h3 className="font-sans text-base font-semibold text-foreground">{name}</h3>
      <p className="text-sm text-muted-foreground">{use}</p>
      <div className={`mt-2 overflow-hidden rounded-lg border border-border p-4 sm:p-6 ${tone === "cream" ? "bg-cream" : "bg-background"}`}>{children}</div>
    </div>
  )
}

/** Items side by side from sm up, stacked on a phone. */
export function DsRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-start gap-x-8 gap-y-4">{children}</div>
}
