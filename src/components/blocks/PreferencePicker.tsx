"use client"

import { Grid } from "@/components/ui/grid"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { useId } from "react"
import { cn } from "@/lib/utils"
import { optionClass, optionDetailClass } from "./option-styles"
import type { TimingPreference } from "@/lib/admin/types"
import { TIMING_CHOICES, TIMING_LABEL, TIMING_TITLE, timingMonth, type TimingKind } from "@/lib/portal/preference-words"

// The customer's timing choice for one visit kind: Early season, Our recommended (the default, the middle of the window) and Late season, each with its month under it. Native radios, so the
// arrow keys and Space work with no code and a screen reader reads the group by the visit's name. The same block sits on Details › Preferences, in the dialog the Season Pass tab and the
// banner open, and on the one-visit page a text's link opens. Controlled by its parent; nothing saves here. 44px tall targets, 16px body text.

export interface PreferencePickerProps {
  /** the season dates Settings holds, for the month beside each choice; absent (stories) reads the seed */
  timing?: SeasonTiming
  kind: TimingKind
  value: TimingPreference
  onChange: (value: TimingPreference) => void
  /** shows the visit's name as a visible legend (Details); the dialog already names it in its title */
  legend?: boolean
  className?: string
}

export function PreferencePicker({ timing, kind, value, onChange, legend = false, className }: PreferencePickerProps) {
  const name = useId()
  return (
    <fieldset data-slot="preference-picker" data-kind={kind} className={cn("min-w-0 space-y-2", className)}>
      <legend className={legend ? "mb-2 type-ui-body font-semibold text-foreground" : "sr-only"}>{TIMING_TITLE[kind]}</legend>
      <Grid cols={{ sm: 3 }} gap="snug" align="stretch">
        {TIMING_CHOICES.map((choice) => {
          const checked = value === choice
          return (
            <label
              key={choice}
              data-preference={choice}
              className={cn(optionClass({ selected: checked, focus: "has" }), "flex min-h-14 flex-col justify-center px-4 py-2")}
            >
              <input type="radio" name={name} value={choice} checked={checked} onChange={() => onChange(choice)} className="sr-only" />
              <span className="type-ui-body font-semibold leading-tight">{TIMING_LABEL[choice]}</span>
              <span className={cn("type-ui-small", optionDetailClass(checked))}>{timingMonth(kind, choice, timing)}</span>
            </label>
          )
        })}
      </Grid>
    </fieldset>
  )
}
