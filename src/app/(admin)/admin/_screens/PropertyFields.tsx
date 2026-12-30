"use client"

import { Grid } from "@/components/ui/grid"
import { EmptyState } from "@/components/blocks/EmptyState"
import { useState } from "react"
import { FormRow } from "@/components/blocks/FormRow"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { Yard } from "@/lib/admin/types"
import type { VisitActions, YardChanges } from "./visit-actions-types"
import { propertyLines } from "./customers-model"
import { FORM_STATUS, useRunner } from "./use-runner"
import { AddressFields } from "./AddressFields"
import { addressProblems, changeLines, hasStreet, noProblems, sameAddress, type PropertyAddress } from "./address-fields-model"
import { Notice } from "@/components/blocks/Notice"
import { TextLink } from "@/components/blocks/TextLink"
import { useServiceArea } from "@/components/blocks/service-area-context"
import type { PlaceProvider } from "@/lib/places"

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

/** The street, town and ZIP above the yard's fields. PROTOTYPE (docs/plans/2026-12-30-property-addresses-plan.md): no live screen passes it, because `properties.update` takes no address yet. */
export interface PropertyAddressEdit {
  value: PropertyAddress
  provider: PlaceProvider
  /** the customer's other properties: the same street twice is refused */
  others?: readonly PropertyAddress[]
  /** the visits at this property, for what a changed address does to them */
  visits?: { ahead: number; past: number }
  /** they moved: a new property, so the work already done stays where it happened */
  onAddInstead?: () => void
  /** the property already exists with no address: Save goes through while the three boxes stay empty */
  canWait?: boolean
  onSave: (address: PropertyAddress, changes: YardChanges) => void
}

export interface PropertyFieldsProps {
  address?: PropertyAddressEdit
  /** the save button's words: "Add property" for a new one */
  saveLabel?: string
  propertyId: string
  yard: Yard
  actions?: VisitActions
  onDone: () => void
  onCancel: () => void
}

export function PropertyFields({ address, saveLabel = "Save", propertyId, yard, actions, onDone, onCancel }: PropertyFieldsProps) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(yard))
  const [at, setAt] = useState<PropertyAddress | undefined>(address?.value)
  const [tried, setTried] = useState(false)
  const serviceArea = useServiceArea()
  // a property still waiting for its address can have its gate code or zones saved without one
  const stillMissing = Boolean(address && at && !hasStreet(address.value) && address.canWait && sameAddress(address.value, at))
  const problems = address && at && !stillMissing ? addressProblems(at, serviceArea, address.others) : {}
  // only a saved address that now differs has visits to move: a new property and a missing address have none to warn about
  const moved = Boolean(address && at && hasStreet(address.value) && !sameAddress(address.value, at))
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
  const save = () => {
    const changes = yardChanges(yard, draft)
    if (address && at) {
      setTried(true)
      if (!noProblems(problems)) return
      address.onSave(at, changes)
      return onDone()
    }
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
      {address && at && (
        <>
          <AddressFields value={at} onChange={setAt} provider={address.provider} problems={tried ? problems : undefined} />
          {moved && address.visits && (
            <Notice role="status" as="div">
              {changeLines(address.visits)}
              {address.visits.past > 0 && address.onAddInstead && (
                <>
                  {" "}If they moved,{" "}
                  <TextLink touch="inline" onClick={address.onAddInstead}>
                    add a property
                  </TextLink>{" "}
                  instead.
                </>
              )}
            </Notice>
          )}
        </>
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
        <Button type="submit" variant="outline" disabled={pending}>
          {saveLabel}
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
