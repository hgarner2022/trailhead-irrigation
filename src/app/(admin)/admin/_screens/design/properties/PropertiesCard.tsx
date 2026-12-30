"use client"

import { useState } from "react"
import { Notice } from "@/components/blocks/Notice"
import { RecordFacts, RecordList } from "@/components/blocks/RecordPanel"
import { SectionCard } from "@/components/blocks/SectionCard"
import { TextLink } from "@/components/blocks/TextLink"
import { TripRow } from "@/components/blocks/TripRow"
import { Button } from "@/components/ui/button"
import type { PlaceProvider } from "@/lib/places"
import { ADDRESS_NEEDED, NO_ADDRESS, hasStreet, streetLine, townLine, zonesWords, type PropertyAddress } from "../../address-fields-model"
import { propertyFacts } from "../../customer-page-model"
import { PropertyFields } from "../../PropertyFields"
import type { YardChanges } from "../../visit-actions-types"
import { TECH_HIDDEN_FACTS } from "../record-page-model"
import type { PropertyRecord } from "./properties-fixtures"

// PROTOTYPE, nothing wired (docs/plans/2026-12-30-property-addresses-plan.md). The customer page's Property card with the address in its Edit and every property the customer has.
// One property reads as it does today: its facts, Edit in the bar. Two or more is "Properties": a row each (street, then town and zones), one open at a time (`TripRow`, the row a job's
// visits use), each with its own Edit. Add property is the last line either way and opens the same fields, empty. A property with no address says so and its one button adds it.

export interface PropertiesCardProps {
  properties: readonly PropertyRecord[]
  provider: PlaceProvider
  onSave: (id: string, address: PropertyAddress, changes: YardChanges) => void
  onAdd: (address: PropertyAddress, changes: YardChanges) => void
  /** the missing address's own button */
  onAddAddress: () => void
  /** a technician reads: no Edit and no Add property (docs/ROLES.md) */
  tech?: boolean
  /** what a story opens on: a property's id for its Edit, or the new one */
  initialEditing?: string
}

export const NEW_PROPERTY = "new"

export function PropertiesCard({ properties, provider, onSave, onAdd, onAddAddress, tech = false, initialEditing }: PropertiesCardProps) {
  const [editing, setEditing] = useState<string | null>(initialEditing ?? null)
  const [open, setOpen] = useState<string | null>(initialEditing && initialEditing !== NEW_PROPERTY ? initialEditing : (properties[0]?.id ?? null))
  const several = properties.length > 1
  const close = () => setEditing(null)
  const edit = (p: PropertyRecord) => <TextLink className={several ? "justify-start type-admin-body" : undefined} onClick={() => setEditing(p.id)} aria-label={several ? `Edit ${streetLine(p.address)}` : undefined}>Edit</TextLink>
  const body = (p: PropertyRecord) => {
    if (editing === p.id)
      return (
        <PropertyFields
          propertyId={p.id}
          yard={p.yard}
          address={{ value: p.address, provider, others: properties.filter((o) => o.id !== p.id).map((o) => o.address), visits: p.visits, canWait: true, onAddInstead: () => setEditing(NEW_PROPERTY), onSave: (address, changes) => onSave(p.id, address, changes) }}
          onDone={close}
          onCancel={close}
        />
      )
    const facts = propertyFacts(p.yard).filter(([k]) => (!tech || !TECH_HIDDEN_FACTS.includes(k)) && !(several && k === "Zones"))
    const known = hasStreet(p.address)
    return (
      <>
        {!known && !tech && (
          <Notice tone="warning" className="mb-3" action={<Button type="button" variant="outline" onClick={onAddAddress}>Add address</Button>}>
            {ADDRESS_NEEDED}
          </Notice>
        )}
        <RecordFacts divided rows={[...(several || (!known && !tech) ? [] : ([["Address", known ? `${p.address.street}, ${townLine(p.address)}` : ADDRESS_NEEDED]] as [string, string][])), ...facts]} />
      </>
    )
  }
  const only = several ? undefined : properties[0]
  return (
    <SectionCard title={several ? "Properties" : "Property"} id="property-h" action={only && !tech && editing === null ? edit(only) : undefined}>
      {only && editing !== NEW_PROPERTY && body(only)}
      {only && editing === NEW_PROPERTY && <RecordFacts divided rows={[["Address", `${streetLine(only.address)}, ${townLine(only.address)}`]]} />}
      {several && (
        <RecordList className="-my-2 mt-0">
          {properties.map((p) => (
            <TripRow key={p.id} title={streetLine(p.address)} detail={[townLine(p.address), zonesWords(p.yard)].filter(Boolean).join(" · ")} open={open === p.id} onToggle={() => (setOpen(open === p.id ? null : p.id), close())}>
              <div>{body(p)}</div>
              {!tech && editing !== p.id && <div>{edit(p)}</div>}
            </TripRow>
          ))}
        </RecordList>
      )}
      {!tech && editing === NEW_PROPERTY && (
        <div data-slot="new-property" className="mt-4 border-t border-border pt-4">
          <p className="type-admin-label text-navy">Add property</p>
          <PropertyFields propertyId={NEW_PROPERTY} yard={{ mustBeHome: false }} saveLabel="Add property" address={{ value: NO_ADDRESS, provider, others: properties.map((o) => o.address), onSave: onAdd }} onDone={close} onCancel={close} />
        </div>
      )}
      {!tech && editing === null && properties.every((p) => hasStreet(p.address)) && (
        <div className="mt-3 border-t border-border pt-2">
          <TextLink className="justify-start type-admin-body" onClick={() => (setEditing(NEW_PROPERTY), several && setOpen(null))}>Add property</TextLink>
        </div>
      )}
    </SectionCard>
  )
}
