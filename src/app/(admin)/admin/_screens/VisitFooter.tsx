"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { DayField } from "@/components/blocks/DayField"
import { RecordFooter, type FooterAction } from "@/components/blocks/RecordFooter"
import { useUndoToast } from "@/components/blocks/Toast"
import { jobUrl } from "@/lib/admin/links"
import type { AdminData, Pass, Visit } from "@/lib/admin/types"
import { CancelVisitDialog, EditDialog, TextDialog, type WholeJobCancel } from "./VisitEditText"
import { MoveDialog } from "./VisitMove"
import { NotDoneDialog } from "./VisitMoveDone"
import { OnMyWay } from "./VisitOnMyWay"
import { useOpenRecord } from "./RecordHost"
import type { VisitActions } from "./visit-actions-types"
import type { BarId, VisitBar } from "./visit-bar-model"
import { aheadSentence, type VisitFooterPlan } from "./visit-collect-model"
import { FORM_STATUS, useRunner } from "./use-runner"
import { kindLabel, type VisitFacts } from "./visit-panel-model"
import { money } from "@/lib/admin/format"

// The visit panel's footer (`RecordFooter`) and the dialogs its buttons open, each ONE `ConfirmDialog` and never two at once. Which buttons
// there are, by state, is `visitBar` (docs/plans/2026-11-18-admin-holistic-design.md, section 7). Mark complete asks the day (and "This visit is
// scheduled for Friday. Mark it done today?" when its day is ahead), writes the done fact and nothing else, and then the panel itself turns
// to "How is this paid?" (`CollectPayment` in the panel's body, its one button here in the footer). Undo complete acts at once with ten seconds
// of Undo; Refund asks first. While the panel is collecting, the footer has the choice's button and a Cancel. Without `actions` (the
// catalog) the buttons only log.

const LABELS: Record<BarId, string> = {
  place: "Schedule",
  move: "Move",
  "mark-done": "Mark complete",
  "not-done": "Not complete",
  edit: "Edit",
  text: "Send a text",
  "on-my-way": "On my way",
  cancel: "Cancel visit",
  confirmed: "Customer confirmed",
  collect: "Collect payment",
  "open-job": "Open job",
  "undo-done": "Undo complete",
  refund: "Refund",
}

const yearBefore = (day: string) => `${+day.slice(0, 4) - 1}${day.slice(4, 10)}`

function MarkDoneDialog({ visit, today, visitDay, open, onOpenChange, onDone, actions }: { visit: Visit; today: string; visitDay?: string; open: boolean; onOpenChange: (open: boolean) => void; onDone: () => void; actions?: VisitActions }) {
  const [day, setDay] = useState(today)
  const toast = useUndoToast()
  const ahead = aheadSentence(visitDay, today)
  const done = async () => {
    if (!actions) return (console.info("mark complete", visit.id, day), onDone(), { ok: true as const })
    const out = await actions.markDone(visit.id, day !== today ? { completedOn: day } : {})
    if (out.ok) {
      toast("Marked complete. ", async () => void (await actions.undoDone(visit.id)))
      onDone()
    }
    return out
  }
  return (
    <ConfirmDialog
      slot="mark-done"
      title={ahead ? "Mark complete today?" : "Mark complete"}
      message={ahead || `${kindLabel(visit)} for ${visit.clientName}.`}
      confirmLabel="Mark complete"
      confirmDisabled={!day}
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={done}
    >
      <p className="type-admin-body text-muted-foreground">Nothing is charged. How it is paid is the next step.</p>
      <DayField label="Completed on" value={day} onChange={(d) => setDay(d || today)} from={yearBefore(today)} to={today} />
    </ConfirmDialog>
  )
}

export interface VisitFooterProps {
  facts: VisitFacts
  people: AdminData["settings"]["people"]
  plan: VisitFooterPlan
  bar: VisitBar
  /** a tech's data carries no phone or email: the dialog trusts the API to refuse a customer with no mobile */
  contactHidden?: boolean
  /** today as a Mountain calendar day */
  today: string
  visitDay?: string
  pass?: Pass
  actions?: VisitActions
  /** beat two is open in the body: the footer holds its one button and a Cancel */
  collecting: boolean
  /** beat two has gone through: the Cancel goes and the one Close stays */
  settled: boolean
  /** open beat two (the unpaid visit's Collect, and what Mark complete leads to) */
  onCollect: () => void
  onMarkedDone: () => void
  onLeaveCollect: () => void
  /** a host that draws one of these actions its own way (the phone's On my way, Send a message, Not complete, Open job): its handler replaces the dialog the button opens */
  intercept?: Partial<Record<BarId, () => void>>
  /** the destructive action goes last in More, in red, instead of a ghost button (the phone's bar, where room is short) */
  destructiveInMenu?: boolean
  /** Not complete's "Later" was written: the visit waits on Unscheduled */
  onNotDoneLater?: () => void
  /** the phone: Mark complete acts at once (Undo at the bottom) and the day it was done on is a quiet "Complete on another day" under More */
  immediateDone?: boolean
  /** the phone: the first outline (Not complete) stays visible beside the primary */
  phoneSecondary?: boolean
  /** more rows at the end of More (the phone's "Start without notifying", "Open customer") */
  extraMore?: FooterAction[]
  /** a word of a button the phone says its own way ("Move or reassign") */
  labels?: Partial<Record<BarId, string>>
  /** the job's only visit (`soleVisitOf`): the one cancel reads "Cancel job" and cancels the whole job through the same dialog */
  wholeJob?: WholeJobCancel
  /** on the row of buttons itself (the Schedule peek puts it beside its own buttons: `w-auto`) */
  className?: string
}

/** The footer slot of the visit panel and the dialogs it opens. */
export function VisitFooter({ facts, people, plan, bar, contactHidden, today, visitDay, pass, actions, collecting, settled, onCollect, onMarkedDone, onLeaveCollect, intercept = {}, destructiveInMenu, onNotDoneLater, immediateDone, phoneSecondary, extraMore = [], labels: givenLabels = {}, wholeJob, className }: VisitFooterProps) {
  const labels: Partial<Record<BarId, string>> = wholeJob ? { cancel: "Cancel job", ...givenLabels } : givenLabels
  const { visit, client } = facts
  const [open, setOpen] = useState<null | "done" | "move" | "not-done" | "edit" | "text" | "on-my-way" | "cancel" | "refund">(null)
  const shown = (which: NonNullable<typeof open>) => ({ open: open === which, // closing clears only this dialog: Not complete's Pick a new day opens Move, then the confirm closes Not complete, and that must not close Move
    onOpenChange: (o: boolean) => setOpen((cur) => (o ? which : cur === which ? null : cur)) })
  const { pending, error, run } = useRunner()
  const toast = useUndoToast()
  const host = useOpenRecord()
  const refund = plan.refund
  const undo = () => {
    if (!actions) return console.info("undo complete", visit.id)
    run(
      () => actions.undoDone(visit.id),
      () => toast("Marked not complete yet. ", async () => void (await actions.markDone(visit.id, visit.completedOn ? { completedOn: visit.completedOn } : {}))),
    )
  }
  const confirmed = () => {
    if (!actions) return console.info("customer confirmed", visit.id)
    run(() => actions.confirmDay(visit.id), () => toast("Marked confirmed. "))
  }
  const doneNow = () => {
    if (!actions) return (console.info("mark complete", visit.id), onMarkedDone())
    run(
      () => actions.markDone(visit.id, {}),
      () => (toast("Marked complete. ", async () => void (await actions.undoDone(visit.id))), onMarkedDone()),
    )
  }
  const act: Record<BarId, FooterAction> = {
    place: { label: LABELS.place, onClick: () => setOpen("move") },
    move: { label: LABELS.move, onClick: () => setOpen("move") },
    "mark-done": { label: LABELS["mark-done"], onClick: immediateDone ? doneNow : () => setOpen("done"), disabled: immediateDone ? pending : undefined },
    "not-done": { label: LABELS["not-done"], onClick: () => setOpen("not-done") },
    edit: { label: LABELS.edit, onClick: () => setOpen("edit") },
    text: { label: LABELS.text, onClick: () => setOpen("text") },
    "on-my-way": { label: LABELS["on-my-way"], onClick: () => setOpen("on-my-way") },
    cancel: { label: LABELS.cancel, onClick: () => setOpen("cancel") },
    confirmed: { label: LABELS.confirmed, onClick: confirmed, disabled: pending },
    collect: { label: plan.unpaid > 0 ? `Collect ${money(plan.unpaid)}` : LABELS.collect, onClick: onCollect },
    "open-job": host && visit.jobId ? { label: LABELS["open-job"], onClick: () => host.open("job", visit.jobId!) } : { label: LABELS["open-job"], href: visit.jobId ? jobUrl(visit.jobId) : undefined },
    "undo-done": { label: LABELS["undo-done"], onClick: undo, disabled: pending },
    refund: { label: refund ? `Refund ${money(refund.left)}` : LABELS.refund, onClick: () => setOpen("refund") },
  }
  const named = (id: BarId): FooterAction => (labels[id] ? { ...act[id], label: labels[id]! } : act[id])
  const pick = (id: BarId): FooterAction => (intercept[id] ? { ...named(id), href: undefined, onClick: intercept[id] } : named(id))
  const anotherDay: FooterAction[] = immediateDone && (bar.primary === "mark-done" || bar.more.includes("mark-done")) ? [{ label: "Complete on another day", onClick: () => setOpen("done") }] : []
  const secondary = bar.secondary.map(pick)
  return (
    <>
      {collecting ? (
        <RecordFooter slot secondary={settled ? undefined : [{ label: "Cancel", onClick: onLeaveCollect }]} />
      ) : (
        <RecordFooter
          primary={bar.primary ? pick(bar.primary) : undefined}
          secondary={secondary.length === 0 ? undefined : secondary.length === 1 ? [secondary[0]!] : [secondary[0]!, secondary[1]!]}
          more={[...bar.more.map(pick), ...anotherDay, ...extraMore]}
          destructive={bar.destructive ? pick(bar.destructive) : undefined}
          destructiveInMenu={destructiveInMenu}
          phoneSecondary={phoneSecondary}
          className={className}
        />
      )}
      <p role="alert" className={`${FORM_STATUS} w-full text-destructive`}>
        {error}
      </p>
      <MarkDoneDialog visit={visit} today={today} visitDay={visitDay} {...shown("done")} onDone={onMarkedDone} actions={actions} />
      <MoveDialog key={`move-${visit.id}-${visit.scheduledOn ?? ""}`} visit={visit} today={today} cutoffDays={facts.cutoffDays} actions={actions} {...shown("move")} />
      <NotDoneDialog visit={visit} actions={actions} onPickDay={() => setOpen("move")} onLater={onNotDoneLater} {...shown("not-done")} />
      <EditDialog key={`edit-${visit.id}`} visit={visit} people={people} actions={actions} {...shown("edit")} />
      <TextDialog client={client} visitId={visit.id} actions={actions} contactHidden={contactHidden} {...shown("text")} />
      <OnMyWay visit={visit} actions={actions} {...shown("on-my-way")} />
      <CancelVisitDialog visit={visit} pass={pass} client={client} contactHidden={contactHidden} actions={actions} wholeJob={wholeJob} {...shown("cancel")} />
      {refund && (
        <ConfirmDialog
          title={`Refund ${money(refund.left)}?`}
          message={`Takes back the ${money(refund.left)} recorded by ${refund.method}. It is a refund row on the job and nothing is deleted.`}
          destructive
          confirmLabel={`Refund ${money(refund.left)}`}
          {...shown("refund")}
          onConfirm={actions ? () => actions.refundPayment(refund.paymentId) : undefined}
          log={`refund ${refund.paymentId}`}
        />
      )}
    </>
  )
}
