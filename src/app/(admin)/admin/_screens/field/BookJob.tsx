"use client"

import { useMemo } from "react"
import type { AdminData } from "@/lib/admin/types"
import { NewJob, type NewJobInitial } from "../NewJob"
import type { VisitActions } from "../visit-actions-types"
import { bestTimesFor } from "../design/schedule-best-times"
import { makeNewJobActions, WALK_DATA, WALK_TODAY } from "../design/walkthrough/walk-new-job"
import { walkRoutePeople, WALK_PEOPLE } from "../design/walkthrough/visits-data"
import { WALK_SCHEDULE_WORLD, walkSchedule } from "../design/walkthrough/walk-schedule"
import { outsideDates } from "../design/walkthrough/walk-settings"

// "+" > Book a job in the field app is the OFFICE's New job (docs/plans/2026-12-01-field-parity-matrix.md, J1 to J9), at phone size with 48-point controls: the same customer picker, the real catalogue
// with its band folding and price rules, zones, the day and time on the one calendar or no day, More details, the Season Pass and the quote-first branch, and the same `createVisit` / `sellPass` calls, so a
// job booked here is the job the office would have booked. Who starts as the signed-in person; the confirmation is the office's toast, with Open job. The field only supplies its data and its actions
// (here the walkthrough's fixtures; the live app passes `getAdminData` and the real actions).

export const fieldBestTimes = (town: Parameters<typeof bestTimesFor>[0]["town"], minutes: number, kind?: string) => bestTimesFor({ state: walkSchedule().getSnapshot(), people: walkRoutePeople(), today: WALK_SCHEDULE_WORLD.today, town, minutes, kind, outside: outsideDates })

export interface BookJobProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  customerId?: string
  role: "tech" | "admin"
  onOpenJob: (jobId: string) => void
  /** New quote: the field's quote flow */
  onNewQuote?: () => void
  data?: AdminData
  today?: string
  actions?: VisitActions
  initial?: NewJobInitial
  bestTimes?: typeof fieldBestTimes
}

/** The fixtures' actions plus the Undo the confirmation offers: cancelling the visit just made. */
export function fixtureBookActions(): VisitActions {
  const made = makeNewJobActions(() => undefined)
  return { ...made, cancel: async (id: string) => (console.info("undo booking", id), { ok: true as const }) } as VisitActions
}

export function BookJob({ open, onOpenChange, customerId, role, onOpenJob, onNewQuote, data = WALK_DATA, today = WALK_TODAY, actions, initial, bestTimes = fieldBestTimes }: BookJobProps) {
  const own = useMemo(() => actions ?? fixtureBookActions(), [actions])
  // a tech books for themselves unless they change Who under More details; the first person on the schedule stands in for the signed-in one in the fixtures
  const personId = role === "tech" || role === "admin" ? WALK_PEOPLE[0]?.id : undefined
  return (
    <NewJob
      key={String(open)}
      data={data}
      today={today}
      open={open}
      onOpenChange={onOpenChange}
      customerId={customerId}
      actions={own}
      initial={initial}
      quotes
      onNewQuote={() => (onOpenChange(false), onNewQuote?.())}
      bestTimes={bestTimes}
      field={{ personId, onOpenJob }}
    />
  )
}
