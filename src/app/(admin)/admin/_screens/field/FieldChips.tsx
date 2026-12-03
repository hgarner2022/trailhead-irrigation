"use client"

import { cn } from "@/lib/utils"

// One row of single-choice chips with counts (docs/plans/2026-12-02-field-app-holistic-design.md, 5.7): narrows one list to a handful of known kinds. 44 px chips, sideways scroll with snap and an edge fade, the chosen one navy. Pure props.
export interface FieldChipItem {
  value: string
  label: string
  count?: number
}

export function FieldChips({ items, value, onChange, label, className }: { items: FieldChipItem[]; value: string; onChange: (value: string) => void; label: string; className?: string }) {
  return (
    <div role="group" aria-label={label} data-slot="field-chips" className={cn("-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1 [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]", className)}>
      {items.map((i) => (
        <button key={i.value} type="button" aria-pressed={i.value === value} onClick={() => onChange(i.value)} className={cn("flex min-h-11 shrink-0 snap-start cursor-pointer items-center gap-1.5 rounded-lg border px-4 type-admin-label outline-hidden focus-visible:ring-2 focus-visible:ring-ring", i.value === value ? "border-navy bg-navy text-white" : "border-border bg-card text-navy hover:bg-stone")}>
          {i.label}
          {i.count !== undefined && <span className="tabular-nums">{i.count}</span>}
        </button>
      ))}
    </div>
  )
}
