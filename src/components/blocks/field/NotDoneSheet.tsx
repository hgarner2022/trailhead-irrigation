"use client"

import { useState } from "react"
import { DayCalendar } from "@/components/blocks/DayCalendar"
import { Button } from "@/components/ui/button"
import { NO_PICK, OFFICE_STARTS, type DayTimeOffer, type DayTimePick } from "@/lib/booking/day-time"
import { EMPTY_NOT_DONE, NOT_DONE_WORDS, notDoneEffects, notDoneReady, notDoneRows, type NotDoneDraft } from "@/lib/admin/not-done-flow"
import type { NotDoneReason } from "@/lib/admin/visit-defaults"
import { FieldSheet } from "./FieldSheet"
import { ProblemSheet } from "./ProblemSheet"

// Not done in the field (Hannah, Dec 1 2026), the office's flow on a phone: the same model (`src/lib/admin/not-done-flow.ts`), two steps in one sheet. Step one is "Why": the four reasons as one-line rows, none chosen, the one
// primary "Pick a new day" off until one is. Pressing it writes Not done with its reason (the visit stays on its job), then step two is the Move dialog's own calendar and times: "Move and text the customer" (the date-moved
// text), "Move without texting" under the calendar, and a quiet "Later", which leaves the visit first on Unscheduled with its reason. Dismissing the sheet at step two is Later.

type Answer = { ok: true } | { ok: false; message: string }

export interface NotDoneSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  offers: readonly DayTimeOffer[]
  isPass?: boolean
  /** writes Not done with its reason; the visit stays on its job */
  onRecord: (reason: NotDoneReason, note?: string) => Promise<Answer>
  /** moves the visit to the day (and time) chosen, with the customer's text or without it */
  onMove: (pick: DayTimePick, notify: boolean) => Promise<Answer>
  /** "Later": nothing more to write; the screen takes the visit off the day */
  onLater: () => void
}

export function NotDoneSheet({ open, onOpenChange, offers, isPass = false, onRecord, onMove, onLater }: NotDoneSheetProps) {
  const [draft, setDraft] = useState<NotDoneDraft>(EMPTY_NOT_DONE)
  const [step, setStep] = useState<"why" | "day">("why")
  const [pick, setPick] = useState<DayTimePick>(NO_PICK)
  const [problem, setProblem] = useState("")
  const reset = () => (setDraft(EMPTY_NOT_DONE), setStep("why"), setPick(NO_PICK), setProblem(""))
  const close = (o: boolean) => {
    if (!o && step === "day") onLater()
    onOpenChange(o)
    if (!o) reset()
  }
  const record = async () => {
    const mark = notDoneEffects(draft, { next: "pick-day" }, isPass).find((e) => e.kind === "mark")
    if (!mark || mark.kind !== "mark") return
    const out = await onRecord(mark.reason, mark.note)
    if (out.ok) (setProblem(""), setStep("day"))
    else setProblem(out.message)
  }
  const move = async (notify: boolean) => {
    const out = await onMove(pick, notify)
    if (out.ok) (onOpenChange(false), reset())
    else setProblem(out.message)
  }
  if (step === "why")
    return (
      <FieldSheet open={open} onOpenChange={close} title={NOT_DONE_WORDS.title} description={NOT_DONE_WORDS.line} primary={{ label: NOT_DONE_WORDS.primary, disabled: !notDoneReady(draft), onClick: record }}>
        <ProblemSheet reasons={notDoneRows()} value={draft.reason} onValue={(v) => setDraft({ ...draft, reason: v as NotDoneReason })} note={draft.note} onNote={(note) => setDraft({ ...draft, note })} />
        {problem && (
          <p role="alert" className="mt-3 type-admin-body text-destructive">
            {problem}
          </p>
        )}
      </FieldSheet>
    )
  return (
    <FieldSheet open={open} onOpenChange={close} title={NOT_DONE_WORDS.primary} primary={{ label: NOT_DONE_WORDS.moveAndText, disabled: !pick.day, onClick: () => move(true) }} cancel={NOT_DONE_WORDS.later}>
      <div className="flex flex-col gap-3">
        <DayCalendar offers={offers} value={pick} onChange={setPick} legend="New day" density="sheet" headingLevel={3} free={{ from: offers[0]?.day ?? "2026-11-13", timesFor: () => OFFICE_STARTS }} anyTime />
        <Button size="field" variant="outline" disabled={!pick.day} onClick={() => move(false)}>
          {NOT_DONE_WORDS.moveQuiet}
        </Button>
        {problem && (
          <p role="alert" className="type-admin-body text-destructive">
            {problem}
          </p>
        )}
      </div>
    </FieldSheet>
  )
}
