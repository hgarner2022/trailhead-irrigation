"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { optionClass, optionGroup } from "@/components/blocks/option-styles"
import { useKeyboardFocus } from "@/components/blocks/keyboard-focus"
import { Textarea } from "@/components/ui/textarea"
import { NOT_DONE_LABEL, NOT_DONE_REASONS, type NotDoneReason } from "@/lib/admin/visit-defaults"
import { cn } from "@/lib/utils"

// Not done, from the field: the visit panel's own dialog and words ("It goes back to Unscheduled, and the reason is kept."), with the four reasons
// as big chips to tap instead of a select. "Something else" opens one box for what happened; the keyboard's microphone fills it.

export interface NotDoneDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (reason: NotDoneReason, note?: string) => Promise<{ ok: true } | { ok: false; message: string }>
}

export function NotDoneDialog({ open, onOpenChange, onConfirm }: NotDoneDialogProps) {
  const [reason, setReason] = useState<NotDoneReason>("could-not-get-in")
  const [note, setNote] = useState("")
  // the chosen chip is navy; its ring shows only while the keyboard steers, never round the fill after a tap or the dialog opening
  const kbd = useKeyboardFocus()
  return (
    <ConfirmDialog
      slot="field-not-done"
      title="Not done"
      message="It goes back to Unscheduled, and the reason is kept."
      confirmLabel="Mark not done"
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={() => onConfirm(reason, note.trim() || undefined)}
    >
      <div role="radiogroup" aria-label="Why" className={cn("grid grid-cols-1 gap-4", optionGroup)} data-kbd={kbd.shown || undefined} {...kbd.handlers}>
        {NOT_DONE_REASONS.map((r) => (
          <button key={r} type="button" role="radio" aria-checked={reason === r} onClick={() => setReason(r)} className={cn(optionClass({ selected: reason === r, focus: "selfKbd" }), "flex h-14 items-center px-4 text-left text-base font-medium")}>
            {NOT_DONE_LABEL[r]}
          </button>
        ))}
      </div>
      {reason === "other" && (
        <FormRow label="What happened">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="text-base" />
        </FormRow>
      )}
    </ConfirmDialog>
  )
}
