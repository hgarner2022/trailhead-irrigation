"use client"

import type { ReactNode } from "react"
import { optionClass, optionGroup } from "@/components/blocks/option-styles"
import { useKeyboardFocus } from "@/components/blocks/keyboard-focus"
import { cn } from "@/lib/utils"

// The field's one way to choose (a payment method, a service, a reason, a channel): big radio rows, 72 high, `wide` ones a whole row and the rest sharing a row of three. The chosen row is navy (the shared
// `optionClass`, so the ring shows only for the keyboard). A row may carry a `detail` (a price, "Visa ending 4242"). `disabled` draws a dashed row that does nothing, for a way that is not built yet.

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

export function ChoiceRows({ legend, options, value, onChange, grid = false, className }: ChoiceRowsProps) {
  const kbd = useKeyboardFocus()
  return (
    <div role="radiogroup" aria-label={legend} data-slot="field-choices" data-kbd={kbd.shown || undefined} {...kbd.handlers} className={cn("grid gap-3", grid ? "grid-cols-3" : "grid-cols-1", optionGroup, className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={cn(
            optionClass({ selected: value === o.value, focus: "selfKbd" }),
            "field-row flex flex-col items-center justify-center gap-0.5 px-3 py-2 text-center disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-80",
            grid && (o.wide ? "col-span-3" : "col-span-1"),
            !grid && "items-start text-left",
          )}
        >
          <span className="type-field-label">{o.label}</span>
          {o.detail && <span className="type-field-meta">{o.detail}</span>}
        </button>
      ))}
    </div>
  )
}
