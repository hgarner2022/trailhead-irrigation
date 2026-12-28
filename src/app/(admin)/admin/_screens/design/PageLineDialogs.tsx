"use client"

import { Grid } from "@/components/ui/grid"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { SelectField } from "@/components/blocks/SelectField"
import { SERVICE_LIST } from "@/lib/services"
import type { LineChange, PageLine } from "./record-page-model"

// The two dialogs of the job page's "What's included" (`PageLines`), in the shipped job panel's words (`JobLinesSection`): Edit a line (quantity,
// price each, or Cancel line) and Add a line (from the active catalogue, or something else with its own name). Each answers one `LineChange`;
// the live page sends it to `lines.update`, `lines.cancel` or `lines.add`, which refuse what is wrong. Pure props, nothing fetched.

const FREE = "free"
const digits = (v: string) => v.replace(/\D/g, "")

export function EditLineDialog({ line, onClose, onChange }: { line: PageLine; onClose: () => void; onChange: (c: LineChange) => void }) {
  const [quantity, setQuantity] = useState(String(line.quantity))
  const [price, setPrice] = useState(line.unitPrice > 0 ? String(line.unitPrice) : "")
  return (
    <ConfirmDialog
      open
      slot="edit-line"
      title={`Edit ${line.name}`}
      confirmLabel="Save"
      onOpenChange={(o) => !o && onClose()}
      onConfirm={async () => (onChange({ type: "update", id: line.id, quantity: Number(quantity) || 1, unitPrice: Number(price) || 0 }), { ok: true })}
    >
      <Grid cols={{ base: 2 }} gap="snug" align="stretch">
        <FormRow label="Quantity">
          <Input inputMode="numeric" value={quantity} onChange={(e) => setQuantity(digits(e.target.value))} className="min-h-(--control-touch)" />
        </FormRow>
        <FormRow label="Price each">
          <Input inputMode="numeric" value={price} placeholder="$0" onChange={(e) => setPrice(digits(e.target.value))} className="min-h-(--control-touch)" />
        </FormRow>
      </Grid>
      <Button type="button" variant="ghost" className="self-start text-destructive hover:text-destructive" onClick={() => (onChange({ type: "cancel", id: line.id }), onClose())}>
        Cancel line
      </Button>
    </ConfirmDialog>
  )
}

export function AddLineDialog({ onClose, onChange }: { onClose: () => void; onChange: (c: LineChange) => void }) {
  const services = SERVICE_LIST.filter((s) => s.active !== false)
  const [what, setWhat] = useState(FREE)
  const [name, setName] = useState("")
  const [quantity, setQuantity] = useState("1")
  const [price, setPrice] = useState<string | null>(null)
  const service = services.find((s) => s.key === what)
  const shownPrice = price ?? (service?.price !== undefined ? String(service.price) : "")
  const ready = service ? true : name.trim().length > 0
  const add = async () => {
    onChange({ type: "add", line: { name: service?.name ?? name.trim(), description: service?.description, quantity: Number(quantity) || 1, unitPrice: Number(shownPrice) || 0 } })
    return { ok: true as const }
  }
  return (
    <ConfirmDialog open slot="add-line" title="Add a line" confirmLabel="Add a line" confirmDisabled={!ready} onOpenChange={(o) => !o && onClose()} onConfirm={add}>
      <FormRow label="What was added">
        <SelectField value={what} onChange={(e) => (setWhat(e.target.value), setPrice(null))}>
          <option value={FREE}>Something else, with its own name</option>
          {services.map((s) => (
            <option key={s.key} value={s.key}>
              {s.name}
            </option>
          ))}
        </SelectField>
      </FormRow>
      {!service && (
        <FormRow label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} className="min-h-(--control-touch)" />
        </FormRow>
      )}
      <Grid cols={{ base: 2 }} gap="snug" align="stretch">
        <FormRow label="Quantity">
          <Input inputMode="numeric" value={quantity} onChange={(e) => setQuantity(digits(e.target.value))} className="min-h-(--control-touch)" />
        </FormRow>
        <FormRow label="Price each">
          <Input inputMode="numeric" value={shownPrice} placeholder="$0" onChange={(e) => setPrice(digits(e.target.value))} className="min-h-(--control-touch)" />
        </FormRow>
      </Grid>
    </ConfirmDialog>
  )
}
