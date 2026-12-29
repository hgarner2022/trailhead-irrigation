"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { pickMissing, pickOf, pickedService, serviceKeyOf, type ServicePick } from "../requests/request-catalogue"
import { ServicePicker } from "../requests/ServicePicker"
import type { QuoteRecord } from "./quote-model"

// Change service (Hannah, Nov 21 2026, docs/plans/2026-11-21-request-conversion-research.md; on the Draft quote since Nov 22 2026): while the quote is a Draft its service can be swapped, with
// the same "What is this for?" picker the convert sheet has. The service line takes the new service's name and its catalogue price (none for "Something else"); the notes, the photos and
// every other line stay, and Notes and history says "Service changed from X to Y". Once the quote is sent the control is gone: Ryan revises the quote instead. Nothing is sent to the
// customer. Pure props.

export interface ChangeServiceDialogProps {
  quote: QuoteRecord
  onClose: () => void
  /** `serviceKey` is the backend service the pick names (none for "Something else"); the live page prices the line from it */
  onChange: (service: { name: string; price?: number; serviceKey?: string }) => void | { ok: true } | { ok: false; message: string } | Promise<void | { ok: true } | { ok: false; message: string }>
  /** where the picker starts: the quote's own service when the catalogue has it (a story shows a changed one) */
  initialPick?: ServicePick
}

export function ChangeServiceDialog({ quote, onClose, onChange, initialPick }: ChangeServiceDialogProps) {
  const [pick, setPick] = useState<ServicePick>(initialPick ?? pickOf(quote.service))
  const chosen = pickedService(pick)
  const same = chosen?.name === quote.service
  const serviceKey = serviceKeyOf(pick)
  const missing = pickMissing(pick) || (same ? "This is the current service." : "")
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Change service"
      message={`Change the service from ${quote.service}${chosen && !same ? ` to ${chosen.name}` : ""}. The service line becomes the new service, and the notes, photos and other lines stay. Nothing is sent to ${quote.first}.`}
      confirmLabel="Change service"
      confirmDisabled={Boolean(missing)}
      slot="change-service-dialog"
      onConfirm={async () => (chosen ? await onChange({ name: chosen.name, ...(chosen.price !== undefined ? { price: chosen.price } : {}), ...(serviceKey ? { serviceKey } : {}) }) : undefined) ?? { ok: true }}
    >
      <div className="flex flex-col gap-3">
        <ServicePicker value={pick} onChange={setPick} />
        {missing && <p className="type-ui-small text-muted-foreground">{missing}</p>}
      </div>
    </ConfirmDialog>
  )
}
