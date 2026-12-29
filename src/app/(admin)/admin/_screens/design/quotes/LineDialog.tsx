"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { TextLink } from "@/components/blocks/TextLink"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { QuoteLine } from "./quote-model"

type Outcome = { ok: true } | { ok: false; message: string }


export interface LineDialogProps {
  line?: QuoteLine
  onClose: () => void
  onSave: (line: { name: string; description: string; amount: number; quantity?: number }) => void | Outcome | Promise<void | Outcome>
  onRemove?: () => void
  /** a line of the job made from an approved quote: it can still change, a line is canceled rather than removed, and the total moves */
  approved?: boolean
}

/** Add or edit one line: a name, an optional description and a price in whole dollars. On a job made from an approved quote the same dialog changes the job's lines. */
export function LineDialog({ line, onClose, onSave, onRemove, approved }: LineDialogProps) {
  const [name, setName] = useState(line?.name ?? "")
  const [description, setDescription] = useState(line?.description ?? "")
  const [price, setPrice] = useState(line && line.amount ? String(line.amount) : "")
  const [quantity, setQuantity] = useState(line?.quantity && line.quantity > 1 ? String(line.quantity) : "1")
  const amount = price.trim() === "" ? 0 : Number(price)
  const bad = !Number.isInteger(amount) || amount < 0
  const count = Number(quantity)
  const badCount = !/^\d+$/.test(quantity.trim()) || count < 1
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={line ? "Edit line" : "Add a line"}
      message={approved ? "The customer approved this job. A change here changes its total, and Notes and history records it." : "A line is what the quote charges for. The customer reads its name, its description and its price."}
      confirmLabel={line ? "Save" : "Add a line"}
      confirmDisabled={!name.trim() || bad || badCount}
      slot="line-dialog"
      onConfirm={async () => (await onSave({ name: name.trim(), description: description.trim(), amount, ...(count > 1 ? { quantity: count } : {}) })) ?? { ok: true }}
    >
      <div className="flex flex-col gap-3 type-ui-small">
        <FormRow label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </FormRow>
        <FormRow label="Description" hint="Optional.">
          <Textarea value={description} rows={2} onChange={(e) => setDescription(e.target.value)} />
        </FormRow>
        <FormRow label={count > 1 ? "Price of one, in dollars" : "Price in dollars"} error={bad ? "Use whole dollars." : ""} hint="Leave it empty while the line has no price.">
          <Input inputMode="numeric" autoComplete="off" value={price} onChange={(e) => setPrice(e.target.value)} />
        </FormRow>
        <FormRow label="Quantity" error={badCount ? "Use a whole number, 1 or more." : ""}>
          <Input inputMode="numeric" autoComplete="off" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-24" />
        </FormRow>
        {onRemove && (
          <TextLink tone="destructive" onClick={onRemove} className="self-start">
            {approved ? "Cancel this line" : "Remove this line"}
          </TextLink>
        )}
      </div>
    </ConfirmDialog>
  )
}
