"use client"

import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { longDay } from "@/lib/admin/format"
import { cn } from "@/lib/utils"
import type { FieldStop, LastVisit } from "./field-model"
import { accessFacts } from "./field-model"

// What the person at the curb needs after the way in (decided Dec 2 2026): "This yard" (the property's own facts) and "Last visit" (the date, the service, who and the newest note). Both headings are NEW words for Hannah.
// `FoldCard` is the folded section under the checklist (photos, a note, what's included, history): one 56 px row that opens in place.

export function StopYard({ stop, last, action }: { stop: Pick<FieldStop, "yard">; last?: LastVisit; action?: ReactNode }) {
  const facts = accessFacts(stop.yard).filter((f) => f.label !== "Contact")
  if (facts.length === 0 && !last) return null
  return (
    <section aria-label="Property" data-slot="field-yard" className="flex flex-col gap-2 rounded-lg border border-border bg-card px-4 py-3">
      {facts.length > 0 && (
        <div>
          <div className="flex items-center justify-between gap-3">
            <h2 className="type-admin-section text-navy">Property</h2>
            {action}
          </div>
          <dl className="mt-1 flex flex-col">
            {facts.map((f) => (
              <div key={f.label} className="flex items-baseline justify-between gap-4 py-1">
                <dt className="shrink-0 type-admin-meta text-muted-foreground">{f.label}</dt>
                <dd className="text-right type-admin-body [overflow-wrap:anywhere]">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {last && (
        <div className={cn(facts.length > 0 && "border-t border-border pt-2")}>
          <h2 className="type-admin-section text-navy">Last visit</h2>
          <p className="type-admin-body">{`${longDay(last.day)}, ${last.service.toLowerCase()}, ${last.who}`}</p>
          {last.note && <p className="type-admin-body text-muted-foreground">{last.note}</p>}
        </div>
      )}
    </section>
  )
}

export function FoldCard({ title, count, children }: { title: string; count?: string; children: ReactNode }) {
  return (
    <details data-slot="field-fold" className="group rounded-lg border border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 type-admin-section text-navy outline-hidden focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span className="flex items-center gap-2 type-admin-meta font-normal text-muted-foreground">
          {count}
          <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
        </span>
      </summary>
      <div className="flex flex-col gap-4 border-t border-border p-4">{children}</div>
    </details>
  )
}
