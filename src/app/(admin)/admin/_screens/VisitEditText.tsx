"use client"

import { Grid } from "@/components/ui/grid"
import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { formatPhone } from "@/lib/format/contact"
import { visitPaid } from "@/lib/admin/jobs"
import type { AdminData, Client, Pass, Visit } from "@/lib/admin/types"
import type { VisitActions } from "./visit-actions-types"
import { BLOCKED_LINE, pausedLine, useNumberBlocked, useTextsPaused } from "./texts-paused"
import { dayLabel, dayOfVisit, kindLabel, priceWords } from "./visit-panel-model"
import { SelectField } from "@/components/blocks/SelectField"
import { SplitButton } from "@/components/blocks/SplitButton"

// Edit (minutes, who, access note: notes are added in the Notes and history block, never rewritten here), Send a text and Cancel visit:
// the visit panel's quieter actions, each a footer button that opens ONE `ConfirmDialog` (nothing grows in the panel's body). Edit and
// Send are forms with the dialog's own button; Cancel asks first and names the visit and the money (it is the one action here that
// cannot be taken back). A refusal shows in the API's words in the dialog. Client component.

export const TEXT_MAX = 320

interface Shown {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditDialog({ visit, people, actions, open, onOpenChange }: { visit: Visit; people: AdminData["settings"]["people"]; actions?: VisitActions } & Shown) {
  const [minutes, setMinutes] = useState(String(visit.minutes ?? 60))
  const [personId, setPersonId] = useState(visit.personId ?? "")
  const [access, setAccess] = useState(visit.property?.accessNote ?? "")
  const save = async () => {
    const changes = {
      ...(Number(minutes) !== (visit.minutes ?? 60) ? { durationMinutes: Number(minutes) } : {}),
      ...(personId && personId !== visit.personId ? { personId } : {}),
      ...(access !== (visit.property?.accessNote ?? "") ? { accessNote: access } : {}),
    }
    if (!actions) return (console.info("edit", visit.id, changes), { ok: true as const })
    return actions.edit(visit.id, changes)
  }
  return (
    <ConfirmDialog slot="visit-edit" title="Edit" message="Minutes, who and the access note. Notes are added in Notes and history." confirmLabel="Save" open={open} onOpenChange={onOpenChange} onConfirm={save}>
      <Grid cols={{ base: 2 }} gap="snug" align="stretch">
        <FormRow label="Minutes">
          <SelectField value={minutes} onChange={(e) => setMinutes(e.target.value)}>
            {Array.from({ length: 32 }, (_, i) => (i + 1) * 15).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </SelectField>
        </FormRow>
        <FormRow label="Who">
          <SelectField value={personId} onChange={(e) => setPersonId(e.target.value)} disabled={!visit.scheduledOn}>
            {!visit.personId && <option value="">No one yet</option>}
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
        </FormRow>
      </Grid>
      <FormRow label="Access note">
        <Input value={access} onChange={(e) => setAccess(e.target.value)} placeholder="Gate code, dog, where the controller is" className="min-h-(--control-touch)" />
      </FormRow>
    </ConfirmDialog>
  )
}

/** The consent line the text shows before it goes: where it goes, what it says at the end. */
export function textConsentLine(client: Pick<Client, "phone"> | undefined, contactHidden = false): string {
  return client?.phone || contactHidden ? `Goes by text to ${client?.phone ? formatPhone(client.phone) : "the customer's mobile"}, with the opt-out line added. Replies of STOP are honored.` : "This customer has no mobile number, so a text cannot go."
}

export function TextDialog({ client, visitId, actions, contactHidden, open, onOpenChange }: { client: Pick<Client, "id" | "phone" | "email"> | undefined; visitId?: string; actions?: VisitActions; contactHidden?: boolean } & Shown) {
  const [text, setText] = useState("")
  const paused = useTextsPaused()
  const blocked = useNumberBlocked() && !paused
  // While texts are paused the words go by email, so what matters is the address, not the mobile.
  const canSend = contactHidden ? Boolean(client) : paused ? Boolean(client?.email) : Boolean(client?.phone)
  const send = async () => {
    if (!client) return { ok: false as const, message: paused ? pausedLine(undefined) : "This customer has no mobile number, so a text cannot go." }
    if (!actions) return (console.info("send text", client.id, text), { ok: true as const })
    const out = await actions.sendText(client.id, visitId, text.trim())
    if (out.ok) setText("")
    return out
  }
  return (
    <ConfirmDialog slot="visit-text" title="Send a text" message={paused ? pausedLine(client) : blocked ? `${BLOCKED_LINE} ${textConsentLine(client, contactHidden)}` : textConsentLine(client, contactHidden)} confirmLabel={paused ? "Send email" : "Send text"} confirmDisabled={!text.trim() || !canSend} open={open} onOpenChange={onOpenChange} onConfirm={send}>
      <FormRow label="Text to send" hideLabel hint={`${text.length}/${TEXT_MAX}`}>
        <Textarea value={text} maxLength={TEXT_MAX} rows={3} onChange={(e) => setText(e.target.value)} placeholder="Running 20 minutes late." />
      </FormRow>
    </ConfirmDialog>
  )
}

/** What Cancel visit says will happen to the money, in words. */
export function cancelSentence(visit: Visit, pass?: Pass): string {
  const rest = pass ? ` The rest of Season Pass ${pass.number} stays.` : ""
  const paid = visitPaid(visit)
  const money = paid ? `The ${priceWords(visit)} already collected is not returned here.` : (visit.price ?? 0) > 0 ? `${priceWords(visit)} will not be charged.` : "Nothing will be charged."
  return `${money}${rest}`
}

/** How the customer would be told of a cancel, by the same rules the Send a text dialog follows: a text to the mobile, an email when there is no mobile or texts are paused, nobody when there is neither. A tech's data carries no phone or email, so the API decides (`contactHidden`). */
export function cancelTold(client: Pick<Client, "phone" | "email"> | undefined, paused: boolean, contactHidden = false): "text" | "email" | null {
  if (contactHidden) return client ? "text" : null
  if (!paused && client?.phone) return "text"
  return client?.email ? "email" : null
}

const NOTE_MAX = 140

/** The job's only visit: the one dialog cancels the whole job (`jobs.cancel`), told or not the same way. `held` is the money the job holds, which refuses it. */
export interface WholeJobCancel {
  jobId: string
  held: number
  cancel?: (jobId: string, opts?: { notify?: boolean; note?: string }) => Promise<{ ok: true } | { ok: false; message: string }>
}

export function CancelVisitDialog({ visit, pass, client, contactHidden, actions, wholeJob, open, onOpenChange }: { visit: Visit; pass?: Pass; client?: Pick<Client, "id" | "phone" | "email">; contactHidden?: boolean; actions?: VisitActions; wholeJob?: WholeJobCancel } & Shown) {
  const day = dayOfVisit(visit)
  const what = `${visit.clientName}'s ${kindLabel(visit).toLowerCase()}${day ? ` on ${dayLabel(day)}` : ""}`
  const paused = useTextsPaused()
  const told = cancelTold(client, paused, contactHidden)
  const [note, setNote] = useState("")
  // The customer is told only by the button that says so: "Cancel and text the customer" (or email), or quietly from under the caret.
  const cancel = async (variant?: string) => {
    const notify = variant === "tell"
    const opts = notify ? { notify: true, ...(note.trim() ? { note: note.trim() } : {}) } : undefined
    if (wholeJob) return wholeJob.cancel ? wholeJob.cancel(wholeJob.jobId, opts) : { ok: true as const }
    if (!actions) return { ok: true as const }
    return actions.cancel(visit.id, undefined, opts)
  }
  const wired = wholeJob ? Boolean(wholeJob.cancel) : Boolean(actions)
  const emailing = told === "email"
  return (
    <ConfirmDialog
      slot="visit-cancel"
      size={told ? "md" : "sm"}
      title={`Cancel ${what}?`}
      message={cancelSentence(visit, pass)}
      blocked={wholeJob && wholeJob.held > 0 ? "This job has a payment. Refund it first." : undefined}
      destructive
      confirmLabel={wholeJob ? "Cancel job" : "Cancel visit"}
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={wired ? cancel : undefined}
      log={wholeJob ? `cancel job ${wholeJob.jobId}` : `cancel visit ${visit.id}`}
      renderConfirm={
        told
          ? ({ confirm, pending }) => (
              <SplitButton
                variant="destructive"
                label={emailing ? "Cancel and email the customer" : "Cancel and text the customer"}
                menuLabel="More ways to cancel"
                disabled={pending}
                onClick={() => confirm("tell")}
                menu={[{ label: emailing ? "Cancel without emailing" : "Cancel without texting", disabled: note.trim() !== "", onSelect: () => confirm("quiet") }]}
              />
            )
          : undefined
      }
    >
      {told && !(wholeJob && wholeJob.held > 0) && (
        <>
          {emailing && <p data-slot="cancel-email-line" className="type-admin-body text-muted-foreground">{paused ? pausedLine(client) : `Goes by email to ${client?.email}.`}</p>}
          <FormRow label={emailing ? "A line for the email" : "A line for the text"} hint="Optional. It goes after what was and was not charged.">
            <Input value={note} maxLength={NOTE_MAX} onChange={(e) => setNote(e.target.value)} placeholder="Rain on Tuesday" className="min-h-(--control-touch)" />
          </FormRow>
        </>
      )}
    </ConfirmDialog>
  )
}
