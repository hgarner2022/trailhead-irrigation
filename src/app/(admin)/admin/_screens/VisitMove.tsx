"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { DayCalendar } from "@/components/blocks/DayCalendar"
import { FormRow } from "@/components/blocks/FormRow"
import { SplitButton } from "@/components/blocks/SplitButton"
import { useUndoToast } from "@/components/blocks/Toast"
import { Input } from "@/components/ui/input"
import { OFFICE_STARTS, withStarts } from "@/lib/booking/day-time"
import { withinCutoffOn } from "@/lib/portal/change-day"
import type { Visit } from "@/lib/admin/types"
import type { VisitActions } from "./visit-actions-types"
import { dayLabel, dayOfVisit, moveSentence } from "./visit-panel-model"

// Move: the one dialog behind the visit panel's Move and a drop on the Schedule that would move a promised time. Its button is split
// (docs/plans/2026-11-18-admin-holistic-design.md 5.2): "Move and text the customer" is primary and "Move without texting" sits under the
// caret (a move texts no one on its own, so quiet is always open; the toast's Notify the customer follows a quiet move). One optional line from Ryan goes in the text. A property that must be home is
// asked "Reply YES or pick another day" and the visit reads Waiting on customer. A move inside the customer's 24-hour window warns and goes
// through (it is the office's call). The day and the time are the one calendar (`DayCalendar`, the office's mode: any day from today, "Any time" first among the half-hour starts), as everywhere. Until the slots of step 7 no day carries a dot. A visit with no day
// yet is placed, not moved: one plain "Set the day" that texts the date, as it always did. Client component.

const dayAfter = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
const NOTE_MAX = 140

export interface MoveTarget {
  day?: string
  personId?: string
  /** the person's name, said in the dialog when a drop chose another person */
  personName?: string
  /** the start ("HH:MM") a drop on the Schedule's clock landed on; empty is Any time. Absent, the dialog opens on the visit's own booked time */
  time?: string
}

export interface MoveDialogProps {
  visit: Visit
  today: string
  /** the saved closed days before a visit the customer may not change it online (Settings › Services, "Changes online"); absent reads the default */
  cutoffDays?: number
  actions?: VisitActions
  open: boolean
  onOpenChange: (open: boolean) => void
  /** where a drop on the Schedule landed */
  target?: MoveTarget
  /** the move went through (the Schedule shows the visit where it went) */
  onMoved?: (day: string, personId: string | undefined) => void
}

export function MoveDialog({ visit, today, cutoffDays, actions, open, onOpenChange, target, onMoved }: MoveDialogProps) {
  const placed = Boolean(dayOfVisit(visit))
  const [day, setDay] = useState(target?.day ?? dayOfVisit(visit) ?? dayAfter(today))
  // A pass visit's start time is only the stack its day was ordered in: it is offered back as a time only when it was booked.
  const startTime = visit.timeBooked ? (visit.startTime ?? "") : ""
  const [time, setTime] = useState(target?.time ?? startTime)
  const [note, setNote] = useState("")
  const toast = useUndoToast()
  const first = visit.clientName.split(" ")[0]
  const current = dayOfVisit(visit)
  // a move that changes nothing is a no-op: both buttons wait until the day, the time or the person differs from the visit's
  const unchanged = placed && day === current && time === startTime && (!target?.personId || target.personId === visit.personId)
  // the customer can no longer change a day online from the first closed day before it (the day before, by default): the old day, or the new one, is inside that window
  const locked = placed && (withinCutoffOn(current, today, cutoffDays) || withinCutoffOn(day, today, cutoffDays))
  // What the server found wrong with the place (`schedule.check`): shown in the server's words, and the next press books it anyway
  const [conflicts, setConflicts] = useState<string[]>([])
  const asks = placed && Boolean(visit.property?.mustBeHome)

  const move = async (variant?: string) => {
    const notify = variant !== "quiet"
    if (!actions) return (console.info("move", visit.id, day, time, notify), onMoved?.(day, target?.personId), { ok: true as const })
    const out = await actions.move(visit.id, day, time || null, { ...(target?.personId ? { personId: target.personId } : {}), notify, ...(notify && note.trim() ? { note: note.trim() } : {}), ...(conflicts.length ? { confirm: true } : {}) })
    if (!out.ok && out.conflicts?.length) {
      setConflicts(out.conflicts)
      return { ok: false as const, message: "Move anyway?" }
    }
    if (out.ok) {
      toast(`Moved to ${dayLabel(day)}${notify ? "" : ", no text sent"}. `, async () => void (await actions.putBack(visit.id, out.data)))
      onMoved?.(day, target?.personId)
    }
    return out
  }
  return (
    <ConfirmDialog
      slot="visit-move"
      size="md"
      title={placed ? "Move" : "Schedule"}
      message={day ? moveSentence(visit, day, time, placed) : undefined}
      confirmLabel={placed ? undefined : "Schedule"}
      confirmDisabled={!day}
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={move}
      renderConfirm={
        placed
          ? ({ confirm, pending }) => (
              <SplitButton
                label="Move and text the customer"
                menuLabel="More ways to move"
                disabled={pending || !day || unchanged}
                onClick={() => confirm("text")}
                menu={[{ label: "Move without texting", disabled: note.trim() !== "", onSelect: () => confirm("quiet") }]}
              />
            )
          : undefined
      }
    >
      {target?.personName && <p className="type-ui-small text-muted-foreground">{`With ${target.personName}.`}</p>}
      <DayCalendar
        offers={[]}
        free={{ from: today, timesFor: () => withStarts(OFFICE_STARTS, startTime, target?.time) }}
        anyTime
        density="sheet"
        headingLevel={3}
        legend="Day"
        current={placed ? current : null}
        currentLabel="Current day"
        value={{ day, start: time || null }}
        // a visit's booked time stays with it when only the day changes
        onChange={(next) => (setDay(next.day!), setTime(next.day !== day ? time : (next.start ?? "")), setConflicts([]))}
      />
      {placed && (
        <FormRow label="A line for the text" hint="Optional. It goes after the new day.">
          <Input value={note} maxLength={NOTE_MAX} onChange={(e) => setNote(e.target.value)} placeholder="Rain on Tuesday" className="min-h-(--control-touch)" />
        </FormRow>
      )}
      {conflicts.length > 0 && (
        <div role="status" data-slot="move-conflicts" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 type-ui-small text-foreground">
          <ul className="list-disc space-y-1 pl-5">
            {conflicts.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
      {asks && <p data-slot="move-asks" className="type-ui-small text-muted-foreground">{`${first} needs to be home, so the text asks them to reply YES or pick another day. The visit reads Waiting on customer until they answer.`}</p>}
      {locked && (
        <p role="status" data-slot="move-lock" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 type-ui-small text-foreground">
          {`This is inside ${first}'s 24-hour window, so they can no longer change the day online. Your text is how they find out. Moving it is your call.`}
        </p>
      )}
    </ConfirmDialog>
  )
}
