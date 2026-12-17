"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { choiceOf, pickMissing, pickOf, pickedService, type ServicePick } from "./request-catalogue"
import { ServicePicker } from "./ServicePicker"
import { ARCHIVE_REASONS, fullName, matchWords, type ArchiveReason, type Match, type RequestData } from "./request-model"
import { SelectField } from "@/components/blocks/SelectField"

// The two questions a request asks (docs/plans/2026-11-20-requests-and-quotes-research.md, 4.4). Both are staff decisions and neither sends the person
// anything, so neither has a "without notifying" caret. The dialog states the exact effect before the button does it.


/** The two ways out of a request: a job at once (Create job, for a priced service) or a quote in Draft to price and send (the job is made only when the quote is approved). */
export type CreateMode = "job" | "quote"

/** How Create job and Send a quote are worded: a new customer, or a job under the customer the request matches, and the service Ryan chose once he has. Both state the exact effect and say nothing is sent. */
export function createWords(r: Pick<RequestData, "first" | "last">, match: Match | null, asNew: boolean, mode: CreateMode, service?: string): string {
  const name = fullName(r)
  const known = match && !asNew ? match.customer.name : null
  if (mode === "quote") {
    const quote = service ? `a ${service} quote` : "a quote"
    return known ? `Make ${quote} to price and send for ${known}, who is already a customer. No job is made until it is approved. Nothing is sent to ${r.first} yet.` : `Add ${name} as a customer and make ${quote} to price and send. No job is made until it is approved. Nothing is sent to ${r.first} yet.`
  }
  const job = service ? `a ${service} job` : "a job"
  return known ? `Create ${job} for ${known}, who is already a customer. Nothing is sent to ${r.first}.` : `Add ${name} as a customer and create ${job}. Nothing is sent to ${r.first}.`
}

/** The service Ryan chose in the sheet: a catalogue service with its price, or "Something else" with the name he typed and no price. */
export interface ChosenService {
  name: string
  price?: number
}

type Outcome = { ok: true } | { ok: false; message: string }

export interface CreateJobDialogProps {
  request: RequestData
  match: Match | null
  mode: CreateMode
  onClose: () => void
  /** `asNew`: Ryan chose to add a new customer although one matches; `service`: what the job is for */
  onCreate: (o: { asNew: boolean; mode: CreateMode; service: ChosenService }) => void | Outcome | Promise<void | Outcome>
  /** the live page: the API finds the customer by email or phone and quotes the service the request asked for, so there is no customer to choose and no service to pick */
  live?: boolean
  /** where the picker starts: the request's own service when the catalogue has it, empty when it did not (a story shows a changed one) */
  initialPick?: ServicePick
}

/** The convert sheet (docs/plans/2026-11-21-request-conversion-research.md): the customer, the required "What is this for?" and the exact effect. The button stays off until a service is chosen, and one quiet line says what is missing. */
export function CreateJobDialog({ request, match, mode, onClose, onCreate, initialPick, live = false }: CreateJobDialogProps) {
  const [asNew, setAsNew] = useState(false)
  const [pick, setPick] = useState<ServicePick>(initialPick ?? pickOf(request.service))
  const label = mode === "quote" ? "Send a quote" : "Create job"
  const chosen = pickedService(pick)
  // a job is made at once only for a service with a price; one without is quoted first
  const missing = live ? "" : pickMissing(pick) || (mode === "job" && chosen && chosen.price === undefined ? "Needs a price. Use Send a quote." : "")
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={label}
      message={createWords(request, match, asNew, mode, live ? (mode === "job" && request.service ? (choiceOf(request.service)?.name ?? request.service) : undefined) : chosen?.name)}
      confirmLabel={label}
      confirmDisabled={Boolean(missing)}
      slot="create-job-dialog"
      onConfirm={async () => (live ? await onCreate({ asNew: false, mode, service: { name: request.service || "Quote" } }) : chosen ? await onCreate({ asNew, mode, service: { name: chosen.name, ...(chosen.price !== undefined ? { price: chosen.price } : {}) } }) : undefined) ?? { ok: true }}
    >
      <div className="flex flex-col gap-3">
        {match && live ? (
          <div className="text-sm">
            <p className="font-medium">Customer</p>
            <p>{`${match.customer.name} (${matchWords(match).toLowerCase()})`}</p>
          </div>
        ) : match ? (
          <FormRow label="Customer">
            <SelectField value={asNew ? "new" : "match"} onChange={(e) => setAsNew(e.target.value === "new")}>
              <option value="match">{`Add to ${match.customer.name} (${matchWords(match).toLowerCase()})`}</option>
              <option value="new">Add as a new customer instead</option>
            </SelectField>
          </FormRow>
        ) : (
          <div className="text-sm">
            <p className="font-medium">Customer</p>
            <p>New customer</p>
          </div>
        )}
        {!live && <ServicePicker value={pick} onChange={setPick} />}
        {missing && <p className="text-sm text-muted-foreground">{missing}</p>}
      </div>
    </ConfirmDialog>
  )
}

export interface ArchiveDialogProps {
  request: RequestData
  onClose: () => void
  onArchive: (reason: ArchiveReason) => void | Outcome | Promise<void | Outcome>
}

export function ArchiveDialog({ request, onClose, onArchive }: ArchiveDialogProps) {
  const [reason, setReason] = useState<ArchiveReason>("Spam")
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Archive this request?"
      message={`Archive ${fullName(request)}'s request as ${reason}. No customer is added and nothing is sent.`}
      confirmLabel="Archive request"
      slot="archive-request-dialog"
      onConfirm={async () => (await onArchive(reason)) ?? { ok: true }}
    >
      <FormRow label="Reason">
        <SelectField value={reason} onChange={(e) => setReason(e.target.value as ArchiveReason)}>
          {ARCHIVE_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </SelectField>
      </FormRow>
    </ConfirmDialog>
  )
}
