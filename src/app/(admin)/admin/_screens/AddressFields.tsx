"use client"

import { useEffect, useRef, useState, type FocusEvent } from "react"
import { AddressSearch } from "@/components/blocks/AddressSearch"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { Notice } from "@/components/blocks/Notice"
import { SelectField } from "@/components/blocks/SelectField"
import { Button } from "@/components/ui/button"
import { needsAddress } from "@/lib/admin/address-needed"
import { TOWN_NAMES, type Town } from "@/lib/admin/types"
import { needsDetails, outOfAreaMessage, serviceability, typedPlace, type PlaceProvider, type PlaceSuggestion } from "@/lib/places"
import { splitTypedAddress } from "@/lib/places/typed-address"
import { useServiceArea } from "@/components/blocks/service-area-context"
import type { Outcome } from "./action-types"

// Where a property is, as the office corrects it (docs/plans/2026-12-30-correct-an-address-research.md): the address box every form uses, then the town. A picked address fills both; one that
// is not found is kept as typed. The first fields of the Property card's Edit, and the whole of the Add address dialog a record with no address opens. A live page builds what it
// hands in with `addressEditOf` (`address-edit.ts`), saved through `properties.update`; a technician's page hands none in.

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
  /** the whole address behind a suggestion that came without its ZIP (Google's), so the ZIP decides whether it is served; null when it cannot be read */
  details?: (id: string) => Promise<PlaceSuggestion | null>
  /** the other customer already at this address, by name; asked a moment after the address changes */
  onFile?: (street: string, town: Town) => Promise<string | undefined>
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

const ASK_AFTER_MS = 400

/** Who else is at the address as it stands, asked a moment after it was changed. Nobody is asked about the address already on file, one outside our towns, or a few letters. */
function useOtherCustomer(edit: AddressEdit, value: AddressValue): string | undefined {
  const street = value.street.trim()
  const asked = Boolean(edit.onFile) && canSaveAddress(value) && Boolean(addressChange(edit, value))
  const key = `${street}|${value.town}`
  const [found, setFound] = useState<{ key: string; name?: string }>({ key: "" })
  useEffect(() => {
    if (!asked) return
    let current = true
    const timer = setTimeout(() => void edit.onFile!(street, value.town).then((name) => current && setFound({ key, name })).catch(() => undefined), ASK_AFTER_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked again only when the address changes, not when the page hands in a new object
  }, [key, asked])
  return asked && found.key === key ? found.name : undefined
}

export function AddressFields({ edit, value, onChange }: { edit: AddressEdit; value: AddressValue; onChange: (value: AddressValue) => void }) {
  const area = useServiceArea()
  // the address on file counts as picked, so the list does not open over it until it is edited
  const [picked, setPicked] = useState<PlaceSuggestion | null>(() => (value.street ? typedPlace(value.street, value.town) : null))
  const latest = useRef<string | null>(null)
  const land = (place: PlaceSuggestion) => {
    const served = serviceability(place, area)
    setPicked(place)
    onChange(served.ok ? { street: place.line1, town: served.town } : { street: place.line1, town: value.town, problem: outOfAreaMessage(served, area) })
  }
  // the pick lands at once; one without a ZIP is completed in the background, unless the address has been changed since
  const pick = (place: PlaceSuggestion) => {
    latest.current = place.id
    land(place)
    if (needsDetails(place)) void edit.details?.(place.id).then((full) => full && latest.current === place.id && land(full))
  }
  const change = (next: AddressValue) => {
    latest.current = null
    onChange(next)
  }
  // a whole address typed in the box ("200 Spruce Ct, Lafayette, CO 80026") is taken apart when the box is left
  const leave = (event: FocusEvent<HTMLDivElement>) => {
    if (picked || event.currentTarget.contains(event.relatedTarget as Node | null)) return
    const read = splitTypedAddress(value.street, area)
    if (read.town) change({ street: read.street, town: read.town })
  }
  const other = useOtherCustomer(edit, value)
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
            onChange={(street) => (setPicked(null), change({ street, town: value.town }))}
            onPick={pick}
            className="[&_input]:h-(--control-touch) [&_input]:px-3 [&_input]:shadow-none"
          />
        </FormRow>
      </div>
      <FormRow label="City">
        <SelectField value={value.town} onChange={(e) => change({ street: value.street, town: e.target.value as Town })} className="min-h-(--control-touch)">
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
