"use client"

import { CalendarKeysHelp } from "@/components/blocks/CalendarKeysHelp"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { firstNameOf } from "@/lib/admin/people"
import { useState } from "react"
import { hoursWords } from "@/lib/admin/day-fill"
import { ScheduleAllDialog } from "./ScheduleAllDialog"
import { ScheduleDialog } from "./ScheduleDialog"
import { PREFERENCE_FULL } from "./schedule-best-times"
import { windowLines } from "./schedule-window"
import { scheduleAllPlan } from "./schedule-all"
import type { Dialog, Proto } from "./use-schedule-prototype"

// The dialogs the Schedule prototype opens, one at a time: the one Schedule dialog (Edit for a visit on the calendar, Schedule for a job with no day, the best times inside), "Move anyway?"
// listing what a drop or a keyboard move breaks, and the shortcuts list. Send a message (Notify the customer) is `ScheduleOverlays`, which also holds the moved confirmation, so it works from a job page too.

export function ScheduleProtoDialogs({ p }: { p: Proto }) {
  const d = p.dialog
  const close = (kind: string) => (o: boolean) => !o && p.setDialog((x) => (x?.kind === kind ? null : x))
  const { state } = p
  return (
    <>
      {d?.kind === "schedule" && (() => {
        const visit = d.job ? undefined : state.visits.find((b) => b.id === d.id)
        const job = d.job ? state.unscheduled.find((j) => j.id === d.id) : undefined
        const meta = state.meta[d.id]
        const who = visit ?? job
        if (!who || !meta) return null
        const town = visit ? visit.town : job!.town
        const minutes = visit ? visit.minutes : job!.minutes
        const service = visit ? visit.service : job!.service
        const point = meta ? { lat: meta.lat, lng: meta.lng } : null
        const bestFor = (m: number) => p.bestFor({ town, minutes: m, kind: who.kind, point, excludeId: visit?.id, offerId: d.id, initialPickId: d.pickId, prefer: job?.preference, currentDay: visit?.day, current: visit ? { day: visit.day, start: visit.start === null ? null : `${String(Math.floor(visit.start / 60)).padStart(2, "0")}:${String(visit.start % 60).padStart(2, "0")}`, personName: p.people.find((x) => x.id === visit.personId)?.name ?? "" } : undefined })
        // the row's own Recommended time leads the list, so the row and the dialog name the same time
        const pick = job ? p.jobs.find((j) => j.id === job.id)?.pick : undefined
        const withPick = (b: ReturnType<typeof p.bestFor>, m: number) => (pick && m === minutes && !b.rows.some((r) => r.id === pick.id) ? { ...b, rows: [{ ...pick, score: -1 }, ...b.rows] } : b)
        const best = withPick(bestFor(minutes), minutes)
        return (
          <ScheduleDialog
            key={d.id}
            verb={d.job ? "Schedule" : "Move"}
            title={d.job || !visit?.day ? "Schedule visit" : "Edit"}
            lengthField
            first={firstNameOf(meta.customer) ?? meta.customer}
            service={service}
            address={visit ? `${visit.title}, ${visit.town}` : `${job!.street}, ${job!.town}`}
            minutes={minutes}
            best={best}
            bestFor={(m) => withPick(bestFor(m), m)}
            preference={job?.preference?.label}
            preferenceFull={best.preferFull ? PREFERENCE_FULL : undefined}
            onClose={() => p.setDialog(null)}
            onConfirm={(r) => p.schedule(d, r)}
          />
        )
      })()}
      {d?.kind === "confirm" && (
        <ConfirmDialog
          title="Move anyway?"
          open
          onOpenChange={close("confirm")}
          confirmLabel="Move anyway"
          slot="move-anyway-dialog"
          onConfirm={async () => {
            // the person saw the warning: the live page sends the move with `confirm`
            p.dispatch(d.action.type === "move" || d.action.type === "place" ? { ...d.action, confirmed: true } : d.action)
            return { ok: true }
          }}
        >
          <ul className="type-admin-body list-disc space-y-1 pl-5 text-foreground">
            {d.problems.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          {(p.live?.check ? [] : windowOf(p, d.action)).map((x) => (
            <p key={x} data-slot="window-line" className="type-admin-body mt-3 text-muted-foreground">{x}</p>
          ))}
        </ConfirmDialog>
      )}
      {d?.kind === "schedule-all" && <ScheduleAll p={p} />}
      <CalendarKeysHelp open={p.keys.helpOpen} onOpenChange={p.keys.setHelpOpen} />
    </>
  )
}

/** Schedule all N: where each job with no day would go, planned again whenever a row is removed. */
function ScheduleAll({ p }: { p: Proto }) {
  const { state } = p
  const [removed, setRemoved] = useState<readonly string[]>([])
  const cal = { people: p.people, visits: state.visits, meta: state.meta, timeOff: state.timeOff }
  const rows = scheduleAllPlan(cal, state.unscheduled.filter((j) => !removed.includes(j.id)), p.today)
  return (
    <ScheduleAllDialog
      rows={rows}
      onRemove={(id) => setRemoved((r) => [...r, id])}
      onClose={() => p.setDialog(null)}
      onConfirm={(notify) => p.dispatch({ type: "place-all", places: rows.flatMap((r) => (r.to ? [{ jobId: r.job.id, to: { day: r.to.day, personId: r.to.personId, start: r.to.start } }] : [])), notified: notify })}
    />
  )
}

/** The day the visit is on and the day it is going to, said when either is inside the customer's 24 hours. */
function windowOf(p: Proto, action: Extract<Dialog, { kind: "confirm" }>["action"]): string[] {
  const here = "id" in action ? p.state.visits.find((b) => b.id === action.id)?.day : undefined
  return windowLines(p.today, { old: action.type === "move" || action.type === "resize" ? here : null, next: action.type === "move" || action.type === "place" ? action.to.day : null })
}
