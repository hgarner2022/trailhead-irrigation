"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ConfirmDialog } from "./ConfirmDialog"
import { FormRow } from "./FormRow"
import { Notice } from "./Notice"
import { RecordFacts, type RecordFact } from "./RecordPanel"
import { NOTE_MAX, insideWords } from "./time-off-model"
import { requestWords, type TimeOffRequest } from "./time-off-requests"

// An admin answers a time off request (docs/plans/2026-12-28-personal-settings-time-off-research.md): who asked, for when, their note, and the visits
// already on those days (they stay where they are, as with any time off). Approve is the one filled button; Decline asks for an optional line for the
// person first. Opened from the Home row and from the person's row in Settings, People. Pure props: the screen owns what each answer does.

export interface TimeOffRequestDialogProps {
  request: TimeOffRequest
  open: boolean
  onOpenChange: (open: boolean) => void
  onApprove: (request: TimeOffRequest) => void | Promise<void>
  onDecline: (request: TimeOffRequest, note: string) => void | Promise<void>
}

export function TimeOffRequestDialog({ request, open, onOpenChange, onApprove, onDecline }: TimeOffRequestDialogProps) {
  const [declining, setDeclining] = useState(false)
  const [note, setNote] = useState("")
  const first = request.personName.split(" ")[0]
  const inside = request.inside ?? []
  const rows: RecordFact[] = [["Who", request.personName], ["When", requestWords(request)], ...(request.note ? ([["Note", request.note]] as RecordFact[]) : [])]
  const done = () => onOpenChange(false)
  return (
    <ConfirmDialog title="Time off request" open={open} onOpenChange={onOpenChange} actions="none" size="md" slot="time-off-request-dialog">
      <div className="flex flex-col gap-4">
        <RecordFacts rows={rows} />
        {inside.length > 0 && (
          <Notice tone="warning" role="status">
            {insideWords(inside)}
          </Notice>
        )}
        {declining && (
          <FormRow label={`A line for ${first}`} hint="Optional">
            <Input autoFocus value={note} maxLength={NOTE_MAX} onChange={(e) => setNote(e.target.value)} className="min-h-(--control-touch)" />
          </FormRow>
        )}
      </div>
      <DialogFooter>
        {declining ? (
          <>
            <Button type="button" variant="outline" onClick={() => setDeclining(false)}>
              Back
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                await onDecline(request, note.trim())
                done()
              }}
            >
              Decline
            </Button>
          </>
        ) : (
          <>
            <Button type="button" variant="outline" onClick={() => setDeclining(true)}>
              Decline
            </Button>
            <Button
              type="button"
              onClick={async () => {
                await onApprove(request)
                done()
              }}
            >
              Approve
            </Button>
          </>
        )}
      </DialogFooter>
    </ConfirmDialog>
  )
}
