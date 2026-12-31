"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import type { Attention } from "@/lib/admin/types"
import { NUMBER_ROW_KEY } from "@/lib/admin/undelivered"
import { isJevRow } from "@/lib/admin/jev-row"
import { useUndoToast } from "./Toast"

// The two buttons on a Needs action row: the kind's one action, and Dismiss (docs/UX_PATTERNS.md: Home is an
// inbox, so every row is clearable). `onAction` and `onDismiss` are server actions in the app (Home's page
// supplies them); without them the buttons only log, as in the catalog. Dismiss acts at once, hides the row and
// offers Undo for ten seconds; Undo runs the same handler with `undo`. A refusal puts the row back and shows
// the API's words under the buttons. Client because of the clicks; the list itself stays a server component.

export const ACTION_LABELS: Record<Exclude<Attention["kind"], "text-reply">, string> = {
  "new-pass": "Open",
  "pending-pass": "Open",
  owed: "Collect payment",
  "charge-not-pressed": "Charge",
  overdue: "Remind",
  "charge-failed": "Send card link",
  "no-card": "Send card link",
  "jobs-failed": "Retry",
  "card-expiring": "Send card link",
  "not-closed": "Mark complete",
  "pass-cancelled": "Open",
  "customer-changed": "Open job",
  "texts-paused": "Open Settings",
  "text-undelivered": "Open",
  "provider-limit": "Open Schedule",
  "quote-request": "Open request",
  "quote-decided": "Open quote",
  "quote-deposit": "Open quote",
  scheduled: "Open Schedule",
  unplaced: "Open visit",
  waiting: "Open visit",
  "time-off-request": "Review",
}

/** What a server action answers: done, or the words to show. */
export type ActionResult = { ok: true; message?: string } | { ok: false; message: string }

export interface AttentionActionProps {
  item: Attention
  onAction?: (item: Attention) => Promise<ActionResult | void>
  /** dismiss, or with `undo` bring it back */
  onDismiss?: (item: Attention, undo: boolean) => Promise<ActionResult | void>
  /** a tech's row: dismissing is the office's */
  noDismiss?: boolean
}

/** The row's button: a Card not charged row names the amount it will charge; a failed card on a job with no pass can only be opened. */
export const attentionLabel = (item: Attention): string => {
  // The one row about the sending number (many texts, one cause) opens Settings, where Messages explains it.
  if (item.kind === "text-undelivered" && item.key === NUMBER_ROW_KEY) return "Open Settings"
  if (item.kind === "charge-not-pressed" && item.amount) return `Charge $${item.amount.toLocaleString("en-US")}`
  // a reply has no button: the whole row opens its thread
  if (item.kind === "text-reply") return "Open customer"
  const base = item.kind === "charge-failed" && !item.passId ? "Open" : ACTION_LABELS[item.kind]
  // a button names what it opens: the visit, the job or the customer the row is about (the choice `attentionRecord` makes in NeedsAttention.tsx)
  if (base === "Open" || base === "Open job") {
    if (item.visitId) return "Open visit"
    if (item.jobId || item.passId) return "Open job"
    if (item.customerId) return "Open customer"
  }
  return base
}

export function AttentionAction({ item, onAction, onDismiss, noDismiss = false }: AttentionActionProps) {
  const label = attentionLabel(item)
  const [pending, start] = useTransition()
  const [note, setNote] = useState("")
  const [gone, setGone] = useState(false)
  const toast = useUndoToast()
  const run = () => {
    if (!onAction) return console.info(label.toLowerCase(), [item.kind, item.passId])
    start(async () => {
      const result = await onAction(item)
      setNote(result?.message ?? "")
    })
  }
  const dismiss = async () => {
    if (!onDismiss) return console.info("dismiss", [item.kind, item.key])
    setGone(true)
    // A grouped row dismisses every row it stands for, and its Undo brings every one back.
    const rows = item.members ?? [item]
    for (const row of rows) {
      const result = await onDismiss(row, false)
      if (result && !result.ok) {
        for (const done of rows.slice(0, rows.indexOf(row))) await onDismiss(done, true)
        setGone(false)
        setNote(result.message)
        return
      }
    }
    toast("Dismissed.", async () => {
      for (const row of rows) await onDismiss(row, true)
      setGone(false)
    })
  }
  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      {gone && <span data-dismissed hidden />}
      <div className="flex items-center gap-1">
        {item.kind !== "text-reply" && !isJevRow(item) && <Button size="sm" variant="outline" data-slot="attention-action" className="shrink-0" aria-label={`${label}: ${item.message}`} disabled={pending} onClick={run}>
          {label}
        </Button>}
        {/* a time off request is answered (Approve or Decline), never dismissed: a person is waiting on it */}
        {!noDismiss && item.kind !== "time-off-request" && <Button size="sm" variant="ghost" data-slot="attention-dismiss" className="shrink-0 text-muted-foreground" aria-label={`Dismiss: ${item.message}`} onClick={() => void dismiss()}>
          Dismiss
        </Button>}
      </div>
      <p role="status" className="max-w-48 text-right type-admin-meta text-muted-foreground empty:hidden">
        {note}
      </p>
    </div>
  )
}
