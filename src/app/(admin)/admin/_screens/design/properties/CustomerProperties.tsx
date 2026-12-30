"use client"

import { useState } from "react"
import { useToast } from "@/components/blocks/Toast"
import { addressKey } from "@/lib/booking/known-address"
import { fixturePlaces } from "@/lib/places/fixture"
import type { AddressEdit } from "../../AddressFields"
import { NewJob } from "../../NewJob"
import type { VisitActions, YardChanges } from "../../visit-actions-types"
import { CustomerPage } from "../CustomerPage"
import { PropertiesCard, type PropertyAt } from "./PropertiesCard"
import { adminDataWith, customerWith, propertiesOfStart, type PropertiesStart } from "./properties-fixtures"

// PROTOTYPE, nothing wired. The customer page with its properties held in state, so the stories are clickable: Edit changes one, Add property adds a row, and New job lists what is there.

const OK = { ok: true as const, data: undefined }
/** what a cleared field is saved as: gone */
const without = (changes: object) => Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v ?? undefined]))
const keyOf = (p: { address?: string; town: string }) => `${addressKey({ line1: p.address ?? "", zip: "80516" })}|${p.town}`

export interface CustomerPropertiesProps {
  start: PropertiesStart
  /** a property's id for its Edit, or "new" for Add property */
  editing?: string
  newJob?: boolean
  tech?: boolean
}

export function CustomerProperties({ start, editing, newJob = false, tech = false }: CustomerPropertiesProps) {
  const toast = useToast()
  const [properties, setProperties] = useState(() => propertiesOfStart(start))
  const [selling, setSelling] = useState(newJob)
  const page = customerWith(start, properties)
  // the API's own refusal and words (`assertAddress`)
  const taken = (id: string | undefined, at: { address?: string; town: string }) => (properties.some((p) => p.id !== id && keyOf(p) === keyOf(at)) ? { ok: false as const, message: "This customer already has that address." } : undefined)
  const update = async (id: string, changes: YardChanges & { address?: string }) => {
    const next = { ...properties.find((p) => p.id === id)!, ...without(changes) } as PropertyAt
    const refused = taken(id, next)
    if (refused) return refused
    setProperties((all) => all.map((p) => (p.id === id ? next : p)))
    toast("Property saved")
    return OK
  }
  const addressOf = (p?: PropertyAt): AddressEdit => ({ street: p?.address ?? "", town: p?.town ?? properties[0]?.town ?? "Erie", provider: fixturePlaces, save: async (change) => (p ? update(p.id, change) : OK) })
  return (
    <>
      <CustomerPage
        customer={page}
        unbuilt
        tech={tech}
        onNewJob={() => setSelling(true)}
        propertyCard={
          <PropertiesCard
            properties={properties}
            addressOf={addressOf}
            actions={{ updateProperty: update } as unknown as VisitActions}
            onAdd={async (at, yard) => {
              const refused = taken(undefined, at)
              if (refused) return refused
              setProperties((all) => [...all, { mustBeHome: false, ...without(yard), ...at, id: `pr-${all.length + 1}`, complete: 0 } as PropertyAt])
              toast("Property added")
              return OK
            }}
            tech={tech}
            initialEditing={editing}
          />
        }
      />
      {selling && <NewJob data={adminDataWith(page, properties)} today="2026-11-12T18:00:00Z" open onOpenChange={setSelling} customerId={page.id} chooseProperty />}
    </>
  )
}
