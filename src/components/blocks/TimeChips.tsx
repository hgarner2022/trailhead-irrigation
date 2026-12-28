"use client"

import { Grid } from "@/components/ui/grid"
import { useId } from "react"
import { clock12, type StartOption } from "@/lib/booking/day-time"
import { RecommendedMark } from "@/components/blocks/RecommendedMark"
import { cn } from "@/lib/utils"
import { optionClass } from "./option-styles"

// The one start-time chip style (Hannah, Nov 23 2026: the calendar and its times are one pattern, everywhere): a group of radio chips, 44px, the chosen one navy and settling in with one 160 ms scale
// (`settle`, base.css; off under prefers-reduced-motion). The booking form, Reschedule, the office's Move and New job, the Schedule dialog and Settings' day hours all draw their times with this block, so
// a time looks the same wherever it is chosen. `anyTime` puts "Any time" first, chosen while `value` is null (the office; a customer is always given a time). Native radios, so the arrow keys and Space
// work with no code. Controlled. Pure props, client component.

export interface TimeChipsProps {
  options: readonly StartOption[]
  /** "09:00", or null for Any time (only with `anyTime`) or nothing chosen */
  value: string | null
  onChange: (start: string | null) => void
  anyTime?: boolean
  /** names the group; drawn above the chips unless `hideLegend` */
  legend: string
  hideLegend?: boolean
  /** one line under the legend */
  hint?: string
  /** "sheet": three across, four from `sm`, as in a dialog; "page": up to six across */
  density?: "page" | "sheet"
  /** what is missing, when Continue was pressed with no time chosen: the chips are marked invalid and the message sits under them */
  error?: string
  className?: string
  /** the ONE start time to mark as recommended (the Schedule's pick; never says why). Nothing is chosen for the customer. Omit for no mark. */
  recommendedStart?: string | null
}

// The chip is the one option (optionClass, option-styles.ts): navy when chosen, the ring from the hidden radio before it (`peer`), no mark of its own; only its layout is here.
const CHIP = "flex min-h-(--control-touch) min-w-0 flex-col items-center justify-center px-2 py-2 text-center"
const chip = (selected: boolean) => cn(optionClass({ selected, focus: "peer" }), CHIP)

export function TimeChips({ options, value, onChange, anyTime = false, legend, hideLegend = false, hint, density = "page", error, className, recommendedStart = null }: TimeChipsProps) {
  const name = useId()
  return (
    <fieldset data-slot="time-chips" className={cn("min-w-0", className)}>
      <legend className={cn("type-option text-navy", hideLegend && "sr-only")}>{legend}</legend>
      {hint && <p className="mt-1 type-meta text-muted-foreground">{hint}</p>}
      <Grid cols={density === "sheet" ? { base: 3, sm: 4 } : { base: 3, sm: 4, lg: 6 }} gap="sm" align="stretch" className="mt-3">
        {anyTime && (
          <label className="relative block">
            <input type="radio" name={name} checked={value === null} aria-invalid={Boolean(error) || undefined} onChange={() => onChange(null)} className="peer sr-only" />
            <span data-slot="time-chip" className={chip(value === null)}>
              <span className="type-body font-semibold">Any time</span>
            </span>
          </label>
        )}
        {options.map((t) => {
          const checked = value === t.start
          const marked = Boolean(recommendedStart) && t.start === recommendedStart
          return (
            <label key={t.start} className="relative block">
              <input type="radio" name={name} checked={checked} aria-invalid={Boolean(error) || undefined} onChange={() => onChange(t.start)} className="peer sr-only" />
              <span data-slot="time-chip" data-recommended={marked || undefined} className={cn(chip(checked), marked && "relative")}>
                <span className="type-body font-semibold tabular-nums">{clock12(t.start)}</span>
                {marked && <RecommendedMark checked={checked} />}
              </span>
            </label>
          )
        })}
      </Grid>
      {error && <p className="mt-3 type-meta text-destructive">{error}</p>}
    </fieldset>
  )
}
