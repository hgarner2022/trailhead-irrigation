import type { ReactNode } from "react"

// A screen the customer side does not draw, named as such.
export function Plain({ title, line, children }: { title: string; line: string; children?: ReactNode }) {
  return (
    <div data-slot="walkthrough-placeholder" className="mx-auto max-w-xl px-4 py-12">
      <h1 className="font-display text-3xl font-semibold text-navy">{title}</h1>
      <section className="mt-4 rounded-lg border border-dashed border-border bg-card p-6">
        <p className="text-sm font-semibold text-navy">Not part of this prototype</p>
        <p className="mt-1 text-base text-muted-foreground">{line}</p>
        {children && <div className="mt-4">{children}</div>}
      </section>
    </div>
  )
}
