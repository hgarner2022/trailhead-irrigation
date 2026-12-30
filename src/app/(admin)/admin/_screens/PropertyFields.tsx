"use client"

import { Grid } from "@/components/ui/grid"
import { EmptyState } from "@/components/blocks/EmptyState"
import { useState } from "react"
import { FormRow } from "@/components/blocks/FormRow"
import { Notice } from "@/components/blocks/Notice"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { Town, Yard } from "@/lib/admin/types"
import type { VisitActions, YardChanges } from "./visit-actions-types"
import { propertyLines } from "./customers-model"
import { AddressFields, addressChange, addressValueOf, canSaveAddress, type AddressEdit } from "./AddressFields"
import type { Outcome } from "./action-types"
import { FORM_STATUS, useRunner } from "./use-runner"

// The customer panel's Property block: what is true about the yard, one line per fact that is set, and Edit, which opens the
// nine fields in place. Save sends only what changed through `properties.update`; a refusal shows in the API's words under
// the buttons. A tech (readOnly) sees no Edit, no gate code and no contact phone. Client component.

const FIELD = "min-h-(--control-touch)"

interface Draft {
  zones: string
  controller: string
  backflowLocation: string
  gateCode: string
  mustBeHome: boolean
  accessNote: string
  contactName: string
  contactPhone: string
  notes: string
}

const draftOf = (y: Yard): Draft => ({
  zones: y.zones ? String(y.zones) : "", controller: y.controller ?? "", backflowLocation: y.backflowLocation ?? "", gateCode: y.gateCode ?? "", mustBeHome: y.mustBeHome,
  accessNote: y.accessNote ?? "", contactName: y.contactName ?? "", contactPhone: y.contactPhone ?? "", notes: y.notes ?? "",
})

/** What the form changed, as `properties.update` takes it: the text fields trimmed, an emptied one null (it clears), zones a number or null. */
export function yardChanges(was: Yard, draft: Draft): YardChanges {
  const before = draftOf(was)
  const changes: YardChanges = {}
  if (draft.zones !== before.zones) changes.zones = draft.zones.trim() ? Number(draft.zones) : null
  if (draft.mustBeHome !== before.mustBeHome) changes.mustBeHome = draft.mustBeHome
  for (const key of ["controller", "backflowLocation", "gateCode", "accessNote", "contactName", "contactPhone", "notes"] as const) {
    if (draft[key] !== before[key]) changes[key] = draft[key].trim() || null
  }
  return changes
}

export interface PropertyFieldsProps {
  propertyId: string
  yard: Yard
  /** the property's address, first in the form; left out, the form is the yard alone */
  address?: AddressEdit
  actions?: VisitActions
  /** a property being added: an address is needed and `save` makes it. PROTOTYPE (docs/plans/2026-12-30-second-property-plan.md): no live screen passes it, nor `moved` */
  add?: (address: { address: string; town: Town }, yard: YardChanges) => Promise<Outcome>
  /** the visits already complete here, which a changed address would rewrite, and the way to add the new house instead */
  moved?: { complete: number; onAdd: () => void }
  onDone: () => void
  onCancel: () => void
}

export function PropertyFields({ propertyId, yard, address, actions, add, moved, onDone, onCancel }: PropertyFieldsProps) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(yard))
  const [place, setPlace] = useState(() => (address ? addressValueOf(address) : undefined))
  const { pending, error, run } = useRunner()
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const text = (key: Exclude<keyof Draft, "mustBeHome" | "zones" | "accessNote" | "notes">, label: string, placeholder?: string, type = "text") => (
    <FormRow label={label}>
      <Input type={type} value={draft[key]} placeholder={placeholder} onChange={(e) => set(key, e.target.value)} className={FIELD} />
    </FormRow>
  )
  const area = (key: "accessNote" | "notes", label: string, placeholder: string) => (
    <FormRow label={label}>
      <Textarea value={draft[key]} placeholder={placeholder} rows={3} onChange={(e) => set(key, e.target.value)} />
    </FormRow>
  )
  const at = address && place ? addressChange(address, place) : undefined
  const save = () => {
    if (add) return at && run(() => add(at, yardChanges(yard, draft)), onDone)
    const changes = { ...yardChanges(yard, draft), ...at }
    if (!Object.keys(changes).length) return onDone()
    if (!actions) {
      console.info("update property", propertyId, changes)
      return onDone()
    }
    run(() => actions.updateProperty(propertyId, changes), onDone)
  }
  return (
    <form
      data-slot="property-fields"
      className="mt-2 flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      {address && place && <AddressFields edit={address} value={place} onChange={setPlace} />}
      {moved && moved.complete > 0 && at && (
        <Notice tone="page" role="status" action={<Button type="button" variant="outline" onClick={moved.onAdd}>Add property</Button>}>
          {moved.complete === 1 ? "The visit" : `The ${moved.complete} visits`} already complete here will show the new address. If they moved, add a property instead.
        </Notice>
      )}
      <Grid cols={{ base: 2 }} gap="snug" align="stretch">
        <FormRow label="Zones">
          <Input type="number" inputMode="numeric" min={1} max={16} value={draft.zones} onChange={(e) => set("zones", e.target.value)} className={FIELD} />
        </FormRow>
        {text("controller", "Controller", "Rachio 3 in the garage")}
      </Grid>
      {text("backflowLocation", "Backflow", "North side of the house")}
      {text("gateCode", "Gate code")}
      <FormRow label="Must be home" htmlFor="property-must-be-home">
        <input id="property-must-be-home" type="checkbox" checked={draft.mustBeHome} onChange={(e) => set("mustBeHome", e.target.checked)} className="size-11 accent-primary md:size-5" />
      </FormRow>
      {area("accessNote", "Access note", "Gate code, dog, where the controller is")}
      <Grid cols={{ base: 2 }} gap="snug" align="stretch">
        {text("contactName", "Contact name")}
        {text("contactPhone", "Contact phone", undefined, "tel")}
      </Grid>
      {area("notes", "Property notes", "Anything about the yard that is always true")}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="outline" disabled={pending || (at ? !canSaveAddress(place!) : Boolean(add))}>
          {add ? "Add property" : "Save"}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <p role="alert" className={`${FORM_STATUS} text-destructive`}>
        {error}
      </p>
    </form>
  )
}
