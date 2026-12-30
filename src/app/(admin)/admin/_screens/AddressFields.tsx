"use client"

import { useState } from "react"
import { AddressSearch } from "@/components/blocks/AddressSearch"
import { FormRow } from "@/components/blocks/FormRow"
import { SelectField } from "@/components/blocks/SelectField"
import { useServiceArea } from "@/components/blocks/service-area-context"
import { Grid } from "@/components/ui/grid"
import { Input } from "@/components/ui/input"
import type { Town } from "@/lib/admin/types"
import { typedPlace, type PlaceProvider, type PlaceSuggestion } from "@/lib/places"
import { addressOfPlace, hasStreet, withZip, type AddressProblems, type PropertyAddress } from "./address-fields-model"

// The office's one address editor: Street (the `AddressSearch` type-ahead every address box uses), Town and Zip code, all three always drawn, as Jobber draws them. Picking a suggestion fills the
// three; an address the search does not know is simply typed. The ZIP names the town. Used by the Property card's Edit, Add property and Add address. Controlled: the caller holds the address,
// decides when the problems show (`addressProblems`, after Save is pressed) and saves. A pick outside the service area says so at once.

export interface AddressFieldsProps {
  value: PropertyAddress
  onChange: (next: PropertyAddress) => void
  provider: PlaceProvider
  /** what stopped Save; nothing until it is pressed */
  problems?: AddressProblems
  /** the street box takes the cursor when the fields open */
  autoFocus?: boolean
}

const pickOf = (a: PropertyAddress): PlaceSuggestion | null => (hasStreet(a) ? typedPlace(a.street, a.town, a.zip) : null)

export function AddressFields({ value, onChange, provider, problems = {}, autoFocus }: AddressFieldsProps) {
  const area = useServiceArea()
  // a saved address counts as picked, so the list does not open over it until the street is edited
  const [picked, setPicked] = useState<PlaceSuggestion | null>(() => pickOf(value))
  const [outside, setOutside] = useState<string | null>(null)
  return (
    <div data-slot="address-fields" className="flex flex-col gap-3">
      <FormRow label="Street">
        <AddressSearch
          label="Street"
          name="street"
          placeholder="Start typing an address"
          autoFocus={autoFocus}
          value={value.street}
          picked={picked}
          provider={provider}
          problem={outside ?? problems.street}
          onChange={(street) => {
            setPicked(null)
            setOutside(null)
            onChange({ ...value, street })
          }}
          onPick={(place) => {
            const got = addressOfPlace(place, area)
            setPicked(place)
            setOutside(got.outside)
            onChange(got.address)
          }}
          className="[&_input]:h-(--control-touch) [&_input]:px-3 [&_input]:shadow-none"
        />
      </FormRow>
      <Grid cols={{ base: 2 }} gap="snug" align="start">
        <FormRow label="Town" error={outside ? undefined : problems.town}>
          <SelectField value={value.town} onChange={(e) => onChange({ ...value, town: e.target.value as Town })}>
            <option value="" disabled>
              Choose one
            </option>
            {area.towns.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectField>
        </FormRow>
        <FormRow label="Zip code" error={outside ? undefined : problems.zip}>
          <Input
            inputMode="numeric"
            maxLength={5}
            autoComplete="off"
            value={value.zip}
            onChange={(e) => {
              setOutside(null)
              onChange(withZip(value, e.target.value.replace(/\D/g, ""), area))
            }}
            className="min-h-(--control-touch) tabular-nums"
          />
        </FormRow>
      </Grid>
    </div>
  )
}
