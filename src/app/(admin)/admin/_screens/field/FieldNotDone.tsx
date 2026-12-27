"use client"

import { useState } from "react"
import { ChoiceRows, FieldSheet } from "@/components/blocks/field"
import { DayCalendar } from "@/components/blocks/DayCalendar"
import { useUndoToast } from "@/components/blocks/UndoToast"
import { Input } from "@/components/ui/input"
import { SplitButton } from "@/components/blocks/SplitButton"
import { OFFICE_STARTS } from "@/lib/booking/day-time"
import { EMPTY_NOT_DONE, NOT_DONE_WORDS, notDoneReady, notDoneRows, type NotDoneDraft } from "@/lib/admin/not-done-flow"
import type { NotDoneReason } from "@/lib/admin/visit-defaults"
import type { Visit } from "@/lib/admin/types"
import type { VisitActions, Where } from "../visit-actions-types"
import { dayLabel, dayOfVisit } from "../visit-panel-model"
import { soonestPick } from "./field-day"

// Not complete on the phone (decided Dec 2 2026; the office's reasons and words, `src/lib/admin/not-done-flow.ts`): the reasons are ROWS, and pressing one goes straight to the calendar already on the soonest open day (tomorrow
// here; the real build reads the offers) with its times above the buttons. "Move and text Christopher" is the primary; "Later" is the quiet way, which writes the reason and sends the visit to Unscheduled. "Something else"
// asks what happened first. The reason is always written, with Undo at the bottom. Four presses: Not complete, a reason, Move and text.

export interface FieldNotDoneProps {
  visit: Visit
  today: string
  actions?: VisitActions
  open: boolean
  onOpenChange: (open: boolean) => void
  /** the visit left its day (moved) or went to Unscheduled */
  onLeft?: () => void
}

export function FieldNotDone({ visit, today, actions, open, onOpenChange, onLeft }: FieldNotDoneProps) {
  const first = visit.clientName.split(" ")[0]
  const [draft, setDraft] = useState<NotDoneDraft>(EMPTY_NOT_DONE)
  const [step, setStep] = useState<"why" | "day">("why")
  const [pick, setPick] = useState<{ day: string; start: string | null }>(() => soonestPick(today, dayOfVisit(visit)))
  const [problem, setProblem] = useState("")
  const toast = useUndoToast()
  // a chosen time is a promise the customer is always told (the office's Move rule): the quiet move waits
  const chosen = pick.start !== null
  const close = (o: boolean) => {
    onOpenChange(o)
    if (!o) (setStep("why"), setDraft(EMPTY_NOT_DONE), setProblem(""))
  }
  const choose = (reason: string) => {
    const next = { ...draft, reason: reason as NotDoneReason }
    setDraft(next)
    if (reason !== "other") setStep("day")
  }
  const write = async (moveTo?: { notify: boolean }) => {
    if (!notDoneReady(draft)) return
    if (!actions) {
      console.info("not complete", visit.id, draft.reason, moveTo ? `${pick.day} ${pick.start ?? ""}` : "later")
      return (close(false), onLeft?.())
    }
    const marked = await actions.markNotDone(visit.id, draft.reason as NotDoneReason, draft.note.trim() || undefined)
    if (!marked.ok) return setProblem(marked.message)
    if (moveTo) {
      const moved = await actions.move(visit.id, pick.day, pick.start, { notify: moveTo.notify })
      if (!moved.ok) return setProblem(moved.message)
      toast(`Not complete. Moved to ${dayLabel(pick.day)}${moveTo.notify ? "" : ", no text sent"}. `, async () => void (await actions.putBack(visit.id, moved.data as Where)))
    } else toast("Not complete. Waiting on Unscheduled. ", async () => void (await actions.putBack(visit.id, marked.data as Where)))
    close(false)
    onLeft?.()
  }
  return (
    <FieldSheet
      open={open}
      onOpenChange={close}
      title={step === "why" ? NOT_DONE_WORDS.title : "New day"}
      description={step === "why" ? NOT_DONE_WORDS.line : undefined}
      primary={step === "why" && draft.reason === "other" ? { label: "Pick a new day", disabled: !notDoneReady(draft), onClick: () => setStep("day") } : undefined}
      primaryNode={step === "day" ? <SplitButton className="w-full [&>button:first-child]:flex-1" label="Move and text the customer" menuLabel="More ways to move" onClick={() => void write({ notify: true })} menu={[{ label: "Move without texting", disabled: chosen, onSelect: () => void write({ notify: false }) }]} /> : undefined}
      secondary={step === "why" ? undefined : { label: NOT_DONE_WORDS.later, onClick: () => void write() }}
      cancel={step === "why" ? "Cancel" : false}
    >
      {step === "why" ? (
        <div className="flex flex-col gap-3">
          <ChoiceRows legend="Why" value={draft.reason} onChange={choose} options={notDoneRows()} />
          {draft.reason === "other" && <Input aria-label="What happened" autoFocus value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="What happened" className="min-h-(--control-lg)" />}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <DayCalendar offers={[]} free={{ from: today, timesFor: () => OFFICE_STARTS }} hidePastWeeks className="space-y-3" density="sheet" headingLevel={3} legend="Day" value={pick} onChange={(next) => setPick({ day: next.day ?? pick.day, start: next.start ?? pick.start })} />
          {chosen && <p data-slot="move-chosen" className="type-admin-meta text-muted-foreground">A chosen time is always told.</p>}
          <p role="alert" className="type-admin-body text-destructive empty:hidden">{problem}</p>
        </div>
      )}
    </FieldSheet>
  )
}
