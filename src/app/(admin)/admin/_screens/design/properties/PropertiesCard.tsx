"use client"

import { useState } from "react"
import { EmptyState } from "@/components/blocks/EmptyState"
import { RecordFacts, RecordList } from "@/components/blocks/RecordPanel"
import { SectionCard } from "@/components/blocks/SectionCard"
import { TextLink } from "@/components/blocks/TextLink"
import { TripRow } from "@/components/blocks/TripRow"
import { needsAddress } from "@/lib/admin/address-needed"
import type { Property, Town } from "@/lib/admin/types"
import type { Outcome } from "../../action-types"
import { backToProperty, type AddressEdit } from "../../AddressFields"
import { propertyFacts, type PropertyAt } from "../../customer-properties"
import { PropertyFields } from "../../PropertyFields"
import type { VisitActions, YardChanges } from "../../visit-actions-types"
import { TECH_HIDDEN_FACTS } from "../record-page-model"

// The customer page's Property card (docs/plans/2026-12-30-second-property-plan.md; Hannah approved it Dec 30 2026), for a customer with one home, several, or who moved. One property is its facts, with
// Add property under it. Two or more is "Properties": a row each (street, then town and zones), one open at a time (`TripRow`, the row a job's visits use), each with its own Edit.
// The fields are the page's own `PropertyFields`, the address first.

export interface PropertiesCardProps {
  properties: readonly PropertyAt[]
  /** the address box of a property, or of a new one; left out, an address is only read and none is added */
  addressOf?: (property?: PropertyAt) => AddressEdit | undefined
  actions: VisitActions
  /** adds a property (`properties.create`); without it there is no Add property */
  onAdd?: (address: { address: string; town: Town }, yard: YardChanges) => Promise<Outcome>
  /** a technician reads: no Edit and no Add property (docs/ROLES.md) */
  tech?: boolean
}

const NEW_PROPERTY = "new"

// a caller who may not read the street has none here and reads the town; a property nobody has given an address for holds the words "Address needed"
const streetOf = (p: Property) => p.address || p.town
const whole = (p: Property) => (p.address && needsAddress(p.address) ? p.address : `${[p.address, p.town].filter(Boolean).join(", ")}, CO`)
const detailOf = (p: Property) => [needsAddress(p.address) ? "" : p.town, p.zones ? `${p.zones} zones` : ""].filter(Boolean).join(" · ")

export function PropertiesCard({ properties, addressOf, actions, onAdd, tech = false }: PropertiesCardProps) {
  const [editing, setEditing] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(properties[0]?.id ?? null)
  const several = properties.length > 1
  const only = several ? undefined : properties[0]
  const fresh = !tech && onAdd ? addressOf?.() : undefined
  const adding = Boolean(fresh) && editing === NEW_PROPERTY
  const close = () => setEditing(null)
  const saved = () => (close(), backToProperty())
  const add = () => (setEditing(NEW_PROPERTY), setOpen(null))
  const edit = (p: PropertyAt) => <TextLink className={several ? "justify-start type-admin-body" : undefined} onClick={() => setEditing(p.id)} aria-label={several ? `Edit ${streetOf(p)}` : undefined}>Edit</TextLink>
  const body = (p: PropertyAt) => {
    if (editing === p.id) return <PropertyFields propertyId={p.id} yard={p} address={addressOf?.(p)} actions={actions} moved={fresh && { complete: p.complete, onAdd: add }} onDone={saved} onCancel={close} />
    // a row already says the street, the town and the zones; an open one says the rest
    const facts = propertyFacts(p).filter(([k]) => (!tech || !TECH_HIDDEN_FACTS.includes(k)) && !(several && k === "Zones"))
    return <RecordFacts divided rows={[...(several ? [] : ([["Address", whole(p)]] as [string, string][])), ...facts]} />
  }
  return (
    <SectionCard title={several ? "Properties" : "Property"} id="property-h" action={only && !tech && editing === null ? edit(only) : undefined}>
      {only && body(only)}
      {!properties.length && !adding && <EmptyState title="No property yet" />}
      {several && (
        <RecordList className="-my-2 mt-0">
          {properties.map((p) => (
            <TripRow key={p.id} title={streetOf(p)} detail={detailOf(p)} open={open === p.id} onToggle={() => (setOpen(open === p.id ? null : p.id), close())}>
              <div>{body(p)}</div>
              {!tech && editing !== p.id && <div>{edit(p)}</div>}
            </TripRow>
          ))}
        </RecordList>
      )}
      {adding && (
        <div data-slot="new-property" className={properties.length ? "mt-4 border-t border-border pt-4" : undefined}>
          <p className="type-admin-label text-navy">Add property</p>
          <PropertyFields propertyId={NEW_PROPERTY} yard={{ mustBeHome: false }} address={fresh} add={onAdd} onDone={saved} onCancel={close} />
        </div>
      )}
      {fresh && editing === null && (
        <div className="mt-3 border-t border-border pt-2">
          <TextLink className="justify-start type-admin-body" onClick={add}>Add property</TextLink>
        </div>
      )}
    </SectionCard>
  )
}
