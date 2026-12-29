"use client"

import { Grid } from "@/components/ui/grid"
import { cn } from "@/lib/utils"
import { optionClass, optionDetailClass } from "./option-styles"
import type { TimingPreference } from "@/lib/admin/types"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { TIMING_PREFERENCES, preferenceLabel } from "@/lib/admin/format"
import { TIMING_LABEL } from "@/lib/portal/preference-words"

// The three timing choices for a turn-on or a blowout, Early season, Our recommended
// and Late season, as large buttons with the month words under each (Hannah, Nov 22 2026;
// the words are read from the days the choice names, `preferenceLabel`, Dec 16 2026).
// The booking form asks it at purchase; the account asks it again when the customer
// changes a preference before the day is set. No capacity sits behind any choice, and
// nothing here says what a choice means in days: that mapping is the scheduler's.

/** The booking form's names for the three answers: names only, no dates and no month (Hannah, Nov 22 2026). "Our recommended" is the stored "recommended", the middle of the three values. */
export const PLAIN_NAMES: Record<TimingPreference, string> = TIMING_LABEL
/** The plain names in the order the booking form shows them: the preselected one first. */
export const PLAIN_ORDER: readonly TimingPreference[] = ["recommended", "earlier", "later"]

export interface TimingChoiceProps {
  kind: "turn-on" | "blowout" | "inspection"
  /** the heading element that names the group, already on screen; or `label` when there is none to point at */
  labelledBy?: string
  label?: string
  value: TimingPreference
  onChange: (value: TimingPreference) => void
  /** the booking form: the preselected choice, Our recommended, is listed first; the account lists the three in calendar order */
  plain?: boolean
  /** the pressed button takes the step's focus (the checkout shell reads `data-autofocus`) */
  autofocus?: boolean
  className?: string
  /** the season dates the month words come from (`seasonTiming`); absent reads the defaults */
  timing?: SeasonTiming
}

export function TimingChoice({ kind, labelledBy, label, value, onChange, plain, autofocus, className, timing }: TimingChoiceProps) {
  return (
    <div className={className}>
      <Grid role="group" aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : label} cols={{ sm: 3 }} gap="snug" align="stretch">
        {(plain ? PLAIN_ORDER : TIMING_PREFERENCES).map((preference) => {
          const pressed = value === preference
          return (
            <button
              key={preference}
              type="button"
              aria-pressed={pressed}
              data-slot="timing-choice"
              data-kind={kind}
              data-preference={preference}
              data-autofocus={(autofocus && pressed) || undefined}
              onClick={() => onChange(preference)}
              className={cn(optionClass({ selected: pressed }), "flex min-h-20 flex-col items-start justify-center px-4 py-3 text-left")}
            >
              <span className="type-option">{PLAIN_NAMES[preference]}</span>
              <span className={cn("mt-1.5 type-ui-small", optionDetailClass(pressed))}>{preferenceLabel(kind, preference, timing)}</span>
            </button>
          )
        })}
      </Grid>
    </div>
  )
}
