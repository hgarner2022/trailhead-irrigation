"use client"

import { DayCalendar } from "@/components/blocks/DayCalendar"
import { TimingChoice } from "@/components/blocks/TimingChoice"
import { DAY_PROBLEM } from "@/app/(booking)/booking/_screens/booking-form-model"
import type { TimingPreference } from "@/lib/admin/types"
import { ryanSetsDayLine } from "@/lib/portal/channel-words"
import { SCHEDULE_NOTE } from "@/lib/booking/pass-words"
import { visitsOnSale } from "@/lib/season-pass"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { DAY_HEADINGS, exactKindsOf, withChoice, type DayKind, type Offers } from "./checkout-days"
import { RenewalExtras } from "./checkout-renewal"
import type { RenewalPrefill } from "./checkout-submit"
import type { StepProps } from "./checkout-steps"

// The "Your days" step. A visit whose window is open or near (`exactKindsOf`, the booking form's pass-path rule) is booked on a DAY AND A TIME: the one calendar (`DayCalendar`, times under the grid), the
// soonest open day selected and marked, the time left for the customer to tap, and it reads "{day} at {time}" at once everywhere after. A visit that is months away takes only a timing preference
// (`TimingChoice`: Early season, Our recommended, Late season) and is given its day and exact time about two weeks before (Hannah, Dec 3 2026). A day is chosen by pressing it; the calendar is a real grid,
// so the arrow keys, Tab and Enter work, and Enter moves on like every other step.

const PREFERENCE_FIELD = { "turn-on": "turnOnPreference", blowout: "blowoutPreference", inspection: "inspectionPreference" } as const

export function DaysStep({ state, offers: loaded, set, renewal, attempted = false, timing }: StepProps & { offers: Offers | null; renewal?: RenewalPrefill; attempted?: boolean; timing?: SeasonTiming }) {
  const kinds = visitsOnSale(state.inspection, state.today).map((v) => v.key as DayKind)
  const exact = exactKindsOf(state.inspection, state.today, timing)
  if (loaded === null)
    return (
      <p role="status" data-slot="days-loading" className="text-base text-muted-foreground">
        Finding the open days in your town.
      </p>
    )
  const offers = loaded
  const firstExact = kinds.find((k) => exact.includes(k))
  return (
    <div className="space-y-10">
      {kinds.map((kind) => {
        const heading = DAY_HEADINGS[kind]
        if (!exact.includes(kind)) {
          const labelId = `days-${kind}`
          const field = PREFERENCE_FIELD[kind]
          return (
            <section key={kind} aria-labelledby={labelId} data-slot="days-group" data-kind={kind} data-mode="preference" className="min-w-0">
              <h2 id={labelId} className="type-heading text-navy">{heading}</h2>
              <TimingChoice plain kind={kind} labelledBy={labelId} className="mt-4" value={state[field] ?? "recommended"} onChange={(value: TimingPreference) => set(field, value)} timing={timing} />
              <p className="mt-3 text-base text-muted-foreground">{SCHEDULE_NOTE}</p>
            </section>
          )
        }
        const list = offers[kind] ?? []
        const held = state.days.find((d) => d.kind === kind)
        const timed = list.some((o) => o.times && o.times.length > 0)
        const missing = attempted && timed && !held?.picked
        return (
          <section key={kind} aria-label={heading} data-slot="days-group" data-kind={kind} data-mode="exact" className="min-w-0">
            <h2 className="type-heading text-navy">{heading}</h2>
            {list.length === 0 ? (
              <p className="mt-3 text-base text-muted-foreground">We don&apos;t have an open day to show yet. {ryanSetsDayLine()}</p>
            ) : (
              <DayCalendar
                className="mt-4"
                headingLevel={3}
                timed={timed}
                markBest={timed}
                autoFocusDay={kind === firstExact}
                offers={list.map((o) => ({ day: o.day, times: (o.times ?? []).map((start) => ({ start })) }))}
                value={{ day: held?.day ?? null, start: held?.picked ? held.start : null }}
                onChange={(next) => {
                  const offer = list.find((o) => o.day === next.day)
                  if (offer) set("days", withChoice(state.days, offer, kind, next.start ?? undefined))
                }}
                legend={heading}
                error={missing ? DAY_PROBLEM : undefined}
              />
            )}
          </section>
        )
      })}
      <p className="text-base text-muted-foreground">Change it later from your Trailhead account.</p>
      {renewal && <RenewalExtras renewal={renewal} />}
    </div>
  )
}
