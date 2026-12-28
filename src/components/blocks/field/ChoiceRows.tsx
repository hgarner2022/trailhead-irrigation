"use client"

import { Grid } from "@/components/ui/grid"
import type { ReactNode } from "react"
import { Check } from "lucide-react"
import { useKeyboardFocus } from "@/components/blocks/keyboard-focus"
import { cn } from "@/lib/utils"

// The field's one way to choose (a payment method, a service, a reason, a channel): radio rows, ONE line each, 56 high, a check on the right for the chosen one. The chosen row is a soft navy tint with a navy edge and the check,
// never a navy slab that reads as a button (Hannah, Dec 1 2026). `grid` shares a row among the short options (check, Venmo, cash) as tiles with the same states. A row may carry a `detail` at the right (a price, "Visa ending 4242").
// `disabled` is a quiet row that does nothing. Nothing is chosen until `value` names a row.

export interface ChoiceRow {
  value: string
  label: string
  detail?: ReactNode
  wide?: boolean
  disabled?: boolean
}

export interface ChoiceRowsProps {
  legend: string
  options: ChoiceRow[]
  value: string
  onChange: (value: string) => void
  /** share a row of three among the narrow options (payment: check, Venmo, cash) */
  grid?: boolean
  className?: string
}

const BASE = "relative flex min-h-(--control-lg) cursor-pointer items-center gap-3 rounded-lg border bg-background px-4 text-left outline-hidden transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 group-data-[kbd]/choices:focus-visible:ring-2 group-data-[kbd]/choices:focus-visible:ring-ring group-data-[kbd]/choices:focus-visible:ring-offset-2"

export function ChoiceRows({ legend, options, value, onChange, grid = false, className }: ChoiceRowsProps) {
  const kbd = useKeyboardFocus()
  return (
    <Grid role="radiogroup" aria-label={legend} data-slot="field-choices" data-kbd={kbd.shown || undefined} {...kbd.handlers} cols={{ base: grid ? 3 : 1 }} gap="sm" align="stretch" className={cn("group/choices", className)}>
      {options.map((o) => {
        const on = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(BASE, on ? "border-navy bg-navy/[0.07]" : "border-border hover:bg-stone", grid && (o.wide ? "col-span-3" : "col-span-1 justify-center text-center"))}
          >
            <span className="flex min-w-0 flex-1 items-baseline gap-2 type-admin-label text-navy">
              <span className={cn(grid && !o.wide && "flex-1")}>{o.label}</span>
              {o.detail && <span className="ml-auto type-admin-meta font-normal text-foreground">{o.detail}</span>}
            </span>
            {!grid || o.wide ? (
              <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-full", on ? "bg-navy text-white" : "border-2 border-border")}>
                {on && <Check className="size-4" />}
              </span>
            ) : (
              on && <Check aria-hidden className="size-5 shrink-0 text-navy" />
            )}
          </button>
        )
      })}
    </Grid>
  )
}
