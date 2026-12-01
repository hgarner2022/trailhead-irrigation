import type { ReactNode } from "react"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { cn } from "@/lib/utils"

// The sections of a visit (StopDetail): a caption over its content, with one quiet action at the right (Add a note). Facts are a list of label and value on one line each, the label in meta and the value in body,
// never a stack of large pairs (Hannah, Dec 1 2026). `useId`-free: the heading's id is passed.

export function FieldSection({ id, title, action, children, className, hideTitle }: { id: string; title: string; hideTitle?: boolean; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} data-slot="field-section" className={cn("flex flex-col gap-3", className)}>
      <div className={cn("flex items-center justify-between gap-3", !hideTitle && "min-h-8")}>
        <SectionHeading id={id} level={2} size="section" className={cn(hideTitle && "sr-only")}>{title}</SectionHeading>
        {action}
      </div>
      {children}
    </section>
  )
}

export interface Fact {
  label: string
  value: string
}

export function FactList({ facts, className }: { facts: Fact[]; className?: string }) {
  if (facts.length === 0) return null
  return (
    <dl data-slot="field-facts" className={cn("flex flex-col divide-y divide-border rounded-lg border border-border/70 bg-card shadow-[0_1px_2px_rgb(30_41_59/0.06)]", className)}>
      {facts.map((f) => (
        <div key={f.label} className="flex flex-col gap-0.5 px-4 py-3 min-[400px]:flex-row min-[400px]:items-baseline min-[400px]:justify-between min-[400px]:gap-4">
          <dt className="type-admin-meta text-foreground">{f.label}</dt>
          <dd className="type-admin-label min-[400px]:text-right [overflow-wrap:anywhere]">{f.value}</dd>
        </div>
      ))}
    </dl>
  )
}
