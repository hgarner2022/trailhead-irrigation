"use client"

import { useEffect, useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { Textarea } from "@/components/ui/textarea"
import type { NotifyPreview, VisitActions } from "./visit-actions-types"

// Notify the customer (docs/plans/2026-11-25-scheduler-design.md 7.8, decision D5): a move texts no one on its own, and the toast's Notify the customer opens THIS: the message already written
// (the date-moved words with the new day, the exact time when one was chosen and the visit's link), editable when it is a text, then Send. An email (no mobile, or texts paused) is shown as it will go.
// The words and the rules (STOP, paused, the opt-out line, the length) are the server's (`visits.notifyPreview`, `visits.notifyMove`); nothing is sent until Send. Client component.

const TEXT_MAX = 320

export function NotifyMoveDialog({ visitId, who, actions, open, onOpenChange, onSent }: { visitId: string; /** the customer's first name, for the title */ who: string; actions?: VisitActions; open: boolean; onOpenChange: (open: boolean) => void; onSent?: () => void }) {
  const [preview, setPreview] = useState<NotifyPreview | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [text, setText] = useState("")
  useEffect(() => {
    if (!open || !actions?.notifyPreview) return
    let live = true
    void actions.notifyPreview(visitId).then((out) => {
      if (!live) return
      if (!out.ok) return setProblem(out.message)
      setPreview(out.data)
      setText(out.data.text)
    })
    return () => {
      live = false
    }
  }, [open, visitId, actions])
  const send = async () => {
    if (!actions?.notifyMove) return { ok: false as const, message: "This cannot be sent from here." }
    const out = await actions.notifyMove(visitId, preview?.editable ? text.trim() : undefined)
    if (out.ok) onSent?.()
    return out
  }
  const channelLine = !preview ? null : preview.channel === "email" ? "Goes by email." : preview.optOut ? "Goes by text, with the opt-out line added. Replies of STOP are honored." : "Goes by text."
  return (
    <ConfirmDialog
      slot="notify-move"
      title={`Notify ${who}`}
      message={problem ?? preview?.reason ?? channelLine ?? "Getting the message ready."}
      confirmLabel="Send"
      confirmDisabled={!preview?.channel || !text.trim()}
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={send}
    >
      {preview?.channel && (
        <FormRow label="Message" hideLabel hint={preview.editable ? `${text.length}/${TEXT_MAX}` : preview.subject ?? undefined}>
          <Textarea value={text} maxLength={TEXT_MAX} rows={preview.editable ? 5 : 8} readOnly={!preview.editable} onChange={(e) => setText(e.target.value)} />
        </FormRow>
      )}
    </ConfirmDialog>
  )
}
