"use client"

import { useState } from "react"
import { useToast } from "@/components/blocks/Toast"
import type { Yard } from "@/lib/admin/types"
import { fixturePlaces } from "@/lib/places/fixture"
import type { PropertyAddress } from "../../address-fields-model"
import { NewJob } from "../../NewJob"
import type { YardChanges } from "../../visit-actions-types"
import { CustomerPage } from "../CustomerPage"
import { AddAddressDialog } from "./AddAddressDialog"
import { PropertiesCard } from "./PropertiesCard"
import { adminDataWith, customerWith, propertiesOfStart, type PropertiesStart } from "./properties-fixtures"

// PROTOTYPE, nothing wired. The customer page with its properties held in state, so the stories are clickable: Edit changes a street, Add property adds a row, and New job lists what is there.

/** The yard with what the form changed; a cleared field is gone. */
const withChanges = (yard: Yard, changes: YardChanges): Yard => Object.fromEntries(Object.entries({ ...yard, ...changes }).filter(([, v]) => v !== null)) as unknown as Yard

export interface CustomerPropertiesProps {
  start: PropertiesStart
  /** a property's id for its Edit, or "new" for Add property */
  editing?: string
  newJob?: boolean
  addAddress?: boolean
  tech?: boolean
}

export function CustomerProperties({ start, editing, newJob = false, addAddress = false, tech = false }: CustomerPropertiesProps) {
  const toast = useToast()
  const [properties, setProperties] = useState(() => propertiesOfStart(start))
  const [selling, setSelling] = useState(newJob)
  const [asking, setAsking] = useState(addAddress)
  const page = customerWith(start, properties)
  const save = (id: string, address: PropertyAddress, changes: YardChanges) => {
    setProperties((all) => all.map((p) => (p.id === id ? { ...p, address, yard: withChanges(p.yard, changes) } : p)))
    toast("Property saved")
  }
  const add = (address: PropertyAddress, changes: YardChanges) => {
    setProperties((all) => [...all, { id: `pr-${all.length + 1}`, address, yard: withChanges({ mustBeHome: false }, changes), visits: { ahead: 0, past: 0 } }])
    toast("Property added")
  }
  return (
    <>
      <CustomerPage customer={page} unbuilt tech={tech} onNewJob={() => setSelling(true)} propertyCard={<PropertiesCard properties={properties} provider={fixturePlaces} onSave={save} onAdd={add} onAddAddress={() => setAsking(true)} tech={tech} initialEditing={editing} />} />
      {selling && <NewJob data={adminDataWith(page, properties)} today="2026-11-12T18:00:00Z" open onOpenChange={setSelling} customerId={page.id} chooseProperty />}
      {asking && <AddAddressDialog message={`Where is ${page.firstName}'s yard?`} provider={fixturePlaces} onClose={() => setAsking(false)} onSave={(address) => save(properties[0]!.id, address, {})} />}
    </>
  )
}
