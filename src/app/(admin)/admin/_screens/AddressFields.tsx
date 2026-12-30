"use client"

import { useState, type FocusEvent } from "react"
import { AddressSearch } from "@/components/blocks/AddressSearch"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { Notice } from "@/components/blocks/Notice"
import { SelectField } from "@/components/blocks/SelectField"
import { Button } from "@/components/ui/button"
import { needsAddress } from "@/lib/admin/address-needed"
import { TOWN_NAMES, type Town } from "@/lib/admin/types"
import { outOfAreaMessage, serviceability, typedPlace, type PlaceProvider, type PlaceSuggestion } from "@/lib/places"
import { splitTypedAddress } from "@/lib/places/typed-address"
import { useServiceArea } from "@/components/blocks/service-area-context"
import type { Outcome } from "./action-types"

// Where a property is, as the office corrects it (docs/plans/2026-12-30-correct-an-address-research.md): the address box every form uses, then the town. A picked address fills both; one that
// is not found is kept as typed. The first fields of the Property card's Edit, and the whole of the Add address dialog a record with no address opens. PROTOTYPE: the live pages hand none of
// this in yet (`properties.update` takes no address).

export interface AddressValue {
  street: string
  town: Town
  /** why this address cannot be saved: it is outside the towns we serve */
  problem?: string
}

/** What a page hands in so its property's address can be corrected; without it the address is only read. */
export interface AddressEdit {
  street: string
  town: Town
  provider: PlaceProvider
  /** the other customer already at this address, by name */
  onFile?: (street: string, town: Town) => string | undefined
  save: (change: { address: string; town: Town }) => Promise<Outcome>
}

export const addressValueOf = (a: Pick<AddressEdit, "street" | "town">): AddressValue => ({ street: needsAddress(a.street) ? "" : a.street, town: a.town })
export const canSaveAddress = (v: AddressValue) => v.street.trim().length >= 3 && !v.problem

/** What changed, as it is saved; undefined when nothing did. */
export function addressChange(was: Pick<AddressEdit, "street" | "town">, now: AddressValue): { address: string; town: Town } | undefined {
  const street = now.street.trim()
  return street === was.street && now.town === was.town ? undefined : { address: street, town: now.town }
}

/** After Save the form folds back into a few lines, which would leave the reader further down the page: back to the card. */
export const backToProperty = () => requestAnimationFrame(() => document.getElementById("property-h")?.scrollIntoView({ block: "center" }))

export function AddressFields({ edit, value, onChange }: { edit: AddressEdit; value: AddressValue; onChange: (value: AddressValue) => void }) {
  const area = useServiceArea()
  // the address on file counts as picked, so the list does not open over it until it is edited
  const [picked, setPicked] = useState<PlaceSuggestion | null>(() => (value.street ? typedPlace(value.street, value.town) : null))
  const pick = (place: PlaceSuggestion) => {
    const served = serviceability(place, area)
    setPicked(place)
    onChange(served.ok ? { street: place.line1, town: served.town } : { street: place.line1, town: value.town, problem: outOfAreaMessage(served, area) })
  }
  // a whole address typed in the box ("200 Spruce Ct, Lafayette, CO 80026") is taken apart when the box is left
  const leave = (event: FocusEvent<HTMLDivElement>) => {
    if (picked || event.currentTarget.contains(event.relatedTarget as Node | null)) return
    const read = splitTypedAddress(value.street, area)
    if (read.town) onChange({ street: read.street, town: read.town })
  }
  const other = value.problem || !value.street.trim() ? undefined : edit.onFile?.(value.street.trim(), value.town)
  return (
    <div data-slot="address-fields" className="flex flex-col gap-3">
      <div onBlur={leave}>
        <FormRow label="Address">
          <AddressSearch
            label="Address"
            placeholder="Start typing an address"
            value={value.street}
            picked={picked}
            provider={edit.provider}
            problem={value.problem}
            onChange={(street) => (setPicked(null), onChange({ street, town: value.town }))}
            onPick={pick}
            className="[&_input]:h-(--control-touch) [&_input]:px-3 [&_input]:shadow-none"
          />
        </FormRow>
      </div>
      <FormRow label="Town">
        <SelectField value={value.town} onChange={(e) => onChange({ street: value.street, town: e.target.value as Town })} className="min-h-(--control-touch)">
          {TOWN_NAMES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </SelectField>
      </FormRow>
      {other && (
        <Notice tone="warning" role="status">
          {other} is already at this address.
        </Notice>
      )}
    </div>
  )
}

/** The line a record carries while its property has no address, with the way to add it. */
export function AddressNeeded({ edit, initialOpen = false }: { edit: AddressEdit; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen)
  const [value, setValue] = useState(() => addressValueOf(edit))
  if (!needsAddress(edit.street)) return null
  return (
    <>
      <Notice tone="page" action={<Button type="button" variant="outline" onClick={() => setOpen(true)}>Add address</Button>}>
        Address needed
      </Notice>
      <ConfirmDialog slot="add-address" title="Add address" size="md" confirmLabel="Save" confirmDisabled={!canSaveAddress(value)} open={open} onOpenChange={setOpen} onConfirm={() => edit.save({ address: value.street.trim(), town: value.town })}>
        {/* the matches push the town down here: a dialog scrolls inside itself and would cut a list that floats over it */}
        <div className="[&_ul]:static">
          <AddressFields edit={edit} value={value} onChange={setValue} />
        </div>
      </ConfirmDialog>
    </>
  )
}
