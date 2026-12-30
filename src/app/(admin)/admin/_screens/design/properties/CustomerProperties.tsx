"use client"

import { useState } from "react"
import { addressKey } from "@/lib/booking/known-address"
import { fixturePlaces } from "@/lib/places/fixture"
import type { AddressEdit } from "../../AddressFields"
import type { PropertyAt } from "../../customer-properties"
import type { VisitActions, YardChanges } from "../../visit-actions-types"
import { CustomerPage } from "../CustomerPage"
import { adminDataWith, customerWith, propertiesOfStart, type PropertiesStart } from "./properties-fixtures"

// The live customer page over sample data, its properties held in state, so the stories are clickable: Edit changes one, Add property adds a row, and New job lists what is there.
// The actions answer as the API does (`properties.update`, `properties.create`); nothing is saved.

const ok = async () => ({ ok: true as const, data: undefined })
/** what a cleared field is saved as: gone */
const without = (changes: object) => Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v ?? undefined]))
const keyOf = (p: { address?: string; town: string }) => `${addressKey({ line1: p.address ?? "", zip: "80516" })}|${p.town}`

export interface CustomerPropertiesProps {
  start: PropertiesStart
  newJob?: boolean
  /** a Season Pass at each of the two homes */
  passes?: boolean
  tech?: boolean
}

export function CustomerProperties({ start, newJob = false, passes = false, tech = false }: CustomerPropertiesProps) {
  const [properties, setProperties] = useState(() => propertiesOfStart(start))
  const page = customerWith(start, properties, passes)
  // the API's own refusal and words (`assertAddress`)
  const taken = (id: string | undefined, at: { address?: string; town: string }) => (properties.some((p) => p.id !== id && keyOf(p) === keyOf(at)) ? { ok: false as const, message: "This customer already has that address." } : undefined)
  const updateProperty = async (id: string, changes: YardChanges) => {
    const next = { ...properties.find((p) => p.id === id)!, ...without(changes) } as PropertyAt
    const refused = taken(id, next)
    if (refused) return refused
    setProperties((all) => all.map((p) => (p.id === id ? next : p)))
    return ok()
  }
  const addProperty: NonNullable<VisitActions["addProperty"]> = async (_customer, at, yard) => {
    const refused = taken(undefined, at)
    if (refused) return refused
    setProperties((all) => [...all, { mustBeHome: false, ...without(yard), ...at, id: `pr-${all.length + 1}`, complete: 0 } as PropertyAt])
    return ok()
  }
  const addressOf = (p?: PropertyAt): AddressEdit => ({ street: p?.address ?? "", town: p?.town ?? properties[0]?.town ?? "Erie", provider: fixturePlaces, save: async (change) => (p ? updateProperty(p.id, change) : addProperty(page.id, change, {})) })
  const note = async () => ({ ok: true as const, data: { id: "n", at: "2026-11-12T18:00:00Z", actor: "Ryan", what: "Note", kind: "note" as const } })
  const actions = { sendText: ok, addNote: note, updateProperty, addProperty } as unknown as VisitActions
  return (
    <CustomerPage
      customer={page}
      tech={tech}
      initialDialog={newJob ? "new-job" : null}
      live={{ data: adminDataWith(page, properties), today: "2026-11-12T18:00:00Z", actions, ...(tech ? {} : { addressOf }), onSaveDetails: ok, onRemind: ok }}
    />
  )
}
