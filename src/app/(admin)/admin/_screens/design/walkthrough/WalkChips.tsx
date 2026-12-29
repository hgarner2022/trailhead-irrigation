"use client"

import { cn } from "@/lib/utils"

/** A row of toggle chips: the one control of the walkthrough's Prototype-only screens. */
export function Chips({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className={cn("min-h-9 rounded-lg border px-2.5 type-ui-small", value === o.value ? "border-navy bg-navy text-white" : "border-border bg-background hover:bg-stone")}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
