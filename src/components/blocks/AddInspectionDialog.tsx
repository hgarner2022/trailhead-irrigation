"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { Pass, TimingPreference } from "@/lib/admin/types"
import { dayAtTime, startDay, type DayTimeOffer, type DayTimePick } from "@/lib/booking/day-time"
import { nextVisitPlan } from "@/lib/booking/pass-visits"
import { SCHEDULE_NOTE } from "@/lib/booking/pass-words"
import { dayLaterLine } from "@/lib/portal/channel-words"
import { timingLine } from "@/lib/portal/preference-words"
import { longDay } from "@/lib/portal/words"
import { timingMonthName, type SeasonTiming } from "@/lib/settings/season-windows"
import { DayCalendar } from "./DayCalendar"
import { TimingChoice } from "./TimingChoice"

// "Add July inspection" on the pass page, the same two-week rule as the booking form (docs/plans/2026-12-01-pass-timing-rule.md): when July is open or opens within 14 days the customer
// picks a day and a time on the calendar; otherwise they give a timing preference and we schedule it about two weeks before. With no `today` (the office's
// panel) it adds the visit with no choice, as before. The handler is told which: `{ day, start }` or `{ preference }`. The calendar's days are `days`: on the live account the server's open times
// for the customer's yard (`passes.inspectionDays`, the booking form's rule); a story hands sample days. With no days the calendar is not shown and the visit is added with no day.

export type InspectionChoice = { day: string; start?: string } | { preference: TimingPreference }

export interface AddInspectionDialogProps {
  pass: Pass
  voice: "customer" | "admin"
  /** the Mountain day: with it the dialog asks a day or a preference; without it, nothing is asked */
  today?: string
  /** the season dates and timing numbers (`seasonTiming`): the real build passes the saved ones; absent reads the defaults */
  timing?: SeasonTiming
  /** the open days and start times for the inspection (exact mode): the server's offer on the live page, sample days in a story */
  days?: readonly DayTimeOffer[]
  /** the server action; `{ ok: false, message }` keeps the dialog open with the message (a time taken a moment ago) */
  onAdd?: (passId: string, choice?: InspectionChoice) => void | Promise<{ ok: boolean; message?: string } | void>
}

export function AddInspectionDialog({ pass, voice, today, timing, days, onAdd }: AddInspectionDialogProps) {
  const [done, setDone] = useState<InspectionChoice | "plain" | null>(null)
  const [pick, setPick] = useState<DayTimePick | null>(null)
  const [preference, setPreference] = useState<TimingPreference>("recommended")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const plan = today ? nextVisitPlan("inspection", today, timing) : null
  const offers = plan?.mode === "exact" ? (days ?? []) : []
  const day = pick?.day ?? startDay(offers)
  const start = pick?.start ?? null
  const add = () => {
    const choice: InspectionChoice | undefined = !plan ? undefined : plan.mode === "exact" ? (day && start ? { day, start } : undefined) : { preference }
    setError(null)
    startTransition(async () => {
      const result = await (choice ? onAdd?.(pass.id, choice) : onAdd?.(pass.id))
      if (result && result.ok === false) {
        setError(result.message ?? null)
        setPick(null)
        return
      }
      setDone(choice ?? "plain")
    })
  }
  const reset = (open: boolean) => {
    if (open) return
    setDone(null)
    setPick(null)
    setPreference("recommended")
    setError(null)
  }
  const who = voice === "customer" ? "your" : "the"
  const told = done === "plain" || !done ? dayLaterLine() : "day" in done ? "" : SCHEDULE_NOTE
  return (
    <Dialog onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Add mid-season inspection
        </Button>
      </DialogTrigger>
      <DialogContent data-slot="add-inspection-dialog" data-done={Boolean(done)} className="max-h-[90vh] overflow-y-auto">
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle className="type-heading text-navy">The mid-season inspection is on {who} pass.</DialogTitle>
              {typeof done === "object" && (
                <p data-slot="inspection-when" className="type-body text-foreground">
                  {"day" in done ? (done.start ? dayAtTime(done.day, done.start) : longDay(done.day)) : `Preference: ${timingLine("inspection", done.preference, timing)}`}
                </p>
              )}
              <DialogDescription className="type-ui-body">You pay after the visit, like the others. {told}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Done</Button>
              </DialogClose>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="type-heading text-navy">Add the mid-season inspection?</DialogTitle>
              <DialogDescription className="type-ui-body">In {timingMonthName("inspection", timing)} we run every zone and look for coverage gaps, clogged nozzles and zones that run long. We adjust what we find. You pay after the visit, at the per-zone rate.</DialogDescription>
            </DialogHeader>
            {plan?.mode === "exact" && offers.length > 0 && (
              <div data-slot="inspection-day">
                <DayCalendar density="sheet" headingLevel={3} markBest offers={offers} value={pick ?? { day, start: null }} onChange={setPick} legend="Pick your day" />
              </div>
            )}
            {plan?.mode === "preference" && (
              <div data-slot="inspection-preference">
                <TimingChoice kind="inspection" label="Mid-season inspection, preference" value={preference} onChange={setPreference} plain timing={timing} />
                <p className="mt-3 type-ui-body text-foreground">{SCHEDULE_NOTE}</p>
              </div>
            )}
            {error && (
              <p role="alert" className="type-ui-small text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Not now</Button>
              </DialogClose>
              <Button onClick={add} disabled={pending || (plan?.mode === "exact" && offers.length > 0 && !start)}>Add it</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
