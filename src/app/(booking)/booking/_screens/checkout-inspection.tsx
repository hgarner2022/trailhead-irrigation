"use client"

import { Grid } from "@/components/ui/grid"
import { timingMonthName, type SeasonTiming } from "@/lib/settings/season-windows"
import { cn } from "@/lib/utils"
import { optionClass } from "@/components/blocks/option-styles"
import { formatMoney } from "@/lib/admin/metrics"
import { addOnOf, visitPrice } from "@/lib/season-pass"
import { Helper, type StepProps } from "@/app/(booking)/booking/_screens/checkout-steps"

// The add-on step: the pass is the turn-on and the blowout, and the July
// inspection is offered here as one choice with its price for the zone
// count already given (Hannah, 2026-11-12). Off is preselected, so Enter
// moves on; the pressed button holds the answer.

const choices = (timing?: SeasonTiming) => [
  { value: false, name: "No, just the two", detail: "Spring turn-on and fall blowout" },
  { value: true, name: `Yes, add ${timingMonthName("inspection", timing)}`, detail: "Mid-season inspection" },
] as const

export function InspectionStep({ state, set }: StepProps) {
  const price = visitPrice(addOnOf(state.passVisits), state.zones)
  return (
    <>
      <Grid role="group" aria-label="Mid-season inspection" cols={{ sm: 2 }} gap="snug" align="stretch">
        {choices(state.timing).map((choice) => {
          const pressed = state.inspection === choice.value
          return (
            <button
              key={choice.name}
              type="button"
              aria-pressed={pressed}
              data-slot="inspection-choice"
              data-autofocus={pressed || undefined}
              onClick={() => set("inspection", choice.value)}
              className={cn(optionClass({ selected: pressed }), "flex min-h-24 flex-col items-start justify-center px-4 py-3 text-left")}
            >
              <span className="type-option">{choice.name}</span>
              <span className={cn("mt-1.5 type-meta", pressed ? "text-white/80" : "text-muted-foreground")}>
                {choice.value ? `${choice.detail}, ${formatMoney(price)} after the visit` : choice.detail}
              </span>
            </button>
          )
        })}
      </Grid>
      <Helper>In {timingMonthName("inspection", state.timing)} we run every zone and look for coverage gaps, clogged nozzles and zones that run long. We adjust what we find. You pay after the visit, like the others.</Helper>
    </>
  )
}
