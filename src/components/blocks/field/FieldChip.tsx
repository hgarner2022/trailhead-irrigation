import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { TONE, type FieldTone } from "./field-kit"

// The field's status chip: a tint, a dot and one plain word (docs/DESIGN.md, "Field app"). Sixteen pixels, so it reads at arm's length; the dot and the word carry the state, never the colour alone.

export function FieldChip({ tone = "quiet", children, className }: { tone?: FieldTone; children: ReactNode; className?: string }) {
  return (
    <span data-slot="field-chip" data-tone={tone} className={cn("inline-flex min-h-8 shrink-0 items-center gap-2 rounded-full px-3 type-field-meta font-semibold", TONE[tone], className)}>
      <span aria-hidden className="size-2 rounded-full bg-current" />
      {children}
    </span>
  )
}
