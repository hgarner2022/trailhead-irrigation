"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { Pass, TimingPreference } from "@/lib/admin/types"
import { dayAtTime, fixtureCalendarDays, startDay, type DayTimePick } from "@/lib/booking/day-time"
import { nextVisitPlan } from "@/lib/booking/pass-visits"
import { SCHEDULE_NOTE } from "@/lib/booking/pass-words"
import { dayLaterLine } from "@/lib/portal/channel-words"
import { timingLine } from "@/lib/portal/preference-words"
import { longDay } from "@/lib/portal/words"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { DayCalendar } from "./DayCalendar"
import { TimingChoice } from "./TimingChoice"

// "Add July inspection" on the pass page, the same two-week rule as the booking form (docs/plans/2026-12-01-pass-timing-rule.md): when July is open or opens within 14 days the customer
// picks a day and a time on the calendar; otherwise they give a timing preference and we schedule it about two weeks before. With no `today` (the office's
// panel) it adds the visit with no choice, as before. The handler is told which: `{ day }` or `{ preference }`.

export type InspectionChoice = { day: string; start?: string } | { preference: TimingPreference }

export interface AddInspectionDialogProps {
  pass: Pass
  voice: "customer" | "admin"
  /** the Mountain day: with it the dialog asks a day or a preference; without it, nothing is asked */
  today?: string
  /** the season dates and timing numbers (`seasonTiming`): the real build passes the saved ones; absent reads the defaults */
  timing?: SeasonTiming
  onAdd?: (passId: string, choice?: InspectionChoice) => void
}

export function AddInspectionDialog({ pass, voice, today, timing, onAdd }: AddInspectionDialogProps) {
  const [done, setDone] = useState<InspectionChoice | "plain" | null>(null)
  const [pick, setPick] = useState<DayTimePick | null>(null)
  const [preference, setPreference] = useState<TimingPreference>("recommended")
  const plan = today ? nextVisitPlan("inspection", today, timing) : null
  const offers = useMemo(() => {
    if (!plan || !today || plan.mode !== "exact") return []
    const tomorrow = new Date(new Date(`${today}T12:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10)
    return fixtureCalendarDays(60, plan.opens > tomorrow ? plan.opens : tomorrow, plan.closes)
  }, [plan, today])
  const day = pick?.day ?? startDay(offers)
  const start = pick?.start ?? null
  const add = () => {
    const choice: InspectionChoice | undefined = !plan ? undefined : plan.mode === "exact" ? (day ? { day, ...(start ? { start } : {}) } : undefined) : { preference }
    setDone(choice ?? "plain")
    if (choice) onAdd?.(pass.id, choice)
    else onAdd?.(pass.id)
  }
  const reset = (open: boolean) => {
    if (open) return
    setDone(null)
    setPick(null)
    setPreference("recommended")
  }
  const who = voice === "customer" ? "your" : "the"
  const told = done === "plain" || !done ? dayLaterLine() : "day" in done ? "" : SCHEDULE_NOTE
  return (
    <Dialog onOpenChange={reset}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Add July inspection
        </Button>
      </DialogTrigger>
      <DialogContent data-slot="add-inspection-dialog" data-done={Boolean(done)} className="max-h-[90vh] overflow-y-auto">
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle className="type-heading text-navy">The July inspection is on {who} pass.</DialogTitle>
              {typeof done === "object" && (
                <p data-slot="inspection-when" className="type-body text-foreground">
                  {"day" in done ? (done.start ? dayAtTime(done.day, done.start) : longDay(done.day)) : `Preference: ${timingLine("inspection", done.preference, timing)}`}
                </p>
              )}
              <DialogDescription className="text-base">You pay after the visit, like the others. {told}</DialogDescription>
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
              <DialogDescription className="text-base">In July we run every zone and look for coverage gaps, clogged nozzles and zones that run long. We adjust what we find. You pay after the visit, at the per-zone rate.</DialogDescription>
            </DialogHeader>
            {plan?.mode === "exact" && offers.length > 0 && (
              <div data-slot="inspection-day">
                <DayCalendar density="sheet" headingLevel={3} markBest offers={offers} value={pick ?? { day, start: null }} onChange={setPick} legend="Pick your day" />
              </div>
            )}
            {plan?.mode === "preference" && (
              <div data-slot="inspection-preference">
                <TimingChoice kind="inspection" label="July inspection, preference" value={preference} onChange={setPreference} plain timing={timing} />
                <p className="mt-3 text-base text-foreground">{SCHEDULE_NOTE}</p>
              </div>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Not now</Button>
              </DialogClose>
              <Button onClick={add} disabled={plan?.mode === "exact" && offers.length > 0 && !start}>Add it</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
