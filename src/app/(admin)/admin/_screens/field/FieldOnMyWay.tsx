"use client"

import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { SplitButton } from "@/components/blocks/SplitButton"
import { footerConfirms, type ConfirmFacts } from "../design/confirm-copy"
import { onMyWayText } from "./field-view"

// On my way, the office's confirmation (`footerConfirms["On my way"]`, one `ConfirmDialog`): it says who is coming (the signed-in person, never a typed name), shows the exact text before it goes, and offers
// "Start without notifying" under the caret for a customer who cannot be texted or when the text is not wanted. Once per visit per day; the API says why when it cannot go. The same dialog on My day and on the visit.

export interface FieldOnMyWayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** the customer, the street and the person who is coming */
  facts: ConfirmFacts
  /** `notify` false is the quiet start: nothing is texted */
  onConfirm: (notify: boolean) => Promise<{ ok: true } | { ok: false; message: string }>
}

export function FieldOnMyWay({ open, onOpenChange, facts, onConfirm }: FieldOnMyWayProps) {
  const copy = footerConfirms(facts)["On my way"]!
  return (
    <ConfirmDialog
      slot="field-on-my-way"
      open={open}
      onOpenChange={onOpenChange}
      title={copy.title}
      message={copy.message}
      confirmLabel={copy.confirmLabel}
      onConfirm={(variant) => onConfirm(variant !== "quiet")}
      renderConfirm={({ confirm, pending }) => <SplitButton label={copy.confirmLabel ?? "Confirm"} onClick={() => confirm("send")} disabled={pending} menuLabel="More ways" menu={[{ label: copy.quiet!, onSelect: () => confirm("quiet") }]} />}
    >
      <p data-slot="on-my-way-text" className="whitespace-pre-wrap rounded-lg bg-stone p-3 type-admin-body">
        {onMyWayText(facts.who ?? "Ryan", facts.address)}
      </p>
    </ConfirmDialog>
  )
}
